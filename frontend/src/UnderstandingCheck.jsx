import { useEffect, useRef, useState } from 'react';

export function UnderstandingCheck({ topic, chatId, passedIds, loadCheck, submitCheck, onClose, onStage }) {
  const [question, setQuestion] = useState(null);
  const [choice, setChoice] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [avoidIds, setAvoidIds] = useState(passedIds);
  const [guidance, setGuidance] = useState('');
  const [reload, setReload] = useState(0);
  const operation = useRef(null);
  const retryDelay = error?.retryAt ? Math.max(0, Math.ceil((error.retryAt - now) / 1000)) : 0;
  const reportError = (failure, fallback) => setError({ message: failure?.message || fallback,
    retryable: failure?.retryable !== false, retryAt: failure?.retryAfter ? Date.now() + failure.retryAfter * 1000 : 0 });

  useEffect(() => {
    if (!error?.retryAt) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [error]);

  useEffect(() => {
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true); setError(null); setQuestion(null); setResult(null); setGuidance('');
    loadCheck(avoidIds, controller.signal).then((data) => {
      if (operation.current !== controller || controller.signal.aborted) return;
      const valid = data.checks.filter((item) => item.topic === topic && Array.isArray(item.choices));
      if (!valid.length) throw new Error('No practice check is available for this topic.');
      setQuestion(valid[0]); setGuidance(data.reply || '');
      setChoice(''); setResult(null);
    }).catch((failure) => {
      if (!controller.signal.aborted && failure?.name !== 'AbortError') reportError(failure, 'The understanding check could not load. Please try again.');
    }).finally(() => {
      if (operation.current === controller) { operation.current = null; setBusy(false); }
    });
    return () => { controller.abort(); operation.current?.abort(); operation.current = null; };
  }, [topic, chatId, reload]);

  async function submit(event) {
    event.preventDefault();
    if (!choice || !question || result || operation.current || retryDelay > 0 || error?.retryable === false) return;
    const controller = new AbortController();
    operation.current = controller; setBusy(true); setError(null);
    try {
      const answer = await submitCheck(question.id, choice, controller.signal);
      if (operation.current !== controller || controller.signal.aborted) return;
      setResult(answer); onStage(answer.stage);
    } catch (failure) {
      if (!controller.signal.aborted && failure?.name !== 'AbortError') reportError(failure, 'Your answer could not be checked. Your choice is kept; try again.');
    } finally {
      if (operation.current === controller) { operation.current = null; setBusy(false); }
    }
  }

  function next(retrySame = false) {
    if (busy) return;
    if (!retrySame) { setAvoidIds([...new Set([...passedIds, question.id])]); setReload((value) => value + 1); }
    setResult(null); setChoice(''); setError(null); onStage('understanding_check');
  }

  return <section className="understanding-panel" aria-labelledby="check-heading">
    <div className="check-header"><div><span className="eyebrow">OPTIONAL PRACTICE</span><h2 id="check-heading">Check your understanding</h2></div>
      <button className="secondary-button" type="button" onClick={onClose}>Close check</button></div>
    <p className="check-note">A short check for practice. You can close it and continue chatting at any time.</p>
    {guidance && <p className="check-note">{guidance}</p>}
    {error && <p role="alert" className="check-error">{error.message}{retryDelay > 0 ? ` Retry in ${retryDelay}s.` : ''}</p>}
    {busy && !question && <p role="status">Loading a question…</p>}
    {!question && !busy && error?.retryable !== false && <button type="button" className="secondary-button" disabled={retryDelay > 0} onClick={() => setReload((value) => value + 1)}>Retry loading</button>}
    {question && <form onSubmit={submit}>
      <fieldset disabled={busy || Boolean(result)}><legend>{question.prompt}</legend>
        {question.choices.map((item) => <label className="check-choice" key={item.id}>
          <input type="radio" name={`check-${question.id}`} value={item.id} checked={choice === item.id} onChange={() => setChoice(item.id)} />
          <span>{item.label}</span></label>)}
      </fieldset>
      {!result && <button className="primary-button" type="submit" disabled={busy || !choice || retryDelay > 0 || error?.retryable === false}>{busy ? 'Checking…' : 'Check answer'}</button>}
      {result && <div className={`check-feedback ${result.correct ? 'correct' : 'review'}`} role="status">
        <strong>{result.correct ? 'Check passed' : 'A concept to revisit'}</strong><p>{result.feedback}</p>
        {result.tutor_reply && result.tutor_reply !== result.feedback && <p className="tutor-guidance">{result.tutor_reply}</p>}
        <div className="check-actions">{!result.correct && <button className="secondary-button" type="button" onClick={() => next(true)}>Try this check again</button>}
          <button className="secondary-button" type="button" onClick={() => next()}>Another check</button></div>
      </div>}
    </form>}
  </section>;
}
