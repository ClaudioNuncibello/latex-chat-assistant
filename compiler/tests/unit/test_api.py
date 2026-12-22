from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from latex_compiler.api import app

FIXTURE_PDF = (Path(__file__).resolve().parents[2] / "fixtures" / "document.pdf").read_bytes()

client = TestClient(app)


@pytest.mark.parametrize("tex", ["qualunque testo", ""])
def test_compile_returns_fixed_pdf(tex: str) -> None:
    response = client.post("/compile", json={"tex": tex})

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.content == FIXTURE_PDF


@pytest.mark.parametrize(
    "request_kwargs",
    [
        pytest.param({}, id="empty-body"),
        pytest.param(
            {"content": b"{nope", "headers": {"Content-Type": "application/json"}},
            id="not-json",
        ),
        pytest.param({"json": {}}, id="missing-tex"),
        pytest.param({"json": {"tex": 1}}, id="tex-number"),
        pytest.param({"json": {"tex": None}}, id="tex-null"),
        pytest.param({"json": ["x"]}, id="json-array"),
        pytest.param({"json": "x"}, id="json-string"),
        pytest.param(
            {"content": b'{"tex": NaN}', "headers": {"Content-Type": "application/json"}},
            id="tex-nan",
        ),
        pytest.param(
            {
                "content": b'{"tex": ["\\ud800"]}',
                "headers": {"Content-Type": "application/json"},
            },
            id="tex-lone-surrogate",
        ),
        pytest.param(
            {"content": b"\xff\xfe", "headers": {"Content-Type": "application/octet-stream"}},
            id="binary-body",
        ),
    ],
)
def test_compile_rejects_malformed_request(request_kwargs: dict[str, Any]) -> None:
    response = client.post("/compile", **request_kwargs)

    assert response.status_code == 400
    assert response.headers["content-type"] != "application/pdf"
