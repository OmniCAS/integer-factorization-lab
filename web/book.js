// The book: parts and chapters (content/book.json), the table of contents in the left column,
// the home page, the pages of contents, and the chapter pages for algorithms and articles.
// Everything here is a pure function of the site data; app.js owns routing and the interactive pages.
import {escapeHTML as e, routeURL as url, inlineHTML, mathHTML, evidenceTags, evidenceLabels} from './lib.js';
import {tr, isEn} from './i18n.js';
import {animationHTML, bindAnimations} from './anim/index.js';
import {guideFigureHTML} from './guide-figures.js';

// app.js binds the animation player after each render; it reaches it through this module.
export {bindAnimations};

const ORDINALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];
const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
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
const guideKindsEn = {decision: 'Primality Testing', factoring: 'Integer Factoring', structured: 'Side-Information Factoring', message: 'Message Recovery', theory: 'Theoretical Bound', quantum: 'Quantum Algorithm'};
const evidenceLabelsEn = {claim: 'New Claim', quantum: 'Quantum / Resources', numerical: 'Numerical Experiment', mature: 'Mature Method', heuristic: 'Heuristic Complexity', theorem: 'Published Theorem', other: 'Conditions & Progress'};
export const guideKindLabel = k => isEn() ? (guideKindsEn[k] ?? guideKinds[k] ?? k) : (guideKinds[k] ?? k);
export const evidenceLabel = k => isEn() ? (evidenceLabelsEn[k] ?? evidenceLabels[k] ?? k) : (evidenceLabels[k] ?? k);

/** Parts with their chapters; chapters of the main text are numbered 1, 2, …, appendices A, B, …. */
export function bookModel(data) {
  const en = isEn();
  const parts = [], chapters = [];
  let number = 0, letter = 0, ordinal = 0;
  for (const source of data.book.parts) {
    const appendix = Boolean(source.appendix);
    const idx = appendix ? 0 : ordinal++;
    const part = {id: source.id, title: source.title, intro: source.intro, appendix, href: `#/part/${source.id}`, chapters: [],
      label: appendix ? '' : (en ? `Part ${ROMANS[idx] ?? (idx + 1)}` : `第${ORDINALS[idx]}部分`)};
    for (const item of source.chapters) {
      if (item.kind === 'guide' && !data.guides.some(guide => guide.id === item.ref)) continue;
      if (item.kind === 'article' && !data.articles.some(article => article.id === item.ref)) continue;
      const mark = appendix ? String.fromCharCode(65 + letter++) : String(++number);
      const chapter = {kind: item.kind, ref: item.ref, title: item.title, part, appendix, number: mark,
        label: appendix ? (en ? `Appendix ${mark}` : `附录 ${mark}`) : (en ? `Chapter ${mark}` : `第 ${mark} 章`)};
      chapter.href = chapterHref(chapter);
      part.chapters.push(chapter);
      chapters.push(chapter);
    }
    if (!part.chapters.length) continue;
    const first = part.chapters[0], last = part.chapters.at(-1);
    part.range = appendix
      ? (en ? (first === last ? `Appendix ${first.number}` : `Appendices ${first.number}–${last.number}`) : `附录 ${first.number}${first === last ? '' : `–${last.number}`}`)
      : first === last ? first.label : (en ? `Chapters ${first.number}–${last.number}` : `第 ${first.number}–${last.number} 章`);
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
/** Chapter numbers are written in the text as links "[第 N 章](#/…)" or "[Chapter N](#/…)"; the number shown is the
 *  chapter's current one, so inserting a chapter never leaves a stale number behind. */
export function renumberLinks(model, html) {
  return html
    .replace(/(<a\b[^>]*\bhref="(#\/[^"]*)"[^>]*>)(第 ?\d+ ?章|附录 ?[A-Z]|Chapter \d+|Appendix [A-Z])(<\/a>)/g, (whole, open, href, text, close) => {
      const chapter = chapterAt(model, href.replaceAll('&amp;', '&'));
      return chapter ? `${open}${chapter.label}${close}` : whole;
    })
    .replace(/(<a\b[^>]*\bhref="#\/part\/([^"?]*)"[^>]*>)(第[一二三四五六七八九十]+部分|Part [IVX]+)(<\/a>)/g, (whole, open, partId, text, close) => {
      const part = model.part(partId);
      return part?.label ? `${open}${part.label}${close}` : whole;
    });
}
/** "第 a–b 章" / "Chapters a–b" for the chapters a door or a list refers to, given as "kind:ref". */
export function rangeLabel(model, refs) {
  const found = refs.map(item => { const [kind, ref] = item.split(':'); return model.chapter(kind, ref); }).filter(Boolean);
  if (!found.length) return '';
  const first = found[0], last = found.at(-1);
  if (first === last) return first.label;
  return first.appendix
    ? (isEn() ? `Appendices ${first.number}–${last.number}` : `附录 ${first.number}–${last.number}`)
    : (isEn() ? `Chapters ${first.number}–${last.number}` : `第 ${first.number}–${last.number} 章`);
}
const numbered = chapter => `<span class="book-num">${e(chapter.number)}</span><span>${e(chapter.title)}</span>`;
export const chapterLink = (chapter, text = `${chapter.label}`) => `<a href="${e(chapter.href)}">${e(text)}</a>`;

/** The knowledge-map tree in the left column. Only the current module is expanded. */
export function tocHTML(model, current) {
  const currentPart = current?.chapters ? current : current?.part ?? null;
  return `<nav class="book-toc" aria-label="${e(tr('知识地图', 'Knowledge Map'))}">
    <a class="book-toc-intro${current === 'contents' ? ' current' : ''}" href="#/contents">${e(tr('知识地图', 'Knowledge Map'))}</a>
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
    <div class="book-main"><button type="button" class="book-toc-button" data-book-toc aria-expanded="false">☰ ${e(tr('知识地图', 'Knowledge Map'))}</button><div class="book-body">${body}</div></div>
    ${aside && !wide ? `<aside class="book-right">${aside}</aside>` : ''}
  </div>`;
}

export function chapterHead(chapter, {lead = '', badges = ''} = {}) {
  return `<header class="chapter-head">
    <div class="crumbs"><a href="#/contents">${e(tr('目录', 'Contents'))}</a> › <a href="${e(chapter.part.href)}">${e([chapter.part.label, chapter.part.title].filter(Boolean).join(' '))}</a></div>
    <h1><span class="book-num">${e(chapter.appendix ? chapter.label : chapter.number)}</span>${e(chapter.title)}</h1>
    ${badges ? `<div class="badges">${badges}</div>` : ''}${lead ? `<p class="chapter-lead">${e(lead)}</p>` : ''}
  </header>`;
}

export function pagerHTML(model, chapter) {
  const index = model.chapters.indexOf(chapter), previous = model.chapters[index - 1], next = model.chapters[index + 1];
  const side = (item, cls, word) => item ? `<a class="${cls}" href="${e(item.href)}"><small>${e(word)} · ${e(item.label)}</small><span>${e(item.title)}</span></a>` : '';
  return `<nav class="book-pager" aria-label="${e(tr('上一章与下一章', 'Previous and next chapter'))}">${side(previous, 'prev', tr('上一章', 'Previous'))}${side(next, 'next', tr('下一章', 'Next'))}</nav>`;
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
  const mainParts = model.parts.filter(part => !part.appendix);
  const parts = mainParts.map(part => `<a class="home-part" href="${e(part.href)}"><span class="home-part-range">${e(part.range)}</span><span class="home-part-body"><strong>${e(part.title)}</strong><span class="home-part-text">${e(part.intro)}</span></span></a>`).join('');
  return `<div class="page home">
    <section class="home-hero">
      <p class="home-kicker">${e(home.kicker)}</p>
      <h1>${e(home.title)}</h1>
      <div class="home-statement">${block(home.statement)}</div>
      <div class="home-about">${block(home.about)}</div>
      <div class="actions">${home.actions.map(action => `<a class="button${action.primary ? ' primary' : ''}" href="${e(action.href)}">${e(action.label)}</a>`).join('')}</div>
    </section>
    <section class="home-standing"><h2>${e(home.standingTitle)}</h2><dl class="home-facts">${home.standing.map(fact => `<div><dt>${inlineHTML(fact.figure)}</dt><dd>${inlineHTML(fact.text)}</dd></div>`).join('')}</dl></section>
    ${home.background ? `<section class="home-background"><h2 class="home-title">${e(home.background.title)}</h2><div class="home-about">${home.background.paragraphs.map(text => `<p>${inlineHTML(text)}</p>`).join('')}</div><div class="figure" data-figure="rsa-records"></div>${home.background.link ? `<p class="home-more"><a href="${e(home.background.link.href)}">${e(home.background.link.label)}${chapterAt(model, home.background.link.href) ? (isEn() ? ` (${e(chapterAt(model, home.background.link.href).label)})` : `（${e(chapterAt(model, home.background.link.href).label)}）`) : ''} →</a> · <a href="https://crypt.lookeng.cn/" target="_blank" rel="noopener noreferrer">${e(tr('完整密码学体系见姊妹站 crypt.lookeng.cn ↗', 'Full cryptography site: crypt.lookeng.cn ↗'))}</a></p>` : ''}</section>` : ''}
    <section><h2 class="home-title">${e(home.doorsTitle)}</h2><div class="home-doors">${doors}</div></section>
    <section><h2 class="home-title">${e(home.stepsTitle)}</h2><ol class="home-steps">${steps}</ol></section>
    <section><h2 class="home-title">${e(home.contentsTitle)}</h2><div class="home-parts">${parts}</div><p class="home-more"><a href="#/contents">${e(tr('进入完整知识地图', 'Open Knowledge Map'))}</a> · <a href="#/algorithms">${e(tr('算法库', 'Algorithm Library'))}</a> · <a href="#/lab">${e(tr('在线实验', 'Online Lab'))}</a> · <a href="#/competitions">${e(tr('题库实战', 'Challenges'))}</a></p></section>
    <section><h2 class="home-title">${e(home.sourcesTitle)}</h2><ul class="home-sources">${home.sources.map(line => `<li>${inlineHTML(line)}</li>`).join('')}</ul></section>
  </div>`;
}

/* ---------------------------------------------------------------- knowledge map (contents), parts */

