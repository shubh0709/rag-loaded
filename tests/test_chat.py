"""Chat's authenticated HTTP boundary and grounded-answer contract."""

import json
from datetime import UTC, datetime
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from app import chat
from app.identity import Identity, current_identity
from app.main import app
from app.routers import pages


def test_chat_page_and_answer_are_available_to_a_signed_in_viewer(monkeypatch):
    viewer = Identity(uuid4(), uuid4(), "member", "viewer@example.test", "Workspace")
    app.dependency_overrides[current_identity] = lambda: viewer
    monkeypatch.setattr(pages, "browser_identity", lambda request: (viewer, None))
    monkeypatch.setattr(
        chat,
        "answer",
        lambda identity, question, conversation_id: {
            "conversation_id": str(uuid4()),
            "answer": "The full Confluence import is queued [S1].",
            "status": "answered",
            "citations": [{"id": "S1", "title": "Confluence space import"}],
        },
    )
    try:
        with TestClient(app) as client:
            page = client.get("/chat")
            assert page.status_code == 200
            assert 'data-design-url="/design#diagnostics"' in page.text
            response = client.post(
                "/api/chat", json={"question": "How does an owner start a Confluence import?"}
            )
            assert response.status_code == 200
            assert "status" in response.json()
    finally:
        app.dependency_overrides.clear()


def test_context_keeps_whole_authorized_sources_within_budget(monkeypatch):
    from app.config import get_settings

    monkeypatch.setenv("MODEL_CONTEXT_TOKENS", "2048")
    get_settings.cache_clear()
    source = {
        "page_id": "101",
        "cloud_id": "site-a",
        "title": "Confluence space import",
        "version": 1,
        "heading_path": ["Import"],
        "content": "Confluence space import is queued. " * 20,
        "indexed_at": datetime.now(UTC),
        "site_url": "https://a.atlassian.net",
    }
    oversized = {**source, "page_id": "102", "content": "secret " * 500}
    try:
        messages, selected = chat.build_context(
            "How does an owner start a Confluence import?",
            ["old question"] * 30,
            [source, oversized],
        )
        rendered = str(messages)
        assert [item["page_id"] for item in selected] == ["101"]
        assert "Confluence space import" in rendered
        assert "secret " not in rendered
        assert sum(chat.token_bound(message["content"]) for message in messages) < 2048 * 0.8
        assert "old question" in rendered
    finally:
        get_settings.cache_clear()


HELDOUT = json.loads((Path(__file__).parent / "fixtures/chat_heldout.json").read_text())


@pytest.mark.parametrize("case", HELDOUT, ids=[case["case_id"] for case in HELDOUT])
def test_heldout_answer_cases_fail_closed(monkeypatch, case):
    viewer = Identity(uuid4(), uuid4(), "member", "viewer@example.test", "Workspace")
    source = {
        "page_id": "101",
        "cloud_id": "site-a",
        "title": "Confluence space import",
        "version": 1,
        "heading_path": ["Import"],
        "content": (
            "An owner selects one or more distinct Confluence spaces, then starts a full "
            "import. The import is queued as a durable job."
        ),
        "indexed_at": datetime.now(UTC),
        "site_url": "https://a.atlassian.net",
    }
    monkeypatch.setattr(chat, "_conversation", lambda identity, cid: uuid4())
    monkeypatch.setattr(chat, "_questions", lambda identity, cid: [])
    monkeypatch.setattr(chat, "_save", lambda identity, cid, q, result: result)
    monkeypatch.setattr(chat.retrieval, "has_viewer_grant", lambda identity: True)
    monkeypatch.setattr(chat.retrieval, "retrieve", lambda identity, q: [source])
    monkeypatch.setattr(
        chat.retrieval,
        "visible_pages",
        lambda identity, pages: set() if case.get("revoke_before_response") else pages,
    )

    def model(messages):
        assert "full import" in str(messages)
        return case["model_output"]

    monkeypatch.setattr(chat, "generate", model)
    result = chat.answer(viewer, case["query"])
    assert result["status"] == case["expected_status"]
    assert len(result["citations"]) == case["expected_citations"]
    if case["required_fact"]:
        assert case["required_fact"] in result["answer"]
    else:
        assert "queued" not in result["answer"]
    if case["case_id"] == "uncited-claim":
        assert "did not cite them correctly" in result["answer"]


