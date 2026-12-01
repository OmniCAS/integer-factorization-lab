// The book: parts and chapters (content/book.json), the table of contents in the left column,
// the home page, the pages of contents, and the chapter pages for algorithms and articles.
// Everything here is a pure function of the site data; app.js owns routing and the interactive pages.
import {escapeHTML as e, routeURL as url, inlineHTML, evidenceTags, evidenceLabels} from './lib.js';

const ORDINALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
const chapterHref = chapter => ({
  guide: `#/algorithm/${chapter.ref}`,
  article: `#/read/${chapter.ref}`,
  lab: '#/lab',
  problems: '#/competitions',
  index: '#/algorithms',
  sources: '#/sources',
  code: '#/code',
})[chapter.kind];

export const guideKinds = {decision: '素性判定', factoring: '整数分解', structured: '有额外信息的分解', message: '消息恢复', theory: '理论结果', quantum: '量子算法'};

/** Parts with their chapters; chapters of the main text are numbered 1, 2, …, appendices A, B, …. */
export function bookModel(data) {
  const parts = [], chapters = [];
  let number = 0, letter = 0, ordinal = 0;
  for (const source of data.book.parts) {
    const appendix = Boolean(source.appendix);
    const part = {id: source.id, title: source.title, intro: source.intro, appendix, href: `#/part/${source.id}`, chapters: [],
      label: appendix ? '' : `第${ORDINALS[ordinal++]}部分`};
    for (const item of source.chapters) {
      if (item.kind === 'guide' && !data.guides.some(guide => guide.id === item.ref)) continue;
      if (item.kind === 'article' && !data.articles.some(article => article.id === item.ref)) continue;
      const mark = appendix ? String.fromCharCode(65 + letter++) : String(++number);
      const chapter = {kind: item.kind, ref: item.ref, title: item.title, part, appendix, number: mark,
        label: appendix ? `附录 ${mark}` : `第 ${mark} 章`};
      chapter.href = chapterHref(chapter);
      part.chapters.push(chapter);
      chapters.push(chapter);
    }
    if (!part.chapters.length) continue;
    const first = part.chapters[0], last = part.chapters.at(-1);
    part.range = appendix ? `附录 ${first.number}${first === last ? '' : `–${last.number}`}`
      : first === last ? first.label : `第 ${first.number}–${last.number} 章`;
    parts.push(part);
  }
  return {
    title: data.book.title, parts, chapters,
    chapter: (kind, ref) => chapters.find(chapter => chapter.kind === kind && chapter.ref === ref) ?? null,
    part: id => parts.find(part => part.id === id) ?? null,
  };
}

const pathOf = href => String(href).replace(/^#/, '').split('?')[0];
/** The chapter a site link points to, if it is a chapter of the book. */
export function chapterAt(model, href) {
  const path = pathOf(href);
  return model.chapters.find(chapter => pathOf(chapter.href) === path) ?? null;
}
/** Chapter numbers are written in the text as links "[第 N 章](#/…)"; the number shown is the
 *  chapter's current one, so inserting a chapter never leaves a stale number behind. */
export function renumberLinks(model, html) {
  return html.replace(/(<a\b[^>]*\bhref="(#\/[^"]*)"[^>]*>)(第 ?\d+ ?章|附录 ?[A-Z])(<\/a>)/g, (whole, open, href, text, close) => {
    const chapter = chapterAt(model, href.replaceAll('&amp;', '&'));
    return chapter ? `${open}${chapter.label}${close}` : whole;
  });
}
/** "第 a–b 章" for the chapters a door or a list refers to, given as "kind:ref". */
export function rangeLabel(model, refs) {
  const found = refs.map(item => { const [kind, ref] = item.split(':'); return model.chapter(kind, ref); }).filter(Boolean);
  if (!found.length) return '';
  const first = found[0], last = found.at(-1);
  if (first === last) return first.label;
  return first.appendix ? `附录 ${first.number}–${last.number}` : `第 ${first.number}–${last.number} 章`;
}
const numbered = chapter => `<span class="book-num">${e(chapter.number)}</span><span>${e(chapter.title)}</span>`;
export const chapterLink = (chapter, text = `${chapter.label}`) => `<a href="${e(chapter.href)}">${e(text)}</a>`;

/** The table of contents of the left column. Only the part of the current page is open. */
export function tocHTML(model, current) {
  const currentPart = current?.chapters ? current : current?.part ?? null;
  return `<nav class="book-toc" aria-label="全书目录">
    <a class="book-toc-intro${current === 'contents' ? ' current' : ''}" href="#/contents">目录</a>
    ${model.parts.map(part => `<details class="book-part"${currentPart ? (currentPart === part ? ' open' : '') : (part.appendix ? '' : ' open')}>
      <summary><a href="${e(part.href)}"${current === part ? ' class="current" aria-current="page"' : ''}>${e([part.label, part.title].filter(Boolean).join(' '))}</a></summary>
      <ol>${part.chapters.map(chapter => `<li><a href="${e(chapter.href)}"${chapter === current ? ' class="current" aria-current="page"' : ''}>${numbered(chapter)}</a></li>`).join('')}</ol>
    </details>`).join('')}
  </nav>`;
}

