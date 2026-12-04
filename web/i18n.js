// Language of the site: "zh" (Chinese, default) or "en" (English).
//
// Interface strings are written inline via `tr("中文", "English")`. Content translations live
// under content/en/ and docs/book/en/, bundled into data.json under `data.en`.
//
// Choice is persisted in localStorage ("site-lang"); `?lang=en` or `?lang=zh` in the URL search
// string (before `#`) overrides it for the current visit.

const KEY = 'site-lang';
export const LANGS = ['zh', 'en'];

function initialLang() {
  try {
    if (typeof window === 'undefined') return 'zh';
    const query = new URLSearchParams(window.location.search).get('lang');
    if (LANGS.includes(query)) return query;
    const saved = window.localStorage.getItem(KEY);
    if (LANGS.includes(saved)) return saved;
  } catch {}
  return 'zh';
}

/** Current active language (live ES module binding). */
export let lang = initialLang();

export const isEn = () => lang === 'en';

/** Return the string for the current language, falling back to Chinese. */
export function tr(zh, en) {
  return lang === 'en' && en != null ? en : zh;
}

/** Update `<html lang="...">` to match the active language. */
export function applyLang() {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  }
}

/** Switch language, persist choice, and broadcast `site-lang-change`. */
export function setLang(next, {persist = true, emit = true} = {}) {
  if (!LANGS.includes(next) || next === lang) return;
  lang = next;
  if (persist) {
    try { if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(KEY, next); } catch {}
  }
  applyLang();
  if (emit && typeof document !== 'undefined') {
    document.dispatchEvent(new Event('site-lang-change'));
  }
}

/** Return the view of built site `data` for the active language (falling back to Chinese). */
export function localizedData(data, targetLang = lang) {
  if (targetLang === 'en' && data?.en) {
    return {...data, ...data.en};
  }
  return data;
}
