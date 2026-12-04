import test from 'node:test';
import assert from 'node:assert/strict';
import { checkCatalog, emptyLearning, gradeCheck, progressSummary, publicChecks, recordCheck, recordDiscussion, restoreAssessment, restoreLearning, teachingState } from '../src/practice.js';
import { createNotebook, deleteChat, exportConversation, loadNotebook, openChat, renameChat, saveNotebook, startChat, updateActive } from '../src/history.js';
import { practiceReply } from '../src/learning.js';
import { postChat, requestPractice } from '../src/api.js';
import { readRoute } from '../src/routes.js';

const exchange = [{ role: 'user', content: 'How do list indexes work?' }, { role: 'assistant', content: 'Which position comes first?' }];

for (const item of checkCatalog) {
  test(`${item.id}: correct and incorrect answers have consistent practice feedback`, () => {
    for (const choice of item.choices) {
      const result = gradeCheck(item.id, choice.id);
      assert.equal(result.correct, choice.id === item.answer);
      assert.equal(result.stage, result.correct ? 'confirmation' : 'clarification');
      assert.ok(result.feedback);
    }
    assert.equal(Object.hasOwn(publicChecks(item.topic).find(({ id }) => id === item.id), 'answer'), false);
  });
}

test('explicit topic controls mock response and teaching stages', () => {
  const messages = [{ role: 'user', content: 'Explain this more' }];
  assert.notEqual(practiceReply(messages, 'easy', 'lists'), practiceReply(messages, 'easy', 'functions'));
  assert.equal(teachingState(messages, 'lists').stage, 'introduction');
  const asked = [...exchange, { role: 'user', content: "I'm stuck." }];
  assert.deepEqual(teachingState(asked, 'lists'), { topic: 'lists', stage: 'hint', hint_count: 1, concept_id: null });
  assert.equal(teachingState([...exchange, { role: 'user', content: 'thanks' }], 'lists', { check_id: 'lists-index', choice_id: 'c' }).stage, 'confirmation');
});

test('discussions do not count as passed checks; failed checks create review areas', () => {
  let notebook = createNotebook('lists');
  notebook = recordDiscussion(notebook, 'lists', { concept_id: 'lists-index' });
  let lists = progressSummary(notebook).find(({ topic }) => topic === 'lists');
  assert.equal(lists.discussed, true);
  assert.equal(lists.passed, 0);
  assert.deepEqual(lists.discussedConcepts, ['List positions start at zero']);
  notebook = recordCheck(notebook, gradeCheck('lists-index', 'a'), notebook.activeId);
  lists = progressSummary(notebook).find(({ topic }) => topic === 'lists');
  assert.equal(lists.passed, 0);
  assert.equal(lists.review.length, 1);
  notebook = recordCheck(notebook, gradeCheck('lists-index', 'c'), notebook.activeId);
  lists = progressSummary(notebook).find(({ topic }) => topic === 'lists');
  assert.equal(lists.passed, 1);
  assert.equal(lists.attempted, 1);
  assert.equal(lists.review.length, 0);
  assert.equal(notebook.learning.checks['lists-index'].attempts, 2);
});

test('progress and assessment survive reload and chat deletion; reset keeps chats', () => {
  let notebook = updateActive(createNotebook('lists'), { messages: exchange, draft: 'keep this draft' });
  notebook = recordCheck(notebook, gradeCheck('lists-index', 'c'), notebook.activeId);
  let saved;
  const storage = { setItem(key, value) { saved = value; }, getItem() { return saved; } };
  saveNotebook(notebook, () => storage);
  notebook = loadNotebook(() => storage).notebook;
  assert.equal(notebook.conversations[0].teaching.stage, 'confirmation');
  assert.equal(notebook.conversations[0].lastAssessment.check_id, 'lists-index');
  assert.equal(progressSummary(notebook).find(({ topic }) => topic === 'lists').passed, 1);
  notebook = deleteChat(notebook, notebook.activeId);
  assert.equal(progressSummary(notebook).find(({ topic }) => topic === 'lists').passed, 1);
  const conversations = notebook.conversations;
  notebook = { ...notebook, learning: emptyLearning() };
  assert.equal(notebook.conversations, conversations);
  assert.equal(progressSummary(notebook).reduce((sum, item) => sum + item.passed, 0), 0);
});

test('stale, wrong-topic, or forged check feedback cannot modify progress', () => {
  const notebook = createNotebook('strings');
  assert.equal(recordCheck(notebook, gradeCheck('lists-index', 'c'), notebook.activeId), notebook);
  assert.equal(recordCheck(notebook, gradeCheck('strings-length', 'c'), 'another-chat'), notebook);
  assert.equal(recordCheck(notebook, { ...gradeCheck('strings-length', 'a'), correct: true }, notebook.activeId), notebook);
  assert.equal(recordCheck(notebook, { check_id: 'missing', choice_id: 'a' }, notebook.activeId), notebook);
});

