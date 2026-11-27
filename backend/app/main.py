from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.routes import repository, analysis, functions, callgraph

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="CodeScope - Real-World Python Repository Analysis Platform MVP (Stages 1-3)",
)

# Enable CORS for frontend Vite dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS + ["*"],  # Allow local dev ports
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routes
app.include_router(repository.router, prefix="/api/repository", tags=["Repository Ingestion & Management"])
app.include_router(analysis.router, prefix="/api/repository", tags=["AST Static Code Analysis"])
app.include_router(functions.router, prefix="/api/repository", tags=["Functions & Symbols"])
app.include_router(callgraph.router, prefix="/api/repository", tags=["Call Graph & NetworkX"])

# Also add alias for history at /api/analyses
@app.get("/api/analyses", tags=["Analysis History"])
def list_analyses():
    from app.services.analysis_manager import analysis_manager
    return analysis_manager.get_all_records()

@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }
