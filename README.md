# Python Socratic Tutor Agent

The first demo is a browser conversation that helps a beginner discover why `range(1, 5)` stops at `4`. React renders the chat, and a Python backend supplies the tutor's replies. Start with the [scripted demo conversation](demo/range-conversation.json) so the team can work before live model access is available.

## Step 1 handoff

| Owner | Starting point |
| --- | --- |
| Sayeeda | Use the first assistant message in the demo fixture as the initial React mock response. |
| Noumaan | Use Python 3.12 for the backend. Use the fixture for scripted replies and check model access before enabling live mode. |
| Zakki | Use the full fixture for the demo and its incorrect-answer example to check how the tutor handles a misconception. |

On Windows, use `uv` to install and check the project interpreter.

```powershell
uv python install 3.12 --no-bin
uv run --no-project python --version
```

Development tooling for the React interface uses Node.js and npm.

## Start frontend and backend together

From the repository root (`Socractic-agent-`), install dependencies once:

```powershell
uv sync --locked
npm.cmd --prefix frontend ci
```

Configure the root `.env` using `.env.example`. Keep your Gemini key there for
live tutoring, or set `TUTOR_MODE=scripted` for practice without credentials.

Start both development servers with one command:

```powershell
npm.cmd run dev
```

Open **http://127.0.0.1:5173**. React updates as you edit it, and FastAPI reloads
backend Python changes on port 8000. Vite forwards `/api`, `/ready`, and `/health`
requests to FastAPI. Press **Ctrl+C** to stop both servers. `npm.cmd start` is an
alias for the same development launcher. If either port is already occupied,
stop the earlier server before starting this command. No root npm install is
needed; the launcher uses Node's built-in modules.

The launcher loads `.env` when it exists and preserves the configured tutor
mode. Without a live API key, the chat reports setup needed until you configure
the key or choose scripted mode. For a separate backend address, the optional
frontend `VITE_API_BASE_URL` setting still overrides the local proxy.

## Chat API contract

**`POST /api/chat`** accepts JSON containing the transcript in chronological order, ending with the new student message. The browser holds session history and clears it when the student selects **New Chat**. Supported roles are `user` and `assistant`.

```json
{
  "messages": [
    {"role": "user", "content": "Why does range(1, 5) stop at 4?"}
  ]
}
```

A successful request returns HTTP 200 and one tutor reply.

```json
{"reply": "What numbers do you get if you list the values from range(1, 5)?"}
```

For the next request, include the initial student question, the tutor's reply as an `assistant` message, and the new `user` message. Invalid request data returns HTTP 422. If the configured model fails, return HTTP 502. On a failed request, the chat keeps the student's draft and leaves the transcript unchanged, so retrying does not duplicate a turn.

## Demo acceptance

- The first reply asks a question without giving away the answer.
- When the student says they are stuck, the tutor offers one concrete hint.
- When the student identifies the excluded stop value, the tutor confirms it and explains how to include `5`.
- A student who says that `5` is already included gets a tracing question.

## Topic overviews

The chat offers four topics: Loops, Lists, Strings, and Functions.
Selecting a topic shows an easy-to-read overview: what it means, when to use it,
key ideas, and a short takeaway. It does not automatically start an exercise or
send a model request. Ask a question using the message input to begin chatting.
Changing topics starts a fresh conversation and preserves previous chats in
history. **New Chat** returns to the current topic's overview.

After a conversation starts, **Need a hint?** remains available. The original
scripted exercises are retained for compatibility with earlier chats and tests;
live Gemini supports the student's own questions.
Shared exercise content lives in `demo/exercises.json`. The original range demo
fixture and the `POST /api/chat` messages/reply contract remain supported.
Project-specific teaching instructions live in `tutor/`; `docs/` contains generic
reusable templates.

Run the app from the repository root:

```powershell
uv sync --locked
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
uv run --env-file .env fastapi dev backend/app.py
```

Configure live Gemini in the root `.env`, using `.env.example` as a starting
point. For practice without credentials, set `TUTOR_MODE=scripted`. Restart the
backend after building the frontend or changing its configuration.

Verify behavior without making live model requests:

```powershell
uv run python -m pytest backend/tests
node --test frontend/tests/*.test.js
```


## Saved conversations

The sidebar's **Saved chats** list restores previous topics, conversations, and
drafts. They are saved automatically in this browser at the current site address.
New Chat keeps the previous conversation in history; Delete asks for confirmation.
History stays on the device rather than syncing through an account or server.
If browser storage is unavailable, the interface displays a saving warning.


## Connection and reliability

Use **Check connection** in the chat header to check backend configuration.
Maintainers can inspect `/ready` for setup issues and frontend build status;
the endpoint makes no paid Gemini request and does not validate provider access.
The chat shows actionable failure messages, keeps drafts and conversation history,
and provides manual Retry for temporary failures, with a countdown for request
limits. Live mode does not silently substitute demo answers.


## Difficulty levels

Choose **Easy**, **Medium**, or **Difficult** beside Topic. Easy uses plain words
and small steps; Medium introduces Python terms with explanations; Difficult
uses precise language and deeper reasoning. A changed level applies to the next
tutor reply, keeps the conversation intact, and is saved with that chat.
First-time chats and older saved chats default to Easy. New Chat keeps the
currently selected level.
The API accepts the optional `difficulty` field with the same three lowercase
values. Live, scripted, and mock tutors all receive the selected level.
