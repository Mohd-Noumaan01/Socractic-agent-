export function readRoute(hash = '') {
  const path = hash.replace(/^#/, '') || '/';
  const pages = { '/': 'dashboard', '/chat': 'chat', '/topics': 'topics', '/history': 'history', '/progress': 'progress', '/settings': 'settings', '/help': 'help' };
  if (pages[path]) return { page: pages[path] };
  const topic = /^\/topics\/(loops|lists|strings|functions)$/.exec(path);
  if (topic) return { page: 'topic', topicId: topic[1] };
  const chat = /^\/chat\/([^/]+)$/.exec(path);
  if (chat) {
    try { return { page: 'chat', chatId: decodeURIComponent(chat[1]) }; } catch { /* Invalid URL. */ }
  }
  return { page: 'not-found' };
}

export const chatHref = (id) => `#/chat/${encodeURIComponent(id)}`;
