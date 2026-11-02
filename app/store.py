"""In-memory note store used by the demo API.

Swapping this for a real database is the intended next step: keep the same
function signatures and the routers/API contract stay untouched.
"""

from threading import Lock

from app.schemas import Note, NoteCreate

_lock = Lock()
_notes: dict[int, Note] = {}
_next_id = 1


def list_notes() -> list[Note]:
    with _lock:
        return sorted(_notes.values(), key=lambda note: note.id)


def get_note(note_id: int) -> Note | None:
    with _lock:
        return _notes.get(note_id)


def create_note(payload: NoteCreate) -> Note:
    global _next_id
    with _lock:
        note = Note.new(_next_id, payload)
        _notes[_next_id] = note
        _next_id += 1
        return note


def delete_note(note_id: int) -> bool:
    with _lock:
        return _notes.pop(note_id, None) is not None


def count_notes() -> int:
    with _lock:
        return len(_notes)
