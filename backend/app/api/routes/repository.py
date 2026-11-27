from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, status

from app.models.schemas import (
    RepositoryAnalyzeRequest,
    AnalysisStatusResponse,
    FileInfo,
    FileContentResponse,
)
from app.services.analysis_manager import analysis_manager

router = APIRouter()

@router.post("/analyze", response_model=AnalysisStatusResponse, status_code=status.HTTP_202_ACCEPTED)
def analyze_repository(request: RepositoryAnalyzeRequest):
    """
    Submits a public GitHub repository URL for real shallow ingestion,
    AST static code analysis, and function call graph generation.
    """
    try:
        analysis_id = analysis_manager.start_analysis(request.url)
        record = analysis_manager.get_record(analysis_id)
        if not record:
            raise HTTPException(status_code=500, detail="Failed to initialize analysis record.")
        return record.to_status_response()
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal error starting analysis: {str(e)}")


@router.get("/{analysis_id}/status", response_model=AnalysisStatusResponse)
def get_analysis_status(analysis_id: str):
    """
    Returns the real-time execution status, progress, and stage details of an analysis.
    """
    record = analysis_manager.get_record(analysis_id)
    if not record:
        raise HTTPException(status_code=404, detail=f"Analysis '{analysis_id}' not found.")
    return record.to_status_response()


@router.get("/{analysis_id}/files", response_model=List[FileInfo])
def get_repository_files(analysis_id: str):
    """
    Returns the actual Python files discovered during repository ingestion.
    """
    record = analysis_manager.get_record(analysis_id)
    if not record:
        raise HTTPException(status_code=404, detail=f"Analysis '{analysis_id}' not found.")
    
    if not record.ast_results:
        if record.status == "failed":
            raise HTTPException(status_code=400, detail=f"Analysis failed: {record.error}")
        return []

    return record.ast_results.files


@router.get("/{analysis_id}/file-content", response_model=FileContentResponse)
def get_file_content(analysis_id: str, path: str = Query(..., description="Relative file path")):
    """
    Returns the actual source code of a discovered Python file safely.
    """
    file_content = analysis_manager.get_file_content(analysis_id, path)
    if not file_content:
        raise HTTPException(status_code=404, detail=f"File '{path}' not found in repository.")
    return file_content


@router.delete("/{analysis_id}", status_code=status.HTTP_200_OK)
def delete_analysis(analysis_id: str):
    """
    Deletes an analysis session and purges its temporary workspace directory.
    """
    success = analysis_manager.delete_record(analysis_id)
    if not success:
        raise HTTPException(status_code=404, detail=f"Analysis '{analysis_id}' not found.")
    return {"message": f"Analysis '{analysis_id}' and temporary workspace purged successfully."}


@router.get("/history", response_model=List[AnalysisStatusResponse])
def get_analysis_history():
    """
    Returns list of all active or completed repository analysis sessions.
    """
    return analysis_manager.get_all_records()
