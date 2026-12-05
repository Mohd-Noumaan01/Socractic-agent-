import { exercises } from './learning.js';
import { isDifficulty } from './difficulty.js';
import { defaultGoal, learningGoal, restoreAgent } from './agent.js';
import { emptyLearning, restoreLearning, restoreTeaching, restoreAssessment } from './practice.js';

export const HISTORY_KEY = 'socratic-tutor.history.v1';
const topics = new Set(exercises.map(({ id }) => id));

export function createChat(exerciseId = null, difficulty = 'easy') {
  return { id: crypto.randomUUID(), exerciseId, difficulty, title: '', teaching: null, lastAssessment: null,
    learningGoal: defaultGoal(exerciseId), agent: null,
    messages: [], draft: '', updatedAt: Date.now() };
}

export function createNotebook(exerciseId, difficulty = 'easy') {
  const chat = createChat(exerciseId, difficulty);
  return { version: 1, activeId: chat.id, conversations: [chat], learning: emptyLearning() };
}

export function hasContent(chat) {
  return chat.messages.length > 0 || Boolean(chat.draft.trim())
    || Boolean(chat.learningGoal?.trim() && chat.learningGoal.trim() !== defaultGoal(chat.exerciseId));
}

export function updateActive(notebook, changes) {
  return { ...notebook, conversations: notebook.conversations.map((chat) => chat.id === notebook.activeId
    ? { ...chat, ...changes, updatedAt: Date.now() } : chat) };
}

export function startChat(notebook, exerciseId, difficulty = notebook.conversations.find(({ id }) => id === notebook.activeId)?.difficulty || 'easy') {
  const chat = createChat(exerciseId, difficulty);
  return { ...notebook, activeId: chat.id, conversations: [...notebook.conversations.filter(hasContent), chat] };
}

export function openChat(notebook, id) {
  if (!notebook.conversations.some((chat) => chat.id === id)) return notebook;
  return { ...notebook, activeId: id, conversations: notebook.conversations.filter((chat) => chat.id === id || hasContent(chat)) };
}

export function deleteChat(notebook, id) {
  if (!notebook.conversations.some((chat) => chat.id === id)) return notebook;
  const remaining = notebook.conversations.filter((chat) => chat.id !== id);
  if (id !== notebook.activeId) return { ...notebook, conversations: remaining };
  const active = notebook.conversations.find((chat) => chat.id === id);
  return startChat({ ...notebook, conversations: remaining }, active.exerciseId, active.difficulty);
}

export function chatTitle(chat) {
  const topic = exercises.find(({ id }) => id === chat.exerciseId)?.topic;
  return chat.title || (chat.messages[0]?.content || (topic ? `${topic} draft` : 'Python draft')).slice(0, 64);
}

export function renameChat(notebook, id, title) {
  const clean = title.trim();
  if (clean.length > 80) throw new Error('Use a name of 80 characters or fewer.');
  return { ...notebook, conversations: notebook.conversations.map((chat) => chat.id === id ? { ...chat, title: clean } : chat) };
}

export function exportConversation(chat) {
  const topic = exercises.find(({ id }) => id === chat.exerciseId)?.topic ?? 'Open Python chat';
  const title = chatTitle(chat).replace(/[\r\n]/g, ' ');
  const goal = learningGoal(chat.learningGoal, chat.exerciseId).replace(/[\r\n]/g, ' ');
  const content = [`# ${title}`, `Topic: ${topic}`, `Response level: ${chat.difficulty}`,
    ...(goal ? [`Learning goal: ${goal}`] : []), '',
    ...chat.messages.flatMap(({ role, content }) => [`## ${role === 'user' ? 'Student' : 'Tutor'}`, '', content, '']),
    ...(chat.draft ? ['## Unsent draft', '', chat.draft, ''] : [])].join('\n');
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'conversation';
  return { filename: `socratic-${slug}.md`, content };
}

function validChat(chat) {
  return chat && typeof chat.id === 'string' && chat.id.length > 0 && (chat.exerciseId === null || topics.has(chat.exerciseId))
    && (chat.difficulty === undefined || isDifficulty(chat.difficulty))
    && typeof chat.draft === 'string' && Number.isFinite(chat.updatedAt) && chat.updatedAt >= 0
    && Array.isArray(chat.messages) && chat.messages.length % 2 === 0
    && chat.messages.every((message, index) => message
      && message.role === (index % 2 ? 'assistant' : 'user')
      && typeof message.content === 'string' && message.content.trim().length > 0);
}

export function loadNotebook(getStorage = () => window.localStorage) {
  const fallback = (warning = '', canPersist = true) => ({ notebook: createNotebook(), warning, canPersist });
  try {
    const saved = getStorage().getItem(HISTORY_KEY);
    if (!saved) return fallback();
    const parsed = JSON.parse(saved);
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.conversations)) {
      return fallback('Saved chats use an unsupported format. This session will not overwrite them.', false);
    }
    const seen = new Set();
    const conversations = [];
    for (const chat of parsed.conversations) {
      if (!validChat(chat) || seen.has(chat.id)) continue;
      seen.add(chat.id);
      conversations.push({ id: chat.id, exerciseId: chat.exerciseId, difficulty: chat.difficulty ?? 'easy', draft: chat.draft,
        learningGoal: learningGoal(chat.learningGoal, chat.exerciseId),
        agent: restoreAgent(chat.agent, learningGoal(chat.learningGoal, chat.exerciseId)),
        title: typeof chat.title === 'string' ? chat.title.trim().slice(0, 80) : '',
        teaching: restoreTeaching(chat.teaching, chat.exerciseId), lastAssessment: restoreAssessment(chat.lastAssessment, chat.exerciseId),
        updatedAt: chat.updatedAt, messages: chat.messages.map(({ role, content }) => ({ role, content })) });
    }
    const warning = conversations.length !== parsed.conversations.length
      ? 'Some saved chats could not be restored. Valid conversations are still available.' : '';
    if (!conversations.length) {
      const fresh = fallback(warning);
      fresh.notebook.learning = restoreLearning(parsed.learning);
      return fresh;
    }
    const activeId = seen.has(parsed.activeId) ? parsed.activeId
      : [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)[0].id;
    return { notebook: { version: 1, activeId, conversations, learning: restoreLearning(parsed.learning) }, warning, canPersist: true };
  } catch {
    return fallback('Saved chats could not be read. You can continue, but this session will not overwrite them.', false);
  }
}

export function saveNotebook(notebook, getStorage = () => window.localStorage) {
  try {
    getStorage().setItem(HISTORY_KEY, JSON.stringify(notebook));
    return '';
  } catch {
    return 'Chats could not be saved on this device. Keep this page open to retain this session.';
  }
}
