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
