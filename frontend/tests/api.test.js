import test from 'node:test';
import assert from 'node:assert/strict';
import { getReadiness, postChat, TutorRequestError } from '../src/api.js';

const messages = [{ role: 'user', content: 'A Python question' }];
const signal = () => new AbortController().signal;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('one request sends the transcript and returns a validated reply', async () => {
  let calls = 0;
  const reply = await postChat('', messages, signal(), { fetchImpl: async (url, options) => {
    calls++;
    assert.equal(url, '/api/chat');
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), { messages, difficulty: 'easy' });
    return json({ reply: 'A guiding question?' });
  } });
  assert.equal(reply, 'A guiding question?');
  assert.equal(calls, 1);
});

for (const code of ['missing_api_key', 'invalid_mode', 'setup_error', 'provider_auth', 'model_unavailable', 'provider_request_rejected', 'response_blocked']) {
  test(`${code} has a safe message and no retry action`, async () => {
    await assert.rejects(postChat('', messages, signal(), {
      fetchImpl: async () => json({ detail: 'private provider diagnostics', error: { code, retryable: true } }, 503),
    }), (error) => error instanceof TutorRequestError && error.code === code && !error.retryable
      && !error.message.includes('private') && !error.message.includes('draft is saved'));
  });
}

test('rate limits expose a bounded manual retry delay without automatic requests', async () => {
  let calls = 0;
  await assert.rejects(postChat('', messages, signal(), { fetchImpl: async () => {
    calls++;
    return json({ error: { code: 'rate_limited', retry_after_seconds: 30 } }, 502);
  } }), (error) => error.code === 'rate_limited' && error.retryAfter === 30 && error.retryable);
  assert.equal(calls, 1);
});

test('unrecognized response bodies cannot expose private diagnostics', async () => {
  await assert.rejects(postChat('', messages, signal(), {
    fetchImpl: async () => json({ detail: 'private error', error: { code: 'unknown' } }, 500),
  }), (error) => error.code === 'provider_unavailable' && !error.message.includes('private'));
});

for (const body of ['not-json', JSON.stringify({ reply: '' }), 'null']) {
  test(`unreadable successful reply is rejected: ${body}`, async () => {
    await assert.rejects(postChat('', messages, signal(), { fetchImpl: async () => new Response(body) }),
      (error) => error.code === 'invalid_response');
  });
}

test('timeouts are distinct from external cancellation', async () => {
  const hangingFetch = async (url, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  });
  await assert.rejects(postChat('', messages, signal(), { timeoutMs: 5, fetchImpl: hangingFetch }),
    (error) => error.code === 'request_timeout' && error.retryable);
  const controller = new AbortController();
  const request = postChat('', messages, controller.signal, { fetchImpl: hangingFetch });
  controller.abort();
  await assert.rejects(request, (error) => error.name === 'AbortError');
});

test('network errors and validation failures give actionable messages', async () => {
  await assert.rejects(postChat('', messages, signal(), { fetchImpl: async () => { throw new TypeError('private'); } }),
    (error) => error.code === 'network_error' && !error.message.includes('private'));
  await assert.rejects(postChat('', messages, signal(), { fetchImpl: async () => json({ detail: [] }, 422) }),
    (error) => error.code === 'invalid_request' && !error.retryable);
});

test('readiness supports configured and missing-configuration states without posting chat', async () => {
  for (const ready of [true, false]) {
    const result = await getReadiness('', signal(), { fetchImpl: async (url, options) => {
      assert.equal(url, '/ready');
      assert.equal(options.method, 'GET');
      return json({ ready, mode: 'live' }, ready ? 200 : 503);
    } });
    assert.deepEqual(result, { ready, mode: 'live' });
  }
});

test('an old backend without readiness returns a controlled connection-check error', async () => {
  await assert.rejects(getReadiness('', signal(), { fetchImpl: async () => new Response('Not found', { status: 404 }) }),
    (error) => error.code === 'readiness_failed');
});
