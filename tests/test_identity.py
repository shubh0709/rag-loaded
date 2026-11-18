"""HTTP and Postgres seams for account, membership and tenant isolation."""

import os
from uuid import UUID, uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.jobs import enqueue_probe
from app.main import app

pytestmark = pytest.mark.skipif(not os.getenv("DATABASE_URL"), reason="Postgres integration")


def test_two_workspaces_are_isolated() -> None:
    suffix = uuid4().hex
    with TestClient(app) as alice, TestClient(app) as bob:
        a = alice.post(
            "/api/register",
            json={
                "email": f"alice-{suffix}@example.test",
                "password": "long-password-a",
                "workspace_name": "Alpha",
            },
        )
        b = bob.post(
            "/api/register",
            json={
                "email": f"bob-{suffix}@example.test",
                "password": "long-password-b",
                "workspace_name": "Beta",
            },
        )
        assert a.status_code == b.status_code == 201
        assert alice.get("/api/me").json()["role"] == "owner"
        assert bob.post(f"/api/workspaces/{a.json()['workspace_id']}/select").status_code == 404
        created = alice.post("/api/notes", json={"title": "private", "body": "alpha secret"})
        assert created.status_code == 201
        note_id = created.json()["id"]
        assert bob.get("/api/notes").json() == []
        assert bob.get(f"/api/notes/{note_id}").status_code == 404
        assert bob.delete(f"/api/notes/{note_id}").status_code == 404
        assert alice.get(f"/api/notes/{note_id}").json()["body"] == "alpha secret"
        assert (
            alice.post(
                "/api/members", json={"email": f"bob-{suffix}@example.test", "role": "member"}
            ).status_code
            == 201
        )
        assert bob.post(f"/api/workspaces/{a.json()['workspace_id']}/select").status_code == 200
        assert bob.get(f"/api/notes/{note_id}").json()["body"] == "alpha secret"
        assert (
            bob.post(
                "/api/members", json={"email": f"alice-{suffix}@example.test", "role": "owner"}
            ).status_code
            == 403
        )
        assert alice.post("/api/logout").status_code == 204
        assert alice.get("/api/notes").status_code == 401


def test_postgres_rls_rejects_cross_tenant_read_and_write() -> None:
    suffix = uuid4().hex
    with TestClient(app) as a, TestClient(app) as b:
        alpha = a.post(
            "/api/register",
            json={
                "email": f"rlsa-{suffix}@example.test",
                "password": "long-password-a",
                "workspace_name": "Alpha",
            },
        ).json()["workspace_id"]
        beta = b.post(
            "/api/register",
            json={
                "email": f"rlsb-{suffix}@example.test",
                "password": "long-password-b",
                "workspace_name": "Beta",
            },
        ).json()["workspace_id"]
        note_id = a.post("/api/notes", json={"title": "secret"}).json()["id"]
    job_id = enqueue_probe(UUID(alpha), f"rls-{suffix}")
    app_url = os.getenv("APP_DATABASE_URL")
    assert app_url, "APP_DATABASE_URL must use the non-owner application role"
    with psycopg.connect(app_url) as conn, conn.cursor() as cur:
        cur.execute("SELECT set_config('app.tenant_id', %s, true)", (beta,))
        cur.execute("SELECT id FROM notes WHERE id = %s", (note_id,))
        assert cur.fetchone() is None
        cur.execute("SELECT id FROM jobs WHERE id = %s", (job_id,))
        assert cur.fetchone() is None
        cur.execute("UPDATE notes SET body = 'stolen' WHERE id = %s", (note_id,))
        assert cur.rowcount == 0
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            cur.execute("INSERT INTO notes (tenant_id, title) VALUES (%s, 'cross write')", (alpha,))
