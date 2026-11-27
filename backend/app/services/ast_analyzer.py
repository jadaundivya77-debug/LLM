import ast
import re
from pathlib import Path
from typing import List, Dict, Optional, Tuple, Any

from app.models.schemas import (
    FileInfo,
    FunctionInfo,
    ClassInfo,
    ImportInfo,
    ParameterInfo,
    SecurityHeuristic,
    ParsingFailure,
    AstAnalysisResult,
)

# Heuristic patterns for security-sensitive indicators (NEVER claimed as confirmed vulnerabilities)
SECURITY_HEURISTIC_RULES = [
    (
        "Command Execution",
        re.compile(r"\b(subprocess|os\.system|os\.popen|os\.spawn|commands\.getoutput)\b"),
        "Invokes operating system shell or subprocess command.",
    ),
    (
        "Dynamic Code Evaluation",
        re.compile(r"\b(eval|exec|compile|__import__)\b"),
        "Performs dynamic code compilation or runtime evaluation.",
    ),
    (
        "Unsafe Deserialization",
        re.compile(r"\b(pickle\.loads?|_pickle|yaml\.load|marshal\.loads?|shelve\.open)\b"),
        "Deserializes untrusted data structures which may allow object injection.",
    ),
    (
        "Cryptographic / Secret Handling",
        re.compile(r"(?i)\b(password|passwd|secret_key|private_key|token|auth_token|jwt_secret|api_key)\b"),
        "Contains parameter, identifier, or variable naming indicative of authentication secrets or credentials.",
    ),
    (
        "Raw Database / SQL Operation",
        re.compile(r"(?i)\b(execute\s*\(|raw_query|cursor\.execute|select\s+.+\s+from)\b"),
        "Performs database query execution or raw SQL statement formatting.",
    ),
    (
        "Filesystem / Path Modification",
        re.compile(r"\b(shutil\.rmtree|os\.remove|os\.unlink|os\.chmod|os\.chown)\b"),
        "Modifies filesystem structure, permissions, or deletes files.",
    ),
]


