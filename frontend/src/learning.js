import catalog from '../../demo/exercises.json' with { type: 'json' };
import demo from '../../demo/range-conversation.json' with { type: 'json' };
import { lessonHints, lessonResponses } from './difficulty.js';

export const exercises = catalog.map((exercise) => exercise.id !== 'loops' ? exercise : {
  ...exercise,
  starter: demo.messages[0].content,
  question: demo.messages[1].content,
  hints: [demo.messages[3].content, ...exercise.extraHints],
  correct: ['4. So 5 is excluded?', '5 is excluded', 'So 5 is excluded', 'The stop value is excluded'],
  solution: demo.messages[5].content,
  incorrect: [demo.incorrectAnswer.student, '5 is included', '1, 2, 3, 4, 5'],
  misconception: demo.incorrectAnswer.exampleReply,
});

export function normalize(text) {
  return text.toLowerCase().replaceAll('\u2019', "'").trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
}

const stuck = new Set(["i'm stuck", 'i am stuck', "i don't know", 'give me a hint', 'hint']);

function matchesStarter(exercise, text) {
  return normalize(exercise.starter) === normalize(text);
}

export function isHintRequest(text) {
  return stuck.has(normalize(text));
}

export function practiceReply(messages, difficulty = 'easy', topic = null) {
  const exercise = exercises.find((item) => topic ? item.id === topic : matchesStarter(item, messages[0].content));
  if (!exercise) return 'Open-ended Python questions need a live Gemini connection. You can keep this chat and try again in live mode, or browse Python topics for a guided practice exercise.';
  const responses = lessonResponses(exercise, difficulty);
  const answer = normalize(messages.at(-1).content);
  if (stuck.has(answer)) {
    const hints = lessonHints(exercise);
    const previous = messages.filter(({ role, content }) => role === 'assistant' && hints.has(content)).length;
    return responses.hints[Math.min(previous, responses.hints.length - 1)];
  }
  if (exercise.correct.some((value) => normalize(value) === answer)) return responses.solution;
  if (exercise.incorrect.some((value) => normalize(value) === answer)) return responses.misconception;
  if (messages.length === 1 || answer === normalize(exercise.starter)) return responses.question;
  return responses.trace;
}
