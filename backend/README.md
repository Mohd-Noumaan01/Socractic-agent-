# Python tutor backend

Live tutoring uses the Gemini API and the shared [teaching instructions](../tutor/tutor-instructions.md).
Copy the root `.env.example` to `.env` and put your [Gemini API key](https://aistudio.google.com/apikey) in `GEMINI_API_KEY`. Keep the key in the server environment. The default model is `gemini-3.5-flash-lite`. Set `GEMINI_MODEL` to select another Gemini text model.

From the repository root, using Python 3.12 and uv:

```powershell
uv sync --locked
uv run --env-file .env fastapi dev backend/app.py
```

The API is at `http://127.0.0.1:8000`, interactive docs at `/docs`, and health
at `/health`. Health reports the selected mode. A successful chat reply confirms provider access.

To rehearse without credentials, set `TUTOR_MODE=scripted` in `.env` and restart. The scripted mode uses the shared demo fixture and makes no model requests.

Run the checks in another terminal:

```powershell
uv run python -m pytest backend/tests
```

## Chat API

`POST /api/chat` accepts `{"messages": [{"role": "user", "content": "..."}]}`
and returns HTTP 200 with `{"reply": "..."}`. Send the full transcript in order,
alternating user and assistant messages, starting and ending with user. Content
must be a nonempty string; unsupported roles, blank content, malformed JSON,
and invalid transcripts return HTTP 422. Extra request fields are rejected.

In live mode, the server sends the full transcript and teaching instructions to Gemini. The tutor can guide students through their own Python questions and attempts.
Provider errors return HTTP 502 with an error safe to show to students. Live mode without an API key returns HTTP 503.

In scripted mode, `demo/range-conversation.json` provides the opening question, hint, conclusion, and tracing question for the `range(1, 5)` exercise.

## Frontend handoff (Sayeeda)

Use `http://127.0.0.1:8000/api/chat` as the development endpoint. Browser origins
`http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:3000`, and
`http://127.0.0.1:3000` are allowed by default. For a different port, set the
comma-separated environment variable before starting the backend:

```powershell
$env:FRONTEND_ORIGINS = "http://localhost:4000"
uv run --env-file .env fastapi dev backend/app.py
```

Keep the transcript in React. On Send, create a candidate transcript containing
the new student message and post it. Commit that candidate plus the returned
assistant reply only after a successful response. On failure, preserve the draft
and existing transcript so Retry does not duplicate a turn. Disable concurrent
sends while waiting. New Chat clears the transcript and draft; discard responses
from requests belonging to an earlier chat. No backend reset endpoint is needed.

## Demo review (Zakki)

Use the JSON fixture to review the three-turn conversation and its incorrect
answer branch. In live mode, try answering in your own words. Check that the tutor asks first, gives a hint when stuck, confirms the excluded stop value after the student's conclusion, and asks a tracing question when the student incorrectly includes 5.

## Team workflow

Backend work is on `feature/chat-backend`. Frontend and tutor instructions can
remain on separate branches. Keep the root README's API contract and shared demo
fixture stable until teammates agree on a change. Commit `pyproject.toml` and
`uv.lock` with the backend so teammates can reproduce dependencies with `uv sync`.


## Beginner practice

The interface offers loops, lists, strings, and functions, with one starter
exercise per topic. Exercise content lives in `demo/exercises.json`; the original
range conversation remains in `demo/range-conversation.json`.

Choose a topic and start its exercise. The full opening question identifies the
exercise, so the existing messages-only chat API is unchanged. In scripted mode,
repeated stuck messages reveal up to three increasingly specific hints; unknown
answers receive a tracing question rather than being marked correct. Retrying
the same transcript returns the same hint. Live mode uses the teaching policy in
`tutor/tutor-instructions.md` to guide Gemini; exact wording varies.


## Reliability and readiness

`GET /health` is a lightweight process check. `GET /ready` checks whether the
selected tutor can be initialized, reports its mode and setup issues, and reports
whether a built frontend is present. Ready returns HTTP 200; missing server
configuration or teaching files returns HTTP 503. It never sends a model request
and cannot verify the key's permissions, model availability, quota, or current
provider access. The first successful chat reply verifies a real model request.
Responses include `provider_access: not_checked` for live mode. Readiness is not
cached and never returns credential values.

In PowerShell, inspect setup without a paid model call:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/ready
```

`POST /api/chat` still returns `{ "reply": "..." }` on success. Provider failures
retain HTTP 502 and a safe string `detail`, with additive metadata:

```json
{
  "detail": "The tutor has reached its request limit. Wait before trying again.",
  "error": { "code": "rate_limited", "retryable": true, "retry_after_seconds": 30 }
}
```

Error codes distinguish timeouts, connection failures, request limits, rejected
credentials, unavailable models, blocked responses, empty/incomplete replies,
and unreadable responses. Setup failures use HTTP 503 with the same metadata
shape; invalid input still uses HTTP 422. Raw provider messages are not returned
or logged by application error handling. A 429 from Gemini becomes a 502 with
`rate_limited` and `Retry-After: 30`; this is guidance, not a guarantee that a
provider quota resets in 30 seconds. Persistent limits need maintainer attention.

Each Send makes at most one model attempt: SDK retries remain disabled, the
provider timeout is 15 seconds, and the browser timeout is 20 seconds. A user may
explicitly retry transient failures. Cancelling a browser request discards its
reply but cannot guarantee that already-started model work or usage is cancelled.
Live mode never silently falls back to scripted replies.


## Response difficulty

`POST /api/chat` accepts an optional `difficulty`: `easy`, `medium`, or `difficult`.
Omitting it defaults to `easy`; other values return HTTP 422 before a provider
request. The success and error response formats are unchanged.

```json
{
  "messages": [{"role": "user", "content": "What is a Python list?"}],
  "difficulty": "easy"
}
```

The current level is supplied as a trusted system instruction for each Gemini
request, separately from student messages. Easy asks for everyday words and tiny
steps, defining any necessary Python term immediately. Medium uses standard
terms with explanations. Difficult encourages precise terminology, deeper
reasoning, and relevant edge cases while remaining supportive and Socratic.
This controls teaching style rather than changing correct Python behavior.
It applies to the next reply without rewriting earlier messages or discarding
the conversation. No difficulty state is shared between chats on the server.

`demo/difficulty.json` supplies the teaching policies and deterministic wording
variants used by mock and scripted modes. The original demo wording remains
available at Medium. Hints retain their progression when a level changes.
Tests verify level propagation using simulated Gemini responses; model adherence
and natural-language quality still need review with the configured live model.


## Topic context and teaching stages

`POST /api/chat` now accepts optional `topic` (`loops`, `lists`, `strings`, or
`functions`) and `assessment` fields alongside `messages` and `difficulty`:

```json
{
  "messages": [{"role": "user", "content": "Explain this more."}],
  "difficulty": "easy",
  "topic": "lists"
}
```

With a selected topic, successful responses contain `reply` and `teaching`:

```json
{
  "reply": "Which part of a list would you like to explore?",
  "teaching": {"topic": "lists", "stage": "introduction", "hint_count": 0}
}
```

The optional `concept_id` is included when a known concept is recognised in the
student's text or recent practice check. Topic context, level, stage goal, and
validated recent check feedback are supplied separately from student text in
Gemini's system instruction. The selected topic is a context for ambiguous
questions, not a restriction on other Python questions. Scripted and mock replies
also use the explicit topic instead of silently defaulting to the range lesson.

For legacy requests without a learning goal, stages are rule-based guidance for the next response: first turn introduces;
explicit stuck messages request a hint; follow-up questions clarify; an
acknowledgement after a correct optional check confirms. Hint counts are derived
from submitted history, so retries do not advance them. The check UI additionally
shows an understanding_check stage while the student elects to practise. These
labels are not an independent model-based assessment of arbitrary student prose.

Legacy requests omitting topic continue returning the original reply-only shape.
Unknown topics and invalid evidence return HTTP 422. The server keeps no shared
mutable lesson or difficulty state between students.

## Optional understanding checks

- `GET /api/checks/{topic}` returns curated question IDs, concepts, prompts, and
  choices for that topic. It does not return answer keys or grading feedback.
- `POST /api/checks/answer` accepts `{"check_id":"lists-index","choice_id":"c"}`
  and returns the check ID, topic, concept, selected choice, correctness, feedback,
  and clarification/confirmation stage. Unknown IDs and choices return HTTP 422.
- A subsequent chat may include `assessment` with the same check_id/choice_id.
  The server recomputes the result and verifies that it belongs to the selected
  topic; client-supplied correctness or grades are not accepted.

Checks are defined in `demo/checks.json` and use deterministic grading. No model
call is made by these direct endpoints. The browser's tool-assisted flow below
does use model calls in live mode. Checks are optional practice,
not an authenticated examination system. Mock mode bundles its own copy of the
practice data, so its answers are not protected examination material.

## Goal-aware agent requests

The browser sends `learning_goal`, topic, difficulty, history, and `agent_mode:
"tools"` to `POST /api/chat`. Optional prior context uses `current_concept` and
`previous_action`. Goal-aware requests without tools mode retain the Phase 1
single-response behavior; requests without a goal retain legacy behavior.

`backend/agent.py` owns the asynchronous Gemini function-call loop, with SDK
auto-execution disabled. Each turn has at most four model calls, six function
calls (including finish_teaching), and a 25-second deadline. Each provider call
has an 8-second timeout and no retries. Unknown operations, invalid arguments,
repetition and a premature finish fail safely. Original function call IDs and
model content, including thought signatures, are preserved in the round trip.

`backend/agent_tools.py` validates the allowlisted concept lookup, optional check
selection, exact-choice grading, staged evidence and final teaching decision.
Normal chat can only retrieve concept notes and finish. `practice` discriminates
explicit student operations: `{"intent":"select","avoid_ids":[]}` or
`{"intent":"submit","check_id":"lists-index","choice_id":"c"}`. IDs must
belong to the selected topic. The model cannot choose a different submitted answer
or supply its own score. Selection returns a public curated check; submission
must grade and stage the current attempt before finishing. Concept notes live in
`demo/concepts.json` and share identifiers with the check catalog.

Completed tool requests add `run`, `progress_events`, and optional `check` or
`assessment_result` fields to the response. All progress remains request-local
until a valid finish; a failed run returns no progress updates. The client verifies
and persists evidence to the existing browser notebook. No server-side student
database or authenticated grades are introduced. Scripted mode uses the same
executor deterministically and reports zero model calls. See the repository
README for examples and [agent evaluation](../tutor/agent-evaluation.md) for checks.
