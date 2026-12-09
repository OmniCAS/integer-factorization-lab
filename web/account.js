// The compute account. Only the lab needs one, so the entry sits on the lab page and leads to
// a page of its own, #/login, which belongs to the lab in the navigation. The server keeps the session in
// an HttpOnly cookie, so this file never stores a credential.
import {escapeHTML as e, routeURL, parseRoute} from './lib.js';
import {tr} from './i18n.js';

const API = '/api/native';

/** The account service runs behind the production host only; a local preview has none. */
export const accountAvailable = () => globalThis.location?.hostname === 'int-fac.lookeng.cn';

async function call(path, options = {}) {
  const headers = {...(options.body ? {'Content-Type': 'application/json'} : {}), ...(options.headers || {})};
  const response = await fetch(API + path, {credentials: 'same-origin', cache: 'no-store', ...options, headers});
  let body;
  try { body = await response.json(); } catch { body = {}; }
  if (!response.ok) {
    const error = Error(typeof body.detail === 'string' ? body.detail : body.error || tr(`请求未完成（HTTP ${response.status}）`, `The request did not complete (HTTP ${response.status})`));
    error.status = response.status;
    throw error;
  }
  return body;
}

/** Who is signed in, if anyone. Never throws: an unreachable service reads as "not available". */
export async function accountSession() {
  if (!accountAvailable()) return {available: false, authenticated: false};
  try {
    const data = await call('/auth/session');
    const name = data.username ?? data.user?.username ?? (typeof data.user === 'string' ? data.user : null);
    return {available: true, authenticated: Boolean(data.authenticated), csrf: data.csrf_token || null, name: name || null};
  } catch (error) {
    return {available: false, authenticated: false, error: error.message};
  }
}

/*
 * Reading the site must not touch the compute service, so the entry does not ask the server who
 * is signed in. It shows what the last sign-in or sign-out on this browser left behind: a flag
 * and a display name, never a credential. The login page and the lab check the real session.
 */
const HINT = 'account-hint';
const store = () => { try { return globalThis.window?.localStorage || null; } catch { return null; } };
export function rememberAccount(session) {
  try {
    if (session?.authenticated) store()?.setItem(HINT, JSON.stringify({name: session.name || null}));
    else if (session?.available) store()?.removeItem(HINT);
  } catch {}
}
export function recalledAccount() {
  try {
    const saved = JSON.parse(store()?.getItem(HINT) || 'null');
    return saved ? {available: true, authenticated: true, name: typeof saved.name === 'string' ? saved.name : null} : {available: false, authenticated: false};
  } catch { return {available: false, authenticated: false}; }
}

/** Where to go after signing in: a page of this site, never the login page itself. */
export function safeNext(value) {
  return typeof value === 'string' && /^#\/(?!login(?:[?/]|$))/.test(value) ? value : '#/lab';
}

/** The address of the login page that returns to `from` (a hash of this site). */
export function loginURL(from = '') {
  const next = safeNext(from);
  return routeURL('/login', next === '#/lab' ? {} : {next});
}

const personIcon = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="8" cy="5.2" r="2.9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2.4 14c.5-2.9 2.8-4.5 5.6-4.5s5.1 1.6 5.6 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

/** The lab's account entry: "Sign in" when signed out, the account when signed in. */
export function accountLinkHTML(session, from = '') {
  const signed = Boolean(session?.authenticated);
  const label = signed ? (session.name || tr('账号', 'Account')) : tr('登录', 'Sign in');
  const title = signed ? tr('计算账号：已登录', 'Compute account: signed in') : tr('登录计算账号', 'Sign in to the compute account');
  return {href: loginURL(from), title, signed, html: `${personIcon}<span class="account-label">${e(label)}</span>${signed ? '<span class="account-dot" aria-hidden="true"></span>' : ''}`};
}

