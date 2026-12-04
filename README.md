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

## Run with one command

From the repository root:

```powershell
npm start
```

Open **http://127.0.0.1:5173**. Press **Ctrl+C** to stop both servers. If
PowerShell blocks npm's script shim, use `npm.cmd start` instead.

The launcher checks the two ports, syncs Python dependencies with `uv sync
--locked` when uv is available, installs missing or changed frontend dependencies
with npm ci, and starts React/Vite and FastAPI together. React updates as you edit
it; the backend reloads Python changes. No separate frontend build or root npm
install is needed for local development. `npm run dev` runs the same launcher.

Install Node.js 22.12+ and uv once before using a fresh clone. The Python version
is selected by the repository's `.python-version`. On Windows, the launcher also
looks in the usual uv standalone and WinGet locations if PATH is not refreshed.
If uv is unavailable but a working project `.venv` already exists, it can use
that environment; install uv to sync Python dependency changes reliably.

Configure the root `.env` using `.env.example` for live Gemini tutoring. The
launcher loads that file without changing it or printing credentials. With no
`.env`, API key, or explicit tutor mode, it starts scripted practice. To rehearse
without model requests even when live credentials exist:

```powershell
npm run demo
```

Vite forwards `/api`, `/ready`, and `/health` to FastAPI on port 8000. API docs
are at **http://127.0.0.1:8000/docs**. Stop earlier servers if either port is
occupied; the launcher will report the conflict. A failed setup step stops startup
with an actionable error. Frontend `VITE_API_BASE_URL` still overrides the proxy.

Use `npm run test:startup` to check launcher setup logic. The original separate
server and production-build commands below remain available.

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


## Topic-aware teaching and optional checks

Every new chat request includes the selected topic and response level. The tutor
can use the topic when a student asks "explain this more". Python rules track an
introduction, clarification, hint, or confirmation stage; the stage is shown in
the chat and saved with it. Topic selection opens the overview without starting
an exercise or a model request. Choose Ask about the topic to begin chatting.

After a discussion, **Check understanding** opens an optional, short multiple-choice
practice check. Close it to continue chatting without a check. There are two
curated checks per topic. Answers are graded against the curated answer key,
with feedback for both correct answers and concepts to revisit. These checks
work without Gemini credentials; ordinary live chat still needs its configured key.

**Learning progress** shows topics discussed, recognised concepts discussed,
unique checks passed, and review areas. Discussion alone does not count as a
passed check. Results and teaching state stay in this browser with your saved
chats. The latest answer determines a check's review status. Progress is practice
evidence, not a verified grade or a claim of topic mastery. Clearing practice
progress keeps your saved chats.

In **Saved chats**, search conversation text or names, rename a chat, and export
it as Markdown, including any explicitly labelled unsent draft. Code blocks have
a Copy code button; if browser clipboard access is unavailable, the app offers
manual-copy guidance. Earlier saved chats migrate without losing their messages,
drafts, topics, or difficulty settings. No new runtime dependency is needed.