/** A page of the book: contents on the left, the text in the middle, `aside` on the right. */
export function frame(model, current, body, {aside = '', wide = false} = {}) {
  return `<div class="page book-layout${wide || !aside ? ' wide' : ''}">
    <aside class="book-left">${tocHTML(model, current)}</aside>
    <div class="book-main"><button type="button" class="book-toc-button" data-book-toc aria-expanded="false">☰ 目录</button><div class="book-body">${body}</div></div>
    ${aside && !wide ? `<aside class="book-right">${aside}</aside>` : ''}
  </div>`;
}

export function chapterHead(chapter, {lead = '', badges = ''} = {}) {
  return `<header class="chapter-head">
    <div class="crumbs"><a href="#/contents">目录</a> › <a href="${e(chapter.part.href)}">${e([chapter.part.label, chapter.part.title].filter(Boolean).join(' '))}</a></div>
    <h1><span class="book-num">${e(chapter.appendix ? chapter.label : chapter.number)}</span>${e(chapter.title)}</h1>
    ${badges ? `<div class="badges">${badges}</div>` : ''}${lead ? `<p class="chapter-lead">${e(lead)}</p>` : ''}
  </header>`;
}

export function pagerHTML(model, chapter) {
  const index = model.chapters.indexOf(chapter), previous = model.chapters[index - 1], next = model.chapters[index + 1];
  const side = (item, cls, word) => item ? `<a class="${cls}" href="${e(item.href)}"><small>${word} · ${e(item.label)}</small><span>${e(item.title)}</span></a>` : '';
  return `<nav class="book-pager" aria-label="上一章与下一章">${side(previous, 'prev', '上一章')}${side(next, 'next', '下一章')}</nav>`;
}

const outline = (title, items) => items.length ? `<section><h4>${e(title)}</h4><ul class="book-links">${items.join('')}</ul></section>` : '';

/* ---------------------------------------------------------------- home */

export function homeHTML(model, data) {
  const home = data.home;
  const block = text => String(text ?? '').split(/\n\n+/).map(paragraph => paragraph.startsWith('$$') ? inlineHTML(paragraph) : `<p>${inlineHTML(paragraph)}</p>`).join('');
  const doorLabel = door => door.chapters ? rangeLabel(model, door.chapters) : (chapterAt(model, door.href)?.label ?? model.part(pathOf(door.href).split('/')[2] ?? '')?.range ?? door.label ?? '');
  const doors = home.doors.map(door => `<a class="home-door" href="${e(door.href)}"><span class="home-door-label">${e(doorLabel(door))}</span><strong>${inlineHTML(door.title)}</strong><span class="home-door-text">${inlineHTML(door.text)}</span></a>`).join('');
  const steps = home.steps.map((step, index) => {
    const chapter = model.chapter('guide', step.ref);
    return `<li class="home-step"><span class="home-step-num">${index + 1}</span><div class="home-step-body"><h3>${inlineHTML(step.title)}</h3><div class="home-step-text">${inlineHTML(step.text)}</div><p class="home-step-meta">${chapter ? `<a href="${e(chapter.href)}">${e(chapter.label)} · ${e(chapter.title)}</a>` : ''}<span>${e(step.meta)}</span></p></div></li>`;
  }).join('');
  const parts = model.parts.map(part => `<a class="home-part" href="${e(part.href)}"><span class="home-part-range">${e(part.range)}</span><span class="home-part-body"><strong>${e(part.title)}</strong><span class="home-part-text">${e(part.intro)}</span></span></a>`).join('');
  return `<div class="page home">
    <section class="home-hero">
      <p class="home-kicker">${e(home.kicker)}</p>
      <h1>${e(home.title)}</h1>
      <div class="home-statement">${block(home.statement)}</div>
      <div class="home-about">${block(home.about)}</div>
      <div class="actions">${home.actions.map(action => `<a class="button${action.primary ? ' primary' : ''}" href="${e(action.href)}">${e(action.label)}</a>`).join('')}</div>
    </section>
    <section class="home-standing"><h2>${e(home.standingTitle)}</h2><dl class="home-facts">${home.standing.map(fact => `<div><dt>${inlineHTML(fact.figure)}</dt><dd>${inlineHTML(fact.text)}</dd></div>`).join('')}</dl></section>
    ${home.background ? `<section class="home-background"><h2 class="home-title">${e(home.background.title)}</h2><div class="home-about">${home.background.paragraphs.map(text => `<p>${inlineHTML(text)}</p>`).join('')}</div><div class="figure" data-figure="rsa-records"></div>${home.background.link ? `<p class="home-more"><a href="${e(home.background.link.href)}">${e(home.background.link.label)}${chapterAt(model, home.background.link.href) ? `（${e(chapterAt(model, home.background.link.href).label)}）` : ''} →</a></p>` : ''}</section>` : ''}
    <section><h2 class="home-title">${e(home.doorsTitle)}</h2><div class="home-doors">${doors}</div></section>
    <section><h2 class="home-title">${e(home.stepsTitle)}</h2><ol class="home-steps">${steps}</ol></section>
    <section><h2 class="home-title">${e(home.contentsTitle)}</h2><div class="home-parts">${parts}</div><p class="home-more"><a href="#/contents">完整目录</a> · <a href="#/algorithms">按条件查找方法</a> · <a href="#/search">搜索</a></p></section>
    <section><h2 class="home-title">${e(home.sourcesTitle)}</h2><ul class="home-sources">${home.sources.map(line => `<li>${inlineHTML(line)}</li>`).join('')}</ul></section>
  </div>`;
}

/* ---------------------------------------------------------------- contents, parts */