function knowledgeMapBlocks() {
  const en = isEn();
  const gateChips = [
    ['#/algorithm/primality', 'Miller–Rabin'],
    ['#/algorithm/pocklington', tr('Pocklington 证书', 'Pocklington Cert')],
    ['#/algorithm/aks', 'AKS'],
    ['#/algorithm/trial-division', tr('完全幂与试除', 'Perfect Power & Trial')],
    ['#/read/primality-to-factoring', tr('判素理论→分解', 'Primality → Factoring')],
  ];
  const tracks = en ? [
    {
      badge: 'Route 1 · Cost depends on factor p',
      cls: 'kmap-t1',
      title: 'Small Factors & Smooth Group Orders',
      desc: 'Strip smaller prime factors first regardless of how many digits N has.',
      partHref: '#/part/classical-algorithms',
      links: [['#/algorithm/trial-division', 'Trial'], ['#/algorithm/pollard-rho', 'Pollard ρ (√p)'], ['#/algorithm/pollard-p-minus-1', 'p−1'], ['#/algorithm/williams-p-plus-1', 'p+1'], ['#/algorithm/ecm', 'ECM (L_p[1/2])']],
    },
    {
      badge: 'Route 2 · Cost depends on size of N',
      cls: 'kmap-t2',
      title: 'General Composites & Sieve Family',
      desc: 'When no small factor exists, gather smooth relations and solve over GF(2) to build x² ≡ y² (mod N).',
      partHref: '#/part/classical-algorithms',
      links: [['#/algorithm/fermat', 'Fermat'], ['#/algorithm/quadratic-sieve', 'QS (L_N[1/2])'], ['#/algorithm/gnfs', 'GNFS (L_N[1/3])'], ['#/algorithm/snfs', 'SNFS'], ['#/read/mature-tools', 'GMP-ECM / YAFU / CADO']],
    },
    {
      badge: 'Route 3 · Polynomial when extra info exists',
      cls: 'kmap-t3',
      title: 'RSA Side-Information & Lattice Attacks',
      desc: 'Shared primes, tiny d, partial bit leaks, structured primes, or CRT faults bypass general factoring.',
      partHref: '#/part/structured',
      links: [['#/algorithm/batch-gcd', 'Batch GCD'], ['#/algorithm/wiener', 'Wiener'], ['#/algorithm/boneh-durfee', 'Boneh–Durfee'], ['#/algorithm/coppersmith', 'Coppersmith'], ['#/algorithm/partial-prime-bits', 'Known p bits'], ['#/algorithm/roca', 'ROCA'], ['#/algorithm/crt-signature-gcd', 'CRT Fault']],
    },
    {
      badge: 'Route 4 · Breaking the classical L[1/3] wall',
      cls: 'kmap-t4',
      title: 'Quantum, Rigorous Bounds & Frontier',
      desc: 'Quantum order finding (polynomial), unconditional bounds, function-field contrast, and 2026 Lean audits.',
      partHref: '#/part/research-frontier',
      links: [['#/read/quantum-algorithms', 'Quantum Panorama'], ['#/read/quantum-factoring', 'Quantum Factoring'], ['#/algorithm/shor', 'Shor'], ['#/algorithm/regev', 'Regev'], ['#/read/complexity-bqp', 'BQP'], ['#/algorithm/cogentic-randomized', 'Cogentic 2026']],
    },
  ] : [
    {
      badge: '路线 ① · 耗时只取决于目标素因子 p',
      cls: 'kmap-t1',
      title: '小因子与光滑群阶',
      desc: '不管 N 总共有多少位，只要含有较小因子或 p±1 / 曲线群阶光滑，就先靠这一路拆开。',
      partHref: '#/part/classical-algorithms',
      links: [['#/algorithm/trial-division', '试除'], ['#/algorithm/pollard-rho', 'Pollard ρ (√p)'], ['#/algorithm/pollard-p-minus-1', 'p−1'], ['#/algorithm/williams-p-plus-1', 'p+1'], ['#/algorithm/ecm', 'ECM (L_p[1/2])']],
    },
    {
      badge: '路线 ② · 耗时取决于 N 的总位数',
      cls: 'kmap-t2',
      title: '一般大合数与筛法族',
      desc: '当小因子扫完仍剩平衡合数，改用筛法收集光滑关系，在 GF(2) 上消元拼出平方同余 x² ≡ y² (mod N)。',
      partHref: '#/part/classical-algorithms',
      links: [['#/algorithm/fermat', 'Fermat'], ['#/algorithm/quadratic-sieve', '二次筛 QS (L_N[1/2])'], ['#/algorithm/gnfs', '数域筛 GNFS (L_N[1/3])'], ['#/algorithm/snfs', '特殊数域筛 SNFS'], ['#/read/mature-tools', '工程工具']],
    },
    {
      badge: '路线 ③ · 具备额外信息时多项式击破',
      cls: 'kmap-t3',
      title: 'RSA 额外信息与格攻击',
      desc: '多模数共享素数、私钥过小、部分比特泄露、结构化素数或签名故障，均可在多项式时间内直接破解。',
      partHref: '#/part/structured',
      links: [['#/algorithm/batch-gcd', '批量 GCD'], ['#/algorithm/wiener', 'Wiener'], ['#/algorithm/boneh-durfee', 'Boneh–Durfee'], ['#/algorithm/coppersmith', 'Coppersmith'], ['#/algorithm/partial-prime-bits', '已知 p 比特'], ['#/algorithm/roca', 'ROCA'], ['#/algorithm/crt-signature-gcd', 'CRT 故障签名']],
    },
    {
      badge: '路线 ④ · 突破经典 L[1/3] 理论墙',
      cls: 'kmap-t4',
      title: '量子计算、严格界与研究前沿',
      desc: '从量子求阶、无条件严格上界到函数域对照、2026 Cogentic 论文常数审计与 Lean 形式化边界。',
      partHref: '#/part/research-frontier',
      links: [['#/read/quantum-algorithms', '量子算法全景'], ['#/read/quantum-factoring', '量子分解专章'], ['#/algorithm/shor', 'Shor'], ['#/algorithm/regev', 'Regev'], ['#/read/complexity-bqp', 'BQP'], ['#/algorithm/cogentic-randomized', 'Cogentic 2026']],
    },
  ];

  const engines = en ? [
    {
      name: '1. Smooth Numbers & Dickman ρ',
      idea: 'Every subexponential factoring algorithm trades factor-base size against the probability of hitting B-smooth values.',
      drives: [['#/algorithm/pollard-p-minus-1', 'p−1'], ['#/algorithm/ecm', 'ECM'], ['#/algorithm/quadratic-sieve', 'QS'], ['#/algorithm/gnfs', 'GNFS']],
      theory: [['#/read/smooth-numbers', 'Smooth Numbers: Theorems vs. Heuristics'], ['#/read/l13-barrier-and-function-fields', 'Why Classical Sieves Stall at L[1/3]']],
    },
    {
      name: '2. Square Congruence x² ≡ y² (mod N)',
      idea: 'Combining smooth relations over GF(2) (or ambiguous class-group forms) produces a nontrivial square root of 1 and splits N via gcd(x−y, N).',
      drives: [['#/algorithm/fermat', 'Fermat'], ['#/algorithm/quadratic-sieve', 'QS'], ['#/algorithm/gnfs', 'GNFS'], ['#/algorithm/lenstra-pomerance', 'Class Groups'], ['#/algorithm/shor', 'Shor post-proc']],
      theory: [['#/read/math-theory-map', 'How Math Theories Power Factoring'], ['#/read/class-group-methods', 'Class Groups & Removing GRH']],
    },
    {
      name: '3. Implicit CRT & Group-Order Collisions',
      idea: 'Arithmetic mod N runs in parallel mod p and mod q; when one component hits the identity or collides first, gcd reveals p.',
      drives: [['#/algorithm/primality', 'Miller–Rabin'], ['#/algorithm/pollard-rho', 'Pollard ρ'], ['#/algorithm/pollard-p-minus-1', 'p−1'], ['#/algorithm/williams-p-plus-1', 'p+1'], ['#/algorithm/ecm', 'ECM']],
      theory: [['#/read/primality-to-factoring', 'From Primality Theory to Factoring'], ['#/read/case-2018', '432-Digit Worked Case']],
    },
    {
      name: '4. Lattice Reduction (LLL) & Small Roots',
      idea: 'Short vectors in shift-polynomial lattices lift modular congruences into exact integer equations over ℤ, recovering small roots or leaked bits.',
      drives: [['#/algorithm/coppersmith', 'Coppersmith'], ['#/algorithm/boneh-durfee', 'Boneh–Durfee'], ['#/algorithm/partial-prime-bits', 'Bit Leaks'], ['#/algorithm/roca', 'ROCA'], ['#/algorithm/regev', 'Regev LLL']],
      theory: [['#/read/research-explorations-2026', 'Coppersmith Sublattice Explorer']],
    },
    {
      name: '5. Analytic Zeros, Derandomization & Lean',
      idea: 'Removing GRH and randomness runs straight into Siegel zeros, least quadratic nonresidues, and machine-audited formal proofs.',
      drives: [['#/algorithm/aks', 'AKS'], ['#/algorithm/harvey-hittmeir', 'Harvey–Hittmeir'], ['#/algorithm/cogentic-randomized', 'Cogentic 2026']],
      theory: [['#/read/rh-and-factoring', 'Role of the Riemann Hypothesis'], ['#/read/least-nonresidue', 'Deterministic Nonresidues'], ['#/read/formalization', 'Lean 4 Formalization Audit']],
    },
    {
      name: '6. Quantum Phase Interference, QFT & Hidden Subgroups',
      idea: 'Reversible modular arithmetic plus Quantum Fourier Transform converts hidden multiplicative periods or lattices into constructive interference peaks.',
      drives: [['#/algorithm/shor', 'Shor'], ['#/algorithm/regev', 'Regev'], ['#/read/complexity-bqp', 'BQP']],
      theory: [['#/read/quantum-algorithms', 'Quantum Algorithms Panorama'], ['#/read/quantum-factoring', 'Quantum Factoring & Resources'], ['#/read/quantum-simulation', 'Classical Simulation Limits']],
    },
  ] : [
    {
      name: '1. 光滑数与 Dickman ρ 分布',
      idea: '所有经典亚指数算法都在平衡“因子基大小”与“撞中 B-光滑数的概率”；短区间光滑分布更是 ECM 严格化的核心猜想。',
      drives: [['#/algorithm/pollard-p-minus-1', 'p−1'], ['#/algorithm/ecm', 'ECM'], ['#/algorithm/quadratic-sieve', '二次筛 QS'], ['#/algorithm/gnfs', '数域筛 GNFS']],
      theory: [['#/read/smooth-numbers', '光滑数：哪些估计是定理'], ['#/read/l13-barrier-and-function-fields', '为什么经典算法卡在 L[1/3]']],
    },
    {
      name: '2. 平方同余 x² ≡ y² (mod N) 与 GF(2) 消元',
      idea: '把指数向量拼成全偶数（或在二次型类群中找歧型），就能得到模 N 的非平凡平方根，再经 gcd(x−y, N) 拆出因子。',
      drives: [['#/algorithm/fermat', 'Fermat'], ['#/algorithm/quadratic-sieve', 'QS'], ['#/algorithm/gnfs', 'GNFS'], ['#/algorithm/lenstra-pomerance', '类群方法'], ['#/algorithm/shor', 'Shor 后处理']],
      theory: [['#/read/math-theory-map', '数学理论怎样作用在整数分解上'], ['#/read/class-group-methods', '类群方法：GRH 怎样进来又去掉']],
    },
    {
      name: '3. 隐式中国剩余定理与群阶碰撞',
      idea: '模 N 运算在未知的模 p 与模 q 分量上同步推进；只要某一侧先回到单位元或发生碰撞，gcd 立刻把 p 与 q 分离。',
      drives: [['#/algorithm/primality', 'Miller–Rabin'], ['#/algorithm/pollard-rho', 'Pollard ρ'], ['#/algorithm/pollard-p-minus-1', 'p−1'], ['#/algorithm/williams-p-plus-1', 'p+1'], ['#/algorithm/ecm', 'ECM']],
      theory: [['#/read/primality-to-factoring', '从判素理论到分解方法'], ['#/read/case-2018', '432 位整数实战拆解']],
    },
    {
      name: '4. 格基约化（LLL）与小根提升',
      idea: '用 LLL 在移位多项式格中找极短向量，把模同余方程直接升级为整数环 ℤ 上的精确零点方程，一口气恢复小根或泄露比特。',
      drives: [['#/algorithm/coppersmith', 'Coppersmith'], ['#/algorithm/boneh-durfee', 'Boneh–Durfee'], ['#/algorithm/partial-prime-bits', '部分比特泄露'], ['#/algorithm/roca', 'ROCA'], ['#/algorithm/regev', 'Regev 后处理']],
      theory: [['#/read/research-explorations-2026', '格移位子格搜索探索']],
    },
    {
      name: '5. 解析零点、去随机化与 Lean 形式化',
      idea: '想把启发式算法变成无条件严格定理、或彻底去掉随机性，就会直面 Siegel 零点、最小二次非剩余与机器核验边界。',
      drives: [['#/algorithm/aks', 'AKS'], ['#/algorithm/harvey-hittmeir', 'Harvey–Hittmeir'], ['#/algorithm/cogentic-randomized', 'Cogentic 2026']],
      theory: [['#/read/rh-and-factoring', '黎曼猜想在分解里起什么作用'], ['#/read/least-nonresidue', '确定地找二次非剩余'], ['#/read/formalization', '形式化：机器检查了什么']],
    },
    {
      name: '6. 量子相位干涉、QFT 与隐藏子群',
      idea: '可逆模幂与量子傅里叶变换把未知的乘法周期或多维关系格转化为频谱相长干涉峰，在多项式门内绕过经典 L[1/3] 墙。',
      drives: [['#/algorithm/shor', 'Shor'], ['#/algorithm/regev', 'Regev'], ['#/read/complexity-bqp', 'BQP']],
      theory: [['#/read/quantum-algorithms', '量子算法全景：QFT 与隐藏子群'], ['#/read/quantum-factoring', '量子分解：从求阶到资源账本'], ['#/read/quantum-simulation', '经典模拟的成本与开放边界']],
    },
  ];

  const chips = arr => arr.map(([href, label]) => `<a class="kmap-chip" href="${e(href)}">${e(label)}</a>`).join('');

  return `<section class="kmap-section" aria-label="${e(tr('分解路线宏观分工', 'Macro Factoring Routes'))}">
      <h2 class="kmap-heading">${e(tr('一、拿到一个整数 N：四条分解路线如何分工', '1. Given an Integer N: How the Four Factoring Routes Divide the Work'))}</h2>
      <div class="kmap-gate">
        <div class="kmap-gate-head"><strong>${e(tr('起点闸门 · 先判素与完全幂', 'Entry Gate · Primality & Perfect Powers'))}</strong><span>${e(tr('在进入分解前先排除素数和 N = aᵏ；已分解出的每个余数也要回到这里验素。', 'Rule out primes and perfect powers before factoring; every cofactor returns here.'))}</span></div>
        <div class="kmap-chips">${chips(gateChips)}<a class="kmap-chip kmap-chip-accent" href="#/lab">${e(tr('在实验台试跑 →', 'Try in Lab →'))}</a></div>
      </div>
      <div class="kmap-tracks">${tracks.map(t => `<article class="kmap-track ${t.cls}">
        <span class="kmap-badge">${e(t.badge)}</span>
        <h3><a href="${e(t.partHref)}">${e(t.title)}</a></h3>
        <p>${e(t.desc)}</p>
        <div class="kmap-chips">${chips(t.links)}</div>
      </article>`).join('')}</div>
    </section>
    <section class="kmap-section" aria-label="${e(tr('核心数学概念关联', 'Core Mathematical Engines'))}">
      <h2 class="kmap-heading">${e(tr('二、六大核心数学引擎：概念之间怎样串起全部算法', '2. Six Core Mathematical Engines Linking Concepts to Algorithms'))}</h2>
      <p class="quiet kmap-sub">${e(tr('几十种经典与量子分解算法背后其实只有六套反复出现的数学机制；点击任意标签可直接跳到对应算法或理论深度章。', 'Dozens of classical and quantum factoring methods reuse just six recurring mathematical engines. Click any chip to jump to its algorithm or theory chapter.'))}</p>
      <div class="kmap-engines">${engines.map(eng => `<article class="kmap-engine">
        <h3>${e(eng.name)}</h3>
        <p>${e(eng.idea)}</p>
        <div class="kmap-rel"><span>${e(tr('驱动算法', 'Drives'))}</span><div class="kmap-chips">${chips(eng.drives)}</div></div>
        <div class="kmap-rel"><span>${e(tr('理论深读', 'Theory'))}</span><div class="kmap-theory-links">${eng.theory.map(([href, lbl]) => `<a href="${e(href)}">${e(lbl)} →</a>`).join('')}</div></div>
      </article>`).join('')}</div>
    </section>`;
}

