"""Tenant-scoped note repository."""

from app.database import connect
from app.identity import Identity, tenant_context
from app.schemas import Note, NoteCreate


def list_notes(identity: Identity) -> list[Note]:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            "SELECT id, title, body, created_at FROM notes ORDER BY created_at DESC LIMIT 100"
        )
        return [Note(id=r[0], title=r[1], body=r[2], created_at=r[3]) for r in cur.fetchall()]


def get_note(identity: Identity, note_id: int) -> Note | None:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute("SELECT id, title, body, created_at FROM notes WHERE id = %s", (note_id,))
        row = cur.fetchone()
        return Note(id=row[0], title=row[1], body=row[2], created_at=row[3]) if row else None


def create_note(identity: Identity, payload: NoteCreate) -> Note:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute(
            """INSERT INTO notes (tenant_id, title, body) VALUES (%s, %s, %s)
               RETURNING id, title, body, created_at""",
            (identity.workspace_id, payload.title, payload.body),
        )
        row = cur.fetchone()
        if row is None:
            raise RuntimeError("Note insert did not return a row")
        return Note(id=row[0], title=row[1], body=row[2], created_at=row[3])


def delete_note(identity: Identity, note_id: int) -> bool:
    with connect() as conn, conn.cursor() as cur:
        tenant_context(cur, identity)
        cur.execute("DELETE FROM notes WHERE id = %s", (note_id,))
        return cur.rowcount == 1