export function contentsHTML(model) {
  return `<header class="chapter-head"><h1>目录</h1><p class="chapter-lead">正文 ${model.chapters.filter(chapter => !chapter.appendix).length} 章，分 ${model.parts.filter(part => !part.appendix).length} 个部分；之后是附录。第一部分是全书的线索，其余各章可以单独读。</p></header>
  <div class="book-contents">${model.parts.map(part => `<section id="part-${e(part.id)}">
    <h2><a href="${e(part.href)}">${e([part.label, part.title].filter(Boolean).join(' '))}</a></h2>
    <p class="part-intro">${e(part.intro)}</p>
    <ol>${part.chapters.map(chapter => `<li><a href="${e(chapter.href)}">${numbered(chapter)}</a></li>`).join('')}</ol>
  </section>`).join('')}</div>`;
}

function chapterSummary(data, chapter) {
  if (chapter.kind === 'guide') return data.guides.find(guide => guide.id === chapter.ref)?.intuition ?? '';
  if (chapter.kind === 'article') return data.articles.find(article => article.id === chapter.ref)?.summary ?? '';
  return {lab: '输入一个整数，选一种方法，在浏览器或服务器上运行。', problems: '公开的分解题目与竞赛；可以把核对过的整数载入实验页。',
    index: '按要解决的问题与成熟程度筛选全部方法。', sources: '全书引用的论文、文档与数据的出处。', code: '本书的算法、测试与适配代码。'}[chapter.kind] ?? '';
}

export function partHTML(model, data, part) {
  const index = model.parts.indexOf(part), previous = model.parts[index - 1], next = model.parts[index + 1];
  const side = (item, cls, word) => item ? `<a class="${cls}" href="${e(item.href)}"><small>${word}</small><span>${e([item.label, item.title].filter(Boolean).join(' '))}</span></a>` : '';
  return `<header class="chapter-head"><div class="crumbs"><a href="#/contents">目录</a></div>
    <h1>${part.label ? `<span class="book-num">${e(part.label)}</span>` : ''}${e(part.title)}</h1>
    <p class="chapter-lead">${e(part.intro)}</p></header>
  <ul class="book-sections">${part.chapters.map(chapter => `<li><a href="${e(chapter.href)}">${numbered(chapter)}</a><span class="book-summary">${e(chapterSummary(data, chapter))}</span></li>`).join('')}</ul>
  <nav class="book-pager" aria-label="上一部分与下一部分">${side(previous, 'prev', '上一部分')}${side(next, 'next', '下一部分')}</nav>`;
}

/* ---------------------------------------------------------------- algorithm chapters */

const primalityOutput = {
  'trial-prime': '素数或合数，都是确定的结论',
  primality: '合数（确定），或可能素数；N < 2⁶⁴ 时可以确定为素数',
  pocklington: '素数连同一份可以独立核对的证书，或合数',
  aks: '素数或合数，都是确定的结论',
};
const browserMethod = {'pollard-rho': 'rho', fermat: 'fermat', 'pollard-p-minus-1': 'pminus1', 'trial-division': 'trial'};
const nativeMethod = {ecm: 'ecm', 'quadratic-sieve': 'flint'};
const extraCode = {ecm: [['两阶段、Montgomery 曲线的 Python 实现', 'algorithms/ecm_montgomery.py']]};
// Chapters that are not algorithm pages but belong next to one.
const alsoRead = {'cogentic-randomized': ['formalization'], 'cogentic-deterministic': ['formalization'], 'fan-factories': ['formalization'],
  shor: ['quantum-simulation'], regev: ['quantum-simulation'], ecm: ['case-2018', 'mature-tools'], 'pollard-p-minus-1': ['case-2018'], 'pollard-rho': ['case-2018'],
  'quadratic-sieve': ['mature-tools'], gnfs: ['mature-tools'], 'trial-division': ['strategy']};
const routeLabel = label => label.replace('教学源码', 'Python 实现').replace('原生引擎源码', '服务器上的引擎').replace('执行适配源码', '调用外部工具的适配').replace('固定来源', '（所用版本）');

