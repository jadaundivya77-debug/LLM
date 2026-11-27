from fastapi import APIRouter, HTTPException
from app.models.schemas import AstAnalysisResult
from app.services.analysis_manager import analysis_manager

router = APIRouter()

@router.get("/{analysis_id}/ast", response_model=AstAnalysisResult)
def get_ast_analysis(analysis_id: str):
    """
    Returns the complete AST static code analysis results for the repository.
    Includes files, functions, classes, imports, and any syntax/parse failures.
    """
    record = analysis_manager.get_record(analysis_id)
    if not record:
        raise HTTPException(status_code=404, detail=f"Analysis '{analysis_id}' not found.")

    if not record.ast_results:
        if record.status == "failed":
            raise HTTPException(status_code=400, detail=f"Analysis failed: {record.error}")
        raise HTTPException(status_code=202, detail="AST analysis is still in progress.")

    return record.ast_results
