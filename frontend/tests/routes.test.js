import test from 'node:test';
import assert from 'node:assert/strict';
import { chatHref, readRoute } from '../src/routes.js';

test('dashboard and every supported workspace page have distinct routes', () => {
  for (const [hash, page] of [['', 'dashboard'], ['#/', 'dashboard'], ['#/chat', 'chat'], ['#/topics', 'topics'], ['#/history', 'history'], ['#/settings', 'settings'], ['#/help', 'help']]) assert.deepEqual(readRoute(hash), { page });
});
test('only implemented Python topic guides are routed', () => {
  for (const topicId of ['loops', 'lists', 'strings', 'functions']) assert.deepEqual(readRoute(`#/topics/${topicId}`), { page: 'topic', topicId });
  assert.equal(readRoute('#/topics/video').page, 'not-found');
  assert.equal(readRoute('#/images').page, 'not-found');
});
test('saved conversation links round-trip IDs and reject malformed routes', () => {
  for (const id of ['chat-123', 'a/b', 'a b']) assert.deepEqual(readRoute(chatHref(id)), { page: 'chat', chatId: id });
  for (const route of ['#/chat/a/b', '#/chat/%zz', '#/missing']) assert.equal(readRoute(route).page, 'not-found');
});
