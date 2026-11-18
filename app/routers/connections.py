"""Authenticated connection API and OAuth redirects."""

from uuid import UUID

from fastapi import APIRouter, HTTPException
from fastapi.responses import RedirectResponse
from pydantic import BaseModel

from app import connections
from app.identity import CurrentIdentity

router = APIRouter(prefix="/api/connections", tags=["connections"])


class Selection(BaseModel):
    selection: str
    cloud_id: str


@router.get("")
def list_connections(identity: CurrentIdentity) -> list[dict]:
    return connections.list_connections(identity)


@router.get("/{product}/start")
def start(product: str, identity: CurrentIdentity) -> RedirectResponse:
    return RedirectResponse(connections.start(identity, product), status_code=303)


@router.get("/callback")
def callback(state: str, code: str, identity: CurrentIdentity) -> RedirectResponse:
    selection = connections.callback(identity, state, code)
    return RedirectResponse(f"/connections?selection={selection}", status_code=303)


@router.get("/pending/{selection}")
def pending(selection: str, identity: CurrentIdentity) -> list[dict]:
    return connections.pending_sites(identity, selection)


@router.post("/select", status_code=201)
def select(payload: Selection, identity: CurrentIdentity) -> dict:
    return connections.select(identity, payload.selection, payload.cloud_id)


@router.post("/{connection_id}/refresh")
def refresh(connection_id: UUID, identity: CurrentIdentity) -> dict:
    return connections.refresh(identity, connection_id)


@router.delete("/{connection_id}", status_code=204)
def disconnect(connection_id: UUID, identity: CurrentIdentity) -> None:
    if not connections.disconnect(identity, connection_id):
        raise HTTPException(404, "Connection not found")
