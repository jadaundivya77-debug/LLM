from fastapi import APIRouter, HTTPException
from app.models.schemas import CallGraphResponse
from app.services.analysis_manager import analysis_manager

router = APIRouter()

@router.get("/{analysis_id}/call-graph", response_model=CallGraphResponse)
def get_call_graph(analysis_id: str):
    """
    Returns the real function call graph built using AST Call node extraction
    and NetworkX representation.
    """
    record = analysis_manager.get_record(analysis_id)
    if not record:
        raise HTTPException(status_code=404, detail=f"Analysis '{analysis_id}' not found.")

    if not record.call_graph_results:
        if record.status == "failed":
            raise HTTPException(status_code=400, detail=f"Analysis failed: {record.error}")
        raise HTTPException(status_code=202, detail="Call graph generation is still in progress.")

    return record.call_graph_results
