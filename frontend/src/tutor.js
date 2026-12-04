import demo from '../../demo/range-conversation.json' with { type: 'json' };

const [starter, question, , hint, , solution] = demo.messages;

export const starterQuestion = starter.content;
export const isMock = import.meta.env.VITE_CHAT_MODE === 'mock';
const defaultApiBaseUrl = import.meta.env.DEV ? 'http://127.0.0.1:8000' : '';
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL?.trim() || defaultApiBaseUrl)
  .replace(/\/+$/, '');

export class TutorSetupError extends Error {}

function getDemoReply(messages) {
  const message = messages.at(-1).content;
  const replies = messages.filter(({ role }) => role === 'assistant');
  const started = replies.some(({ content }) => content === question.content);

  if (!started) {
    return /\brange\s*\(/i.test(message)
      ? question.content
      : 'This demo covers Python’s range() function. Try the range(1, 5) exercise to begin.';
  }

  if (replies.some(({ content }) => content === solution.content)) {
    return 'Try predicting the result of range(2, 6). What is the first value, and what is the last?';
  }

  const excludesFive = /\b5\s+(?:is\s+)?(?:excluded|not included)\b|\b(?:stops?|ends?)\s+at\s+4\b|\b1\s*[, ]\s*2\s*[, ]\s*3\s*[, ]\s*4\b|^\s*4[.!]?\s*$/i;
  const includesFive = /\bincludes?\s+(?:the number\s+)?5\b|\b5\s+is\s+included\b|\b(?:through|to)\s+5\b/i;

  if (excludesFive.test(message) || /^\s*(?:1\s*(?:to|through)\s*4|1\s*[-–]\s*4)[.!]?\s*$/i.test(message)) {
    return solution.content;
  }

  if (includesFive.test(message)) {
    return demo.incorrectAnswer.exampleReply;
  }

  return hint.content;
}

export async function requestReply(messages, signal) {
  if (isMock) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return getDemoReply(messages);
  }

  const response = await fetch(apiBaseUrl + '/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  });

  if (response.status === 503) {
    throw new TutorSetupError('Live tutoring needs an API key on the server. Your draft is saved.');
  }
  if (!response.ok) {
    throw new Error('Tutor request failed.');
  }

  const data = await response.json();
  if (typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new Error('Tutor response was empty.');
  }
  return data.reply;
}
