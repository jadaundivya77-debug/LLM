export interface ParameterInfo {
  name: string;
  annotation?: string | null;
  default_value?: string | null;
  kind: string;
}

export interface SecurityHeuristic {
  category: string;
  pattern: string;
  description: string;
  line_number: number;
}

export interface FunctionInfo {
  id: string;
  name: string;
  qualified_name: string;
  file_path: string;
  start_line: number;
  end_line: number;
  parameters: ParameterInfo[];
  return_annotation?: string | null;
  decorators: string[];
  is_method: boolean;
  class_name?: string | null;
  is_async: boolean;
  nested_function_names: string[];
  source_code: string;
  heuristic_indicators: SecurityHeuristic[];
}

export interface ClassInfo {
  id: string;
  name: string;
  file_path: string;
  start_line: number;
  end_line: number;
  methods: string[];
  base_classes: string[];
  docstring?: string | null;
}

export interface ImportInfo {
  statement: string;
  module?: string | null;
  names: string[];
  alias_map: Record<string, string>;
  source_file: string;
  line_number: number;
}

export interface ParsingFailure {
  file_path: string;
  error_type: string;
  error_message: string;
  line_number?: number | null;
}

export interface FileInfo {
  path: string;
  total_lines: number;
  code_lines: number;
  comment_lines: number;
  blank_lines: number;
  size_bytes: number;
  parse_status: string;
  error_message?: string | null;
  function_count: number;
  class_count: number;
  import_count: number;
}

export interface AstAnalysisResult {
  files: FileInfo[];
  functions: FunctionInfo[];
  classes: ClassInfo[];
  imports: ImportInfo[];
  parsing_failures: ParsingFailure[];
  total_files: number;
  parsed_files: number;
  failed_files: number;
  total_functions: number;
  total_classes: number;
  total_imports: number;
}

export interface CallEdge {
  id: string;
  caller_id: string;
  callee_id: string;
  caller_name: string;
  callee_name: string;
  caller_file: string;
  callee_file: string;
  line_number: number;
  call_type: string;
}

export interface UnresolvedCall {
  caller_id: string;
  caller_name: string;
  caller_file: string;
  callee_name: string;
  line_number: number;
  reason: string;
}

export interface CallGraphResponse {
  nodes: FunctionInfo[];
  edges: CallEdge[];
  unresolved_calls: UnresolvedCall[];
  entry_points: string[];
  leaf_functions: string[];
  total_nodes: number;
  total_edges: number;
  total_unresolved: number;
  resolved_percentage: number;
}

export interface FunctionDetailResponse {
  function: FunctionInfo;
  direct_callers: FunctionInfo[];
  direct_callees: FunctionInfo[];
  reachable_callees_count: number;
  reachable_callers_count: number;
  reachable_callee_ids: string[];
  reachable_caller_ids: string[];
  in_degree: number;
  out_degree: number;
  is_entry_point: boolean;
  is_leaf: boolean;
}

export interface StageStatus {
  name: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';
  message: string;
  duration_ms?: number | null;
}

export interface RepositoryMetadata {
  url: string;
  owner: string;
  repo_name: string;
  branch?: string | null;
  commit_hash?: string | null;
  commit_message?: string | null;
  total_files: number;
  python_files_count: number;
  analyzed_python_files: number;
  is_truncated: boolean;
}

export interface AnalysisStatusResponse {
  analysis_id: string;
  status: 'queued' | 'cloning' | 'discovering' | 'analyzing_ast' | 'building_callgraph' | 'completed' | 'failed';
  progress: number;
  current_step: string;
  stages: Record<string, StageStatus>;
  error?: string | null;
  repository?: RepositoryMetadata | null;
  summary_stats?: {
    total_python_files?: number;
    parsed_python_files?: number;
    failed_python_files?: number;
    total_functions?: number;
    total_classes?: number;
    total_imports?: number;
    total_graph_nodes?: number;
    resolved_call_edges?: number;
    unresolved_calls?: number;
    entry_points_count?: number;
    leaf_functions_count?: number;
    resolved_percentage?: number;
  } | null;
  created_at: string;
  completed_at?: string | null;
}

export interface FileContentResponse {
  file_path: string;
  content: string;
  total_lines: number;
  size_bytes: number;
  parse_status: string;
  error_message?: string | null;
}
