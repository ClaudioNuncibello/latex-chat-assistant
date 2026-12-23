import os
import re
import subprocess
import tempfile
from collections.abc import Sequence
from pathlib import Path

TIME_LIMIT_S = 10
MEMORY_LIMIT_BYTES = 256 * 1024 * 1024
DETAIL_MAX_CHARS = 2000
# Parsing takes about 17 times the size of the log, and it runs outside the prlimit of pdflatex.
LOG_MAX_BYTES = 1024 * 1024
TIMEOUT_DETAIL = f"compilation stopped: time limit of {TIME_LIMIT_S} s exceeded"
NO_MESSAGE_DETAIL = "compilation failed without a LaTeX error message"

SOURCE_NAME = "document.tex"
# openin_any does not cover every primitive that opens a file (\pdfobj is one), so Landlock makes
# the kernel refuse any path not listed here. See docs/adr/0003-landlock-confines-pdflatex.md.
FILE_ACCESS_RULES = (
    "execute,read-file:/usr/bin/pdftex",
    "execute,read-file:/usr/lib",
    "read-file:/etc/texmf",
    "read-file:/usr/share/texmf",
    "read-file:/usr/share/texlive/texmf-dist",
    "read-file:/var/lib/texmf",
    "read-file,write-file,make-reg,truncate:.",
)
# prlimit and setpriv exec in place, so the process killed on timeout is pdflatex itself.
# No -halt-on-error: the log has to hold every error, not only the first one.
PDFLATEX_COMMAND = (
    "prlimit",
    f"--as={MEMORY_LIMIT_BYTES}",
    "--",
    "setpriv",
    "--no-new-privs",
    "--landlock-access=fs",
    *(f"--landlock-rule=path-beneath:{rule}" for rule in FILE_ACCESS_RULES),
    "--",
    "pdflatex",
    "-no-shell-escape",
    "-interaction=nonstopmode",
    "-file-line-error",
    SOURCE_NAME,
)

ENGINE_SETTINGS = {
    # TeX Live reads any path by default; "p" keeps reads and writes inside the working folder.
    "openin_any": "p",
    "openout_any": "p",
    # A missing font runs mktextfm even with -no-shell-escape.
    "MKTEXTFM": "0",
    "MKTEXPK": "0",
    "MKTEXMF": "0",
    # Stops the log from wrapping at 79 characters, so each message stays on one line.
    "max_print_line": "1000",
}

_FILE_LINE_ERROR = re.compile(r"^(?P<file>[^\s:]+):(?P<line>\d+): (?P<message>.*)$")
# pdfTeX's own errors have no space after the "!".
_BANG_ERROR = re.compile(r"^!(?: |(?=pdfTeX error))(?P<message>.*)$")
_CONTEXT_LINE = re.compile(r"^l\.(?P<line>\d+) ")
_FATAL_SUMMARY = "==> Fatal error occurred"


class CompilationFailed(Exception):
    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


def engine_environment() -> dict[str, str]:
    return {**os.environ, **ENGINE_SETTINGS}


def compile_latex(
    tex: str,
    *,
    command: Sequence[str] = PDFLATEX_COMMAND,
    time_limit_s: float = TIME_LIMIT_S,
) -> bytes:
    with tempfile.TemporaryDirectory(prefix="compile-") as workdir:
        folder = Path(workdir)
        (folder / SOURCE_NAME).write_bytes(tex.encode("utf-8", errors="replace"))
        try:
            completed = subprocess.run(
                list(command),
                cwd=folder,
                env=engine_environment(),
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=time_limit_s,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise CompilationFailed(TIMEOUT_DETAIL) from exc

        pdf = folder / "document.pdf"
        if completed.returncode == 0 and pdf.is_file():
            return pdf.read_bytes()
        log = folder / "document.log"
        detail = ""
        if log.is_file():
            with log.open("rb") as log_file:
                start = log_file.read(LOG_MAX_BYTES)
            detail = error_detail(start.decode("utf-8", errors="replace"))
        raise CompilationFailed(detail or NO_MESSAGE_DETAIL)


def error_detail(log: str) -> str:
    """The LaTeX errors of a pdflatex log, one per line, without paths of other files."""
    errors: list[tuple[str, str | None]] = []
    # A "!" error takes its line number from the first "l.N" that follows it.
    awaiting_line = False
    for text in log.splitlines():
        if match := _FILE_LINE_ERROR.match(text):
            awaiting_line = False
            message = match["message"]
            if not message.strip().startswith(_FATAL_SUMMARY):
                line = match["line"] if match["file"] == f"./{SOURCE_NAME}" else None
                errors.append((message, line))
        elif match := _BANG_ERROR.match(text):
            message = match["message"]
            awaiting_line = not message.strip().startswith(_FATAL_SUMMARY)
            if awaiting_line:
                errors.append((message, None))
        elif awaiting_line and (match := _CONTEXT_LINE.match(text)):
            errors[-1] = (errors[-1][0], match["line"])
            awaiting_line = False
    detail = "\n".join(f"line {line}: {message}" if line else message for message, line in errors)
    return detail[:DETAIL_MAX_CHARS]
