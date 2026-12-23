import asyncio
import json

import httpx
import pytest

from latex_pipeline.compiler_client import CompilerClient, CompilerError, compiler_url

BASE_URL = "http://compiler.test"
PDF = b"%PDF-1.7\n\x00\xff fake pdf"


def client_for(handler, *, timeout_s: float = 30.0) -> CompilerClient:
    return CompilerClient(BASE_URL, timeout_s=timeout_s, transport=httpx.MockTransport(handler))


def pdf_response(request: httpx.Request) -> httpx.Response:
    return httpx.Response(200, content=PDF, headers={"content-type": "application/pdf"})


def test_compile_posts_the_tex_to_the_compiler() -> None:
    requests: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return pdf_response(request)

    asyncio.run(client_for(handler).compile("Perché è così"))

    assert len(requests) == 1
    assert requests[0].method == "POST"
    assert str(requests[0].url) == f"{BASE_URL}/compile"
    assert json.loads(requests[0].content) == {"tex": "Perché è così"}


def test_compile_returns_the_pdf_bytes_unchanged() -> None:
    assert asyncio.run(client_for(pdf_response).compile("x")) == PDF


def test_refused_connection_raises_compiler_error() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused", request=request)

    with pytest.raises(CompilerError):
        asyncio.run(client_for(handler).compile("x"))


def test_error_status_raises_compiler_error() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"detail": "bad request"})

    with pytest.raises(CompilerError):
        asyncio.run(client_for(handler).compile("x"))


def test_compilation_failure_carries_the_compiler_detail() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(422, json={"detail": "line 3: Undefined control sequence."})

    with pytest.raises(CompilerError) as excinfo:
        asyncio.run(client_for(handler).compile("x"))

    assert str(excinfo.value) == "compilation failed: line 3: Undefined control sequence."


def test_compilation_failure_with_many_errors_stays_on_one_line() -> None:
    detail = "line 3: Undefined control sequence.\njob 0456 failed: forged\r\nline 9: Missing $."

    with pytest.raises(CompilerError) as excinfo:
        asyncio.run(
            client_for(lambda request: httpx.Response(422, json={"detail": detail})).compile("x")
        )

    assert str(excinfo.value) == (
        "compilation failed: line 3: Undefined control sequence. "
        "| job 0456 failed: forged | line 9: Missing $."
    )


@pytest.mark.parametrize(
    "response",
    [
        pytest.param(httpx.Response(422, content=b"not json"), id="not-json"),
        pytest.param(httpx.Response(422, json={"detail": [{"msg": "x"}]}), id="detail-list"),
    ],
)
def test_unreadable_compilation_failure_reports_the_status(response: httpx.Response) -> None:
    with pytest.raises(CompilerError) as excinfo:
        asyncio.run(client_for(lambda request: response).compile("x"))

    assert str(excinfo.value) == "unexpected status 422"


def test_json_answer_with_ok_status_raises_compiler_error() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"pdf": "missing"})

    with pytest.raises(CompilerError):
        asyncio.run(client_for(handler).compile("x"))


def test_answer_slower_than_the_limit_raises_compiler_error() -> None:
    async def handler(request: httpx.Request) -> httpx.Response:
        await asyncio.sleep(1)
        return pdf_response(request)

    with pytest.raises(CompilerError):
        asyncio.run(client_for(handler, timeout_s=0.05).compile("x"))


def test_compiler_url_defaults_to_the_compose_service(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("COMPILER_URL", raising=False)

    assert compiler_url() == "http://compiler:8000"


def test_compiler_url_reads_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("COMPILER_URL", "http://localhost:8001")

    assert compiler_url() == "http://localhost:8001"