export function contentsHTML(model) {
  const mainParts = model.parts.filter(part => !part.appendix);
  const appendixParts = model.parts.filter(part => part.appendix);
  const chCount = model.chapters.filter(chapter => !chapter.appendix).length;
  const lead = isEn()
    ? `Macro map of ${chCount} main chapters organized into ${mainParts.length} core domains: start from the 4 decision routes or 6 mathematical engines, then jump directly into any chapter or tool.`
    : `全站 ${chCount} 篇正文整合为 ${mainParts.length} 大知识模块。先通过下方「四条分工路线」与「六大数学引擎」建立宏观认知，再按需切入具体章节、算法库或在线实验。`;

  const partSection = part => `<section id="part-${e(part.id)}" class="kmap-part-card">
    <h2><a href="${e(part.href)}">${e([part.label, part.title].filter(Boolean).join(' '))}</a></h2>
    <p class="part-intro">${e(part.intro)}</p>
    <ol>${part.chapters.map(chapter => `<li><a href="${e(chapter.href)}">${numbered(chapter)}</a></li>`).join('')}</ol>
  </section>`;

  return `<header class="chapter-head">
      <h1>${e(tr('整数分解知识地图', 'Integer Factorization Knowledge Map'))}</h1>
      <p class="chapter-lead">${e(lead)}</p>
      <div class="actions">
        <a class="button primary" href="#/algorithms">${e(tr('打开算法库（35 种方法）', 'Algorithm Library (35)'))}</a>
        <a class="button secondary" href="#/lab">${e(tr('在线实验台', 'Online Lab'))}</a>
        <a class="button secondary" href="#/competitions">${e(tr('题库实战', 'Challenges'))}</a>
        <a class="text-link" href="https://crypt.lookeng.cn/" target="_blank" rel="noopener noreferrer">${e(tr('姊妹站：密码学知识库 ↗', 'Sister site: Cryptography Lab ↗'))}</a>
      </div>
    </header>
    ${knowledgeMapBlocks()}
    <section class="kmap-section">
      <h2 class="kmap-heading">${e(tr('三、五大知识模块章节总览', '3. Five Core Domains: Complete Chapter Index'))}</h2>
      <div class="book-contents">
        ${mainParts.map(partSection).join('')}
        ${appendixParts.length ? `<details class="kmap-appendix"><summary>${e(tr('展开附录：实测原始数据、出处与历史调研归档笔记', 'Expand Appendix: Benchmark Records, References & Archival Notes'))}</summary>${appendixParts.map(partSection).join('')}</details>` : ''}
      </div>
    </section>`;
}

function chapterSummary(data, chapter) {
  if (chapter.kind === 'guide') return data.guides.find(guide => guide.id === chapter.ref)?.intuition ?? '';
  if (chapter.kind === 'article') return data.articles.find(article => article.id === chapter.ref)?.summary ?? '';
  return {
    lab: tr('输入一个整数，选一种方法，在浏览器或服务器上运行。', 'Enter an integer, choose a method, and run in the browser or on the native engine.'),
    problems: tr('公开的分解题目与竞赛；可以把核对过的整数载入实验页。', 'Public factoring challenges and competitions with verified integers ready for the lab.'),
    index: tr('按要解决的问题与成熟程度筛选全部方法。', 'Filter all methods by target task and maturity.'),
    sources: tr('全书引用的论文、文档与数据的出处。', 'Complete bibliography of papers, documentation, and benchmark sources.'),
    code: tr('本书的算法、测试与适配代码。', 'Reference implementations, tests, and backend adapters.'),
  }[chapter.kind] ?? '';
}

