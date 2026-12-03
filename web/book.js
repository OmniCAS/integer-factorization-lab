// The book: parts and chapters (content/book.json), the table of contents in the left column,
// the home page, the pages of contents, and the chapter pages for algorithms and articles.
// Everything here is a pure function of the site data; app.js owns routing and the interactive pages.
import {escapeHTML as e, routeURL as url, inlineHTML, mathHTML, evidenceTags, evidenceLabels} from './lib.js';

const ORDINALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];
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
  return html
    .replace(/(<a\b[^>]*\bhref="(#\/[^"]*)"[^>]*>)(第 ?\d+ ?章|附录 ?[A-Z])(<\/a>)/g, (whole, open, href, text, close) => {
      const chapter = chapterAt(model, href.replaceAll('&amp;', '&'));
      return chapter ? `${open}${chapter.label}${close}` : whole;
    })
    .replace(/(<a\b[^>]*\bhref="#\/part\/([^"?]*)"[^>]*>)(第[一二三四五六七八九十]+部分)(<\/a>)/g, (whole, open, partId, text, close) => {
      const part = model.part(partId);
      return part?.label ? `${open}${part.label}${close}` : whole;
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

/** The knowledge-map tree in the left column. Only the current module is expanded. */
export function tocHTML(model, current) {
  const currentPart = current?.chapters ? current : current?.part ?? null;
  return `<nav class="book-toc" aria-label="知识地图">
    <a class="book-toc-intro${current === 'contents' ? ' current' : ''}" href="#/contents">知识地图</a>
    ${model.parts.map(part => `<details class="book-part"${currentPart ? (currentPart === part ? ' open' : '') : (part.appendix ? '' : ' open')}>
      <summary><a href="${e(part.href)}"${current === part ? ' class="current" aria-current="page"' : ''}>${e([part.label, part.title].filter(Boolean).join(' '))}</a></summary>
      <ol>${part.chapters.map(chapter => `<li><a href="${e(chapter.href)}"${chapter === current ? ' class="current" aria-current="page"' : ''}>${numbered(chapter)}</a></li>`).join('')}</ol>
    </details>`).join('')}
  </nav>`;
}

