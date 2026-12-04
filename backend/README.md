# Python tutor backend

Live tutoring uses the Gemini API and the shared [teaching instructions](../docs/tutor-instructions.md).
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
