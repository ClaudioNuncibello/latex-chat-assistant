import asyncio
import os

import httpx

DEFAULT_COMPILER_URL = "http://compiler:8000"


def compiler_url() -> str:
    return os.environ.get("COMPILER_URL", DEFAULT_COMPILER_URL)


class CompilerError(Exception):
    """The compiler did not return a PDF."""


def _error_detail(response: httpx.Response) -> str | None:
    try:
        body = response.json()
    except ValueError:
        return None
    detail = body.get("detail") if isinstance(body, dict) else None
    return detail if isinstance(detail, str) else None


class CompilerClient:
    def __init__(
        self,
        base_url: str,
        *,
        timeout_s: float = 30.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._base_url = base_url
        self._timeout_s = timeout_s
        self._transport = transport

    async def compile(self, tex: str) -> bytes:
        try:
            # httpx timeouts apply to each read or write, not to the whole call,
            # so the overall limit comes from asyncio.timeout.
            async with (
                asyncio.timeout(self._timeout_s),
                httpx.AsyncClient(
                    base_url=self._base_url, timeout=None, transport=self._transport
                ) as client,
            ):
                response = await client.post("/compile", json={"tex": tex})
        except TimeoutError as exc:
            raise CompilerError(f"no answer within {self._timeout_s} s") from exc
        except httpx.HTTPError as exc:
            raise CompilerError(f"request failed: {exc!r}") from exc

        if response.status_code == 422:
            detail = _error_detail(response)
            if detail is not None:
                # The document controls this text: a line break in it would forge a log line.
                raise CompilerError(f"compilation failed: {' | '.join(detail.splitlines())}")
        if response.status_code != 200:
            raise CompilerError(f"unexpected status {response.status_code}")
        content_type = response.headers.get("content-type", "")
        if content_type.split(";")[0].strip() != "application/pdf":
            raise CompilerError(f"unexpected content type {content_type!r}")
        return response.content
