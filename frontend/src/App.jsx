import { useEffect, useRef, useState } from 'react';
import { isMock, requestReadiness, requestReply, TutorRequestError } from './tutor.js';
import { exercises } from './learning.js';
import { topicOverviews } from './topics.js';
import { difficultyLevels } from './difficulty.js';
import { chatTitle, deleteChat, exportConversation, hasContent, loadNotebook, openChat, renameChat, saveNotebook, startChat, updateActive } from './history.js';
import { chatHref, readRoute } from './routes.js';
import { Icon, Orb } from './Icons.jsx';
import { emptyLearning, progressSummary, recordCheck, recordDiscussion, restoreTeaching, stageLabels } from './practice.js';
import { UnderstandingCheck } from './UnderstandingCheck.jsx';
import { LearningProgress } from './LearningProgress.jsx';
import { actionLabels, learningGoal, restoreAgent } from './agent.js';
import { validAgentResult } from './agent-results.js';

const topicIcons = { loops: 'loop', lists: 'list', strings: 'text', functions: 'function' };
const topicTags = { loops: 'One step, then another.', lists: 'Make room for more.', strings: 'A way with words.', functions: 'Small pieces. Big ideas.' };

function CodeBlock({ code }) {
  const [status, setStatus] = useState('');
  useEffect(() => setStatus(''), [code]);
  async function copy() {
    try { await navigator.clipboard.writeText(code); setStatus('Copied'); }
    catch { setStatus('Copy unavailable. Select the code to copy it manually.'); }
  }
  return <div className="code-block"><div className="code-toolbar"><span>Python code</span><button type="button" onClick={copy}>Copy code</button></div>
    <pre><code>{code}</code></pre>{status && <p className="copy-status" role="status">{status}</p>}</div>;
}

function MessageContent({ content }) {
  const parts = content.split(/(```[\s\S]*?```|`[^`\r\n]+`)/g);
  const indented = parts.length === 1 && /\n[ \t]+\S/.test(content);
  return <div className={indented ? 'message-content pasted-code' : 'message-content'}>{parts.map((part, index) => {
    if (index % 2 === 0) return part;
    if (part.startsWith('```')) return <CodeBlock key={index} code={part.slice(3, -3).replace(/^(?:[\w+-]+)?\r?\n/, '')} />;
    return <code key={index}>{part.slice(1, -1)}</code>;
  })}</div>;
}

function TopicOverview({ exercise, onStart }) {
  const overview = topicOverviews[exercise.id];
  return <section className="topic-overview page-width">
    <a className="eyebrow back-link" href="#/topics">ALL PYTHON TOPICS</a>
    <div className="topic-symbol"><Icon name={topicIcons[exercise.id]} size={30} /></div>
    <h1>{exercise.topic}</h1><p className="page-intro">{overview.description}</p>
    <section className="overview-section"><h2>When is it useful?</h2><p>{overview.purpose}</p></section>
    <section className="overview-section"><h2>The ideas to get you started</h2><div className="idea-grid">{overview.ideas.map(({ title, detail }) => <article key={title}><Icon name="sparkle" /><h3>{title}</h3><p>{detail}</p></article>)}</div></section>
    <aside className="overview-takeaway"><Icon name="bulb" /><div><strong>A little thing to remember</strong><p>{overview.takeaway}</p></div></aside>
    <button className="primary-button" onClick={() => onStart(exercise.id)}><Icon name="chat" />Ask about {exercise.topic.toLowerCase()}</button>
  </section>;
}

