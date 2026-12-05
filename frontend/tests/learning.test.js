import test from 'node:test';
import assert from 'node:assert/strict';
import { exercises, practiceReply } from '../src/learning.js';
import demo from '../../demo/range-conversation.json' with { type: 'json' };

function ask(history, content) {
  const next = [...history, { role: 'user', content }];
  const reply = practiceReply(next, 'medium');
  return [[...next, { role: 'assistant', content: reply }], reply];
}

test('original demo remains unchanged in mock mode', () => {
  let history = [];
  for (let i = 0; i < demo.messages.length; i += 2) {
    let reply;
    [history, reply] = ask(history, demo.messages[i].content);
    assert.equal(reply, demo.messages[i + 1].content);
  }
});

test('an open question in mock mode explains the live tutor requirement', () => {
  const [, reply] = ask([], 'Explain about Python');
  assert.match(reply, /live Gemini/);
  assert.doesNotMatch(reply, /range\(/);
});

for (const exercise of exercises) {
  test(`${exercise.topic}: opening, progressive hints, retry, and reset`, () => {
    let [history, reply] = ask([], exercise.starter);
    assert.equal(reply, exercise.question);
    for (const hint of exercise.hints) {
      const [, retry] = ask(history, "I'm stuck.");
      [history, reply] = ask(history, "I'm stuck.");
      assert.equal(reply, hint);
      assert.equal(reply, retry);
      assert.notEqual(reply, exercise.solution);
    }
    [, reply] = ask(history, "I'm stuck.");
    assert.equal(reply, exercise.hints.at(-1));
    [history] = ask([], exercise.starter);
    [, reply] = ask(history, "I'm stuck.");
    assert.equal(reply, exercise.hints[0]);
  });

  test(`${exercise.topic}: misconception, unknown response, and correct conclusion`, () => {
    let [history] = ask([], exercise.starter);
    let reply;
    [history, reply] = ask(history, exercise.incorrect[0]);
    assert.equal(reply, exercise.misconception);
    [history, reply] = ask(history, 'not ' + exercise.correct[0]);
    assert.equal(reply, exercise.trace);
    [, reply] = ask(history, exercise.correct[0]);
    assert.equal(reply, exercise.solution);
  });
}
