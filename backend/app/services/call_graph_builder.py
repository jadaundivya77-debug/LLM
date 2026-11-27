import ast
import builtins
from pathlib import Path
from typing import List, Dict, Set, Optional, Tuple, Any
import networkx as nx

from app.models.schemas import (
    FunctionInfo,
    ImportInfo,
    CallEdge,
    UnresolvedCall,
    CallGraphResponse,
    FunctionDetailResponse,
)

# Standard Python built-in functions
BUILTIN_NAMES = set(dir(builtins))

class CallExtractor(ast.NodeVisitor):
    """
    Extracts all ast.Call nodes occurring inside an AST function node.
    """
    def __init__(self, function_info: FunctionInfo):
        self.function_info = function_info
        # List of tuples: (callee_expression_type, target_name, attribute_name, full_expr, line_number)
        self.calls: List[Tuple[str, Optional[str], Optional[str], str, int]] = []

    def visit_Call(self, node: ast.Call):
        line_num = getattr(node, "lineno", self.function_info.start_line)
        func_expr = node.func

        if isinstance(func_expr, ast.Name):
            # Direct name call: e.g. foo()
            self.calls.append(("name", func_expr.id, None, func_expr.id, line_num))

        elif isinstance(func_expr, ast.Attribute):
            # Attribute call: e.g. obj.method(), self.method(), module.func()
            attr_name = func_expr.attr
            try:
                full_expr = ast.unparse(func_expr)
            except Exception:
                full_expr = f"attr.{attr_name}"

            if isinstance(func_expr.value, ast.Name):
                target_obj = func_expr.value.id
                self.calls.append(("attribute", target_obj, attr_name, full_expr, line_num))
            else:
                # Chained or complex attribute call, e.g. a.b.c()
                self.calls.append(("complex_attribute", None, attr_name, full_expr, line_num))
        else:
            try:
                full_expr = ast.unparse(func_expr)
            except Exception:
                full_expr = "callable"
            self.calls.append(("other", None, None, full_expr, line_num))

        self.generic_visit(node)


