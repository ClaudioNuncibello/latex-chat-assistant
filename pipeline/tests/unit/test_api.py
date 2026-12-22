import asyncio
import logging
from collections.abc import Iterator
from pathlib import Path
from typing import Any, Literal

import httpx
import pytest
from fastapi.testclient import TestClient

from latex_pipeline.api import FIXED_TEX, app, get_jobs
from latex_pipeline.compiler_client import CompilerClient, CompilerError
from latex_pipeline.jobs import Jobs

FIXTURE_TEX = (Path(__file__).resolve().parents[2] / "fixtures" / "document.tex").read_text(
    encoding="utf-8"
)
PDF = b"%PDF-1.7\n\x00\xff fake pdf"
SUCCEEDED_EVENT = b"event: succeeded\ndata: {}\n\n"
JOB = {"text": "ciao", "backend": "local"}

Outcome = Literal["ok", "fail", "hold"]


class FakeCompiler:
    """Answers with PDF; queued outcomes can make a call fail or wait for release()."""

    def __init__(self) -> None:
        self.calls: list[str] = []
        self.outcomes: list[Outcome] = []
        self._release = asyncio.Event()

    async def __call__(self, tex: str) -> bytes:
        self.calls.append(tex)
        outcome = self.outcomes.pop(0) if self.outcomes else "ok"
        if outcome == "fail":
            raise CompilerError("compiler down")
        if outcome == "hold":
            await self._release.wait()
        return PDF

    def release(self) -> None:
        self._release.set()


@pytest.fixture
def compiler() -> FakeCompiler:
    return FakeCompiler()


@pytest.fixture
def client(compiler: FakeCompiler) -> Iterator[TestClient]:
    jobs = Jobs(compiler)
    app.dependency_overrides[get_jobs] = lambda: jobs
    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.clear()


def start_job(client: TestClient) -> str:
    response = client.post("/api/jobs", json=JOB)
    assert response.status_code == 202
    return response.json()["id"]


def finished_job(client: TestClient) -> str:
    job_id = start_job(client)
    client.get(f"/api/jobs/{job_id}/events")
    return job_id


def release(client: TestClient, compiler: FakeCompiler) -> None:
    assert client.portal is not None
    client.portal.call(compiler.release)


def test_status_reports_ok() -> None:
    response = TestClient(app).get("/api/status")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_fixed_tex_is_the_fixture() -> None:
    assert FIXED_TEX == FIXTURE_TEX


@pytest.mark.parametrize(
    "body",
    [
        pytest.param({"text": "ciao", "backend": "local"}, id="local"),
        pytest.param({"text": "ciao", "backend": "api"}, id="api"),
        pytest.param({"text": "", "backend": "local"}, id="empty-text"),
    ],
)
def test_create_job_accepts_the_request(client: TestClient, body: dict[str, str]) -> None:
    first = client.post("/api/jobs", json=body)
    second = client.post("/api/jobs", json=body)

    assert first.status_code == 202
    assert second.status_code == 202
    assert first.json()["id"] != second.json()["id"]


def test_job_compiles_the_fixed_tex(client: TestClient, compiler: FakeCompiler) -> None:
    finished_job(client)

    assert compiler.calls == [FIXTURE_TEX]


def test_events_of_a_succeeded_job_send_one_event(client: TestClient) -> None:
    job_id = start_job(client)

    for _ in range(2):
        response = client.get(f"/api/jobs/{job_id}/events")
        assert response.status_code == 200
        assert response.headers["content-type"].startswith("text/event-stream")
        assert response.content == SUCCEEDED_EVENT


def test_pdf_returns_the_compiler_bytes_inline(client: TestClient) -> None:
    job_id = finished_job(client)

    response = client.get(f"/api/jobs/{job_id}/pdf")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"] == "inline"
    assert response.content == PDF


def test_tex_returns_the_source_as_utf8_text(client: TestClient) -> None:
    job_id = finished_job(client)

    response = client.get(f"/api/jobs/{job_id}/tex")

    assert response.status_code == 200
    assert response.headers["content-type"] == "text/plain; charset=utf-8"
    assert response.text == FIXTURE_TEX
    assert "è" in response.text


