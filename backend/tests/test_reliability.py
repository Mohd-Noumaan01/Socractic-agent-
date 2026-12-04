import httpx
import pytest
from fastapi.testclient import TestClient
from google.genai import Client

import backend.app as app_module
import backend.tutor as tutor_module


PAYLOAD = {"messages": [{"role": "user", "content": "How does a Python list work?"}]}


@pytest.mark.parametrize("status,expected_code,retryable", [
    (400, "provider_request_rejected", False), (401, "provider_auth", False),
    (403, "provider_auth", False), (404, "model_unavailable", False),
    (429, "rate_limited", True), (500, "provider_unavailable", True),
    (503, "provider_unavailable", True),
    (408, "provider_timeout", True), (504, "provider_timeout", True),
])
def test_provider_failure_codes_and_single_attempt(monkeypatch, status, expected_code, retryable, caplog):
    monkeypatch.setenv("TUTOR_MODE", "live")
    monkeypatch.setenv("GEMINI_API_KEY", "private-test-key")
    seen = []

    def respond(request):
        seen.append(request)
        return httpx.Response(status, json={"error": {"message": "private diagnostic content", "code": status}})

    def sdk(**options):
        assert options["http_options"].retry_options.attempts == 1
        assert options["http_options"].timeout == 15000
        options["http_options"].httpx_client = httpx.Client(transport=httpx.MockTransport(respond))
        return Client(**options)

    monkeypatch.setattr(app_module, "Client", sdk)
    with TestClient(app_module.create_app()) as client:
        ready = client.get("/ready")
        assert ready.status_code == 200
        assert ready.json()["provider_access"] == "not_checked"
        assert not seen, 'Readiness must not call Gemini'
        response = client.post("/api/chat", json=PAYLOAD)
    assert response.status_code == 502
    assert response.json()["error"]["code"] == expected_code
    assert response.json()["error"]["retryable"] is retryable
    assert len(seen) == 1
    if status == 429:
        assert response.headers["retry-after"] == "30"
        assert response.json()["error"]["retry_after_seconds"] == 30
    assert "private" not in response.text
    assert "private" not in caplog.text


def test_invalid_api_key_reason_is_not_treated_as_a_retryable_request(monkeypatch):
    monkeypatch.setenv("TUTOR_MODE", "live")
    monkeypatch.setenv("GEMINI_API_KEY", "private-test-key")

    def sdk(**options):
        options["http_options"].httpx_client = httpx.Client(transport=httpx.MockTransport(
            lambda request: httpx.Response(400, json={"error": {"details": [{"reason": "API_KEY_INVALID"}]}})
        ))
        return Client(**options)

    monkeypatch.setattr(app_module, "Client", sdk)
    with TestClient(app_module.create_app()) as client:
        response = client.post("/api/chat", json=PAYLOAD)
    assert response.json()["error"]["code"] == "provider_auth"
    assert response.json()["error"]["retryable"] is False


@pytest.mark.parametrize("mode,key,code", [
    ("invalid-mode", "", "invalid_mode"), ("live", "", "missing_api_key"),
])
def test_readiness_reports_configuration_problems_without_crashing(monkeypatch, mode, key, code):
    monkeypatch.setenv("TUTOR_MODE", mode)
    monkeypatch.setenv("GEMINI_API_KEY", key)
    with TestClient(app_module.create_app()) as client:
        assert client.get("/health").status_code == 200
        ready = client.get("/ready")
        assert ready.status_code == 503
        assert ready.json()["ready"] is False
        assert ready.json()["issues"][0]["code"] == code
        assert ready.headers["cache-control"] == "no-store"
        response = client.post("/api/chat", json=PAYLOAD)
        assert response.status_code == 503
        assert response.json()["error"]["code"] == code
        assert response.json()["error"]["retryable"] is False


def test_missing_teaching_policy_leaves_diagnostics_available(monkeypatch, tmp_path, caplog):
    monkeypatch.setenv("TUTOR_MODE", "live")
    monkeypatch.setenv("GEMINI_API_KEY", "private-test-key")
    monkeypatch.setattr(tutor_module, "INSTRUCTIONS_PATH", tmp_path / "missing.md")
    with TestClient(app_module.create_app()) as client:
        response = client.get("/ready")
        assert response.status_code == 503
        assert response.json()["issues"][0]["code"] == "setup_error"
    assert "private-test-key" not in response.text + caplog.text
    assert str(tmp_path) not in response.text


def test_scripted_readiness_is_independent_of_keys_and_reports_missing_build(monkeypatch, tmp_path):
    monkeypatch.setenv("TUTOR_MODE", "scripted")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setattr(app_module, "FRONTEND_DIST", tmp_path)
    monkeypatch.setattr(app_module, "Client", lambda **kwargs: pytest.fail('Scripted mode must not create a model client'))
    with TestClient(app_module.create_app()) as client:
        ready = client.get("/ready")
    assert ready.status_code == 200
    assert ready.json() == {"ready": True, "mode": "scripted", "issues": [],
                            "frontend_built": False, "provider_access": "not_applicable"}


@pytest.mark.parametrize("kind", ["blocked", "incomplete", "empty", "bad_json", "connection"])
def test_invalid_model_responses_have_safe_codes(monkeypatch, kind):
    monkeypatch.setenv("TUTOR_MODE", "live")
    monkeypatch.setenv("GEMINI_API_KEY", "private-test-key")

    def respond(request):
        if kind == "connection":
            raise httpx.ConnectError('private diagnostics', request=request)
        if kind == "bad_json":
            return httpx.Response(200, text='not-json')
        if kind == "blocked":
            return httpx.Response(200, json={"promptFeedback": {"blockReason": "SAFETY"}})
        return httpx.Response(200, json={"candidates": [{
            "content": {"role": "model", "parts": [{"text": "" if kind == 'empty' else 'partial'}]},
            "finishReason": "STOP" if kind == 'empty' else "MAX_TOKENS",
        }]})

    def sdk(**options):
        options["http_options"].httpx_client = httpx.Client(transport=httpx.MockTransport(respond))
        return Client(**options)

    monkeypatch.setattr(app_module, "Client", sdk)
    with TestClient(app_module.create_app()) as client:
        response = client.post('/api/chat', json=PAYLOAD)
    expected = {"blocked": "response_blocked", "incomplete": "incomplete_response", "empty": "empty_response",
                "bad_json": "invalid_response", "connection": "provider_connection"}
    assert response.status_code == 502
    assert response.json()["error"]["code"] == expected[kind]
    assert response.json()["error"]["retryable"] is (kind != 'blocked')
    assert 'private' not in response.text