export function partHTML(model, data, part) {
  const index = model.parts.indexOf(part), previous = model.parts[index - 1], next = model.parts[index + 1];
  const side = (item, cls, word) => item ? `<a class="${cls}" href="${e(item.href)}"><small>${e(word)}</small><span>${e([item.label, item.title].filter(Boolean).join(' '))}</span></a>` : '';
  return `<header class="chapter-head"><div class="crumbs"><a href="#/contents">${e(tr('目录', 'Contents'))}</a></div>
    <h1>${part.label ? `<span class="book-num">${e(part.label)}</span>` : ''}${e(part.title)}</h1>
    <p class="chapter-lead">${e(part.intro)}</p></header>
  <ul class="book-sections">${part.chapters.map(chapter => `<li><a href="${e(chapter.href)}">${numbered(chapter)}</a><span class="book-summary">${e(chapterSummary(data, chapter))}</span></li>`).join('')}</ul>
  <nav class="book-pager" aria-label="${e(tr('上一部分与下一部分', 'Previous and next part'))}">${side(previous, 'prev', tr('上一部分', 'Previous part'))}${side(next, 'next', tr('下一部分', 'Next part'))}</nav>`;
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
  ecm: [['两阶段、Montgomery 曲线的 Python 实现', 'Two-stage Montgomery-curve Python implementation', 'algorithms/ecm_montgomery.py']],
  'williams-p-plus-1': [['纯 Python Lucas 序列实现（已校对）', 'Pure-Python Lucas sequence implementation (verified)', 'algorithms/pplus1.py']],
  'lenstra-pomerance': [['二元二次型类群复合、歧型提取与 SQUFOF 核心（Python）', 'Binary quadratic form class-group composition, ambiguous forms & SQUFOF core (Python)', 'algorithms/class_group.py']],
  gnfs: [['GNFS 双侧范数与同态核心教学实现（Python）', 'GNFS two-sided norm & homomorphism teaching implementation (Python)', 'algorithms/gnfs_toy.py']],
  'gpu-nfs': [['平方同余出口验证核心（Python）', 'Square-congruence exit verification core (Python)', 'algorithms/frontier_mechanisms.py']],
  'tensor-network-sieve': [['Schnorr 格 CVP 二元能量核心（Python）', 'Schnorr lattice CVP binary energy core (Python)', 'algorithms/frontier_mechanisms.py']],
  'neural-factor-candidates': [['高位乘积区间剪枝核心（Python）', 'High-bit product interval pruning core (Python)', 'algorithms/frontier_mechanisms.py']],
};
// Chapters that are not algorithm pages but belong next to one.
const alsoRead = {
  'cogentic-randomized': ['formalization', 'research-explorations-2026', 'research-frontier-and-roadmap'],
  'cogentic-deterministic': ['formalization', 'research-frontier-and-roadmap'],
  'fan-factories': ['l13-barrier-and-function-fields', 'formalization'],
  shor: ['quantum-factoring', 'quantum-algorithms', 'quantum-simulation', 'complexity-bqp'],
  regev: ['quantum-factoring', 'quantum-algorithms', 'quantum-simulation', 'research-frontier-and-roadmap'],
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
const routeLabel = label => isEn()
  ? label
    .replace('教学源码', 'Python implementation')
    .replace('原生引擎源码', 'Server native engine')
    .replace('执行适配源码', 'External tool adapter')
    .replace('固定来源', '(pinned upstream)')
    .replace('官方仓库', 'Upstream repository')
    .replace('源码', 'Source')
  : label.replace('教学源码', 'Python 实现').replace('原生引擎源码', '服务器上的引擎').replace('执行适配源码', '调用外部工具的适配').replace('固定来源', '（所用版本）');

const algorithmIOEn = {
  'trial-division': {input: 'Integer N ≥ 2', output: 'Small prime factor or termination', inputConditions: 'Cheap first pass for every input'},
  'pollard-rho': {input: 'Composite integer N', output: 'Smaller unknown prime factor p', inputConditions: 'Small to medium factors (up to ~25 digits)'},
  ecm: {input: 'N, smoothness bounds B1/B2, curve budget', output: 'Unknown prime factor p', inputConditions: 'Medium factors; succeeds when a random curve order #E(𝔽ₚ) is smooth'},
  'quadratic-sieve': {input: 'General composite N', output: 'Nontrivial factor / complete factorization', inputConditions: 'Medium-size general composites (~40–100 digits)'},
  gnfs: {input: 'General composite N without special structure', output: 'Nontrivial factor / complete factorization', inputConditions: 'Large general composites and balanced semiprimes (> 100 digits)'},
  snfs: {input: 'N and a favorable algebraic representation', output: 'Nontrivial factor / complete factorization', inputConditions: 'Low-degree, small-coefficient polynomial yielding small norms'},
  'lenstra-pomerance': {input: 'Arbitrary integer N', output: 'Complete prime factorization', inputConditions: 'Rigorous L[1/2, 1] randomized complexity baseline'},
  fermat: {input: 'Odd composite N = pq', output: 'Factors p, q', inputConditions: 'Effective when |q − p| is small; searches a² − N = b² from ⌈√N⌉'},
  'pollard-p-minus-1': {input: 'N and smoothness bounds B1/B2', output: 'Nontrivial factor p', inputConditions: 'Some prime p | N has smooth p − 1 dividing M = lcm(1..B1)'},
  'williams-p-plus-1': {input: 'N, Lucas parameter P, and smoothness bound', output: 'Nontrivial factor p', inputConditions: 'Discriminant is non-square mod p and p + 1 is smooth'},
  'batch-gcd': {input: 'Collection of public moduli Nᵢ', output: 'Shared prime factors across moduli', inputConditions: 'Moduli sharing a prime factor (e.g., weak RNG); near-linear via product & remainder trees'},
  coppersmith: {input: 'Composite N and monic integer polynomial f of degree δ', output: 'Small roots x₀ of f(x₀) ≡ 0 (mod N)', inputConditions: 'Rigorous bound |x₀| < N^(1/δ − ε) via LLL reduction to an exact integer polynomial'},
  'coppersmith-unknown-factor': {input: 'N, lower bound b ≥ N^β for unknown b | N, monic f of degree δ', output: 'Small roots x₀ of f(x₀) ≡ 0 (mod b)', inputConditions: 'Guaranteed scale |x₀| < N^(β²/δ − ε)'},
  'partial-prime-bits': {input: 'N and consecutive MSB or LSB bits of a prime factor', output: 'Factors p, q', inputConditions: 'For balanced n-bit N, knowing ~n/4 consecutive bits of p recovers p via small-root lattices'},
  'partial-private-exponent': {input: 'Public (N, e) and consecutive low bits of d', output: 'Private exponent d and factors p, q', inputConditions: 'Small public exponent e with ~n/4 known LSBs of d (Boneh–Durfee–Frankel)'},
  'random-private-bits': {input: 'Scattered known bits across redundant private-key fields (p, q, d, d_p, d_q)', output: 'Full private key and factors p, q', inputConditions: 'Heninger–Shacham heuristic threshold (~27% random known bits across all fields for small e)'},
  wiener: {input: 'Public (N, e) with unusually small private exponent d', output: 'Private exponent d and factors p, q', inputConditions: 'q < p < 2q, e < φ(N), d < N^(1/4)/3; checks convergents of e/N'},
  'boneh-durfee': {input: 'Public (N, e) with balanced p, q and e ≈ N', output: 'Private exponent d and factors p, q', inputConditions: 'Extends Wiener up to d < N^0.292 via bivariate small-root sublattices'},
  roca: {input: 'RSA modulus N generated by vulnerable Infineon library', output: 'Prime factors p, q and private key', inputConditions: 'Primes constrained to p = kM + (65537^a mod M) for primorial M'},
  'crt-signature-gcd': {input: 'N, e, message M, and a faulty CRT signature', output: 'Prime factor p via gcd', inputConditions: 'Signature valid mod p but corrupted mod q yields gcd(s^e − M, N) = p'},
  'rsa-message-recovery': {input: 'Task-dependent: small e + small message, shared N with coprime e₁, e₂, or low-e broadcast', output: 'Plaintext message m (not automatically p, q)', inputConditions: 'Integer root for m^e < N, Bézout combination for common modulus, or Coppersmith small roots'},
  'totient-reduction': {input: 'N with φ(N) or a valid (e, d) pair', output: 'Factors p, q', inputConditions: 'Quadratic formula from φ(N), or random square-root extraction from multiple ed − 1 of λ(N)'},
  'cogentic-randomized': {input: 'Arbitrary integer N', output: 'Complete prime factorization', inputConditions: 'Claimed assumption-free Las Vegas L_N[1/3, 105] algorithm (preprint; under audit)'},
  'cogentic-deterministic': {input: 'General composite N', output: 'Nontrivial factor', inputConditions: 'Claimed zero-randomness subexponential factoring (preprint; under audit)'},
  'fan-factories': {input: 'Large batch of same-size general integers N', output: 'Amortized factorizations', inputConditions: 'Requires shared precomputation or explicit batch model'},
  shor: {input: 'Integer N and fault-tolerant quantum computer', output: 'Nontrivial factor', inputConditions: 'Quantum order finding followed by classical continued fractions & gcd'},
  regev: {input: 'Integer N and fault-tolerant quantum computer', output: 'Nontrivial factor', inputConditions: 'O(√n) shorter quantum circuits paired with classical LLL post-processing'},
  'gpu-nfs': {input: 'NFS pipeline on GPU/CPU cluster', output: 'Engineering speedup for GNFS/SNFS', inputConditions: 'Accelerates sieving, ECM cofactoring, and GF(2) linear algebra'},
  'tensor-network-sieve': {input: 'N and classical simulation resources', output: 'Experimental factors on small inputs', inputConditions: 'Classical quantum-inspired tensor-network optimization'},
  'neural-factor-candidates': {input: 'N and trained neural model', output: 'Candidate factors on small benchmarks', inputConditions: 'Diffusion / beam-search pruning experiments on restricted sizes'},
  'harvey-hittmeir': {input: 'Arbitrary integer N', output: 'Complete prime factorization', inputConditions: 'Unconditional deterministic worst-case N^(1/5 + o(1)) baseline'},
};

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
       <text x="310" y="34" text-anchor="middle" class="dg-lbl">${e(tr('u · v = N（至少一个因子 ≤ √N）', 'u · v = N (at least one factor ≤ √N)'))}</text>
       <text x="170" y="112" text-anchor="middle" class="dg-t">u ≤ ⌊√N⌋</text>
       <text x="300" y="135" text-anchor="middle" class="dg-s">${e(tr('对称分界线 √N', 'Symmetry boundary √N'))}</text>
       <text x="450" y="112" text-anchor="middle" class="dg-t">v = N / u ≥ √N</text>
       <text x="180" y="60" text-anchor="middle" class="dg-s">${e(tr('只需扫描此区间', 'Only scan this range'))}</text>`,
      tr('若 N = u·v 为合数，必有较小因子 u 落在 [2, ⌊√N⌋] 内；超过 √N 仍无约数即证素数', 'Every composite N = u·v has a smaller factor u ∈ [2, ⌊√N⌋]; finding none proves N prime.'));
  }
  if (id === 'primality') {
    return svgWrap(660, 175,
      svgBox(20, 56, 118, 54, 'x₀ = aᵈ mod N', 'N−1 = 2ˢ·d', 'dg-accent')
      + svgArrow(138, 83, 188, 83, tr('平方', 'square'))
      + svgBox(188, 56, 118, 54, 'x₁ = x₀²', tr('连续平方 s−1 次', 'square s−1 times'))
      + svgArrow(306, 70, 385, 36, tr('命中 −1', 'hits −1'))
      + svgBox(385, 12, 130, 46, tr('本轮通过', 'Round passes'), tr('可能素数', 'probable prime'), 'dg-ok')
      + svgArrow(306, 83, 385, 83, tr('非±1→1', '≠±1 → 1'))
      + svgBox(385, 64, 250, 46, tr('撞出非平凡平方根！', 'Nontrivial sqrt of 1!'), tr('确定合数，gcd(x−1, N) 可提因子', 'Composite; gcd(x−1, N) splits N'), 'dg-warn')
      + svgArrow(306, 98, 385, 134, tr('链尾 ≠ 1', 'end ≠ 1'))
      + svgBox(385, 116, 250, 46, tr('违反费马条件', 'Fails Fermat check'), tr('确定合数（见证底数 a）', 'Proven composite (witness a)'), 'dg-warn'),
      tr('Miller–Rabin 平方链状态分叉：素数必从 1 开始或先经过 −1 再到 1；违例即确证合数', 'Miller–Rabin squaring chain: primes start at 1 or pass through −1 before reaching 1; any violation proves compositeness.'));
  }
  if (id === 'pollard-rho') {
    return svgWrap(640, 210,
      `<path d="M60 165 L195 165" class="dg-arrow" marker-end="url(#dg-arr)"/>
       <circle cx="305" cy="110" r="72" fill="none" class="dg-ring"/>
       <circle cx="60" cy="165" r="6" class="dg-node"/><text x="60" y="190" text-anchor="middle" class="dg-s">${e(tr('起点 x₀', 'Start x₀'))}</text>
       <circle cx="233" cy="110" r="6" class="dg-node"/><text x="205" y="100" text-anchor="end" class="dg-s">${e(tr('入环点', 'Cycle entry'))}</text>
       <circle cx="355" cy="58" r="7" class="dg-node-2"/><text x="370" y="52" class="dg-t">${e(tr('龟 xᵢ 与兔 x₂ᵢ', 'Tortoise xᵢ & Hare x₂ᵢ'))}</text>
       <text x="370" y="68" class="dg-s">${e(tr('模 p 碰撞：xᵢ ≡ x₂ᵢ (mod p)', 'Collision mod p: xᵢ ≡ x₂ᵢ (mod p)'))}</text>
       <text x="305" y="114" text-anchor="middle" class="dg-s">${e(tr('环长 λ ≈ √p', 'Cycle λ ≈ √p'))}</text>
       <text x="130" y="154" text-anchor="middle" class="dg-s">${e(tr('尾长 μ', 'Tail μ'))}</text>`
      + svgArrow(377, 110, 455, 110, tr('取差', 'diff'))
      + svgBox(455, 76, 165, 68, 'gcd(|xᵢ − x₂ᵢ|, N)', tr('p 整除差值 ⇒ 拆出 p', 'p divides diff ⇒ extracts p'), 'dg-accent'),
      tr('Pollard ρ 轨道在模未知素因子 p 下呈 ρ 形，约 √p 步即碰撞，由差值与 N 取 gcd 提因子', 'The Pollard ρ walk forms a ρ-shaped orbit mod p, colliding in ~√p steps so gcd(|xᵢ − x₂ᵢ|, N) reveals p.'));
  }
  if (id === 'pollard-p-minus-1' || id === 'williams-p-plus-1') {
    const isPlus = id === 'williams-p-plus-1';
    const grp = isPlus ? tr('p + 1 | M (扩域子群)', 'p + 1 | M (quadratic ext.)') : tr('p − 1 | M (乘法群)', 'p − 1 | M (mult. group)');
    const hit = isPlus ? 'V_M(P) ≡ 2 (mod p)' : 'a^M ≡ 1 (mod p)';
    const expr = isPlus ? 'gcd(V_M(P) − 2, N) = p' : 'gcd(a^M − 1, N) = p';
    return svgWrap(660, 175,
      svgBox(20, 58, 155, 58, isPlus ? tr('计算 V_M(P) mod N', 'Compute V_M(P) mod N') : tr('计算 a^M mod N', 'Compute a^M mod N'), 'M = lcm(1..B₁)', 'dg-accent')
      + svgArrow(175, 74, 248, 40, tr('CRT 模 p', 'CRT mod p'))
      + svgBox(248, 14, 175, 52, hit, grp, 'dg-ok')
      + svgArrow(175, 102, 248, 134, tr('CRT 模 q', 'CRT mod q'))
      + svgBox(248, 108, 175, 52, isPlus ? 'V_M(P) ≢ 2 (mod q)' : 'a^M ≢ 1 (mod q)', tr('另一因子未光滑', 'other factor unsmooth'))
      + svgArrow(423, 40, 478, 78)
      + svgArrow(423, 134, 478, 96)
      + svgBox(478, 58, 165, 58, expr, tr('一侧为零一侧非零', 'zero mod p, nonzero mod q'), 'dg-accent'),
      tr('利用中国剩余定理的隐式并行：模 N 运算在模 p 分量上提前归单位元，由 gcd 读出分离', 'Implicit CRT parallelism: the arithmetic mod N hits the identity mod p while staying nontrivial mod q, so gcd separates p.'));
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
       <text x="125" y="174" text-anchor="middle" class="dg-s">${e(tr('y² = x³ + ax + b（关于 x 轴对称）', 'y² = x³ + ax + b (symmetric in x)'))}</text>`
      + svgArrow(228, 92, 280, 92, tr('算 [M]P', '[M]P'))
      + svgBox(280, 56, 160, 72, tr('射影坐标 (X : Z)', 'Projective (X : Z)'), tr('若 #E(𝔽ₚ) | M，则 p | Z', 'If #E(𝔽ₚ) | M then p | Z'), 'dg-accent')
      + svgArrow(440, 92, 488, 92, tr('求逆失败', 'inv. fails'))
      + svgBox(488, 56, 152, 72, 'gcd(Z, N) = p', tr('换曲线 = 重抽群阶', 'new curve = new order'), 'dg-ok'),
      tr('ECM 通过更换椭圆曲线在 Hasse 区间内重抽群阶；抽中光滑阶曲线时，标量乘 [M]P 的射影分母 Z 被 p 整除', 'ECM resamples group orders inside the Hasse interval by switching elliptic curves; when #E(𝔽ₚ) is smooth, p divides the projective Z-coordinate of [M]P.'));
  }
  if (id === 'quadratic-sieve') {
    return svgWrap(680, 160,
      svgBox(10, 48, 122, 62, tr('1. 筛 Q(x)=x²−N', '1. Sieve Q(x)=x²−N'), tr('按步长 p 加 log p', 'add log p at stride p'), 'dg-accent')
      + svgArrow(132, 79, 162, 79)
      + svgBox(162, 48, 128, 62, tr('2. 收集光滑关系', '2. Smooth Relations'), '41²−N=2⁵, 43²−N=2³5²')
      + svgArrow(290, 79, 320, 79)
      + svgBox(320, 48, 126, 62, tr('3. GF(2) 消元', '3. GF(2) Matrix'), tr('求指数全偶子集', 'find even-exponent subset'))
      + svgArrow(446, 79, 476, 79)
      + svgBox(476, 48, 192, 62, '4. X² ≡ Y² (mod N)', tr('gcd(X − Y, N) 拆出因子', 'gcd(X − Y, N) splits N'), 'dg-ok'),
      tr('二次筛四阶段流水线：用加法筛替代试除找到光滑关系，再用模 2 线性代数拼出平方同余', 'Four-stage Quadratic Sieve pipeline: replace trial division with additive sieving, then combine smooth relations over GF(2) into X² ≡ Y² (mod N).'));
  }
  if (id === 'gnfs' || id === 'snfs' || id === 'gpu-nfs' || id === 'fan-factories') {
    return svgWrap(680, 190,
      svgBox(20, 18, 175, 54, tr('有理侧：ℤ', 'Rational Side: ℤ'), tr('a − b·m 光滑', 'a − b·m smooth'), 'dg-accent')
      + svgBox(20, 114, 175, 54, tr('代数侧：ℤ[α]', 'Algebraic Side: ℤ[α]'), tr('齐次范数 bᵈ·f(a/b) 光滑', 'norm bᵈ·f(a/b) smooth'), 'dg-accent')
      + svgArrow(195, 45, 258, 78)
      + svgArrow(195, 141, 258, 108)
      + svgBox(258, 60, 164, 68, tr('双侧格筛 + GF(2)', '2-Side Sieve + GF(2)'), tr('同态 φ: α ↦ m (mod N)', 'map φ: α ↦ m (mod N)'))
      + svgArrow(422, 94, 466, 94, tr('两侧开方', 'sq. roots'))
      + svgBox(466, 56, 196, 76, 'φ(β)² ≡ (f′(m)Y)² (mod N)', tr('gcd(φ(β) − f′(m)Y, N) 出因子', 'gcd(φ(β) − f′(m)Y, N) splits'), 'dg-ok'),
      tr('数域筛交换图：有理侧与代数侧分别凑成平方，经 f′(α) 映入 ℤ[α] 再由环同态 φ(α) = m 汇合到模 N 环中取 gcd', 'Number Field Sieve commutative diagram: combine smooth rational and algebraic norms into squares, map via φ(α) = m into ℤ/Nℤ, and take gcd.'));
  }
  if (id === 'shor' || id === 'regev') {
    return svgWrap(680, 170,
      svgBox(14, 52, 118, 60, id === 'shor' ? tr('H⊗ᵐ 均匀叠加', 'H⊗ᵐ Uniform') : tr('离散高斯叠加', 'Discrete Gaussian'), tr('量子态制备', 'State prep'), 'dg-accent')
      + svgArrow(132, 82, 162, 82)
      + svgBox(162, 52, 146, 60, id === 'shor' ? tr('相干模幂 aˣ mod N', 'Coherent aˣ mod N') : tr('多维 ∏ aᵢᶻⁱ mod N', 'Multi-dim ∏ aᵢᶻⁱ mod N'), tr('周期信息写入相位', 'Period encoded in phase'))
      + svgArrow(308, 82, 338, 82)
      + svgBox(338, 52, 128, 60, id === 'shor' ? tr('逆 QFT 干涉', 'Inverse QFT') : tr('d 维 QFT 采样', 'd-Dim QFT'), tr('峰值落在 k/r 附近', 'Peaks near k/r'), 'dg-accent')
      + svgArrow(466, 82, 496, 82)
      + svgBox(496, 52, 170, 60, id === 'shor' ? tr('连分数还原阶 r', 'Cont. Frac. → order r') : tr('LLL 恢复关系格 z', 'LLL → relation lattice'), tr('平方根 + gcd 拆 N', 'sqrt + gcd splits N'), 'dg-ok'),
      id === 'shor'
        ? tr('Shor 量子求阶链路：量子干涉放大周期峰值，经典连分数提取阶 r 后拆解 N', 'Shor quantum order-finding pipeline: QFT interference peaks at k/r, continued fractions recover r, and gcd splits N.')
        : tr('Regev 多维采样链路：O(√n) 次短电路量子采样配合经典 LLL 恢复乘法关系', 'Regev multi-dimensional sampling: O(√n) shorter quantum circuits paired with classical LLL lattice recovery.'));
  }
  if (id === 'batch-gcd') {
    return svgWrap(660, 180,
      svgBox(20, 18, 190, 56, tr('自底向上：乘积树', 'Bottom-Up Product Tree'), tr('两两相乘得根 P = ∏ Nᵢ', 'Pairwise product P = ∏ Nᵢ'), 'dg-accent')
      + svgArrow(210, 46, 260, 46)
      + svgBox(260, 18, 190, 56, tr('自顶向下：余数树', 'Top-Down Remainder Tree'), tr('逐层取 r_v = r_p mod v²', 'Reduce r_v = r_p mod v²'))
      + svgArrow(450, 46, 496, 46)
      + svgBox(496, 18, 146, 56, tr('叶子提取', 'Leaf Extraction'), 'gcd(Nᵢ, rᵢ / Nᵢ)', 'dg-ok')
      + svgBox(120, 108, 420, 52, tr('N₁=7×11, N₂=7×13, N₃=11×13 ⇒ 一次全筛', 'N₁=7×11, N₂=7×13, N₃=11×13 ⇒ one pass'), tr('总时间近线性 O(M log² M)，远快于 O(m²) 两两 gcd', 'Near-linear O(M log² M) vs. quadratic O(m²) pairwise gcd')),
      tr('批量 GCD 通过乘积树与余数树避免两两配对，一次性检测所有共享素因子', 'Batch GCD uses product and remainder trees to detect all shared prime factors in near-linear time.'));
  }
  if (['coppersmith', 'coppersmith-unknown-factor', 'partial-prime-bits', 'partial-private-exponent', 'boneh-durfee', 'roca'].includes(id)) {
    return svgWrap(680, 165,
      svgBox(12, 48, 146, 64, tr('1. 构造移位多项式', '1. Shift Polynomials'), tr('根处均被 Nᵐ / bᵐ 整除', 'Divisible by Nᵐ / bᵐ at root'), 'dg-accent')
      + svgArrow(158, 80, 190, 80)
      + svgBox(190, 48, 140, 64, tr('2. LLL 格基约化', '2. LLL Reduction'), tr('找极短系数向量 H(xX)', 'Short vector H(xX)'))
      + svgArrow(330, 80, 362, 80)
      + svgBox(362, 48, 146, 64, tr('3. 模方程升级 Z 方程', '3. Lift mod → over ℤ'), '‖H(xX)‖ < B ⇒ H(r)=0')
      + svgArrow(508, 80, 538, 80)
      + svgBox(538, 48, 130, 64, tr('4. 整数求根', '4. Integer Roots'), tr('恢复小根 / 因子', 'Recover root / factor'), 'dg-ok'),
      tr('Coppersmith / 格小根通用引擎：用 LLL 短向量把模同余方程直接升级为整数上的精确零点', 'Coppersmith small-root engine: LLL finds a short lattice combination turning a modular congruence into an exact zero over ℤ.'));
  }
  if (id === 'wiener') {
    return svgWrap(660, 160,
      svgBox(16, 48, 146, 60, tr('公钥分数 e / N', 'Public Ratio e / N'), tr('已知 ed − kφ(N) = 1', 'Given ed − kφ(N) = 1'), 'dg-accent')
      + svgArrow(162, 78, 198, 78, tr('展开', 'expand'))
      + svgBox(198, 48, 148, 60, tr('连分数渐近分数', 'CF Convergents'), tr('命中候选 k / d', 'Candidate k / d'))
      + svgArrow(346, 78, 382, 78, tr('解二次', 'solve'))
      + svgBox(382, 48, 260, 60, 'φ = (ed−1)/k ⇒ S = N+1−φ', 'p, q = (S ± √(S²−4N)) / 2', 'dg-ok'),
      tr('Wiener 连分数攻击：当 d < N^(1/4)/3 时，k/d 必出现在 e/N 的连分数渐近分数中', 'Wiener attack: when d < N^(1/4)/3, k/d must appear among the continued-fraction convergents of e/N.'));
  }
  // Generic structured 4-stage pipeline tailored to the algorithm's actual steps
  const steps = guide.steps.slice(0, 4);
  const n = steps.length;
  const gap = 26, pad = 14, w = Math.floor((680 - 2 * pad - (n - 1) * gap) / n);
  let inner = '';
  steps.forEach((st, i) => {
    const x = pad + i * (w + gap);
    const cls = i === 0 ? 'dg-accent' : i === n - 1 ? 'dg-ok' : '';
    const maxChars = isEn() ? 18 : 12;
    const title = st.title.length > maxChars ? st.title.slice(0, maxChars - 1) + '…' : st.title;
    inner += svgBox(x, 46, w, 64, `${i + 1}. ${title}`, '', cls);
    if (i < n - 1) inner += svgArrow(x + w, 78, x + w + gap, 78);
  });
  return svgWrap(680, 152, inner, isEn() ? `${guide.title}: core pipeline` : `${guide.title}：核心逻辑链路`);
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
    items.push(`<a href="${e(url('/lab', {execution: 'browser', method: guide.id, n: prime.n || '31'}))}">${e(tr('在实验页运行', 'Run in Online Lab'))}</a> <small>${e(isEn() ? `Browser, N = ${prime.n || '31'}` : `浏览器，输入 ${prime.n || '31'}`)}</small>`);
    if (guide.id === 'primality') pushCode(tr('Python 实现（Miller–Rabin）', 'Python implementation (Miller–Rabin)'), 'algorithms/primality.py');
    if (['trial-prime', 'pocklington', 'aks'].includes(guide.id)) pushCode(tr('独立 Python 实现（已校对）', 'Standalone Python implementation (verified)'), 'algorithms/primality_suite.py');
    pushCode(tr('浏览器端实现', 'Browser worker implementation'), 'web/factor-worker.js');
    if (['aks', 'primality', 'pocklington'].includes(guide.id)) pushCode(tr('服务器实现与证书核验', 'Server engine & certificate verifier'), 'server/engines.py');
    return {items, localPaths};
  }
  if (browserMethod[guide.id]) items.push(`<a href="${e(url('/lab', {execution: 'browser', method: browserMethod[guide.id]}))}">${e(tr('在实验页运行', 'Run in Online Lab'))}</a> <small>${e(tr('浏览器', 'Browser'))}</small>`);
  if (nativeMethod[guide.id]) items.push(`<a href="${e(url('/lab', {execution: 'recall', method: nativeMethod[guide.id]}))}">${e(tr('在实验页运行', 'Run in Online Lab'))}</a> <small>${e(tr('服务器端（访客可小预算试算）', 'Server native (guest trial available)'))}</small>`);
  const coverage = data.implementationCoverage?.rows?.find(row => row.id === guide.id);
  for (const route of coverage?.routes ?? []) {
    if (route.path && code(route.path)) pushCode(routeLabel(route.label), route.path);
    else if (route.url) items.push(`<a href="${e(route.url)}" target="_blank" rel="noopener noreferrer">${e(routeLabel(route.label))} ↗</a>`);
  }
  for (const [zhLabel, enLabel, path] of extraCode[guide.id] ?? []) pushCode(tr(zhLabel, enLabel), path);
  for (const path of coverage?.validationFiles ?? []) pushCode(tr('单元测试', 'Unit tests'), path);
  if (!coverage && algorithm?.implementation && code(algorithm.implementation)) pushCode(tr('Python 实现', 'Python implementation'), algorithm.implementation);
  const practice = data.articles.some(article => article.id === 'algorithm-practices') ? data.practiceCatalog?.methods.find(method => method.id === guide.id) : null;
  if (practice?.status === 'scoped-practice-verified') items.push(`<a href="${e(url('/read/algorithm-practices', {section: `s-${guide.id}`}))}" data-algorithm-practice="${e(guide.id)}">${e(isEn() ? `Reproducible worked runs (${practice.completedCaseCount})` : `可以重跑的小例（${practice.completedCaseCount} 个）`)}</a> <small>${e(tr('输入、输出与命令', 'Inputs, outputs & commands'))}</small>`);
  else if (practice) items.push(`<span data-algorithm-practice="${e(guide.id)}">${e(tr('暂无完整通用求解器实现。', 'No general-purpose standalone solver implemented.'))}</span> <a href="${e(url('/read/algorithm-practices', {section: `s-${guide.id}`}))}">${e(tr('原因与出处', 'Reason & references'))}</a>`);
  return {items, localPaths};
}

