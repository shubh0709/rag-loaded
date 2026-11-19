import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app import __version__, operations
from app.config import get_settings
from app.database import schema_ready
from app.routers import (
    api,
    chat,
    connections,
    data_browser,
    evaluation,
    identity,
    imports,
    pages,
    retrieval,
)

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    if settings.app_env in {"staging", "production"} and not schema_ready():
        raise RuntimeError("database is unavailable or schema is incompatible")
    yield


app = FastAPI(
    title=settings.app_name,
    version=__version__,
    description="FastAPI service with a server-rendered HTML/CSS frontend.",
    lifespan=lifespan,
)


@app.middleware("http")
async def trace_request(request: Request, call_next):
    if settings.eval_staging_enabled and request.url.path not in {
        "/api/evaluation/run",
        "/api/health",
        "/api/ready",
    }:
        return JSONResponse(status_code=404, content={"detail": "Not found"})
    identifier = operations.new_trace_id()
    token = operations.trace_id.set(identifier)
    started = time.monotonic()
    try:
        with operations.span("http_request", run_id=identifier, method=request.method):
            try:
                response = await call_next(request)
                response.headers["X-Trace-ID"] = identifier
                route = request.scope.get("route")
                operations.event(
                    "http",
                    method=request.method,
                    route=route.path if route else "unmatched",
                    status=response.status_code,
                    duration_ms=round((time.monotonic() - started) * 1000, 2),
                )
                return response
            except Exception:
                route = request.scope.get("route")
                operations.event(
                    "http",
                    method=request.method,
                    route=route.path if route else "unmatched",
                    status=500,
                    duration_ms=round((time.monotonic() - started) * 1000, 2),
                )
                raise
    finally:
        operations.trace_id.reset(token)


app.mount("/static", StaticFiles(directory=str(settings.static_dir)), name="static")

app.include_router(pages.router)
app.include_router(api.router)
app.include_router(identity.router)
app.include_router(connections.router)
app.include_router(imports.router)
app.include_router(retrieval.router)
app.include_router(chat.router)
app.include_router(data_browser.router)
if settings.app_env == "staging" and settings.eval_staging_enabled:
    app.include_router(evaluation.router)
