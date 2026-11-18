"""Content-free operational events correlated by a server-generated trace ID."""

import json
import logging
import time
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import UTC, datetime
from functools import lru_cache
from uuid import UUID, uuid4

from langsmith import Client, trace, tracing_context

from app.config import get_settings

trace_id: ContextVar[str | None] = ContextVar("trace_id", default=None)
logger = logging.getLogger("rag_loaded.operations")
logger.setLevel(logging.INFO)
logger.addHandler(logging.StreamHandler())


def _log(stage: str, **fields: str | int | float) -> None:
    logger.info(
        json.dumps(
            {
                "at": datetime.now(UTC).isoformat(),
                "stage": stage,
                "trace_id": trace_id.get(),
                **fields,
            }
        )
    )


def event(stage: str, **fields: str | int | float) -> None:
    _log(stage, **fields)
    with _langsmith_run(f"event.{stage}", fields):
        pass


@lru_cache
def _client(api_key: str, endpoint: str) -> Client:
    return Client(api_key=api_key, api_url=endpoint)


@contextmanager
def _langsmith_run(stage: str, fields: dict, run_id: str | None = None):
    settings = get_settings()
    if not settings.langsmith_tracing or not settings.langsmith_api_key:
        yield
        return
    client = _client(settings.langsmith_api_key, settings.langsmith_endpoint)
    started = time.monotonic()
    failure = None
    with tracing_context(enabled=True, client=client, project_name=settings.langsmith_project):
        with trace(
            stage,
            inputs=fields,
            metadata={"trace_id": trace_id.get()},
            run_id=UUID(hex=run_id) if run_id else None,
        ) as run:
            try:
                yield
            except BaseException as exc:
                # Exit the SDK context cleanly so exception messages and source text stay private.
                failure = exc
                run.end(outputs={"outcome": "error", "error_type": type(exc).__name__})
            else:
                run.end(
                    outputs={
                        "outcome": "ok",
                        "duration_ms": round((time.monotonic() - started) * 1000, 2),
                    }
                )
    if failure is not None:
        raise failure.with_traceback(failure.__traceback__)


@contextmanager
def span(stage: str, *, run_id: str | None = None, **fields: str | int | float):
    started = time.monotonic()
    try:
        with _langsmith_run(stage, fields, run_id):
            yield
    except Exception:
        _log(stage, outcome="error", duration_ms=round((time.monotonic() - started) * 1000, 2))
        raise
    else:
        _log(stage, outcome="ok", duration_ms=round((time.monotonic() - started) * 1000, 2))


def new_trace_id() -> str:
    return uuid4().hex
