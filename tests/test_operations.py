import json
import logging
import subprocess
import sys

from fastapi.testclient import TestClient

from app.main import app


def test_operator_report_alerts_on_upstream_throttling_and_grant_loss():
    events = [
        {"stage": "atlassian_rate_limit", "retry_after_seconds": 30},
        {"stage": "viewer_grant_unavailable"},
    ]
    result = subprocess.run(
        [sys.executable, "scripts/ops-report.py"],
        input="\n".join(json.dumps(event) for event in events),
        text=True,
        capture_output=True,
        check=True,
    )
    report = json.loads(result.stdout)

    assert report["atlassian_rate_limits"] == 1
    assert report["viewer_grant_unavailable"] == 1
    assert "atlassian_rate_limit" in report["alerts"]
    assert "viewer_grant_unavailable" in report["alerts"]


def test_model_request_cap_fails_before_provider_call(monkeypatch):
    from types import SimpleNamespace

    import pytest

    from app import chat

    monkeypatch.setattr(
        chat,
        "get_settings",
        lambda: SimpleNamespace(
            model_api_url="https://model.example.test",
            model_api_key="secret",
            model_name="test",
            openai_api_key=None,
            openai_model=None,
            model_context_tokens=2048,
            model_request_token_cap=100,
        ),
    )
    monkeypatch.setattr(chat.httpx, "Client", lambda **kwargs: pytest.fail("provider called"))

    with pytest.raises(RuntimeError, match="cost cap"):
        chat.generate([{"role": "user", "content": "large input " * 30}])


def test_http_trace_is_correlated_without_request_content(caplog):
    with caplog.at_level(logging.INFO, logger="rag_loaded.operations"):
        with TestClient(app) as client:
            response = client.get("/api/health?private=secret-page-text")

    trace_id = response.headers["X-Trace-ID"]
    assert len(trace_id) == 32
    records = [
        json.loads(record.message)
        for record in caplog.records
        if record.name == "rag_loaded.operations"
    ]
    assert any(
        record.get("trace_id") == trace_id
        and record.get("route") == "/api/health"
        and record.get("status") == 200
        for record in records
    )
    assert "secret-page-text" not in str(records)
