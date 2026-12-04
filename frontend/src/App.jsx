import { useEffect, useRef, useState } from 'react';
import { isMock, requestReadiness, requestReply, TutorRequestError } from './tutor.js';
import { exercises } from './learning.js';
import { topicOverviews } from './topics.js';
import { difficultyLevels } from './difficulty.js';
import { chatTitle, deleteChat, hasContent, loadNotebook, openChat, saveNotebook, startChat, updateActive } from './history.js';

function TopicOverview({ exercise }) {
  const overview = topicOverviews[exercise.id];
  return (
    <section className="topic-overview" aria-labelledby="overview-heading">
      <span className="overview-label">Topic overview</span>
      <h2 id="overview-heading">{exercise.topic}</h2>
      <p className="overview-intro">{overview.description}</p>
      <div className="overview-section">
        <h3>When is it useful?</h3>
        <p>{overview.purpose}</p>
      </div>
      <div className="overview-section">
        <h3>Key ideas</h3>
        <ul className="overview-ideas">
          {overview.ideas.map(({ title, detail }) => (
            <li key={title}><h4>{title}</h4><p>{detail}</p></li>
          ))}
        </ul>
      </div>
      <aside className="overview-takeaway" aria-label="Main takeaway">
        <strong>Remember</strong><p>{overview.takeaway}</p>
      </aside>
      <p className="overview-next">Have a question about {exercise.topic.toLowerCase()}? Ask below, and we can work through it together.</p>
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
  const [initial] = useState(() => loadNotebook());
  const [notebook, setNotebook] = useState(initial.notebook);
  const active = notebook.conversations.find(({ id }) => id === notebook.activeId);
  const { exerciseId, difficulty, messages, draft } = active;
  const selectedLevel = difficultyLevels.find(({ id }) => id === difficulty);
  const exercise = exercises.find(({ id }) => id === exerciseId);
  const [saveWarning, setSaveWarning] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const setDraft = (value) => setNotebook((current) => updateActive(current, { draft: value }));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [connectionVersion, setConnectionVersion] = useState(0);
  const [connection, setConnection] = useState({ status: isMock ? 'ready' : 'checking', mode: isMock ? 'mock' : null });
  const retryDelay = error?.retryAt ? Math.max(0, Math.ceil((error.retryAt - now) / 1000)) : 0;
  const connectionLabel = connection.status === 'checking' ? 'Checking tutor…'
    : connection.status === 'offline' ? 'Tutor offline'
    : connection.status === 'setup' ? 'Tutor setup needed'
    : connection.mode === 'live' ? 'Live tutor'
    : connection.mode === 'scripted' ? 'Scripted practice' : 'Mock practice';
  const request = useRef(null);
  const textarea = useRef(null);
  const conversation = useRef(null);

  useEffect(() => {
    if (isMock) return;
    const controller = new AbortController();
    setConnection({ status: 'checking', mode: null });
    requestReadiness(controller.signal).then((result) => {
      if (!controller.signal.aborted) setConnection({ status: result.ready ? 'ready' : 'setup', mode: result.mode });
    }).catch(() => {
      if (!controller.signal.aborted) setConnection({ status: 'offline', mode: null });
    });
    return () => controller.abort();
  }, [connectionVersion]);

  useEffect(() => {
    setNow(Date.now());
    if (!error?.retryAt) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= error.retryAt) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [error]);

  useEffect(() => {
    if (initial.canPersist) setSaveWarning(saveNotebook(notebook));
  }, [notebook, initial.canPersist]);

  useEffect(() => {
    if (conversation.current) {
      conversation.current.scrollTop = messages.length === 0 && !pending ? 0 : conversation.current.scrollHeight;
    }
  }, [messages, pending, notebook.activeId]);

  useEffect(() => () => request.current?.abort(), []);

  const focusInput = () => requestAnimationFrame(() => textarea.current?.focus());

  function cancelReply() {
    request.current?.abort();
    request.current = null;
    setPending(false);
    setError(null);
    setDeleteId(null);
    focusInput();
  }

  function newChat() {
    cancelReply();
    setNotebook((current) => startChat(current, exerciseId));
  }

  function changeTopic(event) {
    cancelReply();
    const topic = event.target.value;
    setNotebook((current) => startChat(current, topic));
  }

  function changeDifficulty(event) {
    cancelReply();
    const nextLevel = event.target.value;
    setNotebook((current) => updateActive(current, { difficulty: nextLevel }));
  }

  function reopenChat(id) {
    if (id === notebook.activeId) return;
    cancelReply();
    setNotebook((current) => openChat(current, id));
  }

  function removeChat(id) {
    if (id === notebook.activeId) cancelReply();
    setNotebook((current) => deleteChat(current, id));
    setDeleteId(null);
  }

  async function sendMessage(value) {
    if (!value.trim() || request.current || (error?.retryAt || 0) > Date.now()) return;

    const controller = new AbortController();
    request.current = controller;
    const nextMessages = [...messages, { role: 'user', content: value }];
    setDraft(value);
    setPending(true);
    setError(null);

    try {
      const reply = await requestReply(nextMessages, controller.signal, difficulty);
      if (request.current !== controller) return;
      setNotebook((current) => updateActive(current, {
        messages: [...nextMessages, { role: 'assistant', content: reply }], draft: '',
      }));
    } catch (error) {
      if (request.current !== controller) return;
      const failure = error instanceof TutorRequestError ? error
        : new TutorRequestError('The tutor could not reply. Please retry.');
      setError({ message: failure.message, retryable: failure.retryable,
        retryAt: failure.retryAfter ? Date.now() + failure.retryAfter * 1000 : 0 });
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
          <span className="lesson-label">Selected topic</span>
          <span className="lesson-name">{exercise.topic}</span>
        </div>
        <details className="chat-history" open>
          <summary>Saved chats ({notebook.conversations.filter(hasContent).length})</summary>
          <ul className="history-list">
            {[...notebook.conversations].filter(hasContent).sort((a, b) => b.updatedAt - a.updatedAt).map((chat) => (
              <li key={chat.id} className={chat.id === notebook.activeId ? 'history-row active' : 'history-row'}>
                <button className="history-open" type="button" aria-current={chat.id === notebook.activeId ? 'true' : undefined}
                  onClick={() => reopenChat(chat.id)} title={chatTitle(chat)}>
                  <span>{chatTitle(chat)}</span>
                  <small>{exercises.find(({ id }) => id === chat.exerciseId).topic} · {difficultyLevels.find(({ id }) => id === chat.difficulty).label}</small>
                </button>
                {deleteId === chat.id ? (
                  <div className="history-confirm">
                    <span>Delete this chat?</span>
                    <button type="button" onClick={() => removeChat(chat.id)}>Delete</button>
                    <button type="button" onClick={() => setDeleteId(null)}>Cancel</button>
                  </div>
                ) : (
                  <button className="history-delete" type="button" aria-label={`Delete chat: ${chatTitle(chat)}`}
                    onClick={() => setDeleteId(chat.id)}>Delete</button>
                )}
              </li>
            ))}
          </ul>
          {!notebook.conversations.some(hasContent) && <p className="history-empty">Start a conversation to save it here.</p>}
        </details>
        <p className="sidebar-note">Chats and drafts are saved in this browser. Anyone using this browser profile can reopen them.</p>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1>Python Socratic Tutor</h1>
            <p>Learn Python through guided questions.</p>
            <div className="topic-picker">
              <label htmlFor="practice-topic">Topic</label>
              <select id="practice-topic" value={exerciseId} onChange={changeTopic} aria-describedby="topic-change-note">
                {exercises.map(({ id, topic }) => <option key={id} value={id}>{topic}</option>)}
              </select>
              <label htmlFor="difficulty-level">Level</label>
              <select id="difficulty-level" value={difficulty} onChange={changeDifficulty} aria-describedby="difficulty-help">
                {difficultyLevels.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
            <p id="difficulty-help" className="topic-note">{selectedLevel.description} Changes apply to the next reply.</p>
            <p id="topic-change-note" className="topic-note">Changing topic starts a new chat. Previous chats stay in history.</p>
          </div>
          <div className="connection-controls">
            <span className={`mode connection-${connection.status}`} role="status">{connectionLabel}</span>
            {!isMock && <button className="check-connection" type="button"
              disabled={connection.status === 'checking'} onClick={() => setConnectionVersion((value) => value + 1)}>
              Check connection
            </button>}
          </div>
        </header>

        <div className="chat-scroll" ref={conversation}>
          <div className="chat-width">
            {messages.length === 0 && (
              <TopicOverview exercise={exercise} />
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
            {(saveWarning || initial.warning) && <p className="storage-warning" role="status">{saveWarning || initial.warning}</p>}
            {messages.length > 0 && (
              <div className="hint-toolbar">
                <button className="hint-button" type="button" disabled={pending || retryDelay > 0 || Boolean(draft.trim())}
                  onClick={() => sendMessage("I'm stuck.")}>
                  Need a hint?
                </button>
                <span>{draft.trim() ? 'Send or clear your draft to request a hint.' : 'Ask again for a more specific hint.'}</span>
              </div>
            )}
            {error && (
              <div className="composer-error">
                <p role="alert">{error.message}</p>
                {error.retryable && <button className="retry" type="submit" disabled={pending || retryDelay > 0 || !draft.trim()}>
                  {retryDelay > 0 ? `Retry in ${retryDelay}s` : 'Retry'}
                </button>}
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
                placeholder={`Ask about ${exercise.topic.toLowerCase()} or paste your code…`}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleComposerKey}
              />
              <button className="send" type="submit" disabled={pending || retryDelay > 0 || !draft.trim()}>Send</button>
            </div>
            <p className="composer-hint"><kbd>Enter</kbd> to send <span>·</span> <kbd>Shift + Enter</kbd> for a new line</p>
          </form>
        </div>
      </main>
    </div>
  );
}