function runItems(data, guide, algorithm, prime) {
  const items = [], code = path => data.code.includes(path);
  if (prime) {
    items.push(`<a href="${e(url('/lab', {execution: 'browser', method: guide.id, n: prime.n || '31'}))}">在实验页运行</a> <small>浏览器，输入 ${e(prime.n || '31')}</small>`);
    if (code('web/factor-worker.js')) items.push(`<a href="${e(url('/code', {path: 'web/factor-worker.js'}))}">浏览器里的实现</a> <code>web/factor-worker.js</code>`);
    if (guide.id === 'primality' && code('algorithms/primality.py')) items.push(`<a href="${e(url('/code', {path: 'algorithms/primality.py'}))}">Python 实现</a> <code>algorithms/primality.py</code>`);
    if (['aks', 'primality', 'pocklington'].includes(guide.id) && code('server/engines.py')) items.push(`<a href="${e(url('/code', {path: 'server/engines.py'}))}">服务器上的实现与证书核验</a> <code>server/engines.py</code>`);
    return items;
  }
  if (browserMethod[guide.id]) items.push(`<a href="${e(url('/lab', {execution: 'browser', method: browserMethod[guide.id]}))}">在实验页运行</a> <small>浏览器</small>`);
  if (nativeMethod[guide.id]) items.push(`<a href="${e(url('/lab', {execution: 'recall', method: nativeMethod[guide.id]}))}">在实验页运行</a> <small>服务器，需登录</small>`);
  const coverage = data.implementationCoverage?.rows?.find(row => row.id === guide.id);
  for (const route of coverage?.routes ?? []) {
    if (route.path && code(route.path)) items.push(`<a href="${e(url('/code', {path: route.path}))}">${e(routeLabel(route.label))}</a> <code>${e(route.path)}</code>`);
    else if (route.url) items.push(`<a href="${e(route.url)}" target="_blank" rel="noopener noreferrer">${e(routeLabel(route.label))} ↗</a>`);
  }
  for (const [label, path] of extraCode[guide.id] ?? []) if (code(path)) items.push(`<a href="${e(url('/code', {path}))}">${e(label)}</a> <code>${e(path)}</code>`);
  for (const path of coverage?.validationFiles ?? []) if (code(path)) items.push(`<a href="${e(url('/code', {path}))}">测试</a> <code>${e(path)}</code>`);
  if (!coverage && algorithm?.implementation && code(algorithm.implementation)) items.push(`<a href="${e(url('/code', {path: algorithm.implementation}))}">Python 实现</a> <code>${e(algorithm.implementation)}</code>`);
  const practice = data.articles.some(article => article.id === 'algorithm-practices') ? data.practiceCatalog?.methods.find(method => method.id === guide.id) : null;
  if (practice?.status === 'scoped-practice-verified') items.push(`<a href="${e(url('/read/algorithm-practices', {section: `s-${guide.id}`}))}" data-algorithm-practice="${e(guide.id)}">可以重跑的小例（${e(practice.completedCaseCount)} 个）</a> <small>输入、输出与命令</small>`);
  else if (practice) items.push(`<span data-algorithm-practice="${e(guide.id)}">本书没有实现这一方法。</span> <a href="${e(url('/read/algorithm-practices', {section: `s-${guide.id}`}))}">原因与出处</a>`);
  return items;
}

export function guideHTML(model, data, id) {
  const guide = data.guides.find(item => item.id === id), chapter = model.chapter('guide', id);
  if (!guide || !chapter) return null;
  const algorithm = data.algorithms.find(item => item.id === id), prime = data.primality.find(item => item.id === id);
  const badges = [guideKinds[guide.kind], ...(algorithm ? evidenceTags(algorithm).map(tag => evidenceLabels[tag]) : [prime?.guarantee])].filter(Boolean)
    .map((label, index) => `<span class="badge${label === evidenceLabels.claim ? ' claim' : ''}"${index ? '' : ' data-kind'}>${e(label)}</span>`).join('');
  const sections = [];
  const section = (key, title, body) => { sections.push([key, title]); return `<section class="ch-section" id="${key}"><h2>${e(title)}</h2>${body}</section>`; };
  const facts = [['输入', algorithm?.input || '整数 N ≥ 2'], ['输出', algorithm?.output || primalityOutput[id] || ''], ['什么时候有效', algorithm?.inputConditions || '']].filter(([, value]) => value);
  const run = runItems(data, guide, algorithm, prime);
  const sources = [...new Set([...(guide.sourceUrls || []), ...(algorithm?.sources || []), ...(prime?.source ? [prime.source] : [])])];
  const body = chapterHead(chapter, {lead: guide.intuition, badges})
    + section('io', '输入与输出', `<dl class="ch-facts">${facts.map(([label, value]) => `<dt>${e(label)}</dt><dd>${e(value)}</dd>`).join('')}</dl>`)
    + section('math', '数学关系', guide.math.map(item => `<div class="formula-card"><h3>${e(item.label)}</h3><pre class="formula" tabindex="0">${e(item.formula)}</pre><p>${e(item.explanation)}</p></div>`).join(''))
    + section('steps', '步骤', `<ol class="ch-steps">${guide.steps.map(step => `<li><div><h3>${e(step.title)}</h3><p>${e(step.body)}</p></div></li>`).join('')}</ol>`)
    + section('example', '一个小例子', `<div class="ch-example"><p class="given">${e(guide.example.input)}</p><ol>${guide.example.walkthrough.map(line => `<li>${e(line)}</li>`).join('')}</ol><p class="result">${e(guide.example.result)}</p><p class="check">核对：${e(guide.example.verification)}</p></div>`)
    + section('why', '为什么正确，代价多少', `<p>${e(guide.correctness)}</p><p>${e(guide.complexityNote)}</p>`)
    + section('pitfalls', '容易误解的地方', `<ul class="ch-pitfalls">${guide.pitfalls.map(line => `<li>${e(line)}</li>`).join('')}</ul>`)
    + (run.length ? section('run', '实现与运行', `<ul class="ch-run" data-implementation="${e(id)}">${run.map(item => `<li>${item}</li>`).join('')}</ul>`) : '')
    + section('sources', '出处', `<ol class="ch-sources">${sources.map(href => `<li><a href="${e(href)}" target="_blank" rel="noopener noreferrer">${e(href)}</a></li>`).join('')}</ol>`)
    + pagerHTML(model, chapter);
  const related = [...guide.relatedIds.map(ref => model.chapter('guide', ref)), ...(alsoRead[id] ?? []).map(ref => model.chapter('article', ref))].filter(Boolean);
  const aside = outline('本章', sections.map(([key, title]) => `<li><a href="${e(url(`/algorithm/${id}`, {section: key}))}">${e(title)}</a></li>`))
    + outline('相关的章', related.map(item => `<li><a href="${e(item.href)}">${e(item.title)}<small>${e(item.label)}</small></a></li>`));
  return {html: body, aside, chapter, title: `${chapter.label} ${chapter.title}`};
}

