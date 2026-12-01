"""Compose smoke: authenticated chat through the live local model stub."""

from datetime import UTC, datetime
from uuid import uuid4

from fastapi.testclient import TestClient

from app import retrieval
from app.main import app


def main() -> None:
    source = {
        "page_id": "101",
        "cloud_id": "synthetic-site",
        "title": "Confluence space import",
        "version": 1,
        "heading_path": ["Import"],
        "content": "The full Confluence import is queued as a durable job.",
        "indexed_at": datetime.now(UTC),
        "site_url": "https://synthetic.atlassian.net",
    }
    # This fixture stands in for a successful live Atlassian grant and page check.
    retrieval.has_viewer_grant = lambda identity: True
    retrieval.retrieve = lambda identity, question: [source]
    retrieval.visible_pages = lambda identity, pages: pages
    with TestClient(app) as client:
        registration = client.post(
            "/api/register",
            json={
                "email": f"smoke-{uuid4().hex}@example.test",
                "password": "local-smoke-password-123",
                "workspace_name": "Synthetic smoke",
            },
        )
        registration.raise_for_status()
        response = client.post(
            "/api/chat", json={"question": "How does an owner start a Confluence import?"}
        )
        response.raise_for_status()
        result = response.json()
        assert result["status"] == "answered", result
        assert "LOCAL STUB ANSWER" in result["answer"], result
        assert "[S1]" in result["answer"], result
        assert result["citations"][0]["page_id"] == "101", result
    print("chat smoke passed: authenticated request, local stub label, and source citation")


if __name__ == "__main__":
    main()
