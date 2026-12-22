from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, StrictStr

FIXED_PDF = (Path(__file__).resolve().parents[1] / "fixtures" / "document.pdf").read_bytes()

app = FastAPI()


class CompileRequest(BaseModel):
    tex: StrictStr


# The pipeline must tell a malformed request apart from LaTeX that fails to compile,
# so validation errors use 400 instead of FastAPI's default 422.
# The rejected input is left out because NaN or raw bytes can't be written back as JSON.
@app.exception_handler(RequestValidationError)
async def reject_malformed_request(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = [{key: error[key] for key in ("type", "loc", "msg")} for error in exc.errors()]
    return JSONResponse(status_code=400, content={"detail": errors})


@app.post("/compile")
def compile_tex(request: CompileRequest) -> Response:
    return Response(content=FIXED_PDF, media_type="application/pdf")
