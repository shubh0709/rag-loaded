"""Viewer-scoped retrieval at the authenticated HTTP boundary."""

import os
import time
from uuid import uuid4

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient

from app import connections
from app.config import get_settings
from app.indexing import index_page, prepare_page
from app.main import app


def test_exact_term_reranker_avoids_substring_match():
    from app import retrieval

    candidates = [
        {"page_id": "1", "content": "cathedral", "fusion_score": 0.9},
        {"page_id": "2", "content": "cat", "fusion_score": 0.1},
    ]
    assert retrieval.rerank("cat", candidates)[0]["page_id"] == "1"
    assert retrieval.rerank_exact_terms("cat", candidates)[0]["page_id"] == "2"

pytestmark = pytest.mark.skipif(not os.getenv("DATABASE_URL"), reason="Postgres integration")


def test_two_viewers_only_send_live_authorized_pages_to_reranker(monkeypatch):
    from app import chat, retrieval

    monkeypatch.setenv("APP_SECRET_KEY", "fixture-encryption-key-at-least-32-characters")
    monkeypatch.setenv("ATLASSIAN_CLIENT_ID", "fixture-client")
    monkeypatch.setenv("ATLASSIAN_CLIENT_SECRET", "fixture-secret")
    monkeypatch.setenv("ATLASSIAN_REDIRECT_URI", "http://localhost:8000/api/connections/callback")
    get_settings.cache_clear()
    suffix = uuid4().hex
    captured = []
    allowed = {"viewer-a": {"101", "102", "103"}, "viewer-b": {"101"}}
    failing = set()
    checked = []

    def upstream(request):
        token = request.headers["Authorization"].split()[-1]
        page_id = request.url.path.rsplit("/", 1)[-1]
        checked.append((token, page_id))
        if page_id in failing:
            return httpx.Response(503)
        if page_id in allowed[token]:
            return httpx.Response(200, json={"id": page_id, "status": "current"})
        return httpx.Response(404)

    def rerank(query, candidates):
        captured.append([(item["page_id"], item["content"]) for item in candidates])
        return candidates

    monkeypatch.setattr(
        retrieval, "http_client", lambda: httpx.Client(transport=httpx.MockTransport(upstream))
    )
    monkeypatch.setattr(retrieval, "rerank", rerank)
    with TestClient(app) as a, TestClient(app) as b, TestClient(app) as outsider:

        def register(client, name):
            return client.post(
                "/api/register",
                json={
                    "email": f"{name}-{suffix}@example.test",
                    "password": "long-password-123",
                    "workspace_name": name,
                },
            ).json()["workspace_id"]

        workspace = register(a, "viewer-a")
        register(b, "viewer-b")
        register(outsider, "outsider")
        assert (
            a.post(
                "/api/members",
                json={
                    "email": f"viewer-b-{suffix}@example.test",
                    "role": "member",
                },
            ).status_code
            == 201
        )
        assert b.post(f"/api/workspaces/{workspace}/select").status_code == 200
        chat_page = b.get("/chat")
        assert chat_page.status_code == 200
        assert "Conversations" in chat_page.text
        assert "chat.js" in chat_page.text

        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                "SELECT id, email FROM users WHERE email IN (%s, %s)",
                (f"viewer-a-{suffix}@example.test", f"viewer-b-{suffix}@example.test"),
            )
            user_ids = {
                email.removesuffix(f"-{suffix}@example.test"): uid for uid, email in cur.fetchall()
            }
            vault = connections.cipher()
            connection_ids = {}
            for viewer in ("viewer-a", "viewer-b"):
                cid = uuid4()
                connection_ids[viewer] = cid
                cur.execute(
                    """INSERT INTO connections
                    (id, tenant_id, user_id, product, cloud_id, site_name, site_url,
                     access_cipher, refresh_cipher, access_expires_at)
                    VALUES (%s, %s, %s, 'confluence', 'site-a', 'Site A',
                    'https://a.atlassian.net', %s, %s, now() + interval '1 hour')""",
                    (
                        cid,
                        workspace,
                        user_ids[viewer],
                        vault.encrypt(viewer.encode()),
                        vault.encrypt(b"refresh"),
                    ),
                )
            for page_id, body in (
                ("101", "<p>nebula launch schedule</p>"),
                ("102", "<p>nebula launch checklist</p>"),
                ("103", "<p>orion calendar</p>"),
            ):
                cur.execute(
                    """INSERT INTO imported_pages
                    (tenant_id, connection_id, page_id, space_id, version, title, body_cipher,
                     source_modified_at)
                    VALUES (%s, %s, %s, '10', 1, %s, 'x',
                            '2026-10-31T12:00:00Z'::timestamptz)""",
                    (workspace, connection_ids["viewer-a"], page_id, f"Page {page_id}"),
                )
                index_page(
                    cur,
                    workspace,
                    connection_ids["viewer-a"],
                    page_id,
                    1,
                    f"Page {page_id}",
                    prepare_page(body),
                )

        started = time.perf_counter()
        a_result = a.post("/api/retrieve", json={"query": "nebula launch"})
        a_ms = (time.perf_counter() - started) * 1000
        started = time.perf_counter()
        b_result = b.post("/api/retrieve", json={"query": "nebula launch"})
        b_ms = (time.perf_counter() - started) * 1000
        assert a_result.status_code == b_result.status_code == 200
        assert {item["page_id"] for item in a_result.json()["results"]} == {"101", "102", "103"}
        assert [item["page_id"] for item in b_result.json()["results"]] == ["101"]
        # Page 103 has no lexical match; it must arrive through the vector branch.
        assert {page for page, _ in captured[0]} == {"101", "102", "103"}
        assert captured[1] == [("101", "nebula launch schedule")]
        assert {page for viewer, page in checked if viewer == "viewer-b"} == {"101", "102", "103"}

        model_requests = []

        def model(messages):
            model_requests.append(messages)
            return "Launch is scheduled [S1]."

        monkeypatch.setattr(chat, "generate", model)
        a_chat = a.post("/api/chat", json={"question": "nebula launch"})
        b_chat = b.post("/api/chat", json={"question": "nebula launch"})
        assert a_chat.status_code == b_chat.status_code == 200
        assert a_chat.json()["status"] == b_chat.json()["status"] == "answered"
        assert len(a_chat.json()["citations"]) == len(b_chat.json()["citations"]) == 1
        assert b_chat.json()["citations"][0]["modified_at"] == "2026-10-31T12:00:00+00:00"
        assert "nebula launch checklist" in str(model_requests[0])
        assert "nebula launch checklist" not in str(model_requests[1])
        assert "orion calendar" not in str(model_requests[1])
        assert "nebula launch schedule" in str(model_requests[1])
        assert a.get(f"/api/chat/{b_chat.json()['conversation_id']}").status_code == 404
        assert (
            b.get(f"/api/chat/{b_chat.json()['conversation_id']}").json()["turns"][0]["status"]
            == "answered"
        )

        failing.add("101")
        denied = b.post("/api/retrieve", json={"query": "nebula launch"})
        assert denied.status_code == 200
        assert denied.json()["results"] == []
        assert captured[-1] == []
        denied_chat = b.post("/api/chat", json={"question": "nebula launch"})
        assert denied_chat.json()["status"] == "insufficient_evidence"
        assert len(model_requests) == 2
        old = b.get(f"/api/chat/{b_chat.json()['conversation_id']}").json()["turns"]
        assert old[0]["status"] == "access_unavailable"
        assert "scheduled" not in old[0]["answer"]
        outsider_result = outsider.post("/api/retrieve", json={"query": "nebula launch"})
        assert outsider_result.json()["results"] == []
        wrong_source = a.post(
            "/api/retrieve", json={"query": "nebula launch", "cloud_ids": ["other-site"]}
        )
        assert wrong_source.json()["results"] == []
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                "UPDATE connections SET grant_status = 'invalid' WHERE id = %s",
                (connection_ids["viewer-b"],),
            )
        missing_grant = b.post("/api/retrieve", json={"query": "nebula launch"})
        assert missing_grant.json()["results"] == []
        assert captured[-1] == []
        missing_grant_chat = b.post("/api/chat", json={"question": "nebula launch"})
        assert missing_grant_chat.json()["status"] == "access_unavailable"
        assert len(model_requests) == 2
        failing.clear()
        with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
            cur.execute(
                """INSERT INTO removed_pages (tenant_id, connection_id, page_id)
                   VALUES (%s, %s, %s)""",
                (workspace, connection_ids["viewer-a"], a_chat.json()["citations"][0]["page_id"]),
            )
        removed_history = a.get(f"/api/chat/{a_chat.json()['conversation_id']}").json()["turns"]
        assert removed_history[0]["status"] == "access_unavailable"
        assert "scheduled" not in removed_history[0]["answer"]
        # Two answerable viewer cases; both have an expected page in the authorized top 10.
        assert (
            sum(
                "101" in {r["page_id"] for r in result.json()["results"]}
                for result in (a_result, b_result)
            )
            / 2
            == 1.0
        )
        print(f"fixture Recall@10=1.00 (2/2); latency A={a_ms:.1f}ms B={b_ms:.1f}ms")
