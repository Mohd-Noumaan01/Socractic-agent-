import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isMock, requestReadiness, requestReply, TutorRequestError } from './tutor.js';
import { exercises, isHintRequest } from './learning.js';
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
import { ExerciseReference, TranscriptTurn } from './Lesson.jsx';

const pageLabels = {
  dashboard: 'Dashboard', chat: 'Guided chat', topics: 'Python topics', topic: 'Topic guide',
  history: 'Saved chats', progress: 'Learning progress', settings: 'Settings', help: 'Help & support', 'not-found': 'Page not found',
};

const topicIcons = { loops: 'loop', lists: 'list', strings: 'text', functions: 'function' };
const topicTags = { loops: 'One step, then another.', lists: 'Make room for more.', strings: 'A way with words.', functions: 'Small pieces. Big ideas.' };
const compactChatQuery = '(max-width: 767px), (max-height: 500px)';

function TopicOverview({ exercise, onStart, returnToChat }) {
  const overview = topicOverviews[exercise.id];
  return <section className="topic-overview page-width">
    <a className="eyebrow back-link" href={returnToChat || '#/topics'}>{returnToChat ? 'Back to conversation' : 'All Python topics'}</a>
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
  const featuredExercise = exercise ?? exercises[0];
  const [topicQuery, setTopicQuery] = useState('');
  const topicTerm = topicQuery.trim();
  const matchingTopics = exercises.filter((item) => {
    const overview = topicOverviews[item.id];
    return [item.topic, overview.description, ...overview.ideas.flatMap(({ title, detail }) => [title, detail])]
      .some((text) => text.toLowerCase().includes(topicTerm.toLowerCase()));
  });
  const selectedLevel = difficultyLevels.find(({ id }) => id === difficulty);
  const [saveWarning, setSaveWarning] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [search, setSearch] = useState('');
  const [renameId, setRenameId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [exportError, setExportError] = useState('');
  const [checkOpen, setCheckOpen] = useState(false);
  const [checkStage, setCheckStage] = useState('understanding_check');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const [compactChat, setCompactChat] = useState(() => window.matchMedia(compactChatQuery).matches);
  const [submission, setSubmission] = useState(null);
  const [newHint, setNewHint] = useState(null);
  const pending = submission?.state === 'pending';
  const [practicePending, setPracticePending] = useState(false);
  const busy = pending || practicePending;
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [guideChat, setGuideChat] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [connectionVersion, setConnectionVersion] = useState(0);
  const [connection, setConnection] = useState({ status: isMock ? 'ready' : 'checking', mode: isMock ? 'mock' : null });
  const request = useRef(null);
  const textarea = useRef(null);
  const conversation = useRef(null);
  const followTranscript = useRef(true);
  const main = useRef(null);
  const sidebar = useRef(null);
  const menuButton = useRef(null);
  const closeButton = useRef(null);
  const stopButton = useRef(null);
  const lastPage = useRef(pageLabels[route.page]);
  const retryDelay = error?.retryAt ? Math.max(0, Math.ceil((error.retryAt - now) / 1000)) : 0;
  const connectionLabel = connection.status === 'checking' ? 'Checking connection'
    : connection.status === 'offline' ? 'Tutor offline' : connection.status === 'setup' ? 'Setup needed'
    : connection.mode === 'live' ? 'Live tutor' : connection.mode === 'scripted' ? 'Scripted practice' : 'Mock practice';
  const topicProgress = progressSummary(notebook);
  const savedChats = [...notebook.conversations].filter(hasContent).sort((a, b) => b.updatedAt - a.updatedAt);
  const latestChat = savedChats[0];
  const matchingChats = savedChats.filter((chat) => `${chatTitle(chat)} ${chat.messages.map(({ content }) => content).join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  const missingChat = route.page === 'chat' && route.chatId && !notebook.conversations.some(({ id }) => id === route.chatId);
  const page = missingChat ? 'not-found' : route.page;
  const isPractice = connection.mode === 'mock' || connection.mode === 'scripted';
  const checking = connection.status === 'checking';
  const cannotSend = busy || checking || retryDelay > 0;

  const focusInput = () => requestAnimationFrame(() => textarea.current?.focus());
  function focusPageHeading() {
    const heading = main.current?.querySelector('h1');
    if (heading) heading.tabIndex = -1;
    (heading || main.current)?.focus({ preventScroll: true });
  }
  function setDraft(value) {
    setNotice(null);
    setNotebook((current) => updateActive(current, { draft: value }));
  }

  function cancelReply() {
    request.current?.abort(); request.current = null;
    followTranscript.current = true;
    setNewHint(null);
    setSubmission(null); setPracticePending(false); setError(null); setNotice(null); setDeleteTarget(null);
    setCheckOpen(false);
  }

  function stopReply(event) {
    event.preventDefault();
    request.current?.abort();
    request.current = null;
    if (practicePending) {
      setPracticePending(false);
      setCheckOpen(false);
    }
    setSubmission((current) => current ? { ...current, state: 'stopped' } : null);
    focusInput();
  }

  function closeNavigation() {
    setSidebarOpen(false);
    requestAnimationFrame(() => menuButton.current?.focus());
  }

  useEffect(() => {
    const viewport = window.matchMedia('(max-width: 767px)');
    const chatViewport = window.matchMedia(compactChatQuery);
    const update = () => { setCompact(viewport.matches); setSidebarOpen(false); };
    const updateChat = () => setCompactChat(chatViewport.matches);
    viewport.addEventListener('change', update);
    chatViewport.addEventListener('change', updateChat);
    return () => {
      viewport.removeEventListener('change', update);
      chatViewport.removeEventListener('change', updateChat);
    };
  }, []);

  useLayoutEffect(() => {
    if (!compact || !sidebarOpen) return;
    closeButton.current?.focus({ preventScroll: true });
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeNavigation();
      } else if (event.key === 'Tab') {
        const drawer = sidebar.current;
        const controls = [...drawer.querySelectorAll('a[href], button:not(:disabled)')];
        const edge = event.shiftKey ? controls[0] : controls.at(-1);
        if (!drawer.contains(document.activeElement) || document.activeElement === edge) {
          event.preventDefault();
          (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
        }
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [compact, sidebarOpen]);

  useEffect(() => {
    if (pending && [document.body, main.current].includes(document.activeElement)) {
      stopButton.current?.focus({ preventScroll: true });
    }
  }, [pending]);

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
    document.title = `${pageLabels[page]} · Socratic Tutor`;
  }, [page]);

  useEffect(() => {
    const label = pageLabels[page];
    if (lastPage.current !== label && (document.activeElement === document.body || sidebar.current?.contains(document.activeElement))) {
      focusPageHeading();
    }
    lastPage.current = label;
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
  useEffect(() => {
    const pane = conversation.current;
    if (pane && !checkOpen && followTranscript.current) pane.scrollTop = messages.length || submission ? pane.scrollHeight : 0;
  }, [messages, submission, notebook.activeId, page, checkOpen]);
  useEffect(() => {
    const pane = conversation.current;
    if (!pane) return;
    const observer = new ResizeObserver(() => {
      if (followTranscript.current && pane.querySelector('.message')) pane.scrollTop = pane.scrollHeight;
    });
    observer.observe(pane);
    return () => observer.disconnect();
  }, [page]);
  useEffect(() => {
    const container = conversation.current;
    const panel = container?.querySelector('.understanding-panel');
    if (checkOpen && panel) container.scrollTop += panel.getBoundingClientRect().top - container.getBoundingClientRect().top - 16;
  }, [checkOpen, page]);
  useEffect(() => () => request.current?.abort(), []);

  function startTopic(topic) {
    cancelReply();
    const next = startChat(notebook, topic);
    setNotebook(next);
    navigate(chatHref(next.activeId));
    focusInput();
  }
  function newChat() { startTopic(null); }
  function selectTopic(topic) {
    if (!topic) { newChat(); return; }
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
    const next = deleteChat(notebook, id); setNotebook(next); setDeleteTarget(null);
    if (page === 'chat' && id === notebook.activeId) navigate(chatHref(next.activeId));
  }
  function askAboutCode() {
    cancelReply();
    const next = startChat(notebook);
    setNotebook(updateActive(next, { draft: 'Help me understand this Python code:\n' }));
    navigate(chatHref(next.activeId)); focusInput();
  }

  function useStarter(value, topic = exerciseId) {
    if (busy) return;
    if (draft.trim() && draft !== value) {
      setNotice({ text: 'You have an unfinished draft. Open the starter in a new chat to keep it.', starter: { value, topic } });
      return;
    }
    if (topic !== exerciseId || messages.length) {
      openStarter({ value, topic });
      return;
    }
    setDraft(value);
    focusInput();
  }

  function openStarter({ value, topic }) {
    cancelReply();
    const next = startChat(notebook, topic);
    setNotebook(updateActive(next, { draft: value }));
    navigate(chatHref(next.activeId));
    focusInput();
  }

  async function sendMessage(value) {
    if (!value.trim() || checking || request.current || (error?.retryAt || 0) > Date.now()) return;
    const controller = new AbortController(); request.current = controller;
    followTranscript.current = true;
    const nextMessages = [...messages, { role: 'user', content: value }];
    const goal = exerciseId ? learningGoal(active.learningGoal, exerciseId) : null;
    navigate(chatHref(notebook.activeId));
    setDraft(value); setSubmission({ text: value, state: 'pending' }); setError(null);
    try {
      setCheckOpen(false);
      const result = await requestReply(nextMessages, controller.signal, difficulty, exerciseId,
        active.lastAssessment, goal, active.agent);
      if (request.current !== controller) return;
      const teaching = restoreTeaching(result.teaching, exerciseId);
      const agent = goal ? restoreAgent(result.agent, goal) : null;
      if (goal && (!agent || !teaching || !validAgentResult(result, exerciseId))) {
        throw new TutorRequestError('The tutor returned an invalid teaching decision. Please retry.', { code: 'invalid_decision' });
      }
      setNewHint(isHintRequest(value) ? nextMessages.length : null);
      setNotebook((current) => {
        const updated = updateActive(current, {
          messages: [...nextMessages, { role: 'assistant', content: result.reply }], draft: '', teaching,
          ...(goal ? { agent, learningGoal: goal } : {}),
        });
        return exerciseId ? recordDiscussion(updated, exerciseId, teaching) : updated;
      });
      setSubmission(null);
    } catch (failure) {
      if (request.current !== controller) return;
      const result = failure instanceof TutorRequestError ? failure : new TutorRequestError('The tutor could not reply. Please retry.');
      setError({ message: result.message, code: result.code, retryable: result.retryable, retryAt: result.retryAfter ? Date.now() + result.retryAfter * 1000 : 0 });
      setSubmission({ text: value, state: 'failed' });
    } finally {
      if (request.current === controller) {
        const needsFocus = [document.body, stopButton.current].includes(document.activeElement);
        request.current = null;
        if (needsFocus) focusInput();
      }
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
    if ((request.current && !request.current.signal.aborted) || signal?.aborted) {
      throw new DOMException('Cancelled', 'AbortError');
    }
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    request.current = controller; setPracticePending(true); setError(null);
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
      if (request.current === controller) { request.current = null; setPracticePending(false); }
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

  function guideLink() {
    return <a className="text-link topic-guide-link" href={'#/topics/' + exerciseId}
      onClick={() => setGuideChat({ id: notebook.activeId, topic: exerciseId })}><Icon name="book" size={16} />Topic guide</a>;
  }

  function chatReference() {
    return <ExerciseReference key={exerciseId} exercise={exercise} />;
  }

  function startPractice(item) {
    if (item.id !== exerciseId) {
      useStarter(item.starter, item.id);
    } else if (!messages.length && (!draft.trim() || draft === exercise.starter)) {
      sendMessage(exercise.starter);
    } else {
      useStarter(exercise.starter);
    }
  }

  function practiceAction(item = exercise) {
    return <>
      <button className="primary-button practice-start" type="button" disabled={cannotSend} onClick={() => startPractice(item)}>
        Start {item.topic.toLowerCase()} practice
      </button>
      {page === 'dashboard' && notice?.starter && <div className="practice-notice">
        <p role="status">{notice.text}</p>
        <button className="secondary-button" type="button" onClick={() => openStarter(notice.starter)}>Open starter in a new chat</button>
      </div>}
    </>;
  }

  function conversationOptions() {
    return <div className="conversation-options">
      <label className="select-pill"><span>Topic</span><select aria-label="Topic" value={exerciseId ?? ''} disabled={busy} onChange={(event) => selectTopic(event.target.value)}><option value="">No topic selected</option>{exercises.map(({ id, topic }) => <option key={id} value={id}>{topic}</option>)}</select></label>
      <label className="select-pill"><span>Explanation level</span><select aria-label="Explanation level" value={difficulty} disabled={busy} onChange={changeDifficulty}>{difficultyLevels.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select></label>
    </div>;
  }

  function submissionFeedback() {
    if (submission.state === 'pending') return <p className="typing" role="status"><span aria-hidden="true" />Tutor is thinking…</p>;
    const draftMatches = draft === submission.text;
    if (submission.state === 'stopped') {
      return <div className="turn-feedback">
        <p role="status">Reply stopped. Edit your draft or send it again.</p>
        {draftMatches && <button className="retry" type="button" disabled={cannotSend} onClick={() => sendMessage(draft)}>Send again</button>}
      </div>;
    }
    return <div className="turn-feedback">
      <p role="alert">{error?.message} {draftMatches ? 'Your text is still in the composer.' : 'You can send your edited draft below.'}</p>
      {error?.retryable && draftMatches && <button className="retry" type="button" disabled={cannotSend}
        onClick={() => sendMessage(draft)}>{retryDelay > 0 ? `Retry in ${retryDelay}s` : 'Retry'}</button>}
      {error?.code === 'invalid_request' && <button className="retry" type="button"
        onClick={() => openStarter({ value: draft, topic: exerciseId })}>Copy text to a new chat</button>}
      {!error?.retryable && error?.code !== 'invalid_request' && <a className="text-link" href="#/settings">Tutor settings</a>}
    </div>;
  }

  function transcript() {
    let hintCount = 0;
    return <ol className="transcript" role="log" aria-label="Conversation" aria-relevant="additions text">
      {messages.map(({ role, content }, index) => {
        const hint = role === 'assistant' && isHintRequest(messages[index - 1]?.content || '');
        return <TranscriptTurn key={index} role={role} content={content}
          hint={hint ? ++hintCount : 0} hintRequest={role === 'user' && isHintRequest(content)} fresh={newHint === index} />;
      })}
      {submission && <TranscriptTurn key={messages.length} role="user" content={submission.text} state={submission.state}>
        {submissionFeedback()}
      </TranscriptTurn>}
    </ol>;
  }

  function learningGoalControls() {
    if (!exercise) return null;
    return <>
      <label className="learning-goal" htmlFor="learning-goal"><span>Learning goal <small>for this chat</small></span>
        <input id="learning-goal" maxLength={500} value={active.learningGoal} disabled={busy} onChange={(event) => changeGoal(event.target.value)}
          placeholder={learningGoal(null, exerciseId)} aria-describedby="goal-help" /></label>
      <p className="goal-help" id="goal-help">Tell the tutor what you want to understand. Changes apply to your next reply.</p>
      {active.agent && <div className="agent-context" aria-label="Teaching approach"><span>{actionLabels[active.agent.action]}</span>
        <span>Current idea: {active.agent.concept}</span>{active.agent.source !== 'model' && <small>Practice decision</small>}</div>}
    </>;
  }

  function composer() {
    const chatComposer = page === 'chat';
    return <form className="composer" onSubmit={submit}>
      {(saveWarning || initial.warning) && <p className="storage-warning" role="status">{saveWarning || initial.warning}</p>}
      {notice && !(page === 'dashboard' && isPractice) && <div className="composer-notice"><p role="status">{notice.text}</p>
        {notice.starter && <button className="secondary-button" type="button" onClick={() => openStarter(notice.starter)}>Open starter in a new chat</button>}
      </div>}
      {(!chatComposer || !compactChat) && learningGoalControls()}
      <div className="composer-box">
        <label className="composer-label" htmlFor="student-message">Your Python question or code</label>
        <textarea id="student-message" ref={textarea} rows="2" value={pending ? '' : draft} disabled={busy} aria-describedby="composer-disclosure"
          placeholder={pending ? 'Waiting for the tutor…'
            : chatComposer && compactChat ? 'Ask or paste code…'
            : "Ask a Python question, or paste the code you're curious about…"}
          onChange={(event) => setDraft(event.target.value)} onKeyDown={handleComposerKey} />
        <div className="composer-bottom"><div className="composer-options">
          {(!chatComposer || !compactChat) && conversationOptions()}
          {messages.length > 0 && <button className="hint-button" type="button" disabled={cannotSend || Boolean(draft.trim())} onClick={() => sendMessage("I'm stuck.")}
            aria-describedby={draft.trim() && !pending ? 'hint-draft-note' : undefined}><Icon name="bulb" size={16} />Hint</button>}
          {exercise && messages.length > 0 && <button className="hint-button understanding-trigger" type="button" aria-label="Check understanding" disabled={cannotSend}
            onClick={() => { navigate(chatHref(notebook.activeId)); setCheckStage('understanding_check'); setCheckOpen(true); }}>
            <span>Check<span className="check-long"> understanding</span></span>
          </button>}
        </div>
        {busy ? <button key="stop" ref={stopButton} className="secondary-button stop-reply" type="button" onClick={stopReply}>Stop reply</button>
          : <button key="send" className="send" type="submit" aria-label="Send message" disabled={cannotSend || !draft.trim()}><span>Send</span><Icon name="send" size={17} /></button>}
        </div>
      </div>
      {messages.length > 0 && draft.trim() && !pending && <p className="hint-draft-note" id="hint-draft-note">Send or clear your draft to ask for a hint.</p>}
      <p className="composer-disclosure" id="composer-disclosure">{isPractice ? 'Open-ended questions need live Gemini. Guided exercises work in practice mode.' : 'History stays in this browser. Live replies send this chat to Gemini.'}</p>
      <p className="composer-hint"><span><kbd>Enter</kbd> sends. <kbd>Shift + Enter</kbd> adds a line.</span></p>
    </form>;
  }

  function chatList(chats, compact = false) {
    return <ul className={compact ? 'history-list' : 'saved-grid'}>{chats.map((chat) => <li key={chat.id} className={`${compact ? 'history-row' : 'saved-card'}${chat.id === notebook.activeId ? ' active' : ''}`}>
      <button className="history-open" type="button" onClick={() => reopenChat(chat.id)} title={chatTitle(chat)}><Icon name="chat" size={compact ? 16 : 22} /><span><strong>{chatTitle(chat)}</strong>{!compact && <small>{exercises.find(({ id }) => id === chat.exerciseId)?.topic ?? 'Open Python chat'} · {difficultyLevels.find(({ id }) => id === chat.difficulty).label} · {chat.messages.length / 2} exchanges{chat.draft ? ' · Draft saved' : ''}</small>}</span></button>
      {page === 'history' && !compact && <div className="chat-tools"><button type="button" className="secondary-button" onClick={() => { setRenameId(chat.id); setRenameValue(chat.title || ''); setRenameError(''); }}>Rename</button>
        <button type="button" className="secondary-button" onClick={() => downloadChat(chat)}>Export</button></div>}
      {page === 'history' && renameId === chat.id && !compact && <form className="rename-form" onSubmit={(event) => saveChatName(event, chat.id)}>
        <label htmlFor={`rename-${chat.id}`}>Chat name <span>(blank uses the original question)</span></label>
        <input id={`rename-${chat.id}`} autoFocus maxLength={80} value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
        {renameError && <p role="alert">{renameError}</p>}<button className="secondary-button" type="submit">Save name</button>
        <button className="secondary-button" type="button" onClick={() => setRenameId(null)}>Cancel</button></form>}
      {deleteTarget?.id === chat.id && deleteTarget.compact === compact
        ? <div className="history-confirm"><span>Delete chat?</span>
          <button onClick={(event) => {
            const row = event.currentTarget.closest('li');
            const nextRow = row.nextElementSibling || row.previousElementSibling;
            removeChat(chat.id);
            requestAnimationFrame(() => (nextRow?.querySelector('.history-open') || (compact && sidebarOpen ? closeButton.current : main.current))?.focus());
          }}>Delete</button>
          <button onClick={(event) => {
            const row = event.currentTarget.closest('li');
            setDeleteTarget(null);
            requestAnimationFrame(() => row.querySelector('.history-delete')?.focus());
          }}>Cancel</button>
        </div>
        : <button className="history-delete" aria-label={`Delete chat: ${chatTitle(chat)}`} onClick={(event) => {
          const row = event.currentTarget.closest('li');
          setDeleteTarget({ id: chat.id, compact });
          requestAnimationFrame(() => row.querySelector('.history-confirm button:last-child')?.focus());
        }}><Icon name="trash" size={15} /></button>}
    </li>)}</ul>;
  }

  return <div className="workspace-backdrop"><div className="app">
    <button type="button" className="skip-link" hidden={compact && sidebarOpen} onClick={focusPageHeading}>Skip to content</button>
    {compact && sidebarOpen && <div className="sidebar-scrim" aria-hidden="true" onClick={closeNavigation} />}
    <aside id="workspace-sidebar" ref={sidebar} className={`sidebar${sidebarOpen ? ' sidebar-open' : ''}`}
      role={compact ? 'dialog' : undefined} aria-modal={compact && sidebarOpen ? true : undefined} aria-label="Tutor workspace"
      inert={compact && !sidebarOpen}>
      {compact && sidebarOpen && <button ref={closeButton} className="secondary-button drawer-close" type="button" onClick={closeNavigation}>Close navigation</button>}
      <a className="brand" href="#/" aria-label="Socratic Tutor dashboard"><Orb small /><span>Socratic<span className="brand-accent">.</span></span></a>
      <button className="new-chat" onClick={newChat}><Icon name="plus" size={19} />New chat</button>
      <nav className="workspace-nav" aria-label="Main navigation">
        {[['dashboard', '#/', 'grid', 'Dashboard'], ['chat', chatHref(notebook.activeId), 'chat', 'Guided chat'], ['topics', '#/topics', 'book', 'Python topics'], ['history', '#/history', 'history', 'Saved chats'], ['progress', '#/progress', 'check', 'Learning progress']].map(([name, href, icon, label]) => <a key={name} href={href} className={(page === name || (name === 'topics' && page === 'topic')) ? 'nav-item selected' : 'nav-item'} aria-current={page === name || (name === 'topics' && page === 'topic') ? 'page' : undefined}><Icon name={icon} size={18} />{label}</a>)}
      </nav>
      {page !== 'dashboard' && <>
        <div className="sidebar-divider" />
        <div className="history-heading"><span>Recent conversations</span><a href="#/history" aria-label="View all saved chats"><Icon name="history" size={16} /></a></div>
        {savedChats.length ? chatList(savedChats.slice(0, 6), true) : <p className="history-empty">Your next good question starts a conversation.</p>}
      </>}
      <div className="sidebar-bottom">
        <a className="nav-item" aria-current={page === 'settings' ? 'page' : undefined} href="#/settings"><Icon name="settings" size={18} />Settings</a>
        <a className="nav-item" aria-current={page === 'help' ? 'page' : undefined} href="#/help"><Icon name="help" size={18} />Help &amp; support</a>
      </div>
    </aside>

    <main ref={main} tabIndex={-1} inert={compact && sidebarOpen} className={`main page-${page}`}>
      <header className="topbar">
        <div className="topbar-left">
          <button ref={menuButton} className="mobile-menu icon-button" aria-controls="workspace-sidebar" aria-label="Open navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}><Icon name="menu" /></button>
          <span className="workspace-label">{pageLabels[page]}</span>
        </div>
        {(page === 'dashboard' || page === 'chat') && <span className="connection-badge" role="status">
          <span className={'connection-dot connection-' + connection.status} aria-hidden="true" />{connectionLabel}
        </span>}
      </header>

      {page === 'dashboard' && <div className="dashboard-scroll"><div className="dashboard-content">
        <header className="dashboard-lead">
          <h1>Learn Python by thinking it through</h1>
          <p>Ask a question below, or choose a topic to get an overview.</p>
        </header>
        {latestChat && <section className="dashboard-continue" aria-labelledby="continue-learning-title">
          <div><h2 id="continue-learning-title">Continue learning</h2><p>{chatTitle(latestChat)}</p></div>
          <button className="secondary-button" type="button" onClick={() => reopenChat(latestChat.id)}>Resume chat<Icon name="chat" size={16} /></button>
        </section>}
        <div className="dashboard-primary">
          <section className="dashboard-ask" aria-label="Ask a Python question">
            {composer()}
            <button className="quiet-button" type="button" onClick={askAboutCode}><Icon name="code" size={18} />Ask about code</button>
          </section>
          <aside className={`dashboard-example${isPractice ? ' practice-example' : ''}`} aria-label="Optional Python example">
            <p className="example-label">Optional example</p>
            <ExerciseReference key={featuredExercise.id} exercise={featuredExercise}>
              {isPractice ? practiceAction(featuredExercise) :
                <button className="secondary-button" type="button" onClick={() => useStarter(featuredExercise.starter, featuredExercise.id)}>Load {featuredExercise.topic.toLowerCase()} starter</button>}
            </ExerciseReference>
          </aside>
        </div>
        <div className="dashboard-library">
        <section className="dashboard-section" aria-labelledby="dashboard-topics">
          <div className="section-heading"><h2 id="dashboard-topics">Python topics</h2><a className="text-link" href="#/topics">Browse Python topics</a></div>
          <div className="topic-shortcuts">
            {exercises.map((item) => <a href={'#/topics/' + item.id} key={item.id}>
              <Icon name={topicIcons[item.id]} size={20} /><strong>{item.topic}</strong>
              <span>{topicOverviews[item.id].description}</span>
              <span className="topic-overview-link">View overview <span aria-hidden="true">→</span></span>
            </a>)}
          </div>
        </section>
        <section className="dashboard-section" aria-labelledby="dashboard-recent">
          <div className="section-heading"><h2 id="dashboard-recent">Recent conversations</h2><a className="text-link" href="#/history">Open saved chats</a></div>
          {savedChats.length ? chatList(savedChats.slice(0, 3)) : <p>Your chats are saved automatically and will appear here.</p>}
        </section>
        </div>
      </div></div>}

      {page === 'chat' && <div className="chat-workspace">
        <div className="chat-context">
          <div className="chat-heading">
            <h1>{exercise?.topic ?? 'Open Python chat'}</h1>
            {exercise && <span className="teaching-stage" role="status">
              {stageLabels[checkOpen ? checkStage : active.teaching?.stage || (messages.length ? 'clarification' : 'introduction')]}
            </span>}
          </div>
          <div className="chat-utilities" onKeyDown={(event) => {
            const detail = event.target.closest('details[open]');
            if (event.key === 'Escape' && detail) {
              detail.open = false;
              detail.querySelector('summary')?.focus();
            }
          }}>
            {exercise && <details key={exerciseId} name="chat-context-tools" className="compact-reference">
              <summary aria-label="Current example"><Icon name="book" size={16} /><span><span className="example-prefix">Current </span>example</span></summary>
              <div className="chat-disclosure">{chatReference()}</div>
            </details>}
            {compactChat && <details name="chat-context-tools" className="chat-preferences">
              <summary><Icon name="sliders" size={16} />Chat options</summary>
              <div className="chat-disclosure">{conversationOptions()}<p>Changing topic opens a new conversation.</p>{learningGoalControls()}</div>
            </details>}
            {!compactChat && <span className="chat-style">Explanation level: {selectedLevel.label}</span>}
            {exercise ? guideLink() : <a className="text-link topic-guide-link" href="#/topics"><Icon name="book" size={16} />Browse topics</a>}
          </div>
        </div>
        <div className={`chat-layout${exercise ? '' : ' chat-layout-open'}`}>
          <div className="chat-column">
            <div className="chat-scroll" ref={conversation} onScroll={(event) => {
              const pane = event.currentTarget;
              followTranscript.current = pane.scrollHeight - pane.scrollTop - pane.clientHeight < 72;
            }}>
              <div className="chat-width">
                {!messages.length && !submission && <section className="chat-empty">
                  <h2>{isPractice && exercise ? exercise.title : 'Work through a Python question'}</h2>
                  <p>{isPractice && exercise ? exercise.starter : 'Ask what a concept means, share a Python snippet, or tell me where you’re stuck.'}</p>
                  {exercise && <div className="starter-prompts">{isPractice ? practiceAction() : <>
                    <button type="button" onClick={() => useStarter(exercise.starter)}>Explore a {exercise.topic.toLowerCase()} example</button>
                    <button type="button" onClick={() => useStarter('Can you help me understand ' + exercise.topic.toLowerCase() + ' in Python?')}>Help me understand the basics</button>
                  </>}
                  </div>}
                </section>}
                {transcript()}
                {exercise && checkOpen && <UnderstandingCheck key={notebook.activeId} topic={exerciseId} chatId={notebook.activeId}
                  passedIds={topicProgress.find((item) => item.topic === exerciseId)?.passedIds || []}
                  onClose={() => setCheckOpen(false)} loadCheck={loadAgentCheck} submitCheck={submitAgentCheck} onStage={setCheckStage} />}
              </div>
            </div>
            <div className="composer-area">{composer()}</div>
          </div>
          {exercise && <aside className="chat-reference" aria-label="Current Python example">{chatReference()}</aside>}
        </div>
      </div>}

      {page === 'topics' && <div className="page-scroll"><section className="page-width">
        <h1>Python topics</h1>
        <p className="page-intro">Find a guided lesson or bring any Python topic to the tutor.</p>
        <form className="topic-search" onSubmit={(event) => {
          event.preventDefault();
          if (topicTerm) openStarter({ value: `Explain this Python topic: ${topicTerm}`, topic: null });
        }}>
          <label className="history-search"><Icon name="search" /><span className="sr-only">Search Python topics</span>
            <input type="search" value={topicQuery} onChange={(event) => setTopicQuery(event.target.value)} placeholder="Search topics, e.g. while loops or decorators" />
          </label>
          <button className="secondary-button" type="submit" disabled={!topicTerm}>Ask tutor about this topic</button>
        </form>
        {matchingTopics.length ? <div className="topics-grid">{matchingTopics.map((item) => <a className="topic-card" key={item.id} href={`#/topics/${item.id}`}><span className={`topic-symbol topic-${item.id}`}><Icon name={topicIcons[item.id]} size={26} /></span><h2>{item.topic}</h2><p>{topicOverviews[item.id].description}</p><span className="topic-tagline">{topicTags[item.id]}</span><span className="card-action">Explore {item.topic.toLowerCase()}</span></a>)}</div>
          : <p className="empty-search" role="status">No guided lessons match “{topicTerm}”. You can still ask the tutor about it.</p>}
      </section></div>}
      {page === 'topic' && <div className="page-scroll"><TopicOverview exercise={exercises.find(({ id }) => id === route.topicId)} onStart={startTopic} returnToChat={guideChat?.topic === route.topicId && notebook.conversations.some(({ id }) => id === guideChat.id) ? chatHref(guideChat.id) : null} /></div>}

      {page === 'progress' && <div className="page-scroll"><LearningProgress notebook={notebook}
        onReset={() => setNotebook((current) => ({ ...current, learning: emptyLearning() }))} onTopic={startTopic} /></div>}

      {page === 'history' && <div className="page-scroll"><section className="page-width"><h1>Your conversations.</h1><p className="page-intro">Every question is part of the journey. Revisit a thought or finish the one you started.</p>{exportError && <p role="alert" className="storage-warning">{exportError}</p>}<label className="history-search"><Icon name="search" /><span className="sr-only">Search saved chats</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a conversation…" /></label>{savedChats.length ? chatList(matchingChats) : <div className="empty-state"><Icon name="chat" size={34} /><h2>Your first question is waiting.</h2><p>Start a conversation and it'll be saved here automatically.</p><button className="primary-button" onClick={newChat}>Start a new chat</button></div>}{savedChats.length > 0 && !matchingChats.length && <p className="empty-search">No conversations match “{search}”. Try another word.</p>}<p className="privacy-note"><Icon name="shield" size={16} />Saved in this browser profile, on this site address. Clearing site data removes saved chats.</p>{(saveWarning || initial.warning) && <p className="storage-warning" role="status">{saveWarning || initial.warning}</p>}</section></div>}

      {page === 'settings' && <div className="page-scroll"><section className="page-width settings-page"><h1>Your learning space.</h1><p className="page-intro">A few simple preferences. A tutor that meets you where you are.</p><article className="settings-panel"><div className="section-icon"><Icon name="sliders" /></div><h2>Response style</h2><p>Choose how the tutor explains this conversation. The next reply uses this style.</p><div className="level-options">{difficultyLevels.map((level) => <button key={level.id} className={`level-option${difficulty === level.id ? ' chosen' : ''}`} aria-pressed={difficulty === level.id} onClick={() => changeDifficulty({ target: { value: level.id } })}><span>{level.label}{difficulty === level.id && <Icon name="check" size={17} />}</span><small>{level.description}</small></button>)}</div><p className="settings-note">The style is saved with each chat. New chats keep your current selection.</p></article><article className="settings-panel connection-panel"><div><div className="section-icon"><Icon name="sparkle" /></div><h2>Tutor connection</h2><p>Your tutor's current connection and practice mode.</p><span className={`connection-badge connection-${connection.status}`} role="status"><span className="connection-dot" />{connectionLabel}</span></div>{!isMock && <button className="secondary-button" disabled={connection.status === 'checking'} onClick={() => setConnectionVersion((value) => value + 1)}><Icon name="refresh" size={16} />Check connection</button>}<p className="settings-note">A connection check verifies server setup. Live model access is confirmed when a chat reply succeeds.</p></article><article className="settings-panel"><div className="section-icon"><Icon name="shield" /></div><h2>Your conversations, on your device.</h2><p>Chats, unfinished drafts, topics, and levels are saved in this browser. They aren't synced to an account. Anyone using this browser profile can reopen them.</p><a className="text-link" href="#/history">Manage saved conversations</a></article></section></div>}

      {page === 'help' && <div className="page-scroll"><section className="page-width help-page"><h1>Let's make it click.</h1><p className="page-intro">Your tutor helps you find the answer and understand how you got there. A guiding question. A small hint. Your own aha moment.</p><div className="help-steps"><article><Icon name="chat" /><h2>Bring your question.</h2><p>Ask about Python or paste a snippet you're trying to understand. Include what you expected and what confused you.</p></article><article><Icon name="bulb" /><h2>Think out loud.</h2><p>Try the tutor's guiding question. Use Hint during a conversation when you need a nudge, and ask again for a more specific hint.</p></article><article><Icon name="sliders" /><h2>Find your pace.</h2><p>Choose Easy, Medium, or Difficult to change the explanation style. Your existing conversation stays intact.</p></article></div><div className="faq"><h2>A few good questions.</h2><details><summary>Can I run my Python code here?</summary><p>You can paste and discuss code. This tutor doesn't execute code or provide a code editor. Run your code in your own Python environment and share the result.</p></details><details><summary>What happens if a reply fails?</summary><p>The composer keeps your draft, and your completed messages stay in the conversation. Browser storage saves them locally when available. Follow the error's guidance, then use Retry when available. For a request limit, wait for the countdown to finish.</p></details><details><summary>What's the difference between live and practice mode?</summary><p>Live tutoring sends the conversation to Gemini to answer your Python questions. Scripted and mock practice use fixed exercises, so their replies are limited to those lessons.</p></details><details><summary>Where are my conversations saved?</summary><p>In this browser profile at this exact site address. Different addresses have separate histories. You can reopen or delete conversations in Saved chats.</p></details></div><button className="primary-button" onClick={newChat}><Icon name="chat" />Start with a question</button></section></div>}

      {page === 'not-found' && <div className="page-scroll"><section className="page-width empty-state"><Icon name="search" size={36} /><h1>Let's find your way back.</h1><p>This page or saved conversation isn't available in this browser.</p><a className="primary-button" href="#/">Go to dashboard</a></section></div>}
      {page !== 'dashboard' && page !== 'chat' && <footer className="page-footer">Socratic Tutor<span>Small questions. Lasting understanding.</span></footer>}
    </main>
  </div></div>;
}
