import pytest
from pathlib import Path
from app.services.ast_analyzer import AstAnalyzer

def test_ast_file_analysis_functions_and_classes(tmp_path):
    sample_code = '''"""Sample module docstring."""
import os
from sys import argv as sys_args

GLOBAL_CONST = 42

def standalone_func(x: int, y: int = 10) -> int:
    """Computes sum."""
    def inner_helper(val: int):
        return val * 2
    return inner_helper(x) + y

class DataService:
    """Service class."""
    def __init__(self, name: str):
        self.name = name

    def execute_task(self, *args, **kwargs) -> bool:
        return True

async def fetch_remote():
    return await standalone_func(5)
'''
    test_file = tmp_path / "sample.py"
    test_file.write_text(sample_code, encoding="utf-8")

    file_info, functions, classes, imports, failure, parsed_ast = AstAnalyzer.analyze_file(
        test_file, "sample.py"
    )

    assert failure is None
    assert file_info.parse_status == "success"
    assert file_info.total_lines == 22
    assert file_info.code_lines > 10

    # Verify functions
    func_names = [f.name for f in functions]
    assert "standalone_func" in func_names
    assert "inner_helper" in func_names
    assert "__init__" in func_names
    assert "execute_task" in func_names
    assert "fetch_remote" in func_names

    # Check standalone_func details
    s_func = next(f for f in functions if f.name == "standalone_func")
    assert s_func.qualified_name == "standalone_func"
    assert len(s_func.parameters) == 2
    assert s_func.parameters[0].name == "x"
    assert s_func.parameters[0].annotation == "int"
    assert s_func.parameters[1].name == "y"
    assert s_func.parameters[1].default_value == "10"
    assert s_func.return_annotation == "int"
    assert "def inner_helper" in s_func.source_code

    # Check method details
    init_func = next(f for f in functions if f.name == "__init__")
    assert init_func.is_method is True
    assert init_func.class_name == "DataService"
    assert init_func.qualified_name == "DataService.__init__"

    # Check async function
    async_func = next(f for f in functions if f.name == "fetch_remote")
    assert async_func.is_async is True

    # Check classes
    assert len(classes) == 1
    assert classes[0].name == "DataService"
    assert "execute_task" in classes[0].methods
    assert classes[0].docstring == "Service class."

    # Check imports
    assert len(imports) == 2
    from_sys_import = next(i for i in imports if i.module == "sys")
    assert "sys_args" in from_sys_import.names
    assert from_sys_import.alias_map.get("sys_args") == "argv"

def test_ast_syntax_error_handling(tmp_path):
    bad_code = "def broken_syntax(:\n    pass\n"
    bad_file = tmp_path / "broken.py"
    bad_file.write_text(bad_code, encoding="utf-8")

    file_info, functions, classes, imports, failure, parsed_ast = AstAnalyzer.analyze_file(
        bad_file, "broken.py"
    )

    assert failure is not None
    assert failure.error_type == "SyntaxError"
    assert failure.line_number == 1
    assert file_info.parse_status == "syntax_error"
    assert len(functions) == 0
    assert parsed_ast is None
