"""Live-server regression against tests/fixtures/atlassian_server.py."""

import os
from urllib.parse import parse_qs, urlparse
from uuid import uuid4

import httpx
import pytest

pytestmark = pytest.mark.skipif(
    not os.getenv("ATLASSIAN_FIXTURE_E2E"), reason="requires local Atlassian fixture server"
)


def test_connections_page_connect_select_disconnect() -> None:
    base_url = os.environ["E2E_BASE_URL"]
    with httpx.Client(base_url=base_url, follow_redirects=True) as client:
        registration = client.post(
            "/api/register",
            json={
                "email": f"connections-e2e-{uuid4().hex}@example.test",
                "password": "long-password-123",
                "workspace_name": "E2E Connections",
            },
        )
        assert registration.status_code == 201
        page = client.get("/connections")
        assert page.status_code == 200
        assert "Connect Confluence" in page.text and "Connect Jira" in page.text

        for product, site_id in (("confluence", "site-b"), ("jira", "site-a")):
            callback = client.get(f"/api/connections/{product}/start")
            assert callback.status_code == 200
            selection = parse_qs(urlparse(str(callback.url)).query)["selection"][0]
            sites = client.get(f"/api/connections/pending/{selection}").json()
            assert {site["id"] for site in sites} == {"site-a", "site-b"}
            selected = client.post(
                "/api/connections/select", json={"selection": selection, "cloud_id": site_id}
            )
            assert selected.status_code == 201
            assert selected.json()["product"] == product

        connections = client.get("/api/connections").json()
        assert {(item["product"], item["cloud_id"]) for item in connections} == {
            ("confluence", "site-b"),
            ("jira", "site-a"),
        }
        for item in connections:
            assert client.delete(f"/api/connections/{item['id']}").status_code == 204
        assert client.get("/api/connections").json() == []
