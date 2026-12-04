# Scripted chat backend

Run commands from the repository root, using Python 3.12 and uv:

```powershell
uv sync
uv run fastapi dev backend/app.py
```

The API is at `http://127.0.0.1:8000`, interactive docs at `/docs`, and health
at `/health`. The health response reports `mode: scripted`. No API key is needed.

Run the checks in another terminal:

```powershell
uv run python -m pytest backend/tests
```

## API and scripted behavior

`POST /api/chat` accepts `{"messages": [{"role": "user", "content": "..."}]}`
and returns HTTP 200 with `{"reply": "..."}`. Send the full transcript in order,
alternating user and assistant messages, starting and ending with user. Content
must be a nonempty string; unsupported roles, blank content, malformed JSON,
and invalid transcripts return HTTP 422. Extra request fields are rejected.

The shared `demo/range-conversation.json` supplies all four acceptance replies:
the opening question, the stuck hint, the correct conclusion, and the tracing
question for an incorrect answer. Limited aliases for those student messages
are supported. Other follow-up answers receive a tracing question and are never
automatically graded correct. This is a scripted demo for `range(1, 5)`, not a
general tutor. Live model selection and access checks remain future work.

A future provider can report `TutorUnavailableError`, which the route maps to
HTTP 502 without exposing provider details. Scripted mode does not call a model.

## Frontend handoff (Sayeeda)

Use `http://127.0.0.1:8000/api/chat` as the development endpoint. Browser origins
`http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:3000`, and
`http://127.0.0.1:3000` are allowed by default. For a different port, set the
comma-separated environment variable before starting the backend:

```powershell
$env:FRONTEND_ORIGINS = "http://localhost:4000"
uv run fastapi dev backend/app.py
```

Keep the transcript in React. On Send, create a candidate transcript containing
the new student message and post it. Commit that candidate plus the returned
assistant reply only after a successful response. On failure, preserve the draft
and existing transcript so Retry does not duplicate a turn. Disable concurrent
sends while waiting. New Chat clears the transcript and draft; discard responses
from requests belonging to an earlier chat. No backend reset endpoint is needed.

## Demo review (Zakki)

Use the JSON fixture to review the three-turn conversation and its incorrect
answer branch. Check that the tutor asks first, gives a hint when stuck, confirms
the excluded stop value after the student's conclusion, and asks a tracing
question when the student incorrectly includes 5. Instructions and live model
evaluation can proceed independently of this deterministic backend.

## Team workflow

Backend work is on `feature/chat-backend`. Frontend and tutor instructions can
remain on separate branches. Keep the root README's API contract and shared demo
fixture stable until teammates agree on a change. Commit `pyproject.toml` and
`uv.lock` with the backend so teammates can reproduce dependencies with `uv sync`.
