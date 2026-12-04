import { useEffect, useRef, useState } from 'react';
import { isMock, requestReply, starterQuestion, TutorSetupError } from './tutor.js';

function Welcome({ disabled, onStart }) {
  return (
    <section className="welcome" aria-labelledby="welcome-heading">
      <div className="welcome-content">
        <span className="welcome-icon" aria-hidden="true">{'{ }'}</span>
        <h2 id="welcome-heading">Let’s practice Python.</h2>
        <p>Share a question or some code. I’ll help you work it out one question at a time.</p>
      </div>
      <div className="example">
        <div className="example-label">Starter exercise <code>range()</code></div>
        <pre aria-label="Example Python code"><code><span>for</span> number <span>in</span> <b>range</b>(<i>1</i>, <i>5</i>):
{'\n'}    <b>print</b>(number)</code></pre>
        <button className="example-button" type="button" disabled={disabled} onClick={onStart}>
          {starterQuestion}
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </section>
  );
}

function MessageContent({ content }) {
  const parts = content.split(/(```[\s\S]*?```|`[^`\r\n]+`)/g);
  const indented = parts.length === 1 && /\n[ \t]+\S/.test(content);
  return (
    <div className={indented ? 'message-content pasted-code' : 'message-content'}>
      {parts.map((part, index) => {
        if (index % 2 === 0) return part;
        if (part.startsWith('```')) {
          const code = part.slice(3, -3).replace(/^(?:[\w+-]+)?\r?\n/, '');
          return <pre key={index}><code>{code}</code></pre>;
        }
        return <code key={index}>{part.slice(1, -1)}</code>;
      })}
    </div>
  );
}

function Message({ role, content }) {
  const tutor = role === 'assistant';
  return (
    <li className={tutor ? 'message message-tutor' : 'message message-user'}>
      <span className="message-avatar" aria-hidden="true">{tutor ? 'Py' : 'Y'}</span>
      <div className="message-body">
        <div className="message-name">{tutor ? 'Python tutor' : 'You'}</div>
        <MessageContent content={content} />
      </div>
    </li>
  );
}

export default function App() {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(null);
  const textarea = useRef(null);
  const conversation = useRef(null);

  useEffect(() => {
    if (conversation.current) {
      conversation.current.scrollTop = conversation.current.scrollHeight;
    }
  }, [messages, pending]);

  useEffect(() => () => request.current?.abort(), []);

  const focusInput = () => requestAnimationFrame(() => textarea.current?.focus());

  function newChat() {
    request.current?.abort();
    request.current = null;
    setMessages([]);
    setPending(false);
    setDraft('');
    setError('');
    focusInput();
  }

  async function sendMessage(value) {
    if (!value.trim() || request.current) return;

    const controller = new AbortController();
    request.current = controller;
    const nextMessages = [...messages, { role: 'user', content: value }];
    setDraft(value);
    setPending(true);
    setError('');

    try {
      const reply = await requestReply(nextMessages, controller.signal);
      if (request.current !== controller) return;
      setMessages([...nextMessages, { role: 'assistant', content: reply }]);
      setDraft('');
    } catch (error) {
      if (request.current !== controller) return;
      setError(error instanceof TutorSetupError
        ? error.message
        : 'The tutor couldn’t reply. Your draft is saved.');
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
        focusInput();
      }
    }
  }

  function submit(event) {
    event.preventDefault();
    sendMessage(draft);
  }

  function handleComposerKey(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form.requestSubmit();
    }
  }

  return (
    <div className="app">
      <aside className="sidebar" aria-label="Tutor workspace">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">Py</span>
          <div><strong>Socratic Tutor</strong><span>Python practice</span></div>
        </div>
        <button className="new-chat" type="button" onClick={newChat}>
          <span aria-hidden="true">+</span> New Chat
        </button>
        <div className="lesson">
          <span className="lesson-label">Practice topic</span>
          <span className="lesson-name"><code>range()</code> and loops</span>
        </div>
        <p className="sidebar-note">Your conversation resets when you refresh the page.</p>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1>Python Socratic Tutor</h1>
            <p>Learn Python through guided questions.</p>
          </div>
          {isMock && <span className="mode">Mock mode</span>}
        </header>

        <div className="chat-scroll" ref={conversation}>
          <div className="chat-width">
            {messages.length === 0 && (
              <Welcome disabled={pending} onStart={() => sendMessage(starterQuestion)} />
            )}
            <ol className="transcript" role="log" aria-label="Conversation">
              {messages.map(({ role, content }, index) => (
                <Message key={index} role={role} content={content} />
              ))}
            </ol>
            {pending && <p className="typing" role="status">Tutor is thinking…</p>}
          </div>
        </div>

        <div className="composer-area">
          <form className="composer chat-width" onSubmit={submit}>
            {error && (
              <div className="composer-error">
                <p role="alert">{error}</p>
                <button className="retry" type="submit" disabled={pending || !draft.trim()}>
                  Retry
                </button>
              </div>
            )}
            <label className="sr-only" htmlFor="student-message">Your Python question or code</label>
            <div className="composer-box">
              <textarea
                id="student-message"
                ref={textarea}
                rows="2"
                value={draft}
                disabled={pending}
                placeholder="Ask about Python or paste your code…"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleComposerKey}
              />
              <button className="send" type="submit" disabled={pending || !draft.trim()}>Send</button>
            </div>
            <p className="composer-hint"><kbd>Enter</kbd> to send <span>·</span> <kbd>Shift + Enter</kbd> for a new line</p>
          </form>
        </div>
      </main>
    </div>
  );
}
