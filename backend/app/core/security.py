import re
from urllib.parse import urlparse
from pathlib import Path
from typing import Tuple

# Strictly allow public GitHub repo URLs
# Format: https://github.com/{owner}/{repo} with optional .git or trailing slash
GITHUB_URL_REGEX = re.compile(
    r"^https?://github\.com/(?P<owner>[a-zA-Z0-9_\-\.]+)/(?P<repo>[a-zA-Z0-9_\-\.]+?)(?:\.git)?/?$"
)

def validate_github_url(url: str) -> Tuple[bool, str, str, str]:
    """
    Validates that the provided URL is a safe, valid GitHub repository URL.
    Returns: (is_valid, owner, repo_name, canonical_url or error_message)
    """
    if not url or not isinstance(url, str):
        return False, "", "", "URL cannot be empty."

    url = url.strip()
    
    # Reject common injection/traversal tokens or suspicious schemes
    if any(token in url for token in [";", "&", "|", "`", "$", "<", ">", "\n", "\r", "\0"]):
        return False, "", "", "URL contains illegal command injection characters."
    
    try:
        parsed = urlparse(url)
    except Exception as e:
        return False, "", "", f"Malformed URL: {str(e)}"
    
    if parsed.scheme not in ("http", "https"):
        return False, "", "", "Only HTTP and HTTPS GitHub URLs are allowed."
    
    if parsed.username or parsed.password:
        return False, "", "", "Embedded credentials in URLs are not permitted."
    
    hostname = (parsed.hostname or "").lower()
    if hostname != "github.com":
        return False, "", "", f"Unsupported host '{hostname}'. Only 'github.com' is supported."

    match = GITHUB_URL_REGEX.match(url)
    if not match:
        return False, "", "", "Invalid GitHub repository URL format. Expected: https://github.com/owner/repository"
    
    owner = match.group("owner")
    repo = match.group("repo")

    # Guard against dot-segment traversal tricks
    if owner in (".", "..") or repo in (".", ".."):
        return False, "", "", "Invalid repository identifier."

    # Strip .git suffix if present in repo name
    if repo.endswith(".git"):
        repo = repo[:-4]

    canonical_url = f"https://github.com/{owner}/{repo}.git"
    return True, owner, repo, canonical_url


def is_safe_relative_path(base_dir: Path, target_path: Path) -> bool:
    """
    Ensures that target_path resolves strictly within base_dir, preventing path traversal.
    """
    try:
        resolved_base = base_dir.resolve()
        resolved_target = target_path.resolve()
        return resolved_base in resolved_target.parents or resolved_base == resolved_target
    except Exception:
        return False
