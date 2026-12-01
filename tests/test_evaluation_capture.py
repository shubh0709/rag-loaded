"""The production capture contains the evidence from the same chat execution."""

import json
from datetime import UTC, datetime
from types import SimpleNamespace
from uuid import uuid4

from app import chat, evaluation_capture, operations, retrieval
from app.identity import Identity


def test_answer_captures_exact_selected_context_and_citation(monkeypatch):
    viewer = Identity(uuid4(), uuid4(), "member", "viewer@example.test", "Workspace")
    question = "How does an owner start a Confluence import?"
    source = {
        "cloud_id": "site-a",
        "page_id": "101",
        "version": 1,
        "chunk_id": "chunk-1",
        "source_start": 0,
        "source_end": len("The full Confluence import is queued."),
        "content": "The full Confluence import is queued.",
        "title": "Confluence space import",
        "heading_path": ["Import"],
        "indexed_at": datetime.now(UTC),
        "modified_at": None,
        "site_url": "https://a.atlassian.net",
        "fusion_score": 1.0,
    }
    statements = []

    class Cursor:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, query, params):
            statements.append((query, params))

        def fetchone(self):
            return (1,)

    class Connection:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    settings = SimpleNamespace(
        eval_capture_enabled=True,
        eval_capture_tenant_ids=str(viewer.workspace_id),
        eval_capture_retention_days=7,
        model_context_tokens=8192,
        openai_model=None,
        model_name="test-model",
        app_env="production",
        langsmith_tracing=False,
        langsmith_api_key=None,
    )
    monkeypatch.setattr(chat, "get_settings", lambda: settings)
    monkeypatch.setattr(evaluation_capture, "get_settings", lambda: settings)
    monkeypatch.setattr(operations, "get_settings", lambda: settings)
    monkeypatch.setattr(chat, "_conversation", lambda identity, cid: uuid4())
    monkeypatch.setattr(chat, "_questions", lambda identity, cid: [])
    monkeypatch.setattr(
        chat, "generate", lambda messages: "The full Confluence import is queued [S1]."
    )
    monkeypatch.setattr(retrieval, "has_viewer_grant", lambda identity: True)
    monkeypatch.setattr(retrieval, "_candidates", lambda *args: [source])
    monkeypatch.setattr(retrieval, "_viewer_grants", lambda identity: {"site-a": b"grant"})
    monkeypatch.setattr(
        retrieval.connections,
        "cipher",
        lambda: SimpleNamespace(decrypt=lambda value: b"token"),
    )
    monkeypatch.setattr(retrieval, "_can_view", lambda *args: True)
    monkeypatch.setattr(retrieval, "visible_pages", lambda identity, pages: pages)
    monkeypatch.setattr(chat, "connect", lambda: Connection())
    monkeypatch.setattr(evaluation_capture, "connect", lambda: Connection())
    monkeypatch.setattr(chat, "tenant_context", lambda *args: None)
    monkeypatch.setattr(evaluation_capture, "tenant_context", lambda *args: None)

    result = chat.answer(viewer, question)
    assert result["status"] == "answered"
    payloads = [params[5] for query, params in statements if "evaluation_captures" in query]
    assert len(payloads) == 1
    capture = json.loads(payloads[0])
    assert capture["ranked"][0]["chunk_id"] == "chunk-1"
    assert capture["selected"][0]["quote"] == "The full Confluence import is queued."
    assert capture["citations"][0]["source"]["chunk_id"] == "chunk-1"
    assert "The full Confluence import is queued." in capture["model_context"][-1]["content"]
    assert capture["answer"] == result["answer"]
    assert capture["stage_ms"]["total"] >= 0

    monkeypatch.setattr(Cursor, "fetchone", lambda self: None)
    before = len([query for query, _ in statements if "INSERT INTO evaluation_captures" in query])
    assert chat.answer(viewer, question)["status"] == "answered"
    after = len([query for query, _ in statements if "INSERT INTO evaluation_captures" in query])
    assert after == before

    def database_unavailable():
        raise RuntimeError("capture database unavailable")

    monkeypatch.setattr(evaluation_capture, "connect", database_unavailable)
    assert chat.answer(viewer, question)["status"] == "answered"