class CallGraphBuilder:
    """
    Builds a directed call graph of internal functions using AST and NetworkX.
    Distinguishes resolved internal relationships from unresolved calls.
    Never fabricates nodes or edges.
    """
    def __init__(
        self,
        functions: List[FunctionInfo],
        imports: List[ImportInfo],
        asts_map: Dict[str, ast.AST],
    ):
        self.functions = functions
        self.imports = imports
        self.asts_map = asts_map

        # Lookup structures
        self.func_by_id: Dict[str, FunctionInfo] = {f.id: f for f in functions}
        
        # Map: file_path -> list of functions in that file
        self.funcs_by_file: Dict[str, List[FunctionInfo]] = {}
        # Map: (file_path, function_name) -> list of matching functions
        self.funcs_by_file_and_name: Dict[Tuple[str, str], List[FunctionInfo]] = {}
        # Map: (file_path, class_name, method_name) -> FunctionInfo
        self.methods_by_class: Dict[Tuple[str, str, str], FunctionInfo] = {}

        for f in functions:
            self.funcs_by_file.setdefault(f.file_path, []).append(f)
            self.funcs_by_file_and_name.setdefault((f.file_path, f.name), []).append(f)
            if f.is_method and f.class_name:
                self.methods_by_class[(f.file_path, f.class_name, f.name)] = f

        # Map: file_path -> list of ImportInfo for that file
        self.imports_by_file: Dict[str, List[ImportInfo]] = {}
        for imp in imports:
            self.imports_by_file.setdefault(imp.source_file, []).append(imp)

        # File path index to assist with module resolution: e.g. "foo/bar.py" -> "foo.bar"
        self.module_to_file: Dict[str, str] = {}
        for fpath in self.funcs_by_file.keys():
            # Convert file path to module dotted name
            # e.g. "services/auth.py" -> "services.auth" and "auth"
            p = Path(fpath)
            parts = list(p.with_suffix("").parts)
            dotted = ".".join(parts)
            self.module_to_file[dotted] = fpath
            # Also allow top-level module name if unique
            self.module_to_file[p.stem] = fpath

    def _resolve_relative_module(self, source_file: str, raw_module: str) -> Optional[str]:
        """
        Resolves relative module names like '.utils' or '..common' relative to source_file.
        """
        if not raw_module.startswith("."):
            return self.module_to_file.get(raw_module)

        # Count leading dots
        dots = len(raw_module) - len(raw_module.lstrip("."))
        remainder = raw_module.lstrip(".")

        source_parts = list(Path(source_file).parent.parts)
        # 1 dot = current dir, 2 dots = parent dir, etc.
        up_levels = dots - 1
        if up_levels > len(source_parts):
            return None

        base_parts = source_parts[: len(source_parts) - up_levels] if up_levels > 0 else source_parts
        if remainder:
            target_parts = base_parts + remainder.split(".")
        else:
            target_parts = base_parts

        dotted = ".".join(target_parts)
        if dotted in self.module_to_file:
            return self.module_to_file[dotted]
        
        # Check stem
        stem = target_parts[-1] if target_parts else ""
        return self.module_to_file.get(stem)

    def _resolve_call(
        self,
        caller: FunctionInfo,
        call_type: str,
        target_name: Optional[str],
        attr_name: Optional[str],
        full_expr: str,
        line_num: int,
    ) -> Tuple[Optional[FunctionInfo], str, str]:
        """
        Attempts to resolve a call expression to an extracted FunctionInfo.
        Returns:
            (resolved_callee_or_None, call_category, reason_or_type)
        """
        # Case 1: Direct name call: foo()
        if call_type == "name" and target_name:
            # Check Python built-in
            if target_name in BUILTIN_NAMES:
                return None, "unresolved", "external_builtin"

            # Check recursive call to self
            if target_name == caller.name:
                return caller, "resolved", "recursive"

            # Check same-file functions
            same_file_matches = self.funcs_by_file_and_name.get((caller.file_path, target_name), [])
            # Prefer non-methods for direct name calls, or matching function
            non_methods = [f for f in same_file_matches if not f.is_method]
            if non_methods:
                return non_methods[0], "resolved", "internal_function"
            elif same_file_matches:
                return same_file_matches[0], "resolved", "internal_function"

            # Check imports in caller's file
            file_imports = self.imports_by_file.get(caller.file_path, [])
            for imp in file_imports:
                # from module import target_name (or as alias)
                if target_name in imp.names:
                    original_name = imp.alias_map.get(target_name, target_name)
                    # Resolve module file
                    resolved_file = None
                    if imp.module:
                        resolved_file = self._resolve_relative_module(caller.file_path, imp.module)
                    if resolved_file:
                        target_matches = self.funcs_by_file_and_name.get((resolved_file, original_name), [])
                        if target_matches:
                            return target_matches[0], "resolved", "cross_file"

            return None, "unresolved", "unresolved_symbol"

        # Case 2: Attribute call: target_name.attr_name()
        elif call_type == "attribute" and target_name and attr_name:
            # Sub-case: self.method() within a class
            if target_name == "self" and caller.is_method and caller.class_name:
                # Recursive method call
                if attr_name == caller.name:
                    return caller, "resolved", "recursive"

                # Check same class method
                method = self.methods_by_class.get((caller.file_path, caller.class_name, attr_name))
                if method:
                    return method, "resolved", "class_method"

                return None, "unresolved", "unresolved_symbol"

            # Sub-case: module.func() where module is imported
            file_imports = self.imports_by_file.get(caller.file_path, [])
            for imp in file_imports:
                # import module as target_name OR module import
                if target_name in imp.names:
                    original_module = imp.alias_map.get(target_name, target_name)
                    resolved_file = self.module_to_file.get(original_module) or self.module_to_file.get(target_name)
                    if resolved_file:
                        target_matches = self.funcs_by_file_and_name.get((resolved_file, attr_name), [])
                        if target_matches:
                            return target_matches[0], "resolved", "cross_file"

            # Standard library or external library attribute calls (e.g. os.path.join, json.loads, requests.get)
            if target_name in {"os", "sys", "json", "re", "math", "time", "subprocess", "shutil", "logging", "typing", "collections", "itertools", "functools"}:
                return None, "unresolved", "external_builtin"

            return None, "unresolved", "dynamic_attribute"

        return None, "unresolved", "dynamic_attribute"

    def build(self) -> Tuple[CallGraphResponse, nx.DiGraph]:
        """
        Builds the NetworkX DiGraph and generates the CallGraphResponse schema.
        """
        G = nx.DiGraph()

        # Add all extracted functions as nodes
        for func in self.functions:
            G.add_node(
                func.id,
                name=func.name,
                qualified_name=func.qualified_name,
                file_path=func.file_path,
                start_line=func.start_line,
                end_line=func.end_line,
                is_method=func.is_method,
                class_name=func.class_name,
            )

        resolved_edges: List[CallEdge] = []
        unresolved_calls: List[UnresolvedCall] = []
        edge_set: Set[Tuple[str, str, int]] = set()

        # For every function, find its AST node and extract calls
        for func in self.functions:
            ast_root = self.asts_map.get(func.file_path)
            if not ast_root:
                continue

            # Find matching function node in AST
            func_ast_node = self._find_function_node(ast_root, func.name, func.start_line)
            if not func_ast_node:
                continue

            extractor = CallExtractor(func)
            extractor.visit(func_ast_node)

            for c_type, target_name, attr_name, full_expr, line_num in extractor.calls:
                callee, category, call_reason = self._resolve_call(
                    func, c_type, target_name, attr_name, full_expr, line_num
                )

                if category == "resolved" and callee:
                    edge_key = (func.id, callee.id, line_num)
                    if edge_key not in edge_set:
                        edge_set.add(edge_key)
                        G.add_edge(func.id, callee.id, line_number=line_num, call_type=call_reason)

                        edge_id = f"{func.id}->{callee.id}:{line_num}"
                        resolved_edges.append(
                            CallEdge(
                                id=edge_id,
                                caller_id=func.id,
                                callee_id=callee.id,
                                caller_name=func.qualified_name,
                                callee_name=callee.qualified_name,
                                caller_file=func.file_path,
                                callee_file=callee.file_path,
                                line_number=line_num,
                                call_type=call_reason,
                            )
                        )
                else:
                    unresolved_calls.append(
                        UnresolvedCall(
                            caller_id=func.id,
                            caller_name=func.qualified_name,
                            caller_file=func.file_path,
                            callee_name=full_expr,
                            line_number=line_num,
                            reason=call_reason,
                        )
                    )

        # Graph Metrics via NetworkX
        entry_points = [n for n in G.nodes() if G.in_degree(n) == 0]
        leaf_functions = [n for n in G.nodes() if G.out_degree(n) == 0]

        total_nodes = G.number_of_nodes()
        total_edges = len(resolved_edges)
        total_unres = len(unresolved_calls)
        total_all_calls = total_edges + total_unres
        resolved_pct = round((total_edges / total_all_calls * 100), 1) if total_all_calls > 0 else 0.0

        response = CallGraphResponse(
            nodes=self.functions,
            edges=resolved_edges,
            unresolved_calls=unresolved_calls,
            entry_points=entry_points,
            leaf_functions=leaf_functions,
            total_nodes=total_nodes,
            total_edges=total_edges,
            total_unresolved=total_unres,
            resolved_percentage=resolved_pct,
        )

        return response, G

    def _find_function_node(self, root: ast.AST, func_name: str, start_line: int) -> Optional[ast.AST]:
        """
        Locates the AST node for a function matching name and start line.
        """
        for node in ast.walk(root):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                if node.name == func_name and getattr(node, "lineno", -1) == start_line:
                    return node
        return None