// The "In Depth" section of a guide: blocks of {title, body}, where a body item is a paragraph
// (inline formulas, links and **strong** allowed) or {figure: id} for a figure of guide-figures.js.
const explainHTML = blocks => `<div class="ch-explain">${blocks.map(block => `<h3>${inlineHTML(block.title)}</h3>${block.body.map(item => (typeof item === 'string' ? `<p>${inlineHTML(item)}</p>` : guideFigureHTML(item.figure))).join('')}`).join('')}</div>`;

export function guideHTML(model, data, id) {
  const primalityOutputEn = {
    'trial-prime': 'Prime or composite (deterministic)',
    primality: 'Composite (proven) or probable prime; deterministic for N < 2⁶⁴',
    pocklington: 'Prime with independently verifiable certificate, or composite',
    aks: 'Prime or composite (deterministic)',
  };
  const guide = data.guides.find(item => item.id === id), chapter = model.chapter('guide', id);
  if (!guide || !chapter) return null;
  const algorithm = data.algorithms.find(item => item.id === id), prime = data.primality.find(item => item.id === id);
  const ioEn = algorithmIOEn[id];
  const badges = [guideKindLabel(guide.kind), ...(algorithm ? evidenceTags(algorithm).map(tag => evidenceLabel(tag)) : [prime?.guarantee])].filter(Boolean)
    .map((label, index) => `<span class="badge${label === evidenceLabel('claim') ? ' claim' : ''}"${index ? '' : ' data-kind'}>${e(label)}</span>`).join('');
  const sections = [];
  const section = (key, title, body) => { sections.push([key, title]); return `<section class="ch-section" id="${key}"><h2>${e(title)}</h2>${body}</section>`; };
  const facts = [
    [tr('输入', 'Input'), isEn() ? (ioEn?.input || 'Integer N ≥ 2') : (algorithm?.input || '整数 N ≥ 2')],
    [tr('输出', 'Output'), isEn() ? (ioEn?.output || primalityOutputEn[id] || algorithm?.output || '') : (algorithm?.output || primalityOutput[id] || '')],
    [tr('适用条件', 'Conditions'), isEn() ? (ioEn?.inputConditions || '') : (algorithm?.inputConditions || '')],
  ].filter(([, value]) => value);
  const {items: run, localPaths} = runItems(data, guide, algorithm, prime);
  const sources = [...new Set([...(guide.sourceUrls || []), ...(algorithm?.sources || []), ...(prime?.source ? [prime.source] : [])])];
  const inlineCodes = localPaths.filter(({path}) => !path.startsWith('tests/')).slice(0, 2).map(({label, path}) =>
    `<details class="inline-code-box" data-inline-code="${e(path)}"><summary>${e(tr('展开源码', 'View source'))} · ${e(label)} <code>${e(path)}</code></summary><pre class="inline-code-pre"><code>${e(tr('点击展开后加载源码…', 'Expand to load source code…'))}</code></pre></details>`
  ).join('');
  const pseudoSection = guide.pseudocode
    ? section('pseudocode', tr('算法伪代码', 'Pseudocode'), `<div class="pseudocode-card"><div class="pseudocode-head"><span>${e(tr('伪代码', 'Pseudocode'))}</span><button type="button" class="text-button" data-copy-pseudo>${e(tr('复制伪代码', 'Copy'))}</button></div><pre class="pseudocode-pre"><code>${e(guide.pseudocode)}</code></pre></div>`)
    : '';
  const animation = animationHTML(id);
  const stepLen = guide.example.walkthrough.length;
  const exampleBody = `<div class="ch-example" data-stepper><p class="given">${e(guide.example.input)}</p><div class="stepper-bar"><button type="button" class="button secondary stepper-btn" data-step-prev>← ${e(tr('上一步', 'Prev'))}</button><button type="button" class="button secondary stepper-btn" data-step-next>${e(tr('下一步', 'Next'))} →</button><button type="button" class="button secondary stepper-btn" data-step-play>▶ ${e(tr('自动演示', 'Auto-play'))}</button><button type="button" class="text-button" data-step-all>${e(tr('全部高亮', 'Show all'))}</button><span class="stepper-status" data-step-status>${e(isEn() ? `${stepLen} steps` : `共 ${stepLen} 步`)}</span></div><ol class="stepper-list">${guide.example.walkthrough.map((line, idx) => `<li data-step-item="${idx}">${e(line)}</li>`).join('')}</ol><p class="result">${e(guide.example.result)}</p><p class="check">${e(tr('核对：', 'Check: '))}${e(guide.example.verification)}</p></div>`;
  const body = chapterHead(chapter, {lead: guide.intuition, badges})
    + section('diagram', tr('原理示意图', 'Diagram'), algorithmDiagramSVG(guide))
    + (animation ? section('animation', tr('动画演示', 'Animation'), animation) : '')
    + (guide.explain?.length ? section('explain', tr('原理详解', 'In Depth'), explainHTML(guide.explain)) : '')
    + section('math', tr('核心数学推导', 'Core Mathematics'), guide.math.map(item => `<div class="formula-card"><h3>${e(item.label)}</h3><div class="formula math" tabindex="0">${mathHTML(item.formula)}</div><p>${e(item.explanation)}</p></div>`).join(''))
    + pseudoSection
    + section('steps', tr('执行步骤', 'Steps'), `<ol class="ch-steps">${guide.steps.map(step => `<li><div><h3>${e(step.title)}</h3><p>${e(step.body)}</p></div></li>`).join('')}</ol>`)
    + section('example', tr('手算与步进演示', 'Worked Example'), exampleBody)
    + section('io', tr('输入、输出与边界', 'Input, Output & Conditions'), `<dl class="ch-facts">${facts.map(([label, value]) => `<dt>${e(label)}</dt><dd>${e(value)}</dd>`).join('')}</dl>`)
    + section('why', tr('正确性与复杂度', 'Correctness & Complexity'), `<p>${e(guide.correctness)}</p><p>${e(guide.complexityNote)}</p>`)
    + section('pitfalls', tr('常见坑点', 'Pitfalls'), `<ul class="ch-pitfalls">${guide.pitfalls.map(line => `<li>${e(line)}</li>`).join('')}</ul>`)
    + (run.length ? section('run', tr('关联源码与运行', 'Code & Online Lab'), `<ul class="ch-run" data-implementation="${e(id)}">${run.map(item => `<li>${item}</li>`).join('')}</ul>${inlineCodes}`) : '')
    + section('sources', tr('参考文献与出处', 'References'), `<ol class="ch-sources">${sources.map(href => `<li><a href="${e(href)}" target="_blank" rel="noopener noreferrer">${e(href)}</a></li>`).join('')}</ol>`)
    + pagerHTML(model, chapter);
  const related = [...guide.relatedIds.map(ref => model.chapter('guide', ref)), ...(alsoRead[id] ?? []).map(ref => model.chapter('article', ref))].filter(Boolean);
  const aside = outline(tr('本页导航', 'On this page'), sections.map(([key, title]) => `<li><a href="${e(url(`/algorithm/${id}`, {section: key}))}">${e(title)}</a></li>`))
    + outline(tr('相关算法', 'Related chapters'), related.map(item => `<li><a href="${e(item.href)}">${e(item.title)}<small>${e(item.label)}</small></a></li>`));
  return {html: body, aside, chapter, title: `${chapter.label} ${chapter.title}`};
}

/* ---------------------------------------------------------------- article chapters */

