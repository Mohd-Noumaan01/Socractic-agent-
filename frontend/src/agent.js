export const actionLabels = {
  clarify_goal: 'Clarify your goal', explain: 'Explain the idea', ask_question: 'Think it through',
  give_hint: 'Work with a hint', offer_check: 'Optional check suggested',
};
const topicNames = { loops: 'loops', lists: 'lists', strings: 'strings', functions: 'functions' };
export const defaultGoal = (topic) => Object.hasOwn(topicNames, topic) ? `Understand ${topicNames[topic]} in Python` : '';
export function learningGoal(value, topic) {
  return typeof value === 'string' && value.trim() && value.trim().length <= 500 ? value.trim() : defaultGoal(topic);
}
export function restoreAgent(value, goal) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join(',') !== 'action,concept,goal,source'
    || !Object.hasOwn(actionLabels, value.action) || !['model', 'scripted', 'mock'].includes(value.source)
    || value.goal !== goal || typeof value.concept !== 'string' || !value.concept.trim()
    || value.concept.length > 120) return null;
  return { goal, concept: value.concept.trim(), action: value.action, source: value.source };
}

export function mockDecision(reply, messages, topic, goal, previous) {
  const stuck = /^(i'm stuck|i am stuck|i don't know|give me a hint|hint)[.!?]*$/i.test(messages.at(-1).content.trim());
  return { goal, concept: previous?.concept || topicNames[topic],
    action: stuck ? 'give_hint' : reply.includes('?') ? 'ask_question' : 'explain', source: 'mock' };
}
