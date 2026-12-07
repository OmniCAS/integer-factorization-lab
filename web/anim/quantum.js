// Animations for the quantum and learning-based pages: Shor (two scenes), Regev, the
// tensor-network Schnorr sieve and neural factor candidates.
// Nothing here runs a quantum circuit or a trained model. The spectra and distributions are the
// ideal ones, evaluated classically on registers small enough to list; the last frame of each
// scene says what is and is not shown.

import {Scene, T, text, rect, box, line, arrow, path, circle, node, table, timing} from './engine.js';
import {mod, gcd, modinv, modpow, order, lll, primesUpTo, factor, factorText, continuedFraction, sup} from './math.js';

const bar = (x, base, w, h, o = {}) =>
  `<rect x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${w}" height="${Math.max(h, 0.8).toFixed(1)}" rx="2" class="an-bar${o.cls ? ` ${o.cls}` : ''}"${timing(o)}/>`;
const tiny = n => String(n).replace('-', '−');

/* ---- Shor: the period of aˣ mod N read off a Fourier spectrum ---- */

/** P(k) after the Fourier transform over ℤ/Q of the uniform comb {x0, x0 + r, …} ⊂ [0, Q). */
function combSpectrum(Q, r, x0) {
  const xs = [];
  for (let x = x0; x < Q; x += r) xs.push(x);
  return Array.from({length: Q}, (_, k) => {
    let re = 0, im = 0;
    for (const x of xs) { const t = 2 * Math.PI * ((k * x) % Q) / Q; re += Math.cos(t); im += Math.sin(t); }
    return (re * re + im * im) / (Q * xs.length);
  });
}

/** Candidate order from a measured k: the denominator of the last convergent of k/Q below N. */
function orderCandidate(k, Q, N, a) {
  const list = continuedFraction(BigInt(k), BigInt(Q)).convergents.filter(([, d]) => d < N);
  const [h, d] = list.length ? list[list.length - 1] : [0n, 1n];
  return {h, d, ok: d > 1n && modpow(a, d, N) === 1n};
}

