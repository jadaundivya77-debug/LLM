import os
from pathlib import Path
from pydantic import BaseModel

class Settings(BaseModel):
    APP_NAME: str = "CodeScope"
    APP_VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"
    
    # Base temporary workspace for cloning
    WORKSPACE_DIR: Path = Path(os.environ.get("CODESCOPE_WORKSPACE", Path.home() / ".codescope_workspaces"))
    
    # Resource constraints
    CLONE_TIMEOUT_SECONDS: int = 120
    MAX_REPO_SIZE_MB: int = 150
    MAX_PYTHON_FILES: int = 500
    MAX_FILE_SIZE_BYTES: int = 1024 * 1024 * 2  # 2 MB per source file max
    
    # Allowed origins for CORS
    CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

settings = Settings()
settings.WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
