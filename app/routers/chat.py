"""Authenticated chat endpoints."""

from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app import chat
from app.identity import CurrentIdentity

router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatQuestion(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    conversation_id: UUID | None = None


@router.post("")
def ask(payload: ChatQuestion, identity: CurrentIdentity) -> dict:
    return chat.answer(identity, payload.question, payload.conversation_id)


@router.get("")
def list_conversations(identity: CurrentIdentity) -> list[dict]:
    return chat.conversations(identity)


@router.get("/{conversation_id}")
def get_conversation(conversation_id: UUID, identity: CurrentIdentity) -> dict:
    return {"id": str(conversation_id), "turns": chat.history(identity, conversation_id)}