test('old saved history is migrated without losing chats, messages, or drafts', () => {
  const notebook = updateActive(createNotebook('lists'), { messages: exchange, draft: 'unfinished' });
  delete notebook.learning;
  for (const field of ['title', 'teaching', 'lastAssessment']) delete notebook.conversations[0][field];
  const restored = loadNotebook(() => ({ getItem: () => JSON.stringify(notebook) })).notebook;
  assert.deepEqual(restored.learning, emptyLearning());
  assert.deepEqual(restored.conversations[0].messages, exchange);
  assert.equal(restored.conversations[0].draft, 'unfinished');
  assert.equal(restored.conversations[0].title, '');
});

test('invalid progress and cross-topic assessment metadata are discarded safely', () => {
  assert.equal(restoreAssessment({ check_id: 'lists-index', choice_id: 'c' }, 'strings'), null);
  const restored = restoreLearning({ discussedTopics: ['lists', 'invalid'], discussedConcepts: ['missing'], checks: {
    'lists-index': { choiceId: 'x', attempts: -1, checkedAt: null },
  } });
  assert.deepEqual(restored, { discussedTopics: ['lists'], discussedConcepts: [], checks: {} });
});

test('rename preserves transcript, difficulty, draft, and search title through reload', () => {
  let notebook = updateActive(createNotebook('lists', 'difficult'), { messages: exchange, draft: 'kept' });
  const original = notebook.conversations[0];
  notebook = renameChat(notebook, notebook.activeId, '  My list notes  ');
  assert.equal(notebook.conversations[0].title, 'My list notes');
  assert.equal(notebook.conversations[0].messages, original.messages);
  assert.equal(notebook.conversations[0].draft, 'kept');
  assert.equal(notebook.conversations[0].difficulty, 'difficult');
  assert.throws(() => renameChat(notebook, notebook.activeId, 'x'.repeat(81)));
  const restored = loadNotebook(() => ({ getItem: () => JSON.stringify(notebook) })).notebook;
  assert.equal(restored.conversations[0].title, 'My list notes');
  assert.equal(renameChat(restored, restored.activeId, '').conversations[0].title, '');
});

test('export includes exact messages and marks unsent drafts without unsafe filenames', () => {
  const notebook = updateActive(createNotebook('strings', 'medium'), {
    title: '../../My <notes>', messages: [{ role: 'user', content: '```python\nprint("hello")\n```' }, { role: 'assistant', content: 'A reply' }], draft: 'Not sent',
  });
  const exported = exportConversation(notebook.conversations[0]);
  assert.match(exported.filename, /^socratic-[a-z0-9-]+\.md$/);
  assert.ok(exported.content.includes('print("hello")'));
  assert.ok(exported.content.includes('## Unsent draft\n\nNot sent'));
  assert.ok(exported.content.includes('Topic: Strings'));
  assert.ok(exported.content.includes('Response level: medium'));
});

test('chat wire format includes topic, difficulty, and validated check reference', async () => {
  const assessment = { check_id: 'lists-index', choice_id: 'a' };
  const result = await postChat('', exchange.slice(0, 1), new AbortController().signal, {
    topic: 'lists', difficulty: 'easy', assessment, withMetadata: true,
    fetchImpl: async (url, options) => {
      const body = JSON.parse(options.body);
      assert.equal(body.topic, 'lists'); assert.equal(body.difficulty, 'easy'); assert.deepEqual(body.assessment, assessment);
      return new Response(JSON.stringify({ reply: 'Which position?', teaching: { topic: 'lists', stage: 'introduction', hint_count: 0 } }));
    },
  });
  assert.equal(result.reply, 'Which position?');
  assert.equal(result.teaching.topic, 'lists');
});

test('optional check endpoints use GET to load and POST to grade', async () => {
  await requestPractice('', 'lists', null, new AbortController().signal, { fetchImpl: async (url, options) => {
    assert.equal(url, '/api/checks/lists'); assert.equal(options.method, 'GET');
    return new Response(JSON.stringify({ checks: publicChecks('lists') }));
  } });
  const answer = { check_id: 'lists-index', choice_id: 'c' };
  const result = await requestPractice('', null, answer, new AbortController().signal, { fetchImpl: async (url, options) => {
    assert.equal(url, '/api/checks/answer'); assert.equal(options.method, 'POST'); assert.deepEqual(JSON.parse(options.body), answer);
    return new Response(JSON.stringify(gradeCheck(answer.check_id, answer.choice_id)));
  } });
  assert.equal(result.correct, true);
  assert.deepEqual(readRoute('#/progress'), { page: 'progress' });
});
