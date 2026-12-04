import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app import create_app, get_tutor
from backend.tutor import TutorUnavailableError


DEMO = json.loads(
    (Path(__file__).resolve().parents[2] / "demo" / "range-conversation.json").read_text(
        encoding="utf-8"
    )
)


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("TUTOR_MODE", "scripted")
    with TestClient(create_app()) as test_client:
        yield test_client


def test_health(client):
    assert client.get("/health").json() == {"status": "ok", "mode": "scripted"}


def test_full_demo_conversation(client):
    history = []
    for index in range(0, len(DEMO["messages"]), 2):
        history.append(DEMO["messages"][index])
        response = client.post("/api/chat", json={"messages": history, "difficulty": "medium"})
        assert response.status_code == 200
        expected = DEMO["messages"][index + 1]
        assert response.json() == {"reply": expected["content"]}
        history.append({"role": "assistant", "content": response.json()["reply"]})


def test_incorrect_answer_gets_tracing_question(client):
    history = DEMO["messages"][:2] + [
        {"role": "user", "content": DEMO["incorrectAnswer"]["student"]}
    ]
    response = client.post("/api/chat", json={"messages": history, "difficulty": "medium"})
    assert response.status_code == 200
    assert response.json() == {"reply": DEMO["incorrectAnswer"]["exampleReply"]}


def test_correct_answer_after_misconception(client):
    history = DEMO["messages"][:2] + [
        {"role": "user", "content": DEMO["incorrectAnswer"]["student"]},
        {"role": "assistant", "content": DEMO["incorrectAnswer"]["exampleReply"]},
        DEMO["messages"][4],
    ]
    response = client.post("/api/chat", json={"messages": history, "difficulty": "medium"})
    assert response.status_code == 200
    assert response.json()["reply"] == DEMO["messages"][5]["content"]


@pytest.mark.parametrize("answer", ["6", "It includes 50", "5 is not excluded", "Please explain"])
def test_unknown_answer_is_not_marked_correct(client, answer):
    history = DEMO["messages"][:2] + [{"role": "user", "content": answer}]
    response = client.post("/api/chat", json={"messages": history})
    assert response.status_code == 200
    assert response.json()["reply"].endswith("?")
    assert "Exactly" not in response.json()["reply"]


@pytest.mark.parametrize("text", ["  I'M STUCK.  ", "I\u2019m stuck!", "I am stuck"])
def test_stuck_variants_receive_hint(client, text):
    history = DEMO["messages"][:2] + [{"role": "user", "content": text}]
    assert client.post("/api/chat", json={"messages": history}).json() == {
        "reply": DEMO["messages"][3]["content"]
    }


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"messages": []},
        {"messages": None},
        {"messages": "hello"},
        {"messages": [{"role": "system", "content": "hello"}]},
        {"messages": [{"role": "assistant", "content": "hello"}]},
        {"messages": [{"role": "user", "content": ""}]},
        {"messages": [{"role": "user", "content": " \n\t "}]},
        {"messages": [{"role": "user", "content": 12}]},
        {"messages": [{"role": "user"}]},
        {"messages": [{"content": "hello"}]},
        {"messages": [{"role": "user", "content": "hello", "unexpected": True}]},
        {"messages": [{"role": "user", "content": "hello"}], "unexpected": True},
        {"messages": [DEMO["messages"][0], DEMO["messages"][0]]},
        {"messages": DEMO["messages"][:2]},
    ],
)
def test_invalid_request_returns_422(client, payload):
    assert client.post("/api/chat", json=payload).status_code == 422


def test_malformed_json_returns_422(client):
    response = client.post(
        "/api/chat", content="{broken", headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 422


def test_retry_and_new_chat_have_no_server_side_history(client):
    payload = {"messages": DEMO["messages"][:3]}
    first = client.post("/api/chat", json=payload)
    retry = client.post("/api/chat", json=payload)
    assert first.json() == retry.json() == {"reply": DEMO["messages"][3]["content"]}
    fresh = client.post("/api/chat", json={"messages": DEMO["messages"][:1]})
    assert fresh.json() == {"reply": DEMO["messages"][1]["content"]}


def test_tutor_failure_returns_502_and_retry_recovers(client):
    class FailingTutor:
        def reply(self, messages, *, difficulty="easy"):
            raise TutorUnavailableError("private provider diagnostics")

    client.app.dependency_overrides[get_tutor] = lambda: FailingTutor()
    payload = {"messages": DEMO["messages"][:1]}
    try:
        response = client.post("/api/chat", json=payload)
        assert response.status_code == 502
        assert response.json()["detail"] == "Tutor unavailable. Please retry."
        assert response.json()["error"]["retryable"] is True
        assert "private" not in response.text
    finally:
        client.app.dependency_overrides.clear()
    assert client.post("/api/chat", json=payload).status_code == 200


@pytest.mark.parametrize("origin", ["http://localhost:5173", "http://127.0.0.1:3000"])
def test_local_frontend_can_post(client, origin):
    response = client.options(
        "/api/chat",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin


def test_origins_can_be_configured(monkeypatch):
    monkeypatch.setenv("FRONTEND_ORIGINS", " http://localhost:4000, ")
    with TestClient(create_app()) as configured:
        allowed = configured.get("/health", headers={"Origin": "http://localhost:4000"})
        denied = configured.get("/health", headers={"Origin": "http://localhost:5173"})
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:4000"
    assert "access-control-allow-origin" not in denied.headers


def test_openapi_documents_contract(client):
    schema = client.get("/openapi.json").json()
    operation = schema["paths"]["/api/chat"]["post"]
    assert "200" in operation["responses"]
    assert "422" in operation["responses"]
    assert "502" in operation["responses"]
    assert "requestBody" in operation
