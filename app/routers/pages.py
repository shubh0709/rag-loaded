from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.templating import Jinja2Templates

from app.config import get_settings
from app.identity import current_identity
from app.store import list_notes

router = APIRouter(tags=["pages"])
settings = get_settings()
templates = Jinja2Templates(directory=str(settings.templates_dir))


@router.get("/", include_in_schema=False, response_model=None)
def index(request: Request) -> HTMLResponse | RedirectResponse:
    try:
        identity = current_identity(request)
    except HTTPException:
        return RedirectResponse("/login", status_code=303)
    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={
            "app_name": settings.app_name,
            "notes": list_notes(identity),
            "identity": identity,
        },
    )


@router.get("/login", include_in_schema=False)
def login_page(request: Request) -> HTMLResponse:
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
        identity = current_identity(request)
    except HTTPException:
        return RedirectResponse("/login", status_code=303)
    return templates.TemplateResponse(
        request=request,
        name="connections.html",
        context={"app_name": settings.app_name, "identity": identity},
    )


@router.get("/chat", include_in_schema=False, response_model=None)
def chat_page(request: Request) -> HTMLResponse | RedirectResponse:
    try:
        identity = current_identity(request)
    except HTTPException:
        return RedirectResponse("/login", status_code=303)
    return templates.TemplateResponse(
        request=request,
        name="chat.html",
        context={"app_name": settings.app_name, "identity": identity},
    )
