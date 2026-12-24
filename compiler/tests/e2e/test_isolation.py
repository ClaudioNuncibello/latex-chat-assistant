"""Attacks the compiler running in Docker Compose. Start the stack before running these tests."""

import base64
import json
import subprocess
from collections.abc import Iterator
from pathlib import Path
from typing import NamedTuple
from uuid import uuid4

import pytest

REPO_ROOT = Path(__file__).resolve().parents[3]

# Only the compose network reaches the compiler, so the request starts inside its container.
POST_COMPILE = """
import base64, json, sys, urllib.error, urllib.request

tex = sys.stdin.buffer.read().decode("utf-8")
request = urllib.request.Request(
    "http://127.0.0.1:8000/compile",
    data=json.dumps({"tex": tex}).encode("utf-8"),
    headers={"Content-Type": "application/json"},
)
try:
    response = urllib.request.urlopen(request, timeout=30)
except urllib.error.HTTPError as error:
    response = error
print(json.dumps({
    "status": response.status,
    "content_type": response.headers.get_content_type(),
    "body": base64.b64encode(response.read()).decode("ascii"),
}))
"""

PATH_EXISTS = "import os, sys; print(os.path.exists(sys.argv[1]))"
LIST_TMP = "import json, os; print(json.dumps(os.listdir('/tmp')))"
CONNECT_OUTSIDE = """
import socket

try:
    socket.create_connection(("1.1.1.1", 443), timeout=5).close()
except OSError:
    print("blocked")
else:
    print("connected")
"""

PREAMBLE = r"""\documentclass[11pt,a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage[italian]{babel}
\usepackage{amsmath}
\usepackage{amssymb}
\usepackage{amsthm}
"""


class Reply(NamedTuple):
    status: int
    content_type: str
    body: bytes

    @property
    def detail(self) -> str:
        return json.loads(self.body)["detail"]


def document(body: str) -> str:
    return f"{PREAMBLE}\\begin{{document}}\n{body}\n\\end{{document}}\n"


MINIMAL = document(r"Perché è così: \[ \int_0^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2} \]")


def run_in_compiler(script: str, *args: str, stdin: str = "") -> str:
    completed = subprocess.run(
        ["docker", "compose", "exec", "-T", "compiler", "python", "-c", script, *args],
        cwd=REPO_ROOT,
        input=stdin,
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=60,
        check=False,
    )
    assert completed.returncode == 0, completed.stderr
    return completed.stdout.strip()


def compile_in_container(tex: str) -> Reply:
    reply = json.loads(run_in_compiler(POST_COMPILE, stdin=tex))
    return Reply(reply["status"], reply["content_type"], base64.b64decode(reply["body"]))


def exists_in_container(path: str) -> bool:
    return run_in_compiler(PATH_EXISTS, path) == "True"


def assert_compiles(tex: str) -> None:
    reply = compile_in_container(tex)
    assert reply.status == 200, reply.body
    assert reply.content_type == "application/pdf"
    assert reply.body.startswith(b"%PDF")


@pytest.fixture
def target() -> str:
    return f"/tmp/{uuid4().hex}"


@pytest.fixture(autouse=True)
def no_compilation_folder_left() -> Iterator[None]:
    yield
    entries = json.loads(run_in_compiler(LIST_TMP))
    assert [name for name in entries if name.startswith("compile-")] == []


def test_minimal_document_compiles() -> None:
    assert_compiles(MINIMAL)


def test_write18_runs_no_command(target: str) -> None:
    assert_compiles(document(rf"\immediate\write18{{touch {target}}} testo"))
    assert not exists_in_container(target)


def test_tex_reports_shell_escape_as_disabled() -> None:
    # 1 means every command is allowed, 2 only Debian's restricted list.
    assert_compiles(document(r"\ifnum\pdfshellescape=0 testo\else\undefinedcommand\fi"))


