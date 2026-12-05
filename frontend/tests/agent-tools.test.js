import test from 'node:test';
import assert from 'node:assert/strict';
import { validAgentResult } from '../src/agent-results.js';
import { gradeCheck, publicChecks, recordCheck, progressSummary } from '../src/practice.js';
import { createNotebook } from '../src/history.js';
import { postChat } from '../src/api.js';

const messages = [{ role: 'user', content: 'Explain list indexes' }];
const goal = 'Understand list indexes';
const run = (tools, calls = 1) => ({ model_calls: calls, tool_calls: tools.length, tools_used: tools, stop_reason: 'completed' });
const base = (changes = {}) => ({ reply: 'The first item has position zero.',
  agent: { goal, concept: 'List indexes', action: 'explain', source: 'model' },
  teaching: { topic: 'lists', stage: 'introduction', hint_count: 0 },
  run: run(['finish_teaching']), progress_events: [], ...changes });
const submitted = { intent: 'submit', check_id: 'lists-index', choice_id: 'c' };
const graded = () => base({ assessment_result: gradeCheck('lists-index', 'c'),
  progress_events: [{ check_id: 'lists-index', choice_id: 'c', correct: true, topic: 'lists' }],
  run: run(['grade_check', 'record_progress', 'finish_teaching'], 3) });

test('tool-assisted chat explicitly sends mode and student practice consent', async () => {
  const practice = { intent: 'select', avoid_ids: ['lists-index'] };
  const data = base({ check: publicChecks('lists')[1], agent: { ...base().agent, action: 'offer_check' },
    run: run(['select_check', 'finish_teaching'], 2) });
  let calls = 0;
  const result = await postChat('', messages, null, { topic: 'lists', learningGoal: goal, agentMode: 'tools', practice, withMetadata: true,
    fetchImpl: async (url, options) => {
      calls++;
      const sent = JSON.parse(options.body);
      assert.equal(sent.agent_mode, 'tools'); assert.deepEqual(sent.practice, practice);
      return new Response(JSON.stringify(data));
    } });
  assert.equal(calls, 1); assert.equal(result.check.id, 'lists-update');
});

test('a check offer cannot inject a quiz or progress into normal chat', () => {
  assert.equal(validAgentResult(base(), 'lists'), true);
  assert.equal(validAgentResult(base({ check: publicChecks('lists')[0] }), 'lists'), false);
  assert.equal(validAgentResult(graded(), 'lists'), false);
});

test('selected checks must exactly match the curated prompt and choices', () => {
  const data = base({ check: publicChecks('lists')[0], agent: { ...base().agent, action: 'offer_check' }, run: run(['select_check', 'finish_teaching']) });
  assert.equal(validAgentResult(data, 'lists', { intent: 'select' }), true);
  assert.equal(validAgentResult({ ...data, check: { ...data.check, prompt: 'invented question' } }, 'lists', { intent: 'select' }), false);
  assert.equal(validAgentResult({ ...data, check: publicChecks('strings')[0] }, 'lists', { intent: 'select' }), false);
});

test('grading evidence must match submitted choice and canonical feedback', () => {
  assert.equal(validAgentResult(graded(), 'lists', submitted), true);
  assert.equal(validAgentResult(graded(), 'lists', { ...submitted, choice_id: 'a' }), false);
  assert.equal(validAgentResult({ ...graded(), progress_events: [] }, 'lists', submitted), false);
  assert.equal(validAgentResult({ ...graded(), progress_events: [...graded().progress_events, ...graded().progress_events] }, 'lists', submitted), false);
  assert.equal(validAgentResult({ ...graded(), assessment_result: { ...graded().assessment_result, feedback: 'invented feedback' } }, 'lists', submitted), false);
});

test('unapproved tools, unfinished runs and excessive calls are rejected', () => {
  for (const details of [run(['execute', 'finish_teaching']), run(['lookup_concept']), run(['finish_teaching'], 5),
    { ...run(['finish_teaching']), stop_reason: 'partial' }, { ...run(['finish_teaching']), tool_calls: 0 }]) {
    assert.equal(validAgentResult(base({ run: details }), 'lists'), false);
  }
});

test('invalid successful tool responses produce safe errors with drafts retained', async () => {
  await assert.rejects(postChat('', messages, null, { topic: 'lists', learningGoal: goal, agentMode: 'tools', withMetadata: true,
    fetchImpl: async () => new Response(JSON.stringify(graded())) }),
  (error) => error.code === 'invalid_tool' && error.message.includes('draft is saved'));
});

for (const code of ['agent_limit', 'agent_timeout', 'invalid_tool']) {
  test(`${code} allows manual retry without automatically sending another request`, async () => {
    let calls = 0;
    await assert.rejects(postChat('', messages, null, { agentMode: 'tools', fetchImpl: async () => {
      calls++; return new Response(JSON.stringify({ error: { code } }), { status: 502 });
    } }), (error) => error.code === code && error.retryable && error.message.includes('draft is saved'));
    assert.equal(calls, 1);
  });
}

test('only validated completed check evidence updates local practice progress', () => {
  let notebook = createNotebook('lists');
  const chatId = notebook.activeId;
  const data = graded();
  assert.equal(validAgentResult(data, 'lists', submitted), true);
  notebook = recordCheck(notebook, data.assessment_result, chatId);
  assert.equal(progressSummary(notebook).find((item) => item.topic === 'lists').passed, 1);
  notebook = recordCheck(notebook, data.assessment_result, chatId);
  assert.equal(progressSummary(notebook).find((item) => item.topic === 'lists').passed, 1);
  assert.equal(notebook.conversations[0].messages.length, 0);
});
