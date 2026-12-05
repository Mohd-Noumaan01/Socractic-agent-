# Python Socratic Tutor frontend

The React chat sends the full conversation to the [Python backend](../backend/README.md). Live tutoring uses a model through the backend.

## Run locally

Copy the repository-root `.env.example` to `.env` and add your Gemini API key there. The frontend uses its own optional environment file for the API address and mock mode. Run these commands from the repository root in one terminal.

```powershell
uv sync --locked
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
uv run --env-file .env fastapi dev backend/app.py
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). FastAPI serves the built React chat and the chat API from that address. Run the build again after editing the React files. On macOS or Linux, use `npm` instead of `npm.cmd`.

## Develop with one command

From the repository root:

```powershell
npm start
```

Open **http://127.0.0.1:5173**. Use `npm.cmd start` if PowerShell blocks npm's
script shim. The launcher prepares frontend dependencies when needed, syncs the
Python environment when uv is available, loads the root `.env`, and starts both
servers. Press Ctrl+C to stop them together. No production build or root npm
install is required. `npm run dev` is an alias; `npm run demo` explicitly uses
scripted mode without model requests. Install Node.js 22.12+ and uv once for a
fresh clone. See the root README for environment fallback and port errors.

To run only Vite while starting the backend separately:

```powershell
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api`, `/ready`, and `/health` to `http://127.0.0.1:8000` by default. The built app connects to the same address that serves the chat. To override either default, copy the frontend `.env.example` to `.env.local` and set `VITE_API_BASE_URL`. Restart Vite or rebuild after changing it. A backend on another host must allow the frontend origin for CORS.

When working without the backend, set `VITE_CHAT_MODE=mock` in `.env.local` and restart Vite. The interface shows **Mock mode** and uses the [shared demo fixture](../demo/range-conversation.json). Remove that setting to use the backend again.

## Verify the chat

1. Select each topic and check that its overview explains what it is, when it
   is useful, its key ideas, and a main takeaway. No exercise or API request is
   started merely by selecting a topic.
2. Ask your own Python question using the composer. In live mode, check that the
   tutor responds to the question and offers a hint when needed.
3. Use New Chat to return to the selected topic's overview. Reopen a saved chat
   and check that its messages, topic, and draft are restored.
4. Stop the backend and send a message. Verify that the draft and transcript
   remain available, then restart the backend and retry without duplicate turns.

To preview the built frontend on port 5173, stop the Vite development server, keep FastAPI running, and run `npm run preview`.


## Topic overviews

Choose Loops, Lists, Strings, or Functions in the topic selector. An introductory
overview appears instead of a beginner exercise or code example. Content is
defined in `src/topics.js` and loads immediately without calling Gemini.
The page uses short paragraphs, three key ideas, and a highlighted takeaway.

Changing topics starts a new chat and cancels an in-flight reply. Previous chats
and drafts stay in Saved chats. New Chat keeps the current topic and shows its
overview again. Ask a question in the composer to start a conversation. Once a
chat starts, its messages replace the overview and the hint button is available.

The original exercise data remains available for older saved conversations and
scripted/mock compatibility. Live mode supports the student's own Python
questions; scripted/mock modes still recognise only their fixed exercise inputs.

```powershell
node --test frontend/tests/*.test.js
```

## Saved conversations

Chats and unfinished drafts are saved automatically in browser local storage.
Use **Saved chats** in the sidebar to reopen a conversation with its topic and
draft intact. **New Chat** or changing topics preserves the previous conversation.
Delete a chat with its Delete button and confirmation; deleting the active chat
opens an empty conversation for the same topic.

Only completed student/tutor pairs are stored in the transcript. A pending or
failed request leaves the student's text in the saved draft; refreshing does not
automatically send it again. Opening, deleting, or leaving an active chat cancels
its request so stale replies cannot modify another conversation.

History belongs to this browser profile and this exact site address. For example,
localhost:5173 and 127.0.0.1:8000 have separate histories. It is not an account or
cloud backup. Anyone using the same browser profile can reopen the conversations;
deleting browser site data removes them. Use one app tab when editing history,
since separate tabs save independently. If storage is blocked, full, or unreadable,
the app shows a message and continues working in memory. Unsupported history
formats are preserved rather than overwritten.

Run frontend checks:

```powershell
node --test frontend/tests/*.test.js
```


## Connection checks and recovery

The header identifies Live tutor, Scripted practice, Mock practice, setup needed,
or an offline backend. **Check connection** refreshes the setup check without
sending a chat or making a paid model call. A live-mode label reports configured
mode, not verified Gemini permissions or quota.

Chat errors distinguish a missing setup, invalid access, unavailable model,
request limit, slow response, disconnected service, and incomplete output. The
draft and completed transcript remain intact. Transient errors offer manual
Retry; request limits disable Send/Retry during a visible countdown. Setup and
blocked-request errors explain the required action instead of offering blind
retries. Users can edit their draft or send again after the problem is corrected.
The client never automatically resubmits a chat. Switching conversations cancels
the pending request and discards stale replies.

