import { gradeCheck, publicChecks } from './practice.js';

const allowed = new Set(['lookup_concept', 'select_check', 'grade_check', 'record_progress', 'finish_teaching']);
const sameFields = (value, expected) => value && Object.keys(value).sort().join(',') === Object.keys(expected).sort().join(',')
  && Object.entries(expected).every(([key, item]) => JSON.stringify(value[key]) === JSON.stringify(item));

export function validAgentResult(data, topic, practice = null) {
  const run = data?.run;
  if (!run || run.stop_reason !== 'completed' || !Number.isInteger(run.model_calls) || run.model_calls < 0 || run.model_calls > 4
    || (data.agent?.source === 'model' ? run.model_calls < 1 : run.model_calls !== 0)
    || !Array.isArray(run.tools_used) || !run.tools_used.every((name) => allowed.has(name))
    || run.tools_used.length < 1 || run.tools_used.length > 6 || run.tool_calls !== run.tools_used.length
    || run.tools_used.at(-1) !== 'finish_teaching' || !Array.isArray(data.progress_events)) return false;
  const used = new Set(run.tools_used);
  if (practice?.intent === 'select') {
    const expected = publicChecks(topic).find((item) => item.id === data.check?.id);
    return used.has('select_check') && !used.has('grade_check') && !used.has('record_progress')
      && data.agent.action === 'offer_check' && Boolean(expected) && sameFields(data.check, expected)
      && !data.assessment_result && data.progress_events.length === 0;
  }
  if (practice?.intent === 'submit') {
    let checked;
    try { checked = gradeCheck(practice.check_id, practice.choice_id); } catch { return false; }
    const event = { check_id: checked.check_id, choice_id: checked.choice_id, correct: checked.correct, topic: checked.topic };
    return checked.topic === topic && !data.check && used.has('grade_check') && used.has('record_progress') && !used.has('select_check')
      && sameFields(data.assessment_result, checked) && data.progress_events.length === 1
      && sameFields(data.progress_events[0], event);
  }
  return !data.check && !data.assessment_result && data.progress_events.length === 0
    && !used.has('grade_check') && !used.has('record_progress') && !used.has('select_check');
}
