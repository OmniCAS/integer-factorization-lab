// Comments at the bottom of the home page and of every chapter page, from the shared ChatComment
// service (docs/comments.md). One thread per chapter, keyed by the chapter's route path
// (/algorithm/rho, /read/problem, /lab, …), and the thread "/" for the home page. Query parameters
// (filters, sections, lab inputs) never start a new thread. Without a configured API and site id the
// section is not drawn and the widget is never loaded.
import {chapterAt} from './book.js';

const pathOf = hash => String(hash ?? '').replace(/^#/, '').split('?')[0];

/** The thread of a route: "/" for the home page, the chapter's path on a chapter page, otherwise null. */
export function commentThread(model, hash) {
  const path = pathOf(hash);
  if (path === '' || path === '/') return '/';
  const chapter = chapterAt(model, '#' + path);
  return chapter ? pathOf(chapter.href) : null;
}

/** Every thread of the book, sorted: the list registered with the comment service (at most 500). */
export function commentPages(model) {
  const pages = [...new Set(['/', ...model.chapters.map(chapter => pathOf(chapter.href))])].sort();
  for (const page of pages) if (!/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)?)?$/.test(page)) throw Error('Invalid comment thread: ' + page);
  if (pages.length > 500) throw Error('More comment threads than the service allows (500)');
  return pages;
}

/** {api, site} when both are valid public values, otherwise null (comments off). */
export function commentConfig(api, site) {
  if (!api || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(site || '')) return null;
  try {
    const u = new URL(api);
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || !['', '/'].includes(u.pathname)) return null;
    return {api: u.origin, site};
  } catch { return null; }
}

function createShell(page, retry) {
  const element = document.createElement('section');
  element.className = 'site-discussion';
  element.setAttribute('aria-label', '留言与讨论');
  const title = document.createElement('h2');
  title.textContent = '留言与讨论';
  const note = document.createElement('p');
  note.className = 'discussion-note';
  note.textContent = page === '/' ? '对全书的意见与问题可以留在这里。留言公开，邮箱不公开。' : '这一章的讨论。留言公开，邮箱不公开。';
  const target = document.createElement('div');
  target.dataset.commentPage = page;
  const status = document.createElement('p');
  status.className = 'discussion-note';
  status.setAttribute('role', 'status');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button secondary';
  button.hidden = true;
  button.textContent = '重新加载留言';
  button.addEventListener('click', retry);
  element.append(title, note, target, status, button);
  return {element, target, fail() { status.textContent = '留言暂时无法加载，不影响阅读正文。'; button.hidden = false; }};
}

/** Keeps one mounted widget per thread; a late load never mounts a thread the reader has left. */
export function createCommentController({config, load, shell = createShell}) {
  let generation = 0, current = null, ui = null;
  return async function show(page, container) {
    if (!config || !page || !container) { generation++; current = null; ui?.element.remove(); ui = null; return; }
    if (page === current && ui) { container.append(ui.element); return; }
    current = page;
    const mine = ++generation;
    ui?.element.remove();
    ui = shell(page, () => { current = null; return show(page, ui.element.parentNode ?? container); });
    container.append(ui.element);
    try {
      const widget = await load();
      if (mine !== generation) return;
      await widget.mount({target: ui.target, api: config.api, site: config.site, page, locale: 'zh'});
    } catch (error) { if (mine === generation) ui.fail(error); }
  };
}

/** For app.js: after each render, place the section for the current route at the end of the page. */
export function setupComments(model, settings) {
  const config = settings ? commentConfig(settings.api, settings.site) : null;
  const show = createCommentController({config, load: () => import('./vendor/chatcomment/widget.js')});
  return (hash, main) => {
    const page = config ? commentThread(model, hash) : null;
    return show(page, page && (main.querySelector('.book-body') ?? main.querySelector('.page.home')));
  };
}
