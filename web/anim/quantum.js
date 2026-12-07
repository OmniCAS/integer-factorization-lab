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

/* ---- Regev: a d-dimensional period, sampled near the dual lattice, recovered by LLL ---- */

/** A deterministic 31-bit linear congruential generator, so that every rendering draws the same samples. */
const lcg = seed => { let s = BigInt(seed); return () => { s = (s * 1103515245n + 12345n) % 2147483648n; return Number(s) / 2147483648; }; };
const vec = v => `(${v.map(tiny).join(', ')})`;

let regevCache = null;
function regevData() {
  if (regevCache) return regevCache;
  const N = 15n, b = [2n, 7n], a = b.map(x => (x * x) % N), D = 16, R = 5, seed = 7, runs = 4;
  const pw = (x, e) => (e >= 0 ? modpow(x, BigInt(e), N) : modpow(modinv(x, N), BigInt(-e), N));
  const f = z => (pw(a[0], z[0]) * pw(a[1], z[1])) % N, xOf = z => (pw(b[0], z[0]) * pw(b[1], z[1])) % N;
  const rho = z => Math.exp(-Math.PI * (z[0] ** 2 + z[1] ** 2) / R ** 2);
  const zs = [];
  for (let z1 = -D / 2; z1 < D / 2; z1++) for (let z2 = -D / 2; z2 < D / 2; z2++) zs.push([z1, z2]);
  const fz = zs.map(f), norm = zs.reduce((sum, z) => sum + rho(z) ** 2, 0), P = [];
  for (let y1 = 0; y1 < D; y1++) for (let y2 = 0; y2 < D; y2++) {           // P(y) = Σ_v |Σ_{f(z) = v} ρ(z) e^{2πi z·y/D}|² / (D² Σ ρ²)
    const acc = new Map();
    zs.forEach((z, i) => {
      const t = 2 * Math.PI * (z[0] * y1 + z[1] * y2) / D, w = rho(z), c = acc.get(fz[i]) || [0, 0];
      c[0] += w * Math.cos(t); c[1] += w * Math.sin(t); acc.set(fz[i], c);
    });
    P.push([...acc.values()].reduce((sum, c) => sum + c[0] ** 2 + c[1] ** 2, 0) / (D * D * norm));
  }
  if (Math.abs(P.reduce((s, p) => s + p, 0) - 1) > 1e-9) throw Error('regev: the distribution does not sum to 1');
  const inL = z => f(z) === 1n;
  const dual = [[0, 0], [D / 2, D / 2]];                                    // 16·L* mod 16 for L = {z₁ + z₂ even}
  if (zs.some(z => inL(z) !== ((z[0] + z[1]) % 2 === 0))) throw Error('regev: L is not the checkerboard');
  const dist = (y, u) => { const t = (((y - u) % D) + D) % D; return Math.min(t, D - t); };      // distance on ℤ/D
  const near = (y1, y2) => dual.some(([u, v]) => dist(y1, u) <= 1 && dist(y2, v) <= 1);
  let mass = 0;
  for (let y1 = 0; y1 < D; y1++) for (let y2 = 0; y2 < D; y2++) if (near(y1, y2)) mass += P[y1 * D + y2];
  const top = Math.max(...P);
  if (dual.some(([u, v]) => Math.abs(P[u * D + v] - top) > 1e-12)) throw Error('regev: the peaks are not at 16·L*');
  const rnd = lcg(seed), samples = [];
  for (let k = 0; k < runs; k++) { let u = rnd(), i = 0; while (i < P.length - 1 && u > P[i]) { u -= P[i]; i++; } samples.push([Math.floor(i / D), i % D]); }
  const rows = [[1n, 0n, ...samples.map(s => BigInt(s[0]))], [0n, 1n, ...samples.map(s => BigInt(s[1]))],
    ...samples.map((_, j) => samples.map((__, k) => (k === j ? BigInt(D) : 0n))).map(r => [0n, 0n, ...r])];
  const size = r => r.reduce((s, v) => s + v * v, 0n);
  const found = lll(rows).filter(r => r[0] || r[1]).sort((p, q) => (size(p) < size(q) ? -1 : size(p) > size(q) ? 1 : 0)).slice(0, 2)
    .map(r => (r[0] < 0n || (r[0] === 0n && r[1] < 0n) ? r.map(v => -v) : r))
    .map(r => { const z = r.slice(0, 2).map(Number), x = xOf(z); return {z, res: r.slice(2).map(Number), fz: f(z), x, split: x !== 1n && x !== N - 1n}; });
  const [u, v] = found.map(c => c.z);
  if (found.some(c => c.fz !== 1n || c.res.some(r => Math.abs(r) > 2)) || Math.abs(u[0] * v[1] - u[1] * v[0]) !== 2) throw Error('regev: LLL does not return a basis of L');
  const good = found.find(c => c.split);
  if (!good) throw Error('regev: no relation gives a nontrivial square root of 1');
  const g1 = gcd(good.x - 1n, N), g2 = gcd(good.x + 1n, N);
  if (g1 * g2 !== N || g1 === 1n || g2 === 1n) throw Error('regev: the square root does not split N');
  regevCache = {N, b, a, D, R, seed, zs, rho, inL, P, top, mass, samples, found, good, g1, g2};
  return regevCache;
}