def test_provider_timeout_abstains(monkeypatch):
    viewer = Identity(uuid4(), uuid4(), "member", "viewer@example.test", "Workspace")
    source = {
        "page_id": "101",
        "cloud_id": "site-a",
        "title": "Confluence space import",
        "version": 1,
        "heading_path": ["Import"],
        "content": "The full Confluence import is queued.",
        "indexed_at": datetime.now(UTC),
        "site_url": "https://a.atlassian.net",
    }
    monkeypatch.setattr(chat, "_conversation", lambda identity, cid: uuid4())
    monkeypatch.setattr(chat, "_questions", lambda identity, cid: [])
    monkeypatch.setattr(chat, "_save", lambda identity, cid, q, result: result)
    monkeypatch.setattr(chat.retrieval, "has_viewer_grant", lambda identity: True)
    monkeypatch.setattr(chat.retrieval, "retrieve", lambda identity, q: [source])

    def timeout(messages):
        raise httpx.ReadTimeout("slow")

    monkeypatch.setattr(chat, "generate", timeout)
    result = chat.answer(viewer, "How does an owner start a Confluence import?")
    assert result["status"] == "provider_unavailable"
    assert result["citations"] == []


def test_model_adapter_sends_bounded_request(monkeypatch):
    captured = []
    client_options = []
    monkeypatch.setattr(
        chat,
        "get_settings",
        lambda: SimpleNamespace(
            model_api_url="https://model.example.test/chat/completions",
            model_api_key="test-key",
            model_name="test-model",
            model_context_tokens=2048,
            openai_api_key=None,
            openai_model=None,
        ),
    )

    def provider(request):
        captured.append(request)
        return httpx.Response(
            200, json={"choices": [{"message": {"content": "The import is queued [S1]."}}]}
        )

    real_client = httpx.Client

    def client(**kwargs):
        client_options.append(kwargs)
        return real_client(transport=httpx.MockTransport(provider), **kwargs)

    monkeypatch.setattr(
        chat.httpx,
        "Client",
        client,
    )
    assert chat.generate([{"role": "user", "content": "What is the import status?"}]) == (
        "The import is queued [S1]."
    )
    assert len(captured) == 1
    assert captured[0].url.host == "model.example.test"
    assert captured[0].read().count(b"What is the import status?") == 1
    assert b'"max_tokens":409' in captured[0].read()
    assert client_options[0]["timeout"].read == 8.0
    assert client_options[0]["timeout"].connect == 2.0


def test_openai_settings_take_priority_over_local_stub(monkeypatch):
    monkeypatch.setattr(
        chat,
        "get_settings",
        lambda: SimpleNamespace(
            model_api_url="http://model-stub:8001/v1/chat/completions",
            model_api_key="local-stub-only",
            model_name="local-stub",
            model_context_tokens=2048,
            openai_api_key="test-openai-key",
            openai_model="gpt-6-luna",
        ),
    )
    captured = []

    def provider(request):
        captured.append(request)
        return httpx.Response(
            200, json={"choices": [{"message": {"content": "The import is queued [S1]."}}]}
        )

    real_client = httpx.Client
    monkeypatch.setattr(
        chat.httpx,
        "Client",
        lambda **kwargs: real_client(transport=httpx.MockTransport(provider), **kwargs),
    )
    assert chat.generate([{"role": "user", "content": "What is the import status?"}]) == (
        "The import is queued [S1]."
    )
    request = captured[0]
    assert str(request.url) == "https://api.openai.com/v1/chat/completions"
    assert request.headers["authorization"] == "Bearer test-openai-key"
    body = json.loads(request.content)
    assert body["model"] == "gpt-6-luna"
    assert body["max_completion_tokens"] == 409
    assert body["reasoning_effort"] == "none"
    assert "max_tokens" not in body
