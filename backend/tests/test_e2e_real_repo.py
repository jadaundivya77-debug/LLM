import time
import pytest
from app.services.analysis_manager import analysis_manager

def test_real_repo_end_to_end_analysis():
    # Use real public Python repo: bottlepy/bottle
    test_url = "https://github.com/bottlepy/bottle"
    analysis_id = analysis_manager.start_analysis(test_url)
    assert analysis_id is not None

    # Wait for background pipeline to complete (up to 30 seconds)
    record = None
    for _ in range(60):
        record = analysis_manager.get_record(analysis_id)
        if record and record.status in ("completed", "failed"):
            break
        time.sleep(0.5)

    assert record is not None
    assert record.status == "completed", f"Analysis failed with error: {record.error}"
    assert record.progress == 100

    # Verify Stage 1: GitHub Ingestion
    assert record.repository_metadata is not None
    assert record.repository_metadata.owner == "bottlepy"
    assert record.repository_metadata.repo_name == "bottle"
    assert record.repository_metadata.python_files_count >= 1
    assert record.repository_metadata.branch is not None

    # Verify Stage 2: AST Static Analysis
    assert record.ast_results is not None
    assert record.ast_results.total_files >= 1
    assert record.ast_results.parsed_files >= 1
    assert record.ast_results.total_functions > 10
    assert record.ast_results.total_classes > 5
    assert record.ast_results.total_imports > 5

    # Check function details
    first_func = record.ast_results.functions[0]
    assert first_func.name
    assert first_func.qualified_name
    assert first_func.file_path.endswith(".py")
    assert first_func.start_line > 0
    assert len(first_func.source_code) > 0

    # Verify Stage 3: Function Selection and Call Graph
    assert record.call_graph_results is not None
    assert record.call_graph_results.total_nodes == record.ast_results.total_functions
    assert record.call_graph_results.total_edges > 0
    assert record.nx_graph is not None
    assert record.nx_graph.number_of_nodes() > 0

    # Verify Function detail selector
    func_detail = analysis_manager.get_function_detail(analysis_id, first_func.id)
    assert func_detail is not None
    assert func_detail.function.id == first_func.id

    # Verify file content retrieval works securely
    py_file = record.ast_results.files[0].path
    file_content = analysis_manager.get_file_content(analysis_id, py_file)
    assert file_content is not None
    assert "bottle" in file_content.content.lower() or "def " in file_content.content

    # Clean up workspace
    cleanup_success = analysis_manager.delete_record(analysis_id)
    assert cleanup_success is True
