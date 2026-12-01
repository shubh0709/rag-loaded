"""Completed scans and revoked grants remove stale Confluence evidence."""

import os
from uuid import UUID, uuid4

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient

from app import connections, imports
from app.config import get_settings
from app.main import app
from tests.db_rows import required_row


@pytest.mark.skipif(not os.getenv("DATABASE_URL"), reason="Postgres integration")
def test_edit_move_delete_restriction_and_revocation_reconcile(monkeypatch):
    monkeypatch.setenv("APP_SECRET_KEY", "fixture-encryption-key-at-least-32-characters")
    monkeypatch.setenv("ATLASSIAN_CLIENT_ID", "fixture-client")
    monkeypatch.setenv("ATLASSIAN_CLIENT_SECRET", "fixture-secret")
    monkeypatch.setenv("ATLASSIAN_REDIRECT_URI", "http://localhost:8000/api/connections/callback")
    get_settings.cache_clear()
    phase = 0

    def upstream(request):
        if request.url.path.endswith("/spaces"):
            return httpx.Response(
                200,
                json={
                    "results": [
                        {"id": "10", "key": "A", "name": "A"},
                        {"id": "20", "key": "B", "name": "B"},
                    ]
                },
            )
        space = request.url.path.split("/")[-2]
        if phase == 3:
            return httpx.Response(403)
        if phase == 2 and space == "20":
            return httpx.Response(200, json={"results": [{"id": "5", "title": "Broken"}]})
        entries = (
            {
                "10": [
                    ("1", 1, "oldword"),
                    ("2", 1, "moveword"),
                    ("3", 1, "deletedword"),
                    ("4", 1, "restrictedword"),
                ],
                "20": [],
            }
            if phase == 0
            else {"10": [("1", 2, "newword")], "20": [("2", 1, "moveword")]}
        )
        return httpx.Response(
            200,
            json={
                "results": [
                    {
                        "id": page_id,
                        "title": f"Page {page_id}",
                        "version": {"number": version},
                        "body": {"storage": {"value": f"<p>{body}</p>"}},
                    }
                    for page_id, version, body in entries[space]
                ]
            },
        )

    monkeypatch.setattr(
        imports, "http_client", lambda: httpx.Client(transport=httpx.MockTransport(upstream))
    )
    with TestClient(app) as client:
        assert (
            client.post(
                "/api/register",
                json={
                    "email": f"sync-{uuid4().hex}@example.test",
                    "password": "long-password-123",
                    "workspace_name": "Sync fixture",
                },
            ).status_code
            == 201
        )
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                "SELECT workspace_id, user_id FROM sessions ORDER BY expires_at DESC LIMIT 1"
            )
            tenant_id, user_id = required_row(cur)
            connection_id = uuid4()
            vault = connections.cipher()
            cur.execute(
                """INSERT INTO connections
                (id, tenant_id, user_id, product, cloud_id, site_name, site_url,
                 access_cipher, refresh_cipher, access_expires_at)
                VALUES (%s, %s, %s, 'confluence', 'site-a', 'Site A',
                'https://a.atlassian.net', %s, %s, now() + interval '1 hour')""",
                (
                    connection_id,
                    tenant_id,
                    user_id,
                    vault.encrypt(b"access"),
                    vault.encrypt(b"refresh"),
                ),
            )

        def scan():
            response = client.post(
                "/api/imports",
                json={"connection_id": str(connection_id), "space_ids": ["10", "20"]},
            )
            assert response.status_code == 201
            run_id = UUID(response.json()["id"])
            assert imports.process_next(run_id)
            assert imports.process_next(run_id)
            assert client.get(f"/api/imports/{run_id}").json()["status"] == "completed"

        def searchable():
            with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
                cur.execute(
                    """SELECT v.page_id, c.content FROM document_chunks c
                    JOIN document_versions v ON v.id = c.document_version_id
                    JOIN connections k ON k.id = v.connection_id
                    WHERE c.tenant_id = %s AND c.active AND v.active
                    AND k.grant_status = 'active' ORDER BY v.page_id""",
                    (tenant_id,),
                )
                return cur.fetchall()

        scan()
        assert searchable() == [
            ("1", "oldword"),
            ("2", "moveword"),
            ("3", "deletedword"),
            ("4", "restrictedword"),
        ]
        phase = 1
        scan()
        assert searchable() == [("1", "newword"), ("2", "moveword")]
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                "UPDATE sync_schedules SET next_run_at = now() WHERE connection_id = %s",
                (connection_id,),
            )
        scheduled_id = imports.schedule_due()
        assert scheduled_id is not None
        assert imports.schedule_due() is None
        assert imports.process_next(scheduled_id)
        assert imports.process_next(scheduled_id)
        assert client.get(f"/api/imports/{scheduled_id}").json()["status"] == "completed"
        assert searchable() == [("1", "newword"), ("2", "moveword")]
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                """SELECT page_id, space_id FROM imported_pages
                WHERE connection_id = %s ORDER BY page_id""",
                (connection_id,),
            )
            assert cur.fetchall() == [("1", "10"), ("2", "20")]
            cur.execute(
                "SELECT count(*) FROM document_chunks WHERE tenant_id = %s AND active", (tenant_id,)
            )
            assert required_row(cur)[0] == 2
            cur.execute(
                """SELECT count(*) FROM document_chunks WHERE tenant_id = %s
                AND content IN ('deletedword', 'restrictedword')""",
                (tenant_id,),
            )
            assert required_row(cur)[0] == 0
            cur.execute(
                """SELECT page_id FROM removed_pages WHERE connection_id = %s
                ORDER BY page_id""",
                (connection_id,),
            )
            assert cur.fetchall() == [("3",), ("4",)]

        phase = 2
        partial = client.post(
            "/api/imports", json={"connection_id": str(connection_id), "space_ids": ["10", "20"]}
        )
        assert partial.status_code == 201
        partial_id = UUID(partial.json()["id"])
        assert imports.process_next(partial_id)
        assert imports.process_next(partial_id)
        assert client.get(f"/api/imports/{partial_id}").json()["status"] == "partial"
        assert searchable() == [("1", "newword"), ("2", "moveword")]

        monkeypatch.setattr(
            connections,
            "_exchange",
            lambda _: {
                "access_token": "new-access",
                "refresh_token": "new-refresh",
                "expires_in": 3600,
            },
        )
        monkeypatch.setattr(connections, "_resources", lambda _: [])
        assert client.post(f"/api/connections/{connection_id}/refresh").status_code == 400
        assert searchable() == []
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                "SELECT count(*) FROM document_chunks WHERE tenant_id = %s AND active", (tenant_id,)
            )
            assert required_row(cur)[0] == 0

        monkeypatch.setattr(
            connections,
            "_resources",
            lambda _: [
                {
                    "id": "site-a",
                    "name": "Site A",
                    "url": "https://a.atlassian.net",
                    "scopes": ["read:space:confluence", "read:page:confluence"],
                }
            ],
        )
        assert client.post(f"/api/connections/{connection_id}/refresh").status_code == 200
        phase = 1
        scan()
        assert searchable() == [("1", "newword"), ("2", "moveword")]

        phase = 3
        denied = client.post(
            "/api/imports", json={"connection_id": str(connection_id), "space_ids": ["10", "20"]}
        )
        assert denied.status_code == 201
        assert imports.process_next(UUID(denied.json()["id"]))
        assert client.get(f"/api/imports/{denied.json()['id']}").json()["status"] == "failed"
        assert client.get("/api/connections").json()[0]["grant_status"] == "invalid"
        assert searchable() == []
