import { practiceReply } from './learning.js';
import { getReadiness, postChat } from './api.js';
export { TutorRequestError } from './api.js';

export const isMock = import.meta.env.VITE_CHAT_MODE === 'mock';
const defaultApiBaseUrl = import.meta.env.DEV ? 'http://127.0.0.1:8000' : '';
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL?.trim() || defaultApiBaseUrl).replace(/\/+$/, '');

export function requestReadiness(signal) {
  return getReadiness(apiBaseUrl, signal);
}

export async function requestReply(messages, signal, difficulty = 'easy') {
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
    return practiceReply(messages, difficulty);
  }
  return postChat(apiBaseUrl, messages, signal, { difficulty });
}