/** Page layout: knowledge-map sidebar on reading pages; full-width workspace on topbar tool views (`noToc`). */
export function frame(model, current, body, {aside = '', wide = false, noToc = false} = {}) {
  if (noToc) {
    return `<div class="page book-layout wide no-toc"><div class="book-main"><div class="book-body">${body}</div></div></div>`;
  }
  return `<div class="page book-layout${wide || !aside ? ' wide' : ''}">
    <aside class="book-left">${tocHTML(model, current)}</aside>
    <div class="book-main"><button type="button" class="book-toc-button" data-book-toc aria-expanded="false">☰ 知识地图</button><div class="book-body">${body}</div></div>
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
const extraCode = {
  ecm: [['两阶段、Montgomery 曲线的 Python 实现', 'algorithms/ecm_montgomery.py']],
  'williams-p-plus-1': [['纯 Python Lucas 序列实现（已校对）', 'algorithms/pplus1.py']],
  'lenstra-pomerance': [['二元二次型类群复合、歧型提取与 SQUFOF 核心（Python）', 'algorithms/class_group.py']],
  gnfs: [['GNFS 双侧范数与同态核心教学实现（Python）', 'algorithms/gnfs_toy.py']],
  'gpu-nfs': [['平方同余出口验证核心（Python）', 'algorithms/frontier_mechanisms.py']],
  'tensor-network-sieve': [['Schnorr 格 CVP 二元能量核心（Python）', 'algorithms/frontier_mechanisms.py']],
  'neural-factor-candidates': [['高位乘积区间剪枝核心（Python）', 'algorithms/frontier_mechanisms.py']],
};
// Chapters that are not algorithm pages but belong next to one.
const alsoRead = {
  'cogentic-randomized': ['formalization', 'research-explorations-2026', 'research-frontier-and-roadmap'],
  'cogentic-deterministic': ['formalization', 'research-frontier-and-roadmap'],
  'fan-factories': ['l13-barrier-and-function-fields', 'formalization'],
  shor: ['quantum-simulation', 'math-theory-map'],
  regev: ['quantum-simulation', 'research-frontier-and-roadmap'],
  ecm: ['math-theory-map', 'case-2018', 'mature-tools'],
  'pollard-p-minus-1': ['primality-to-factoring', 'case-2018'],
  'pollard-rho': ['case-2018'],
  'quadratic-sieve': ['smooth-numbers', 'mature-tools'],
  gnfs: ['l13-barrier-and-function-fields', 'math-theory-map', 'mature-tools'],
  snfs: ['l13-barrier-and-function-fields'],
  'lenstra-pomerance': ['class-group-methods', 'math-theory-map'],
  'harvey-hittmeir': ['math-theory-map', 'research-frontier-and-roadmap'],
  coppersmith: ['math-theory-map', 'research-explorations-2026'],
  'boneh-durfee': ['research-explorations-2026', 'research-frontier-and-roadmap'],
  'trial-division': ['strategy'],
};
const routeLabel = label => label.replace('教学源码', 'Python 实现').replace('原生引擎源码', '服务器上的引擎').replace('执行适配源码', '调用外部工具的适配').replace('固定来源', '（所用版本）');

/* ---------------------------------------------------------------- algorithm SVG diagrams */

const svgBox = (x, y, w, h, title, sub = '', cls = '') => `<g class="dg-box ${cls}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/><text x="${x + w / 2}" y="${sub ? y + h / 2 - 5 : y + h / 2 + 4}" text-anchor="middle" class="dg-t">${e(title)}</text>${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 13}" text-anchor="middle" class="dg-s">${e(sub)}</text>` : ''}</g>`;
const svgArrow = (x1, y1, x2, y2, label = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="dg-arrow" marker-end="url(#dg-arr)"/>${label ? `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 6}" text-anchor="middle" class="dg-lbl">${e(label)}</text>` : ''}`;
const svgWrap = (w, h, inner, caption) => `<figure class="algo-diagram"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${e(caption)}"><defs><marker id="dg-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 z" fill="currentColor"/></marker></defs>${inner}</svg><figcaption>${e(caption)}</figcaption></figure>`;

function algorithmDiagramSVG(guide) {
  const id = guide.id;
  if (id === 'trial-prime' || id === 'trial-division') {
    return svgWrap(640, 150,
      `<line x1="40" y1="82" x2="600" y2="82" class="dg-axis"/>
       <rect x="60" y="68" width="240" height="28" rx="4" class="dg-hi"/>
       <line x1="300" y1="36" x2="300" y2="118" class="dg-dash"/>
       <circle cx="170" cy="82" r="6" class="dg-node"/><circle cx="450" cy="82" r="6" class="dg-node-2"/>
       <path d="M170 72 Q310 18 450 72" fill="none" class="dg-arc"/>
       <text x="310" y="34" text-anchor="middle" class="dg-lbl">u · v = N（至少一个因子 ≤ √N）</text>
       <text x="170" y="112" text-anchor="middle" class="dg-t">u ≤ ⌊√N⌋</text>
       <text x="300" y="135" text-anchor="middle" class="dg-s">对称分界线 √N</text>
       <text x="450" y="112" text-anchor="middle" class="dg-t">v = N / u ≥ √N</text>
       <text x="180" y="60" text-anchor="middle" class="dg-s">只需扫描此区间</text>`,
      '若 N = u·v 为合数，必有较小因子 u 落在 [2, ⌊√N⌋] 内；超过 √N 仍无约数即证素数');
  }
  if (id === 'primality') {
    return svgWrap(660, 175,
      svgBox(20, 56, 118, 54, 'x₀ = aᵈ mod N', 'N−1 = 2ˢ·d', 'dg-accent')
      + svgArrow(138, 83, 188, 83, '平方')
      + svgBox(188, 56, 118, 54, 'x₁ = x₀²', '连续平方 s−1 次')
      + svgArrow(306, 70, 385, 36, '命中 −1')
      + svgBox(385, 12, 130, 46, '本轮通过', '可能素数', 'dg-ok')
      + svgArrow(306, 83, 385, 83, '非±1→1')
      + svgBox(385, 64, 250, 46, '撞出非平凡平方根！', '确定合数，gcd(x−1, N) 可提因子', 'dg-warn')
      + svgArrow(306, 98, 385, 134, '链尾 ≠ 1')
      + svgBox(385, 116, 250, 46, '违反费马条件', '确定合数（见证底数 a）', 'dg-warn'),
      'Miller–Rabin 平方链状态分叉：素数必从 1 开始或先经过 −1 再到 1；违例即确证合数');
  }
  if (id === 'pollard-rho') {
    return svgWrap(640, 210,
      `<path d="M60 165 L195 165" class="dg-arrow" marker-end="url(#dg-arr)"/>
       <circle cx="305" cy="110" r="72" fill="none" class="dg-ring"/>
       <circle cx="60" cy="165" r="6" class="dg-node"/><text x="60" y="190" text-anchor="middle" class="dg-s">起点 x₀</text>
       <circle cx="233" cy="110" r="6" class="dg-node"/><text x="205" y="100" text-anchor="end" class="dg-s">入环点</text>
       <circle cx="355" cy="58" r="7" class="dg-node-2"/><text x="370" y="52" class="dg-t">龟 xᵢ 与兔 x₂ᵢ</text>
       <text x="370" y="68" class="dg-s">模 p 碰撞：xᵢ ≡ x₂ᵢ (mod p)</text>
       <text x="305" y="114" text-anchor="middle" class="dg-s">环长 λ ≈ √p</text>
       <text x="130" y="154" text-anchor="middle" class="dg-s">尾长 μ</text>`
      + svgArrow(377, 110, 455, 110, '取差')
      + svgBox(455, 76, 165, 68, 'gcd(|xᵢ − x₂ᵢ|, N)', 'p 整除差值 ⇒ 拆出 p', 'dg-accent'),
      'Pollard ρ 轨道在模未知素因子 p 下呈 ρ 形，约 √p 步即碰撞，由差值与 N 取 gcd 提因子');
  }
  if (id === 'pollard-p-minus-1' || id === 'williams-p-plus-1') {
    const isPlus = id === 'williams-p-plus-1';
    const grp = isPlus ? 'p + 1 | M (扩域子群)' : 'p − 1 | M (乘法群)';
    const hit = isPlus ? 'V_M(P) ≡ 2 (mod p)' : 'a^M ≡ 1 (mod p)';
    const expr = isPlus ? 'gcd(V_M(P) − 2, N) = p' : 'gcd(a^M − 1, N) = p';
    return svgWrap(660, 175,
      svgBox(20, 58, 155, 58, isPlus ? '计算 V_M(P) mod N' : '计算 a^M mod N', 'M = lcm(1..B₁)', 'dg-accent')
      + svgArrow(175, 74, 248, 40, 'CRT 模 p')
      + svgBox(248, 14, 175, 52, hit, grp, 'dg-ok')
      + svgArrow(175, 102, 248, 134, 'CRT 模 q')
      + svgBox(248, 108, 175, 52, isPlus ? 'V_M(P) ≢ 2 (mod q)' : 'a^M ≢ 1 (mod q)', '另一因子未光滑')
      + svgArrow(423, 40, 478, 78)
      + svgArrow(423, 134, 478, 96)
      + svgBox(478, 58, 165, 58, expr, '一侧为零一侧非零', 'dg-accent'),
      '利用中国剩余定理的隐式并行：模 N 运算在模 p 分量上提前归单位元，由 gcd 读出分离');
  }
  if (id === 'ecm') {
    return svgWrap(660, 185,
      `<line x1="28" y1="92" x2="222" y2="92" class="dg-axis"/>
       <path d="M206 24 C172 52, 134 52, 108 60 C72 70, 56 80, 56 92 C56 104, 72 114, 108 124 C134 132, 172 132, 206 160" fill="none" class="dg-ring"/>
       <line x1="48" y1="106" x2="196" y2="38" class="dg-dash"/>
       <line x1="176" y1="47" x2="176" y2="137" class="dg-dash"/>
       <circle cx="62" cy="100" r="4.2" class="dg-node"/><text x="54" y="118" class="dg-s">P</text>
       <circle cx="116" cy="75" r="4.2" class="dg-node"/><text x="112" y="65" class="dg-s">Q</text>
       <circle cx="176" cy="47" r="4.2" class="dg-node-2"/><text x="182" y="45" class="dg-s">R</text>
       <circle cx="176" cy="137" r="4.2" class="dg-node-2"/><text x="182" y="144" class="dg-s">P+Q</text>
       <text x="125" y="174" text-anchor="middle" class="dg-s">y² = x³ + ax + b（关于 x 轴对称）</text>`
      + svgArrow(228, 92, 280, 92, '算 [M]P')
      + svgBox(280, 56, 160, 72, '射影坐标 (X : Z)', '若 #E(𝔽ₚ) | M，则 p | Z', 'dg-accent')
      + svgArrow(440, 92, 488, 92, '求逆失败')
      + svgBox(488, 56, 152, 72, 'gcd(Z, N) = p', '换曲线 = 重抽群阶', 'dg-ok'),
      'ECM 通过更换椭圆曲线在 Hasse 区间内重抽群阶；抽中光滑阶曲线时，标量乘 [M]P 的射影分母 Z 被 p 整除');
  }
  if (id === 'quadratic-sieve') {
    return svgWrap(680, 160,
      svgBox(10, 48, 122, 62, '1. 筛 Q(x)=x²−N', '按步长 p 加 log p', 'dg-accent')
      + svgArrow(132, 79, 162, 79)
      + svgBox(162, 48, 128, 62, '2. 收集光滑关系', '41²−N=2⁵, 43²−N=2³5²')
      + svgArrow(290, 79, 320, 79)
      + svgBox(320, 48, 126, 62, '3. GF(2) 消元', '求指数全偶子集')
      + svgArrow(446, 79, 476, 79)
      + svgBox(476, 48, 192, 62, '4. X² ≡ Y² (mod N)', 'gcd(X − Y, N) 拆出因子', 'dg-ok'),
      '二次筛四阶段流水线：用加法筛替代试除找到光滑关系，再用模 2 线性代数拼出平方同余');
  }
  if (id === 'gnfs' || id === 'snfs' || id === 'gpu-nfs' || id === 'fan-factories') {
    return svgWrap(680, 190,
      svgBox(20, 18, 175, 54, '有理侧：ℤ', 'a − b·m 光滑', 'dg-accent')
      + svgBox(20, 114, 175, 54, '代数侧：ℤ[α]', '齐次范数 bᵈ·f(a/b) 光滑', 'dg-accent')
      + svgArrow(195, 45, 258, 78)
      + svgArrow(195, 141, 258, 108)
      + svgBox(258, 60, 164, 68, '双侧格筛 + GF(2)', '同态 φ: α ↦ m (mod N)')
      + svgArrow(422, 94, 466, 94, '两侧开方')
      + svgBox(466, 56, 196, 76, 'φ(β)² ≡ (f′(m)Y)² (mod N)', 'gcd(φ(β) − f′(m)Y, N) 出因子', 'dg-ok'),
      '数域筛交换图：有理侧与代数侧分别凑成平方，经 f′(α) 映入 ℤ[α] 再由环同态 φ(α) = m 汇合到模 N 环中取 gcd');
  }
  if (id === 'shor' || id === 'regev') {
    return svgWrap(680, 170,
      svgBox(14, 52, 118, 60, id === 'shor' ? 'H⊗ᵐ 均匀叠加' : '离散高斯叠加', '量子态制备', 'dg-accent')
      + svgArrow(132, 82, 162, 82)
      + svgBox(162, 52, 146, 60, id === 'shor' ? '相干模幂 aˣ mod N' : '多维 ∏ aᵢᶻⁱ mod N', '周期信息写入相位')
      + svgArrow(308, 82, 338, 82)
      + svgBox(338, 52, 128, 60, id === 'shor' ? '逆 QFT 干涉' : 'd 维 QFT 采样', '峰值落在 k/r 附近', 'dg-accent')
      + svgArrow(466, 82, 496, 82)
      + svgBox(496, 52, 170, 60, id === 'shor' ? '连分数还原阶 r' : 'LLL 恢复关系格 z', '平方根 + gcd 拆 N', 'dg-ok'),
      id === 'shor' ? 'Shor 量子求阶链路：量子干涉放大周期峰值，经典连分数提取阶 r 后拆解 N' : 'Regev 多维采样链路：O(√n) 次短电路量子采样配合经典 LLL 恢复乘法关系');
  }
  if (id === 'batch-gcd') {
    return svgWrap(660, 180,
      svgBox(20, 18, 190, 56, '自底向上：乘积树', '两两相乘得根 P = ∏ Nᵢ', 'dg-accent')
      + svgArrow(210, 46, 260, 46)
      + svgBox(260, 18, 190, 56, '自顶向下：余数树', '逐层取 r_v = r_p mod v²')
      + svgArrow(450, 46, 496, 46)
      + svgBox(496, 18, 146, 56, '叶子提取', 'gcd(Nᵢ, rᵢ / Nᵢ)', 'dg-ok')
      + svgBox(120, 108, 420, 52, 'N₁=7×11, N₂=7×13, N₃=11×13 ⇒ 一次全筛', '总时间近线性 O(M log² M)，远快于 O(m²) 两两 gcd'),
      '批量 GCD 通过乘积树与余数树避免两两配对，一次性检测所有共享素因子');
  }
  if (['coppersmith', 'coppersmith-unknown-factor', 'partial-prime-bits', 'partial-private-exponent', 'boneh-durfee', 'roca'].includes(id)) {
    return svgWrap(680, 165,
      svgBox(12, 48, 146, 64, '1. 构造移位多项式', '根处均被 Nᵐ / bᵐ 整除', 'dg-accent')
      + svgArrow(158, 80, 190, 80)
      + svgBox(190, 48, 140, 64, '2. LLL 格基约化', '找极短系数向量 H(xX)')
      + svgArrow(330, 80, 362, 80)
      + svgBox(362, 48, 146, 64, '3. 模方程升级 Z 方程', '‖H(xX)‖ < B ⇒ H(r)=0')
      + svgArrow(508, 80, 538, 80)
      + svgBox(538, 48, 130, 64, '4. 整数求根', '恢复小根 / 因子', 'dg-ok'),
      'Coppersmith / 格小根通用引擎：用 LLL 短向量把模同余方程直接升级为整数上的精确零点');
  }
  if (id === 'wiener') {
    return svgWrap(660, 160,
      svgBox(16, 48, 146, 60, '公钥分数 e / N', '已知 ed − kφ(N) = 1', 'dg-accent')
      + svgArrow(162, 78, 198, 78, '展开')
      + svgBox(198, 48, 148, 60, '连分数渐近分数', '命中候选 k / d')
      + svgArrow(346, 78, 382, 78, '解二次')
      + svgBox(382, 48, 260, 60, 'φ = (ed−1)/k ⇒ S = N+1−φ', 'p, q = (S ± √(S²−4N)) / 2', 'dg-ok'),
      'Wiener 连分数攻击：当 d < N^(1/4)/3 时，k/d 必出现在 e/N 的连分数渐近分数中');
  }
  // Generic structured 4-stage pipeline tailored to the algorithm's actual steps
  const steps = guide.steps.slice(0, 4);
  const n = steps.length;
  const gap = 26, pad = 14, w = Math.floor((680 - 2 * pad - (n - 1) * gap) / n);
  let inner = '';
  steps.forEach((st, i) => {
    const x = pad + i * (w + gap);
    const cls = i === 0 ? 'dg-accent' : i === n - 1 ? 'dg-ok' : '';
    const title = st.title.length > 12 ? st.title.slice(0, 11) + '…' : st.title;
    inner += svgBox(x, 46, w, 64, `${i + 1}. ${title}`, '', cls);
    if (i < n - 1) inner += svgArrow(x + w, 78, x + w + gap, 78);
  });
  return svgWrap(680, 152, inner, `${guide.title}：核心逻辑链路`);
}

function runItems(data, guide, algorithm, prime) {
  const items = [], localPaths = [], seenPaths = new Set();
  const code = path => data.code.includes(path);
  const pushCode = (label, path) => {
    if (!code(path) || seenPaths.has(path)) return;
    seenPaths.add(path);
    localPaths.push({label, path});
    items.push(`<a href="${e(url('/code', {path}))}">${e(label)}</a> <code>${e(path)}</code>`);
  };
  if (prime) {
    items.push(`<a href="${e(url('/lab', {execution: 'browser', method: guide.id, n: prime.n || '31'}))}">在实验页运行</a> <small>浏览器，输入 ${e(prime.n || '31')}</small>`);
    if (guide.id === 'primality') pushCode('Python 实现（Miller–Rabin）', 'algorithms/primality.py');
    if (['trial-prime', 'pocklington', 'aks'].includes(guide.id)) pushCode('独立 Python 实现（已校对）', 'algorithms/primality_suite.py');
    pushCode('浏览器端实现', 'web/factor-worker.js');
    if (['aks', 'primality', 'pocklington'].includes(guide.id)) pushCode('服务器实现与证书核验', 'server/engines.py');
    return {items, localPaths};
  }
  if (browserMethod[guide.id]) items.push(`<a href="${e(url('/lab', {execution: 'browser', method: browserMethod[guide.id]}))}">在实验页运行</a> <small>浏览器</small>`);
  if (nativeMethod[guide.id]) items.push(`<a href="${e(url('/lab', {execution: 'recall', method: nativeMethod[guide.id]}))}">在实验页运行</a> <small>服务器端（访客可小预算试算）</small>`);
  const coverage = data.implementationCoverage?.rows?.find(row => row.id === guide.id);
  for (const route of coverage?.routes ?? []) {
    if (route.path && code(route.path)) pushCode(routeLabel(route.label), route.path);
    else if (route.url) items.push(`<a href="${e(route.url)}" target="_blank" rel="noopener noreferrer">${e(routeLabel(route.label))} ↗</a>`);
  }
  for (const [label, path] of extraCode[guide.id] ?? []) pushCode(label, path);
  for (const path of coverage?.validationFiles ?? []) pushCode('单元测试', path);
  if (!coverage && algorithm?.implementation && code(algorithm.implementation)) pushCode('Python 实现', algorithm.implementation);
  const practice = data.articles.some(article => article.id === 'algorithm-practices') ? data.practiceCatalog?.methods.find(method => method.id === guide.id) : null;
  if (practice?.status === 'scoped-practice-verified') items.push(`<a href="${e(url('/read/algorithm-practices', {section: `s-${guide.id}`}))}" data-algorithm-practice="${e(guide.id)}">可以重跑的小例（${e(practice.completedCaseCount)} 个）</a> <small>输入、输出与命令</small>`);
  else if (practice) items.push(`<span data-algorithm-practice="${e(guide.id)}">暂无完整通用求解器实现。</span> <a href="${e(url('/read/algorithm-practices', {section: `s-${guide.id}`}))}">原因与出处</a>`);
  return {items, localPaths};
}

export function guideHTML(model, data, id) {
  const guide = data.guides.find(item => item.id === id), chapter = model.chapter('guide', id);
  if (!guide || !chapter) return null;
  const algorithm = data.algorithms.find(item => item.id === id), prime = data.primality.find(item => item.id === id);
  const badges = [guideKinds[guide.kind], ...(algorithm ? evidenceTags(algorithm).map(tag => evidenceLabels[tag]) : [prime?.guarantee])].filter(Boolean)
    .map((label, index) => `<span class="badge${label === evidenceLabels.claim ? ' claim' : ''}"${index ? '' : ' data-kind'}>${e(label)}</span>`).join('');
  const sections = [];
  const section = (key, title, body) => { sections.push([key, title]); return `<section class="ch-section" id="${key}"><h2>${e(title)}</h2>${body}</section>`; };
  const facts = [['输入', algorithm?.input || '整数 N ≥ 2'], ['输出', algorithm?.output || primalityOutput[id] || ''], ['适用条件', algorithm?.inputConditions || '']].filter(([, value]) => value);
  const {items: run, localPaths} = runItems(data, guide, algorithm, prime);
  const sources = [...new Set([...(guide.sourceUrls || []), ...(algorithm?.sources || []), ...(prime?.source ? [prime.source] : [])])];
  const inlineCodes = localPaths.filter(({path}) => !path.startsWith('tests/')).slice(0, 2).map(({label, path}) =>
    `<details class="inline-code-box" data-inline-code="${e(path)}"><summary>展开源码 · ${e(label)} <code>${e(path)}</code></summary><pre class="inline-code-pre"><code>点击展开后加载源码…</code></pre></details>`
  ).join('');
  const pseudoSection = guide.pseudocode
    ? section('pseudocode', '算法伪代码', `<div class="pseudocode-card"><div class="pseudocode-head"><span>伪代码</span><button type="button" class="text-button" data-copy-pseudo>复制伪代码</button></div><pre class="pseudocode-pre"><code>${e(guide.pseudocode)}</code></pre></div>`)
    : '';
  const exampleBody = `<div class="ch-example" data-stepper><p class="given">${e(guide.example.input)}</p><div class="stepper-bar"><button type="button" class="button secondary stepper-btn" data-step-prev>← 上一步</button><button type="button" class="button secondary stepper-btn" data-step-next>下一步 →</button><button type="button" class="button secondary stepper-btn" data-step-play>▶ 自动演示</button><button type="button" class="text-button" data-step-all>全部高亮</button><span class="stepper-status" data-step-status>共 ${guide.example.walkthrough.length} 步</span></div><ol class="stepper-list">${guide.example.walkthrough.map((line, idx) => `<li data-step-item="${idx}">${e(line)}</li>`).join('')}</ol><p class="result">${e(guide.example.result)}</p><p class="check">核对：${e(guide.example.verification)}</p></div>`;
  const body = chapterHead(chapter, {lead: guide.intuition, badges})
    + section('diagram', '原理示意图', algorithmDiagramSVG(guide))
    + section('math', '核心数学推导', guide.math.map(item => `<div class="formula-card"><h3>${e(item.label)}</h3><div class="formula math" tabindex="0">${mathHTML(item.formula)}</div><p>${e(item.explanation)}</p></div>`).join(''))
    + pseudoSection
    + section('steps', '执行步骤', `<ol class="ch-steps">${guide.steps.map(step => `<li><div><h3>${e(step.title)}</h3><p>${e(step.body)}</p></div></li>`).join('')}</ol>`)
    + section('example', '手算与步进演示', exampleBody)
    + section('io', '输入、输出与边界', `<dl class="ch-facts">${facts.map(([label, value]) => `<dt>${e(label)}</dt><dd>${e(value)}</dd>`).join('')}</dl>`)
    + section('why', '正确性与复杂度', `<p>${e(guide.correctness)}</p><p>${e(guide.complexityNote)}</p>`)
    + section('pitfalls', '常见坑点', `<ul class="ch-pitfalls">${guide.pitfalls.map(line => `<li>${e(line)}</li>`).join('')}</ul>`)
    + (run.length ? section('run', '关联源码与运行', `<ul class="ch-run" data-implementation="${e(id)}">${run.map(item => `<li>${item}</li>`).join('')}</ul>${inlineCodes}`) : '')
    + section('sources', '参考文献与出处', `<ol class="ch-sources">${sources.map(href => `<li><a href="${e(href)}" target="_blank" rel="noopener noreferrer">${e(href)}</a></li>`).join('')}</ol>`)
    + pagerHTML(model, chapter);
  const related = [...guide.relatedIds.map(ref => model.chapter('guide', ref)), ...(alsoRead[id] ?? []).map(ref => model.chapter('article', ref))].filter(Boolean);
  const aside = outline('本页导航', sections.map(([key, title]) => `<li><a href="${e(url(`/algorithm/${id}`, {section: key}))}">${e(title)}</a></li>`))
    + outline('相关算法', related.map(item => `<li><a href="${e(item.href)}">${e(item.title)}<small>${e(item.label)}</small></a></li>`));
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
  <p class="figure-note">按各自代价公式的领先项画出。当 p ≈ √N 时，椭圆曲线法的 L_p[1/2, √2] 与二次筛的 L_N[1/2, 1] 同阶（图中前者略低仅因 ln(½ ln N) &lt; ln ln N 且略去了常数开销；对平衡半素数，实际工程上二次筛远快于椭圆曲线法）。因子越小，ρ 与椭圆曲线法的曲线越低，筛法的曲线不变。</p>`;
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

const factorMapRows = [
  ['数学分支', 'math', [
    ['ent', '初等数论与同余', 'CRT、二次剩余'],
    ['ant', '解析数论', '光滑数、L函数、大筛法'],
    ['algnt', '代数数论', '数域、类群、种论'],
    ['ag', '代数几何', '椭圆曲线、高亏格群'],
    ['lat', '数的几何与格', 'Minkowski、LLL/Gauss'],
    ['qc', '量子与复杂性', 'QFT、隐藏子群'],
  ]],
  ['核心机制', null, [
    ['m_ord', '模 p 碰撞与群阶', '对称性破缺 → gcd'],
    ['m_sq', '平方同余与 2-挠', 'x²≡y² / 歧型'],
    ['m_nf', '数域同态与范数', '双侧光滑 + 二次特征'],
    ['m_derand', '零点密度与特征和', '绕开例外零点 / 去随机'],
    ['m_lat', '短向量升级整方程', '小根格 / 二维格'],
    ['m_qft', '量子相位干涉', '求阶 / 多维关系格'],
  ]],
  ['代表算法', null, [
    ['a_rho', 'Pollard ρ', 'p−1、p+1'],
    ['a_ecm', '椭圆曲线法', 'ECM'],
    ['a_qs', '二次筛与类群', 'QS / LP92'],
    ['a_nfs', '数域筛', 'GNFS / SNFS'],
    ['a_hh', 'Harvey–Hittmeir', '确定性 N^(1/5)'],
    ['a_cop', 'Coppersmith', 'Boneh–Durfee'],
    ['a_cog', 'Cogentic 2026', 'L[1/3] / 确定性'],
    ['a_shor', 'Shor 与 Regev', '量子分解'],
  ]],
  ['边界与入口', 'use', [
    ['w_short', '短区间光滑猜想', 'ECM 严格化'],
    ['w_l13', 'L[1/3] 平衡墙', '无 Frobenius / 进位'],
    ['w_const', '常数压紧与审计', '105 常数 / Lean'],
    ['w_qnr', '确定性非剩余', '亚指数 → 多项式'],
    ['w_shift', '多元移位多项式', '格界自动发现'],
    ['w_qbound', '量子经典边界', '容错资源 / 无归约'],
  ]],
];
const factorMapKind = {
  m_ord: 'sym', a_rho: 'sym', a_ecm: 'sym',
  m_sq: 'shor', m_nf: 'shor', m_derand: 'shor', a_qs: 'shor', a_nfs: 'shor', a_cog: 'shor',
  m_lat: 'pq', m_qft: 'pq', a_hh: 'pq', a_cop: 'pq', a_shor: 'pq',
};
const factorMapEdges = [
  'ent>m_ord m_sq m_derand', 'ant>m_sq m_nf m_derand', 'algnt>m_sq m_nf m_derand', 'ag>m_ord', 'lat>m_lat m_qft', 'qc>m_qft',
  'm_ord>a_rho a_ecm', 'm_sq>a_qs a_nfs a_cog a_shor', 'm_nf>a_nfs a_cog', 'm_derand>a_qs a_cog', 'm_lat>a_hh a_cop a_shor', 'm_qft>a_shor',
  'a_ecm>w_short', 'a_qs>w_l13', 'a_nfs>w_l13', 'a_hh>w_const w_shift', 'a_cop>w_shift', 'a_cog>w_const w_qnr', 'a_shor>w_qbound',
].flatMap(line => { const [from, to] = line.split('>'); return to.split(' ').map(target => ({from, to: target, planned: false})); });

function layeredMapFigure(rows, kindMap, edgeList, {title, aria, legend, note}) {
  const W = 900, side = 6, nodeH = 42, rowY = [26, 186, 346, 506], H = rowY.at(-1) + nodeH + 6, at = {};
  const nodes = rows.map(([label, rowKind, row], r) => {
    const slot = (W - 2 * side) / row.length, gap = row.length > 10 ? 7 : 10;
    const boxes = row.map(([id, first, second], i) => {
      const x = side + i * slot + gap / 2, w = slot - gap, y = rowY[r], kind = rowKind ?? kindMap[id];
      at[id] = {cx: x + w / 2, top: y, bottom: y + nodeH, kind};
      const text = second ? `<text x="${(x + w / 2).toFixed(1)}" y="${y + 18}" text-anchor="middle">${e(first)}</text><text class="sub" x="${(x + w / 2).toFixed(1)}" y="${y + 33}" text-anchor="middle">${e(second)}</text>`
        : `<text x="${(x + w / 2).toFixed(1)}" y="${y + 26}" text-anchor="middle">${e(first)}</text>`;
      return `<g class="map-node k-${kind}" data-node="${id}"><title>${e([first, second].filter(Boolean).join(' '))}</title><rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${nodeH}" rx="6"/>${text}</g>`;
    }).join('');
    return `<text class="map-layer" x="${side}" y="${rowY[r] - 8}">${label}</text>${boxes}`;
  }).join('');
  const edges = edgeList.map(({from, to, planned}) => {
    const a = at[from], b = at[to], mid = (a.bottom + b.top) / 2, kind = a.kind === 'use' || a.kind === 'math' ? b.kind : a.kind;
    return `<path class="map-edge k-${kind}${planned ? ' planned' : ''}" data-a="${from}" data-b="${to}" d="M${a.cx.toFixed(1)} ${a.bottom}C${a.cx.toFixed(1)} ${mid} ${b.cx.toFixed(1)} ${mid} ${b.cx.toFixed(1)} ${b.top}"/>`;
  }).join('');
  return `<p class="figure-title">${e(title)}</p>
  <div class="map-scroll"><svg class="crypto-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(aria)}">${edges}${nodes}</svg></div>
  <ul class="figure-legend">${legend}</ul>
  <p class="figure-note">${e(note)}</p>`;
}