function shorExact() {
  const N = 15n, a = 2n, Q = 16, r = Number(order(a, N)), seen = 4n;
  const f = Array.from({length: Q}, (_, x) => modpow(a, BigInt(x), N));
  const comb = f.map((v, x) => (v === seen ? x : -1)).filter(x => x >= 0), P = combSpectrum(Q, r, comb[0]);
  for (const v of new Set(f)) {                                   // the offset of the comb changes phases only
    const other = combSpectrum(Q, r, f.indexOf(v));
    if (other.some((p, k) => Math.abs(p - P[k]) > 1e-9)) throw Error('shor: the spectrum depends on the offset');
  }
  const peaks = P.map((p, k) => (p > 1e-9 ? k : -1)).filter(k => k >= 0);
  if (Q % r || peaks.some((k, j) => k !== j * Q / r) || peaks.length !== r) throw Error('shor: peaks are not at the multiples of Q/r');
  const half = modpow(a, BigInt(r / 2), N), g1 = gcd(half - 1n, N), g2 = gcd(half + 1n, N), [lo, hi] = g1 < g2 ? [g1, g2] : [g2, g1];
  if (r % 2 || half === N - 1n || g1 * g2 !== N) throw Error('shor: this base does not split N');
  const S = new Scene(680, 330), X = i => 40 + i * 25, top = 130, bottom = 262;
  S.frame(`N = ${N}，a = ${a}。分解可以归结为求 a 的阶 r：最小的使 aʳ ≡ 1 (mod N) 的 r。图中是 x = 0…${Q - 1} 时 f(x) = ${a}ˣ mod ${N} 的值：它们周期性地重复，周期就是 r。`,
    `N = ${N}, a = ${a}. Factoring reduces to finding the order r of a: the least r with aʳ ≡ 1 (mod N). The bars are f(x) = ${a}ˣ mod ${N} for x = 0…${Q - 1}: the values repeat, and the period is r.`);
  const f1 = S.frame(`量子寄存器同时保存全部 ${Q} 个 x，每个 x 带着自己的 f(x)。但周期还读不出来：直接测量只会得到一个随机的 x。`,
    `A quantum register holds all ${Q} values of x at once, each together with its f(x). The period cannot be read off yet: measuring now would return one random x.`);
  const f2 = S.frame(`先测第二个寄存器。假设读到 f(x) = ${seen}：第一个寄存器里就只剩下给出 ${seen} 的那些 x，即 x = ${comb.join('、')}。这是一把间距为 r、起点未知的梳子。`,
    `Measure the second register first. Suppose it reads f(x) = ${seen}: the first register is left with exactly the x that give ${seen}, namely x = ${comb.join(', ')}. This is a comb with spacing r and an unknown offset.`);
  const f3 = S.frame(`量子傅里叶变换把间距为 r 的梳子变成位于 Q/r 的倍数处的峰。这里 Q = ${Q}：测得 k = ${peaks.join('、')} 的概率各为 ${P[peaks[1]].toFixed(2)}，其余为 0。梳子的起点只改变相位，不改变这些概率。`,
    `The quantum Fourier transform turns a comb of spacing r into peaks at the multiples of Q/r. Here Q = ${Q}: each of k = ${peaks.join(', ')} is measured with probability ${P[peaks[1]].toFixed(2)}, every other k with probability 0. The offset of the comb changes phases only, not these probabilities.`);
  const rows = peaks.map(k => {
    const c = orderCandidate(k, Q, N, a);
    return {k, c, cells: [String(k), k ? `${c.h}/${c.d}` : '0', k ? String(c.d) : '—', k ? `${a}${sup(c.d)} ≡ ${modpow(a, c.d, N)} ${c.ok ? '✓' : '✗'}` : '—']};
  });
  const good = rows.filter(row => row.c.ok), bad = rows.filter(row => row.k && !row.c.ok);
  if (!good.length || good.some(row => Number(row.c.d) !== r)) throw Error('shor: no outcome gives the order');
  const f4 = S.frame(`测得 k 后把 k/Q 约分，分母是 r 的因数。k = ${good.map(row => row.k).join('、')} 给出分母 ${r}，检验 ${a}${sup(r)} ≡ 1 通过。${bad.map(row => `k = ${row.k} 给出 ${row.c.d}，但 ${a}${sup(row.c.d)} ≡ ${modpow(a, row.c.d, N)}，不通过`).join('；')}；k = 0 不含信息。每个候选都要这样验算，不行就再测一次。`,
    `After measuring k, reduce k/Q: the denominator is a divisor of r. k = ${good.map(row => row.k).join(' and ')} give the denominator ${r}, and the check ${a}${sup(r)} ≡ 1 passes. ${bad.map(row => `k = ${row.k} gives ${row.c.d}, but ${a}${sup(row.c.d)} ≡ ${modpow(a, row.c.d, N)}: rejected`).join('; ')}; k = 0 carries no information. Every candidate is checked this way, and a failed run is repeated.`);
  const f5 = S.frame(`r = ${r} 是偶数，x = a^(r/2) = ${half} 满足 x² ≡ 1 (mod ${N}) 而 x ≢ ±1。于是 gcd(${half} − 1, ${N}) = ${g1}，gcd(${half} + 1, ${N}) = ${g2}。`,
    `r = ${r} is even, and x = a^(r/2) = ${half} satisfies x² ≡ 1 (mod ${N}) with x ≢ ±1. Hence gcd(${half} − 1, ${N}) = ${g1} and gcd(${half} + 1, ${N}) = ${g2}.`);
  S.add(text(20, 24, `N = ${N},  a = ${a}`, {cls: 'an-b', anchor: 'start'}), text(150, 24, `Q = ${Q}`, {cls: 'an-m', anchor: 'start'}),
    text(20, 46, `f(x) = ${a}ˣ mod ${N}`, {cls: 'an-s', anchor: 'start'}),
    rect(34, 56, 404, 92, {cls: 'band', a: f1, z: f1}),
    f.map((v, x) => [bar(X(x), top, 17, Number(v) * 8, {s: v === seen ? {[f2]: 'hit'} : {[f2]: 'no'}}),
      text(X(x) + 8.5, top - Number(v) * 8 - 4, String(v), {cls: 'an-xs', s: v === seen ? null : {[f2]: 'no'}}),
      text(X(x) + 8.5, top + 13, String(x), {cls: 'an-xs'})]),
    text(452, 84, T(`叠加：${Q} 个 x 同时在`, `superposition: all ${Q} x at once`), {cls: 'an-l', anchor: 'start', a: f1, z: f1}),
    text(452, 84, T(`第二寄存器读到 ${seen}`, `second register reads ${seen}`), {cls: 'an-l', anchor: 'start', a: f2}),
    text(452, 102, `x = ${comb.join(', ')}`, {cls: 'an-m', anchor: 'start', a: f2}),
    text(20, 176, T('测得 k 的概率 P(k)', 'probability P(k) of measuring k'), {cls: 'an-s', anchor: 'start', a: f3}),
    P.map((p, k) => [bar(X(k), bottom, 17, p * 240, {cls: 'accent', a: f3, s: good.some(row => row.k === k) ? {[f4]: 'hit'} : null}),
      text(X(k) + 8.5, bottom + 13, String(k), {cls: 'an-xs', a: f3}),
      p > 1e-9 ? text(X(k) + 8.5, bottom - p * 240 - 4, p.toFixed(2), {cls: 'an-xs', a: f3}) : '']),
    table(452, 122, [{w: 30, label: 'k'}, {w: 48, label: 'k/Q'}, {w: 40, label: 'r ?'}, {w: 96, label: T('验算', 'check')}],
      rows.map(row => ({cells: row.cells, a: f4, s: row.c.ok ? {[f4]: 'ok'} : null})), {a: f4}),
    text(559, 262, `gcd(${half} ∓ 1, ${N}) = ${g1}, ${g2}`, {cls: 'an-m', a: f5}),
    text(559, 290, `${N} = ${lo} × ${hi}`, {cls: 'an-ok', a: f5}));
  return S.done({input: `N = ${N},  a = ${a},  Q = ${Q}`, title: T('一、周期变成峰', '1. The period becomes peaks'),
    lead: T('量子部分只做一件事：求 f(x) = aˣ mod N 的周期。先看最简单的情形，周期整除寄存器大小 Q，峰恰好落在整数上。',
      'The quantum part does one thing: it finds the period of f(x) = aˣ mod N. Start with the simplest case, where the period divides the register size Q and the peaks fall exactly on integers.')});
}