class FunctionVisitor(ast.NodeVisitor):
    """
    Traverses AST to extract functions, nested functions, and class methods.
    """
    def __init__(self, file_path: str, source_lines: List[str]):
        self.file_path = file_path
        self.source_lines = source_lines
        self.functions: List[FunctionInfo] = []
        self.scope_stack: List[str] = []
        self.class_stack: List[str] = []

    def _get_source_snippet(self, start_line: int, end_line: int) -> str:
        if 1 <= start_line <= len(self.source_lines):
            end = min(end_line, len(self.source_lines))
            return "\n".join(self.source_lines[start_line - 1 : end])
        return ""

    def _extract_parameters(self, args_node: ast.arguments) -> List[ParameterInfo]:
        params: List[ParameterInfo] = []

        # Positional / regular arguments
        # Calculate offset for default values (defaults align to the right of args)
        total_args = len(args_node.args)
        defaults_offset = total_args - len(args_node.defaults)

        for idx, arg in enumerate(args_node.args):
            annotation_str = None
            if arg.annotation:
                try:
                    annotation_str = ast.unparse(arg.annotation)
                except Exception:
                    annotation_str = "annotation"

            default_val = None
            default_idx = idx - defaults_offset
            if default_idx >= 0 and default_idx < len(args_node.defaults):
                try:
                    default_val = ast.unparse(args_node.defaults[default_idx])
                except Exception:
                    default_val = "default"

            params.append(
                ParameterInfo(
                    name=arg.arg,
                    annotation=annotation_str,
                    default_value=default_val,
                    kind="arg",
                )
            )

        # *args (vararg)
        if args_node.vararg:
            vararg_annot = None
            if args_node.vararg.annotation:
                try:
                    vararg_annot = ast.unparse(args_node.vararg.annotation)
                except Exception:
                    pass
            params.append(
                ParameterInfo(
                    name=f"*{args_node.vararg.arg}",
                    annotation=vararg_annot,
                    kind="vararg",
                )
            )

        # Keyword-only arguments
        for idx, arg in enumerate(args_node.kwonlyargs):
            kw_annot = None
            if arg.annotation:
                try:
                    kw_annot = ast.unparse(arg.annotation)
                except Exception:
                    pass
            kw_default = None
            if idx < len(args_node.kw_defaults) and args_node.kw_defaults[idx] is not None:
                try:
                    kw_default = ast.unparse(args_node.kw_defaults[idx])
                except Exception:
                    kw_default = "default"

            params.append(
                ParameterInfo(
                    name=arg.arg,
                    annotation=kw_annot,
                    default_value=kw_default,
                    kind="kwonly",
                )
            )

        # **kwargs (kwarg)
        if args_node.kwarg:
            kwarg_annot = None
            if args_node.kwarg.annotation:
                try:
                    kwarg_annot = ast.unparse(args_node.kwarg.annotation)
                except Exception:
                    pass
            params.append(
                ParameterInfo(
                    name=f"**{args_node.kwarg.arg}",
                    annotation=kwarg_annot,
                    kind="kwarg",
                )
            )

        return params

    def _extract_heuristics(self, func_name: str, snippet: str, start_line: int) -> List[SecurityHeuristic]:
        heuristics: List[SecurityHeuristic] = []
        combined_text = f"{func_name}\n{snippet}"

        for category, pattern, desc in SECURITY_HEURISTIC_RULES:
            match = pattern.search(combined_text)
            if match:
                matched_str = match.group(0)
                heuristics.append(
                    SecurityHeuristic(
                        category=category,
                        pattern=matched_str,
                        description=f"Heuristic Indicator: {desc} (Matched '{matched_str}')",
                        line_number=start_line,
                    )
                )
        return heuristics

    def _find_nested_function_names(self, node: ast.AST) -> List[str]:
        nested: List[str] = []
        for child in ast.iter_child_nodes(node):
            if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)):
                nested.append(child.name)
        return nested

    def visit_ClassDef(self, node: ast.ClassDef):
        self.scope_stack.append(node.name)
        self.class_stack.append(node.name)
        self.generic_visit(node)
        self.class_stack.pop()
        self.scope_stack.pop()

    def visit_FunctionDef(self, node: ast.FunctionDef):
        self._process_function(node, is_async=False)

    def visit_AsyncFunctionDef(self, node: ast.AsyncFunctionDef):
        self._process_function(node, is_async=True)

    def _process_function(self, node: ast.AST, is_async: bool):
        func_name = getattr(node, "name", "anonymous")
        start_line = getattr(node, "lineno", 1)
        end_line = getattr(node, "end_lineno", start_line)

        is_method = len(self.class_stack) > 0
        current_class = self.class_stack[-1] if is_method else None

        if self.scope_stack:
            qualified_name = f"{'.'.join(self.scope_stack)}.{func_name}"
        else:
            qualified_name = func_name

        func_id = f"{self.file_path}:{qualified_name}:L{start_line}"

        # Parameters
        parameters = self._extract_parameters(node.args)

        # Return annotation
        return_annot = None
        if getattr(node, "returns", None):
            try:
                return_annot = ast.unparse(node.returns)
            except Exception:
                return_annot = "annotation"

        # Decorators
        decorators: List[str] = []
        for dec in getattr(node, "decorator_list", []):
            try:
                decorators.append(ast.unparse(dec))
            except Exception:
                decorators.append("decorator")

        # Nested functions directly within this function
        nested_names = self._find_nested_function_names(node)

        # Source code snippet
        snippet = self._get_source_snippet(start_line, end_line)

        # Heuristic security indicators
        heuristics = self._extract_heuristics(func_name, snippet, start_line)

        func_info = FunctionInfo(
            id=func_id,
            name=func_name,
            qualified_name=qualified_name,
            file_path=self.file_path,
            start_line=start_line,
            end_line=end_line,
            parameters=parameters,
            return_annotation=return_annot,
            decorators=decorators,
            is_method=is_method,
            class_name=current_class,
            is_async=is_async,
            nested_function_names=nested_names,
            source_code=snippet,
            heuristic_indicators=heuristics,
        )
        self.functions.append(func_info)

        # Push to scope stack and traverse inner definitions (for nested functions)
        self.scope_stack.append(func_name)
        self.generic_visit(node)
        self.scope_stack.pop()


