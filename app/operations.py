"""Content-free operational events correlated by a server-generated trace ID."""

import json
import logging
import time
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import UTC, datetime
from uuid import uuid4

trace_id: ContextVar[str | None] = ContextVar("trace_id", default=None)
logger = logging.getLogger("rag_loaded.operations")
logger.setLevel(logging.INFO)
logger.addHandler(logging.StreamHandler())


def event(stage: str, **fields: str | int | float) -> None:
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


@contextmanager
def span(stage: str):
    started = time.monotonic()
    try:
        yield
    except Exception:
        event(stage, outcome="error", duration_ms=round((time.monotonic() - started) * 1000, 2))
        raise
    else:
        event(stage, outcome="ok", duration_ms=round((time.monotonic() - started) * 1000, 2))


def new_trace_id() -> str:
    return uuid4().hex
