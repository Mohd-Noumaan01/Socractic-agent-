import { useState } from 'react';
import { progressSummary } from './practice.js';

export function LearningProgress({ notebook, onReset, onTopic }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const topics = progressSummary(notebook);
  const passed = topics.reduce((count, item) => count + item.passed, 0);
  return <section className="page-width learning-progress">
    <span className="eyebrow">EVIDENCE FROM YOUR PRACTICE</span><h1>Your learning progress.</h1>
    <p className="page-intro">See what you've discussed and how your optional checks went. A conversation is a starting point; a passed check records one demonstrated idea.</p>
    <div className="progress-totals"><span><strong>{topics.filter((item) => item.discussed).length}</strong> topics discussed</span>
      <span><strong>{passed} / {topics.reduce((count, item) => count + item.total, 0)}</strong> checks passed</span>
      <span><strong>{topics.reduce((count, item) => count + item.review.length, 0)}</strong> concepts to revisit</span></div>
    <div className="progress-grid">{topics.map((item) => <article className="progress-card" key={item.topic}>
      <h2>{item.name}</h2><p className="progress-status">{item.review.length ? 'Needs review' : item.passed === item.total ? 'Practice checks passed' : item.discussed ? 'Discussed' : 'Not started'}</p>
      <progress max={item.total} value={item.passed} aria-label={`${item.name} checks passed`} />
      <p>{item.passed} of {item.total} checks passed · {item.attempted} distinct checks attempted</p>
      {item.discussedConcepts.length > 0 && <><h3>Concepts discussed</h3><ul>{item.discussedConcepts.map((concept) => <li key={concept}>{concept}</li>)}</ul></>}
      {item.review.length > 0 && <><h3>Revisit next</h3><ul>{item.review.map((concept) => <li key={concept}>{concept}</li>)}</ul></>}
      <button className="secondary-button" onClick={() => onTopic(item.topic)}>Ask about {item.name.toLowerCase()}</button>
    </article>)}</div>
    <p className="privacy-note">Practice progress stays in this browser. Results are for learning, not verified grades or a claim of topic mastery. The latest answer to each check determines whether it needs review.</p>
    {confirmReset ? <div className="reset-progress"><span>Reset practice progress? Your chats will stay saved.</span>
      <button className="secondary-button" onClick={() => { onReset(); setConfirmReset(false); }}>Reset progress</button>
      <button className="secondary-button" onClick={() => setConfirmReset(false)}>Cancel</button></div>
      : <button className="secondary-button" onClick={() => setConfirmReset(true)}>Clear practice progress</button>}
  </section>;
}
