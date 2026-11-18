import os
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException, Request
from fastapi.testclient import TestClient

from app import identity
from app.identity import Identity
from app.main import app
from app.routers import pages


def test_development_home_starts_confluence_flow(monkeypatch) -> None:
    guest = Identity(uuid4(), uuid4(), "owner", "guest@local.invalid", "My workspace")
    monkeypatch.setattr(pages, "browser_identity", lambda request: (guest, "test-session"))
    with TestClient(app) as client:
        response = client.get("/", follow_redirects=False)

    assert response.status_code == 200
    assert 'href="/api/connections/confluence/start"' in response.text
    assert 'href="/chat"' in response.text
    assert 'href="/login"' not in response.text
    assert client.cookies.get("rag_session") == "test-session"


def test_development_login_redirects_home() -> None:
    with TestClient(app) as client:
        response = client.get("/login", follow_redirects=False)
    assert response.status_code == 303
    assert response.headers["location"] == "/"


def test_development_browser_gets_private_workspace(monkeypatch) -> None:
    statements = []

    class FakeConnection:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def cursor(self):
            return self

        def execute(self, sql, params):
            statements.append((sql, params))

    def missing_session(_request):
        raise HTTPException(401, "Sign in required")

    monkeypatch.setattr(identity, "current_identity", missing_session)
    monkeypatch.setattr(identity, "connect", FakeConnection)
    monkeypatch.setattr(identity, "get_settings", lambda: SimpleNamespace(app_env="development"))
    request = Request({"type": "http", "headers": [], "method": "GET", "path": "/"})

    first, first_token = identity.browser_identity(request)
    second, second_token = identity.browser_identity(request)

    assert first.role == second.role == "owner"
    assert first.workspace_id != second.workspace_id
    assert first_token != second_token
    assert [sql.split()[2] for sql, _ in statements] == [
        "users",
        "workspaces",
        "memberships",
        "sessions",
        "users",
        "workspaces",
        "memberships",
        "sessions",
    ]


def test_production_browser_does_not_create_guest(monkeypatch) -> None:
    def missing_session(_request):
        raise HTTPException(401, "Sign in required")

    monkeypatch.setattr(identity, "current_identity", missing_session)
    monkeypatch.setattr(identity, "get_settings", lambda: SimpleNamespace(app_env="production"))
    request = Request({"type": "http", "headers": [], "method": "GET", "path": "/"})
    with pytest.raises(HTTPException) as error:
        identity.browser_identity(request)
    assert error.value.status_code == 401


def test_about_page_renders() -> None:
    with TestClient(app) as client:
        response = client.get("/about")

    assert response.status_code == 200
    assert "One process, two surfaces." in response.text


def test_static_css_is_served() -> None:
    with TestClient(app) as client:
        response = client.get("/static/css/style.css")

    assert response.status_code == 200
    assert "--accent" in response.text


def test_health_endpoint() -> None:
    with TestClient(app) as client:
        response = client.get("/api/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["app"] == "rag-loaded"


@pytest.mark.skipif(not os.getenv("DATABASE_URL"), reason="Postgres integration")
def test_notes_crud_roundtrip() -> None:
    with TestClient(app) as client:
        client.post(
            "/api/register",
            json={
                "email": f"note-{uuid4().hex}@example.test",
                "password": "long-password-a",
                "workspace_name": "Test",
            },
        )
        created = client.post("/api/notes", json={"title": "Test note", "body": "hello"})
        assert created.status_code == 201
        note = created.json()
        assert note["title"] == "Test note"

        listed = client.get("/api/notes")
        assert listed.status_code == 200
        assert any(item["id"] == note["id"] for item in listed.json())

        fetched = client.get(f"/api/notes/{note['id']}")
        assert fetched.status_code == 200
        assert fetched.json()["body"] == "hello"

        deleted = client.delete(f"/api/notes/{note['id']}")
        assert deleted.status_code == 204

        assert client.get(f"/api/notes/{note['id']}").status_code == 404


@pytest.mark.skipif(not os.getenv("DATABASE_URL"), reason="Postgres integration")
def test_missing_note_returns_404() -> None:
    with TestClient(app) as client:
        client.post(
            "/api/register",
            json={
                "email": f"missing-{uuid4().hex}@example.test",
                "password": "long-password-a",
                "workspace_name": "Test",
            },
        )
        response = client.get("/api/notes/99999")

    assert response.status_code == 404
    assert response.json()["detail"] == "Note not found"


@pytest.mark.skipif(not os.getenv("DATABASE_URL"), reason="Postgres integration")
def test_note_creation_validates_payload() -> None:
    with TestClient(app) as client:
        client.post(
            "/api/register",
            json={
                "email": f"validate-{uuid4().hex}@example.test",
                "password": "long-password-a",
                "workspace_name": "Test",
            },
        )
        response = client.post("/api/notes", json={"title": ""})

    assert response.status_code == 422
