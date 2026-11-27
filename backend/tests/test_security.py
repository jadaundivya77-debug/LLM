import pytest
from pathlib import Path
from app.core.security import validate_github_url, is_safe_relative_path

def test_valid_github_urls():
    valid_cases = [
        ("https://github.com/psf/requests", "psf", "requests", "https://github.com/psf/requests.git"),
        ("https://github.com/fastapi/fastapi.git", "fastapi", "fastapi", "https://github.com/fastapi/fastapi.git"),
        ("https://github.com/pallets/flask/", "pallets", "flask", "https://github.com/pallets/flask.git"),
        ("http://github.com/tiangolo/typer", "tiangolo", "typer", "https://github.com/tiangolo/typer.git"),
        ("https://github.com/user-name/repo.name", "user-name", "repo.name", "https://github.com/user-name/repo.name.git"),
    ]
    for url, exp_owner, exp_repo, exp_canonical in valid_cases:
        is_valid, owner, repo, canonical = validate_github_url(url)
        assert is_valid is True, f"Failed for {url}: {canonical}"
        assert owner == exp_owner
        assert repo == exp_repo
        assert canonical == exp_canonical

def test_invalid_github_urls():
    invalid_cases = [
        "",
        "   ",
        "https://gitlab.com/owner/repo",
        "https://bitbucket.org/owner/repo",
        "ftp://github.com/owner/repo",
        "file:///etc/passwd",
        "https://github.com/owner",
        "https://github.com/",
        "https://attacker.com/evil#github.com/owner/repo",
        "https://user:pass@github.com/owner/repo",
        "https://github.com/owner/repo; rm -rf /",
        "https://github.com/owner/repo`whoami`",
        "https://github.com/../owner/repo",
    ]
    for url in invalid_cases:
        is_valid, _, _, error = validate_github_url(url)
        assert is_valid is False, f"Expected {url} to be invalid, got valid"
        assert len(error) > 0

def test_safe_relative_path(tmp_path):
    base_dir = tmp_path / "workspace"
    base_dir.mkdir()
    
    safe_child = base_dir / "subdir" / "file.py"
    safe_child.parent.mkdir()
    safe_child.touch()
    
    unsafe_target = tmp_path / "outside.txt"
    unsafe_target.touch()
    
    assert is_safe_relative_path(base_dir, safe_child) is True
    assert is_safe_relative_path(base_dir, unsafe_target) is False
    assert is_safe_relative_path(base_dir, base_dir / ".." / "outside.txt") is False
