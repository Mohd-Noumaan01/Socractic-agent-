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
Project-specific teaching instructions live in `tutor/`. The six [reusable tutor templates](docs/Prd.md) cover programming-language, natural-language, and other subject tutors without requiring this project's stack. Project-specific design references and infographics live in [project-notes](project-notes/README.md).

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
can use the topic when a student asks "explain this more". Goal-aware live requests
use a validated model-selected teaching action; legacy requests retain Python's
rule-based stages. The stage is shown in the chat and saved with it. Topic selection opens the overview without starting
an exercise or a model request. Choose Ask about the topic to begin chatting.

After a discussion, **Check understanding** opens an optional, short multiple-choice
practice check. Close it to continue chatting without a check. There are two
curated checks per topic. Answers are graded against the curated answer key,
with feedback for both correct answers and concepts to revisit. These checks
work without Gemini credentials in scripted/mock mode. In live mode the browser
uses the agent for check selection and feedback, so it needs configured Gemini access.
The legacy direct grading endpoints still work without a model request.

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

## Phase 1: goal-aware teaching decisions

Set **Learning goal** above the message input, for example "Understand why list
indexes start at zero". Each chat starts with a topic-based goal that you can edit.
The goal, current idea, and latest action are saved locally with that chat. Editing
a goal cancels a pending reply, preserves your draft and completed messages, and
clears the previous decision. Blank goals use the topic-based default on send.
New chats start with a fresh goal; previous custom goals remain in saved chats.

In live mode Gemini chooses one action per reply: `clarify_goal`, `explain`,
`ask_question`, `give_hint`, or `offer_check`. It returns a structured reply,
action and concept. Python validates field types, lengths and allowed actions
before returning the response. The UI displays the selected approach and current
idea. The saved goal stays under student control. Difficulty instructions still
apply on every turn. A selected action is teaching metadata, not proof of mastery.

Goal-aware clients send `learning_goal` (1–500 trimmed characters), `topic`, `difficulty`
and `messages`. Follow-up requests may include `current_concept` (1–120 characters)
and `previous_action` from the preceding decision, plus the existing optional
`assessment` reference. A goal requires a topic; prior decision context requires
a goal. The response adds `agent: {goal, concept, action, source}` alongside
`reply` and `teaching`. Source is `model` for live or `scripted` for demo requests;
frontend-only mock mode labels its decisions `mock`. Demo decisions follow fixed
rules and do not provide goal-based live tutoring. Requests without a goal retain
the earlier contract. Invalid model decisions return a safe HTTP 502
`invalid_decision` error with manual retry; no automatic retry is performed.

Topic selection still shows an overview without a model call. An `offer_check`
reply only invites the student to open **Check understanding**. It cannot open or
grade a check or modify progress. The `guided` compatibility mode uses one model
request per submitted turn. The browser now uses Phase 2's `tools` mode below.

## Phase 2: tool-assisted Socratic agent

The browser sends `agent_mode: "tools"` with goal-aware requests. Gemini can choose
approved functions, Python validates and executes them, and their results are
passed back to Gemini before it decides the next step or finishes. The SDK's
automatic function execution is disabled; this repository owns the loop.
The implementation follows the [Google Gen AI SDK manual function calling pattern](https://googleapis.github.io/python-genai/#manually-declare-and-invoke-a-function-for-function-calling).

The approved functions are:

| Function | Boundary |
| --- | --- |
| `lookup_concept` | Read one of eight curated lesson notes in `demo/concepts.json`. |
| `select_check` | Choose a curated check for the selected topic, after the student opens a check. No answer key is returned. |
| `grade_check` | Grade exactly the check and choice submitted by the student. |
| `record_progress` | Stage that graded attempt as practice evidence; cannot supply a score or mastery claim. |
| `finish_teaching` | Return the validated reply, teaching action and current concept. |

Normal chat has access only to lesson lookup and finishing. Clicking **Check
understanding** explicitly authorizes selection; submitting a choice authorizes
grading and staging that attempt. Closing a check does not record an attempt.
Another check makes a fresh selection, preferring checks not yet passed or just
shown. Topic selection continues to open the readable overview with no model call.

Each turn permits at most **4 model calls, 6 total function calls (including
finishing), and 25 seconds**. Each provider call has an 8-second timeout, no SDK
retries, and a 2,048-output-token cap. The browser waits at most 30 seconds.
Tool-assisted transcripts allow at most 81 messages and 48,000 content characters;
start a fresh chat or shorten the request if that limit is reached. Repeated calls,
unknown functions, extra arguments, changed student answers and premature finishes
are rejected. There is no shell, filesystem, network retrieval or code-execution
tool. Provider failure, a step limit, or an invalid finish returns a safe error;
partial tool results never update browser progress. Retry is manual.

The response adds `run: {model_calls, tool_calls, tools_used, stop_reason}`, an
optional selected `check`, an optional `assessment_result`, and `progress_events`.
The client validates the whole result and curated evidence before saving it.
Practice requests use the same chat endpoint and context with an additional field:

```json
{"practice": {"intent": "select", "avoid_ids": ["lists-index"]}}
```

```json
{"practice": {"intent": "submit", "check_id": "lists-index", "choice_id": "c"}}
```

Selection and grading replies appear in the check panel. They preserve the normal
chat transcript and unsent draft; the latest teaching state and checked evidence
are saved with the notebook. Answers are judged using the curated key, never a
model-supplied `correct` flag. Progress remains local practice evidence, not an
authenticated grade or cross-device record. A failure or cancellation preserves
the submitted choice while the panel remains open. Closing it cancels its request.

Live mode uses Gemini's tool decisions. Scripted mode exercises the same validated
tool executor with fixed choices and zero model calls; frontend mock mode is also
deterministic. Both retain their practice labels. No new dependency or start
command is required: run **`npm.cmd start`**, or **`npm.cmd run demo`** without a key.
The automated suite simulates Gemini HTTP responses. Live access and teaching
quality still need a manual check; see [agent evaluation](tutor/agent-evaluation.md).
