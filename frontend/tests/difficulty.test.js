import test from 'node:test';
import assert from 'node:assert/strict';
import { difficultyLevels, lessonResponses } from '../src/difficulty.js';
import { exercises, practiceReply } from '../src/learning.js';
import { createNotebook, deleteChat, HISTORY_KEY, loadNotebook, openChat, saveNotebook, startChat, updateActive } from '../src/history.js';
import { postChat } from '../src/api.js';

for (const exercise of exercises) {
  test(`${exercise.topic}: responses adapt to the selected level`, () => {
    const messages = [{ role: 'user', content: exercise.starter }];
    const replies = {};
    for (const { id } of difficultyLevels) {
      replies[id] = practiceReply(messages, id);
      assert.equal(replies[id], lessonResponses(exercise, id).question);
    }
    assert.notEqual(replies.easy, replies.difficult);
    assert.equal(practiceReply(messages), replies.easy);
  });
}

test('changing levels preserves hint progression', () => {
  const exercise = exercises[1];
  let messages = [{ role: 'user', content: exercise.starter }];
  messages.push({ role: 'assistant', content: practiceReply(messages, 'easy') });
  for (const [index, level] of ['easy', 'difficult', 'medium'].entries()) {
    messages.push({ role: 'user', content: "I'm stuck." });
    const reply = practiceReply(messages, level);
    assert.equal(reply, lessonResponses(exercise, level).hints[index]);
    messages.push({ role: 'assistant', content: reply });
  }
});

test('saved level is restored, retained by new chats, and preserved when deleting the active chat', () => {
  let notebook = updateActive(createNotebook('strings', 'difficult'), { draft: 'My question' });
  const firstId = notebook.activeId;
  notebook = startChat(notebook, 'lists');
  assert.equal(notebook.conversations.at(-1).difficulty, 'difficult');
  notebook = updateActive(notebook, { difficulty: 'medium', draft: 'Another question' });
  const secondId = notebook.activeId;
  let saved;
  const storage = { setItem(key, value) { assert.equal(key, HISTORY_KEY); saved = value; }, getItem() { return saved; } };
  saveNotebook(notebook, () => storage);
  notebook = loadNotebook(() => storage).notebook;
  assert.equal(notebook.conversations.find(({ id }) => id === secondId).difficulty, 'medium');
  notebook = openChat(notebook, firstId);
  assert.equal(notebook.conversations.find(({ id }) => id === notebook.activeId).difficulty, 'difficult');
  notebook = deleteChat(notebook, notebook.activeId);
  assert.equal(notebook.conversations.find(({ id }) => id === notebook.activeId).difficulty, 'difficult');
});

test('old saved chats without a level migrate to Easy without losing messages or drafts', () => {
  const notebook = updateActive(createNotebook(), { draft: 'keep me' });
  delete notebook.conversations[0].difficulty;
  const restored = loadNotebook(() => ({ getItem: () => JSON.stringify(notebook) }));
  assert.equal(restored.notebook.conversations[0].difficulty, 'easy');
  assert.equal(restored.notebook.conversations[0].draft, 'keep me');
  assert.equal(restored.warning, '');
});

test('requests include the selected difficulty explicitly', async () => {
  const messages = [{ role: 'user', content: 'Explain strings' }];
  for (const { id } of difficultyLevels) {
    await postChat('', messages, new AbortController().signal, { difficulty: id, fetchImpl: async (url, options) => {
      assert.deepEqual(JSON.parse(options.body), { messages, difficulty: id });
      assert.equal(Object.hasOwn(options, 'difficulty'), false);
      return new Response(JSON.stringify({ reply: 'A reply' }));
    } });
  }
});
