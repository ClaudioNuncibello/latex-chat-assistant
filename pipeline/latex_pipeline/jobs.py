import asyncio
import logging
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from uuid import uuid4

from latex_pipeline.compiler_client import CompilerError

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Document:
    tex: str
    pdf: bytes


class Job:
    def __init__(self) -> None:
        self.id = uuid4().hex
        self.document: Document | None = None
        self._finished = asyncio.Event()

    async def wait(self) -> bool:
        """Wait for the job to end and tell whether it succeeded."""
        await self._finished.wait()
        return self.document is not None


class Jobs:
    def __init__(self, compile_tex: Callable[[str], Awaitable[bytes]]) -> None:
        self._compile_tex = compile_tex
        self._jobs: dict[str, Job] = {}
        self._latest_id: str | None = None
        # The event loop only keeps weak references to tasks, so running ones are held here.
        self._tasks: set[asyncio.Task[None]] = set()

    def start(self, tex: str) -> Job:
        """Register a job and run it in the background. Call it from a running event loop."""
        job = Job()
        self._jobs[job.id] = job
        task = asyncio.create_task(self._run(job, tex))
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
        return job

    def get(self, job_id: str) -> Job | None:
        return self._jobs.get(job_id)

    async def _run(self, job: Job, tex: str) -> None:
        try:
            pdf = await self._compile_tex(tex)
        except CompilerError as exc:
            logger.warning("job %s failed: %s", job.id, exc)
        else:
            job.document = Document(tex=tex, pdf=pdf)
            if self._latest_id is not None:
                del self._jobs[self._latest_id]
            self._latest_id = job.id
        finally:
            job._finished.set()
