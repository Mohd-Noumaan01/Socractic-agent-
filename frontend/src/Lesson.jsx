import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';

const tokenPatterns = /(#.*$|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\b(?:for|in|def|return|if|else|while|None|True|False)\b|\b\d+(?:\.\d+)?\b)/g;

function PythonLine({ line }) {
  return line.split(tokenPatterns).map((token, index) => {
    if (index % 2 === 0) return token;
    const first = token[0];
    const kind = first === '#' ? 'comment' : first === '"' || first === "'" || /\d/.test(first) ? 'literal' : 'keyword';
    return <span key={index} className={'python-' + kind}>{token}</span>;
  });
}

export function CodeBlock({ code, language = 'Python' }) {
  const [copyState, setCopyState] = useState(null);
  const [overflow, setOverflow] = useState(false);
  const viewport = useRef(null);
  const lines = code.split(/\r?\n/);
  const copyStatus = copyState?.code === code ? copyState.message : '';

  useEffect(() => {
    const element = viewport.current;
    const measure = () => setOverflow(element.scrollWidth > element.clientWidth + 1);
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(element);
    return () => observer.disconnect();
  }, [code]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState({ code, message: 'Copied' });
    } catch {
      setCopyState({ code, message: 'Copy unavailable. Select the code to copy it manually.' });
    }
  }

  return <figure className="code-block">
    <figcaption><span className="code-language"><Icon name="code" size={16} />{language}</span>
      <button className="code-copy" type="button" onClick={copyCode}>Copy code</button>
    </figcaption>
    <pre ref={viewport} tabIndex={overflow ? 0 : undefined} aria-label={language + (overflow ? ' code, scroll horizontally to read long lines' : ' code')}><code>{lines.map((line, index) =>
      <span className="code-line" key={index}><span className="code-line-number" aria-hidden="true">{index + 1}</span><span>{language === 'Python' ? <PythonLine line={line} /> : line}</span>{index < lines.length - 1 ? '\n' : ''}</span>
    )}</code></pre>
    {overflow && <p className="code-overflow"><Icon name="chevron" size={13} /> Scroll horizontally for long lines</p>}
    {copyStatus && <p className="copy-status" role="status">{copyStatus}</p>}
  </figure>;
}

export function MessageContent({ content }) {
  const parts = content.split(/(\x60\x60\x60[\s\S]*?\x60\x60\x60|\x60[^\x60\r\n]+\x60)/g);
  const indented = parts.length === 1 && /^[^\n]+\n[ \t]+\S/.test(content) && /[:=()]|\breturn\b/.test(content);
  if (indented) return <div className="message-content"><CodeBlock code={content} /></div>;
  return <div className="message-content">{parts.map((part, index) => {
    if (index % 2 === 0) return part;
    if (part.startsWith('\x60\x60\x60')) {
      const body = part.slice(3, -3);
      const header = /^([\w+-]*)\r?\n/.exec(body);
      const language = !header?.[1] || /^(py|python)$/i.test(header[1]) ? 'Python' : header[1];
      return <CodeBlock key={index} code={(header ? body.slice(header[0].length) : body).replace(/\r?\n$/, '')} language={language} />;
    }
    return <code key={index}>{part.slice(1, -1)}</code>;
  })}</div>;
}

const predictions = {
  loops: 'Which numbers will Python print?',
  lists: 'Which color is at index 1?',
  strings: 'What will print(word) show?',
  functions: 'What value will the outer print receive?',
};

export function ExerciseReference({ exercise, children }) {
  return <div className="exercise-reference">
    <h2>{exercise.title}</h2>
    <CodeBlock code={exercise.code} />
    <p>{predictions[exercise.id]}</p>
    {children}
  </div>;
}

export function TranscriptTurn({ role, content, hint = 0, hintRequest = false, state, fresh = false, children }) {
  const tutor = role === 'assistant';
  const classes = ['message', 'message-' + role, hint && 'message-hint', hintRequest && 'message-hint-request',
    state && 'message-' + state, fresh && 'message-fresh'].filter(Boolean);
  return <li className={classes.join(' ')}>
    <div className="message-name"><span className="turn-icon"><Icon name={hint ? 'bulb' : tutor ? 'chat' : 'code'} size={16} /></span>
      <strong>{tutor ? 'Socratic tutor' : 'You'}</strong>{hint > 0 && <span className="turn-hint">Hint {hint}</span>}
    </div>
    <MessageContent content={content} />
    {children}
  </li>;
}