/* ---------------------------------------------------------------- article chapters */

export function articleHTML(model, data, id, params, decorate = html => html) {
  const article = data.articles.find(item => item.id === id), chapter = model.chapter('article', id);
  if (!article) return null;
  const text = decorate(article.html.replace(/^\s*<h1[^>]*>[\s\S]*?<\/h1>/, ''));
  const head = chapter ? chapterHead(chapter) : `<header class="chapter-head"><div class="crumbs"><a href="#/contents">目录</a></div><h1>${e(article.title)}</h1></header>`;
  const toc = article.toc.filter(item => item.level > 1 && item.level < 4);
  const aside = outline('本章', toc.map(item => `<li class="level-${item.level}"><a href="${e(url(`/read/${id}`, {section: item.id}))}"${params.get('section') === item.id ? ' class="current"' : ''}>${e(item.title)}</a></li>`));
  return {html: `${head}<article class="prose" data-article="${e(id)}">${text}</article>${chapter ? pagerHTML(model, chapter) : ''}`, aside, chapter, title: chapter ? `${chapter.label} ${chapter.title}` : article.title};
}

/* ---------------------------------------------------------------- figures */

const ln10 = Math.log(10);
// log₁₀ of the step counts, leading terms only, for N = p·q with p ≈ q and d decimal digits.
const curves = [
  {name: '试除', color: 'var(--fig-5)', value: d => d / 2},
  {name: 'Pollard ρ', color: 'var(--fig-3)', value: d => d / 4},
  {name: '椭圆曲线法', color: 'var(--fig-4)', value: d => { const lp = d * ln10 / 2; return Math.SQRT2 * Math.sqrt(lp * Math.log(lp)) / ln10; }},
  {name: '二次筛', color: 'var(--fig-2)', value: d => { const ln = d * ln10; return Math.sqrt(ln * Math.log(ln)) / ln10; }},
  {name: '数域筛', color: 'var(--fig-1)', value: d => { const ln = d * ln10; return 1.923 * Math.cbrt(ln) * Math.log(ln) ** (2 / 3) / ln10; }},
];

function difficultyFigure() {
  const W = 720, H = 400, left = 58, right = 96, top = 14, bottom = 44, x0 = 20, x1 = 300, y1 = 60;
  const X = d => left + (d - x0) / (x1 - x0) * (W - left - right), Y = v => H - bottom - v / y1 * (H - top - bottom);
  const grid = [10, 20, 30, 40, 50, 60].map(v => `<path class="grid" d="M${left} ${Y(v)}H${W - right}"/><text x="${left - 8}" y="${Y(v) + 4}" text-anchor="end">10<tspan baseline-shift="super" font-size="9">${v}</tspan></text>`).join('');
  const ticks = [50, 100, 150, 200, 250, 300].map(d => `<path class="axis" d="M${X(d)} ${H - bottom}v5"/><text x="${X(d)}" y="${H - bottom + 19}" text-anchor="middle">${d}</text>`).join('');
  const drawn = curves.map(curve => {
    const points = [];
    for (let d = x0; d <= x1; d += 2) { const v = curve.value(d); if (v > y1) { const p = d - 2, pv = curve.value(p); points.push([p + 2 * (y1 - pv) / (v - pv), y1]); break; } points.push([d, v]); }
    const [lx, ly] = points.at(-1), clipped = ly >= y1;
    return {curve, points, clipped, x: X(lx) + (clipped ? 6 : 8), y: Y(ly) + (clipped ? 14 : 4)};
  });
  // Labels at the right edge are kept at least a line apart.
  const edge = drawn.filter(item => !item.clipped).sort((a, b) => a.y - b.y);
  for (let i = 1; i < edge.length; i++) edge[i].y = Math.max(edge[i].y, edge[i - 1].y + 15);
  const lines = drawn.map(({curve, points, x, y}) => `<path class="curve" stroke="${curve.color}" d="M${points.map(([d, v]) => `${X(d).toFixed(1)} ${Y(v).toFixed(1)}`).join('L')}"/><text class="curve-label" style="fill:${curve.color}" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${curve.name}</text>`).join('');
  return `<p class="figure-title">N 是两个大小相近的素数之积时，各方法的步数</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="五种方法的步数随 N 的位数增长的曲线：试除与 ρ 是指数的，椭圆曲线法、二次筛、数域筛是亚指数的，数域筛增长最慢">
    ${grid}<path class="axis" d="M${left} ${top}V${H - bottom}H${W - right}"/>${ticks}${lines}
    <text x="${(left + W - right) / 2}" y="${H - 6}" text-anchor="middle">N 的十进制位数</text>
    <text transform="translate(14 ${(top + H - bottom) / 2}) rotate(-90)" text-anchor="middle">步数</text>
  </svg>
  <p class="figure-note">按各自代价公式的领先项画出。椭圆曲线法取因子 p ≈ √N，这是对它最不利的情形；因子越小，它和 ρ 的曲线越低，筛法的曲线不变。</p>`;
}

const bitLength = value => BigInt(value).toString(2).length;
const M127 = (2n ** 127n - 1n).toString();
const factorClass = value => value === M127 ? 'pm1' : bitLength(value) <= 41 ? 'small' : 'ecm';

