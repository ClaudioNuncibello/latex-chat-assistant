from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, StrictStr

from latex_compiler.engine import CompilationFailed, compile_latex

app = FastAPI()


def get_compile_latex() -> Callable[[str], bytes]:
    return compile_latex


CompileLatexDep = Annotated[Callable[[str], bytes], Depends(get_compile_latex)]


class CompileRequest(BaseModel):
    tex: StrictStr


# The pipeline must tell a malformed request apart from LaTeX that fails to compile,
# so validation errors use 400 instead of FastAPI's default 422.
# The rejected input is left out because NaN or raw bytes can't be written back as JSON.
@app.exception_handler(RequestValidationError)
async def reject_malformed_request(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = [{key: error[key] for key in ("type", "loc", "msg")} for error in exc.errors()]
    return JSONResponse(status_code=400, content={"detail": errors})


# A plain def, so FastAPI runs it in a worker thread and compilations don't block each other.
@app.post("/compile")
def compile_tex(request: CompileRequest, compile_latex_fn: CompileLatexDep) -> Response:
    try:
        pdf = compile_latex_fn(request.tex)
    except CompilationFailed as exc:
        return JSONResponse(status_code=422, content={"detail": exc.detail})
    return Response(content=pdf, media_type="application/pdf")