Frontend tests cover safe error mapping, response validation, network/timeouts,
user cancellation, readiness, and retries, alongside exercise/history checks.
Provider tests use simulated Gemini responses rather than real API usage.


## Difficulty selector

Use **Level** beside Topic to choose Easy, Medium, or Difficult. Easy is the
default. Its short description explains how the tutor will respond. The selected
level accompanies every chat request, including hints and retries.

Changing the level keeps the current transcript and draft and affects the next
reply. It cancels an in-flight reply so the previous style cannot overwrite the
new selection. Existing messages retain their original wording. Saved chats
restore their own level; New Chat and topic changes carry the current level
forward. Older saved chats without this field are migrated to Easy without
discarding their messages or drafts. Topic overview text remains introductory.

The selected level changes explanation style, not correctness or grading. Live
Gemini receives level-specific teaching instructions; scripted and mock practice
use deterministic wording for the same lesson.


## Teaching, checks, and learning progress

The client sends the selected `topic`, `difficulty`, and any latest optional
check reference with each chat request. It saves the returned teaching metadata
with the conversation and shows a stage label in Guided chat. Topic selection
opens the corresponding overview; no exercise, check, or model call starts
automatically. Prior chats and drafts are retained.

**Check understanding** is available after at least one exchange. It opens an
optional check panel, selects an unpassed check when available, and lets the
student close it, answer, retry a missed check, or request another. Loading and
grading have their own cancellation and error handling. Duplicate submits are
blocked; a result arriving after a chat or topic change is discarded. A failed
load or grade does not add a learning result. A close/skip does not count as an
attempt or a pass.

The **Learning progress** page shows four topics, two curated checks per topic,
discussed concepts, checks passed, and concepts needing review. Progress is stored
in the existing version-1 notebook as additive learning metadata. Only a graded
answer changes check results. Passing the same check repeatedly does not inflate
the number of unique checks passed; the latest response sets its review state.
Recognised discussion concepts are marked using known topic-specific keywords
and recent check context, not a claim of full language understanding. Progress
persists when chats are deleted. Clear practice progress requires confirmation
and preserves chats. Data remains local to the browser profile and site address.

Saved chats can be renamed (up to 80 characters; blank restores the automatic
title), searched by name or message text, and exported as Markdown. Export includes
the topic, response level, exact messages, and a labelled unsent draft, if present.
Code blocks expose Copy code with success and permission-failure feedback.

Older notebook records lacking titles, teaching state, evidence, or progress are
migrated in memory without discarding messages and drafts. Invalid optional
metadata is omitted rather than trusted. Existing storage-full or blocked-storage
warnings still apply. The app makes no cloud-sync or verified-grade claim.

## Saved goals and teaching decisions (Phase 1)

The composer includes an editable Learning goal for the current chat (500-character
limit). The next send uses the trimmed goal, or a topic-based default if blank.
New chats reset the goal; custom goals and previous conversations remain saved.
Editing the goal cancels an outstanding request without discarding the draft.

Chat requests send `learning_goal`, `current_concept` and `previous_action` when
available. The backend selects a bounded teaching action and returns `agent`
metadata. The UI validates this metadata before adding the completed message pair.
It displays the action and concept, labels practice decisions, and stores both
with the conversation. Missing or invalid decisions leave the draft available for
manual retry. Legacy stored chats gain default goals while preserving messages,
drafts, topics, difficulty, and practice evidence. Exports include the learning goal.

Model-selected actions never open optional checks or award practice progress on
their own. Phase 2 below adds explicitly requested check operations.

## Tool-assisted teaching (Phase 2)

The browser uses `agent_mode: "tools"`. The API handles bounded Gemini function
calls and returns a validated final reply with run metadata. Normal chat never
accepts a selected quiz or progress event. Opening Check understanding sends a
`practice.intent: "select"` request, and submitting a choice sends `"submit"` with
the exact check and choice IDs. The model gets the learning goal, topic, level,
conversation, previous action and latest checked answer for both operations.

The check panel displays the selected curated question, answer-key feedback, and
the tutor's explanation. New selections prefer unpassed checks. Retry this check
keeps the same question; Another check requests a new selection. Live selection
and grading require Gemini access; scripted/mock mode works without a key.

The client verifies the final run, allowed tools, exact curated check content,
submitted answer, grade and progress event before committing notebook state.
Only a successful graded turn changes attempts and review status. Selection,
closing, cancelled requests and failed runs add no evidence. Failed submissions
keep the selected choice in the open panel and provide manual retry guidance,
including the existing provider cooldown. Changes to topic, goal, level or chat
cancel outstanding operations. Check interactions preserve the normal transcript
and unsent draft. Existing progress and old notebook records remain supported.

Agent requests time out after 30 seconds; the backend has a 25-second whole-turn
deadline and smaller per-call limits. Drafts remain saved on failures.
