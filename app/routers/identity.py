"""Public account and authenticated workspace endpoints."""

from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Request, Response
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field

from app.config import get_settings
from app.database import connect
from app.identity import (
    COOKIE,
    CurrentIdentity,
    create_session,
    password_hash,
    password_matches,
    token_hash,
)

router = APIRouter(prefix="/api", tags=["identity"])


class Register(BaseModel):
    email: str = Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=320)
    password: str = Field(min_length=12, max_length=256)
    workspace_name: str = Field(min_length=1, max_length=120)


class Login(BaseModel):
    email: str = Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=320)
    password: str


class AddMember(BaseModel):
    email: str = Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=320)
    role: str = Field(pattern="^(owner|member)$")


def set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        COOKIE,
        token,
        max_age=604800,
        httponly=True,
        secure=get_settings().app_env != "development",
        samesite="lax",
        path="/",
    )


@router.post("/register", status_code=201)
def register(payload: Register, response: Response) -> dict:
    user_id, workspace_id = uuid4(), uuid4()
    try:
        with connect() as conn, conn.cursor() as cur:
            cur.execute(
                "INSERT INTO users (id, email, password_hash) VALUES (%s, %s, %s)",
                (user_id, str(payload.email).lower(), password_hash(payload.password)),
            )
            cur.execute(
                "INSERT INTO workspaces (id, name) VALUES (%s, %s)",
                (workspace_id, payload.workspace_name),
            )
            cur.execute("INSERT INTO memberships VALUES (%s, %s, 'owner')", (workspace_id, user_id))
            token = create_session(cur, user_id, workspace_id)
    except UniqueViolation as exc:
        raise HTTPException(status_code=409, detail="Account already exists") from exc
    set_cookie(response, token)
    return {"workspace_id": str(workspace_id), "role": "owner"}


@router.post("/login")
def login(payload: Login, response: Response) -> dict:
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT id, password_hash FROM users WHERE email = %s", (str(payload.email).lower(),)
        )
        user = cur.fetchone()
        if not user or not password_matches(payload.password, user[1]):
            raise HTTPException(status_code=401, detail="Invalid credentials")
        cur.execute(
            "SELECT workspace_id FROM memberships WHERE user_id = %s ORDER BY workspace_id LIMIT 1",
            (user[0],),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=403, detail="No workspace membership")
        token = create_session(cur, user[0], row[0])
    set_cookie(response, token)
    return {"workspace_id": str(row[0])}


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response) -> None:
    token = request.cookies.get(COOKIE)
    if token:
        with connect() as conn, conn.cursor() as cur:
            cur.execute("DELETE FROM sessions WHERE token_hash = %s", (token_hash(token),))
    response.delete_cookie(COOKIE, path="/")


@router.get("/me")
def me(identity: CurrentIdentity) -> dict:
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT w.id, w.name, m.role FROM memberships m
                       JOIN workspaces w ON w.id = m.workspace_id
                       WHERE m.user_id = %s ORDER BY w.name""",
            (identity.user_id,),
        )
        workspaces = [{"id": str(row[0]), "name": row[1], "role": row[2]} for row in cur.fetchall()]
    return {
        "email": identity.email,
        "workspace_id": str(identity.workspace_id),
        "role": identity.role,
        "workspaces": workspaces,
    }


@router.post("/workspaces/{workspace_id}/select")
def select_workspace(workspace_id: UUID, request: Request, identity: CurrentIdentity) -> dict:
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT 1 FROM memberships WHERE user_id = %s AND workspace_id = %s",
            (identity.user_id, workspace_id),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Workspace not found")
        cur.execute(
            "UPDATE sessions SET workspace_id = %s WHERE token_hash = %s",
            (workspace_id, token_hash(request.cookies[COOKIE])),
        )
    return {"workspace_id": str(workspace_id)}


@router.post("/members", status_code=201)
def add_member(payload: AddMember, identity: CurrentIdentity) -> dict:
    if identity.role != "owner":
        raise HTTPException(status_code=403, detail="Owner role required")
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT id FROM users WHERE email = %s", (str(payload.email).lower(),))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Account not found")
        try:
            cur.execute(
                "INSERT INTO memberships VALUES (%s, %s, %s)",
                (identity.workspace_id, row[0], payload.role),
            )
        except UniqueViolation as exc:
            raise HTTPException(status_code=409, detail="Already a member") from exc
    return {"workspace_id": str(identity.workspace_id), "role": payload.role}
