from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.templating import Jinja2Templates

from app.config import get_settings
from app.design_details import DETAILS
from app.design_examples import EXAMPLES
from app.evaluation_guide import load_guide
from app.identity import browser_identity, set_session_cookie

router = APIRouter(tags=["pages"])
settings = get_settings()
templates = Jinja2Templates(directory=str(settings.templates_dir))
templates.env.globals["development"] = settings.app_env == "development"


@router.get("/", include_in_schema=False, response_model=None)
def index(request: Request) -> HTMLResponse | RedirectResponse:
    try:
        identity, token = browser_identity(request)
    except HTTPException:
        return RedirectResponse("/login", status_code=303)
    response = templates.TemplateResponse(
        request=request,
        name="index.html",
        context={
            "app_name": settings.app_name,
            "identity": identity,
            "atlassian_configured": all(
                (
                    settings.atlassian_client_id,
                    settings.atlassian_client_secret,
                    settings.atlassian_redirect_uri,
                    settings.app_secret_key,
                )
            ),
        },
    )
    if token:
        set_session_cookie(response, token)
    return response


@router.get("/login", include_in_schema=False, response_model=None)
def login_page(request: Request) -> HTMLResponse | RedirectResponse:
    if settings.app_env == "development":
        return RedirectResponse("/", status_code=303)
    return templates.TemplateResponse(
        request=request, name="login.html", context={"app_name": settings.app_name}
    )


@router.get("/about", include_in_schema=False)
def about(request: Request) -> HTMLResponse:
    return templates.TemplateResponse(
        request=request,
        name="about.html",
        context={"app_name": settings.app_name},
    )


@router.get("/connections", include_in_schema=False, response_model=None)
def connections_page(request: Request) -> HTMLResponse | RedirectResponse:
    try:
        identity, token = browser_identity(request)
    except HTTPException:
        return RedirectResponse("/login", status_code=303)
    response = templates.TemplateResponse(
        request=request,
        name="connections.html",
        context={"app_name": settings.app_name, "identity": identity},
    )
    if token:
        set_session_cookie(response, token)
    return response


@router.get("/chat", include_in_schema=False, response_model=None)
def chat_page(request: Request) -> HTMLResponse | RedirectResponse:
    try:
        identity, token = browser_identity(request)
    except HTTPException:
        return RedirectResponse("/login", status_code=303)
    response = templates.TemplateResponse(
        request=request,
        name="chat.html",
        context={"app_name": settings.app_name, "identity": identity},
    )
    if token:
        set_session_cookie(response, token)
    return response


@router.get("/data", include_in_schema=False, response_model=None)
def data_page(request: Request, popout: bool = False, panel: str | None = None) -> HTMLResponse | RedirectResponse:
    if settings.app_env != "development":
        raise HTTPException(status_code=404, detail="Not found")
    if panel is not None and (not popout or panel not in {"inspector", "overview", "relationships"}):
        raise HTTPException(status_code=404, detail="Not found")
    try:
        identity, token = browser_identity(request)
    except HTTPException:
        return RedirectResponse("/login", status_code=303)
    response = templates.TemplateResponse(
        request=request,
        name="data.html",
        context={"app_name": settings.app_name, "identity": identity, "popout": popout, "panel": panel},
        headers={"Cache-Control": "no-store"},
    )
    if token:
        set_session_cookie(response, token)
    return response


@router.get("/design", include_in_schema=False, response_model=None)
def design_page(request: Request) -> HTMLResponse | RedirectResponse:
    if settings.app_env != "development":
        raise HTTPException(status_code=404, detail="Not found")
    try:
        identity, token = browser_identity(request)
    except HTTPException:
        return RedirectResponse("/login", status_code=303)
    response = templates.TemplateResponse(
        request=request,
        name="design.html",
        context={
            "app_name": settings.app_name,
            "identity": identity,
            "details": DETAILS,
            "examples": EXAMPLES,
        },
        headers={"Cache-Control": "no-store"},
    )
    if token:
        set_session_cookie(response, token)
    return response


@router.get("/evaluation-guide", include_in_schema=False, response_model=None)
def evaluation_guide_page(
    request: Request, case_id: str | None = None, popout: bool = False,
    panel: str | None = None, node: str | None = None,
) -> HTMLResponse | RedirectResponse:
    """Explain local synthetic cases alongside the app that they exercise."""
    if settings.app_env != "development":
        raise HTTPException(status_code=404, detail="Not found")
    map_nodes = {"labels", "requests", "corpus", "response", "example", "target", "dbsource", "runtime", "dbchat", "outputs", "scores", "langsmith"}
    if panel not in (None, "inspector", "node") or (panel and not popout) or (panel == "node" and node not in map_nodes):
        raise HTTPException(status_code=404, detail="Unknown evaluation window")
    try:
        identity, token = browser_identity(request)
    except HTTPException:
        return RedirectResponse("/login", status_code=303)
    try:
        guide = load_guide(case_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Unknown evaluation case") from exc
    except (OSError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="Evaluation guide files unavailable") from exc
    response = templates.TemplateResponse(
        request=request,
        name="evaluation_guide.html",
        context={"app_name": settings.app_name, "identity": identity, "guide": guide, "popout": popout, "panel": panel, "node": node},
        headers={"Cache-Control": "no-store"},
    )
    if token:
        set_session_cookie(response, token)
    return response
