import asyncio
import logging

import pytest

from latex_pipeline.compiler_client import CompilerError
from latex_pipeline.jobs import Document, Jobs

PDF = b"%PDF-1.7 fake"
TEX = "\\documentclass{article} Perché"


async def compile_ok(tex: str) -> bytes:
    return PDF


async def compile_fails(tex: str) -> bytes:
    raise CompilerError("connection refused")


class HeldCompiler:
    """Returns PDF, but each call waits until release() is called."""

    def __init__(self) -> None:
        self.calls: list[str] = []
        self._release = asyncio.Event()

    async def __call__(self, tex: str) -> bytes:
        self.calls.append(tex)
        await self._release.wait()
        return PDF

    def release(self) -> None:
        self._release.set()


def test_start_returns_before_the_compiler_answers() -> None:
    async def main() -> None:
        compiler = HeldCompiler()
        jobs = Jobs(compiler)

        job = jobs.start(TEX)
        waiter = asyncio.create_task(job.wait())
        await asyncio.sleep(0.01)

        assert compiler.calls == [TEX]
        assert job.document is None
        assert not waiter.done()
        assert jobs.get(job.id) is job

        compiler.release()
        assert await waiter is True

    asyncio.run(main())


def test_jobs_get_different_ids() -> None:
    async def main() -> None:
        jobs = Jobs(compile_ok)
        first = jobs.start(TEX)
        second = jobs.start(TEX)
        await first.wait()
        await second.wait()

        assert first.id != second.id

    asyncio.run(main())


def test_succeeded_job_holds_its_tex_and_pdf() -> None:
    async def main() -> None:
        jobs = Jobs(compile_ok)
        job = jobs.start(TEX)

        assert await job.wait() is True
        assert job.document == Document(tex=TEX, pdf=PDF)

    asyncio.run(main())


def test_wait_during_and_after_the_job_gives_the_same_outcome() -> None:
    async def main() -> None:
        compiler = HeldCompiler()
        job = Jobs(compiler).start(TEX)
        during = asyncio.create_task(job.wait())
        await asyncio.sleep(0.01)

        compiler.release()

        assert await during is True
        assert await job.wait() is True

    asyncio.run(main())


def test_compiler_error_fails_the_job_and_the_next_one_succeeds(
    caplog: pytest.LogCaptureFixture,
) -> None:
    outcomes = [compile_fails, compile_ok]

    async def compile_tex(tex: str) -> bytes:
        return await outcomes.pop(0)(tex)

    async def main() -> None:
        jobs = Jobs(compile_tex)
        failed = jobs.start(TEX)

        assert await failed.wait() is False
        assert failed.document is None
        assert jobs.get(failed.id) is failed

        succeeded = jobs.start(TEX)
        assert await succeeded.wait() is True

    with caplog.at_level(logging.WARNING, logger="latex_pipeline.jobs"):
        asyncio.run(main())

    assert len(caplog.records) == 1
    assert "connection refused" in caplog.records[0].getMessage()


def test_failure_log_names_the_job(caplog: pytest.LogCaptureFixture) -> None:
    async def main() -> str:
        job = Jobs(compile_fails).start(TEX)
        await job.wait()
        return job.id

    with caplog.at_level(logging.WARNING, logger="latex_pipeline.jobs"):
        job_id = asyncio.run(main())

    assert job_id in caplog.records[0].getMessage()


def test_second_succeeded_job_replaces_the_first() -> None:
    async def main() -> None:
        jobs = Jobs(compile_ok)
        first = jobs.start(TEX)
        await first.wait()
        second = jobs.start(TEX)
        await second.wait()

        assert jobs.get(first.id) is None
        assert jobs.get(second.id) is second

    asyncio.run(main())


def test_running_and_failed_jobs_keep_the_last_success() -> None:
    compiler = HeldCompiler()
    outcomes = [compile_ok, compile_fails, compiler]

    async def compile_tex(tex: str) -> bytes:
        return await outcomes.pop(0)(tex)

    async def main() -> None:
        jobs = Jobs(compile_tex)
        first = jobs.start(TEX)
        await first.wait()

        failed = jobs.start(TEX)
        await failed.wait()
        running = jobs.start(TEX)
        await asyncio.sleep(0.01)

        assert jobs.get(first.id) is first
        assert first.document == Document(tex=TEX, pdf=PDF)

        compiler.release()
        await running.wait()

    asyncio.run(main())


def test_unexpected_error_ends_the_job_as_failed() -> None:
    async def compile_tex(tex: str) -> bytes:
        raise RuntimeError("boom")

    async def main() -> None:
        job = Jobs(compile_tex).start(TEX)

        assert await asyncio.wait_for(job.wait(), timeout=1) is False
        assert job.document is None

    asyncio.run(main())


def test_get_unknown_id_gives_none() -> None:
    assert Jobs(compile_ok).get("missing") is None
