from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from google.genai import types

from backend.app import create_app
from backend.tutor import GeminiTutor, ScriptedTutor


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("TUTOR_MODE", "scripted")
    with TestClient(create_app()) as client:
        yield client


EXERCISES = ScriptedTutor().exercises


def ask(client, history, text):
    candidate = [*history, {"role": "user", "content": text}]
    response = client.post("/api/chat", json={"messages": candidate, "difficulty": "medium"})
    assert response.status_code == 200
    reply = response.json()["reply"]
    return [*candidate, {"role": "assistant", "content": reply}], reply


@pytest.mark.parametrize("exercise", EXERCISES, ids=lambda exercise: exercise["id"])
def test_exercise_and_progressive_hints(client, exercise):
    history, reply = ask(client, [], exercise["starter"])
    assert reply == exercise["question"]
    for expected in exercise["hints"]:
        history, reply = ask(client, history, "I'm stuck.")
        assert reply == expected
        assert reply != exercise["solution"]
    history, reply = ask(client, history, "I'm stuck.")
    assert reply == exercise["hints"][-1]
    fresh, reply = ask(client, [], exercise["starter"])
    _, reply = ask(client, fresh, "I'm stuck.")
    assert reply == exercise["hints"][0]


@pytest.mark.parametrize("exercise", EXERCISES[1:], ids=lambda exercise: exercise["id"])
def test_misconception_and_correct_conclusion(client, exercise):
    history, _ = ask(client, [], exercise["starter"])
    history, reply = ask(client, history, exercise["incorrect"][0])
    assert reply == exercise["misconception"]
    history, reply = ask(client, history, "not " + exercise["correct"][0])
    assert reply == exercise["trace"]
    _, reply = ask(client, history, exercise["correct"][0])
    assert reply == exercise["solution"]


def test_hints_are_isolated_between_exercises_and_retries(client):
    lists, strings = EXERCISES[1:3]
    history, _ = ask(client, [], lists["starter"])
    history, _ = ask(client, history, "I'm stuck.")
    _, first = ask(client, history, "I'm stuck.")
    _, retry = ask(client, history, "I'm stuck.")
    assert first == retry == lists["hints"][1]
    other, _ = ask(client, [], strings["starter"])
    _, reply = ask(client, other, "I'm stuck.")
    assert reply == strings["hints"][0]


def test_live_provider_uses_separate_teaching_policy():
    calls = []

    def generate_content(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(
            candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
            text="Which value does the function return?",
        )

    tutor = GeminiTutor(SimpleNamespace(models=SimpleNamespace(generate_content=generate_content)))
    tutor.reply([{"role": "user", "content": EXERCISES[3]["starter"]}])
    policy = calls[0]["config"].system_instruction
    assert "list indexing" in policy
    assert "function return values" in policy
    assert "make each" in policy and "more specific" in policy
    assert "one guiding question" in policy
