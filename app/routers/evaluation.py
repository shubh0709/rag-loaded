"""Guarded synthetic evaluation endpoint for an isolated staging deployment."""

from __future__ import annotations

import hashlib
import hmac
import json
import threading
from pathlib import Path

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.config import get_settings
from app.eval_adapter import LocalAdapter

router = APIRouter(prefix="/api/evaluation", include_in_schema=False)
_execution_lock = threading.Lock()  # LocalAdapter patches application functions during a run.
_real_requests = 0
_real_spent_usd = 0.0


class EvaluationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    case_id: str = Field(min_length=1, max_length=120)
    question: str = Field(min_length=1, max_length=2000)
    conversation_prefix: list[str]
    correlation_id: str = Field(min_length=1, max_length=120)
    fixture_viewer: str
    fixture_state: str
    transition: dict | None = None
    model_mode: str = "recorded"
    remaining_cost_usd: float | None = Field(default=None, gt=0)


def _read_json(path: Path) -> dict:
    value = json.loads(path.read_text())
    if not isinstance(value, dict):
        raise ValueError("Invalid evaluation bundle")
    return value


def _checksum(value: dict) -> str:
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()
    ).hexdigest()


@router.post("/run")
def run_case(payload: EvaluationRequest, authorization: str | None = Header(default=None)) -> dict:
    global _real_requests, _real_spent_usd
    settings = get_settings()
    if settings.app_env != "staging" or not settings.eval_staging_enabled:
        raise HTTPException(status_code=404, detail="Not found")
    expected = "Bearer " + (settings.eval_staging_token or "")
    if not authorization or not hmac.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="Unauthorized")
    if payload.model_mode not in {"recorded", "real"}:
        raise HTTPException(status_code=400, detail="Unknown model mode")
    if payload.model_mode == "real" and not settings.eval_real_enabled:
        raise HTTPException(status_code=404, detail="Real evaluation disabled")
    if payload.model_mode == "real" and payload.remaining_cost_usd is None:
        raise HTTPException(status_code=400, detail="Real evaluation requires a client cost limit")
    assert settings.eval_cases_path and settings.eval_fixture_path and settings.eval_responses_path
    try:
        cases = _read_json(settings.eval_cases_path)
        fixture = _read_json(settings.eval_fixture_path)
        recorded = _read_json(settings.eval_responses_path)
        if (
            cases.get("schema_version") != 1
            or fixture.get("sha256") != cases.get("fixture_sha256")
            or _checksum({k: v for k, v in fixture.items() if k != "sha256"}) != fixture["sha256"]
        ):
            raise ValueError("Evaluation fixture drift")
        expected_case = cases["cases"].get(payload.case_id)
        request = payload.model_dump()
        if expected_case is None or any(
            request.get(key) != value for key, value in expected_case.items()
        ):
            raise HTTPException(status_code=403, detail="Case is not allowlisted")
        if (
            payload.model_mode == "recorded" and (
            not set(recorded).issubset(cases["cases"])
            or not isinstance(recorded.get(payload.case_id), str)
            or _checksum(recorded) != cases.get("recorded_sha256")
            )
        ):
            raise ValueError("Recorded response set drift")
        with _execution_lock:
            if payload.model_mode == "real":
                if _real_requests >= settings.eval_real_max_requests:
                    raise HTTPException(status_code=429, detail="Real evaluation request limit reached")
                worst_request_usd = settings.model_request_token_cap * max(
                    settings.eval_input_usd_per_million, settings.eval_output_usd_per_million
                ) / 1_000_000
                if (_real_spent_usd + worst_request_usd > settings.eval_real_max_cost_usd
                    or (payload.remaining_cost_usd is not None
                        and worst_request_usd > payload.remaining_cost_usd)):
                    raise HTTPException(
                        status_code=429, detail="Real evaluation cost limit reached"
                    )
                _real_requests += 1
            response = LocalAdapter().run(
                request, fixture, recorded,
                **({"real_settings": settings} if payload.model_mode == "real" else {}),
            )
            if payload.model_mode == "real":
                _real_spent_usd += response["generation_cost_usd"]
        response["target_environment"] = "staging"
        response["pipeline_id"] = "rag-loaded-staging-" + payload.model_mode + "-v1"
        return response
    except HTTPException:
        raise
    except (OSError, KeyError, TypeError, ValueError, json.JSONDecodeError) as exc:
        raise HTTPException(
            status_code=503, detail="Evaluation bundle unavailable or drifted"
        ) from exc
