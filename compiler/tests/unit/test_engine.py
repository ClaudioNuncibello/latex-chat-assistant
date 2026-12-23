import json
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import pytest

from latex_compiler.engine import (
    DETAIL_MAX_CHARS,
    ENGINE_SETTINGS,
    LOG_MAX_BYTES,
    MEMORY_LIMIT_BYTES,
    NO_MESSAGE_DETAIL,
    PDFLATEX_COMMAND,
    TIME_LIMIT_S,
    TIMEOUT_DETAIL,
    CompilationFailed,
    compile_latex,
    engine_environment,
    error_detail,
)

# Stands in for pdflatex. Control lines in document.tex: %%SLEEP=<s>, %%EXIT=<n>, %%NOPDF,
# and %%LOG, after which every line goes to document.log.
FAKE_ENGINE = """
import json, os, sys, time
from pathlib import Path

source = Path("document.tex").read_text(encoding="utf-8")
lines = source.splitlines()
for line in lines:
    if line.startswith("%%SLEEP="):
        time.sleep(float(line.removeprefix("%%SLEEP=")))
exit_code = 0
for line in lines:
    if line.startswith("%%EXIT="):
        exit_code = int(line.removeprefix("%%EXIT="))
if "%%LOG" in lines:
    log = lines[lines.index("%%LOG") + 1 :]
    Path("document.log").write_text("\\n".join(log) + "\\n", encoding="utf-8")
if "%%NOPDF" not in lines:
    report = {
        "cwd": os.getcwd(),
        "argv": sys.argv[1:],
        "tex": source,
        "env": {name: os.environ.get(name) for name in SETTING_NAMES},
    }
    Path("document.pdf").write_bytes(b"%PDF-fake\\n" + json.dumps(report).encode("utf-8"))
sys.exit(exit_code)
""".replace("SETTING_NAMES", repr(sorted(ENGINE_SETTINGS)))

FAKE_COMMAND = (sys.executable, "-c", FAKE_ENGINE, "document.tex")
FAKE_PDF_HEADER = b"%PDF-fake\n"


