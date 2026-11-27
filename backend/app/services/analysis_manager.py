import asyncio
import datetime
import threading
import time
import uuid
from pathlib import Path
from typing import Dict, Optional, Any, List
import networkx as nx

from app.core.config import settings
from app.core.security import validate_github_url, is_safe_relative_path
from app.models.schemas import (
    AnalysisStatusResponse,
    StageStatus,
    RepositoryMetadata,
    AstAnalysisResult,
    CallGraphResponse,
    FunctionDetailResponse,
    FileContentResponse,
)
from app.services.github_service import GitHubService
from app.services.ast_analyzer import AstAnalyzer
from app.services.call_graph_builder import CallGraphBuilder
from app.services.function_selector import FunctionSelector
from app.utils.file_filter import discover_python_files

class AnalysisRecord:
    def __init__(self, analysis_id: str, url: str, owner: str, repo_name: str, canonical_url: str):
        self.analysis_id = analysis_id
        self.url = url
        self.owner = owner
        self.repo_name = repo_name
        self.canonical_url = canonical_url
        self.status = "queued"
        self.progress = 0
        self.current_step = "Initialized"
        self.created_at = datetime.datetime.now(datetime.timezone.utc).isoformat()
        self.completed_at: Optional[str] = None
        self.error: Optional[str] = None
        
        self.repo_dir: Optional[Path] = None
        self.repository_metadata: Optional[RepositoryMetadata] = None
        self.ast_results: Optional[AstAnalysisResult] = None
        self.call_graph_results: Optional[CallGraphResponse] = None
        self.nx_graph: Optional[nx.DiGraph] = None
        
        # Stages tracking
        self.stages: Dict[str, StageStatus] = {
            "ingestion": StageStatus(name="GitHub Ingestion", status="pending", message="Waiting in queue"),
            "ast_analysis": StageStatus(name="AST Static Analysis", status="pending", message="Pending"),
            "call_graph": StageStatus(name="Function & Call Graph", status="pending", message="Pending"),
        }

    def to_status_response(self) -> AnalysisStatusResponse:
        summary_stats = None
        if self.ast_results:
            summary_stats = {
                "total_python_files": self.ast_results.total_files,
                "parsed_python_files": self.ast_results.parsed_files,
                "failed_python_files": self.ast_results.failed_files,
                "total_functions": self.ast_results.total_functions,
                "total_classes": self.ast_results.total_classes,
                "total_imports": self.ast_results.total_imports,
            }
            if self.call_graph_results:
                summary_stats.update({
                    "total_graph_nodes": self.call_graph_results.total_nodes,
                    "resolved_call_edges": self.call_graph_results.total_edges,
                    "unresolved_calls": self.call_graph_results.total_unresolved,
                    "entry_points_count": len(self.call_graph_results.entry_points),
                    "leaf_functions_count": len(self.call_graph_results.leaf_functions),
                    "resolved_percentage": self.call_graph_results.resolved_percentage,
                })

        return AnalysisStatusResponse(
            analysis_id=self.analysis_id,
            status=self.status,
            progress=self.progress,
            current_step=self.current_step,
            stages=self.stages,
            error=self.error,
            repository=self.repository_metadata,
            summary_stats=summary_stats,
            created_at=self.created_at,
            completed_at=self.completed_at,
        )


