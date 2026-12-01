"""Local stub through the real chat provider adapter and HTTP chat boundary."""

import socket
import subprocess
import sys
import time
from datetime import UTC, datetime
from typing import Any, cast
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from app import chat
from app.config import Settings, get_settings
from app.identity import Identity, current_identity
from app.main import app


def test_local_stub_answers_cited_authorized_chat_without_provider_credentials(monkeypatch):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    process = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.model_stub:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(port),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        for _ in range(50):
            try:
                httpx.get(f"http://127.0.0.1:{port}/health", timeout=0.2).raise_for_status()
                break
            except httpx.HTTPError:
                time.sleep(0.1)
        else:
            raise AssertionError("local model stub did not start")

        monkeypatch.setenv("APP_ENV", "development")
        monkeypatch.setenv("MODEL_API_URL", f"http://127.0.0.1:{port}/v1/chat/completions")
        monkeypatch.setenv("MODEL_API_KEY", "local-stub-only")
        monkeypatch.setenv("MODEL_NAME", "local-stub")
        monkeypatch.setenv("OPENAI_API_KEY", "")
        monkeypatch.setenv("OPENAI_MODEL", "")
        get_settings.cache_clear()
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
        app.dependency_overrides[current_identity] = lambda: viewer
        monkeypatch.setattr(chat, "_conversation", lambda identity, cid: uuid4())
        monkeypatch.setattr(chat, "_questions", lambda identity, cid: [])
        monkeypatch.setattr(chat, "_save", lambda identity, cid, q, result: result)
        monkeypatch.setattr(chat.retrieval, "has_viewer_grant", lambda identity: True)
        monkeypatch.setattr(chat.retrieval, "retrieve", lambda identity, q: [source])
        monkeypatch.setattr(chat.retrieval, "visible_pages", lambda identity, pages: pages)
        with TestClient(app) as client:
            response = client.post(
                "/api/chat", json={"question": "How does an owner start a Confluence import?"}
            )
        assert response.status_code == 200
        result = response.json()
        assert result["status"] == "answered"
        assert "LOCAL STUB ANSWER" in result["answer"]
        assert "[S1]" in result["answer"]
        assert result["citations"][0]["page_id"] == "101"
    finally:
        process.terminate()
        process.wait(timeout=5)
        app.dependency_overrides.clear()
        get_settings.cache_clear()


@pytest.mark.parametrize("environment", ["staging", "production"])
def test_local_stub_configuration_is_rejected_outside_development(environment):
    with pytest.raises(ValueError, match="development-only"):
        cast(Any, Settings)(
            _env_file=None,
            app_env=environment,
            debug=False,
            app_database_url="postgresql://example.invalid/db",
            app_secret_key="staging-secret-at-least-32-characters",
            model_api_url="http://model-stub:8001/v1/chat/completions",
            model_api_key="local-stub-only",
            model_name="local-stub",
        )