@pytest.fixture
def temp_root(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    return tmp_path


def compile_fake(tex: str, **kwargs: Any) -> bytes:
    return compile_latex(tex, command=FAKE_COMMAND, **kwargs)


def report_of(pdf: bytes) -> dict[str, Any]:
    assert pdf.startswith(FAKE_PDF_HEADER)
    return json.loads(pdf[len(FAKE_PDF_HEADER) :])


def failure_of(tex: str, **kwargs: Any) -> str:
    with pytest.raises(CompilationFailed) as excinfo:
        compile_fake(tex, **kwargs)
    return excinfo.value.detail


def test_success_returns_the_pdf_and_removes_the_folder(temp_root: Path) -> None:
    tex = "\\documentclass{article}\nPerché è così\n"

    report = report_of(compile_fake(tex))

    assert report["tex"] == tex
    assert report["argv"] == ["document.tex"]
    assert report["env"] == ENGINE_SETTINGS
    workdir = Path(report["cwd"]).resolve()
    assert workdir.name.startswith("compile-")
    assert workdir.parent == temp_root.resolve()
    assert list(temp_root.iterdir()) == []


def test_failure_with_a_pdf_reports_the_log_errors(temp_root: Path) -> None:
    tex = "%%EXIT=1\n%%LOG\n./document.tex:3: Undefined control sequence.\nl.3 \\foo\n"

    assert failure_of(tex) == "line 3: Undefined control sequence."
    assert list(temp_root.iterdir()) == []


@pytest.mark.parametrize(
    "tex",
    [
        pytest.param("%%NOPDF\n", id="exit-0-without-pdf-or-log"),
        pytest.param("%%EXIT=1\n", id="exit-1-without-log"),
        pytest.param("%%EXIT=1\n%%LOG\nThis is pdfTeX\n", id="log-without-errors"),
    ],
)
def test_failure_without_a_message_has_the_fixed_detail(temp_root: Path, tex: str) -> None:
    assert failure_of(tex) == NO_MESSAGE_DETAIL
    assert list(temp_root.iterdir()) == []


def test_time_limit_stops_the_engine_and_removes_the_folder(temp_root: Path) -> None:
    started = time.monotonic()

    assert failure_of("%%SLEEP=30\n", time_limit_s=0.5) == TIMEOUT_DETAIL
    assert time.monotonic() - started < 10
    assert list(temp_root.iterdir()) == []


def test_concurrent_compilations_use_separate_folders(temp_root: Path) -> None:
    with ThreadPoolExecutor(max_workers=2) as pool:
        pdfs = list(pool.map(compile_fake, ["%%SLEEP=0.3\n", "%%SLEEP=0.3\n"]))

    folders = {report_of(pdf)["cwd"] for pdf in pdfs}
    assert len(folders) == 2
    assert list(temp_root.iterdir()) == []


def test_lone_surrogate_is_written_as_a_question_mark(temp_root: Path) -> None:
    assert report_of(compile_fake("a\ud800b"))["tex"] == "a?b"


def test_engine_environment_overrides_the_tex_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("openin_any", "a")
    monkeypatch.setenv("KEPT_BY_ENGINE", "yes")

    environment = engine_environment()

    assert environment["KEPT_BY_ENGINE"] == "yes"
    assert {name: environment[name] for name in ENGINE_SETTINGS} == {
        "openin_any": "p",
        "openout_any": "p",
        "MKTEXTFM": "0",
        "MKTEXPK": "0",
        "MKTEXMF": "0",
        "max_print_line": "1000",
    }


def test_only_the_start_of_a_huge_log_is_read() -> None:
    filler = "x\n" * (LOG_MAX_BYTES // 2)
    tex = f"%%EXIT=1\n%%LOG\n! First error.\n{filler}! Late error.\n"

    assert failure_of(tex) == "First error."


def test_pdflatex_command_and_limits() -> None:
    assert PDFLATEX_COMMAND == (
        "prlimit",
        "--as=268435456",
        "--",
        "setpriv",
        "--no-new-privs",
        "--landlock-access=fs",
        "--landlock-rule=path-beneath:execute,read-file:/usr/bin/pdftex",
        "--landlock-rule=path-beneath:execute,read-file:/usr/lib",
        "--landlock-rule=path-beneath:read-file:/etc/texmf",
        "--landlock-rule=path-beneath:read-file:/usr/share/texmf",
        "--landlock-rule=path-beneath:read-file:/usr/share/texlive/texmf-dist",
        "--landlock-rule=path-beneath:read-file:/var/lib/texmf",
        "--landlock-rule=path-beneath:read-file,write-file,make-reg,truncate:.",
        "--",
        "pdflatex",
        "-no-shell-escape",
        "-interaction=nonstopmode",
        "-file-line-error",
        "document.tex",
    )
    assert TIME_LIMIT_S == 10
    assert MEMORY_LIMIT_BYTES == 256 * 1024 * 1024
    assert TIMEOUT_DETAIL == "compilation stopped: time limit of 10 s exceeded"
    assert NO_MESSAGE_DETAIL == "compilation failed without a LaTeX error message"


@pytest.mark.parametrize(
    ("log", "detail"),
    [
        pytest.param(
            "./document.tex:16: Undefined control sequence.\nl.16 \\foo\n",
            "line 16: Undefined control sequence.",
            id="file-line-error",
        ),
        pytest.param(
            "!pdfTeX error: pdflatex (file ecrm1095): Font ecrm1095 at 600 not found\n"
            " ==> Fatal error occurred, no output PDF file produced!\n",
            "pdfTeX error: pdflatex (file ecrm1095): Font ecrm1095 at 600 not found",
            id="pdftex-error",
        ),
        pytest.param(
            "./document.tex:4: Undefined control sequence.\nl.4 \\foo\n"
            "./document.tex:9: Missing $ inserted.\nl.9 x^2\n",
            "line 4: Undefined control sequence.\nline 9: Missing $ inserted.",
            id="two-errors-in-order",
        ),
        pytest.param(
            "! LaTeX Error: File `/etc/passwd.tex' not found.\n\n"
            "Type X to quit or <RETURN> to proceed.\nl.16 \\input{/etc/passwd}\n",
            "line 16: LaTeX Error: File `/etc/passwd.tex' not found.",
            id="bang-error-with-context-line",
        ),
        pytest.param(
            "! Emergency stop.\n*** (job aborted, no legal \\end found)\n",
            "Emergency stop.",
            id="bang-error-without-context-line",
        ),
        pytest.param(
            "! Missing number.\n! Emergency stop.\nl.5 \\foo\n",
            "Missing number.\nline 5: Emergency stop.",
            id="context-line-belongs-to-the-last-bang-error",
        ),
        pytest.param(
            "/usr/share/texlive/texmf-dist/tex/generic/babel/babel.sty:123: "
            "Package babel Error: Unknown option `klingon'.\n",
            "Package babel Error: Unknown option `klingon'.",
            id="error-in-another-file",
        ),
        pytest.param(
            "./document.tex:16: Emergency stop.\nl.16 \n"
            "./document.tex:16:  ==> Fatal error occurred, no output PDF file produced!\n"
            "!  ==> Fatal error occurred, no output PDF file produced!\nl.16 \n",
            "line 16: Emergency stop.",
            id="fatal-summary-dropped",
        ),
        pytest.param(
            "This is pdfTeX, Version 3.141592653-2.6-1.40.26\nOutput written on document.pdf.\n",
            "",
            id="no-errors",
        ),
    ],
)
def test_error_detail(log: str, detail: str) -> None:
    assert error_detail(log) == detail


def test_error_detail_is_cut_to_the_maximum_length() -> None:
    log = "".join(
        f"./document.tex:{n}: Undefined control sequence.\nl.{n} \\foo\n" for n in range(1, 201)
    )

    detail = error_detail(log)

    assert len(detail) == DETAIL_MAX_CHARS
    assert detail.startswith("line 1: Undefined control sequence.\n")
