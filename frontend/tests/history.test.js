import test from 'node:test';
import assert from 'node:assert/strict';
import { HISTORY_KEY, chatTitle, createNotebook, deleteChat, hasContent, loadNotebook, openChat, saveNotebook, startChat, updateActive } from '../src/history.js';

function memoryStorage(value = null) {
  return { value, getItem(key) { assert.equal(key, HISTORY_KEY); return this.value; },
    setItem(key, next) { assert.equal(key, HISTORY_KEY); this.value = next; } };
}

const exchange = [
  { role: 'user', content: 'Why does range(1, 5) stop at 4?' },
  { role: 'assistant', content: 'Which values do you see?' },
];

test('fresh history has one empty active chat', () => {
  const { notebook, warning, canPersist } = loadNotebook(() => memoryStorage());
  assert.equal(notebook.conversations.length, 1);
  assert.equal(notebook.activeId, notebook.conversations[0].id);
  assert.equal(notebook.conversations[0].exerciseId, null);
  assert.equal(hasContent(notebook.conversations[0]), false);
  assert.equal(warning, '');
  assert.equal(canPersist, true);
});

test('completed messages, draft, topic, and selected chat survive save and reload', () => {
  const first = updateActive(createNotebook('strings'), { messages: exchange, draft: 'My next attempt' });
  const notebook = startChat(first, 'lists');
  const storage = memoryStorage();
  assert.equal(saveNotebook(notebook, () => storage), '');
  const restored = loadNotebook(() => storage).notebook;
  assert.deepEqual(restored, notebook);
  const opened = openChat(restored, first.activeId);
  const active = opened.conversations.find(({ id }) => id === opened.activeId);
  assert.equal(active.exerciseId, 'strings');
  assert.equal(active.draft, 'My next attempt');
  assert.deepEqual(active.messages, exchange);
});

test('new chats preserve unfinished drafts but do not accumulate blank conversations', () => {
  let notebook = createNotebook();
  for (let index = 0; index < 10; index++) notebook = startChat(notebook, 'lists');
  assert.equal(notebook.conversations.length, 1);
  notebook = updateActive(notebook, { draft: 'unfinished code\n    indentation' });
  const previousId = notebook.activeId;
  notebook = startChat(notebook, 'functions');
  assert.equal(notebook.conversations.length, 2);
  notebook = openChat(notebook, previousId);
  assert.equal(notebook.conversations.length, 1);
  assert.equal(notebook.activeId, previousId);
});

test('starting a new chat after a guided lesson clears the selected topic', () => {
  const previous = updateActive(createNotebook('loops', 'medium'), { messages: exchange });
  const notebook = startChat(previous);
  const storage = memoryStorage();
  saveNotebook(notebook, () => storage);
  const restored = loadNotebook(() => storage).notebook;
  const active = restored.conversations.find(({ id }) => id === restored.activeId);
  assert.equal(active.exerciseId, null);
  assert.equal(active.difficulty, 'medium');
  assert.equal(openChat(restored, previous.activeId).conversations[0].exerciseId, 'loops');
});

test('deleting an inactive chat preserves the active draft', () => {
  const previous = updateActive(createNotebook(), { messages: exchange });
  let notebook = startChat(previous, 'strings');
  notebook = updateActive(notebook, { draft: 'keep this attempt' });
  const activeId = notebook.activeId;
  notebook = deleteChat(notebook, previous.activeId);
  assert.equal(notebook.activeId, activeId);
  assert.equal(notebook.conversations.length, 1);
  assert.equal(notebook.conversations[0].draft, 'keep this attempt');
});

test('deleting the active chat starts a blank chat in the same topic without deleting others', () => {
  const first = updateActive(createNotebook(), { messages: exchange });
  const notebook = updateActive(startChat(first, 'functions'), { draft: 'delete me' });
  const deleted = deleteChat(notebook, notebook.activeId);
  const active = deleted.conversations.find(({ id }) => id === deleted.activeId);
  assert.equal(active.exerciseId, 'functions');
  assert.deepEqual(active.messages, []);
  assert.equal(active.draft, '');
  assert.equal(deleted.conversations.some(({ id }) => id === first.activeId), true);
  assert.equal(deleted.conversations.some(({ id }) => id === notebook.activeId), false);
  const storage = memoryStorage();
  saveNotebook(deleted, () => storage);
  assert.deepEqual(loadNotebook(() => storage).notebook, deleted);
});

test('unknown open and delete targets cannot change the current conversation', () => {
  const notebook = createNotebook();
  assert.equal(openChat(notebook, 'missing'), notebook);
  assert.equal(deleteChat(notebook, 'missing'), notebook);
});

test('failed or pending requests persist only the draft and completed transcript', () => {
  const notebook = updateActive(createNotebook(), { messages: exchange, draft: "I'm stuck." });
  const storage = memoryStorage();
  saveNotebook(notebook, () => storage);
  const restored = loadNotebook(() => storage).notebook.conversations[0];
  assert.equal(restored.messages.length, 2);
  assert.equal(restored.draft, "I'm stuck.");
  assert.equal(Object.hasOwn(restored, 'pending'), false);
});

test('blocked storage does not throw or prevent in-memory chatting', () => {
  const blocked = () => { throw new Error('storage disabled'); };
  const restored = loadNotebook(blocked);
  assert.equal(restored.canPersist, false);
  assert.match(restored.warning, /could not be read/);
  assert.match(saveNotebook(restored.notebook, blocked), /could not be saved/);
  assert.equal(updateActive(restored.notebook, { draft: 'still works' }).conversations[0].draft, 'still works');
});

test('quota failures are reported without deleting saved data', () => {
  const storage = memoryStorage('previous data');
  storage.setItem = () => { throw new Error('quota'); };
  assert.match(saveNotebook(createNotebook(), () => storage), /could not be saved/);
  assert.equal(storage.value, 'previous data');
});

for (const value of ['{broken', JSON.stringify({ version: 2, conversations: [] }), 'null']) {
  test(`unsupported or malformed history preserves the original data: ${value}`, () => {
    const storage = memoryStorage(value);
    const result = loadNotebook(() => storage);
    assert.equal(result.canPersist, false);
    assert.ok(result.warning);
    assert.equal(result.notebook.conversations.length, 1);
    assert.equal(storage.value, value);
  });
}

test('corrupt, duplicate, unknown-topic, and incomplete chats are skipped while valid chats survive', () => {
  const notebook = updateActive(createNotebook(), { messages: exchange });
  const good = notebook.conversations[0];
  notebook.activeId = 'missing';
  notebook.conversations.push(good, { ...good, id: 'other', exerciseId: 'unknown' },
    { ...good, id: 'pending', messages: exchange.slice(0, 1) }, null,
    { ...good, id: 'bad-content', messages: [{ role: 'user', content: '' }, exchange[1]] });
  const result = loadNotebook(() => memoryStorage(JSON.stringify(notebook)));
  assert.match(result.warning, /Some saved chats/);
  assert.equal(result.notebook.activeId, good.id);
  assert.deepEqual(result.notebook.conversations, [good]);
});

test('titles are bounded and use the opening message or topic draft label', () => {
  const notebook = createNotebook('lists');
  assert.equal(chatTitle(notebook.conversations[0]), 'Lists draft');
  assert.equal(chatTitle({ ...notebook.conversations[0], messages: [{ role: 'user', content: 'x'.repeat(100) }] }).length, 64);
});
