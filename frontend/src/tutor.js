import { practiceReply } from './learning.js';
import { getReadiness, postChat, requestPractice } from './api.js';
import { gradeCheck, publicChecks, teachingState } from './practice.js';
export { TutorRequestError } from './api.js';

export const isMock = import.meta.env.VITE_CHAT_MODE === 'mock';
// Vite proxies local requests; a production build uses its serving backend.
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL?.trim() || '').replace(/\/+$/, '');

export function requestReadiness(signal) {
  return getReadiness(apiBaseUrl, signal);
}

export async function requestReply(messages, signal, difficulty = 'easy', topic = null, assessment = null) {
  if (isMock) {
    await new Promise((resolve, reject) => {
      const cancel = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', cancel);
        reject(new DOMException('Cancelled', 'AbortError'));
      };
      const timer = setTimeout(() => { signal?.removeEventListener('abort', cancel); resolve(); }, 350);
      if (signal?.aborted) cancel();
      else signal?.addEventListener('abort', cancel, { once: true });
    });
    const reply = practiceReply(messages, difficulty, topic);
    return { reply, teaching: topic ? teachingState(messages, topic, assessment) : null };
  }
  return postChat(apiBaseUrl, messages, signal, { difficulty, topic, assessment, withMetadata: true });
}

export async function requestChecks(topic, signal) {
  if (isMock) return { checks: publicChecks(topic) };
  return requestPractice(apiBaseUrl, topic, null, signal);
}

export async function answerCheck(checkId, choiceId, signal) {
  if (isMock) return gradeCheck(checkId, choiceId);
  return requestPractice(apiBaseUrl, null, { check_id: checkId, choice_id: choiceId }, signal);
}