class ClassVisitor(ast.NodeVisitor):
    """
    Extracts classes, their methods, base classes, and docstrings.
    """
    def __init__(self, file_path: str):
        self.file_path = file_path
        self.classes: List[ClassInfo] = []

    def visit_ClassDef(self, node: ast.ClassDef):
        class_name = node.name
        start_line = getattr(node, "lineno", 1)
        end_line = getattr(node, "end_lineno", start_line)

        # Methods defined inside this class
        methods: List[str] = []
        for item in node.body:
            if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
                methods.append(item.name)

        # Base classes
        base_classes: List[str] = []
        for base in node.bases:
            try:
                base_classes.append(ast.unparse(base))
            except Exception:
                base_classes.append("BaseClass")

        docstring = ast.get_docstring(node)

        class_info = ClassInfo(
            id=f"{self.file_path}:{class_name}:L{start_line}",
            name=class_name,
            file_path=self.file_path,
            start_line=start_line,
            end_line=end_line,
            methods=methods,
            base_classes=base_classes,
            docstring=docstring,
        )
        self.classes.append(class_info)
        self.generic_visit(node)


class ImportVisitor(ast.NodeVisitor):
    """
    Extracts import statements, modules, imported names, and aliases.
    """
    def __init__(self, file_path: str, source_lines: List[str]):
        self.file_path = file_path
        self.source_lines = source_lines
        self.imports: List[ImportInfo] = []

    def _get_statement_text(self, node: ast.AST) -> str:
        try:
            return ast.unparse(node)
        except Exception:
            start_line = getattr(node, "lineno", 1)
            end_line = getattr(node, "end_lineno", start_line)
            if 1 <= start_line <= len(self.source_lines):
                return "\n".join(self.source_lines[start_line - 1 : min(end_line, len(self.source_lines))])
            return "import"

    def visit_Import(self, node: ast.Import):
        names: List[str] = []
        alias_map: Dict[str, str] = {}
        for alias in node.names:
            imported_name = alias.name
            as_name = alias.asname or alias.name
            names.append(as_name)
            alias_map[as_name] = imported_name

        self.imports.append(
            ImportInfo(
                statement=self._get_statement_text(node),
                module=None,
                names=names,
                alias_map=alias_map,
                source_file=self.file_path,
                line_number=getattr(node, "lineno", 1),
            )
        )

    def visit_ImportFrom(self, node: ast.ImportFrom):
        module = ("." * node.level) + (node.module or "")
        names: List[str] = []
        alias_map: Dict[str, str] = {}
        for alias in node.names:
            imported_name = alias.name
            as_name = alias.asname or alias.name
            names.append(as_name)
            alias_map[as_name] = imported_name

        self.imports.append(
            ImportInfo(
                statement=self._get_statement_text(node),
                module=module,
                names=names,
                alias_map=alias_map,
                source_file=self.file_path,
                line_number=getattr(node, "lineno", 1),
            )
        )


