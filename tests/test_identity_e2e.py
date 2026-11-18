"""Minimal live-server regression for the account and workspace page flow."""

import os
from uuid import uuid4

import httpx
import pytest

pytestmark = pytest.mark.skipif(not os.getenv("E2E_BASE_URL"), reason="live server E2E")


def test_register_logout_login_workspace_page() -> None:
    email = f"e2e-{uuid4().hex}@example.test"
    with httpx.Client(base_url=os.environ["E2E_BASE_URL"], follow_redirects=False) as client:
        home = client.get("/")
        assert home.status_code == 200
        assert "Connect Confluence" in home.text
        assert client.get("/api/me").status_code == 200
        assert client.get("/connections").status_code == 200
        assert client.get("/chat").status_code == 200
        assert client.get("/login").status_code == 303
        registered = client.post(
            "/api/register",
            json={"email": email, "password": "e2e-password-123", "workspace_name": "E2E Alpha"},
        )
        assert registered.status_code == 201
        assert "E2E Alpha" in client.get("/").text
        assert client.post("/api/logout").status_code == 204
        assert client.get("/").status_code == 200
        assert (
            client.post(
                "/api/login", json={"email": email, "password": "e2e-password-123"}
            ).status_code
            == 200
        )
        assert "E2E Alpha" in client.get("/").text
