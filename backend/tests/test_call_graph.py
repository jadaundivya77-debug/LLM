import pytest
from pathlib import Path
from app.services.ast_analyzer import AstAnalyzer
from app.services.call_graph_builder import CallGraphBuilder
from app.services.function_selector import FunctionSelector

def test_call_graph_resolution_and_networkx(tmp_path):
    repo_dir = tmp_path / "my_project"
    repo_dir.mkdir()

    # File 1: utils.py
    utils_code = '''def helper_add(a: int, b: int) -> int:
    return a + b

def helper_format(val: int) -> str:
    print(val)  # builtin
    return str(val)
'''
    (repo_dir / "utils.py").write_text(utils_code, encoding="utf-8")

    # File 2: service.py
    service_code = '''from utils import helper_add, helper_format

def calculate_total(x: int, y: int) -> str:
    res = helper_add(x, y)
    return helper_format(res)

class Worker:
    def step1(self):
        return 1

    def step2(self):
        s1 = self.step1()
        return calculate_total(s1, 2)

def recursive_countdown(n: int):
    if n <= 0:
        return 0
    return recursive_countdown(n - 1)
'''
    (repo_dir / "service.py").write_text(service_code, encoding="utf-8")

    files = [repo_dir / "utils.py", repo_dir / "service.py"]
    analyzer = AstAnalyzer()
    ast_result, asts_map = analyzer.analyze_repository_files(repo_dir, files)

    assert ast_result.parsed_files == 2
    assert ast_result.failed_files == 0

    builder = CallGraphBuilder(ast_result.functions, ast_result.imports, asts_map)
    cg_response, graph = builder.build()

    # NetworkX verification
    assert graph.number_of_nodes() == len(ast_result.functions)
    assert cg_response.total_edges > 0

    # Verify cross-file call: calculate_total -> helper_add
    edges = [(e.caller_name, e.callee_name) for e in cg_response.edges]
    assert ("calculate_total", "helper_add") in edges
    assert ("calculate_total", "helper_format") in edges

    # Verify class method call: Worker.step2 -> Worker.step1
    assert ("Worker.step2", "Worker.step1") in edges

    # Verify recursive call: recursive_countdown -> recursive_countdown
    assert ("recursive_countdown", "recursive_countdown") in edges

    # Verify builtin call 'print' and 'str' are captured in unresolved_calls, NOT fabricated nodes
    unres_callees = [u.callee_name for u in cg_response.unresolved_calls]
    assert "print" in unres_callees
    assert "str" in unres_callees

    # Verify FunctionSelector
    calc_func = next(f for f in ast_result.functions if f.name == "calculate_total")
    selector = FunctionSelector(graph, ast_result.functions)
    detail = selector.get_function_detail(calc_func.id)

    assert detail is not None
    callee_names = [c.name for c in detail.direct_callees]
    assert "helper_add" in callee_names
    assert "helper_format" in callee_names

    caller_names = [c.name for c in detail.direct_callers]
    assert "step2" in caller_names