/** The login page. `bindLogin` decides which of its three states is shown. */
export function loginHTML(params) {
  const next = safeNext(params?.get?.('next'));
  const back = parseRoute(next).path === '/lab' ? tr('回到实验页', 'Back to the lab') : tr('回到刚才的页面', 'Back to where you were');
  return `<section class="auth" data-auth data-next="${e(next)}">
<div class="auth-card">
<p class="auth-kicker"><a href="#/lab">${e(tr('在线实验', 'Online lab'))}</a> · ${e(tr('计算账号', 'Compute account'))}</p>
<h1 data-auth-title>${e(tr('登录', 'Sign in'))}</h1>
<p class="auth-lead">${e(tr('登录后，可以在服务器上用多核运行长时间的任务，并保留任务记录。', 'Signed in, you can run long jobs on the server with several cores and keep their records.'))}</p>
<p class="auth-status" role="status" data-auth-status>${e(tr('正在确认登录状态…', 'Checking whether you are signed in…'))}</p>
<form class="auth-form" data-auth-form hidden>
<label>${e(tr('账号', 'Username'))}<input name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
<label>${e(tr('密码', 'Password'))}<input name="password" type="password" autocomplete="current-password" required></label>
<p class="auth-error" role="alert" data-auth-error hidden></p>
<button class="button auth-submit" type="submit">${e(tr('登录', 'Sign in'))}</button>
</form>
<div class="auth-signed" data-auth-signed hidden>
<a class="button auth-submit" href="${e(next)}">${e(back)} →</a>
<button class="button secondary" type="button" data-auth-signout>${e(tr('退出登录', 'Sign out'))}</button>
</div>
<ul class="auth-facts">
<li>${e(tr('读书、看动画、在本机浏览器里运行算法，都不需要账号。', 'Reading, the animations and running algorithms in your own browser need no account.'))}</li>
<li>${e(tr('不登录也能在服务器上试算：单次 5 秒以内、1 核、500 位以内。', 'Without signing in you can still try the server: up to 5 seconds, one core, 500 digits.'))}</li>
<li>${e(tr('账号由站点管理员开通；会话 8 小时后失效。', 'Accounts are issued by the site administrator; a session ends after 8 hours.'))}</li>
</ul>
<p class="auth-foot"><a href="${e(next)}" data-auth-back>← ${e(back)}</a></p>
</div>
</section>`;
}

/**
 * Bring the login page to life. `navigate(path, params)` is the application's router;
 * `onChange(session)` tells the rest of the page (the header) that the session changed.
 */
export function bindLogin(root, {navigate, onChange} = {}) {
  const panel = root?.querySelector?.('[data-auth]');
  if (!panel) return;
  const next = panel.dataset.next;
  const form = panel.querySelector('[data-auth-form]'), signed = panel.querySelector('[data-auth-signed]');
  const status = panel.querySelector('[data-auth-status]'), error = panel.querySelector('[data-auth-error]');
  const title = panel.querySelector('[data-auth-title]'), submit = form.querySelector('button[type=submit]');
  const signout = panel.querySelector('[data-auth-signout]'), back = panel.querySelector('[data-auth-back]');
  let csrf = null, busy = false;
  const fail = text => { error.textContent = text; error.hidden = !text; };
  const show = session => {
    if (!panel.isConnected) return;
    csrf = session.csrf || null;
    form.hidden = session.authenticated;
    signed.hidden = !session.authenticated;
    back.hidden = session.authenticated;
    title.textContent = session.authenticated ? tr('已登录', 'Signed in') : tr('登录', 'Sign in');
    if (session.authenticated) status.textContent = session.name ? tr(`当前账号：${session.name}`, `Signed in as ${session.name}`) : tr('这个浏览器已经登录计算账号。', 'This browser is signed in to the compute account.');
    else if (!session.available) status.textContent = accountAvailable() ? tr('暂时连不上账号服务，请稍后再试。', 'The account service cannot be reached right now. Try again later.') : tr('这里是本地预览，没有账号服务；登录只在 int-fac.lookeng.cn 上可用。', 'This is a local preview with no account service; signing in works on int-fac.lookeng.cn only.');
    else status.textContent = '';
    status.hidden = !status.textContent;
    for (const control of form.elements) control.disabled = !session.available;
    if (!session.authenticated && session.available) form.elements.username.focus({preventScroll: true});
  };
  const refresh = async () => { const session = await accountSession(); show(session); onChange?.(session); return session; };
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !form.reportValidity()) return;
    busy = true; submit.disabled = true; fail('');
    const {username, password} = form.elements;
    try {
      await call('/auth/login', {method: 'POST', body: JSON.stringify({username: username.value, password: password.value, next: '/'})});
      password.value = '';
      const session = await accountSession();
      onChange?.(session);
      if (!panel.isConnected) return;
      if (session.authenticated && navigate) { const {path, params} = parseRoute(next); navigate(path, Object.fromEntries(params)); }
      else show(session);
    } catch (problem) {
      password.value = '';
      if (panel.isConnected) { fail(problem.status === 401 || problem.status === 403 ? tr('账号或密码不对。', 'Wrong username or password.') : problem.message); password.focus(); }
    } finally { busy = false; submit.disabled = false; }
  });
  signout.addEventListener('click', async () => {
    if (busy) return;
    busy = true; signout.disabled = true;
    try { await call('/auth/logout', {method: 'POST', body: '{}', headers: csrf ? {'X-CSRF-Token': csrf} : {}}); }
    catch (problem) { if (panel.isConnected) { status.textContent = problem.message; status.hidden = false; } }
    finally { busy = false; signout.disabled = false; }
    await refresh();
  });
  refresh();
}