function bitsFigure(data) {
  const progress = data.benchmarkComparison?.combinedProgress;
  if (!progress) return '';
  const factors = progress.factors.map(factor => ({bits: bitLength(factor.value), cls: factorClass(factor.value)}));
  const rest = Number(progress.residual_bits), total = factors.reduce((sum, factor) => sum + factor.bits, 0) + rest, found = total - rest;
  const count = cls => factors.filter(factor => factor.cls === cls).length;
  const inputBits = data.benchmarkComparison.runs?.[0]?.inputBits ?? total;
  return `<p class="figure-title">这个数的 ${inputBits} bit 分掉了多少</p>
  <div class="bits-bar" role="img" aria-label="已分解的 ${factors.length} 个素因子共约 ${found} bit，余下 ${rest} bit 没有分解">${factors.map(factor => `<span class="c-${factor.cls}" style="width:${(factor.bits / total * 100).toFixed(3)}%" title="${factor.bits} bit"></span>`).join('')}<span class="c-rest" style="width:${(rest / total * 100).toFixed(3)}%" title="${rest} bit"></span></div>
  <div class="bits-scale"><span style="width:${(found / total * 100).toFixed(3)}%">${factors.length} 个素因子</span><span>余下 ${e(progress.residual_digits)} 位（${rest} bit），未分解</span></div>
  <ul class="figure-legend"><li><i class="c-small"></i>试除与 ρ 找到的（${count('small')} 个）</li><li><i class="c-ecm"></i>椭圆曲线法找到的（${count('ecm')} 个）</li><li><i class="c-pm1"></i>p−1 找到的（${count('pm1')} 个）</li><li><i class="c-rest"></i>余下的合数</li></ul>`;
}

const methodNames = {
  '试除 · Python': '试除', 'Fermat · Python': 'Fermat', 'Brent ρ · Python': 'Pollard ρ（Python）', 'Brent ρ · FLINT算术': 'Pollard ρ（FLINT 算术）',
  'p−1 · Python stage1': 'p−1（底 2、3、5）', 'p−1 · GMP-ECM': 'p−1（GMP-ECM，随机的底）', 'p+1 · GMP-ECM': 'p+1（GMP-ECM）',
  'ECM · Python stage1': '椭圆曲线法（只有第一阶段）', 'ECM · GMP-ECM': '椭圆曲线法（GMP-ECM 7.0.6）', 'ECM · 原生引擎': '椭圆曲线法（GMP-ECM 7.0.4）',
  'QS · Python': '二次筛（Python）', 'SIQS · YAFU': '二次筛 SIQS（YAFU）', 'FLINT自动组合': 'FLINT 自动分解', 'GNFS · CADO配置预检': '数域筛（CADO-NFS）',
};

function methodsFigure(data) {
  const runs = data.benchmarkComparison?.runs;
  if (!runs?.length) return '';
  const rows = runs.map((run, order) => ({order, run, removed: run.inputBits - run.residualBits}))
    .sort((a, b) => b.removed - a.removed || a.order - b.order);
  const most = Math.max(...rows.map(row => row.removed), 1);
  return `<p class="figure-title">一个处理器核、60 秒：每种方法从 ${runs[0].inputBits} bit 里分掉了多少</p>
  <dl class="method-bars">${rows.map(({run, removed}) => {
    const cls = /p−1/.test(run.label) ? 'pm1' : /ECM/.test(run.label) ? '' : 'small';
    const value = removed ? `<span class="bar ${cls}" style="width:calc((100% - 11em) * ${(removed / most).toFixed(4)})"></span><span class="value">${run.provenFactorCount} 个素因子，${removed} bit</span>`
      : `<span class="none">${run.algorithmStarted ? '没有结果' : '没有运行：默认参数不支持这个长度'}</span>`;
    return `<dt>${e(methodNames[run.label] ?? run.label)}</dt><dd>${value}</dd>`;
  }).join('')}</dl>
  <p class="figure-note">每一行都从原数出发单独运行。两行 GMP-ECM 用的是不同的曲线序列。</p>`;
}

