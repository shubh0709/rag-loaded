"""Full import through the owner API and durable worker seam."""

import json
import os
from uuid import UUID, uuid4

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient

from app.main import app
from tests.db_rows import required_row


@pytest.mark.skipif(not os.getenv("DATABASE_URL"), reason="Postgres integration")
def test_owner_starts_paginated_import_and_sees_progress(monkeypatch, caplog):
    from app import connections, imports
    from app.config import get_settings

    monkeypatch.setenv("APP_SECRET_KEY", "fixture-encryption-key-at-least-32-characters")
    monkeypatch.setenv("ATLASSIAN_CLIENT_ID", "fixture-client")
    monkeypatch.setenv("ATLASSIAN_CLIENT_SECRET", "fixture-secret")
    monkeypatch.setenv("ATLASSIAN_REDIRECT_URI", "http://localhost:8000/api/connections/callback")
    get_settings.cache_clear()
    seen = []
    limited = False
    malformed = False

    def upstream(request):
        nonlocal limited
        seen.append(str(request.url))
        if request.url.path.endswith("/spaces"):
            return httpx.Response(
                200, json={"results": [{"id": "10", "key": "ENG", "name": "Engineering"}]}
            )
        if request.url.path.endswith("/spaces/10/pages"):
            if "cursor=next" in str(request.url):
                if not limited:
                    limited = True
                    return httpx.Response(429, headers={"Retry-After": "3"})
                if malformed:
                    return httpx.Response(200, json={"results": [{"id": "2", "title": "Two"}]})
                return httpx.Response(
                    200,
                    json={
                        "results": [
                            {
                                "id": "2",
                                "title": "Two",
                                "version": {"number": 1},
                                "body": {"storage": {"value": "<p>Second</p>"}},
                            }
                        ]
                    },
                )
            return httpx.Response(
                200,
                headers={"Link": '</wiki/api/v2/spaces/10/pages?cursor=next>; rel="next"'},
                json={
                    "results": [
                        {
                            "id": "1",
                            "title": "One",
                            "version": {"number": 1, "createdAt": "2026-10-31T12:00:00Z"},
                            "body": {"storage": {"value": "<p>First</p>"}},
                        }
                    ],
                },
            )
        raise AssertionError(request.url)

    monkeypatch.setattr(
        imports, "http_client", lambda: httpx.Client(transport=httpx.MockTransport(upstream))
    )
    with TestClient(app) as client:
        assert (
            client.post(
                "/api/register",
                json={
                    "email": f"import-{uuid4().hex}@example.test",
                    "password": "long-password-123",
                    "workspace_name": "Import",
                },
            ).status_code
            == 201
        )
        connection_id = str(uuid4())
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                "SELECT workspace_id, user_id FROM sessions ORDER BY expires_at DESC LIMIT 1"
            )
            tenant_id, user_id = required_row(cur)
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
        assert (
            client.get(f"/api/imports/connections/{connection_id}/spaces").json()[0]["name"]
            == "Engineering"
        )
        started = client.post(
            "/api/imports", json={"connection_id": connection_id, "space_ids": ["10"]}
        )
        assert started.status_code == 201
        run_id = started.json()["id"]
        assert (
            client.post(
                "/api/imports", json={"connection_id": connection_id, "space_ids": ["10"]}
            ).status_code
            == 409
        )
        assert client.get(f"/api/imports/{run_id}").json()["status"] == "pending"
        with TestClient(app) as other:
            other_email = f"other-import-{uuid4().hex}@example.test"
            other.post(
                "/api/register",
                json={
                    "email": other_email,
                    "password": "long-password-456",
                    "workspace_name": "Other import",
                },
            )
            assert other.get(f"/api/imports/{run_id}").status_code == 404
            membership = client.post("/api/members", json={"email": other_email, "role": "member"})
            assert membership.status_code == 201
            assert (
                other.post(
                    f"/api/workspaces/{membership.json()['workspace_id']}/select"
                ).status_code
                == 200
            )
            assert other.get(f"/api/imports/{run_id}").status_code == 200
            assert other.post(f"/api/imports/{run_id}/cancel").status_code == 403
            assert (
                other.post(
                    "/api/imports", json={"connection_id": connection_id, "space_ids": ["10"]}
                ).status_code
                == 403
            )
        imports.process_next(UUID(run_id))
        halfway = client.get(f"/api/imports/{run_id}").json()
        assert halfway["pages_imported"] == 1
        assert halfway["status"] == "pending"
        claimed = imports.jobs.claim(UUID(run_id))
        assert claimed is not None
        stale_job, stale_attempt, kind = claimed
        assert kind == "confluence_import"
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                "UPDATE jobs SET lease_until = now() - interval '1 second' WHERE id = %s", (run_id,)
            )
        imports.process_next(UUID(run_id))
        imports.process_claimed(stale_job, stale_attempt)
        waiting = client.get(f"/api/imports/{run_id}").json()
        assert waiting["status"] == "rate_limited"
        assert waiting["retry_count"] == 1
        assert any(
            json.loads(record.message).get("stage") == "atlassian_rate_limit"
            for record in caplog.records
            if record.name == "rag_loaded.operations"
        )
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute("SELECT available_at > now() FROM jobs WHERE id = %s", (run_id,))
            assert required_row(cur)[0]
            cur.execute("UPDATE jobs SET available_at = now() WHERE id = %s", (run_id,))
        # A new worker invocation resumes from the stored cursor.
        imports.process_next(UUID(run_id))
        result = client.get(f"/api/imports/{run_id}").json()
        assert result["status"] == "completed"
        assert result["pages_imported"] == 2
        assert any("cursor=next" in url for url in seen)
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                "SELECT count(*) FROM imported_pages WHERE connection_id = %s", (connection_id,)
            )
            assert required_row(cur)[0] == 2
            cur.execute(
                """SELECT source_modified_at FROM imported_pages
                   WHERE connection_id = %s AND page_id = '1'""",
                (connection_id,),
            )
            assert required_row(cur)[0].isoformat() == "2026-10-31T12:00:00+00:00"
            cur.execute(
                """SELECT count(*) FROM document_versions
                   WHERE connection_id = %s AND active""",
                (connection_id,),
            )
            assert required_row(cur)[0] == 2
            cur.execute(
                """SELECT count(*) FROM document_chunks
                   WHERE tenant_id = %s AND active""",
                (tenant_id,),
            )
            assert required_row(cur)[0] == 2
        again = client.post(
            "/api/imports", json={"connection_id": connection_id, "space_ids": ["10"]}
        )
        assert again.status_code == 201
        second_run = again.json()["id"]
        assert client.post(f"/api/imports/{second_run}/cancel").json()["status"] == "cancelled"
        assert client.post(f"/api/imports/{second_run}/retry").json()["status"] == "pending"
        malformed = True
        imports.process_next(UUID(second_run))
        imports.process_next(UUID(second_run))
        partial = client.get(f"/api/imports/{second_run}").json()
        assert partial["status"] == "partial"
        assert partial["pages_failed"] == 1
        malformed = False
        assert client.post(f"/api/imports/{second_run}/retry").json()["status"] == "pending"
        imports.process_next(UUID(second_run))
        imports.process_next(UUID(second_run))
        assert client.get(f"/api/imports/{second_run}").json()["pages_imported"] == 2
        assert client.get(f"/api/imports/{second_run}").json()["pages_failed"] == 0
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                "SELECT count(*) FROM imported_pages WHERE connection_id = %s", (connection_id,)
            )
            assert required_row(cur)[0] == 2
            cur.execute(
                """SELECT count(*) FROM document_versions WHERE connection_id = %s""",
                (connection_id,),
            )
            assert required_row(cur)[0] == 2
        third = client.post(
            "/api/imports", json={"connection_id": connection_id, "space_ids": ["10"]}
        )
        assert third.status_code == 201
        assert client.delete(f"/api/connections/{connection_id}").status_code == 204
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute("SELECT status FROM jobs WHERE id = %s", (third.json()["id"],))
            assert required_row(cur)[0] == "done"