class AnalysisManager:
    """
    Orchestrates the 3-stage analysis pipeline asynchronously.
    """
    def __init__(self):
        self.records: Dict[str, AnalysisRecord] = {}
        self.lock = threading.Lock()
        self.github_service = GitHubService()
        self.ast_analyzer = AstAnalyzer()

    def start_analysis(self, raw_url: str) -> str:
        is_valid, owner, repo_name, canonical_url = validate_github_url(raw_url)
        if not is_valid:
            raise ValueError(canonical_url)

        analysis_id = str(uuid.uuid4())[:12]
        record = AnalysisRecord(
            analysis_id=analysis_id,
            url=raw_url,
            owner=owner,
            repo_name=repo_name,
            canonical_url=canonical_url,
        )

        with self.lock:
            self.records[analysis_id] = record

        # Run pipeline in background thread / task
        thread = threading.Thread(target=self._run_pipeline, args=(record,), daemon=True)
        thread.start()

        return analysis_id

    def _run_pipeline(self, record: AnalysisRecord):
        try:
            # -----------------------------------------------------------------
            # STAGE 1: GITHUB INGESTION
            # -----------------------------------------------------------------
            t0 = time.time()
            record.status = "cloning"
            record.progress = 10
            record.current_step = "Cloning repository (depth 1)..."
            record.stages["ingestion"].status = "in_progress"
            record.stages["ingestion"].message = f"Cloning {record.owner}/{record.repo_name} from GitHub..."

            dest_dir = self.github_service.create_workspace_dir(record.analysis_id)
            record.repo_dir = dest_dir

            git_meta = self.github_service.clone_repository(
                record.canonical_url, dest_dir, timeout=settings.CLONE_TIMEOUT_SECONDS
            )

            record.progress = 25
            record.current_step = "Discovering Python files..."
            record.stages["ingestion"].message = "Filtering and discovering Python source files..."

            discovered_files, total_py_count, is_truncated = discover_python_files(
                dest_dir, max_files=settings.MAX_PYTHON_FILES
            )

            record.repository_metadata = RepositoryMetadata(
                url=record.url,
                owner=record.owner,
                repo_name=record.repo_name,
                branch=git_meta.get("branch"),
                commit_hash=git_meta.get("commit_hash"),
                commit_message=git_meta.get("commit_message"),
                total_files=len(list(dest_dir.rglob("*"))),
                python_files_count=total_py_count,
                analyzed_python_files=len(discovered_files),
                is_truncated=is_truncated,
            )

            record.stages["ingestion"].status = "completed"
            record.stages["ingestion"].message = (
                f"Ingested {len(discovered_files)} Python files (branch: {git_meta.get('branch')})."
            )
            record.stages["ingestion"].duration_ms = round((time.time() - t0) * 1000, 1)

            # -----------------------------------------------------------------
            # STAGE 2: STATIC CODE ANALYSIS USING AST
            # -----------------------------------------------------------------
            t1 = time.time()
            record.status = "analyzing_ast"
            record.progress = 40
            record.current_step = f"Parsing {len(discovered_files)} Python files with AST..."
            record.stages["ast_analysis"].status = "in_progress"
            record.stages["ast_analysis"].message = "Extracting AST nodes, functions, classes, and imports..."

            ast_results, asts_map = self.ast_analyzer.analyze_repository_files(
                dest_dir, discovered_files
            )
            record.ast_results = ast_results

            record.stages["ast_analysis"].status = "completed"
            record.stages["ast_analysis"].message = (
                f"Parsed {ast_results.parsed_files}/{ast_results.total_files} files. "
                f"Found {ast_results.total_functions} functions, {ast_results.total_classes} classes."
            )
            record.stages["ast_analysis"].duration_ms = round((time.time() - t1) * 1000, 1)

            # -----------------------------------------------------------------
            # STAGE 3: FUNCTION SELECTION AND CALL GRAPH
            # -----------------------------------------------------------------
            t2 = time.time()
            record.status = "building_callgraph"
            record.progress = 75
            record.current_step = "Resolving function calls and constructing NetworkX graph..."
            record.stages["call_graph"].status = "in_progress"
            record.stages["call_graph"].message = "Extracting AST call nodes and mapping callers to callees..."

            builder = CallGraphBuilder(
                functions=ast_results.functions,
                imports=ast_results.imports,
                asts_map=asts_map,
            )
            call_graph_response, nx_graph = builder.build()
            record.call_graph_results = call_graph_response
            record.nx_graph = nx_graph

            record.stages["call_graph"].status = "completed"
            record.stages["call_graph"].message = (
                f"Resolved {call_graph_response.total_edges} caller-callee edges "
                f"across {call_graph_response.total_nodes} functions. "
                f"Identified {len(call_graph_response.entry_points)} potential entry points."
            )
            record.stages["call_graph"].duration_ms = round((time.time() - t2) * 1000, 1)

            # Completion
            record.status = "completed"
            record.progress = 100
            record.current_step = "Analysis completed successfully."
            record.completed_at = datetime.datetime.now(datetime.timezone.utc).isoformat()

        except Exception as e:
            record.status = "failed"
            record.error = str(e)
            record.current_step = f"Failed: {str(e)}"
            for stage_key in ["ingestion", "ast_analysis", "call_graph"]:
                if record.stages[stage_key].status == "in_progress":
                    record.stages[stage_key].status = "failed"
                    record.stages[stage_key].message = str(e)

    def get_record(self, analysis_id: str) -> Optional[AnalysisRecord]:
        with self.lock:
            return self.records.get(analysis_id)

    def get_all_records(self) -> List[AnalysisStatusResponse]:
        with self.lock:
            # Sort newest first
            sorted_recs = sorted(
                self.records.values(), key=lambda r: r.created_at, reverse=True
            )
            return [r.to_status_response() for r in sorted_recs]

    def get_file_content(self, analysis_id: str, rel_path: str) -> Optional[FileContentResponse]:
        record = self.get_record(analysis_id)
        if not record or not record.repo_dir:
            return None

        # Sanitize path
        clean_path = Path(rel_path.lstrip("/\\"))
        full_path = (record.repo_dir / clean_path).resolve()

        if not is_safe_relative_path(record.repo_dir, full_path) or not full_path.is_file():
            return None

        try:
            content = full_path.read_text(encoding="utf-8", errors="replace")
            size_bytes = len(content.encode("utf-8"))
            lines = content.splitlines()

            # Check parse status from ast_results if available
            parse_status = "unknown"
            err_msg = None
            if record.ast_results:
                matching = [f for f in record.ast_results.files if f.path == clean_path.as_posix()]
                if matching:
                    parse_status = matching[0].parse_status
                    err_msg = matching[0].error_message

            return FileContentResponse(
                file_path=clean_path.as_posix(),
                content=content,
                total_lines=len(lines),
                size_bytes=size_bytes,
                parse_status=parse_status,
                error_message=err_msg,
            )
        except Exception as e:
            return None

    def get_function_detail(self, analysis_id: str, function_id: str) -> Optional[FunctionDetailResponse]:
        record = self.get_record(analysis_id)
        if not record or not record.nx_graph or not record.ast_results:
            return None

        selector = FunctionSelector(record.nx_graph, record.ast_results.functions)
        return selector.get_function_detail(function_id)

    def delete_record(self, analysis_id: str) -> bool:
        with self.lock:
            record = self.records.pop(analysis_id, None)
            if record and record.repo_dir:
                self.github_service.cleanup_workspace(record.repo_dir)
                return True
            return False

# Global singleton
analysis_manager = AnalysisManager()
