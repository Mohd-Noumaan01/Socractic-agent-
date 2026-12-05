import json

import httpx
import pytest
from fastapi.testclient import TestClient
from google.genai import Client

import backend.app as backend_app


MESSAGES = [
    {"role": "user", "content": "Why does the loop stop before five?"},
    {"role": "assistant", "content": "Can you list what range(1, 5) produces?"},
    {"role": "user", "content": "I'm unsure whether the last number counts."},
]


@pytest.fixture
def live_app(monkeypatch):
    monkeypatch.delenv("TUTOR_MODE", raising=False)
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("GEMINI_MODEL", "test-model")

    def create(handler):
        def sdk(**options):
            options["http_options"].httpx_client = httpx.Client(
                transport=httpx.MockTransport(handler)
            )
            return Client(**options)

        monkeypatch.setattr(backend_app, "Client", sdk)
        return backend_app.create_app()

    return create


def provider_response(text, *, finish_reason="STOP"):
    return httpx.Response(
        200,
        json={
            "candidates": [
                {
                    "content": {"role": "model", "parts": [{"text": text}]},
                    "finishReason": finish_reason,
                }
            ],
        },
    )


def test_live_chat_passes_history_and_teaching_instructions(live_app):
    def respond(request):
        assert request.method == "POST"
        assert request.url.path.endswith("/models/test-model:generateContent")
        assert request.headers["x-goog-api-key"] == "test-key"
        payload = json.loads(request.content)
        assert payload["contents"] == [
            {"role": "user", "parts": [{"text": MESSAGES[0]["content"]}]},
            {"role": "model", "parts": [{"text": MESSAGES[1]["content"]}]},
            {"role": "user", "parts": [{"text": MESSAGES[2]["content"]}]},
        ]
        assert "one guiding question" in payload["systemInstruction"]["parts"][0]["text"]
        return provider_response("  Write out the values from 1 up to the stop value.  ")

    with TestClient(live_app(respond)) as client:
        assert client.get("/health").json() == {"status": "ok", "mode": "live"}
        response = client.post("/api/chat", json={"messages": MESSAGES})
    assert response.status_code == 200
    assert response.json() == {"reply": "Write out the values from 1 up to the stop value."}


def test_live_open_chat_passes_a_question_outside_the_builtin_topics(live_app):
    question = "How do Python decorators work?"

    def respond(request):
        payload = json.loads(request.content)
        assert payload["contents"] == [{"role": "user", "parts": [{"text": question}]}]
        instruction = payload["systemInstruction"]["parts"][0]["text"]
        assert "any Python topic" in instruction
        assert "## Selected topic" not in instruction
        return provider_response("A decorator wraps a function to change or extend its behavior.")

    with TestClient(live_app(respond)) as client:
        response = client.post("/api/chat", json={"messages": [{"role": "user", "content": question}]})
    assert response.status_code == 200
    assert response.json() == {"reply": "A decorator wraps a function to change or extend its behavior."}


@pytest.mark.parametrize("failure", ["rate_limit", "timeout", "empty", "incomplete"])
def test_live_chat_reports_provider_failures(live_app, failure):
    def respond(request):
        if failure == "rate_limit":
            return httpx.Response(429, json={"error": {"message": "private provider details"}})
        if failure == "timeout":
            raise httpx.ReadTimeout("private timeout details", request=request)
        if failure == "incomplete":
            return provider_response("partial text", finish_reason="MAX_TOKENS")
        return provider_response("  ")

    with TestClient(live_app(respond)) as client:
        response = client.post("/api/chat", json={"messages": MESSAGES})
    assert response.status_code == 502
    expected = {"rate_limit": "rate_limited", "timeout": "provider_timeout", "empty": "empty_response", "incomplete": "incomplete_response"}
    assert response.json()["error"]["code"] == expected[failure]
    assert "private" not in response.text


def test_missing_live_credentials_are_reported_without_using_scripted_replies(monkeypatch):
    monkeypatch.delenv("TUTOR_MODE", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    with TestClient(backend_app.create_app()) as client:
        assert client.get("/health").json() == {"status": "ok", "mode": "live"}
        assert client.post("/api/chat", json={"messages": []}).status_code == 422
        response = client.post("/api/chat", json={"messages": MESSAGES})
    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]