export default function App() {
  const [initial] = useState(() => {
    const saved = loadNotebook();
    const initialRoute = readRoute(window.location.hash);
    if (initialRoute.page === 'chat' && initialRoute.chatId) {
      saved.notebook = openChat(saved.notebook, initialRoute.chatId);
    }
    return saved;
  });
  const [notebook, setNotebook] = useState(initial.notebook);
  const [route, setRoute] = useState(() => readRoute(window.location.hash));
  const active = notebook.conversations.find(({ id }) => id === notebook.activeId);
  const { exerciseId, difficulty, messages, draft } = active;
  const exercise = exercises.find(({ id }) => id === exerciseId);
  const selectedLevel = difficultyLevels.find(({ id }) => id === difficulty);
  const [saveWarning, setSaveWarning] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const [search, setSearch] = useState('');
  const [renameId, setRenameId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [exportError, setExportError] = useState('');
  const [checkOpen, setCheckOpen] = useState(false);
  const [checkStage, setCheckStage] = useState('understanding_check');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [connectionVersion, setConnectionVersion] = useState(0);
  const [connection, setConnection] = useState({ status: isMock ? 'ready' : 'checking', mode: isMock ? 'mock' : null });
  const request = useRef(null);
  const textarea = useRef(null);
  const conversation = useRef(null);
  const retryDelay = error?.retryAt ? Math.max(0, Math.ceil((error.retryAt - now) / 1000)) : 0;
  const connectionLabel = connection.status === 'checking' ? 'Checking connection'
    : connection.status === 'offline' ? 'Tutor offline' : connection.status === 'setup' ? 'Setup needed'
    : connection.mode === 'live' ? 'Live tutor' : connection.mode === 'scripted' ? 'Scripted practice' : 'Mock practice';
  const topicProgress = progressSummary(notebook);
  const savedChats = [...notebook.conversations].filter(hasContent).sort((a, b) => b.updatedAt - a.updatedAt);
  const matchingChats = savedChats.filter((chat) => `${chatTitle(chat)} ${chat.messages.map(({ content }) => content).join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  const missingChat = route.page === 'chat' && route.chatId && !notebook.conversations.some(({ id }) => id === route.chatId);
  const page = missingChat ? 'not-found' : route.page;

  const focusInput = () => requestAnimationFrame(() => textarea.current?.focus());
  const setDraft = (value) => setNotebook((current) => updateActive(current, { draft: value }));

  function cancelReply() {
    request.current?.abort(); request.current = null;
    setPending(false); setError(null); setDeleteId(null); setCheckOpen(false);
  }

  function navigate(href) {
    // Update both together so a previous chat route cannot reopen the old chat
    // and discard a newly created empty conversation before hashchange fires.
    setRoute(readRoute(href));
    setSidebarOpen(false);
    window.location.hash = href;
  }

  useEffect(() => {
    const onHashChange = () => {
      const next = readRoute(window.location.hash);
      if (next.page !== 'chat') cancelReply();
      setRoute(next); setSidebarOpen(false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (route.page === 'chat' && route.chatId && route.chatId !== notebook.activeId
      && notebook.conversations.some(({ id }) => id === route.chatId)) {
      cancelReply(); setNotebook((current) => openChat(current, route.chatId));
    }
  }, [route, notebook.activeId, notebook.conversations]);

  useEffect(() => {
    document.title = `${({ dashboard: 'Dashboard', chat: 'Chat', topics: 'Python topics', topic: 'Python topics', history: 'Saved chats', progress: 'Learning progress', settings: 'Settings', help: 'Help', 'not-found': 'Page not found' })[page]} · Socratic Tutor`;
  }, [page]);

  useEffect(() => {
    if (isMock) return;
    const controller = new AbortController();
    setConnection({ status: 'checking', mode: null });
    requestReadiness(controller.signal).then((result) => {
      if (!controller.signal.aborted) setConnection({ status: result.ready ? 'ready' : 'setup', mode: result.mode });
    }).catch(() => { if (!controller.signal.aborted) setConnection({ status: 'offline', mode: null }); });
    return () => controller.abort();
  }, [connectionVersion]);

  useEffect(() => {
    setNow(Date.now());
    if (!error?.retryAt) return;
    const timer = setInterval(() => { const current = Date.now(); setNow(current); if (current >= error.retryAt) clearInterval(timer); }, 1000);
    return () => clearInterval(timer);
  }, [error]);
  useEffect(() => { if (initial.canPersist) setSaveWarning(saveNotebook(notebook)); }, [notebook, initial.canPersist]);
  useEffect(() => { if (conversation.current) conversation.current.scrollTop = messages.length === 0 && !pending ? 0 : conversation.current.scrollHeight; }, [messages, pending, notebook.activeId, page]);
  useEffect(() => {
    const container = conversation.current;
    const panel = container?.querySelector('.understanding-panel');
    if (checkOpen && panel) container.scrollTop += panel.getBoundingClientRect().top - container.getBoundingClientRect().top - 16;
  }, [checkOpen, page]);
  useEffect(() => () => request.current?.abort(), []);

  function startTopic(topic, stayOnDashboard = false) {
    cancelReply();
    const next = startChat(notebook, topic);
    setNotebook(next);
    if (!stayOnDashboard) navigate(chatHref(next.activeId));
    focusInput();
  }
  function newChat() { startTopic(exerciseId); }
  function selectTopic(topic) {
    cancelReply();
    setNotebook(startChat(notebook, topic));
    navigate(`#/topics/${topic}`);
  }
  function changeDifficulty(event) {
    const nextLevel = event.target.value;
    cancelReply(); setNotebook((current) => updateActive(current, { difficulty: nextLevel }));
  }
  function changeGoal(value) {
    cancelReply();
    setNotebook((current) => updateActive(current, { learningGoal: value, agent: null, teaching: null }));
  }
  function reopenChat(id) {
    cancelReply(); setNotebook((current) => openChat(current, id));
    navigate(chatHref(id)); focusInput();
  }
  function removeChat(id) {
    if (id === notebook.activeId) cancelReply();
    const next = deleteChat(notebook, id); setNotebook(next); setDeleteId(null);
    if (page === 'chat' && id === notebook.activeId) navigate(chatHref(next.activeId));
  }
  function askAboutCode() {
    cancelReply();
    const next = startChat(notebook, exerciseId);
    setNotebook(updateActive(next, { draft: 'Help me understand this Python code:\n' }));
    navigate(chatHref(next.activeId)); focusInput();
  }
  async function sendMessage(value) {
    if (!value.trim() || request.current || (error?.retryAt || 0) > Date.now()) return;
    const controller = new AbortController(); request.current = controller;
    const nextMessages = [...messages, { role: 'user', content: value }];
    navigate(chatHref(notebook.activeId));
    setDraft(value); setPending(true); setError(null);
    try {
      setCheckOpen(false);
      const goal = learningGoal(active.learningGoal, exerciseId);
      const result = await requestReply(nextMessages, controller.signal, difficulty, exerciseId, active.lastAssessment, goal, active.agent);
      if (request.current !== controller) return;
      const teaching = restoreTeaching(result.teaching, exerciseId);
      const agent = restoreAgent(result.agent, goal);
      if (!agent || !teaching || !validAgentResult(result, exerciseId)) throw new TutorRequestError('The tutor returned an invalid teaching decision. Please retry.', { code: 'invalid_decision' });
      setNotebook((current) => recordDiscussion(updateActive(current, {
        messages: [...nextMessages, { role: 'assistant', content: result.reply }], draft: '', teaching, agent, learningGoal: goal,
      }), exerciseId, teaching));
    } catch (failure) {
      if (request.current !== controller) return;
      const result = failure instanceof TutorRequestError ? failure : new TutorRequestError('The tutor could not reply. Please retry.');
      setError({ message: result.message, retryable: result.retryable, retryAt: result.retryAfter ? Date.now() + result.retryAfter * 1000 : 0 });
    } finally {
      if (request.current === controller) { request.current = null; setPending(false); focusInput(); }
    }
  }
  function saveChatName(event, id) {
    event.preventDefault();
    try { setNotebook(renameChat(notebook, id, renameValue)); setRenameId(null); setRenameError(''); }
    catch (failure) { setRenameError(failure.message); }
  }

  function downloadChat(chat) {
    let url;
    try {
      const exported = exportConversation(chat);
      url = URL.createObjectURL(new Blob([exported.content], { type: 'text/markdown;charset=utf-8' }));
      const link = document.createElement('a'); link.href = url; link.download = exported.filename;
      document.body.append(link); link.click(); link.remove(); setExportError('');
    } catch { setExportError('The conversation could not be exported. Please try again.'); }
    finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }

  async function runPractice(practice, signal) {
    if (request.current || signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    request.current = controller; setPending(true); setError(null);
    const chatId = notebook.activeId;
    const goal = learningGoal(active.learningGoal, exerciseId);
    const content = practice.intent === 'select' ? 'I would like an optional understanding check.'
      : `For optional check ${practice.check_id}, I chose answer ${practice.choice_id}.`;
    try {
      const result = await requestReply([...messages, { role: 'user', content }], controller.signal,
        difficulty, exerciseId, active.lastAssessment, goal, active.agent, practice);
      if (request.current !== controller || controller.signal.aborted || signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      const agent = restoreAgent(result.agent, goal);
      const teaching = restoreTeaching(result.teaching, exerciseId);
      if (!agent || !teaching || !validAgentResult(result, exerciseId, practice)) {
        throw new TutorRequestError('The tutor returned an invalid teaching result. Please retry.', { code: 'invalid_tool' });
      }
      setNotebook((current) => {
        if (current.activeId !== chatId) return current;
        const updated = updateActive(current, { agent, teaching, learningGoal: goal });
        return result.assessment_result ? recordCheck(updated, result.assessment_result, chatId) : updated;
      });
      return result;
    } finally {
      signal?.removeEventListener('abort', abort);
      if (request.current === controller) { request.current = null; setPending(false); }
    }
  }
  async function loadAgentCheck(avoidIds, signal) {
    const result = await runPractice({ intent: 'select', avoid_ids: avoidIds }, signal);
    return { checks: [result.check], reply: result.reply };
  }
  async function submitAgentCheck(checkId, choiceId, signal) {
    const result = await runPractice({ intent: 'submit', check_id: checkId, choice_id: choiceId }, signal);
    return { ...result.assessment_result, tutor_reply: result.reply };
  }

  function submit(event) { event.preventDefault(); sendMessage(draft); }
  function handleComposerKey(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form.requestSubmit(); }
  }

  function composer() {
    return <form className="composer" onSubmit={submit}>
      {(saveWarning || initial.warning) && <p className="storage-warning" role="status">{saveWarning || initial.warning}</p>}
      {error && <div className="composer-error"><p role="alert">{error.message}</p>{error.retryable && <button className="retry" type="submit" disabled={pending || retryDelay > 0 || !draft.trim()}>{retryDelay > 0 ? `Retry in ${retryDelay}s` : 'Retry'}</button>}</div>}
      <label className="learning-goal" htmlFor="learning-goal"><span>Learning goal <small>for this chat</small></span>
        <input id="learning-goal" maxLength={500} value={active.learningGoal} onChange={(event) => changeGoal(event.target.value)}
          placeholder={learningGoal(null, exerciseId)} aria-describedby="goal-help" /></label>
      <p className="goal-help" id="goal-help">Tell the tutor what you want to understand. Changes apply to your next reply.</p>
      {active.agent && <div className="agent-context" aria-label="Teaching approach"><span>{actionLabels[active.agent.action]}</span>
        <span>Current idea: {active.agent.concept}</span>{active.agent.source !== 'model' && <small>Practice decision</small>}</div>}
      <div className="composer-box">
        <Icon name="sparkle" size={24} />
        <label className="sr-only" htmlFor="student-message">Your Python question or code</label>
        <textarea id="student-message" ref={textarea} rows="2" value={draft} disabled={pending}
          placeholder="Ask a Python question, or paste the code you're curious about…"
          onChange={(event) => setDraft(event.target.value)} onKeyDown={handleComposerKey} />
        <div className="composer-bottom"><div className="composer-options">
          <label className="select-pill"><Icon name={topicIcons[exerciseId]} size={16} /><span className="sr-only">Topic</span><select aria-label="Topic" value={exerciseId} onChange={(event) => selectTopic(event.target.value)}>{exercises.map(({ id, topic }) => <option key={id} value={id}>{topic}</option>)}</select><Icon name="chevron" size={13} /></label>
          <label className="select-pill"><Icon name="sliders" size={16} /><span className="sr-only">Response level</span><select aria-label="Response level" value={difficulty} onChange={changeDifficulty}>{difficultyLevels.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select><Icon name="chevron" size={13} /></label>
          {messages.length > 0 && <button className="hint-button" type="button" disabled={pending || retryDelay > 0 || Boolean(draft.trim())} onClick={() => sendMessage("I'm stuck.")} title={draft.trim() ? 'Send or clear your draft first.' : 'Ask for a more specific hint.'}><Icon name="bulb" size={16} />Hint</button>}
          {messages.length > 0 && <button className="hint-button understanding-trigger" type="button" disabled={pending || retryDelay > 0}
            onClick={() => { navigate(chatHref(notebook.activeId)); setCheckStage('understanding_check'); setCheckOpen(true); }}>Check understanding</button>}
        </div><button className="send" type="submit" aria-label="Send message" disabled={pending || retryDelay > 0 || !draft.trim()}><Icon name="send" size={19} /></button></div>
      </div>
      <p className="composer-hint">A question at a time. An understanding that stays.<span><kbd>Enter</kbd> to send · <kbd>Shift + Enter</kbd> for a new line</span></p>
    </form>;
  }

  function chatList(chats, compact = false) {
    return <ul className={compact ? 'history-list' : 'saved-grid'}>{chats.map((chat) => <li key={chat.id} className={`${compact ? 'history-row' : 'saved-card'}${chat.id === notebook.activeId ? ' active' : ''}`}>
      <button className="history-open" type="button" onClick={() => reopenChat(chat.id)} title={chatTitle(chat)}><Icon name="chat" size={compact ? 16 : 22} /><span><strong>{chatTitle(chat)}</strong>{!compact && <small>{exercises.find(({ id }) => id === chat.exerciseId).topic} · {difficultyLevels.find(({ id }) => id === chat.difficulty).label} · {chat.messages.length / 2} exchanges{chat.draft ? ' · Draft saved' : ''}</small>}</span></button>
      {!compact && <div className="chat-tools"><button type="button" className="secondary-button" onClick={() => { setRenameId(chat.id); setRenameValue(chat.title || ''); setRenameError(''); }}>Rename</button>
        <button type="button" className="secondary-button" onClick={() => downloadChat(chat)}>Export</button></div>}
      {renameId === chat.id && !compact && <form className="rename-form" onSubmit={(event) => saveChatName(event, chat.id)}>
        <label htmlFor={`rename-${chat.id}`}>Chat name <span>(blank uses the original question)</span></label>
        <input id={`rename-${chat.id}`} autoFocus maxLength={80} value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
        {renameError && <p role="alert">{renameError}</p>}<button className="secondary-button" type="submit">Save name</button>
        <button className="secondary-button" type="button" onClick={() => setRenameId(null)}>Cancel</button></form>}
      {deleteId === chat.id ? <div className="history-confirm"><span>Delete chat?</span><button onClick={() => removeChat(chat.id)}>Delete</button><button onClick={() => setDeleteId(null)}>Cancel</button></div>
        : <button className="history-delete" aria-label={`Delete chat: ${chatTitle(chat)}`} onClick={() => setDeleteId(chat.id)}><Icon name="trash" size={15} /></button>}
    </li>)}</ul>;
  }

  return <div className="workspace-backdrop"><div className="app">
    {sidebarOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <aside className={`sidebar${sidebarOpen ? ' sidebar-open' : ''}`} aria-label="Tutor workspace">
      <a className="brand" href="#/" aria-label="Socratic Tutor dashboard"><Orb small /><span>Socratic<span className="brand-accent">.</span></span></a>
      <button className="new-chat" onClick={newChat}><Icon name="plus" size={19} />New chat<kbd>+</kbd></button>
      <span className="sidebar-label">YOUR WORKSPACE</span>
      <nav className="workspace-nav" aria-label="Main navigation">
        {[['dashboard', '#/', 'grid', 'Dashboard'], ['chat', chatHref(notebook.activeId), 'chat', 'Guided chat'], ['topics', '#/topics', 'book', 'Python topics'], ['history', '#/history', 'history', 'Saved chats'], ['progress', '#/progress', 'check', 'Learning progress']].map(([name, href, icon, label]) => <a key={name} href={href} className={(page === name || (name === 'topics' && page === 'topic')) ? 'nav-item selected' : 'nav-item'} aria-current={page === name || (name === 'topics' && page === 'topic') ? 'page' : undefined}><Icon name={icon} size={18} />{label}{name === 'topics' && <span className="nav-count">4</span>}</a>)}
      </nav>
      <div className="sidebar-divider" /><div className="history-heading"><span className="sidebar-label">RECENT CONVERSATIONS</span><a href="#/history" aria-label="View all saved chats"><Icon name="history" size={16} /></a></div>
      {savedChats.length ? chatList(savedChats.slice(0, 6), true) : <p className="history-empty">Your next good question<br />starts a conversation.</p>}
      <div className="sidebar-bottom"><div className="learning-note"><span className="note-icon"><Icon name="bulb" size={19} /></span><strong>Understanding over answers.</strong><p>A guiding question. A small hint.<br />Your own aha moment.</p><a href="#/help">Meet your tutor</a></div><a className="sidebar-settings" href="#/settings"><Icon name="settings" size={17} />Workspace settings</a></div>
    </aside>

    <main className={`main page-${page}`}>
      <header className="topbar"><div className="topbar-left"><button className="mobile-menu icon-button" aria-label="Open navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((value) => !value)}><Icon name="menu" /></button><span className="model-pill"><Icon name="sparkle" size={15} />Python tutor<span className={`connection-dot connection-${connection.status}`} title={connectionLabel} /></span></div><nav className="top-nav" aria-label="Workspace pages"><a href="#/" className={page === 'dashboard' ? 'active' : ''}>Dashboard</a><a href="#/settings" className={page === 'settings' ? 'active' : ''}>Settings</a><a href="#/help" className={page === 'help' ? 'active' : ''}>Help & support</a></nav><a href="#/settings" className="profile-mark" aria-label="Learning preferences">Y</a></header>

      {page === 'dashboard' && <div className="dashboard-scroll"><div className="dashboard-content"><section className="welcome"><Orb /><p className="welcome-label">A SPACE FOR YOUR CURIOSITY</p><h1>Great questions.<br className="mobile-break" /> Real understanding.</h1><p className="welcome-description">Your Python journey, one thoughtful question at a time.</p></section>{composer()}<div className="feature-cards"><a className="feature-card" href="#/topics"><span className="feature-icon"><Icon name="book" /></span><span className="card-tag">EXPLORE</span><h2>Find your next aha.</h2><p>Loops, lists, strings, and functions.<br />Start with something you're curious about.</p><span className="card-action">Browse Python topics</span></a><button className="feature-card" onClick={askAboutCode}><span className="feature-icon"><Icon name="code" /></span><span className="card-tag">UNDERSTAND</span><h2>Make sense of your code.</h2><p>Bring a snippet. We'll reason through<br />what it does, step by step.</p><span className="card-action">Ask about code</span></button><a className="feature-card" href="#/history"><span className="feature-icon"><Icon name="history" /></span><span className="card-tag">CONTINUE</span><h2>Pick up your train of thought.</h2><p>Your questions, conversations, and drafts.<br />Right where you left them.</p><span className="card-action">Open saved chats</span></a></div><p className="dashboard-footnote"><Icon name="shield" size={14} />Your conversations stay in this browser.</p></div></div>}

      {page === 'chat' && <><div className="chat-context"><span><Icon name={topicIcons[exerciseId]} size={17} />{exercise.topic}<span className="context-separator">/</span>{selectedLevel.label}</span><span className="teaching-stage" role="status">{stageLabels[checkOpen ? checkStage : active.teaching?.stage || (messages.length ? 'clarification' : 'introduction')]}</span><a href={`#/topics/${exerciseId}`}>Topic guide</a></div><div className="chat-scroll" ref={conversation}><div className="chat-width">{messages.length === 0 && !pending && <div className="chat-empty"><Orb /><span className="eyebrow">LET'S THINK IT THROUGH</span><h1>What's on your mind?</h1><p>Ask about {exercise.topic.toLowerCase()}, share a Python snippet,<br />or tell me where you're stuck.</p><div className="starter-prompts"><button onClick={() => { setDraft(exercise.starter); focusInput(); }}>Explore a {exercise.topic.toLowerCase()} example</button><button onClick={() => { setDraft(`Can you help me understand ${exercise.topic.toLowerCase()} in Python?`); focusInput(); }}>Help me understand the basics</button></div></div>}<ol className="transcript" role="log" aria-label="Conversation">{messages.map(({ role, content }, index) => <li key={index} className={`message message-${role}`}><span className="message-avatar" aria-hidden="true">{role === 'assistant' ? <Orb small /> : 'Y'}</span><div className="message-body"><div className="message-name">{role === 'assistant' ? 'Socratic tutor' : 'You'}</div><MessageContent content={content} /></div></li>)}</ol>{checkOpen && <UnderstandingCheck key={notebook.activeId} topic={exerciseId} chatId={notebook.activeId}
        passedIds={topicProgress.find((item) => item.topic === exerciseId)?.passedIds || []}
        loadCheck={loadAgentCheck} submitCheck={submitAgentCheck}
        onClose={() => setCheckOpen(false)} onStage={setCheckStage} />}{pending && !checkOpen && <div className="typing" role="status"><span /><span /><span />Thinking it through…</div>}</div></div><div className="composer-area">{composer()}</div></>}

      {page === 'topics' && <div className="page-scroll"><section className="page-width"><span className="eyebrow">A LITTLE CURIOSITY GOES A LONG WAY</span><h1>Your next discovery.</h1><p className="page-intro">Explore the building blocks of Python. Choose a topic,<br />get a feel for it, and bring your questions.</p><div className="topics-grid">{exercises.map((item) => <a className="topic-card" key={item.id} href={`#/topics/${item.id}`}><span className={`topic-symbol topic-${item.id}`}><Icon name={topicIcons[item.id]} size={26} /></span><h2>{item.topic}</h2><p>{topicOverviews[item.id].description}</p><span className="topic-tagline">{topicTags[item.id]}</span><span className="card-action">Explore {item.topic.toLowerCase()}</span></a>)}</div></section></div>}
      {page === 'topic' && <div className="page-scroll"><TopicOverview exercise={exercises.find(({ id }) => id === route.topicId)} onStart={startTopic} /></div>}

      {page === 'progress' && <div className="page-scroll"><LearningProgress notebook={notebook}
        onReset={() => setNotebook((current) => ({ ...current, learning: emptyLearning() }))} onTopic={startTopic} /></div>}

      {page === 'history' && <div className="page-scroll"><section className="page-width"><span className="eyebrow">PICK UP WHERE YOU LEFT OFF</span><h1>Your conversations.</h1><p className="page-intro">Every question is part of the journey. Revisit a thought<br />or finish the one you started.</p>{exportError && <p role="alert" className="storage-warning">{exportError}</p>}<label className="history-search"><Icon name="search" /><span className="sr-only">Search saved chats</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a conversation…" /></label>{savedChats.length ? chatList(matchingChats) : <div className="empty-state"><Icon name="chat" size={34} /><h2>Your first question is waiting.</h2><p>Start a conversation and it'll be saved here automatically.</p><button className="primary-button" onClick={newChat}>Start a new chat</button></div>}{savedChats.length > 0 && !matchingChats.length && <p className="empty-search">No conversations match “{search}”. Try another word.</p>}<p className="privacy-note"><Icon name="shield" size={16} />Saved in this browser profile, on this site address. Clearing site data removes saved chats.</p>{(saveWarning || initial.warning) && <p className="storage-warning" role="status">{saveWarning || initial.warning}</p>}</section></div>}

      {page === 'settings' && <div className="page-scroll"><section className="page-width settings-page"><span className="eyebrow">MAKE ROOM FOR YOUR WAY OF LEARNING</span><h1>Your learning space.</h1><p className="page-intro">A few simple preferences. A tutor that meets you where you are.</p><article className="settings-panel"><div className="section-icon"><Icon name="sliders" /></div><h2>Response level</h2><p>Choose the style for this conversation. Your next reply will use the selected level.</p><div className="level-options">{difficultyLevels.map((level) => <button key={level.id} className={`level-option${difficulty === level.id ? ' chosen' : ''}`} aria-pressed={difficulty === level.id} onClick={() => changeDifficulty({ target: { value: level.id } })}><span>{level.label}{difficulty === level.id && <Icon name="check" size={17} />}</span><small>{level.description}</small></button>)}</div><p className="settings-note">The level is saved with each chat. New chats keep your current selection.</p></article><article className="settings-panel connection-panel"><div><div className="section-icon"><Icon name="sparkle" /></div><h2>Tutor connection</h2><p>Your tutor's current connection and practice mode.</p><span className={`connection-badge connection-${connection.status}`} role="status"><span className="connection-dot" />{connectionLabel}</span></div>{!isMock && <button className="secondary-button" disabled={connection.status === 'checking'} onClick={() => setConnectionVersion((value) => value + 1)}><Icon name="refresh" size={16} />Check connection</button>}<p className="settings-note">A connection check verifies server setup. Live model access is confirmed when a chat reply succeeds.</p></article><article className="settings-panel"><div className="section-icon"><Icon name="shield" /></div><h2>Your conversations, on your device.</h2><p>Chats, unfinished drafts, topics, and levels are saved in this browser. They aren't synced to an account. Anyone using this browser profile can reopen them.</p><a className="text-link" href="#/history">Manage saved conversations</a></article></section></div>}

      {page === 'help' && <div className="page-scroll"><section className="page-width help-page"><span className="eyebrow">A LITTLE GUIDANCE TO GET STARTED</span><h1>Let's make it click.</h1><p className="page-intro">Your tutor helps you find the answer—and understand how you got there.</p><div className="help-steps"><article><Icon name="chat" /><h2>Bring your question.</h2><p>Ask about Python or paste a snippet you're trying to understand. Include what you expected and what confused you.</p></article><article><Icon name="bulb" /><h2>Think out loud.</h2><p>Try the tutor's guiding question. Use Hint during a conversation when you need a nudge, and ask again for a more specific hint.</p></article><article><Icon name="sliders" /><h2>Find your pace.</h2><p>Choose Easy, Medium, or Difficult to change the explanation style. Your existing conversation stays intact.</p></article></div><div className="faq"><h2>A few good questions.</h2><details><summary>Can I run my Python code here?</summary><p>You can paste and discuss code. This tutor doesn't execute code or provide a code editor. Run your code in your own Python environment and share the result.</p></details><details><summary>What happens if a reply fails?</summary><p>Your draft and completed messages stay saved. Follow the error's guidance, then use Retry when available. For a request limit, wait for the countdown to finish.</p></details><details><summary>What's the difference between live and practice mode?</summary><p>Live tutoring uses Gemini for your Python questions. Scripted and mock practice use fixed exercises, so their replies are limited to those lessons.</p></details><details><summary>Where are my conversations saved?</summary><p>In this browser profile at this exact site address. Different addresses have separate histories. You can reopen or delete conversations in Saved chats.</p></details></div><button className="primary-button" onClick={newChat}><Icon name="chat" />Start with a question</button></section></div>}

      {page === 'not-found' && <div className="page-scroll"><section className="page-width empty-state"><Icon name="search" size={36} /><h1>Let's find your way back.</h1><p>This page or saved conversation isn't available in this browser.</p><a className="primary-button" href="#/">Go to dashboard</a></section></div>}
      {page !== 'dashboard' && page !== 'chat' && <footer className="page-footer">Socratic Tutor<span>Small questions. Lasting understanding.</span></footer>}
    </main>
  </div></div>;
}
