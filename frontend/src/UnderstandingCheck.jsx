import { useEffect, useRef, useState } from 'react';
import { answerCheck, requestChecks } from './tutor.js';

export function UnderstandingCheck({ topic, chatId, passedIds, onResult, onClose, onStage }) {
  const [items, setItems] = useState([]);
  const [question, setQuestion] = useState(null);
  const [choice, setChoice] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const operation = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true); setError('');
    requestChecks(topic, controller.signal).then((data) => {
      if (operation.current !== controller || controller.signal.aborted) return;
      const valid = data.checks.filter((item) => item.topic === topic && Array.isArray(item.choices));
      if (!valid.length) throw new Error('No practice check is available for this topic.');
      setItems(valid);
      setQuestion(valid.find((item) => !passedIds.includes(item.id)) || valid[0]);
      setChoice(''); setResult(null);
    }).catch(() => {
      if (!controller.signal.aborted) setError('The understanding check could not load. Please try again.');
    }).finally(() => {
      if (operation.current === controller) { operation.current = null; setBusy(false); }
    });
    return () => { controller.abort(); operation.current?.abort(); operation.current = null; };
  }, [topic, chatId, reload]);

  async function submit(event) {
    event.preventDefault();
    if (!choice || !question || result || operation.current) return;
    const controller = new AbortController();
    operation.current = controller; setBusy(true); setError('');
    try {
      const answer = await answerCheck(question.id, choice, controller.signal);
      if (operation.current !== controller || controller.signal.aborted) return;
      setResult(answer); onResult(answer); onStage(answer.stage);
    } catch {
      if (!controller.signal.aborted) setError('Your answer could not be checked. Your choice is kept; try again.');
    } finally {
      if (operation.current === controller) { operation.current = null; setBusy(false); }
    }
  }

  function next(retrySame = false) {
    if (busy) return;
    if (!retrySame) setQuestion(items[(items.findIndex((item) => item.id === question.id) + 1) % items.length]);
    setResult(null); setChoice(''); setError(''); onStage('understanding_check');
  }

  return <section className="understanding-panel" aria-labelledby="check-heading">
    <div className="check-header"><div><span className="eyebrow">OPTIONAL PRACTICE</span><h2 id="check-heading">Check your understanding</h2></div>
      <button className="secondary-button" type="button" onClick={onClose}>Close check</button></div>
    <p className="check-note">A short check for practice. You can close it and continue chatting at any time.</p>
    {error && <p role="alert" className="check-error">{error}</p>}
    {busy && !question && <p role="status">Loading a question…</p>}
    {!question && !busy && <button type="button" className="secondary-button" onClick={() => setReload((value) => value + 1)}>Retry loading</button>}
    {question && <form onSubmit={submit}>
      <fieldset disabled={busy || Boolean(result)}><legend>{question.prompt}</legend>
        {question.choices.map((item) => <label className="check-choice" key={item.id}>
          <input type="radio" name={`check-${question.id}`} value={item.id} checked={choice === item.id} onChange={() => setChoice(item.id)} />
          <span>{item.label}</span></label>)}
      </fieldset>
      {!result && <button className="primary-button" type="submit" disabled={busy || !choice}>{busy ? 'Checking…' : 'Check answer'}</button>}
      {result && <div className={`check-feedback ${result.correct ? 'correct' : 'review'}`} role="status">
        <strong>{result.correct ? 'Check passed' : 'A concept to revisit'}</strong><p>{result.feedback}</p>
        <div className="check-actions">{!result.correct && <button className="secondary-button" type="button" onClick={() => next(true)}>Try this check again</button>}
          <button className="secondary-button" type="button" onClick={() => next()}>Another check</button></div>
      </div>}
    </form>}
  </section>;
}
