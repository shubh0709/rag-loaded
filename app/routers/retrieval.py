"""Authenticated retrieval API for the later chat context builder."""

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app import retrieval
from app.identity import CurrentIdentity

router = APIRouter(prefix="/api", tags=["retrieval"])


class RetrievalQuery(BaseModel):
    query: str = Field(min_length=1, max_length=1000)
    cloud_ids: list[str] | None = Field(default=None, max_length=20)


@router.post("/retrieve")
def retrieve(payload: RetrievalQuery, identity: CurrentIdentity) -> dict:
    return {"results": retrieval.retrieve(identity, payload.query, payload.cloud_ids)}
