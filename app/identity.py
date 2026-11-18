"""Account sessions and workspace authorization backed by Postgres."""

import hashlib
import hmac
import secrets
from dataclasses import dataclass
from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, Request

from app.database import connect

COOKIE = "rag_session"


def password_hash(password: str, salt: bytes | None = None) -> str:
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"{salt.hex()}:{digest.hex()}"


def password_matches(password: str, encoded: str) -> bool:
    salt, expected = encoded.split(":", 1)
    return hmac.compare_digest(password_hash(password, bytes.fromhex(salt)), encoded)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(cur, user_id: UUID, workspace_id: UUID) -> str:
    token = secrets.token_urlsafe(32)
    cur.execute(
        "INSERT INTO sessions (token_hash, user_id, workspace_id, expires_at) "
        "VALUES (%s, %s, %s, now() + interval '7 days')",
        (token_hash(token), user_id, workspace_id),
    )
    return token


@dataclass(frozen=True)
class Identity:
    user_id: UUID
    workspace_id: UUID
    role: str
    email: str
    workspace_name: str


def current_identity(request: Request) -> Identity:
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(status_code=401, detail="Sign in required")
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT u.id, w.id, m.role, u.email, w.name FROM sessions s
               JOIN users u ON u.id = s.user_id
               JOIN workspaces w ON w.id = s.workspace_id
               JOIN memberships m ON m.user_id = u.id AND m.workspace_id = w.id
               WHERE s.token_hash = %s AND s.expires_at > now()""",
            (token_hash(token),),
        )
        row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="Session expired")
    return Identity(*row)


def tenant_context(cur, identity: Identity) -> None:
    cur.execute("SELECT set_config('app.tenant_id', %s, true)", (str(identity.workspace_id),))


CurrentIdentity = Annotated[Identity, Depends(current_identity)]