class AstAnalyzer:
    """
    Performs real static analysis on Python files discovered in a cloned repository.
    Never executes user source files.
    """

    @staticmethod
    def analyze_file(abs_path: Path, rel_path_str: str) -> Tuple[FileInfo, List[FunctionInfo], List[ClassInfo], List[ImportInfo], Optional[ParsingFailure], Optional[ast.AST]]:
        """
        Analyzes a single Python file.
        Returns:
            (FileInfo, functions, classes, imports, parsing_failure_or_None, parsed_ast_or_None)
        """
        # Read file with UTF-8 fallback
        content = ""
        try:
            content = abs_path.read_text(encoding="utf-8", errors="replace")
        except Exception as e:
            failure = ParsingFailure(
                file_path=rel_path_str,
                error_type="ReadError",
                error_message=f"Failed to read file: {str(e)}",
                line_number=None,
            )
            file_info = FileInfo(
                path=rel_path_str,
                total_lines=0,
                code_lines=0,
                comment_lines=0,
                blank_lines=0,
                size_bytes=0,
                parse_status="read_error",
                error_message=str(e),
            )
            return file_info, [], [], [], failure, None

        source_lines = content.splitlines()
        total_lines = len(source_lines)
        size_bytes = len(content.encode("utf-8"))

        # Calculate line breakdown
        blank_lines = 0
        comment_lines = 0
        code_lines = 0
        for line in source_lines:
            stripped = line.strip()
            if not stripped:
                blank_lines += 1
            elif stripped.startswith("#"):
                comment_lines += 1
            else:
                code_lines += 1

        # Attempt AST Parse
        try:
            parsed_ast = ast.parse(content, filename=rel_path_str)
        except SyntaxError as se:
            failure = ParsingFailure(
                file_path=rel_path_str,
                error_type="SyntaxError",
                error_message=se.msg or "Syntax error in Python source code.",
                line_number=se.lineno,
            )
            file_info = FileInfo(
                path=rel_path_str,
                total_lines=total_lines,
                code_lines=code_lines,
                comment_lines=comment_lines,
                blank_lines=blank_lines,
                size_bytes=size_bytes,
                parse_status="syntax_error",
                error_message=f"SyntaxError at line {se.lineno}: {se.msg}",
            )
            return file_info, [], [], [], failure, None
        except Exception as e:
            failure = ParsingFailure(
                file_path=rel_path_str,
                error_type=type(e).__name__,
                error_message=str(e),
                line_number=None,
            )
            file_info = FileInfo(
                path=rel_path_str,
                total_lines=total_lines,
                code_lines=code_lines,
                comment_lines=comment_lines,
                blank_lines=blank_lines,
                size_bytes=size_bytes,
                parse_status="parse_error",
                error_message=str(e),
            )
            return file_info, [], [], [], failure, None

        # Extract functions
        func_visitor = FunctionVisitor(rel_path_str, source_lines)
        func_visitor.visit(parsed_ast)

        # Extract classes
        class_visitor = ClassVisitor(rel_path_str)
        class_visitor.visit(parsed_ast)

        # Extract imports
        import_visitor = ImportVisitor(rel_path_str, source_lines)
        import_visitor.visit(parsed_ast)

        file_info = FileInfo(
            path=rel_path_str,
            total_lines=total_lines,
            code_lines=code_lines,
            comment_lines=comment_lines,
            blank_lines=blank_lines,
            size_bytes=size_bytes,
            parse_status="success",
            error_message=None,
            function_count=len(func_visitor.functions),
            class_count=len(class_visitor.classes),
            import_count=len(import_visitor.imports),
        )

        return (
            file_info,
            func_visitor.functions,
            class_visitor.classes,
            import_visitor.imports,
            None,
            parsed_ast,
        )

    def analyze_repository_files(
        self, repo_dir: Path, file_paths: List[Path]
    ) -> Tuple[AstAnalysisResult, Dict[str, ast.AST]]:
        """
        Analyzes all discovered Python files in repo_dir.
        Returns:
            (AstAnalysisResult, parsed_asts_by_rel_path)
        """
        files: List[FileInfo] = []
        functions: List[FunctionInfo] = []
        classes: List[ClassInfo] = []
        imports: List[ImportInfo] = []
        failures: List[ParsingFailure] = []
        asts_map: Dict[str, ast.AST] = {}

        parsed_count = 0
        failed_count = 0

        for file_path in file_paths:
            # Use relative POSIX path
            rel_path = file_path.relative_to(repo_dir).as_posix()

            f_info, f_funcs, f_classes, f_imports, f_fail, f_ast = self.analyze_file(
                file_path, rel_path
            )

            files.append(f_info)
            if f_fail:
                failures.append(f_fail)
                failed_count += 1
            else:
                parsed_count += 1
                functions.extend(f_funcs)
                classes.extend(f_classes)
                imports.extend(f_imports)
                if f_ast:
                    asts_map[rel_path] = f_ast

        result = AstAnalysisResult(
            files=files,
            functions=functions,
            classes=classes,
            imports=imports,
            parsing_failures=failures,
            total_files=len(file_paths),
            parsed_files=parsed_count,
            failed_files=failed_count,
            total_functions=len(functions),
            total_classes=len(classes),
            total_imports=len(imports),
        )

        return result, asts_map
