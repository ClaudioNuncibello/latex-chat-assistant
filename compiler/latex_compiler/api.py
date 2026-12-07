from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, StrictStr

FIXED_PDF = (Path(__file__).resolve().parents[1] / "fixtures" / "document.pdf").read_bytes()

app = FastAPI()


class CompileRequest(BaseModel):
    tex: StrictStr


# The pipeline must tell a malformed request apart from LaTeX that fails to compile,
# so validation errors use 400 instead of FastAPI's default 422.
@app.exception_handler(RequestValidationError)
async def reject_malformed_request(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(status_code=400, content={"detail": jsonable_encoder(exc.errors())})


@app.post("/compile")
def compile_tex(request: CompileRequest) -> Response:
    return Response(content=FIXED_PDF, media_type="application/pdf")
