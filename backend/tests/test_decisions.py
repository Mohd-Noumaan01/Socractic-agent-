import json

import pytest
from fastapi.testclient import TestClient

from backend.tests.test_live_tutor import live_app, provider_response
from backend.decisions import stage_for
import backend.app as app_module


def payload(**extra):
    return {"messages": [{"role": "user", "content": "Explain this more"}],
            "topic": "lists", "difficulty": "easy", "learning_goal": "Understand list indexing", **extra}


@pytest.mark.parametrize("difficulty", ["easy", "medium", "difficult"])
@pytest.mark.parametrize("action", ["clarify_goal", "explain", "ask_question", "give_hint", "offer_check"])
def test_one_structured_model_decision_controls_stage_and_retains_goal(live_app, difficulty, action):
    calls = []
    def respond(request):
        data = json.loads(request.content)
        calls.append(data)
        instruction = data["systemInstruction"]["parts"][0]["text"]
        assert "Understand list indexing" in instruction
        assert '"selected_topic": "lists"' in instruction
        assert f"Current response level: {difficulty.title()}" in instruction
        assert "prior/requested hints" not in instruction.lower()
        assert "tools" not in data
        config = data["generationConfig"]
        assert config["responseMimeType"] == "application/json"
        assert "responseSchema" in config or "responseJsonSchema" in config
        return provider_response(json.dumps({"reply": "A clear teaching reply.", "action": action, "concept": "List indexes"}))

    with TestClient(live_app(respond)) as client:
        response = client.post("/api/chat", json=payload(difficulty=difficulty))
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["agent"] == {"goal": "Understand list indexing", "concept": "List indexes", "action": action, "source": "model"}
    assert data["teaching"]["stage"] == stage_for(action, payload()["messages"])
    assert len(calls) == 1
    assert "progress" not in data


@pytest.mark.parametrize("decision", [
    "not JSON", "[]", '{"reply":"secret malformed text"}',
    json.dumps({"reply": "Hello", "action": "run_python", "concept": "Lists"}),
    json.dumps({"reply": "Hello", "action": "explain", "concept": "Lists", "progress": "mastered"}),
    json.dumps({"reply": "Hello", "action": "explain", "concept": "x" * 121}),
    json.dumps({"reply": " ", "action": "explain", "concept": "Lists"}),
])
def test_invalid_model_decisions_fail_safely_without_retries(live_app, decision):
    calls = []
    def respond(request):
        calls.append(request)
        return provider_response(decision)
    with TestClient(live_app(respond)) as client:
        response = client.post("/api/chat", json=payload())
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "invalid_decision"
    assert "secret" not in response.text
    assert len(calls) == 1


def test_prior_concept_and_action_are_context_not_a_fixed_next_action(live_app):
    def respond(request):
        instruction = json.loads(request.content)["systemInstruction"]["parts"][0]["text"]
        context = json.loads(instruction.split("Learning context (JSON): ")[1])
        assert context["current_concept"] == "List indexing"
        assert context["previous_action"] == "ask_question"
        assert context["recent_check"]["correct"] is False
        assert "untrusted student data" in instruction
        return provider_response('{"reply":"Try counting from zero.","action":"give_hint","concept":"Zero-based indexing"}')
    with TestClient(live_app(respond)) as client:
        response = client.post("/api/chat", json=payload(current_concept="List indexing", previous_action="ask_question",
            assessment={"check_id": "lists-index", "choice_id": "a"}))
    assert response.status_code == 200
    assert response.json()["agent"]["action"] == "give_hint"


@pytest.mark.parametrize("extra", [
    {"learning_goal": " "}, {"learning_goal": "x" * 501}, {"learning_goal": 42},
    {"topic": None}, {"previous_action": "execute_tool"}, {"current_concept": "x" * 121},
    {"learning_goal": None, "previous_action": "explain"}, {"tools": ["run_python"]},
])
def test_invalid_goal_context_is_rejected_before_provider_call(monkeypatch, extra):
    monkeypatch.setenv("TUTOR_MODE", "scripted")
    with TestClient(app_module.create_app()) as client:
        assert client.post("/api/chat", json=payload(**extra)).status_code == 422


def test_scripted_decisions_are_explicitly_labeled_and_follow_difficulty(monkeypatch):
    monkeypatch.setenv("TUTOR_MODE", "scripted")
    with TestClient(app_module.create_app()) as client:
        response = client.post("/api/chat", json=payload(messages=[{"role": "user", "content": "I'm stuck."}])).json()
    assert response["agent"]["source"] == "scripted"
    assert response["agent"]["goal"] == "Understand list indexing"
    assert response["agent"]["action"] == "give_hint"
    assert response["teaching"]["stage"] == "hint"
