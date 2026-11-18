"""Deterministic, local-only chat completions fixture; never generates factual answers."""

import re

from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="Local model stub")
SOURCE_ID = re.compile(r"\[(S[1-9][0-9]*)\] Title:")


class Message(BaseModel):
    role: str
    content: str


class Completion(BaseModel):
    model: str
    messages: list[Message]
    max_tokens: int


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/v1/chat/completions")
def complete(request: Completion) -> dict:
    context = request.messages[-1].content if request.messages else ""
    source = SOURCE_ID.search(context)
    answer = (
        f"LOCAL STUB ANSWER (synthetic): Authorized evidence was supplied [{source[1]}]."
        if source
        else "LOCAL STUB ANSWER (synthetic): No cited evidence was supplied."
    )
    return {
        "id": "local-stub",
        "object": "chat.completion",
        "model": request.model,
        "choices": [
            {
                "index": 0,
                "message": {"role": "assistant", "content": answer},
                "finish_reason": "stop",
            }
        ],
    }
