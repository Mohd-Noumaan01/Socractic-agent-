
"""Run from the repository root: uv run fastapi dev backend/app.py."""

import os
import logging
from contextlib import AsyncExitStack, asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal, Self

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from google.genai import Client, types
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
from starlette.concurrency import run_in_threadpool

from backend.tutor import (
    DEFAULT_MODEL,
    GeminiTutor,
    ScriptedTutor,
    Tutor,
    TutorUnavailableError,
    TutorMessage,
)
from backend.difficulty import Difficulty
from backend.decisions import Action, AgentState, Concept, Goal, stage_for
from backend.agent import run_agent, scripted_agent
from backend.agent_tools import Practice, concepts
from backend.teaching import Topic, Stage, checks, find_check, grade, public_checks, teaching_state


Text = Annotated[str, StringConstraints(strict=True, strip_whitespace=True, min_length=1)]
FRONTEND_DIST = Path(__file__).resolve().parents[1] / "frontend" / "dist"
logger = logging.getLogger(__name__)


class Message(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    content: Text


class CheckAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    check_id: str = Field(min_length=1, max_length=80)
    choice_id: str = Field(min_length=1, max_length=20)

    @model_validator(mode="after")
    def valid_choice(self) -> Self:
        grade(self.check_id, self.choice_id)
        return self


class TeachingState(BaseModel):
    topic: Topic
    stage: Stage
    hint_count: int
    concept_id: str | None = None


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    messages: list[Message] = Field(min_length=1)
    difficulty: Difficulty = "easy"
    topic: Topic | None = None
    assessment: CheckAnswer | None = None
    learning_goal: Goal | None = None
    current_concept: Concept | None = None
    previous_action: Action | None = None
    agent_mode: Literal["guided", "tools"] = "guided"
    practice: Practice | None = None

    @model_validator(mode="after")
    def validate_transcript(self) -> Self:

        if self.agent_mode == "tools" and self.learning_goal is None:
            raise ValueError(
                "Tool-assisted teaching requires a learning goal."
            )

        if self.agent_mode == "tools" and (
            len(self.messages) > 81
            or sum(len(item.content) for item in self.messages) > 48000
        ):
            raise ValueError(
                "Start a new chat or shorten this conversation before using teaching tools."
            )

        if self.practice:
            if self.agent_mode != "tools":
                raise ValueError(
                    "Practice operations require tool-assisted teaching."
                )

            ids = (
                self.practice.avoid_ids
                if self.practice.intent == "select"
                else [self.practice.check_id]
            )

            if any(
                find_check(check_id)["topic"] != self.topic
                for check_id in ids
            ):
                raise ValueError(
                    "Practice must belong to the selected topic."
                )

            if self.practice.intent == "submit":
                grade(
                    self.practice.check_id,
                    self.practice.choice_id,
                )

        if self.learning_goal is not None and not self.topic:
            raise ValueError(
                "A learning goal requires a selected topic."
            )

        if (
            self.current_concept is not None
            or self.previous_action is not None
        ) and self.learning_goal is None:
            raise ValueError(
                "Teaching context requires a learning goal."
            )

        if self.assessment and (
            not self.topic
            or find_check(self.assessment.check_id)["topic"] != self.topic
        ):
            raise ValueError(
                "The check must belong to the selected topic."
            )

        if self.messages[-1].role != "user":
            raise ValueError(
                "The transcript must end with the new user message."
            )

        for index, message in enumerate(self.messages):
            expected = "user" if index % 2 == 0 else "assistant"

            if message.role != expected:
                raise ValueError(
                    "Messages must alternate user and assistant, starting with user."
                )

        return self


class ChatResponse(BaseModel):
    reply: str
    teaching: TeachingState | None = None
    agent: AgentState | None = None
    check: dict | None = None
    assessment_result: dict | None = None
    progress_events: list[dict] | None = None
    run: dict | None = None


def get_tutor(request: Request) -> Tutor | None:
    return request.app.state.tutor


def create_app() -> FastAPI:

    mode = os.environ.get("TUTOR_MODE", "live").strip().lower()

    if mode not in {"live", "scripted"}:
        mode = "invalid"

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    model = os.environ.get("GEMINI_MODEL", "").strip() or DEFAULT_MODEL

    @asynccontextmanager
    async def lifespan(application: FastAPI):

        async with AsyncExitStack() as resources:
            tutor: Tutor | None = None
            issues = []

            if mode == "invalid":
                issues.append({
                    "code": "invalid_mode",
                    "message": "Set TUTOR_MODE to live or scripted and restart.",
                })

            elif mode == "live" and not api_key:
                issues.append({
                    "code": "missing_api_key",
                    "message": "Set GEMINI_API_KEY on the server and restart.",
                })

            else:
                try:
                    checks()
                    concepts()

                    if mode == "scripted":
                        tutor = ScriptedTutor()

                    else:
                        client = resources.enter_context(
                            Client(
                                vertexai=False,
                                api_key=api_key,
                                http_options=types.HttpOptions(
                                    timeout=15000,
                                    retry_options=types.HttpRetryOptions(
                                        attempts=1
                                    ),
                                ),
                            )
                        )

                        resources.push_async_callback(
                            client.aio.aclose
                        )

                        tutor = GeminiTutor(client, model)

                except (
                    OSError,
                    UnicodeError,
                    ValueError,
                    KeyError,
                    IndexError,
                    TypeError,
                ):
                    logger.error(
                        "Tutor initialization failed; check configuration and teaching files."
                    )

                    issues.append({
                        "code": "setup_error",
                        "message": (
                            "Tutor setup could not be loaded. "
                            "Check the teaching files and server configuration, "
                            "then restart."
                        ),
                    })

            application.state.tutor = tutor
            application.state.issues = issues

            yield

    application = FastAPI(
        title="Socratic Tutor API",
        version="0.1.0",
        lifespan=lifespan,
    )

    origins = os.environ.get(
        "FRONTEND_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:3000,http://127.0.0.1:3000",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=[
            origin.strip()
            for origin in origins.split(",")
            if origin.strip()
        ],
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
        expose_headers=["Retry-After"],
    )

    @application.get("/health")
    def health() -> dict[str, str]:
        return {
            "status": "ok",
            "mode": mode,
        }

    @application.get(
        "/ready",
        responses={
            503: {
                "description": "Tutor configuration needs attention."
            }
        },
    )
    def readiness(request: Request):

        ready = request.app.state.tutor is not None

        return JSONResponse(
            status_code=200 if ready else 503,
            headers={"Cache-Control": "no-store"},
            content={
                "ready": ready,
                "mode": mode,
                "issues": request.app.state.issues,
                "frontend_built": (
                    FRONTEND_DIST / "index.html"
                ).is_file(),
                "provider_access": (
                    "not_checked"
                    if mode == "live"
                    else "not_applicable"
                ),
            },
        )

    @application.post(
        "/api/chat",
        response_model=ChatResponse,
        response_model_exclude_none=True,
        responses={
            502: {
                "description": (
                    "The tutor could not reply; "
                    "inspect the error code and retry guidance."
                )
            },
            503: {
                "description": "Tutor configuration needs attention."
            },
        },
    )
    async def chat(
        request: ChatRequest,
        http_request: Request,
        tutor: Annotated[Tutor | None, Depends(get_tutor)],
    ) -> ChatResponse | JSONResponse:

        if tutor is None:

            issue = next(
                iter(http_request.app.state.issues),
                {
                    "code": "setup_error",
                    "message": "Tutor setup is unavailable.",
                },
            )

            return JSONResponse(
                status_code=503,
                content={
                    "detail": issue["message"],
                    "error": {
                        "code": issue["code"],
                        "retryable": False,
                        "retry_after_seconds": 0,
                    },
                },
            )

        try:

            history: list[TutorMessage] = [
                {
                    "role": message.role,
                    "content": message.content,
                }
                for message in request.messages
            ]

            assessment = (
                request.assessment.model_dump()
                if request.assessment
                else None
            )

            topic = request.topic

            state = (
                teaching_state(history, topic, assessment)
                if topic is not None
                else None
            )

            agent = None
            execution = None

            if request.learning_goal is not None:

                # ChatRequest validates that a learning goal
                # has a selected topic.
                assert topic is not None and state is not None

                goal_context = {
                    "learning_goal": request.learning_goal,
                    "current_concept": request.current_concept,
                    "previous_action": request.previous_action,
                }

                if request.agent_mode == "tools":

                    runner = (
                        scripted_agent
                        if tutor.decision_source == "scripted"
                        else run_agent
                    )

                    execution = await runner(
                        tutor,
                        history,
                        difficulty=request.difficulty,
                        topic=topic,
                        context=goal_context,
                        assessment=assessment,
                        practice=(
                            request.practice.model_dump()
                            if request.practice
                            else None
                        ),
                    )

                    decision = execution.decision

                else:

                    decision = await run_in_threadpool(
                        tutor.decide,
                        history,
                        difficulty=request.difficulty,
                        topic=topic,
                        assessment=assessment,
                        context=goal_context,
                    )

                reply = decision.reply

                state["stage"] = stage_for(
                    decision.action,
                    history,
                )

                if execution and execution.assessment_result:
                    state["stage"] = execution.assessment_result["stage"]
                    state["concept_id"] = execution.assessment_result["check_id"]

                agent = AgentState(
                    goal=request.learning_goal,
                    concept=decision.concept,
                    action=decision.action,
                    source=tutor.decision_source,
                )

            elif topic is not None:

                reply = await run_in_threadpool(
                    tutor.reply,
                    history,
                    difficulty=request.difficulty,
                    topic=topic,
                    teaching=state,
                    assessment=assessment,
                )

            else:

                reply = await run_in_threadpool(
                    tutor.reply,
                    history,
                    difficulty=request.difficulty,
                )

        except TutorUnavailableError as error:

            logger.warning(
                "Tutor request failed: %s",
                error.code,
            )

            return JSONResponse(
                status_code=502,
                headers=(
                    {"Retry-After": str(error.retry_after_seconds)}
                    if error.retry_after_seconds
                    else None
                ),
                content={
                    "detail": error.public_message,
                    "error": {
                        "code": error.code,
                        "retryable": error.retryable,
                        "retry_after_seconds": error.retry_after_seconds,
                    },
                },
            )

        return ChatResponse(
            reply=reply,
            teaching=(
                TeachingState.model_validate(state)
                if state
                else None
            ),
            agent=agent,
            check=(
                execution.check
                if execution
                else None
            ),
            assessment_result=(
                execution.assessment_result
                if execution
                else None
            ),
            progress_events=(
                execution.progress_events
                if execution
                else None
            ),
            run=(
                execution.run
                if execution
                else None
            ),
        )

    @application.get("/api/checks/{topic}")
    def get_checks(topic: Topic):
        return {
            "checks": public_checks(topic)
        }

    @application.post("/api/checks/answer")
    def answer_check(answer: CheckAnswer):
        return grade(
            answer.check_id,
            answer.choice_id,
        )

    # Register the frontend after the API routes so they take precedence.
    if (FRONTEND_DIST / "index.html").is_file():

        application.mount(
            "/",
            StaticFiles(
                directory=FRONTEND_DIST,
                html=True,
            ),
            name="frontend",
        )

    return application


app = create_app()
