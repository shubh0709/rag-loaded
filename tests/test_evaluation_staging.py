"""Staging evaluation boundary and bundle checks."""

import json
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.config import Settings
from app.routers import evaluation

ROOT = Path(__file__).resolve().parents[2]


def _settings(tmp_path):
    return SimpleNamespace(
        app_env="staging",
        eval_staging_enabled=True,
        eval_staging_token="t" * 32,
        eval_fixture_path=ROOT / "rag-loaded/tests/fixtures/curated_corpus_v1.json",
        eval_responses_path=ROOT / "rag-evaluation/curated/recorded_responses_v1.json",
        eval_cases_path=ROOT / "rag-loaded/tests/fixtures/eval_cases_v1.json",
    )


def _payload():
    cases = json.loads((ROOT / "rag-loaded/tests/fixtures/eval_cases_v1.json").read_text())
    entry = cases["cases"]["launch-lookup"]
    return evaluation.EvaluationRequest(case_id="launch-lookup", correlation_id="test-123", **entry)


def test_guarded_endpoint_uses_server_side_case_and_response(monkeypatch, tmp_path):
    settings = _settings(tmp_path)
    monkeypatch.setattr(evaluation, "get_settings", lambda: settings)
    payload = _payload()
    with pytest.raises(HTTPException) as denied:
        evaluation.run_case(payload, authorization="Bearer wrong")
    assert denied.value.status_code == 401
    changed = payload.model_copy(update={"fixture_viewer": "viewer-b"})
    with pytest.raises(HTTPException) as denied:
        evaluation.run_case(changed, authorization="Bearer " + "t" * 32)
    assert denied.value.status_code == 403
    response = evaluation.run_case(payload, authorization="Bearer " + "t" * 32)
    assert response["target_environment"] == "staging"
    assert response["model_mode"] == "recorded"
    assert response["case_id"] == payload.case_id


def test_drifted_bundle_fails_closed(monkeypatch, tmp_path):
    settings = _settings(tmp_path)
    fixture = json.loads(settings.eval_fixture_path.read_text())
    fixture["pages"][0]["text"] = "tampered"
    path = tmp_path / "fixture.json"
    path.write_text(json.dumps(fixture))
    settings.eval_fixture_path = path
    monkeypatch.setattr(evaluation, "get_settings", lambda: settings)
    with pytest.raises(HTTPException) as denied:
        evaluation.run_case(_payload(), authorization="Bearer " + "t" * 32)
    assert denied.value.status_code == 503


@pytest.mark.parametrize("environment", ["development", "production"])
def test_evaluation_flag_forbidden_outside_staging(environment):
    with pytest.raises(ValidationError, match="staging-only"):
        Settings(
            app_env=environment,
            eval_staging_enabled=True,
            eval_staging_token="t" * 32,
            eval_fixture_path=Path("fixture"),
            eval_responses_path=Path("responses"),
            eval_cases_path=Path("cases"),
            debug=False,
            database_url="postgresql://db",
            app_secret_key="s" * 32,
        )


def test_real_profile_requires_server_gate_and_budgets(monkeypatch, tmp_path):
    settings = _settings(tmp_path)
    settings.eval_real_enabled = False
    monkeypatch.setattr(evaluation, "get_settings", lambda: settings)
    payload = _payload().model_copy(update={"model_mode": "real", "remaining_cost_usd": 1.0})
    with pytest.raises(HTTPException) as denied:
        evaluation.run_case(payload, authorization="Bearer " + "t" * 32)
    assert denied.value.status_code == 404

    settings.eval_real_enabled = True
    settings.eval_real_max_requests = 1
    settings.eval_real_max_cost_usd = 1.0
    settings.eval_input_usd_per_million = 1.0
    settings.eval_output_usd_per_million = 2.0
    settings.model_request_token_cap = 1000
    monkeypatch.setattr(evaluation, "_real_requests", 0)
    monkeypatch.setattr(evaluation, "_real_spent_usd", 0.0)
    with pytest.raises(HTTPException) as denied:
        evaluation.run_case(payload.model_copy(update={"remaining_cost_usd": 0.001}),
                            authorization="Bearer " + "t" * 32)
    assert denied.value.status_code == 429

    def fake_run(self, request, fixture, recorded, *, real_settings):
        return {"generation_cost_usd": 0.001, "model_mode": "real"}

    monkeypatch.setattr(evaluation.LocalAdapter, "run", fake_run)
    response = evaluation.run_case(payload, authorization="Bearer " + "t" * 32)
    assert response["target_environment"] == "staging"
    assert response["model_mode"] == "real"
    with pytest.raises(HTTPException) as denied:
        evaluation.run_case(payload, authorization="Bearer " + "t" * 32)
    assert denied.value.status_code == 429
