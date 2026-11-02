from fastapi.testclient import TestClient

from app.main import app


def test_index_renders_html() -> None:
    with TestClient(app) as client:
        response = client.get("/")

    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "rag-loaded" in response.text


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


def test_notes_crud_roundtrip() -> None:
    with TestClient(app) as client:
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


def test_missing_note_returns_404() -> None:
    with TestClient(app) as client:
        response = client.get("/api/notes/99999")

    assert response.status_code == 404
    assert response.json()["detail"] == "Note not found"


def test_note_creation_validates_payload() -> None:
    with TestClient(app) as client:
        response = client.post("/api/notes", json={"title": ""})

    assert response.status_code == 422
