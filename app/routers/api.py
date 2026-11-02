from fastapi import APIRouter, HTTPException, status

from app.config import get_settings
from app.schemas import HealthResponse, Note, NoteCreate
from app.store import count_notes, create_note, delete_note, get_note, list_notes

router = APIRouter(prefix="/api", tags=["api"])
settings = get_settings()


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        environment=settings.app_env,
        notes_count=count_notes(),
    )


@router.get("/notes", response_model=list[Note])
def read_notes() -> list[Note]:
    return list_notes()


@router.post("/notes", response_model=Note, status_code=status.HTTP_201_CREATED)
def add_note(payload: NoteCreate) -> Note:
    return create_note(payload)


@router.get("/notes/{note_id}", response_model=Note)
def read_note(note_id: int) -> Note:
    note = get_note(note_id)
    if note is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return note


@router.delete("/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_note(note_id: int) -> None:
    if not delete_note(note_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
