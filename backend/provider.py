"""Shared safe Gemini errors and completion validation."""

import httpx
from google.genai import errors, types


class TutorUnavailableError(Exception):
    """A tutor provider cannot produce a complete reply."""

    def __init__(self, message: str, *, code: str = "provider_unavailable",
                 public_message: str = "Tutor unavailable. Please retry.",
                 retryable: bool = True, retry_after_seconds: int = 0) -> None:
        super().__init__(message)
        self.code = code
        self.public_message = public_message
        self.retryable = retryable
        self.retry_after_seconds = retry_after_seconds


def provider_failure(error):
    try:
        raise error
    except httpx.TimeoutException as error:
        return TutorUnavailableError(
            "Provider timeout", code="provider_timeout",
            public_message="The tutor took too long to respond. Please retry.",
        )
    except errors.APIError as error:
        details = error.details if isinstance(error.details, dict) else {}
        provider_error = details.get("error", details)
        reasons = provider_error.get("details", []) if isinstance(provider_error, dict) else []
        reasons = reasons if isinstance(reasons, list) else []
        invalid_key = any(isinstance(item, dict) and item.get("reason") in {
            "API_KEY_INVALID", "API_KEY_EXPIRED", "API_KEY_SERVICE_BLOCKED",
        } for item in reasons)
        if error.code in {408, 504}:
            return TutorUnavailableError(
                "Provider timeout", code="provider_timeout",
                public_message="The tutor took too long to respond. Please retry.",
            )
        if error.code == 429:
            return TutorUnavailableError(
                "Provider request limit", code="rate_limited",
                public_message="The tutor has reached its request limit. Wait before trying again.",
                retry_after_seconds=30,
            )
        if error.code in {401, 403} or invalid_key:
            return TutorUnavailableError(
                "Provider access rejected", code="provider_auth",
                public_message="The tutor service could not authorize access. Ask the maintainer to check its credentials and permissions.",
                retryable=False,
            )
        if error.code == 404:
            return TutorUnavailableError(
                "Provider model unavailable", code="model_unavailable",
                public_message="The configured tutor model is unavailable. Ask the maintainer to check its model setting.",
                retryable=False,
            )
        if error.code == 400:
            return TutorUnavailableError(
                "Provider rejected request", code="provider_request_rejected",
                public_message="The tutor service rejected this request. Ask the maintainer to check its configuration, or shorten the conversation.",
                retryable=False,
            )
        return TutorUnavailableError("Provider request failed")
    except httpx.TransportError as error:
        return TutorUnavailableError(
            "Provider connection failure", code="provider_connection",
            public_message="The server could not reach the tutor service. Please retry.",
        )
    except ValueError as error:
        return TutorUnavailableError(
            "Invalid provider response", code="invalid_response",
            public_message="The tutor returned an unreadable response. Please retry.",
        )


def validate_completion(response):
    blocked = {types.FinishReason.SAFETY, types.FinishReason.RECITATION}
    prompt_block = getattr(getattr(response, "prompt_feedback", None), "block_reason", None)
    if (prompt_block and getattr(prompt_block, "value", prompt_block) != "BLOCKED_REASON_UNSPECIFIED") or (
        response.candidates and response.candidates[0].finish_reason in blocked
    ):
        raise TutorUnavailableError(
            "Provider blocked response", code="response_blocked",
            public_message="The tutor could not respond to this question. Try rephrasing your Python question.",
            retryable=False,
        )
    if not response.candidates or response.candidates[0].finish_reason != types.FinishReason.STOP:
        raise TutorUnavailableError(
            "Incomplete provider response", code="incomplete_response",
            public_message="The tutor could not finish its reply. Please retry or ask a shorter question.",
        )
