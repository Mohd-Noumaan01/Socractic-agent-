import { restoreAgent } from './agent.js';
import { validAgentResult } from './agent-results.js';

const messagesByCode = {
  invalid_tool: 'The tutor requested an invalid teaching operation. Please retry.',
  agent_limit: 'The tutor reached its step limit. Retry or narrow your question.',
  agent_timeout: 'The tutor took too long to finish its teaching steps. Please retry.',
  invalid_decision: 'The tutor returned an invalid teaching decision. Please retry.',
  missing_api_key: 'The tutor is not configured yet. Ask the maintainer to finish setup.',
  invalid_mode: 'The tutor setup needs attention. Ask the maintainer to check its settings.',
  setup_error: 'The tutor could not load its teaching setup. Ask the maintainer to check it.',
  provider_auth: 'The tutor service could not authorize access. Ask the maintainer to check its key and permissions.',
  model_unavailable: 'The selected tutor model is unavailable. Ask the maintainer to check the model setting.',
  provider_request_rejected: 'The tutor could not accept this request. Try a shorter conversation, or ask the maintainer to check its settings.',
  rate_limited: 'The tutor has reached its request limit. Wait before trying again. If this continues, contact the maintainer.',
  provider_timeout: 'The tutor took too long to respond. Please retry.',
  provider_connection: 'The server could not reach the tutor service. Please retry.',
  incomplete_response: 'The tutor could not finish its reply. Retry or ask a shorter question.',
  empty_response: 'The tutor returned an empty reply. Please retry.',
  invalid_response: 'The tutor returned an unreadable reply. Please retry.',
  response_blocked: 'The tutor could not respond to this question. Try rephrasing your Python question.',
  provider_unavailable: 'The tutor service is temporarily unavailable. Please retry.',
};
const permanent = new Set(['missing_api_key', 'invalid_mode', 'setup_error', 'provider_auth',
  'model_unavailable', 'provider_request_rejected', 'response_blocked']);

export class TutorRequestError extends Error {
  constructor(message, { code = 'network_error', retryable = true, retryAfter = 0 } = {}) {
    super(message + ' Your draft is saved.');
    this.name = 'TutorRequestError';
    this.code = code;
    this.retryable = retryable;
    this.retryAfter = retryAfter;
  }
}

async function timedRequest(url, { signal, fetchImpl = fetch, timeoutMs = 20000, ...options }, consume) {
  const controller = new AbortController();
  const cancel = () => controller.abort(signal.reason);
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
  signal?.addEventListener('abort', cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  try {
    const response = await fetchImpl(url, { ...options, signal: controller.signal });
    return await consume(response);
  } catch (error) {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    if (timedOut) throw new TutorRequestError('The request timed out. Please retry.', { code: 'request_timeout' });
    if (error instanceof TutorRequestError) throw error;
    throw new TutorRequestError('Could not connect to the tutor. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

async function jsonOrNull(response) {
  try { return await response.json(); } catch (error) {
    if (error?.name === 'AbortError' || error?.name === 'TimeoutError') throw error;
    return null;
  }
}

export async function postChat(baseUrl, messages, signal, options = {}) {
  const { difficulty = 'easy', topic = null, assessment = null, withMetadata = false,
    learningGoal = null, previousAgent = null, agentMode = 'guided', practice = null, ...requestOptions } = options;
  return timedRequest(baseUrl + '/api/chat', {
    ...(agentMode === 'tools' ? { timeoutMs: 30000 } : {}), ...requestOptions, signal, method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, difficulty, ...(topic ? { topic } : {}), ...(assessment ? { assessment } : {}),
      ...(learningGoal ? { learning_goal: learningGoal } : {}),
      ...(agentMode === 'tools' ? { agent_mode: 'tools' } : {}), ...(practice ? { practice } : {}),
      ...(learningGoal && previousAgent ? { current_concept: previousAgent.concept, previous_action: previousAgent.action } : {}) }),
  }, async (response) => {
    const data = await jsonOrNull(response);
    if (!response.ok) {
      const code = data?.error?.code;
      if (Object.hasOwn(messagesByCode, code)) {
        const seconds = Number(data.error.retry_after_seconds);
        throw new TutorRequestError(messagesByCode[code], {
          code, retryable: !permanent.has(code),
          retryAfter: code === 'rate_limited' ? (Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.ceil(seconds), 300) : 30) : 0,
        });
      }
      if (response.status === 422) throw new TutorRequestError('This conversation could not be sent. Start a new chat and try your question again.', { code: 'invalid_request', retryable: false });
      if (response.status === 503) throw new TutorRequestError(messagesByCode.setup_error, { code: 'setup_error', retryable: false });
      if (response.status === 429) throw new TutorRequestError(messagesByCode.rate_limited, { code: 'rate_limited', retryAfter: 30 });
      if (response.status === 404) throw new TutorRequestError('The tutor service could not be found. Ask the maintainer to check the connection settings.', { code: 'endpoint_missing', retryable: false });
      throw new TutorRequestError(messagesByCode.provider_unavailable, { code: 'provider_unavailable' });
    }
    if (typeof data?.reply !== 'string' || !data.reply.trim()) {
      throw new TutorRequestError(messagesByCode.invalid_response, { code: 'invalid_response' });
    }
    if (learningGoal && (!restoreAgent(data.agent, learningGoal)
      || !['model', 'scripted'].includes(data.agent.source) || data.teaching?.topic !== topic)) {
      throw new TutorRequestError(messagesByCode.invalid_decision, { code: 'invalid_decision' });
    }
    if (agentMode === 'tools' && !validAgentResult(data, topic, practice)) {
      throw new TutorRequestError('The tutor returned an invalid teaching result. Please retry.', { code: 'invalid_tool' });
    }
    return withMetadata ? data : data.reply;
  });
}

export async function requestPractice(baseUrl, topic, answer, signal, options = {}) {
  const url = answer ? baseUrl + '/api/checks/answer' : baseUrl + '/api/checks/' + encodeURIComponent(topic);
  return timedRequest(url, { ...options, signal, method: answer ? 'POST' : 'GET',
    ...(answer ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(answer) } : {}) }, async (response) => {
    const data = await jsonOrNull(response);
    if (!response.ok || !data) throw new TutorRequestError('The understanding check could not be loaded. Please retry.', { code: 'check_unavailable' });
    if (answer ? (typeof data.correct !== 'boolean' || data.check_id !== answer.check_id || data.choice_id !== answer.choice_id)
      : !Array.isArray(data.checks)) throw new TutorRequestError('The understanding check returned an unreadable result.', { code: 'invalid_response' });
    return data;
  });
}

export async function getReadiness(baseUrl, signal, options = {}) {
  return timedRequest(baseUrl + '/ready', { ...options, signal, timeoutMs: options.timeoutMs ?? 8000,
    method: 'GET', cache: 'no-store' }, async (response) => {
    const data = await jsonOrNull(response);
    if (![200, 503].includes(response.status) || typeof data?.ready !== 'boolean'
      || !['live', 'scripted', 'invalid'].includes(data.mode)) {
      throw new TutorRequestError('The tutor connection check failed. You can try again.', { code: 'readiness_failed' });
    }
    return { ready: data.ready, mode: data.mode };
  });
}
