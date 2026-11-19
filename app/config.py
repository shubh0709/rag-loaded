from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        env_prefix="",
        extra="ignore",
    )

    app_name: str = "rag-loaded"
    app_env: Literal["development", "staging", "production"] = "development"
    debug: bool = True
    host: str = "127.0.0.1"
    port: int = 8000
    database_url: str | None = None
    app_database_url: str | None = None
    app_secret_key: str | None = None
    atlassian_client_id: str | None = None
    atlassian_client_secret: str | None = None
    atlassian_redirect_uri: str | None = None
    model_api_url: str | None = None
    model_api_key: str | None = None
    model_name: str = "chat-model"
    openai_api_key: str | None = None
    openai_model: str | None = None
    langsmith_tracing: bool = False
    langsmith_api_key: str | None = None
    langsmith_project: str = "rag-loaded"
    langsmith_endpoint: str = "https://api.smith.langchain.com"
    model_context_tokens: int = Field(default=8192, ge=2048)
    model_request_token_cap: int = Field(default=6000, ge=1)
    eval_staging_enabled: bool = False
    eval_staging_token: str | None = None
    eval_fixture_path: Path | None = None
    eval_responses_path: Path | None = None
    eval_cases_path: Path | None = None

    static_dir: Path = BASE_DIR / "app" / "static"
    templates_dir: Path = BASE_DIR / "app" / "templates"

    @model_validator(mode="after")
    def validate_deployment(self) -> "Settings":
        if self.eval_staging_enabled:
            if self.app_env != "staging":
                raise ValueError("Evaluation endpoint is staging-only")
            if not self.eval_staging_token or len(self.eval_staging_token) < 32:
                raise ValueError("Evaluation endpoint requires a 32-character token")
            if not all((self.eval_fixture_path, self.eval_responses_path, self.eval_cases_path)):
                raise ValueError(
                    "Evaluation endpoint requires server-side fixture, responses and cases"
                )
        if self.app_env != "development" and (
            self.model_name == "local-stub"
            or (self.model_api_url and urlparse(self.model_api_url).hostname == "model-stub")
        ):
            raise ValueError("Local model stub is development-only")
        if self.app_env in {"staging", "production"}:
            if (
                self.debug
                or not (self.database_url or self.app_database_url)
                or not self.app_secret_key
            ):
                raise ValueError(
                    "staging/production requires DEBUG=false, a database URL and APP_SECRET_KEY"
                )
            if len(self.app_secret_key) < 32:
                raise ValueError("APP_SECRET_KEY must contain at least 32 characters")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