function factoringMathMapFigure() {
  return layeredMapFigure(factorMapRows, factorMapKind, factorMapEdges, {
    title: '数学分支、核心机制、代表算法与研究边界：自上而下，连线表示“驱动或受限于”',
    aria: '四层研究地图：六大数学分支连到六类核心机制，再到八组代表算法，最后连到六个开放边界与研究入口',
    legend: '<li><i class="k-sym"></i>依赖小因子或群阶光滑的方法</li><li><i class="k-shor"></i>筛法、数域、类群与无条件解析路线</li><li><i class="k-pq"></i>格约化、确定性几何与量子交叉路线</li>',
    note: '把指针移到或点按任一方块，只显示经过它的数学依赖链；再点一次或点空白处恢复。',
  });
}

function cogenticBreakdownFigure() {
  const rows = [
    {label: '论文原参数：平滑比自递归 (k=2)', val: 101.79, note: 'c_cap 21.0 × 4.847（论文取整 104→105）', color: 'var(--fig-1)'},
    {label: '论文原参数：稠密 GF(2) 高斯消元', val: 54.0, note: '3β = 54.0（论文写 55）', color: 'var(--fig-5)'},
    {label: '论文原参数：下降树递归', val: 40.84, note: '(21.0 + 2.0) / (1 − (1/12)^(1/3))', color: 'var(--fig-5)'},
    {label: '保余量调参后：自递归 (δ=0.29, β=12.72)', val: 76.54, note: 'c_cap 15.79 × 4.847（降幅约 25%）', color: 'var(--fig-2)'},
    {label: '保余量调参 + 假设 k=4 递归', val: 42.67, note: '15.79 × 2.702（高斯消元 38.2 紧随其后）', color: 'var(--fig-3)'},
    {label: '保余量调参 + 假设 k=8 递归', val: 38.16, note: '自递归降至 31.6，稠密消元 3β=38.2 成为新瓶颈', color: 'var(--fig-4)'},
  ];
  const W = 720, H = 264, left = 258, right = 16, top = 16, rowH = 38, maxV = 110;
  const scale = v => (v / maxV) * (W - left - right - 44);
  const bars = rows.map((r, i) => {
    const y = top + i * rowH;
    const bw = scale(r.val);
    return `<text x="${left - 10}" y="${y + 15}" text-anchor="end" class="dg-t">${e(r.label)}</text>
      <rect x="${left}" y="${y + 4}" width="${bw.toFixed(1)}" height="16" rx="4" fill="${r.color}" opacity="0.88"/>
      <text x="${(left + bw + 6).toFixed(1)}" y="${y + 16}" class="dg-t">${r.val.toFixed(1)}</text>
      <text x="${left}" y="${y + 32}" class="dg-s">${e(r.note)}</text>`;
  }).join('');
  return `<p class="figure-title">Cogentic 随机 L_N[1/3, C] 的常数拆解与瓶颈转移（主项指数常数 C）</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="条形图比较 Cogentic 原参数 101.8、保余量调参 76.5 及结构减税后的主项指数常数">${bars}</svg>
  <p class="figure-note">由 algorithms/cogentic_param_audit.py 按 Definition 2.7、Lemma 2.8 与 Section 6 的渐近主项算得。原参数下 101.8 的绝大部分来自 1/(1 − 2^(−1/3)) ≈ 4.847 倍的自递归放大。</p>`;
}