export function articleHTML(model, data, id, params, decorate = html => html) {
  const article = data.articles.find(item => item.id === id), chapter = model.chapter('article', id);
  if (!article) return null;
  const text = decorate(article.html.replace(/^\s*<h1[^>]*>[\s\S]*?<\/h1>/, ''));
  const notice = isEn() && article.untranslated
    ? `<p class="untranslated-notice">This archival appendix note is currently preserved in Chinese. All 18 main book chapters and all 35 algorithm guides are available in English.</p>`
    : '';
  const head = chapter ? chapterHead(chapter) : `<header class="chapter-head"><div class="crumbs"><a href="#/contents">${e(tr('目录', 'Contents'))}</a></div><h1>${e(article.title)}</h1></header>`;
  const toc = article.toc.filter(item => item.level > 1 && item.level < 4);
  const aside = outline(tr('本章', 'Contents'), toc.map(item => `<li class="level-${item.level}"><a href="${e(url(`/read/${id}`, {section: item.id}))}"${params.get('section') === item.id ? ' class="current"' : ''}>${inlineHTML(item.title)}</a></li>`));
  return {html: `${head}${notice}<article class="prose" data-article="${e(id)}">${text}</article>${chapter ? pagerHTML(model, chapter) : ''}`, aside, chapter, title: chapter ? `${chapter.label} ${chapter.title}` : article.title};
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
  const lines = drawn.map(({curve, points, x, y}) => `<path class="curve" stroke="${curve.color}" d="M${points.map(([d, v]) => `${X(d).toFixed(1)} ${Y(v).toFixed(1)}`).join('L')}"/><text class="curve-label" style="fill:${curve.color}" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${e(isEn() ? ({'试除': 'Trial', '椭圆曲线法': 'ECM', '二次筛': 'QS', '数域筛': 'GNFS'}[curve.name] ?? curve.name) : curve.name)}</text>`).join('');
  return `<p class="figure-title">${e(tr('N 是两个大小相近的素数之积时，各方法的步数', 'Step counts when N = p·q with balanced primes p ≈ q'))}</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(tr('五种方法的步数随 N 的位数增长的曲线：试除与 ρ 是指数的，椭圆曲线法、二次筛、数域筛是亚指数的，数域筛增长最慢', 'Step counts vs. decimal digits of N: trial division and Pollard rho are exponential; ECM, QS, and GNFS are subexponential with GNFS growing slowest'))}">
    ${grid}<path class="axis" d="M${left} ${top}V${H - bottom}H${W - right}"/>${ticks}${lines}
    <text x="${(left + W - right) / 2}" y="${H - 6}" text-anchor="middle">${e(tr('N 的十进制位数', 'Decimal digits of N'))}</text>
    <text transform="translate(14 ${(top + H - bottom) / 2}) rotate(-90)" text-anchor="middle">${e(tr('步数', 'Steps'))}</text>
  </svg>
  <p class="figure-note">${e(tr('按各自代价公式的领先项画出。当 p ≈ √N 时，椭圆曲线法的 L_p[1/2, √2] 与二次筛的 L_N[1/2, 1] 同阶（图中前者略低仅因 ln(½ ln N) < ln ln N 且略去了常数开销；对平衡半素数，实际工程上二次筛远快于椭圆曲线法）。因子越小，ρ 与椭圆曲线法的曲线越低，筛法的曲线不变。', 'Plotted from leading asymptotic terms. For balanced semiprimes p ≈ √N, ECM and QS share the L[1/2] class (in practice QS beats ECM on balanced semiprimes). Smaller factors lower the ρ and ECM curves while sieve curves stay fixed.'))}</p>`;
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
  return `<p class="figure-title">${e(isEn() ? `How much of the ${inputBits}-bit integer has been factored` : `这个数的 ${inputBits} bit 分掉了多少`)}</p>
  <div class="bits-bar" role="img" aria-label="${e(isEn() ? `${factors.length} prime factors totaling ~${found} bits; ${rest} bits remain unfactored` : `已分解的 ${factors.length} 个素因子共约 ${found} bit，余下 ${rest} bit 没有分解`)}">${factors.map(factor => `<span class="c-${factor.cls}" style="width:${(factor.bits / total * 100).toFixed(3)}%" title="${factor.bits} bit"></span>`).join('')}<span class="c-rest" style="width:${(rest / total * 100).toFixed(3)}%" title="${rest} bit"></span></div>
  <div class="bits-scale"><span style="width:${(found / total * 100).toFixed(3)}%">${e(isEn() ? `${factors.length} prime factors` : `${factors.length} 个素因子`)}</span><span>${e(isEn() ? `${progress.residual_digits} digits (${rest} bit) remaining` : `余下 ${progress.residual_digits} 位（${rest} bit），未分解`)}</span></div>
  <ul class="figure-legend"><li><i class="c-small"></i>${e(isEn() ? `Trial division & ρ (${count('small')})` : `试除与 ρ 找到的（${count('small')} 个）`)}</li><li><i class="c-ecm"></i>${e(isEn() ? `ECM (${count('ecm')})` : `椭圆曲线法找到的（${count('ecm')} 个）`)}</li><li><i class="c-pm1"></i>${e(isEn() ? `Pollard p−1 (${count('pm1')})` : `p−1 找到的（${count('pm1')} 个）`)}</li><li><i class="c-rest"></i>${e(tr('余下的合数', 'Remaining composite'))}</li></ul>`;
}

const methodNames = {
  '试除 · Python': '试除', 'Fermat · Python': 'Fermat', 'Brent ρ · Python': 'Pollard ρ（Python）', 'Brent ρ · FLINT算术': 'Pollard ρ（FLINT 算术）',
  'p−1 · Python stage1': 'p−1（底 2、3、5）', 'p−1 · GMP-ECM': 'p−1（GMP-ECM，随机的底）', 'p+1 · GMP-ECM': 'p+1（GMP-ECM）',
  'ECM · Python stage1': '椭圆曲线法（只有第一阶段）', 'ECM · GMP-ECM': '椭圆曲线法（GMP-ECM 7.0.6）', 'ECM · 原生引擎': '椭圆曲线法（GMP-ECM 7.0.4）',
  'QS · Python': '二次筛（Python）', 'SIQS · YAFU': '二次筛 SIQS（YAFU）', 'FLINT自动组合': 'FLINT 自动分解', 'GNFS · CADO配置预检': '数域筛（CADO-NFS）',
};
const methodNamesEn = {
  '试除 · Python': 'Trial division', 'Fermat · Python': 'Fermat', 'Brent ρ · Python': 'Pollard ρ (Python)', 'Brent ρ · FLINT算术': 'Pollard ρ (FLINT)',
  'p−1 · Python stage1': 'p−1 (bases 2, 3, 5)', 'p−1 · GMP-ECM': 'p−1 (GMP-ECM, random base)', 'p+1 · GMP-ECM': 'p+1 (GMP-ECM)',
  'ECM · Python stage1': 'ECM (Stage 1 only)', 'ECM · GMP-ECM': 'ECM (GMP-ECM 7.0.6)', 'ECM · 原生引擎': 'ECM (GMP-ECM 7.0.4)',
  'QS · Python': 'Quadratic Sieve (Python)', 'SIQS · YAFU': 'SIQS (YAFU)', 'FLINT自动组合': 'FLINT auto-factor', 'GNFS · CADO配置预检': 'GNFS (CADO-NFS)',
};

function methodsFigure(data) {
  const runs = data.benchmarkComparison?.runs;
  if (!runs?.length) return '';
  const rows = runs.map((run, order) => ({order, run, removed: run.inputBits - run.residualBits}))
    .sort((a, b) => b.removed - a.removed || a.order - b.order);
  const most = Math.max(...rows.map(row => row.removed), 1);
  return `<p class="figure-title">${e(isEn() ? `Single CPU core, 60 seconds: bits factored from the ${runs[0].inputBits}-bit input` : `一个处理器核、60 秒：每种方法从 ${runs[0].inputBits} bit 里分掉了多少`)}</p>
  <dl class="method-bars">${rows.map(({run, removed}) => {
    const cls = /p−1/.test(run.label) ? 'pm1' : /ECM/.test(run.label) ? '' : 'small';
    const value = removed
      ? `<span class="bar ${cls}" style="width:calc((100% - 11em) * ${(removed / most).toFixed(4)})"></span><span class="value">${e(isEn() ? `${run.provenFactorCount} primes, ${removed} bit` : `${run.provenFactorCount} 个素因子，${removed} bit`)}</span>`
      : `<span class="none">${e(run.algorithmStarted ? tr('没有结果', 'No factor found') : tr('没有运行：默认参数不支持这个长度', 'Skipped: default config does not support this size'))}</span>`;
    return `<dt>${e((isEn() ? methodNamesEn : methodNames)[run.label] ?? run.label)}</dt><dd>${value}</dd>`;
  }).join('')}</dl>
  <p class="figure-note">${e(tr('每一行都从原数出发单独运行。两行 GMP-ECM 用的是不同的曲线序列。', 'Each row ran independently from the original integer. The two GMP-ECM rows use different curve sequences.'))}</p>`;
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
  const keyLabelEn = {'512 出口级': '512 export', '1024 旧默认': '1024 legacy', '2048 现行标准': '2048 standard'};
  const keys = source.keySizes.map(key => `<path class="key-line" d="M${left} ${Y(key.bits)}H${W - right}"/><text class="key-label" x="${W - right + 6}" y="${Y(key.bits) + 4}">${e(isEn() ? (keyLabelEn[key.label] ?? key.label) : key.label)}</text>`).join('');
  const points = source.records.map(record => [X(year(record.date)), Y(record.bits), record]);
  const steps = points.map(([x, y], index) => index ? `H${x.toFixed(1)}V${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const now = X(2026.92), last = points.at(-1);
  const dots = points.map(([x, y, record]) => `<circle class="record-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6"><title>${e(isEn() ? `${record.name}, ${record.date}, ${record.bits} bits (${record.digits} digits)` : `${record.name}，${record.date}，${record.bits} bit（${record.digits} 位十进制）`)}</title></circle>`).join('');
  const named = new Set(['RSA-129', 'RSA-155', 'RSA-768', 'RSA-896']);
  const labels = points.filter(([, , record]) => named.has(record.name)).map(([x, y, record]) => {
    const dy = record === source.records.at(-1) ? 18 : record.name === 'RSA-129' ? 16 : -10;
    const dx = record.name === 'RSA-129' ? 4 : -2;
    const anchor = record.name === 'RSA-129' ? 'start' : 'end';
    return `<text class="record-label" x="${(x + dx).toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${anchor}">${e(record.name)}</text>`;
  }).join('');
  return `<p class="figure-title">${e(tr('公开分解过的最大一般整数，与 RSA 密钥的长度（bit）', 'Largest publicly factored general integers vs. RSA key sizes (bits)'))}</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(tr('1991 年到 2026 年分解纪录从 330 bit 增长到 896 bit；512 bit 在 1999 年被越过，1024 与 2048 bit 尚未', 'Factoring records grew from 330 bits in 1991 to 896 bits in 2026; 512-bit was crossed in 1999 while 1024- and 2048-bit remain unfactored'))}">
    ${grid}<path class="axis" d="M${left} ${top}V${H - bottom}H${W - right}"/>${ticks}${keys}
    <path class="record-step" d="${steps}H${now.toFixed(1)}"/>${dots}${labels}
    <text x="${(left + W - right) / 2}" y="${H - 4}" text-anchor="middle">${e(tr('年份', 'Year'))}</text>
  </svg>
  <p class="figure-note">${e(isEn() ? `${source.records.length} records, from ${source.records[0].name} (${source.records[0].bits} bit) to ${last[2].name} (${last[2].bits} bit). The last two used GPUs; resource figures come from the authors.` : `${source.records.length} 个纪录，从 ${source.records[0].name}（${source.records[0].bits} bit）到 ${last[2].name}（${last[2].bits} bit）。最后两个用 GPU 完成，资源数字出自完成者。`)}</p>`;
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

const mapRowsEn = [
  ['USES', 'use', [['tls', 'HTTPS', 'TLS'], ['pki', 'Certs', 'PKI'], ['im', 'Messaging', 'Signal etc.'], ['ssh', 'SSH'], ['vpn', 'VPN'], ['disk', 'Disk & File', 'Encryption'],
    ['code', 'Code', 'Signing'], ['dns', 'DNSSEC'], ['card', 'Cards &', 'e-ID'], ['coin', 'Crypto-', 'currency']]],
  ['ALGORITHMS', null, [['rsa', 'RSA'], ['ffdh', 'Finite-Field', 'DH, DSA'], ['ecdh', 'X25519', 'ECDH'], ['ecdsa', 'ECDSA', 'Ed25519'], ['bls', 'BLS', 'Pairing'],
    ['aes', 'AES'], ['chacha', 'ChaCha20'], ['sha', 'SHA-2', 'SHA-3'], ['hmac', 'HMAC', 'HKDF'], ['slh', 'SLH-DSA'], ['mlkem', 'ML-KEM'], ['mldsa', 'ML-DSA'], ['hqc', 'HQC']]],
  ['PROBLEMS', null, [['fac', 'Factoring'], ['fdl', 'Finite-Field', 'Discrete Log'], ['edl', 'Elliptic-Curve', 'Discrete Log'], ['prp', 'PRP / PRF', 'Symmetric'], ['hash', 'Collision &', 'Preimage'],
    ['lat', 'Lattices', 'LWE, SIS'], ['dec', 'Error-Correcting', 'Decoding']]],
  ['MATHEMATICS', 'math', [['ant', 'Analytic NT', 'Primes, Smooth'], ['ent', 'Algebraic NT', 'Number Fields'], ['qc', 'Quantum', 'Abelian HSP'], ['ag', 'Alg. Geometry', 'Curves, Pairings'],
    ['ff', 'Finite Fields', '& Algebra'], ['prob', 'Prob. & Fourier', 'Discrete Gauss'], ['cc', 'Complexity', 'One-Way Funcs'], ['geo', 'Geom. of Numbers', 'Minkowski, LLL'], ['codes', 'Coding Theory', 'Linear Codes']]],
];

function cryptoMapFigure() {
  const rows = isEn() ? mapRowsEn : mapRows;
  const W = 900, side = 6, nodeH = 42, rowY = [26, 186, 346, 506], H = rowY.at(-1) + nodeH + 6, at = {};
  const nodes = rows.map(([label, rowKind, row], r) => {
    const slot = (W - 2 * side) / row.length, gap = row.length > 10 ? 7 : 10;
    const boxes = row.map(([id, first, second], i) => {
      const x = side + i * slot + gap / 2, w = slot - gap, y = rowY[r], kind = rowKind ?? mapKind[id];
      at[id] = {cx: x + w / 2, top: y, bottom: y + nodeH, kind};
      const text = second ? `<text x="${(x + w / 2).toFixed(1)}" y="${y + 18}" text-anchor="middle">${e(first)}</text><text class="sub" x="${(x + w / 2).toFixed(1)}" y="${y + 33}" text-anchor="middle">${e(second)}</text>`
        : `<text x="${(x + w / 2).toFixed(1)}" y="${y + 26}" text-anchor="middle">${e(first)}</text>`;
      return `<g class="map-node k-${kind}" data-node="${id}"><title>${e([first, second].filter(Boolean).join(' '))}</title><rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${nodeH}" rx="6"/>${text}</g>`;
    }).join('');
    return `<text class="map-layer" x="${side}" y="${rowY[r] - 8}">${e(label)}</text>${boxes}`;
  }).join('');
  const edges = mapEdges.map(({from, to, planned}) => {
    const a = at[from], b = at[to], mid = (a.bottom + b.top) / 2, kind = a.kind === 'use' ? b.kind : a.kind;
    return `<path class="map-edge k-${kind}${planned ? ' planned' : ''}" data-a="${from}" data-b="${to}" d="M${a.cx.toFixed(1)} ${a.bottom}C${a.cx.toFixed(1)} ${mid} ${b.cx.toFixed(1)} ${mid} ${b.cx.toFixed(1)} ${b.top}"/>`;
  }).join('');
  return `<p class="figure-title">${e(tr('用途、算法、难题与数学：自上而下，连线表示“依赖”', 'Uses, Algorithms, Hard Problems & Mathematics: edges denote “depends on”'))}</p>
  <div class="map-scroll"><svg class="crypto-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(tr('四层地图：十种用途连到十三种算法，算法连到七类难题，难题连到九个数学领域', 'Four-layer map: 10 applications linked to 13 algorithms, 7 hard problems, and 9 fields of mathematics'))}">${edges}${nodes}</svg></div>
  <ul class="figure-legend"><li><i class="k-sym"></i>${e(tr('对称密码与哈希：量子计算机只给平方根级加速', 'Symmetric & hash: at most Grover square-root speedup'))}</li><li><i class="k-shor"></i>${e(tr('Shor 算法能破的公钥体制与难题', 'Public-key schemes & problems broken by Shor'))}</li><li><i class="k-pq"></i>${e(tr('后量子体制与难题', 'Post-quantum schemes & problems'))}</li><li><i class="k-planned"></i>${e(tr('标准已定，部署刚开始', 'Standardized; deployment underway'))}</li></ul>
  <p class="figure-note">${e(tr('把指针移到或点按任一方块，只显示经过它的路径；再点一次或点空白处恢复。', 'Hover or click any box to highlight only paths passing through it; click again or on empty space to reset.'))}</p>`;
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

