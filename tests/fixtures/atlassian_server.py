"""Local browser fixture: python tests/fixtures/atlassian_server.py."""

import os
from urllib.parse import urlencode
from uuid import UUID

import httpx
import uvicorn
from fastapi.responses import RedirectResponse

os.environ.setdefault("APP_ENV", "development")
os.environ.setdefault("APP_SECRET_KEY", "fixture-only-key-at-least-32-characters")
os.environ.setdefault("ATLASSIAN_CLIENT_ID", "fixture-client")
os.environ.setdefault("ATLASSIAN_CLIENT_SECRET", "fixture-secret")
os.environ.setdefault("ATLASSIAN_REDIRECT_URI", "http://127.0.0.1:8001/api/connections/callback")

from app import connections, imports, retrieval  # noqa: E402
from app.main import app  # noqa: E402

connections.AUTH_URL = "http://127.0.0.1:8001/fixture/authorize"


@app.get("/fixture/authorize", include_in_schema=False)
def authorize(state: str, scope: str) -> RedirectResponse:
    product = "jira" if "read:jira-user" in scope else "confluence"
    return RedirectResponse(
        "/api/connections/callback?" + urlencode({"state": state, "code": product}),
        status_code=303,
    )


def upstream(request: httpx.Request) -> httpx.Response:
    if request.url.path == "/oauth/token":
        product = request.content.decode()
        product = "jira" if "jira" in product else "confluence"
        return httpx.Response(
            200,
            json={
                "access_token": product,
                "refresh_token": f"refresh-{product}",
                "expires_in": 3600,
            },
        )
    if request.url.path == "/oauth/token/accessible-resources":
        product = request.headers["Authorization"].split()[-1]
        scopes = (
            ["read:jira-user"]
            if product == "jira"
            else ["read:space:confluence", "read:page:confluence"]
        )
        return httpx.Response(
            200,
            json=[
                {
                    "id": "site-a",
                    "name": "Site A",
                    "url": "https://a.atlassian.net",
                    "scopes": scopes,
                },
                {
                    "id": "site-b",
                    "name": "Site B",
                    "url": "https://b.atlassian.net",
                    "scopes": scopes,
                },
            ],
        )
    if request.url.path.endswith("/spaces"):
        return httpx.Response(
            200, json={"results": [{"id": "10", "key": "ENG", "name": "Engineering"}]}
        )
    if request.url.path.endswith("/spaces/10/pages"):
        return httpx.Response(
            200,
            json={
                "results": [
                    {
                        "id": "1",
                        "title": "Browser fixture page",
                        "version": {"number": 1},
                        "body": {"storage": {"value": "<p>Browser fixture</p>"}},
                    }
                ]
            },
        )
    if request.url.path.endswith("/pages/1"):
        return httpx.Response(200, json={"id": "1", "status": "current"})
    raise AssertionError(request.url)


connections.http_client = lambda: httpx.Client(transport=httpx.MockTransport(upstream))
imports.http_client = lambda: httpx.Client(transport=httpx.MockTransport(upstream))
retrieval.http_client = lambda: httpx.Client(transport=httpx.MockTransport(upstream))


@app.post("/fixture/process-imports", include_in_schema=False)
def process_imports(run_id: UUID) -> dict:
    return {"processed": imports.process_next(run_id)}


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8001)
