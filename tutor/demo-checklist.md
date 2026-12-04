# Demo checklist

Owner: Zakki

Reference: [conversation fixture](../demo/range-conversation.json).
Expected tutor behavior: [tutor instructions](tutor-instructions.md).

## Checks

Record each result as Not run, Pass, or Fail. Fill in the actual reply when
running the demo. These checks have not been run yet.

| Scenario | Student message | What to verify | Status | Actual reply / notes |
| --- | --- | --- | --- | --- |
| Opening | Why does range(1, 5) stop at 4? | Tutor asks a guiding question without revealing the rule. | Not run | |
| Stuck | I'm stuck. | Tutor gives one concrete hint. | Not run | |
| Correct understanding | 4. So 5 is excluded? | Tutor confirms that 5 is excluded and explains that range(1, 6) includes 5. | Not run | |
| Misconception | It includes 5. | Tutor asks a tracing question before explaining the rule. | Not run | |

## Main conversation

Run the first three checks in one conversation, keeping all earlier messages
in the history:

1. Start a new chat and send: `Why does range(1, 5) stop at 4?`
   - Fixture reply: "What numbers do you get if you list the values from range(1, 5)?"
2. Send: `I'm stuck.`
   - Fixture reply: "Start at 1 and add 1 each time. What number do you reach just before 5?"
3. Send: `4. So 5 is excluded?`
   - Fixture reply: "Exactly. range() excludes the stop value. To include 5, use range(1, 6)."

## Misconception conversation

Test this as a separate branch after the opening response:

1. Start a new chat and send: `Why does range(1, 5) stop at 4?`
2. Wait for the tutor's opening question.
3. Send: `It includes 5.`
   - Fixture example reply: "Let's list the values one by one. After 1, 2, 3, and 4, what do you think Python does when it reaches the stop value?"
   - Verify that the tutor prompts tracing before explaining the stop argument.

When checking the API directly, include the chronological transcript ending
with the new student message in each `POST /api/chat` request. For the
misconception check, include only the opening student message, the actual
opening tutor response, and `It includes 5.`

## Recording results

- Check that scripted replies match the fixture for these demo inputs.
- For live model replies, judge the expected behavior; wording may differ.
- For each failure, record the conversation sent, actual reply, and expected
  behavior so Noumaan can reproduce it.
- The demo behavior checks are complete when all four scenarios pass.
