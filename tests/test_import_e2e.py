"""Live fixture regression for the owner import flow."""

import os
from urllib.parse import parse_qs, urlparse
from uuid import uuid4

import httpx
import pytest

pytestmark = pytest.mark.skipif(
    not os.getenv("ATLASSIAN_FIXTURE_E2E"), reason="requires local Atlassian fixture server"
)


def test_owner_full_import_progress() -> None:
    with httpx.Client(base_url=os.environ["E2E_BASE_URL"], follow_redirects=True) as client:
        assert (
            client.post(
                "/api/register",
                json={
                    "email": f"import-e2e-{uuid4().hex}@example.test",
                    "password": "long-password-123",
                    "workspace_name": "Import E2E",
                },
            ).status_code
            == 201
        )
        callback = client.get("/api/connections/confluence/start")
        selection = parse_qs(urlparse(str(callback.url)).query)["selection"][0]
        connection = client.post(
            "/api/connections/select", json={"selection": selection, "cloud_id": "site-a"}
        ).json()
        page = client.get("/connections")
        assert "Confluence import" in page.text
        spaces = client.get(f"/api/imports/connections/{connection['id']}/spaces").json()
        assert spaces[0]["name"] == "Engineering"
        started = client.post(
            "/api/imports", json={"connection_id": connection["id"], "space_ids": ["10"]}
        )
        assert started.status_code == 201
        run_id = started.json()["id"]
        assert client.get(f"/api/imports/{run_id}").json()["status"] == "pending"
        assert client.post("/fixture/process-imports", params={"run_id": run_id}).json()[
            "processed"
        ]
        finished = client.get(f"/api/imports/{run_id}").json()
        assert finished["status"] == "completed"
        assert finished["pages_imported"] == 1