const factorMapRowsEn = [
  ['MATHEMATICS', 'math', [
    ['ent', 'Elementary NT', 'CRT, Quad. Residues'],
    ['ant', 'Analytic NT', 'Smoothness, L-Funcs'],
    ['algnt', 'Algebraic NT', 'Number Fields, Class Grp'],
    ['ag', 'Alg. Geometry', 'Elliptic Curves'],
    ['lat', 'Lattices', 'Minkowski, LLL/Gauss'],
    ['qc', 'Quantum & Comp.', 'QFT, Hidden Subgroup'],
  ]],
  ['MECHANISMS', null, [
    ['m_ord', 'Mod-p Collisions', 'Symmetry Breaking → gcd'],
    ['m_sq', 'Square Congruence', 'x²≡y² / Ambiguous Forms'],
    ['m_nf', 'Field Homomorphism', '2-Side Smooth + Quad. Char'],
    ['m_derand', 'Zero Density & Sums', 'Avoid Siegel Zero / Derand'],
    ['m_lat', 'Short Vectors → ℤ', 'Small-Root / 2D Lattice'],
    ['m_qft', 'Quantum Interference', 'Order Finding / Rel. Lattice'],
  ]],
  ['ALGORITHMS', null, [
    ['a_rho', 'Pollard ρ', 'p−1, p+1'],
    ['a_ecm', 'Elliptic Curve', 'ECM'],
    ['a_qs', 'QS & Class Grp', 'QS / LP92'],
    ['a_nfs', 'Number Field Sieve', 'GNFS / SNFS'],
    ['a_hh', 'Harvey–Hittmeir', 'Deterministic N^(1/5)'],
    ['a_cop', 'Coppersmith', 'Boneh–Durfee'],
    ['a_cog', 'Cogentic 2026', 'L[1/3] / Det. Subexp'],
    ['a_shor', 'Shor & Regev', 'Quantum Factoring'],
  ]],
  ['OPEN WALLS', 'use', [
    ['w_short', 'Short-Interval Smooth', 'Rigorous ECM'],
    ['w_l13', 'L[1/3] Balance Wall', 'No Frobenius / Carries'],
    ['w_const', 'Constants & Audits', 'C=105 / Lean'],
    ['w_qnr', 'Det. Nonresidue', 'Subexp → Poly'],
    ['w_shift', 'Shift Polynomials', 'Automated Sublattices'],
    ['w_qbound', 'Quantum-Classical', 'Fault Tolerance / Bounds'],
  ]],
];

function factoringMathMapFigure() {
  return layeredMapFigure(isEn() ? factorMapRowsEn : factorMapRows, factorMapKind, factorMapEdges, {
    title: tr('数学分支、核心机制、代表算法与研究边界：自上而下，连线表示“驱动或受限于”', 'Mathematical Branches, Mechanisms, Representative Algorithms & Open Walls'),
    aria: tr('四层研究地图：六大数学分支连到六类核心机制，再到八组代表算法，最后连到六个开放边界与研究入口', 'Four-layer research map linking 6 mathematical branches, 6 mechanisms, 8 algorithm families, and 6 open boundaries'),
    legend: isEn()
      ? '<li><i class="k-sym"></i>Small-factor or smooth-order methods</li><li><i class="k-shor"></i>Sieves, number fields, class groups & analytic routes</li><li><i class="k-pq"></i>Lattices, deterministic geometry & quantum routes</li>'
      : '<li><i class="k-sym"></i>依赖小因子或群阶光滑的方法</li><li><i class="k-shor"></i>筛法、数域、类群与无条件解析路线</li><li><i class="k-pq"></i>格约化、确定性几何与量子交叉路线</li>',
    note: tr('把指针移到或点按任一方块，只显示经过它的数学依赖链；再点一次或点空白处恢复。', 'Hover or click any box to highlight its dependency chain; click again or on empty space to reset.'),
  });
}

