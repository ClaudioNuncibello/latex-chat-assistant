from collections.abc import AsyncIterator
from pathlib import Path
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from fastapi.sse import EventSourceResponse, ServerSentEvent
from pydantic import BaseModel, StrictStr

from latex_pipeline.compiler_client import CompilerClient, compiler_url
from latex_pipeline.jobs import Document, Job, Jobs

FIXED_TEX = (Path(__file__).resolve().parents[1] / "fixtures" / "document.tex").read_text(
    encoding="utf-8"
)

app = FastAPI()

_jobs = Jobs(CompilerClient(compiler_url()).compile)


def get_jobs() -> Jobs:
    return _jobs


JobsDep = Annotated[Jobs, Depends(get_jobs)]


class JobRequest(BaseModel):
    text: StrictStr
    backend: Literal["local", "api"]


# The rejected input is left out because NaN or raw bytes can't be written back as JSON
@app.exception_handler(RequestValidationError)
async def reject_malformed_request(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = [{key: error[key] for key in ("type", "loc", "msg")} for error in exc.errors()]
    return JSONResponse(status_code=400, content={"detail": errors})


# The 404 has to come from a dependency: once the event stream has started,
# the status code can no longer change.
async def find_job(job_id: str, jobs: JobsDep) -> Job:
    job = jobs.get(job_id)
    if job is None:
        raise HTTPException(status_code=404)
    return job


JobDep = Annotated[Job, Depends(find_job)]


async def find_document(job: JobDep) -> Document:
    if job.document is None:
        raise HTTPException(status_code=404)
    return job.document


DocumentDep = Annotated[Document, Depends(find_document)]


@app.get("/api/status")
def status() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/jobs", status_code=202)
async def create_job(request: JobRequest, jobs: JobsDep) -> dict[str, str]:
    job = jobs.start(FIXED_TEX)
    return {"id": job.id}


@app.get("/api/jobs/{job_id}/events", response_class=EventSourceResponse)
async def job_events(job: JobDep) -> AsyncIterator[ServerSentEvent]:
    if await job.wait():
        yield ServerSentEvent(event="succeeded", data={})


@app.get("/api/jobs/{job_id}/pdf")
async def job_pdf(document: DocumentDep) -> Response:
    return Response(
        content=document.pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": "inline"},
    )


@app.get("/api/jobs/{job_id}/tex")
async def job_tex(document: DocumentDep) -> Response:
    return Response(content=document.tex, media_type="text/plain")
