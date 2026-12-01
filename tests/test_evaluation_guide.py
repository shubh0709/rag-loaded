"""The in-app evaluation guide uses the local cases it explains."""

import ast
import json
import re
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient

from app.evaluation_guide import KEY_ROLES, METHOD_FLOW, load_guide
from app.evaluation_map_explanations import CARD_GUIDES, SCENARIO_GUIDES, STEP_GUIDES, TABLE_GUIDES
from app.identity import Identity
from app.main import app
from app.routers import pages

ROOT = Path(__file__).resolve().parents[1]


def test_evaluation_guide_shows_case_flow_and_local_guides(monkeypatch):
    monkeypatch.setattr(pages.settings, "app_env", "development")
    viewer = Identity(uuid4(), uuid4(), "owner", "viewer@example.test", "Workspace")
    monkeypatch.setattr(pages, "browser_identity", lambda request: (viewer, None))
    with TestClient(app) as client:
        response = client.get("/evaluation-guide?case_id=space-import-lookup")

    assert response.status_code == 200
    assert 'href="/evaluation-guide"' in response.text
    assert "Testing flow &amp; keys" in response.text
    assert "Three names that do different jobs" in response.text
    assert "viewer-a" in response.text
    assert "baseline" in response.text
    assert "draft" in response.text
    assert "distinct Confluence spaces" in response.text
    assert "confluence_cases_v1.json" in response.text
    assert "LangSmith evaluation lab" in response.text
    assert "test_langsmith_lab.py" in response.text
    assert "Testing flow: follow the values" in response.text
    assert "Explore the testing flow and keys" in response.text
    assert 'id="eval-scenario-guide"' in response.text
    assert 'id="eval-step-guide"' in response.text
    assert "How it fulfills its purpose" in response.text
    assert 'id="eval-map-data"' in response.text
    assert "evaluation-map.js" in response.text
    assert "Every Python method in" in response.text
    assert "Keys: input, verification, or reference" in response.text
    assert "retrieval_scores(inputs, outputs, reference_outputs)" in response.text
    assert "reranker_acl_safe" in response.text
    assert "selected_acl_safe" in response.text
    assert (
        "Input" in response.text
        and "Verification" in response.text
        and "Reference" in response.text
    )


def test_guide_covers_lab_methods_and_case_keys():
    source = ast.parse((ROOT / "app/langsmith_lab.py").read_text())
    methods = {
        node.name
        for node in source.body
        if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef)
    }
    explained = {signature.split("(", 1)[0] for _, signature, _ in METHOD_FLOW}
    assert explained == methods

    pack = json.loads((ROOT / "tests/fixtures/confluence_cases_v1.json").read_text())
    case_keys = {key for case in pack["cases"] for key in case}
    assert case_keys <= KEY_ROLES.keys()
    assert set(SCENARIO_GUIDES) == {case["id"] for case in pack["cases"]}
    assert len(STEP_GUIDES) == 6
    node_source = (ROOT / "app/static/js/evaluation-map.js").read_text()
    node_ids = set(re.findall(r"\{id:'([^']+)', title:", node_source.split("const edges", 1)[0]))
    assert set(CARD_GUIDES) == node_ids
    assert set(TABLE_GUIDES) == {
        "connections", "imported_pages", "document_versions", "document_chunks",
        "removed_pages", "conversations", "conversation_turns", "evaluation_captures",
    }
    for guide in [*SCENARIO_GUIDES.values(), *STEP_GUIDES, *CARD_GUIDES.values(), *TABLE_GUIDES.values()]:
        assert set(guide) == {"purpose", "does", "does_not", "how"}
        assert sum(len(part.split()) for part in guide.values()) >= 200
    for case in pack["cases"]:
        mapped = load_guide(case["id"])["map_data"]
        assert mapped["case"]["id"] == case["id"]
        assert mapped["request"]["fixture_viewer"]
        assert mapped["recorded_answer"] is not None
        assert all(len(pair) == 2 for pair in mapped["allowed"])


def test_evaluation_guide_rejects_unknown_case_and_non_development(monkeypatch):
    monkeypatch.setattr(pages.settings, "app_env", "development")
    viewer = Identity(uuid4(), uuid4(), "owner", "viewer@example.test", "Workspace")
    monkeypatch.setattr(pages, "browser_identity", lambda request: (viewer, None))
    with TestClient(app) as client:
        assert client.get("/evaluation-guide?case_id=missing").status_code == 404
    monkeypatch.setattr(pages.settings, "app_env", "production")
    assert TestClient(app).get("/evaluation-guide").status_code == 404


def test_evaluation_popout_windows_are_scoped_to_known_panels(monkeypatch):
    monkeypatch.setattr(pages.settings, "app_env", "development")
    viewer = Identity(uuid4(), uuid4(), "owner", "viewer@example.test", "Workspace")
    monkeypatch.setattr(pages, "browser_identity", lambda request: (viewer, None))
    with TestClient(app) as client:
        for path, expected in (
            ("/evaluation-guide?popout=1", "eval-map-popout"),
            ("/evaluation-guide?popout=1&panel=inspector", "eval-map-panel-inspector"),
            ("/evaluation-guide?popout=1&panel=node&node=corpus", "eval-map-panel-node"),
        ):
            response = client.get(path)
            assert response.status_code == 200
            assert expected in response.text
        assert client.get("/evaluation-guide?panel=inspector").status_code == 404
        assert client.get("/evaluation-guide?popout=1&panel=node&node=missing").status_code == 404
