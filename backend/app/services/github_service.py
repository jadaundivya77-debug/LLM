import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Dict, Any, Optional

from app.core.config import settings
from app.core.security import is_safe_relative_path

class GitHubService:
    def __init__(self, workspace_root: Path = settings.WORKSPACE_DIR):
        self.workspace_root = workspace_root
        self.workspace_root.mkdir(parents=True, exist_ok=True)

    def create_workspace_dir(self, analysis_id: str) -> Path:
        """
        Creates a dedicated, isolated workspace directory for this analysis.
        """
        dest_dir = self.workspace_root / f"repo_{analysis_id}"
        if dest_dir.exists():
            shutil.rmtree(dest_dir, ignore_errors=True)
        dest_dir.mkdir(parents=True, exist_ok=True)
        return dest_dir

    def clone_repository(
        self,
        canonical_url: str,
        dest_dir: Path,
        timeout: int = settings.CLONE_TIMEOUT_SECONDS,
    ) -> Dict[str, Any]:
        """
        Clones a GitHub repository safely with shallow depth=1 and single-branch.
        Does NOT execute code. Uses subprocess with shell=False.
        """
        if not is_safe_relative_path(self.workspace_root, dest_dir):
            raise ValueError("Target clone destination is outside the safe workspace root.")

        start_time = time.time()
        
        # Git clone arguments list - never use shell=True
        clone_cmd = [
            "git",
            "clone",
            "--depth", "1",
            "--single-branch",
            "--quiet",
            canonical_url,
            str(dest_dir),
        ]
        
        try:
            result = subprocess.run(
                clone_cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                timeout=timeout,
                shell=False,
            )
            
            if result.returncode != 0:
                err_msg = result.stderr.strip() or "Git clone failed with unknown error."
                # Clean up destination on failure
                shutil.rmtree(dest_dir, ignore_errors=True)
                raise RuntimeError(f"Cloning failed: {err_msg}")
                
        except subprocess.TimeoutExpired:
            shutil.rmtree(dest_dir, ignore_errors=True)
            raise TimeoutError(f"Repository clone exceeded timeout of {timeout} seconds.")
        except Exception as e:
            shutil.rmtree(dest_dir, ignore_errors=True)
            raise e

        # Extract real git metadata
        metadata = self._get_git_metadata(dest_dir)
        metadata["clone_duration_seconds"] = round(time.time() - start_time, 2)
        return metadata

    def _get_git_metadata(self, repo_dir: Path) -> Dict[str, Optional[str]]:
        """
        Inspects real Git metadata from the cloned repository.
        """
        branch = None
        commit_hash = None
        commit_message = None

        try:
            res_branch = subprocess.run(
                ["git", "-C", str(repo_dir), "rev-parse", "--abbrev-ref", "HEAD"],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                shell=False,
                timeout=10,
            )
            if res_branch.returncode == 0:
                branch = res_branch.stdout.strip()
        except Exception:
            pass

        try:
            res_commit = subprocess.run(
                ["git", "-C", str(repo_dir), "rev-parse", "HEAD"],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                shell=False,
                timeout=10,
            )
            if res_commit.returncode == 0:
                commit_hash = res_commit.stdout.strip()
        except Exception:
            pass

        try:
            res_msg = subprocess.run(
                ["git", "-C", str(repo_dir), "log", "-1", "--pretty=%s"],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                shell=False,
                timeout=10,
            )
            if res_msg.returncode == 0:
                commit_message = res_msg.stdout.strip()
        except Exception:
            pass

        return {
            "branch": branch or "unknown",
            "commit_hash": commit_hash or "unknown",
            "commit_message": commit_message or "No commit message",
        }

    def cleanup_workspace(self, dest_dir: Path) -> None:
        """
        Safely removes the cloned directory.
        """
        if is_safe_relative_path(self.workspace_root, dest_dir) and dest_dir.exists():
            # Handle read-only files on Windows during deletion
            def remove_readonly(func, path, excinfo):
                os.chmod(path, 0o777)
                func(path)

            shutil.rmtree(dest_dir, onerror=remove_readonly)
