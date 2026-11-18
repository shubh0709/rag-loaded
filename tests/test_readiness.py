import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings, get_settings
from app.main import app


def test_readiness_fails_when_database_is_unavailable(monkeypatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql://invalid:invalid@127.0.0.1:1/invalid")
    monkeypatch.setenv("APP_DATABASE_URL", "postgresql://invalid:invalid@127.0.0.1:1/invalid")
    get_settings.cache_clear()
    with TestClient(app) as client:
        response = client.get("/api/ready")
    get_settings.cache_clear()

    assert response.status_code == 503
    assert response.json() == {"status": "unavailable"}


def test_staging_rejects_missing_secrets_and_debug_mode() -> None:
    with pytest.raises(ValidationError):
        Settings(
            app_env="staging", debug=False, database_url="postgresql://db", app_secret_key=None
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="staging",
            debug=True,
            database_url="postgresql://db",
            app_database_url="postgresql://app-db",
            app_secret_key="x" * 32,
        )
