from fastapi import APIRouter, HTTPException, status
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.database import schema_ready
from app.identity import CurrentIdentity
from app.schemas import HealthResponse, Note, NoteCreate
from app.store import create_note, delete_note, get_note, list_notes

router = APIRouter(prefix="/api", tags=["api"])
settings = get_settings()


@router.get("/ready", response_model=None)
def ready() -> dict[str, str] | JSONResponse:
    if not schema_ready():
        return JSONResponse(status_code=503, content={"status": "unavailable"})
    return {"status": "ready"}


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        environment=settings.app_env,
    )


@router.get("/notes", response_model=list[Note])
def read_notes(identity: CurrentIdentity) -> list[Note]:
    return list_notes(identity)


@router.post("/notes", response_model=Note, status_code=status.HTTP_201_CREATED)
def add_note(payload: NoteCreate, identity: CurrentIdentity) -> Note:
    return create_note(identity, payload)


@router.get("/notes/{note_id}", response_model=Note)
def read_note(note_id: int, identity: CurrentIdentity) -> Note:
    note = get_note(identity, note_id)
    if note is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return note


@router.delete("/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_note(note_id: int, identity: CurrentIdentity) -> None:
    if not delete_note(identity, note_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
