from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse
from uuid import UUID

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
    eval_real_enabled: bool = False
    eval_real_max_requests: int = Field(default=0, ge=0, le=1000)
    eval_real_max_cost_usd: float = Field(default=0, ge=0)
    eval_input_usd_per_million: float = Field(default=0, ge=0)
    eval_output_usd_per_million: float = Field(default=0, ge=0)
    eval_capture_enabled: bool = False
    eval_capture_tenant_ids: str | None = None
    eval_capture_retention_days: int = Field(default=7, ge=1, le=90)

    static_dir: Path = BASE_DIR / "app" / "static"
    templates_dir: Path = BASE_DIR / "app" / "templates"

    @model_validator(mode="after")
    def validate_deployment(self) -> "Settings":
        if self.eval_capture_enabled:
            if not self.eval_capture_tenant_ids:
                raise ValueError("Evaluation capture requires an explicit tenant allowlist")
            try:
                if not all(part.strip() for part in self.eval_capture_tenant_ids.split(",")):
                    raise ValueError("Empty tenant ID")
                for part in self.eval_capture_tenant_ids.split(","):
                    UUID(part.strip())
            except ValueError as exc:
                raise ValueError("Evaluation capture tenant IDs must be UUIDs") from exc
        if self.eval_staging_enabled:
            if self.app_env != "staging":
                raise ValueError("Evaluation endpoint is staging-only")
            if not self.eval_staging_token or len(self.eval_staging_token) < 32:
                raise ValueError("Evaluation endpoint requires a 32-character token")
            if not all((self.eval_fixture_path, self.eval_responses_path, self.eval_cases_path)):
                raise ValueError(
                    "Evaluation endpoint requires server-side fixture, responses and cases"
                )
        if self.eval_real_enabled:
            if not self.eval_staging_enabled or self.eval_real_max_requests < 1:
                raise ValueError("Real evaluation requires isolated staging and a request limit")
            if not (self.openai_api_key or (self.model_api_url and self.model_api_key)):
                raise ValueError("Real evaluation requires a configured model provider")
            if (
                not self.eval_input_usd_per_million
                or not self.eval_output_usd_per_million
                or not self.eval_real_max_cost_usd
            ):
                raise ValueError("Real evaluation requires generation price and cost limits")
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
