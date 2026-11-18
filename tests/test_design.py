"""Development design guide follows the running application's boundaries."""

import re
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient

from app.design_details import DETAILS
from app.design_examples import EXAMPLES
from app.identity import Identity
from app.main import app


def test_design_guide_has_component_navigation_and_two_flows(monkeypatch):
    from app.routers import pages

    monkeypatch.setattr(pages.settings, "app_env", "development")
    viewer = Identity(uuid4(), uuid4(), "owner", "viewer@example.test", "Workspace")
    monkeypatch.setattr(pages, "browser_identity", lambda request: (viewer, None))
    with TestClient(app) as client:
        response = client.get("/design")
    assert response.status_code == 200
    assert 'aria-label="Design topics"' in response.text
    assert 'href="#chat"' in response.text
    assert 'href="#confluence"' in response.text
    assert 'id="chat-request"' in response.text
    assert 'id="chat-response"' in response.text
    assert "No active viewer grant" in response.text
    assert 'id="component-drawer"' in response.text
    assert response.text.count('data-component-detail="') == len(DETAILS)
    assert response.text.count('aria-haspopup="dialog"') > len(DETAILS)
    assert response.text.count('class="journey"') == len(EXAMPLES)
    assert 'id="diagnostics-example"' in response.text
    assert 'id="decision-map-title"' in response.text


def test_design_guide_is_development_only(monkeypatch):
    from app.routers import pages

    monkeypatch.setattr(pages.settings, "app_env", "production")
    assert TestClient(app).get("/design").status_code == 404


def test_every_diagram_box_has_a_plain_language_explanation():
    template = (Path(__file__).parents[1] / "app/templates/design.html").read_text()
    boxes = set(re.findall(r"\('([^']+)', '[^']*', '[^']*'\)", template))
    assert boxes == set(DETAILS)
    for name, sections in DETAILS.items():
        assert set(sections) == {"what", "does", "does_not", "flow"}, name
        words = re.findall(r"\b[\w'-]+\b", " ".join(sections.values()))
        assert len(words) >= 200, (name, len(words))


def test_every_topic_has_a_complete_example_exchange():
    topics = {
        "overview", "identity", "confluence", "import", "index", "retrieval",
        "chat", "model", "history", "data", "diagnostics",
    }
    assert set(EXAMPLES) == topics
    for topic, example in EXAMPLES.items():
        assert example["title"] and example["scenario"], topic
        assert len(example["steps"]) >= 3, topic
        for step in example["steps"]:
            fields = ("name", "from", "to", "request", "response", "check")
            assert all(step[field] for field in fields), (topic, step)
    assert "GET /api/chat" in str(EXAMPLES["diagnostics"])
    assert "POST /api/chat" in str(EXAMPLES["diagnostics"])
    assert "Docker" in str(EXAMPLES["overview"])
