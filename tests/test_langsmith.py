"""LangSmith receives nested, content-free traces with the public trace ID."""

from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app import operations
from app.main import app


class RecordingClient:
    def __init__(self):
        self.created = []
        self.updated = []

    def create_run(self, **fields):
        self.created.append(fields)

    def update_run(self, **fields):
        self.updated.append(fields)


def _enabled(monkeypatch, client):
    monkeypatch.setattr(
        operations,
        "get_settings",
        lambda: SimpleNamespace(
            langsmith_tracing=True,
            langsmith_api_key="test-key",
            langsmith_endpoint="https://example.test",
            langsmith_project="test-project",
        ),
    )
    monkeypatch.setattr(operations, "_client", lambda *_: client)


def test_http_run_matches_header_and_nests_events(monkeypatch):
    client = RecordingClient()
    _enabled(monkeypatch, client)
    with TestClient(app) as http:
        response = http.get("/api/health?private=secret-page-text")

    root = next(run for run in client.created if run["name"] == "http_request")
    event = next(run for run in client.created if run["name"] == "event.http")
    assert str(root["id"]).replace("-", "") == response.headers["X-Trace-ID"]
    assert event["parent_run_id"] == root["id"]
    assert event["inputs"]["route"] == "/api/health"
    assert "secret-page-text" not in str(client.created + client.updated)


def test_failure_reports_type_without_exception_message(monkeypatch):
    client = RecordingClient()
    _enabled(monkeypatch, client)
    identifier = uuid4().hex
    token = operations.trace_id.set(identifier)
    try:
        with pytest.raises(ValueError, match="secret-source-text"):
            with operations.span("root", run_id=identifier):
                with operations.span("child", item_count=2):
                    raise ValueError("secret-source-text")
    finally:
        operations.trace_id.reset(token)

    root = next(run for run in client.created if run["name"] == "root")
    child = next(run for run in client.created if run["name"] == "child")
    assert child["parent_run_id"] == root["id"]
    assert child["inputs"] == {"item_count": 2}
    assert "secret-source-text" not in str(client.created + client.updated)
    assert sum(run.get("outputs", {}).get("outcome") == "error" for run in client.updated) == 2
