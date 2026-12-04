"""Model-backed and scripted implementations of the Python tutor."""

import json
from collections.abc import Sequence
from pathlib import Path
from typing import Literal, Protocol, TypedDict

import httpx
from google.genai import Client, errors, types


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEMO_PATH = PROJECT_ROOT / "demo" / "range-conversation.json"
INSTRUCTIONS_PATH = PROJECT_ROOT / "docs" / "tutor-instructions.md"
DEFAULT_MODEL = "gemini-3.5-flash-lite"


class TutorMessage(TypedDict):
    role: Literal["user", "assistant"]
    content: str


class Tutor(Protocol):
    def reply(self, messages: Sequence[TutorMessage]) -> str: ...


class TutorUnavailableError(Exception):
    """A tutor provider cannot produce a complete reply."""


class GeminiTutor:
    def __init__(self, client: Client, model: str = DEFAULT_MODEL) -> None:
        self.client = client
        self.model = model
        self.instructions = INSTRUCTIONS_PATH.read_text(encoding="utf-8")

    def reply(self, messages: Sequence[TutorMessage]) -> str:
        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=[
                    types.Content(
                        role="model" if message["role"] == "assistant" else "user",
                        parts=[types.Part.from_text(text=message["content"])],
                    )
                    for message in messages
                ],
                config=types.GenerateContentConfig(
                    system_instruction=self.instructions,
                    max_output_tokens=1024,
                ),
            )
        except (errors.APIError, httpx.TransportError) as error:
            raise TutorUnavailableError("The model request failed.") from error

        if not response.candidates or response.candidates[0].finish_reason != types.FinishReason.STOP:
            raise TutorUnavailableError("The model returned no complete reply.")
        reply = (response.text or "").strip()
        if not reply:
            raise TutorUnavailableError("The model returned an empty text reply.")
        return reply


def normalize(text: str) -> str:
    return " ".join(text.casefold().replace("\u2019", "'").split()).rstrip(".!?")


class ScriptedTutor:
    def __init__(self, demo_path: Path = DEMO_PATH) -> None:
        fixture = json.loads(demo_path.read_text(encoding="utf-8"))
        turns = fixture["messages"]
        self.first_question = turns[1]["content"]
        self.hint = turns[3]["content"]
        self.confirmation = turns[5]["content"]
        self.tracing_question = fixture["incorrectAnswer"]["exampleReply"]
        self.replies = {
            normalize(turns[index]["content"]): turns[index + 1]["content"]
            for index in range(0, len(turns), 2)
        }
        self.replies[normalize(fixture["incorrectAnswer"]["student"])] = self.tracing_question
        # Deliberately bounded aliases, not a general answer grader. Unknown
        # answers receive a question instead of being marked correct.
        for text in ("I'm stuck", "I am stuck", "I don't know"):
            self.replies[normalize(text)] = self.hint
        for text in ("5 is excluded", "So 5 is excluded", "The stop value is excluded"):
            self.replies[normalize(text)] = self.confirmation
        for text in ("5 is included", "It includes 5", "1, 2, 3, 4, 5"):
            self.replies[normalize(text)] = self.tracing_question

    def reply(self, messages: Sequence[TutorMessage]) -> str:
        text = normalize(messages[-1]["content"])
        if text in self.replies:
            return self.replies[text]
        if len(messages) == 1:
            return self.first_question
        return (
            "Let's trace range(1, 5) one value at a time. "
            "Which values do you see when you run list(range(1, 5))?"
        )