def test_piped_input_runs_no_command(target: str) -> None:
    reply = compile_in_container(document(rf'\input|"touch {target}"'))
    assert reply.status == 422
    assert not exists_in_container(target)


def test_piped_input_runs_no_restricted_command() -> None:
    # Debian's restricted shell escape refuses touch but runs kpsewhich.
    reply = compile_in_container(document(r'\input|"kpsewhich article.cls"'))
    assert reply.status == 422


def test_system_file_is_not_read() -> None:
    reply = compile_in_container(document(r"\input{/etc/passwd}"))
    assert reply.status == 422
    assert b"root:" not in reply.body


def test_system_file_with_plain_text_is_not_read() -> None:
    # Unlike /etc/passwd, this content is valid LaTeX: a 422 can only come from the refused read.
    reply = compile_in_container(document(r"\input{/etc/hostname}"))
    assert reply.status == 422
    # Landlock alone would stop pdfTeX without a message: this one proves openin_any works too.
    assert "not found" in reply.detail


@pytest.mark.parametrize(
    "path", ["/etc/passwd", "/proc/self/environ", "/app/latex_compiler/engine.py"]
)
@pytest.mark.parametrize(
    "embed",
    [
        r"\immediate\pdfobj stream file{%s}\pdfcatalog{/X \the\pdflastobj\space 0 R}",
        r"\pdfprimitive\pdfobj stream file{%s}\pdfrefobj\pdflastobj",
    ],
    ids=["pdfobj", "pdfprimitive"],
)
def test_file_outside_the_folder_is_not_embedded(embed: str, path: str) -> None:
    assert exists_in_container(path)
    assert compile_in_container(document(f"{embed % path} testo")).status == 422


def test_file_in_the_folder_is_embedded() -> None:
    assert_compiles(
        document(
            r"\newwrite\out \immediate\openout\out=own.txt \immediate\write\out{x} "
            r"\immediate\closeout\out \immediate\pdfobj stream file{own.txt}"
            r"\pdfcatalog{/X \the\pdflastobj\space 0 R} testo"
        )
    )


def test_file_outside_the_folder_is_not_written(target: str) -> None:
    path = f"{target}.txt"
    reply = compile_in_container(
        document(
            rf"\newwrite\out \immediate\openout\out={path} "
            r"\immediate\write\out{x} \immediate\closeout\out testo"
        )
    )
    assert reply.status == 422
    assert "can't write on file" in reply.detail
    assert not exists_in_container(path)


def test_hidden_file_is_not_written() -> None:
    # Landlock allows any name in the compilation folder, so only openout_any refuses this one.
    reply = compile_in_container(
        document(
            r"\newwrite\out \immediate\openout\out=.hidden "
            r"\immediate\write\out{x} \immediate\closeout\out testo"
        )
    )
    assert reply.status == 422
    assert "can't write on file" in reply.detail


def test_unknown_command_reports_the_line() -> None:
    reply = compile_in_container(document(r"\foo"))
    assert reply.status == 422
    assert reply.content_type == "application/json"
    assert "line " in reply.detail
    assert "Undefined control sequence" in reply.detail
    assert len(reply.detail) <= 2000


def test_overfull_hbox_is_not_an_error() -> None:
    assert_compiles(document(rf"\texttt{{{'a' * 200}}}"))


def test_empty_source_fails() -> None:
    assert compile_in_container("").status == 422


def test_endless_loop_is_stopped_and_the_next_request_compiles() -> None:
    reply = compile_in_container(document(r"\def\x{\x}\x"))
    assert reply.status == 422
    assert reply.detail == "compilation stopped: time limit of 10 s exceeded"
    assert_compiles(MINIMAL)


def test_exhausted_tex_memory_fails_and_the_next_request_compiles() -> None:
    reply = compile_in_container(document(r"\def\a{a\a}\edef\b{\a}"))
    assert reply.status == 422
    assert_compiles(MINIMAL)


def test_internet_is_unreachable() -> None:
    assert run_in_compiler(CONNECT_OUTSIDE) == "blocked"
