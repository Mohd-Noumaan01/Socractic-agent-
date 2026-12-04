import catalog from '../../demo/checks.json' with { type: 'json' };

export const checkCatalog = catalog;
export const stageLabels = { introduction: 'Introduction', clarification: 'Clarifying', hint: 'Hint',
  understanding_check: 'Understanding check', confirmation: 'Confirmation' };
export const topicNames = { loops: 'Loops', lists: 'Lists', strings: 'Strings', functions: 'Functions' };
const normalize = (text) => text.toLowerCase().replaceAll('\u2019', "'").trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
const stuck = new Set(["i'm stuck", 'i am stuck', "i don't know", 'give me a hint', 'hint']);

export function publicChecks(topic) {
  return catalog.filter((item) => item.topic === topic).map(({ id, topic, concept, prompt, choices }) => ({ id, topic, concept, prompt, choices }));
}

export function gradeCheck(checkId, choiceId) {
  const item = catalog.find(({ id }) => id === checkId);
  if (!item || !item.choices.some(({ id }) => id === choiceId)) throw new Error('Unknown check or answer.');
  const correct = item.answer === choiceId;
  return { check_id: item.id, topic: item.topic, concept: item.concept, choice_id: choiceId, correct,
    feedback: correct ? item.correctFeedback : item.incorrectFeedback, stage: correct ? 'confirmation' : 'clarification' };
}

export function teachingState(messages, topic, assessment = null) {
  const text = normalize(messages.at(-1).content);
  const result = assessment ? gradeCheck(assessment.check_id, assessment.choice_id) : null;
  const concept = catalog.find((item) => item.topic === topic && item.keywords.some((word) => text.includes(word)));
  const hintCount = messages.filter(({ role, content }) => role === 'user' && stuck.has(normalize(content))).length;
  const stage = stuck.has(text) ? 'hint' : messages.length === 1 ? 'introduction'
    : result?.correct && ['thanks', 'thank you', 'got it', 'okay', 'ok', 'yes'].includes(text) ? 'confirmation' : 'clarification';
  return { topic, stage, hint_count: hintCount, concept_id: concept?.id || result?.check_id || null };
}

export const emptyLearning = () => ({ discussedTopics: [], discussedConcepts: [], checks: {} });

export function restoreLearning(value) {
  const learning = emptyLearning();
  if (!value || typeof value !== 'object') return learning;
  learning.discussedTopics = [...new Set((Array.isArray(value.discussedTopics) ? value.discussedTopics : []).filter((topic) => typeof topic === 'string' && Object.hasOwn(topicNames, topic)))];
  learning.discussedConcepts = [...new Set((Array.isArray(value.discussedConcepts) ? value.discussedConcepts : []).filter((id) => catalog.some((item) => item.id === id)))];
  for (const item of catalog) {
    const saved = value.checks?.[item.id];
    if (!saved || !item.choices.some(({ id }) => id === saved.choiceId) || !Number.isInteger(saved.attempts)
      || saved.attempts < 1 || !Number.isFinite(saved.checkedAt)) continue;
    learning.checks[item.id] = { choiceId: saved.choiceId, attempts: saved.attempts, checkedAt: saved.checkedAt };
  }
  return learning;
}

export function restoreTeaching(value, topic) {
  if (!value || value.topic !== topic || typeof value.stage !== 'string' || !Object.hasOwn(stageLabels, value.stage)
    || !Number.isInteger(value.hint_count) || value.hint_count < 0) return null;
  return { topic, stage: value.stage, hint_count: value.hint_count,
    concept_id: catalog.some((item) => item.id === value.concept_id && item.topic === topic) ? value.concept_id : null };
}

export function restoreAssessment(value, topic) {
  try {
    const result = gradeCheck(value.check_id, value.choice_id);
    return result.topic === topic ? { check_id: value.check_id, choice_id: value.choice_id } : null;
  } catch { return null; }
}

export function progressSummary(notebook) {
  const learning = restoreLearning(notebook.learning);
  return Object.entries(topicNames).map(([topic, name]) => {
    const items = catalog.filter((item) => item.topic === topic);
    const attempted = items.filter((item) => learning.checks[item.id]);
    const passed = attempted.filter((item) => gradeCheck(item.id, learning.checks[item.id].choiceId).correct);
    const review = attempted.filter((item) => !gradeCheck(item.id, learning.checks[item.id].choiceId).correct);
    return { topic, name, total: items.length, passed: passed.length, passedIds: passed.map((item) => item.id), attempted: attempted.length,
      discussed: learning.discussedTopics.includes(topic), review: review.map((item) => item.concept),
      discussedConcepts: items.filter((item) => learning.discussedConcepts.includes(item.id)).map((item) => item.concept) };
  });
}

export function recordDiscussion(notebook, topic, teaching) {
  const learning = restoreLearning(notebook.learning);
  learning.discussedTopics = [...new Set([...learning.discussedTopics, topic])];
  if (teaching?.concept_id && catalog.some((item) => item.id === teaching.concept_id && item.topic === topic)) {
    learning.discussedConcepts = [...new Set([...learning.discussedConcepts, teaching.concept_id])];
  }
  return { ...notebook, learning };
}

export function recordCheck(notebook, result, chatId) {
  if (notebook.activeId !== chatId) return notebook;
  const active = notebook.conversations.find(({ id }) => id === chatId);
  let verified;
  try { verified = gradeCheck(result.check_id, result.choice_id); } catch { return notebook; }
  if (verified.topic !== active.exerciseId || verified.correct !== result.correct) return notebook;
  const learning = restoreLearning(notebook.learning);
  learning.checks[result.check_id] = { choiceId: result.choice_id,
    attempts: (learning.checks[result.check_id]?.attempts || 0) + 1, checkedAt: Date.now() };
  return { ...notebook, learning, conversations: notebook.conversations.map((chat) => chat.id !== chatId ? chat : {
    ...chat, updatedAt: Date.now(), lastAssessment: { check_id: result.check_id, choice_id: result.choice_id },
    teaching: { topic: verified.topic, stage: verified.stage, hint_count: chat.teaching?.hint_count || 0, concept_id: result.check_id },
  }) };
}
