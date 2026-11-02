from datetime import UTC, datetime
from typing import Annotated

from pydantic import BaseModel, Field


class NoteBase(BaseModel):
    title: Annotated[str, Field(min_length=1, max_length=120)]
    body: Annotated[str, Field(default="", max_length=2000)]


class NoteCreate(NoteBase):
    pass


class Note(NoteBase):
    id: int
    created_at: datetime

    @classmethod
    def new(cls, note_id: int, payload: NoteCreate) -> "Note":
        return cls(
            id=note_id,
            title=payload.title,
            body=payload.body,
            created_at=datetime.now(UTC),
        )


class HealthResponse(BaseModel):
    status: str
    app: str
    environment: str
    notes_count: int
