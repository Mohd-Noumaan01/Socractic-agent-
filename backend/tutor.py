"""Deterministic demo replies; this module makes no model or network calls."""

import json
from collections.abc import Mapping, Sequence
from pathlib import Path


DEMO_PATH = Path(__file__).resolve().parents[1] / "demo" / "range-conversation.json"


class TutorUnavailableError(Exception):
    """A tutor provider cannot produce a reply (reserved for live mode)."""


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

    def reply(self, messages: Sequence[Mapping[str, str]]) -> str:
        text = normalize(messages[-1]["content"])
        if text in self.replies:
            return self.replies[text]
        if len(messages) == 1:
            return self.first_question
        return (
            "Let's trace range(1, 5) one value at a time. "
            "Which values do you see when you run list(range(1, 5))?"
        )
