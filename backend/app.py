"""Run from the repository root: uv run fastapi dev backend/app.py."""

import os
from contextlib import ExitStack, asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal, Self

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from google.genai import Client, types
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from backend.tutor import DEFAULT_MODEL, GeminiTutor, ScriptedTutor, Tutor, TutorUnavailableError


Text = Annotated[str, StringConstraints(strict=True, strip_whitespace=True, min_length=1)]
FRONTEND_DIST = Path(__file__).resolve().parents[1] / "frontend" / "dist"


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


def get_tutor(request: Request) -> Tutor | None:
    return request.app.state.tutor


def create_app() -> FastAPI:
    mode = os.environ.get("TUTOR_MODE", "live").strip().lower()
    if mode not in {"live", "scripted"}:
        raise ValueError("TUTOR_MODE must be 'live' or 'scripted'.")
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    model = os.environ.get("GEMINI_MODEL", "").strip() or DEFAULT_MODEL

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        with ExitStack() as resources:
            tutor: Tutor | None = None
            if mode == "scripted":
                tutor = ScriptedTutor()
            elif api_key:
                client = resources.enter_context(
                    Client(
                        vertexai=False,
                        api_key=api_key,
                        http_options=types.HttpOptions(
                            timeout=15000,
                            retry_options=types.HttpRetryOptions(attempts=1),
                        ),
                    )
                )
                tutor = GeminiTutor(client, model)
            application.state.tutor = tutor
            yield

    application = FastAPI(title="Socratic Tutor API", version="0.1.0", lifespan=lifespan)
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
        return {"status": "ok", "mode": mode}

    @application.post(
        "/api/chat",
        response_model=ChatResponse,
        responses={
            502: {"description": "The tutor provider is unavailable; retry the request."},
            503: {"description": "The live tutor is missing server configuration."},
        },
    )
    def chat(request: ChatRequest, tutor: Annotated[Tutor | None, Depends(get_tutor)]) -> ChatResponse:
        if tutor is None:
            raise HTTPException(status_code=503, detail="Set GEMINI_API_KEY on the server and restart.")
        try:
            reply = tutor.reply(
                [{"role": message.role, "content": message.content} for message in request.messages]
            )
        except TutorUnavailableError as error:
            raise HTTPException(status_code=502, detail="Tutor unavailable. Please retry.") from error
        return ChatResponse(reply=reply)

    # Register the frontend after the API routes so they take precedence.
    if (FRONTEND_DIST / "index.html").is_file():
        application.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")

    return application


app = create_app()
