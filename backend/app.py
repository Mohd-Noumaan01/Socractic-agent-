"""Run from the repository root: uv run fastapi dev backend/app.py."""

import os
from functools import lru_cache
from typing import Annotated, Literal, Self

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from backend.tutor import ScriptedTutor, TutorUnavailableError


Text = Annotated[str, StringConstraints(strict=True, strip_whitespace=True, min_length=1)]


class Message(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    content: Text


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    messages: list[Message] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_transcript(self) -> Self:
        if self.messages[-1].role != "user":
            raise ValueError("The transcript must end with the new user message.")
        for index, message in enumerate(self.messages):
            expected = "user" if index % 2 == 0 else "assistant"
            if message.role != expected:
                raise ValueError("Messages must alternate user and assistant, starting with user.")
        return self


class ChatResponse(BaseModel):
    reply: str


@lru_cache
def get_tutor() -> ScriptedTutor:
    return ScriptedTutor()


def create_app() -> FastAPI:
    application = FastAPI(title="Socratic Tutor API", version="0.1.0")
    origins = os.environ.get(
        "FRONTEND_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:3000,http://127.0.0.1:3000",
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[origin.strip() for origin in origins.split(",") if origin.strip()],
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

    @application.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "mode": "scripted"}

    @application.post(
        "/api/chat",
        response_model=ChatResponse,
        responses={502: {"description": "The tutor provider is unavailable; retry the request."}},
    )
    def chat(request: ChatRequest, tutor: Annotated[ScriptedTutor, Depends(get_tutor)]) -> ChatResponse:
        try:
            reply = tutor.reply([message.model_dump() for message in request.messages])
        except TutorUnavailableError as error:
            raise HTTPException(status_code=502, detail="Tutor unavailable. Please retry.") from error
        return ChatResponse(reply=reply)

    return application


app = create_app()
