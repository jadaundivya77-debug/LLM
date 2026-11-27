from typing import List, Dict, Optional, Any
from pydantic import BaseModel, Field

class RepositoryAnalyzeRequest(BaseModel):
    url: str = Field(..., description="Public GitHub repository URL (e.g. https://github.com/owner/repo)")

class StageStatus(BaseModel):
    name: str
    status: str = Field(..., description="'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped'")
    message: str = ""
    duration_ms: Optional[float] = None

class RepositoryMetadata(BaseModel):
    url: str
    owner: str
    repo_name: str
    branch: Optional[str] = None
    commit_hash: Optional[str] = None
    commit_message: Optional[str] = None
    total_files: int = 0
    python_files_count: int = 0
    analyzed_python_files: int = 0
    is_truncated: bool = False

class ParameterInfo(BaseModel):
    name: str
    annotation: Optional[str] = None
    default_value: Optional[str] = None
    kind: str = "arg"  # arg, vararg (*args), kwonly, kwarg (**kwargs)

class SecurityHeuristic(BaseModel):
    category: str
    pattern: str
    description: str
    line_number: int

class FunctionInfo(BaseModel):
    id: str  # Unique identifier: e.g. "path/to/file.py:ClassName.func_name" or "path/to/file.py:func_name"
    name: str
    qualified_name: str
    file_path: str
    start_line: int
    end_line: int
    parameters: List[ParameterInfo] = []
    return_annotation: Optional[str] = None
    decorators: List[str] = []
    is_method: bool = False
    class_name: Optional[str] = None
    is_async: bool = False
    nested_function_names: List[str] = []
    source_code: str
    heuristic_indicators: List[SecurityHeuristic] = []

class ClassInfo(BaseModel):
    id: str
    name: str
    file_path: str
    start_line: int
    end_line: int
    methods: List[str] = []
    base_classes: List[str] = []
    docstring: Optional[str] = None

class ImportInfo(BaseModel):
    statement: str
    module: Optional[str] = None
    names: List[str] = []
    alias_map: Dict[str, str] = {}
    source_file: str
    line_number: int

class ParsingFailure(BaseModel):
    file_path: str
    error_type: str
    error_message: str
    line_number: Optional[int] = None

class FileInfo(BaseModel):
    path: str
    total_lines: int
    code_lines: int
    comment_lines: int
    blank_lines: int
    size_bytes: int
    parse_status: str  # "success" | "syntax_error" | "read_error"
    error_message: Optional[str] = None
    function_count: int = 0
    class_count: int = 0
    import_count: int = 0

class AstAnalysisResult(BaseModel):
    files: List[FileInfo] = []
    functions: List[FunctionInfo] = []
    classes: List[ClassInfo] = []
    imports: List[ImportInfo] = []
    parsing_failures: List[ParsingFailure] = []
    total_files: int = 0
    parsed_files: int = 0
    failed_files: int = 0
    total_functions: int = 0
    total_classes: int = 0
    total_imports: int = 0

class CallEdge(BaseModel):
    id: str
    caller_id: str
    callee_id: str
    caller_name: str
    callee_name: str
    caller_file: str
    callee_file: str
    line_number: int
    call_type: str  # "internal_function" | "class_method" | "recursive" | "cross_file"

class UnresolvedCall(BaseModel):
    caller_id: str
    caller_name: str
    caller_file: str
    callee_name: str
    line_number: int
    reason: str  # "external_builtin" | "external_library" | "dynamic_attribute" | "unresolved_symbol"

class CallGraphResponse(BaseModel):
    nodes: List[FunctionInfo] = []
    edges: List[CallEdge] = []
    unresolved_calls: List[UnresolvedCall] = []
    entry_points: List[str] = []
    leaf_functions: List[str] = []
    total_nodes: int = 0
    total_edges: int = 0
    total_unresolved: int = 0
    resolved_percentage: float = 0.0

class FunctionDetailResponse(BaseModel):
    function: FunctionInfo
    direct_callers: List[FunctionInfo] = []
    direct_callees: List[FunctionInfo] = []
    reachable_callees_count: int = 0
    reachable_callers_count: int = 0
    reachable_callee_ids: List[str] = []
    reachable_caller_ids: List[str] = []
    in_degree: int = 0
    out_degree: int = 0
    is_entry_point: bool = False
    is_leaf: bool = False

class AnalysisStatusResponse(BaseModel):
    analysis_id: str
    status: str  # "queued" | "cloning" | "discovering" | "analyzing_ast" | "building_callgraph" | "completed" | "failed"
    progress: int  # 0 to 100
    current_step: str
    stages: Dict[str, StageStatus]
    error: Optional[str] = None
    repository: Optional[RepositoryMetadata] = None
    summary_stats: Optional[Dict[str, Any]] = None
    created_at: str
    completed_at: Optional[str] = None

class FileContentResponse(BaseModel):
    file_path: str
    content: str
    total_lines: int
    size_bytes: int
    parse_status: str
    error_message: Optional[str] = None
