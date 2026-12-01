"""Atlassian OAuth contract through the authenticated HTTP boundary."""

import logging
import os
from urllib.parse import parse_qs, urlparse
from uuid import uuid4

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.connections import ConnectionAccessLogFilter
from app.main import app
from tests.db_rows import required_row


def test_oauth_query_values_are_absent_from_access_log():
    record = logging.LogRecord(
        "uvicorn.access",
        logging.INFO,
        "",
        0,
        '%s - "%s %s HTTP/%s" %d',
        ("127.0.0.1", "GET", "/api/connections/callback?state=secret&code=secret", "1.1", 303),
        None,
    )
    assert ConnectionAccessLogFilter().filter(record)
    assert record.getMessage() == '127.0.0.1 - "GET /api/connections/callback HTTP/1.1" 303'
    record.args = ("127.0.0.1", "GET", "/api/connections/pending/secret", "1.1", 200)
    assert ConnectionAccessLogFilter().filter(record)
    assert "secret" not in record.getMessage()


@pytest.mark.skipif(not os.getenv("DATABASE_URL"), reason="Postgres integration")
def test_confluence_oauth_selects_site_and_rejects_invalid_grants(monkeypatch, request):
    monkeypatch.setenv("ATLASSIAN_CLIENT_ID", "fixture-client")
    monkeypatch.setenv("ATLASSIAN_CLIENT_SECRET", "fixture-secret")
    monkeypatch.setenv("ATLASSIAN_REDIRECT_URI", "http://localhost:8000/api/connections/callback")
    monkeypatch.setenv("APP_SECRET_KEY", "fixture-encryption-key-at-least-32-characters")
    get_settings.cache_clear()
    request.addfinalizer(get_settings.cache_clear)

    requests = []
    granted_scopes = ["read:space:confluence", "read:page:confluence"]
    token_number = 0
    lifetime = 3600

    def upstream(request):
        nonlocal token_number
        requests.append(request)
        if request.url.path == "/oauth/token":
            token_number += 1
            return httpx.Response(
                200,
                json={
                    "access_token": f"access-{token_number}",
                    "refresh_token": f"refresh-{token_number}",
                    "expires_in": lifetime,
                },
            )
        if request.url.path == "/oauth/token/accessible-resources":
            return httpx.Response(
                200,
                json=[
                    {
                        "id": "site-a",
                        "name": "A",
                        "url": "https://a.atlassian.net",
                        "scopes": granted_scopes,
                    },
                    {
                        "id": "site-b",
                        "name": "B",
                        "url": "https://b.atlassian.net",
                        "scopes": granted_scopes,
                    },
                ],
            )
        raise AssertionError(request.url)

    monkeypatch.setattr(
        "app.connections.http_client", lambda: httpx.Client(transport=httpx.MockTransport(upstream))
    )
    with (
        TestClient(app, follow_redirects=False) as client,
        TestClient(app, follow_redirects=False) as other,
    ):
        registered = client.post(
            "/api/register",
            json={
                "email": f"oauth-{uuid4().hex}@example.test",
                "password": "long-password-123",
                "workspace_name": "OAuth",
            },
        )
        assert registered.status_code == 201
        start = client.get("/api/connections/confluence/start")
        assert start.status_code == 303
        state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
        other_registration = other.post(
            "/api/register",
            json={
                "email": f"other-oauth-{uuid4().hex}@example.test",
                "password": "long-password-456",
                "workspace_name": "Other OAuth",
            },
        )
        assert other_registration.status_code == 201
        other_workspace = other_registration.json()["workspace_id"]
        assert (
            other.get(
                "/api/connections/callback", params={"state": state, "code": "ok"}
            ).status_code
            == 400
        )
        assert (
            client.get(
                "/api/connections/callback", params={"state": "wrong", "code": "ok"}
            ).status_code
            == 400
        )
        assert requests == []
        callback = client.get("/api/connections/callback", params={"state": state, "code": "ok"})
        assert callback.status_code == 303
        assert (
            client.get(
                "/api/connections/callback", params={"state": state, "code": "ok"}
            ).status_code
            == 400
        )
        selection = parse_qs(urlparse(callback.headers["location"]).query)["selection"][0]
        assert (
            client.post(
                "/api/connections/select", json={"selection": selection, "cloud_id": "wrong"}
            ).status_code
            == 400
        )
        assert client.get("/api/connections").json() == []
        granted_scopes.clear()
        assert (
            client.post(
                "/api/connections/select", json={"selection": selection, "cloud_id": "site-b"}
            ).status_code
            == 400
        )
        granted_scopes.extend(["read:space:confluence", "read:page:confluence"])
        selected = client.post(
            "/api/connections/select", json={"selection": selection, "cloud_id": "site-b"}
        )
        assert selected.status_code == 201
        connection = selected.json()
        assert connection["cloud_id"] == "site-b"
        assert other.get("/api/connections").json() == []
        assert other.delete(f"/api/connections/{connection['id']}").status_code == 404
        with psycopg.connect(os.environ["APP_DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute("SELECT set_config('app.tenant_id', %s, true)", (other_workspace,))
            cur.execute("SELECT id FROM connections WHERE id = %s", (connection["id"],))
            assert cur.fetchone() is None
        assert "refresh-1" not in str(client.get("/api/connections").json())
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute("SELECT refresh_cipher FROM connections WHERE id = %s", (connection["id"],))
            stored = required_row(cur)[0]
            assert b"refresh-1" not in stored
        assert client.post(f"/api/connections/{connection['id']}/refresh").status_code == 200
        assert b"refresh-1" in requests[-2].content
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute("SELECT refresh_cipher FROM connections WHERE id = %s", (connection["id"],))
            rotated = required_row(cur)[0]
            assert stored != rotated and b"refresh-2" not in rotated
        granted_scopes.clear()
        assert client.post(f"/api/connections/{connection['id']}/refresh").status_code == 400
        assert client.get("/api/connections").json()[0]["grant_status"] == "invalid"
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute("SELECT refresh_cipher FROM connections WHERE id = %s", (connection["id"],))
            assert required_row(cur)[0] != rotated
        assert client.delete(f"/api/connections/{connection['id']}").status_code == 204
        assert client.get("/api/connections").json() == []

        denied_start = client.get("/api/connections/confluence/start")
        denied_state = parse_qs(urlparse(denied_start.headers["location"]).query)["state"][0]
        assert (
            client.get(
                "/api/connections/callback", params={"state": denied_state, "code": "ok"}
            ).status_code
            == 400
        )
        assert client.get("/api/connections").json() == []

        lifetime = 0
        expired_start = client.get("/api/connections/confluence/start")
        expired_state = parse_qs(urlparse(expired_start.headers["location"]).query)["state"][0]
        assert (
            client.get(
                "/api/connections/callback", params={"state": expired_state, "code": "ok"}
            ).status_code
            == 400
        )
        assert client.get("/api/connections").json() == []
        lifetime = 3600

        granted_scopes.append("read:jira-user")
        jira_start = client.get("/api/connections/jira/start")
        jira_state = parse_qs(urlparse(jira_start.headers["location"]).query)["state"][0]
        jira_callback = client.get(
            "/api/connections/callback", params={"state": jira_state, "code": "ok"}
        )
        assert jira_callback.status_code == 303
        jira_selection = parse_qs(urlparse(jira_callback.headers["location"]).query)["selection"][0]
        jira = client.post(
            "/api/connections/select", json={"selection": jira_selection, "cloud_id": "site-a"}
        )
        assert jira.status_code == 201
        assert jira.json()["product"] == "jira"
        assert client.delete(f"/api/connections/{jira.json()['id']}").status_code == 204
