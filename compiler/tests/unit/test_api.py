from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from latex_compiler.api import app, get_compile_latex
from latex_compiler.engine import CompilationFailed, compile_latex

FAKE_PDF = b"%PDF-fake"


class FakeCompiler:
    def __init__(self) -> None:
        self.calls: list[str] = []
        self.failure: CompilationFailed | None = None

    def __call__(self, tex: str) -> bytes:
        self.calls.append(tex)
        if self.failure is not None:
            raise self.failure
        return FAKE_PDF


@pytest.fixture
def compiler() -> FakeCompiler:
    return FakeCompiler()


@pytest.fixture
def client(compiler: FakeCompiler) -> Iterator[TestClient]:
    app.dependency_overrides[get_compile_latex] = lambda: compiler
    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.clear()


def test_default_compiler_is_the_engine() -> None:
    assert get_compile_latex() is compile_latex


def test_compile_returns_the_engine_pdf(client: TestClient, compiler: FakeCompiler) -> None:
    tex = "\\documentclass{article}\n\\begin{document}\nperché\n\\end{document}\n"

    response = client.post("/compile", json={"tex": tex})

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.content == FAKE_PDF
    assert compiler.calls == [tex]


def test_compile_failure_returns_422_with_detail(
    client: TestClient, compiler: FakeCompiler
) -> None:
    compiler.failure = CompilationFailed("line 3: Undefined control sequence.")

    response = client.post("/compile", json={"tex": "\\foo"})

    assert response.status_code == 422
    assert response.json() == {"detail": "line 3: Undefined control sequence."}
    assert response.headers["content-type"] != "application/pdf"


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
def test_compile_rejects_malformed_request(
    client: TestClient, compiler: FakeCompiler, request_kwargs: dict[str, Any]
) -> None:
    response = client.post("/compile", **request_kwargs)

    assert response.status_code == 400
    assert response.headers["content-type"] != "application/pdf"
    assert compiler.calls == []
