import test from 'node:test';
import assert from 'node:assert/strict';
import { actionLabels, defaultGoal, learningGoal, restoreAgent, mockDecision } from '../src/agent.js';
import { createNotebook, loadNotebook, saveNotebook, updateActive, startChat, exportConversation } from '../src/history.js';
import { postChat } from '../src/api.js';

const decision = (changes = {}) => ({ goal: 'Understand indexing', concept: 'List indexes', action: 'explain', source: 'model', ...changes });
const messages = [{ role: 'user', content: 'Explain this more' }];
const response = (agent, teaching = { topic: 'lists', stage: 'introduction', hint_count: 0 }) => new Response(JSON.stringify({ reply: 'Start counting from zero.', agent, teaching }));

test('legacy chats retain transcripts, drafts and topic when migrating goals', () => {
  const notebook = createNotebook('lists', 'medium');
  const chat = notebook.conversations[0];
  delete chat.learningGoal; delete chat.agent;
  chat.draft = 'keep my draft'; chat.messages = [...messages, { role: 'assistant', content: 'Hello' }];
  const restored = loadNotebook(() => ({ getItem: () => JSON.stringify(notebook) })).notebook.conversations[0];
  assert.equal(restored.learningGoal, defaultGoal('lists'));
  assert.equal(restored.agent, null);
  assert.deepEqual(restored.messages, chat.messages);
  assert.equal(restored.draft, chat.draft);
  assert.equal(restored.difficulty, 'medium');
});

test('learning goal and decision survive reload; new chats start with their own goal', () => {
  let saved;
  const storage = () => ({ setItem: (key, value) => { saved = value; }, getItem: () => saved });
  const notebook = updateActive(createNotebook('lists'), { learningGoal: 'Understand indexing', agent: decision(), draft: 'keep' });
  saveNotebook(notebook, storage);
  assert.deepEqual(loadNotebook(storage).notebook, notebook);
  const fresh = startChat(notebook, 'strings');
  assert.equal(fresh.conversations.at(-1).learningGoal, defaultGoal('strings'));
  assert.equal(fresh.conversations.at(-1).agent, null);
  assert.equal(fresh.conversations[0].learningGoal, 'Understand indexing');
  assert.match(exportConversation(notebook.conversations[0]).content, /Learning goal: Understand indexing/);
});

test('invalid stored metadata is discarded without losing the conversation', () => {
  for (const bad of [decision({ action: 'run_code' }), decision({ goal: 'a different goal' }), decision({ concept: '' }), decision({ tools: [] }), decision({ source: 'unverified' })]) {
    const notebook = updateActive(createNotebook('lists'), { learningGoal: 'Understand indexing', agent: bad, draft: 'saved draft' });
    const restored = loadNotebook(() => ({ getItem: () => JSON.stringify(notebook) })).notebook.conversations[0];
    assert.equal(restored.agent, null); assert.equal(restored.draft, 'saved draft');
  }
  assert.equal(learningGoal(' ', 'lists'), defaultGoal('lists'));
  for (const action of Object.keys(actionLabels)) assert.equal(restoreAgent(decision({ action }), 'Understand indexing').action, action);
});

test('a goal-aware request sends the selected settings and previous decision once', async () => {
  let calls = 0;
  const result = await postChat('', messages, null, { topic: 'lists', difficulty: 'difficult', learningGoal: 'Understand indexing', previousAgent: decision({ action: 'ask_question' }), withMetadata: true,
    fetchImpl: async (url, options) => {
      calls++;
      assert.deepEqual(JSON.parse(options.body), { messages, topic: 'lists', difficulty: 'difficult', learning_goal: 'Understand indexing', current_concept: 'List indexes', previous_action: 'ask_question' });
      return response(decision());
    } });
  assert.equal(result.agent.action, 'explain'); assert.equal(calls, 1);
});

test('missing, mismatched or malformed teaching decisions preserve the draft through a safe error', async () => {
  for (const bad of [undefined, decision({ goal: 'wrong' }), decision({ action: 'run_python' }), decision({ source: 'mock' }), decision({ progress: 100 })]) {
    await assert.rejects(postChat('', messages, null, { topic: 'lists', learningGoal: 'Understand indexing', withMetadata: true,
      fetchImpl: async () => response(bad) }), (error) => error.code === 'invalid_decision' && error.message.includes('draft is saved'));
  }
});

test('practice metadata is explicitly mock and does not award progress', () => {
  const state = mockDecision('Count from zero.', [{ role: 'user', content: "I'm stuck." }], 'lists', 'Understand indexing');
  assert.equal(state.source, 'mock'); assert.equal(state.action, 'give_hint');
  assert.equal(state.goal, 'Understand indexing'); assert.equal(state.progress, undefined);
});

test('a custom goal is retained even before the first message', () => {
  const notebook = updateActive(createNotebook('lists'), { learningGoal: 'Learn how to update a list' });
  const fresh = startChat(notebook, 'strings');
  assert.equal(fresh.conversations.length, 2);
  assert.equal(fresh.conversations[0].learningGoal, 'Learn how to update a list');
});
