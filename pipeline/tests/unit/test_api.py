from fastapi.testclient import TestClient

from latex_pipeline.api import app


def test_status_reports_ok() -> None:
    response = TestClient(app).get("/api/status")

    assert response.status_code == 200
    assert response.json() == {"status": "ko"}
