from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from app.models.schemas import FunctionInfo, FunctionDetailResponse
from app.services.analysis_manager import analysis_manager

router = APIRouter()

@router.get("/{analysis_id}/functions", response_model=List[FunctionInfo])
def get_extracted_functions(
    analysis_id: str,
    file_path: Optional[str] = Query(None, description="Filter by relative file path"),
    search: Optional[str] = Query(None, description="Search function name or qualified name"),
    methods_only: Optional[bool] = Query(None, description="Filter class methods"),
):
    """
    Returns all real Python functions and methods extracted via AST.
    """
    record = analysis_manager.get_record(analysis_id)
    if not record:
        raise HTTPException(status_code=404, detail=f"Analysis '{analysis_id}' not found.")

    if not record.ast_results:
        if record.status == "failed":
            raise HTTPException(status_code=400, detail=f"Analysis failed: {record.error}")
        return []

    funcs = record.ast_results.functions

    if file_path:
        funcs = [f for f in funcs if f.file_path == file_path]

    if search:
        s_lower = search.lower()
        funcs = [f for f in funcs if s_lower in f.name.lower() or s_lower in f.qualified_name.lower()]

    if methods_only is not None:
        funcs = [f for f in funcs if f.is_method == methods_only]

    return funcs


@router.get("/{analysis_id}/function/{function_id:path}", response_model=FunctionDetailResponse)
def get_function_detail(analysis_id: str, function_id: str):
    """
    Returns full details for an extracted function:
    direct callers, direct callees, in/out degrees, and reachable graph paths.
    """
    detail = analysis_manager.get_function_detail(analysis_id, function_id)
    if not detail:
        raise HTTPException(
            status_code=404, detail=f"Function '{function_id}' not found in analysis '{analysis_id}'."
        )
    return detail
