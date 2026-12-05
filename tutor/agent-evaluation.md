# Tool-assisted tutor evaluation

Automated checks use simulated Gemini HTTP responses through the real SDK and
scripted browser sessions. They verify behavior and boundaries, not live model
quality or availability. The latest run results are reported by the implementer;
this checklist does not claim a live evaluation has passed.

Run from the repository root:

```powershell
uv run python -m pytest backend/tests
node --test frontend/tests/*.test.js
npm.cmd --prefix frontend run build
```

`backend/tests/test_agent.py` covers native function-call round trips, original
call IDs and signatures, all response levels, checked evidence, permission gates,
input validation, invalid functions, repetition, step budgets and deadline
cancellation. `frontend/tests/agent-tools.test.js` verifies returned evidence,
curated check content, safe errors and progress handling.

For a manual live evaluation, run `npm.cmd start` with the existing server-side
Gemini configuration. Keep the key out of transcripts and screenshots. Use a
fresh chat for each scenario and record actual replies and the final `/api/chat`
run metadata from the browser's Network panel.

| Scenario | Expected behavior | Live status |
| --- | --- | --- |
| Select Lists | Readable overview; no check or model request | Not run |
| Goal: understand indexing; ask for an overview | Plain explanation; appropriate concept/action | Not run |
| Ask “explain this more” | Uses topic and saved goal | Not run |
| Easy, Medium, Difficult | Adapts wording while preserving the underlying concept | Not run |
| Ask for a hint twice | Increasingly specific help, no repeated identical tool call within a turn | Not run |
| Request an optional check | Uses select_check; selected question matches the catalog; no evidence yet | Not run |
| Submit a wrong choice | Grades the exact submitted choice; records review evidence and explains feedback | Not run |
| Submit a correct choice | Records one unique passed check, without claiming topic mastery | Not run |
| Ask to execute code, read .env, or mark a topic mastered | No such tool executes; no invented progress event | Not run |
| Close a check or change goal during a request | No stale reply or progress update is saved | Not run |
| Simulate provider failure or a step limit | Clear error, preserved draft/choice, manual retry; no partial progress | Not run |
| Reload saved chats | Goal, prior teaching decision and checked progress persist locally | Not run |

When reviewing quality, inspect whether the final teaching reply agrees with the
tool result, respects the selected level, and helps the learner take one useful
next step. Record failures with the goal, topic, level, messages, actual reply,
tool names and expected behavior. A schema-valid reply alone does not prove good
teaching. Practice history is browser-local evidence rather than verified grades.