// Records of general-purpose factoring by year, against the RSA key sizes in use.
function recordsFigure(data) {
  const source = data.factoringRecords;
  if (!source?.records?.length) return '';
  const W = 720, H = 310, left = 52, right = 104, top = 12, bottom = 40, y0 = 200, y1 = 2200, t0 = 1990, t1 = 2030;
  const year = date => { const [y, m] = date.split('-').map(Number); return y + ((m || 1) - 0.5) / 12; };
  const X = t => left + (t - t0) / (t1 - t0) * (W - left - right), Y = bits => H - bottom - (bits - y0) / (y1 - y0) * (H - top - bottom);
  const grid = [500, 1000, 1500, 2000].map(v => `<path class="grid" d="M${left} ${Y(v)}H${W - right}"/><text x="${left - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  const ticks = [1990, 2000, 2010, 2020, 2030].map(t => `<path class="axis" d="M${X(t)} ${H - bottom}v5"/><text x="${X(t)}" y="${H - bottom + 19}" text-anchor="middle">${t}</text>`).join('');
  const keys = source.keySizes.map(key => `<path class="key-line" d="M${left} ${Y(key.bits)}H${W - right}"/><text class="key-label" x="${W - right + 6}" y="${Y(key.bits) + 4}">${e(key.label)}</text>`).join('');
  const points = source.records.map(record => [X(year(record.date)), Y(record.bits), record]);
  const steps = points.map(([x, y], index) => index ? `H${x.toFixed(1)}V${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const now = X(2026.92), last = points.at(-1);
  const dots = points.map(([x, y, record]) => `<circle class="record-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6"><title>${e(record.name)}，${e(record.date)}，${record.bits} bit（${record.digits} 位十进制）</title></circle>`).join('');
  const named = new Set(['RSA-129', 'RSA-155', 'RSA-768', 'RSA-896']);
  const labels = points.filter(([, , record]) => named.has(record.name)).map(([x, y, record]) => `<text class="record-label" x="${(x - 2).toFixed(1)}" y="${(record === source.records.at(-1) ? y + 18 : y - 10).toFixed(1)}" text-anchor="end">${e(record.name)}</text>`).join('');
  return `<p class="figure-title">公开分解过的最大一般整数，与 RSA 密钥的长度（bit）</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="1991 年到 2026 年分解纪录从 330 bit 增长到 896 bit；512 bit 在 1999 年被越过，1024 与 2048 bit 尚未">
    ${grid}<path class="axis" d="M${left} ${top}V${H - bottom}H${W - right}"/>${ticks}${keys}
    <path class="record-step" d="${steps}H${now.toFixed(1)}"/>${dots}${labels}
    <text x="${(left + W - right) / 2}" y="${H - 4}" text-anchor="middle">年份</text>
  </svg>
  <p class="figure-note">${source.records.length} 个纪录，从 ${e(source.records[0].name)}（${source.records[0].bits} bit）到 ${e(last[2].name)}（${last[2].bits} bit）。最后两个用 GPU 完成，资源数字出自完成者。</p>`;
}

// Four layers of the cryptography map: uses, algorithms, hard problems, fields of mathematics.
// A node is [id, first line, second line?]; its colour says what a quantum computer does to it:
// sym = symmetric and hash (Grover only), shor = public key broken by Shor, pq = post-quantum.
const mapRows = [
  ['用途', 'use', [['tls', 'HTTPS', 'TLS'], ['pki', '证书', 'PKI'], ['im', '即时通信', 'Signal 等'], ['ssh', 'SSH'], ['vpn', 'VPN'], ['disk', '磁盘与', '文件加密'],
    ['code', '软件更新', '代码签名'], ['dns', 'DNSSEC'], ['card', '银行卡与', '电子身份证'], ['coin', '加密货币']]],
  ['算法', null, [['rsa', 'RSA'], ['ffdh', '有限域', 'DH、DSA'], ['ecdh', 'X25519', 'ECDH'], ['ecdsa', 'ECDSA', 'Ed25519'], ['bls', 'BLS', '配对签名'],
    ['aes', 'AES'], ['chacha', 'ChaCha20'], ['sha', 'SHA-2', 'SHA-3'], ['hmac', 'HMAC', 'HKDF'], ['slh', 'SLH-DSA'], ['mlkem', 'ML-KEM'], ['mldsa', 'ML-DSA'], ['hqc', 'HQC']]],
  ['难题', null, [['fac', '分解'], ['fdl', '有限域', '离散对数'], ['edl', '椭圆曲线', '离散对数'], ['prp', '伪随机置换', '对称密码'], ['hash', '哈希的抗碰撞', '与抗原像'],
    ['lat', '格', 'LWE、SIS'], ['dec', '纠错码', '的译码']]],
  ['数学', 'math', [['ant', '解析数论', '素数分布、光滑数'], ['ent', '代数数论', '数域、分圆环'], ['qc', '量子计算', '交换群隐藏子群'], ['ag', '代数几何', '曲线、配对、同源'],
    ['ff', '有限域', '与抽象代数'], ['prob', '概率与 Fourier', '离散高斯'], ['cc', '计算复杂性', '单向函数'], ['geo', '数的几何与格', 'Minkowski、LLL'], ['codes', '编码理论', '线性码与译码']]],
];
const mapKind = {rsa: 'shor', ffdh: 'shor', ecdh: 'shor', ecdsa: 'shor', bls: 'shor', fac: 'shor', fdl: 'shor', edl: 'shor',
  aes: 'sym', chacha: 'sym', sha: 'sym', hmac: 'sym', prp: 'sym', hash: 'sym', slh: 'pq', mlkem: 'pq', mldsa: 'pq', hqc: 'pq', lat: 'pq', dec: 'pq'};
// "a>b c d" joins a to each of b, c, d; a trailing * marks a standard whose deployment has only begun.
const mapEdges = ['tls>aes chacha sha hmac rsa ecdh ecdsa mlkem', 'pki>rsa ecdsa sha mldsa* slh*', 'im>aes hmac ecdh ecdsa mlkem', 'ssh>aes chacha hmac rsa ecdh ecdsa mlkem',
  'vpn>aes chacha hmac ffdh ecdh rsa ecdsa', 'disk>aes hmac', 'code>rsa ecdsa sha mldsa* slh*', 'dns>rsa ecdsa sha', 'card>rsa ecdsa ecdh aes', 'coin>ecdsa sha bls',
  'rsa>fac', 'ffdh>fdl', 'ecdh>edl', 'ecdsa>edl', 'bls>edl fdl', 'aes>prp', 'chacha>prp', 'sha>hash', 'hmac>hash', 'slh>hash', 'mlkem>lat', 'mldsa>lat', 'hqc>dec',
  'fac>ant ent qc', 'fdl>ff ant ent qc', 'edl>ag ff qc', 'prp>ff prob cc', 'hash>cc prob', 'lat>geo ent prob cc', 'dec>codes ff cc']
  .flatMap(line => { const [from, to] = line.split('>'); return to.split(' ').map(target => ({from, to: target.replace('*', ''), planned: target.endsWith('*')})); });

function cryptoMapFigure() {
  const W = 900, side = 6, nodeH = 42, rowY = [26, 186, 346, 506], H = rowY.at(-1) + nodeH + 6, at = {};
  const nodes = mapRows.map(([label, rowKind, row], r) => {
    const slot = (W - 2 * side) / row.length, gap = row.length > 10 ? 7 : 10;
    const boxes = row.map(([id, first, second], i) => {
      const x = side + i * slot + gap / 2, w = slot - gap, y = rowY[r], kind = rowKind ?? mapKind[id];
      at[id] = {cx: x + w / 2, top: y, bottom: y + nodeH, kind};
      const text = second ? `<text x="${(x + w / 2).toFixed(1)}" y="${y + 18}" text-anchor="middle">${e(first)}</text><text class="sub" x="${(x + w / 2).toFixed(1)}" y="${y + 33}" text-anchor="middle">${e(second)}</text>`
        : `<text x="${(x + w / 2).toFixed(1)}" y="${y + 26}" text-anchor="middle">${e(first)}</text>`;
      return `<g class="map-node k-${kind}" data-node="${id}"><title>${e([first, second].filter(Boolean).join(' '))}</title><rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${nodeH}" rx="6"/>${text}</g>`;
    }).join('');
    return `<text class="map-layer" x="${side}" y="${rowY[r] - 8}">${label}</text>${boxes}`;
  }).join('');
  const edges = mapEdges.map(({from, to, planned}) => {
    const a = at[from], b = at[to], mid = (a.bottom + b.top) / 2, kind = a.kind === 'use' ? b.kind : a.kind;
    return `<path class="map-edge k-${kind}${planned ? ' planned' : ''}" data-a="${from}" data-b="${to}" d="M${a.cx.toFixed(1)} ${a.bottom}C${a.cx.toFixed(1)} ${mid} ${b.cx.toFixed(1)} ${mid} ${b.cx.toFixed(1)} ${b.top}"/>`;
  }).join('');
  return `<p class="figure-title">用途、算法、难题与数学：自上而下，连线表示“依赖”</p>
  <div class="map-scroll"><svg class="crypto-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="四层地图：十种用途连到十三种算法，算法连到七类难题，难题连到九个数学领域">${edges}${nodes}</svg></div>
  <ul class="figure-legend"><li><i class="k-sym"></i>对称密码与哈希：量子计算机只给平方根级加速</li><li><i class="k-shor"></i>Shor 算法能破的公钥体制与难题</li><li><i class="k-pq"></i>后量子体制与难题</li><li><i class="k-planned"></i>标准已定，部署刚开始</li></ul>
  <p class="figure-note">把指针移到或点按任一方块，只显示经过它的路径；再点一次或点空白处恢复。</p>`;
}

// Pointing at (or tapping) a node of the map shows only the paths through it: everything above it
// that depends on it, and everything below it that it depends on.
function bindCryptoMap(root) {
  const svg = root.querySelector('svg.crypto-map');
  if (!svg) return;
  const edges = [...svg.querySelectorAll('.map-edge')], up = new Map(), down = new Map();
  const add = (map, key, value) => (map.get(key) ?? map.set(key, []).get(key)).push(value);
  for (const edge of edges) { add(down, edge.dataset.a, edge.dataset.b); add(up, edge.dataset.b, edge.dataset.a); }
  const reach = (start, next) => { const seen = new Set([start]), stack = [start]; while (stack.length) for (const id of next.get(stack.pop()) ?? []) if (!seen.has(id)) { seen.add(id); stack.push(id); } return seen; };
  let pinned = null;
  const show = id => {
    const lit = id ? new Set([...reach(id, up), ...reach(id, down)]) : new Set();
    svg.classList.toggle('is-focused', Boolean(id));
    for (const node of svg.querySelectorAll('.map-node')) node.classList.toggle('lit', lit.has(node.dataset.node));
    for (const edge of edges) edge.classList.toggle('lit', lit.has(edge.dataset.a) && lit.has(edge.dataset.b));
  };
  svg.addEventListener('pointerover', event => { const node = event.target.closest?.('.map-node'); if (node && !pinned) show(node.dataset.node); });
  svg.addEventListener('pointerleave', () => { if (!pinned) show(null); });
  svg.addEventListener('click', event => { const node = event.target.closest?.('.map-node'); pinned = node && node.dataset.node !== pinned ? node.dataset.node : null; show(pinned); });
}

const figures = {'difficulty-curves': difficultyFigure, 'case-2018-bits': bitsFigure, 'case-2018-methods': methodsFigure, 'rsa-records': recordsFigure, 'crypto-map': cryptoMapFigure};
const figureBehaviour = {'crypto-map': bindCryptoMap};

/** Draw the figures a chapter refers to (```figure <id>``` in its Markdown). */
export function renderFigures(root, data) {
  for (const node of root.querySelectorAll('[data-figure]')) {
    node.innerHTML = figures[node.dataset.figure]?.(data) ?? '';
    figureBehaviour[node.dataset.figure]?.(node);
  }
}
