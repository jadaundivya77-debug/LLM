import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.analysis_manager import analysis_manager

client = TestClient(app)

def test_health_check():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"

def test_invalid_repo_rejection():
    response = client.post("/api/repository/analyze", json={"url": "https://malicious.site/repo"})
    assert response.status_code == 400
    assert "Unsupported host" in response.json()["detail"] or "Invalid" in response.json()["detail"]

    cmd_injection = client.post("/api/repository/analyze", json={"url": "https://github.com/owner/repo; rm -rf /"})
    assert cmd_injection.status_code == 400
    assert "command injection" in cmd_injection.json()["detail"].lower()

def test_nonexistent_analysis_404():
    response = client.get("/api/repository/nonexistent-id-123/status")
    assert response.status_code == 404
