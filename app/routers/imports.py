"""Owner import API."""

from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel

from app import imports
from app.identity import CurrentIdentity

router = APIRouter(prefix="/api/imports", tags=["imports"])


class StartImport(BaseModel):
    connection_id: UUID
    space_ids: list[str]


@router.get("/connections/{connection_id}/spaces")
def spaces(connection_id: UUID, identity: CurrentIdentity) -> list[dict]:
    return imports.list_spaces(identity, connection_id)


@router.post("", status_code=201)
def start(payload: StartImport, identity: CurrentIdentity) -> dict:
    return imports.start(identity, payload.connection_id, payload.space_ids)


@router.get("")
def runs(identity: CurrentIdentity) -> list[dict]:
    return imports.list_runs(identity)


@router.get("/{run_id}")
def status(run_id: UUID, identity: CurrentIdentity) -> dict:
    return imports.status(identity, run_id)


@router.post("/{run_id}/cancel")
def cancel(run_id: UUID, identity: CurrentIdentity) -> dict:
    return imports.cancel(identity, run_id)


@router.post("/{run_id}/retry")
def retry(run_id: UUID, identity: CurrentIdentity) -> dict:
    return imports.retry(identity, run_id)