function coppersmithSublatticeFigure() {
  const ptsRect = [[1,0.25],[2,0.25],[3,0.25],[4,0.25],[5,0.258824],[8,0.266304],[12,0.272059],[20,0.276786],[40,0.280556]];
  const ptsPruned = [[1,0.25],[2,0.25],[3,0.260870],[4,0.265957],[5,0.270115],[8,0.277070],[12,0.281603],[20,0.285748],[40,0.289170]];
  const W = 720, H = 310, left = 58, right = 134, top = 16, bottom = 44, x0 = 1, x1 = 40, y0 = 0.245, y1 = 0.298;
  const X = m => left + (m - x0) / (x1 - x0) * (W - left - right);
  const Y = v => H - bottom - (v - y0) / (y1 - y0) * (H - top - bottom);
  const grid = [0.25, 0.26, 0.27, 0.28, 0.29].map(v => `<path class="grid" d="M${left} ${Y(v).toFixed(1)}H${W - right}"/><text x="${left - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${v.toFixed(2)}</text>`).join('');
  const ticks = [1, 5, 10, 15, 20, 30, 40].map(m => `<path class="axis" d="M${X(m).toFixed(1)} ${H - bottom}v5"/><text x="${X(m).toFixed(1)}" y="${H - bottom + 19}" text-anchor="middle">${m}</text>`).join('');
  const asym = [
    [1 - Math.SQRT1_2, '1 − 1/√2 ≈ 0.2929', 'var(--fig-1)'],
    [(7 - 2 * Math.sqrt(7)) / 6, '(7−2√7)/6 ≈ 0.2847', 'var(--fig-2)'],
    [0.25, '仅 x-移位 = 0.2500', 'var(--fig-5)'],
  ].map(([v, lbl, col]) => `<path class="key-line" stroke="${col}" d="M${left} ${Y(v).toFixed(1)}H${W - right}"/><text class="key-label" style="fill:${col}" x="${W - right + 6}" y="${(Y(v) + 4).toFixed(1)}">${lbl}</text>`).join('');
  const pathOf = pts => pts.map(([m, v], i) => `${i ? 'L' : 'M'}${X(m).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const dotsOf = (pts, col) => pts.map(([m, v]) => `<circle cx="${X(m).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.2" fill="${col}"><title>m=${m}, δ*=${v.toFixed(6)}</title></circle>`).join('');
  return `<p class="figure-title">标准 RSA（α = 1, γ = 1/2）下有限阶 m 的小私钥上界 δ*(m)</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="随格参数 m 从 1 增至 40，自动剪枝子格上界在 m=3 即越过 0.25 达到 6/23，持续领先矩形移位并收敛到 0.2929">
    ${grid}<path class="axis" d="M${left} ${top}V${H - bottom}H${W - right}"/>${ticks}${asym}
    <path class="curve" stroke="var(--fig-2)" d="${pathOf(ptsRect)}"/>${dotsOf(ptsRect, 'var(--fig-2)')}
    <path class="curve" stroke="var(--fig-1)" d="${pathOf(ptsPruned)}"/>${dotsOf(ptsPruned, 'var(--fig-1)')}
    <text x="${(left + W - right) / 2}" y="${H - 4}" text-anchor="middle">移位阶数 m</text>
  </svg>
  <ul class="figure-legend"><li><i style="background:var(--fig-1)"></i>不动点自动剪枝子格（保留 diag &lt; e^m 的行）</li><li><i style="background:var(--fig-2)"></i>全矩形 y-移位（最优整数 t）</li></ul>
  <p class="figure-note">由 algorithms/coppersmith_explorer.py 用精确有理数 Fraction 算得：m = 3 时剪枝子格自动选出 11 维格给出 6/23 ≈ 0.2609，而矩形移位要到 m = 5（27 维）才首次超过 0.25。</p>`;
}

const figures = {
  'factorization-experiment-map': () => `<a class="experiment-map-link" href="assets/factorization-experiment-map.svg" target="_blank" rel="noopener noreferrer">
    <img src="assets/factorization-experiment-map.svg" alt="六条整数分解实验方向，按研究对象、已有结果和待验证问题排列。下表逐项说明并链接到相关章节。">
    <span>打开可缩放原图</span>
  </a>`,
  'difficulty-curves': difficultyFigure,
  'case-2018-bits': bitsFigure,
  'case-2018-methods': methodsFigure,
  'rsa-records': recordsFigure,
  'crypto-map': cryptoMapFigure,
  'factoring-math-map': factoringMathMapFigure,
  'cogentic-constant-breakdown': cogenticBreakdownFigure,
  'coppersmith-sublattice-curve': coppersmithSublatticeFigure,
};
const figureBehaviour = {'crypto-map': bindCryptoMap, 'factoring-math-map': bindCryptoMap};

/** Draw the figures a chapter refers to (```figure <id>``` in its Markdown). */
export function renderFigures(root, data) {
  for (const node of root.querySelectorAll('[data-figure]')) {
    node.innerHTML = figures[node.dataset.figure]?.(data) ?? '';
    figureBehaviour[node.dataset.figure]?.(node);
  }
}
