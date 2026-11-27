import os
from pathlib import Path
from typing import List, Tuple

# Directories to ignore during discovery
IGNORED_DIRS = {
    ".git",
    ".github",
    ".gitlab",
    ".hg",
    ".svn",
    "venv",
    ".venv",
    "env",
    ".env",
    "virtualenv",
    "__pycache__",
    "node_modules",
    ".tox",
    ".pytest_cache",
    ".mypy_cache",
    ".ruff_cache",
    "site-packages",
    "dist",
    "build",
    "egg-info",
    ".eggs",
    ".idea",
    ".vscode",
    ".coverage",
    "htmlcov",
}

def discover_python_files(repo_path: Path, max_files: int = 500) -> Tuple[List[Path], int, bool]:
    """
    Recursively scans repo_path for valid .py files, ignoring virtual environments,
    cache directories, and irrelevant files.
    
    Returns:
        (discovered_file_paths, total_discovered_count, is_truncated)
    """
    python_files: List[Path] = []
    total_count = 0
    
    repo_path = repo_path.resolve()
    
    for root, dirs, files in os.walk(repo_path, topdown=True):
        # Modify dirs in-place to avoid descending into ignored directories
        dirs[:] = [d for d in dirs if d not in IGNORED_DIRS and not d.startswith(".git")]
        
        for file in files:
            if file.endswith(".py"):
                full_path = Path(root) / file
                total_count += 1
                if len(python_files) < max_files:
                    python_files.append(full_path)
                    
    # Sort files for deterministic ordering
    python_files.sort()
    is_truncated = total_count > max_files
    return python_files, total_count, is_truncated
