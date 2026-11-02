from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app import __version__
from app.config import get_settings
from app.routers import api, pages
from app.schemas import NoteCreate
from app.store import count_notes, create_note

settings = get_settings()

SEED_NOTES = (
    NoteCreate(title="Welcome", body="This page is rendered by FastAPI + Jinja2."),
    NoteCreate(title="Try the API", body="POST /api/notes to add your own entry."),
)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    if count_notes() == 0:
        for note in SEED_NOTES:
            create_note(note)
    yield


app = FastAPI(
    title=settings.app_name,
    version=__version__,
    description="FastAPI service with a server-rendered HTML/CSS frontend.",
    lifespan=lifespan,
)

app.mount("/static", StaticFiles(directory=str(settings.static_dir)), name="static")

app.include_router(pages.router)
app.include_router(api.router)