function cogenticBreakdownFigure() {
  const rows = isEn() ? [
    {label: 'Original params: self-recursion (k=2)', val: 101.79, note: 'c_cap 21.0 × 4.847 (paper rounds 104 → 105)', color: 'var(--fig-1)'},
    {label: 'Original params: dense GF(2) elim.', val: 54.0, note: '3β = 54.0 (paper writes 55)', color: 'var(--fig-5)'},
    {label: 'Original params: descent tree', val: 40.84, note: '(21.0 + 2.0) / (1 − (1/12)^(1/3))', color: 'var(--fig-5)'},
    {label: 'Tuned (margin-preserving): k=2', val: 76.54, note: 'c_cap 15.79 × 4.847 (~25% reduction)', color: 'var(--fig-2)'},
    {label: 'Tuned + hypothetical k=4 recursion', val: 42.67, note: '15.79 × 2.702 (GF(2) elim. 38.2 close behind)', color: 'var(--fig-3)'},
    {label: 'Tuned + hypothetical k=8 recursion', val: 38.16, note: 'Self-recursion drops to 31.6; 3β=38.2 dominates', color: 'var(--fig-4)'},
  ] : [
    {label: '论文原参数：平滑比自递归 (k=2)', val: 101.79, note: 'c_cap 21.0 × 4.847（论文取整 104→105）', color: 'var(--fig-1)'},
    {label: '论文原参数：稠密 GF(2) 高斯消元', val: 54.0, note: '3β = 54.0（论文写 55）', color: 'var(--fig-5)'},
    {label: '论文原参数：下降树递归', val: 40.84, note: '(21.0 + 2.0) / (1 − (1/12)^(1/3))', color: 'var(--fig-5)'},
    {label: '保余量调参后：自递归 (δ=0.29, β=12.72)', val: 76.54, note: 'c_cap 15.79 × 4.847（降幅约 25%）', color: 'var(--fig-2)'},
    {label: '保余量调参 + 假设 k=4 递归', val: 42.67, note: '15.79 × 2.702（高斯消元 38.2 紧随其后）', color: 'var(--fig-3)'},
    {label: '保余量调参 + 假设 k=8 递归', val: 38.16, note: '自递归降至 31.6，稠密消元 38.2 成为新瓶颈', color: 'var(--fig-4)'},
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
  return `<p class="figure-title">${e(tr('Cogentic 随机 L_N[1/3, C] 的常数拆解与瓶颈转移（主项指数常数 C）', 'Cogentic Randomized L_N[1/3, C] Constant Breakdown & Bottleneck Shift'))}</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(tr('条形图比较 Cogentic 原参数 101.8、保余量调参 76.5 及结构减税后的主项指数常数', 'Bar chart comparing Cogentic original constant 101.8, margin-preserving tuning 76.5, and higher-arity recursion'))}">${bars}</svg>
  <p class="figure-note">${e(tr('由 algorithms/cogentic_param_audit.py 按 Definition 2.7、Lemma 2.8 与 Section 6 的渐近主项算得。原参数下 101.8 的绝大部分来自 1/(1 − 2^(−1/3)) ≈ 4.847 倍的自递归放大。', 'Computed by algorithms/cogentic_param_audit.py from Definition 2.7, Lemma 2.8, and Section 6 leading asymptotics. Most of the original 101.8 stems from the 1/(1 − 2^(−1/3)) ≈ 4.847× self-recursion multiplier.'))}</p>`;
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
    [0.25, tr('仅 x-移位 = 0.2500', 'x-shifts only = 0.2500'), 'var(--fig-5)'],
  ].map(([v, lbl, col]) => `<path class="key-line" stroke="${col}" d="M${left} ${Y(v).toFixed(1)}H${W - right}"/><text class="key-label" style="fill:${col}" x="${W - right + 6}" y="${(Y(v) + 4).toFixed(1)}">${e(lbl)}</text>`).join('');
  const pathOf = pts => pts.map(([m, v], i) => `${i ? 'L' : 'M'}${X(m).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const dotsOf = (pts, col) => pts.map(([m, v]) => `<circle cx="${X(m).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.2" fill="${col}"><title>m=${m}, δ*=${v.toFixed(6)}</title></circle>`).join('');
  return `<p class="figure-title">${e(tr('标准 RSA（α = 1, γ = 1/2）下有限阶 m 的小私钥上界 δ*(m)', 'Finite-order small private exponent bound δ*(m) for standard RSA (α = 1, γ = 1/2)'))}</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(tr('随格参数 m 从 1 增至 40，自动剪枝子格上界在 m=3 即越过 0.25 达到 6/23，持续领先矩形移位并收敛到 0.2929', 'As shift order m grows from 1 to 40, the pruned sublattice beats 0.25 at m=3 (6/23) and converges to 0.2929'))}">
    ${grid}<path class="axis" d="M${left} ${top}V${H - bottom}H${W - right}"/>${ticks}${asym}
    <path class="curve" stroke="var(--fig-2)" d="${pathOf(ptsRect)}"/>${dotsOf(ptsRect, 'var(--fig-2)')}
    <path class="curve" stroke="var(--fig-1)" d="${pathOf(ptsPruned)}"/>${dotsOf(ptsPruned, 'var(--fig-1)')}
    <text x="${(left + W - right) / 2}" y="${H - 4}" text-anchor="middle">${e(tr('移位阶数 m', 'Shift order m'))}</text>
  </svg>
  <ul class="figure-legend"><li><i style="background:var(--fig-1)"></i>${e(tr('不动点自动剪枝子格（保留 diag < e^m 的行）', 'Fixed-point pruned sublattice (rows with diag < e^m)'))}</li><li><i style="background:var(--fig-2)"></i>${e(tr('全矩形 y-移位（最优整数 t）', 'Full rectangular y-shifts (optimal integer t)'))}</li></ul>
  <p class="figure-note">${e(tr('由 algorithms/coppersmith_explorer.py 用精确有理数 Fraction 算得：m = 3 时剪枝子格自动选出 11 维格给出 6/23 ≈ 0.2609，而矩形移位要到 m = 5（27 维）才首次超过 0.25。', 'Computed in exact Fraction arithmetic by algorithms/coppersmith_explorer.py: at m = 3 the pruned sublattice finds an 11-dimensional lattice achieving 6/23 ≈ 0.2609, whereas rectangular shifts need m = 5 (dim 27) to pass 0.25.'))}</p>`;
}

const QFT_PRESETS = [
  {id: 'n15', n: 15, a: 2, r: 4, q: 64, labelZh: 'N=15, a=2 (r=4 ∣ 64)', labelEn: 'N=15, a=2 (r=4 | 64)'},
  {id: 'n21', n: 21, a: 2, r: 6, q: 64, labelZh: 'N=21, a=2 (r=6 ∤ 64)', labelEn: 'N=21, a=2 (r=6 ∤ 64)'},
  {id: 'n33', n: 33, a: 2, r: 10, q: 64, labelZh: 'N=33, a=2 (r=10 ∤ 64)', labelEn: 'N=33, a=2 (r=10 ∤ 64)'},
  {id: 'n35', n: 35, a: 2, r: 12, q: 64, labelZh: 'N=35, a=2 (r=12 ∤ 64)', labelEn: 'N=35, a=2 (r=12 ∤ 64)'},
];

function qftExactDistribution(r, Q) {
  // Exact marginal distribution P(c) = (1 / Q^2) * sum_{k=0}^{r-1} |sum_{j=0}^{L_k-1} exp(-2πi(k+jr)c/Q)|^2
  const probs = new Float64Array(Q);
  const invQ2 = 1 / (Q * Q);
  for (let c = 0; c < Q; c++) {
    let total = 0;
    for (let k = 0; k < r; k++) {
      const Lk = Math.floor((Q - 1 - k) / r) + 1;
      let re = 0, im = 0;
      for (let j = 0; j < Lk; j++) {
        const ang = (-2 * Math.PI * ((k + j * r) * c % Q)) / Q;
        re += Math.cos(ang);
        im += Math.sin(ang);
      }
      total += re * re + im * im;
    }
    probs[c] = total * invQ2;
  }
  return probs;
}

function continuedFractionDenoms(num, den, bound) {
  let p0 = 0, p1 = 1, q0 = 1, q1 = 0, a = num, b = den;
  const out = [];
  while (b) {
    const quot = Math.floor(a / b), rem = a % b;
    const p2 = quot * p1 + p0, q2 = quot * q1 + q0;
    p0 = p1; p1 = p2; q0 = q1; q1 = q2;
    if (q1 > bound) break;
    if (q1 >= 2) out.push(q1);
    a = b; b = rem;
  }
  return out;
}

function renderQftSpectrumInner(preset) {
  const probs = qftExactDistribution(preset.r, preset.q);
  const maxP = Math.max(...probs, 0.25);
  const W = 720, H = 224, L = 48, R = 16, T = 18, B = 38;
  const step = (W - L - R) / preset.q, bw = Math.max(4.5, step * 0.72);
  const exact = preset.q % preset.r === 0;
  const bars = [];
  for (let c = 0; c < preset.q; c++) {
    const p = probs[c], bh = Math.max(0.8, (p / maxP) * (H - T - B));
    const cx = L + (c + 0.5) * step, y = H - B - bh;
    const isPeak = p >= 0.04;
    bars.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="1.8" fill="${isPeak ? 'var(--fig-1)' : 'var(--fig-5)'}" opacity="${isPeak ? '0.94' : '0.45'}"><title>c=${c}, c/Q=${c}/${preset.q}, P=${(p * 100).toFixed(2)}%</title></rect>`);
  }
  const ticks = [0, 8, 16, 24, 32, 40, 48, 56, 63].map(c => {
    const cx = L + (c + 0.5) * step;
    return `<path class="axis" d="M${cx.toFixed(1)} ${H - B}v4"/><text x="${cx.toFixed(1)}" y="${H - B + 17}" text-anchor="middle">${c}</text>`;
  }).join('');
  const yTicks = [0, maxP / 2, maxP].map(v => {
    const yy = H - B - (v / maxP) * (H - T - B);
    return `<path class="grid" d="M${L} ${yy.toFixed(1)}H${W - R}"/><text x="${L - 7}" y="${(yy + 4).toFixed(1)}" text-anchor="end">${(v * 100).toFixed(0)}%</text>`;
  }).join('');
  const top = [...probs].map((p, c) => ({c, p})).filter(x => x.c > 0).sort((a, b) => b.p - a.p).slice(0, 4);
  const topText = top.map(({c, p}) => {
    const dens = continuedFractionDenoms(c, preset.q, preset.n);
    return `c=${c} (${(p * 100).toFixed(1)}%, CF→${dens.length ? dens.join('/') : '—'})`;
  }).join(' · ');
  const explain = exact
    ? tr(`r = ${preset.r} 整除 Q = ${preset.q}：所有振幅精确集中在 ${preset.r} 个等高锐峰（各 ${(100 / preset.r).toFixed(1)}%），旁瓣完全抵消为零。`,
         `r = ${preset.r} divides Q = ${preset.q}: all probability concentrates into ${preset.r} sharp peaks (${(100 / preset.r).toFixed(1)}% each) with zero side-lobe leakage.`)
    : tr(`r = ${preset.r} 不整除 Q = ${preset.q}：等差数列被截断，主峰落在最接近 s·Q/r 的整数处，周围出现对称旁瓣；连分数仍能从近峰恢复 r = ${preset.r} 的因子或本身。`,
         `r = ${preset.r} does not divide Q = ${preset.q}: truncating the arithmetic progression leaks side lobes around the nearest integers to s·Q/r, yet continued fractions still extract denominators dividing r = ${preset.r}.`);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(tr(`Q=${preset.q}、r=${preset.r} 的精确 QFT 测量概率谱`, `Exact QFT probability spectrum for Q=${preset.q}, r=${preset.r}`))}">
    ${yTicks}<path class="axis" d="M${L} ${T}V${H - B}H${W - R}"/>${ticks}${bars}
    <text x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle">${e(tr(`测量输出 c ∈ [0, ${preset.q - 1}]（频率估计 c / ${preset.q} ≈ s / ${preset.r}）`, `Measured output c ∈ [0, ${preset.q - 1}] (phase estimate c / ${preset.q} ≈ s / ${preset.r})`))}</text>
  </svg>
  <p class="qft-summary"><strong>${e(tr('主要非零峰与连分数分母：', 'Top nonzero peaks & CF denominators: '))}</strong><code>${e(topText)}</code></p>
  <p class="figure-note">${e(explain)}</p>`;
}

function qftSpectrumFigure() {
  const first = QFT_PRESETS[1]; // Default to N=21 (r=6 ∤ 64) so readers immediately see near-peaks + side lobes!
  return `<p class="figure-title">${e(tr('精确 QFT 测量概率谱（Q = 64）：点击切换整数对照“整除锐峰”与“非整除旁瓣”', 'Exact QFT Measurement Probability Spectrum (Q = 64): Compare Exact Peaks vs. Side-Lobe Leakage'))}</p>
  <div class="qft-controls" role="group" aria-label="${e(tr('切换 QFT 频谱预设', 'Switch QFT spectrum preset'))}">
    ${QFT_PRESETS.map(p => `<button type="button" class="qft-btn${p.id === first.id ? ' active' : ''}" data-qft-preset="${p.id}">${e(isEn() ? p.labelEn : p.labelZh)}</button>`).join('')}
  </div>
  <div data-qft-body>${renderQftSpectrumInner(first)}</div>`;
}

function bindQftSpectrum(root) {
  const buttons = [...root.querySelectorAll('[data-qft-preset]')];
  const body = root.querySelector('[data-qft-body]');
  if (!buttons.length || !body) return;
  buttons.forEach(btn => btn.addEventListener('click', () => {
    const preset = QFT_PRESETS.find(p => p.id === btn.dataset.qftPreset);
    if (!preset) return;
    buttons.forEach(b => b.classList.toggle('active', b === btn));
    body.innerHTML = renderQftSpectrumInner(preset);
  }));
}

function quantumTradeoffsFigure() {
  const rows = isEn() ? [
    {label: 'Gidney–Ekerå (2019/2021)', qubits: 20_000_000, text: '~20M phys. qubits · ~8 hours', sub: 'Surface code, 10⁻³ gate error, 1 μs cycle', color: 'var(--fig-5)'},
    {label: 'Gidney (2025)', qubits: 950_000, text: '<1M phys. qubits · <1 week', sub: 'Yoked surface code + magic state cultivation + RNS approx.', color: 'var(--fig-1)'},
    {label: 'Pinnacle qLDPC (2026)', qubits: 100_000, text: '<100k–120k phys. qubits · ~1 month', sub: 'qLDPC code (deg-8 connectivity), 10⁻³ gate error', color: 'var(--fig-3)'},
    {label: 'Alice & Bob Cat (2026)', qubits: 45_000, text: '~22.6k–45k cat qubits · ~3.14 days', sub: 'Biased-noise cat qubits (phase-flip 5×10⁻⁴ assumption)', color: 'var(--fig-4)'},
    {label: 'Reconfigurable Atoms (2026)', qubits: 26_000, text: '~10k–26k+ atoms · weeks–months', sub: 'Neutral atoms w/ nonlocal shuttling (longer runtime tradeoff)', color: 'var(--fig-2)'},
  ] : [
    {label: 'Gidney–Ekerå（2019/2021）', qubits: 20_000_000, text: '约 2,000 万物理比特 · 约 8 小时', sub: '表面码，10⁻³ 门错误率，1 μs 周期', color: 'var(--fig-5)'},
    {label: 'Gidney（2025）', qubits: 950_000, text: '不到 100 万物理比特 · 不到 1 周', sub: 'yoked 表面码 + 魔态培育 + 近似剩余算术', color: 'var(--fig-1)'},
    {label: 'Pinnacle qLDPC（2026）', qubits: 100_000, text: '约 10 万–12 万物理比特 · 约 1 个月', sub: '高码率 qLDPC 码（需非近邻 8 度连接）', color: 'var(--fig-3)'},
    {label: 'Alice & Bob 猫态（2026）', qubits: 45_000, text: '约 2.3 万–4.5 万物理比特 · 约 3.14 天', sub: '偏置噪声猫态量子比特（强抑制比特翻转假设）', color: 'var(--fig-4)'},
    {label: '可重排中性原子（2026）', qubits: 26_000, text: '约 1 万–数万原子 · 数周至数月', sub: '中性原子非局域搬运（以更长运行时间换取更少比特）', color: 'var(--fig-2)'},
  ];
  const W = 720, L = 196, R = 16, top = 16, rowH = 44, H = top + rows.length * rowH + 34;
  const minLog = 4, maxLog = 7.6; // 10^4 to ~4×10^7
  const scale = q => ((Math.log10(q) - minLog) / (maxLog - minLog)) * (W - L - R - 180);
  const grid = [4, 5, 6, 7].map(exp => {
    const x = L + ((exp - minLog) / (maxLog - minLog)) * (W - L - R - 180);
    const lbl = exp === 4 ? '10⁴' : exp === 5 ? '10⁵' : exp === 6 ? '10⁶' : '10⁷';
    return `<path class="grid" d="M${x.toFixed(1)} ${top - 4}V${H - 28}"/><text x="${x.toFixed(1)}" y="${H - 10}" text-anchor="middle">${lbl}</text>`;
  }).join('');
  const bars = rows.map((row, i) => {
    const y = top + i * rowH, bw = Math.max(12, scale(row.qubits));
    return `<text x="${L - 10}" y="${y + 15}" text-anchor="end" class="dg-t">${e(row.label)}</text>`
      + `<rect x="${L}" y="${y + 3}" width="${bw.toFixed(1)}" height="15" rx="3.5" fill="${row.color}" opacity="0.9"/>`
      + `<text x="${(L + bw + 7).toFixed(1)}" y="${y + 15}" class="dg-t">${e(row.text)}</text>`
      + `<text x="${L}" y="${y + 33}" class="dg-s">${e(row.sub)}</text>`;
  }).join('');
  return `<p class="figure-title">${e(tr('RSA-2048 容错量子分解设计估算演化（对数横轴：物理量子比特数，含硬件假设）', 'Evolution of RSA-2048 Fault-Tolerant Quantum Resource Estimates (log₁₀ physical qubits)'))}</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(tr('对数横轴条形图比较 2019 至 2026 年五份 RSA-2048 容错量子资源设计估算，并标明纠错码、连接度与运行时间前提', 'Log-scale bar chart comparing five RSA-2048 fault-tolerant resource estimates from 2019 to 2026'))}">
    ${grid}<path class="axis" d="M${L} ${top - 4}V${H - 28}H${W - R}"/>${bars}
  </svg>
  <p class="figure-note">${e(tr('横轴为物理量子比特的对数刻度。各估算依赖截然不同的纠错码、连接拓扑与物理错误假设，均属架构论文估算而非建成硬件。2026 年公开纠错硬件仍处于几十个逻辑比特量级。', 'Log₁₀ scale of physical qubits. Each estimate assumes different QEC codes, connectivity, noise models, and runtimes; none is a hardware demonstration. Publicly demonstrated fault-tolerant machines in 2026 remain at the tens-of-logical-qubits scale.'))}</p>`;
}

const figures = {
  'factorization-experiment-map': () => `<a class="experiment-map-link" href="assets/factorization-experiment-map.svg" target="_blank" rel="noopener noreferrer">
    <img src="assets/factorization-experiment-map.svg" alt="${e(tr('六条整数分解实验方向，按研究对象、已有结果和待验证问题排列。下表逐项说明并链接到相关章节。', 'Six integer-factorization experimental directions organized by target, verified results, and open questions.'))}">
    <span>${e(tr('打开可缩放原图', 'Open zoomable SVG'))}</span>
  </a>`,
  'difficulty-curves': difficultyFigure,
  'case-2018-bits': bitsFigure,
  'case-2018-methods': methodsFigure,
  'rsa-records': recordsFigure,
  'crypto-map': cryptoMapFigure,
  'factoring-math-map': factoringMathMapFigure,
  'cogentic-constant-breakdown': cogenticBreakdownFigure,
  'coppersmith-sublattice-curve': coppersmithSublatticeFigure,
  'qft-interference-spectrum': qftSpectrumFigure,
  'quantum-factoring-tradeoffs': quantumTradeoffsFigure,
};
const figureBehaviour = {'crypto-map': bindCryptoMap, 'factoring-math-map': bindCryptoMap, 'qft-interference-spectrum': bindQftSpectrum};

/** Draw the figures a chapter refers to (```figure <id>``` in its Markdown). */
export function renderFigures(root, data) {
  for (const node of root.querySelectorAll('[data-figure]')) {
    node.innerHTML = figures[node.dataset.figure]?.(data) ?? '';
    figureBehaviour[node.dataset.figure]?.(node);
  }
}