function shorGeneral() {
  const N = 21n, a = 2n, Q = 512, r = Number(order(a, N)), x0 = 2, P = combSpectrum(Q, r, x0);
  if (BigInt(Q) < N * N || Q % r === 0) throw Error('shor: the second scene needs Q ≥ N² and r ∤ Q');
  const ideal = Array.from({length: r}, (_, j) => j * Q / r), near = ideal.map(v => Math.round(v));
  const mass = near.reduce((sum, k) => sum + P[k], 0), rows = near.map((k, j) => ({j, k, c: orderCandidate(k, Q, N, a)}));
  const good = rows.filter(row => row.c.ok && Number(row.c.d) === r), shown = rows[1];
  if (!good.includes(shown) || good.some(row => gcd(BigInt(row.j), BigInt(r)) !== 1n)) throw Error('shor: unexpected outcomes in the second scene');
  const conv = continuedFraction(BigInt(shown.k), BigInt(Q)).convergents;
  const half = modpow(a, BigInt(r / 2), N), g1 = gcd(half - 1n, N), g2 = gcd(half + 1n, N), [lo, hi] = g1 < g2 ? [g1, g2] : [g2, g1];
  if (r % 2 || half === N - 1n || g1 * g2 !== N) throw Error('shor: this base does not split N');
  const S = new Scene(680, 344), X = k => 40 + k * 600 / Q, base = 136, zoomFrom = shown.k - 5, zoom = Array.from({length: 12}, (_, i) => zoomFrom + i), ZX = k => 60 + (k - zoomFrom) * 26, zbase = 290;
  S.frame(`N = ${N}，a = ${a}：阶是 r = ${r}，它不整除 Q = ${Q}（取 Q ≥ N² = ${N * N}，下一步才没有歧义）。峰不再恰好落在整数上，而是挤在 Q/r = ${(Q / r).toFixed(2)} 的各个倍数附近。`,
    `N = ${N}, a = ${a}: the order is r = ${r}, which does not divide Q = ${Q} (Q is taken ≥ N² = ${N * N} so that the next step is unambiguous). The peaks no longer fall on integers; they crowd around the multiples of Q/r = ${(Q / r).toFixed(2)}.`);
  const f1 = S.frame(`放大第一个峰：P(${shown.k}) = ${P[shown.k].toFixed(3)}，P(${shown.k + 1}) = ${P[shown.k + 1].toFixed(3)}，再远就很小。离 ${r} 个理想位置最近的整数 k = ${near.join('、')} 合计占 ${(mass * 100).toFixed(0)}% 的概率。`,
    `Zoom on the first peak: P(${shown.k}) = ${P[shown.k].toFixed(3)}, P(${shown.k + 1}) = ${P[shown.k + 1].toFixed(3)}, and little beyond. The integers nearest to the ${r} ideal positions, k = ${near.join(', ')}, carry ${(mass * 100).toFixed(0)}% of the probability together.`);
  const f2 = S.frame(`假设测得 k = ${shown.k}。k/Q 与某个 j/r 相差不到 1/(2Q)，而分母小于 N 的分数里这样近的只有一个；它是 ${shown.k}/${Q} 的连分数渐近分数之一：${conv.map(([h, d]) => `${h}/${d}`).join('、')}。取分母小于 ${N} 的最后一个：${shown.c.h}/${shown.c.d}。`,
    `Suppose the measurement gives k = ${shown.k}. Then k/Q is within 1/(2Q) of some j/r, and only one fraction with denominator below N is that close; it is one of the continued-fraction convergents of ${shown.k}/${Q}: ${conv.map(([h, d]) => `${h}/${d}`).join(', ')}. Take the last one with denominator below ${N}: ${shown.c.h}/${shown.c.d}.`);
  const f3 = S.frame(`候选 r = ${shown.c.d}：${a}${sup(r)} mod ${N} = 1，通过。r 是偶数，x = ${a}${sup(r / 2)} = ${half}，gcd(${half} − 1, ${N}) = ${g1}，gcd(${half} + 1, ${N}) = ${g2}。`,
    `Candidate r = ${shown.c.d}: ${a}${sup(r)} mod ${N} = 1, so it passes. r is even, x = ${a}${sup(r / 2)} = ${half}, and gcd(${half} − 1, ${N}) = ${g1}, gcd(${half} + 1, ${N}) = ${g2}.`);
  const f4 = S.frame(`其他峰：只有 j 与 r 互素时（这里 j = ${good.map(row => row.j).join('、')}）才直接得到 r；其余给出 r 的真因数，验算不通过。多测几次，把得到的分母取最小公倍数即可。`,
    `The other peaks: only when j is coprime to r (here j = ${good.map(row => row.j).join(', ')}) does a run give r itself; the others give a proper divisor of r and fail the check. A few more runs, combined by the least common multiple of the denominators, settle it.`);
  const f5 = S.frame(`这两张谱是按公式在 ${16} 点和 ${Q} 点的寄存器上直接算出来的，没有运行量子线路。对 2048 位的 N，寄存器约有 2⁴⁰⁹⁶ 个 x，无法列出；量子线路用多项式个门完成模幂和傅里叶变换，这才是它的作用。所需的逻辑与物理量子比特数是另一回事，见正文。`,
    `Both spectra were evaluated from the formula on registers of ${16} and ${Q} points; no quantum circuit was run. For a 2048-bit N the register has about 2⁴⁰⁹⁶ values of x and cannot be listed; a quantum circuit performs the modular exponentiation and the Fourier transform with polynomially many gates, and that is its whole role. The logical and physical qubit counts are a separate matter, discussed in the text.`);
  S.add(text(20, 24, `N = ${N},  a = ${a}`, {cls: 'an-b', anchor: 'start'}), text(150, 24, `r = ${r},  Q = ${Q}`, {cls: 'an-m', anchor: 'start'}),
    text(660, 24, T('按公式经典计算，仅作演示', 'evaluated classically, for illustration'), {cls: 'an-s', anchor: 'end', a: f5}),
    text(20, 46, 'P(k)', {cls: 'an-s', anchor: 'start'}),
    line(X(0), base, X(Q), base, {cls: 'an-rule'}),
    ideal.map((v, j) => [line(X(v), base + 4, X(v), base - 84, {cls: 'dash'}), text(X(v), base + 16, j ? `${j}·Q/r` : '0', {cls: 'an-xs'})]),
    `<path d="${P.map((p, k) => (p > 2e-4 ? `M${X(k).toFixed(1)} ${base}V${(base - p * 470).toFixed(1)}` : '')).join('')}" class="an-line accent"/>`,
    text(60, 184, T(`放大：k = ${zoom[0]}…${zoom[11]}`, `zoom: k = ${zoom[0]}…${zoom[11]}`), {cls: 'an-s', anchor: 'start', a: f1}),
    line(ZX(Q / r) + 9, zbase + 2, ZX(Q / r) + 9, zbase - 88, {cls: 'dash', a: f1}),
    text(ZX(Q / r) + 14, zbase - 78, `Q/r = ${(Q / r).toFixed(2)}`, {cls: 'an-xs', anchor: 'start', a: f1}),
    zoom.map(k => [bar(ZX(k), zbase, 18, P[k] * 500, {cls: 'accent', a: f1, s: k === shown.k ? {[f2]: 'hit'} : null}),
      text(ZX(k) + 9, zbase + 13, String(k), {cls: 'an-xs', a: f1}),
      P[k] > 0.02 ? text(ZX(k) + 9, zbase - P[k] * 500 - 4, P[k].toFixed(3), {cls: 'an-xs', a: f1}) : '']),
    table(400, 170, [{w: 110, label: T('渐近分数', 'convergent')}, {w: 70, label: T('分母', 'denominator')}, {w: 90, label: ''}],
      conv.map(([h, d]) => ({cells: [`${h}/${d}`, String(d), d === shown.c.d ? T(`< ${N}，取它`, `< ${N}: take it`) : d < N ? '' : `≥ ${N}`], a: f2, z: f3, s: d === shown.c.d ? {[f2]: 'ok'} : null})),
      {a: f2, z: f3, rowH: 20}),
    table(400, 170, [{w: 26, label: 'j'}, {w: 44, label: 'k'}, {w: 64, label: T('分数', 'fraction')}, {w: 40, label: 'r ?'}, {w: 96, label: T('验算', 'check')}],
      rows.map(row => ({cells: [String(row.j), String(row.k), row.k ? `${row.c.h}/${row.c.d}` : '0', row.k ? String(row.c.d) : '—',
        row.k ? `${a}${sup(row.c.d)} ≡ ${modpow(a, row.c.d, N)} ${row.c.ok ? '✓' : '✗'}` : '—'], a: f4, s: row.c.ok ? {[f4]: 'ok'} : null})), {a: f4, rowH: 20}),
    text(60, 332, `${N} = ${lo} × ${hi}`, {cls: 'an-ok', anchor: 'start', a: f3}),
    text(170, 332, `x = ${a}${sup(r / 2)} = ${half}:  gcd(${half} ∓ 1, ${N}) = ${g1}, ${g2}`, {cls: 'an-m', anchor: 'start', a: f3}));
  return S.done({input: `N = ${N},  a = ${a},  Q = ${Q}`, title: T('二、周期不整除 Q：连分数', '2. When the period does not divide Q: continued fractions'),
    lead: T('一般情形下峰是有宽度的，测到的 k 只是 j·Q/r 附近的整数。从这个近似值恢复 r，靠的是连分数。',
      'In general the peaks have width, and the measured k is only an integer near j·Q/r. Recovering r from this approximation is the job of continued fractions.')});
}

export const quantum = {
  shor: () => [shorExact(), shorGeneral()],
};
