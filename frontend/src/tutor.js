import { practiceReply } from './learning.js';
import { getReadiness, postChat, requestPractice } from './api.js';
import { gradeCheck, publicChecks, teachingState } from './practice.js';
import { mockDecision } from './agent.js';
export { TutorRequestError } from './api.js';

export const isMock = import.meta.env.VITE_CHAT_MODE === 'mock';
// Vite proxies local requests; a production build uses its serving backend.
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL?.trim() || '').replace(/\/+$/, '');

export function requestReadiness(signal) {
  return getReadiness(apiBaseUrl, signal);
}

export async function requestReply(messages, signal, difficulty = 'easy', topic = null, assessment = null, learningGoal = null, previousAgent = null, practice = null) {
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
    let reply = practiceReply(messages, difficulty, topic);
    const teaching = topic ? teachingState(messages, topic, assessment) : null;
    const agent = learningGoal ? mockDecision(reply, messages, topic, learningGoal, previousAgent) : null;
    let check;
    let checked;
    const tools = [];
    if (practice?.intent === 'select') {
      const items = publicChecks(topic);
      check = items.find((item) => !practice.avoid_ids?.includes(item.id)) || items[0];
      reply = 'Here is an optional check. Choose an answer, or close it to keep chatting.';
      Object.assign(agent, { action: 'offer_check', concept: check.concept });
      tools.push('select_check');
    } else if (practice?.intent === 'submit') {
      checked = gradeCheck(practice.check_id, practice.choice_id);
      reply = checked.feedback;
      Object.assign(agent, { action: 'explain', concept: checked.concept });
      tools.push('grade_check', 'record_progress');
    }
    if (agent && teaching) teaching.stage = agent.action === 'give_hint' ? 'hint'
      : agent.action === 'explain' && messages.length === 1 ? 'introduction' : 'clarification';
    if (checked) Object.assign(teaching, { stage: checked.stage, concept_id: checked.check_id });
    return { reply, teaching, ...(agent ? { agent } : {}), ...(check ? { check } : {}), ...(checked ? { assessment_result: checked } : {}),
      progress_events: checked ? [{ check_id: checked.check_id, choice_id: checked.choice_id, correct: checked.correct, topic: checked.topic }] : [],
      run: { model_calls: 0, tool_calls: tools.length + 1, tools_used: [...tools, 'finish_teaching'], stop_reason: 'completed' } };
  }
  return postChat(apiBaseUrl, messages, signal, { difficulty, topic, assessment, learningGoal, previousAgent,
    agentMode: learningGoal ? 'tools' : 'guided', practice, withMetadata: true });
}

export async function requestChecks(topic, signal) {
  if (isMock) return { checks: publicChecks(topic) };
  return requestPractice(apiBaseUrl, topic, null, signal);
}

export async function answerCheck(checkId, choiceId, signal) {
  if (isMock) return gradeCheck(checkId, choiceId);
  return requestPractice(apiBaseUrl, null, { check_id: checkId, choice_id: choiceId }, signal);
}