def test_files_of_a_running_job_are_missing(client: TestClient, compiler: FakeCompiler) -> None:
    done_id = finished_job(client)
    compiler.outcomes.append("hold")
    running_id = start_job(client)

    for resource in ("pdf", "tex"):
        assert client.get(f"/api/jobs/{running_id}/{resource}").status_code == 404
        assert client.get(f"/api/jobs/{done_id}/{resource}").status_code == 200

    release(client, compiler)
    assert client.get(f"/api/jobs/{running_id}/events").content == SUCCEEDED_EVENT


def test_files_of_a_failed_job_are_missing(client: TestClient, compiler: FakeCompiler) -> None:
    done_id = finished_job(client)
    compiler.outcomes.append("fail")
    failed_id = finished_job(client)

    for resource in ("pdf", "tex"):
        assert client.get(f"/api/jobs/{failed_id}/{resource}").status_code == 404
        assert client.get(f"/api/jobs/{done_id}/{resource}").status_code == 200


def test_events_of_a_failed_job_close_without_events(
    client: TestClient, compiler: FakeCompiler
) -> None:
    compiler.outcomes.append("fail")
    job_id = start_job(client)

    for _ in range(2):
        response = client.get(f"/api/jobs/{job_id}/events")
        assert response.status_code == 200
        assert response.content == b""


def test_compiler_detail_reaches_the_failed_job_log(caplog: pytest.LogCaptureFixture) -> None:
    detail = "line 3: Undefined control sequence."
    responses = [
        httpx.Response(200, content=PDF, headers={"content-type": "application/pdf"}),
        httpx.Response(422, json={"detail": detail}),
    ]
    transport = httpx.MockTransport(lambda request: responses.pop(0))
    jobs = Jobs(CompilerClient("http://compiler.test", transport=transport).compile)
    app.dependency_overrides[get_jobs] = lambda: jobs
    try:
        with (
            TestClient(app) as client,
            caplog.at_level(logging.WARNING, logger="latex_pipeline.jobs"),
        ):
            done_id = finished_job(client)
            failed_id = start_job(client)
            events = client.get(f"/api/jobs/{failed_id}/events")

            assert events.status_code == 200
            assert events.content == b""
            for resource in ("pdf", "tex"):
                assert client.get(f"/api/jobs/{done_id}/{resource}").status_code == 200
    finally:
        app.dependency_overrides.clear()

    assert [record.getMessage() for record in caplog.records] == [
        f"job {failed_id} failed: compilation failed: {detail}"
    ]


@pytest.mark.parametrize("resource", ["events", "pdf", "tex"])
def test_second_success_removes_the_first_job(client: TestClient, resource: str) -> None:
    first_id = finished_job(client)
    second_id = finished_job(client)

    assert client.get(f"/api/jobs/{first_id}/{resource}").status_code == 404
    assert client.get(f"/api/jobs/{second_id}/{resource}").status_code == 200


@pytest.mark.parametrize("resource", ["events", "pdf", "tex"])
def test_unknown_job_is_missing(client: TestClient, resource: str) -> None:
    assert client.get(f"/api/jobs/missing/{resource}").status_code == 404


@pytest.mark.parametrize(
    "request_kwargs",
    [
        pytest.param({}, id="empty-body"),
        pytest.param(
            {"content": b"{nope", "headers": {"Content-Type": "application/json"}},
            id="not-json",
        ),
        pytest.param({"json": {"backend": "local"}}, id="missing-text"),
        pytest.param({"json": {"text": 1, "backend": "local"}}, id="text-number"),
        pytest.param({"json": {"text": None, "backend": "local"}}, id="text-null"),
        pytest.param({"json": {"text": "ciao"}}, id="missing-backend"),
        pytest.param({"json": {"text": "ciao", "backend": "altro"}}, id="backend-other"),
        pytest.param(
            {
                "content": b'{"text": NaN, "backend": "local"}',
                "headers": {"Content-Type": "application/json"},
            },
            id="text-nan",
        ),
        pytest.param(
            {"content": b"\xff\xfe", "headers": {"Content-Type": "application/octet-stream"}},
            id="binary-body",
        ),
    ],
)
def test_create_job_rejects_malformed_request(
    client: TestClient, compiler: FakeCompiler, request_kwargs: dict[str, Any]
) -> None:
    response = client.post("/api/jobs", **request_kwargs)

    assert response.status_code == 400
    assert compiler.calls == []