/** "2·7⁻¹" for x = b₁^z₁·b₂^z₂. */
const powerText = (b, z) => b.map((x, i) => (z[i] === 0 ? '' : z[i] === 1 ? String(x) : `${x}${sup(z[i])}`)).filter(Boolean).join('·') || '1';

function regev() {
  const {N, b, a, D, R, seed, zs, rho, inL, P, top, mass, samples, found, good, g1, g2} = regevData();
  const c = 11, ZX = z1 => 30 + (z1 + D / 2) * c + c / 2, ZY = z2 => 62 + (D / 2 - 1 - z2) * c + c / 2;
  const shown = v => (v >= 12 ? v - D : v), HX = y1 => 250 + (shown(y1) + 4) * c, HY = y2 => 62 + (11 - shown(y2)) * c;
  const [lo, hi] = g1 < g2 ? [g1, g2] : [g2, g1], other = found.find(row => row !== good);
  const resText = row => row.res.map(tiny).join(', ');
  const xLine = row => `z = ${vec(row.z)}:  x = ${powerText(b, row.z)} ≡ ${row.x}${row.x === N - 1n ? ' ≡ −1' : ''}`;
  const S = new Scene(680, 344);
  S.frame(`N = ${N}，底 b = (${b.join(', ')})，a = (b₁², b₂²) mod ${N} = (${a.join(', ')})。“关系”是指数向量 z，使 a₁^z₁·a₂^z₂ ≡ 1 (mod N)；这时 x = b₁^z₁·b₂^z₂ 满足 x² ≡ 1。全部关系构成指数平面里的格 L，任务是在不知道 L 的情况下找到它的短向量。`,
    `N = ${N} with bases b = (${b.join(', ')}), so a = (b₁², b₂²) mod ${N} = (${a.join(', ')}). A relation is an exponent vector z with a₁^z₁·a₂^z₂ ≡ 1 (mod N); then x = b₁^z₁·b₂^z₂ satisfies x² ≡ 1. The relations form a lattice L in the plane of exponents, and the task is to find short vectors of L without knowing L.`);
  const f1 = S.frame(`量子寄存器同时保存 [−${D / 2}, ${D / 2})² 里的全部 ${zs.length} 个 z，振幅是高斯 ρ(z) = exp(−π‖z‖²/R²)，R = ${R}（点的大小）。用高斯而不用均匀方块，傅里叶变换后的峰才没有旁瓣。`,
    `The quantum register holds all ${zs.length} vectors z in [−${D / 2}, ${D / 2})² at once, with amplitudes given by a Gaussian ρ(z) = exp(−π‖z‖²/R²), R = ${R} (dot size). A Gaussian rather than a flat box keeps the Fourier peaks free of side lobes.`);
  const f2 = S.frame(`把 f(z) = a₁^z₁·a₂^z₂ mod N 算进第二个寄存器（负指数用 4⁻¹ ≡ 4）。f 只取 1 和 4：取 1 的恰好是 L = {z : z₁ + z₂ 为偶数}（绿色），其余是平移 (1, 0) + L。算法看不到这张图，它只决定相位。`,
    `Compute f(z) = a₁^z₁·a₂^z₂ mod N into a second register (negative exponents use 4⁻¹ ≡ 4). f takes only the values 1 and 4: it is 1 exactly on L = {z : z₁ + z₂ even} (green), and 4 on the shifted copy (1, 0) + L. The algorithm never sees this picture; it only sets the phases.`);
  const f3 = S.frame(`对 z 做 ${D} × ${D} 的二维傅里叶变换再测量，得到 y ∈ (ℤ/${D})²，概率 P(y) 如右图（y 画在 [−4, 12)² 里）。概率集中在 ${D}·L* 附近，L* = {w : 对所有 z ∈ L 有 w·z ∈ ℤ} = ℤ² ∪ (ℤ² + (½, ½)) 是对偶格：峰在 (0, 0) 和 (8, 8)，各 ${top.toFixed(3)}；两峰周围的 3 × 3 格合计 ${(mass * 100).toFixed(0)}%。`,
    `A ${D} × ${D} two-dimensional Fourier transform on z and a measurement give y ∈ (ℤ/${D})², with probability P(y) shown on the right (y drawn in [−4, 12)²). The mass sits near ${D}·L*, where L* = {w : w·z ∈ ℤ for all z ∈ L} = ℤ² ∪ (ℤ² + (½, ½)) is the dual lattice: peaks at (0, 0) and (8, 8), ${top.toFixed(3)} each, and the 3 × 3 blocks around them carry ${(mass * 100).toFixed(0)}% together.`);
  const f4 = S.frame(`运行 ${samples.length} 次（按 P(y) 以固定种子 ${seed} 抽样）：y = ${samples.map(vec).join('、')}。每个都是 ${D}·L* 附近带噪声的点，单独一个确定不了 L。`,
    `${samples.length} runs, drawn from P(y) with the fixed seed ${seed}: y = ${samples.map(vec).join(', ')}. Each is a noisy point near ${D}·L*; no single sample determines L.`);
  const f5 = S.frame(`经典后处理：若 z ∈ L，则每个 ⟨z, yʲ⟩ 都接近 ${D} 的倍数。对以 (e₁ | y₁¹…y₁⁴)、(e₂ | y₂¹…y₂⁴) 和 ${D}·eⱼ 为行的 6 维格做 LLL，最短的两行给出 z = ${found.map(row => vec(row.z)).join(' 与 ')}，余数分别为 ${found.map(resText).join(' 与 ')}；两者都满足 f(z) = 1，并且张成 L。`,
    `Classical post-processing: for z ∈ L every ⟨z, yʲ⟩ is close to a multiple of ${D}. LLL on the 6-dimensional lattice with rows (e₁ | y₁¹…y₁⁴), (e₂ | y₂¹…y₂⁴) and ${D}·eⱼ returns as its two shortest rows z = ${found.map(row => vec(row.z)).join(' and ')}, with residues ${found.map(resText).join(' and ')}; both satisfy f(z) = 1, and together they span L.`);
  const f6 = S.frame(`z = ${vec(good.z)}：x = ${powerText(b, good.z)} ≡ ${good.x} (mod ${N})，${good.x}² ≡ 1 且 ${good.x} ≢ ±1，所以 gcd(${good.x} − 1, ${N}) = ${g1}，gcd(${good.x} + 1, ${N}) = ${g2}。${other.split ? '' : `z = ${vec(other.z)} 给出 x ≡ ${other.x === 1n ? '1' : '−1'}，是平凡的平方根，分不开 N。`}`,
    `z = ${vec(good.z)}: x = ${powerText(b, good.z)} ≡ ${good.x} (mod ${N}), and ${good.x}² ≡ 1 with ${good.x} ≢ ±1, so gcd(${good.x} − 1, ${N}) = ${g1} and gcd(${good.x} + 1, ${N}) = ${g2}.${other.split ? '' : ` z = ${vec(other.z)} gives x ≡ ${other.x === 1n ? '1' : '−1'}, a trivial square root that does not split N.`}`);
  S.frame(`${N} = ${lo} × ${hi}。这里的分布是按公式在 ${D} × ${D} 的寄存器上算出的，${samples.length} 次运行是固定种子的抽样，没有运行量子线路。实际规模下用 d ≈ √n 个小素数底，每次运行 O(n^(3/2) log³ n) 个门，共需 O(√n) 次运行（Pilatte 对略加修改的版本给出了证明），这些都不含纠错开销。`,
    `${N} = ${lo} × ${hi}. The distribution here was evaluated from the formula on a ${D} × ${D} register and the ${samples.length} runs were drawn with a fixed seed; no quantum circuit was run. At scale the algorithm uses d ≈ √n small prime bases, each run costs O(n^(3/2) log³ n) gates and O(√n) runs are needed (Pilatte proved a slightly modified version correct); none of these counts includes error correction.`);
  const fEnd = S.k;
  S.add(text(20, 24, `N = ${N},  b = (${b.join(', ')})`, {cls: 'an-b', anchor: 'start'}), text(190, 24, `a = b² mod N = (${a.join(', ')})`, {cls: 'an-m', anchor: 'start'}),
    text(660, 24, T('按公式经典计算，仅作演示', 'evaluated classically, for illustration'), {cls: 'an-s', anchor: 'end', a: fEnd}),
    text(20, 50, T('指数平面 z = (z₁, z₂)', 'exponent plane z = (z₁, z₂)'), {cls: 'an-s', anchor: 'start'}),
    line(ZX(-D / 2) - c / 2, ZY(0), ZX(D / 2 - 1) + c / 2, ZY(0), {cls: 'an-rule'}), line(ZX(0), ZY(D / 2 - 1) - c / 2, ZX(0), ZY(-D / 2) + c / 2, {cls: 'an-rule'}),
    zs.map(z => `<circle cx="${ZX(z[0])}" cy="${ZY(z[1])}" r="1.6" class="an-bar"${timing({z: f1 - 1})}/>`),
    zs.map(z => `<circle cx="${ZX(z[0])}" cy="${ZY(z[1])}" r="${(0.7 + 4.3 * rho(z)).toFixed(2)}" class="an-bar"${timing({a: f1, s: {[f2]: inL(z) ? 'ok' : 'no'}})}/>`),
    text(20, 262, T('f(z) = 1：绿色', 'f(z) = 1: green'), {cls: 'an-s', anchor: 'start', a: f2, z: f4}),
    text(20, 262, T('圈出的是 LLL 找到的 z', 'circled: the z found by LLL'), {cls: 'an-s', anchor: 'start', a: f5}),
    found.map(row => `<circle cx="${ZX(row.z[0])}" cy="${ZY(row.z[1])}" r="6.5" class="an-line warn"${timing({a: f5})}/>`),
    text(250, 50, T(`P(y)，y ∈ [−4, 12)²`, `P(y), y ∈ [−4, 12)²`), {cls: 'an-s', anchor: 'start', a: f3}),
    rect(250, 62, D * c, D * c, {cls: 'ghost', rx: 2, a: f3}),
    P.map((p, i) => (p / top < 0.01 ? '' : `<rect x="${HX(Math.floor(i / D)) + 0.5}" y="${HY(i % D) + 0.5}" width="${c - 1}" height="${c - 1}" rx="1.5" class="an-heat" style="fill-opacity:${Math.sqrt(p / top).toFixed(2)}"${timing({a: f3})}/>`)),
    [[0, 0], [D / 2, D / 2]].map(([u, v]) => `<circle cx="${HX(u) + c / 2}" cy="${HY(v) + c / 2}" r="9" class="an-line accent"${timing({a: f3})}/>`),
    text(250, 262, T(`峰：${D}·L* = (0, 0)、(8, 8)`, `peaks: ${D}·L* = (0, 0), (8, 8)`), {cls: 'an-s', anchor: 'start', a: f3}),
    samples.map(([u, v]) => `<circle cx="${HX(u) + c / 2}" cy="${HY(v) + c / 2}" r="3.2" class="an-dot warn"${timing({a: f4})}/>`),
    text(446, 50, T(`${samples.length} 次运行（种子 ${seed}）`, `${samples.length} runs (seed ${seed})`), {cls: 'an-s', anchor: 'start', a: f4}),
    samples.map((s, j) => text(446, 72 + j * 18, `y${sup(j + 1)} = ${vec(s)}`, {cls: 'an-m', anchor: 'start', a: f4})),
    table(446, 146, [{w: 60, label: 'z'}, {w: 104, label: T('余数 ⟨z, yʲ⟩', 'residues ⟨z, yʲ⟩')}, {w: 30, label: 'f(z)'}, {w: 30, label: 'x'}],
      found.map(row => ({cells: [vec(row.z), resText(row), String(row.fz), String(row.x)], a: f5, s: row.split ? {[f6]: 'ok'} : null})), {a: f5}),
    text(20, 290, `${xLine(good)},  ${good.x}² ≡ 1 (mod ${N})`, {cls: 'an-m', anchor: 'start', a: f6}),
    text(20, 312, `gcd(${good.x} − 1, ${N}) = ${g1},  gcd(${good.x} + 1, ${N}) = ${g2}`, {cls: 'an-m', anchor: 'start', a: f6}),
    other.split ? '' : text(20, 334, `${xLine(other)}  ${T('（平凡）', '(trivial)')}`, {cls: 'an-m', anchor: 'start', a: f6}),
    text(660, 334, `${N} = ${lo} × ${hi}`, {cls: 'an-ok', anchor: 'end', a: f6}));
  return S.done({input: `N = ${N},  b = (${b.join(', ')}),  ${D} × ${D} register,  R = ${R}`});
}

export const quantum = {
  shor: () => [shorExact(), shorGeneral()],
  regev,
};
