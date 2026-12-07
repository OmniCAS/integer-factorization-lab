// Animations for the classical factoring pages: trial division, Pollard ρ, p − 1, p + 1, Fermat,
// batch GCD. Every number is computed here.

import {Scene, T, text, rect, box, cell, line, arrow, circle, node, mover, hand, table, seq, timing} from './engine.js';
import {mod, gcd, modpow, isqrt, isSquare, order, factor, factorText, primesUpTo, sup} from './math.js';

const TIP = '<path d="M0 0 L-6 -10 L6 -10 z" class="an-tip"/>';
const ring = r => `<circle r="${r}" class="an-ring"/>`;
const fact = n => { const list = factor(n); return list.length === 1 && list[0][1] === 1 ? `${n}` : `${n} = ${factorText(list)}`; };

/* ---- trial division: 8051 ---- */

function trialDivision() {
  const N = 8051, root = Number(isqrt(BigInt(N))), primes = primesUpTo(root);
  const hitAt = primes.findIndex(p => N % p === 0), hit = primes[hitAt], rest = N / hit;
  const perRow = 12, step = 53, w = 46, pos = i => [28 + (i % perRow) * step, 58 + Math.floor(i / perRow) * 66];
  const S = new Scene(680, 300);
  S.frame(`N = ${N}，⌊√N⌋ = ${root}。合数必有不超过 √N 的素因子，所以只需按从小到大的顺序试 ${primes.length} 个素数。`,
    `N = ${N} and ⌊√N⌋ = ${root}. A composite number has a prime factor at most √N, so it is enough to try the ${primes.length} primes up to ${root} in increasing order.`);
  S.add(text(28, 30, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(140, 30, `⌊√N⌋ = ${root}`, {cls: 'an-m', anchor: 'start'}),
    text(660, 30, T('格子：素数 p；下方：N mod p', 'cell: prime p; below: N mod p'), {cls: 'an-s', anchor: 'end'}));
  const single = 4, frames = [];
  primes.slice(0, single).forEach(p => frames.push(S.frame(`${N} mod ${p} = ${N % p}，不整除。`, `${N} mod ${p} = ${N % p}: not a divisor.`)));
  const mid = primes.slice(single, hitAt);
  const fMid = S.frame(`${mid[0]} 到 ${mid.at(-1)} 的 ${mid.length} 个素数同样都不整除，余数见图。`, `The ${mid.length} primes from ${mid[0]} to ${mid.at(-1)} do not divide either; the remainders are shown.`);
  const fHit = S.frame(`${N} mod ${hit} = 0：${hit} 是因子，商为 ${rest}。`, `${N} mod ${hit} = 0: ${hit} is a factor, with quotient ${rest}.`);
  const fCo = S.frame(`余因子 ${rest} 不必再从 2 试起：小于 ${hit} 的素数都已排除，所以 ${rest} 的素因子至少是 ${hit}，而 ${hit}² = ${hit * hit} > ${rest}。因此 ${rest} 是素数。`,
    `The cofactor ${rest} needs no new scan: every prime below ${hit} is already excluded, so a prime factor of ${rest} is at least ${hit}, and ${hit}² = ${hit * hit} > ${rest}. Hence ${rest} is prime.`);
  const fEnd = S.frame(`${N} = ${hit} × ${rest}。实际预处理只试到一个固定的界（例如 10⁶），没分完的余因子交给后面的方法，并如实标为“未分解”。`,
    `${N} = ${hit} × ${rest}. A real pre-processing pass stops at a fixed bound (10⁶, say) and hands any unfinished cofactor to the later methods, labelled as not yet factored.`);
  primes.forEach((p, i) => {
    const [x, y] = pos(i), at = i < single ? frames[i] : i < hitAt ? fMid : i === hitAt ? fHit : null;
    S.add(cell(x, y, w, 26, String(p), {h: i < single || i === hitAt ? at : null, s: at == null ? {[fHit]: 'no'} : i === hitAt ? {[at]: 'hit'} : {[at + (i < single ? 1 : 0)]: 'no'}}));
    if (at != null) S.add(text(x + w / 2, y + 42, String(N % p), {cls: 'an-m', a: at, h: i === hitAt ? [[fHit, fEnd]] : null}));
  });
  const stops = [[0, [pos(0)[0] + w / 2, pos(0)[1] - 4]], ...frames.map((at, i) => [at, [pos(i)[0] + w / 2, pos(i)[1] - 4]]), [fMid, [pos(hitAt - 1)[0] + w / 2, pos(hitAt - 1)[1] - 4]], [fHit, [pos(hitAt)[0] + w / 2, pos(hitAt)[1] - 4]]];
  S.add(mover(TIP, stops),
    box(200, 196, 110, 40, String(N), '', {a: fHit}),
    arrow(310, 208, 372, 196, {a: fHit}), arrow(310, 224, 372, 250, {a: fHit}),
    box(372, 178, 110, 40, String(hit), T('试除命中', 'found by trial division'), {cls: 'warn', a: fHit}),
    box(372, 234, 110, 40, String(rest), T('余因子', 'cofactor'), {a: fHit, s: {[fCo]: 'ok'}}),
    text(496, 260, `${hit}² = ${hit * hit} > ${rest}`, {cls: 'an-m', anchor: 'start', a: fCo}),
    text(340, 292, `${N} = ${hit} × ${rest}`, {cls: 'an-ok', a: fEnd}),
  );
  return S.done({input: `N = ${N}`});
}

/* ---- Pollard ρ ---- */

function rhoWalk() {
  const N = 7387n, c = 1n, x0 = 2n, f = x => (x * x + c) % N;
  const rows = [];
  let slow = x0, fast = x0, g = 1n;
  while (g === 1n && rows.length < 12) { slow = f(slow); fast = f(f(fast)); g = gcd(slow - fast, N); rows.push({slow, fast, g}); }
  if (g === 1n || g === N) throw Error('rho: the demo does not split N');
  const p = g, q = N / g;
  // The orbit modulo p: tail of length mu, then a cycle of length lam.
  const seen = new Map(), orbit = [];
  for (let x = x0 % p; !seen.has(x); x = (x * x + c) % p) { seen.set(x, orbit.length); orbit.push(x); }
  const last = orbit.at(-1), mu = seen.get((last * last + c) % p), lam = orbit.length - mu;
  const centre = [212, 112], R = 62, entry = [centre[0] - R * Math.SQRT1_2, centre[1] + R * Math.SQRT1_2];
  const place = j => {
    if (j < mu) return [entry[0] - (mu - j) * 32, entry[1] + (mu - j) * 28];
    const angle = (135 + (j - mu) * 360 / lam) * Math.PI / 180;
    return [centre[0] + R * Math.cos(angle), centre[1] + R * Math.sin(angle)];
  };
  const nodeOf = i => (i < mu ? i : mu + (i - mu) % lam);
  const S = new Scene(680, 300);
  S.frame(`迭代 x ← x² + ${c} mod N，从 x₀ = ${x0} 出发。算法只看得到右表里模 N 的数；左图是同一个序列模未知素因子 p = ${p} 的样子：只有 ${p} 个可能的值，所以序列必然走进一个环，形如希腊字母 ρ（尾长 ${mu}，环长 ${lam}）。`,
    `Iterate x ← x² + ${c} mod N from x₀ = ${x0}. The algorithm sees only the numbers modulo N in the table. The picture shows the same sequence modulo the unknown prime p = ${p}: with only ${p} possible values it must run into a cycle, giving the shape of the letter ρ (tail ${mu}, cycle ${lam}).`);
  S.add(text(20, 24, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(120, 24, `x ← x² + ${c} mod N,  x₀ = ${x0}`, {cls: 'an-m', anchor: 'start'}),
    text(20, 46, T(`隐藏的视角：xᵢ mod ${p}`, `hidden view: xᵢ mod ${p}`), {cls: 'an-l', anchor: 'start'}));
  orbit.forEach((x, j) => {
    const [ax, ay] = place(j), [bx, by] = place(j + 1 < orbit.length ? j + 1 : mu), d = Math.hypot(bx - ax, by - ay);
    S.add(arrow(ax + (bx - ax) * 16 / d, ay + (by - ay) * 16 / d, bx - (bx - ax) * 17 / d, by - (by - ay) * 17 / d), node(ax, ay, 14, String(x)));
  });
  S.add(text(place(0)[0] + 20, place(0)[1] + 16, 'x₀', {cls: 'an-xs', anchor: 'start'}),
    circle(330, 252, 6, {}), text(342, 256, T('龟 xᵢ：每次走一步', 'tortoise xᵢ: one step at a time'), {cls: 'an-s', anchor: 'start'}),
    circle(330, 274, 6, {cls: 'warn'}), text(342, 278, T('兔 x₂ᵢ：每次走两步', 'hare x₂ᵢ: two steps at a time'), {cls: 'an-s', anchor: 'start'}));
  const frames = rows.map((row, k) => {
    const i = k + 1, diff = row.slow > row.fast ? row.slow - row.fast : row.fast - row.slow;
    return row.g === 1n
      ? S.frame(`i = ${i}：龟在 x${i} = ${row.slow}，兔在 x${2 * i} = ${row.fast}，差 ${diff}，gcd(${diff}, N) = 1。模 ${p} 看，两者还不在同一点。`,
        `i = ${i}: tortoise at x${i} = ${row.slow}, hare at x${2 * i} = ${row.fast}; difference ${diff}, gcd(${diff}, N) = 1. Modulo ${p} they are not yet on the same node.`)
      : S.frame(`i = ${i}：模 ${p} 看，龟和兔落在同一个点上，即 x${i} ≡ x${2 * i} (mod ${p})。所以 ${p} 整除差 ${diff}，gcd(${diff}, N) = ${row.g}。`,
        `i = ${i}: modulo ${p} the tortoise and the hare land on the same node, that is x${i} ≡ x${2 * i} (mod ${p}). So ${p} divides the difference ${diff}, and gcd(${diff}, N) = ${row.g}.`);
  });
  const cols = [{w: 28, label: 'i'}, {w: 64, label: 'xᵢ'}, {w: 64, label: 'x₂ᵢ'}, {w: 76, label: '|xᵢ − x₂ᵢ|'}, {w: 70, label: 'gcd(·, N)'}];
  S.add(table(350, 52, cols, rows.map((row, k) => ({
    cells: [String(k + 1), String(row.slow), String(row.fast), String(row.slow > row.fast ? row.slow - row.fast : row.fast - row.slow), String(row.g)],
    a: frames[k], h: frames[k], s: row.g === 1n ? null : {[frames[k]]: 'ok'},
  }))));
  const fEnd = S.frame(`${N} = ${p} × ${q}。相遇只需要“环上两点重合”，用了 ${rows.length} 步；Floyd 判圈只保存两个数，不保存轨道。对随机映射，尾长加环长的期望约为 √(πp/2)，所以步数约为 √p。`,
    `${N} = ${p} × ${q}. A meeting only needs two indices that agree on the cycle, and it took ${rows.length} steps; Floyd's cycle finding stores two numbers and no orbit. For a random map the expected tail plus cycle length is about √(πp/2), so the step count is about √p.`);
  S.add(
    mover(ring(18), [[0, place(0)], ...rows.map((row, k) => [frames[k], place(nodeOf(k + 1))])]),
    mover(ring(22), [[0, place(0)], ...rows.map((row, k) => [frames[k], place(nodeOf(2 * (k + 1)))])], {cls: 'warn'}),
    text(510, 230, `${N} = ${p} × ${q}`, {cls: 'an-ok', a: fEnd}),
  );
  return S.done({
    input: `N = ${N},  f(x) = x² + ${c},  x₀ = ${x0}`,
    title: T('一、模 N 迭代，模 p 相遇', '1. Iterate modulo N, meet modulo p'),
    lead: T('ρ 法不去猜因子，而是等一个巧合：序列里两项模 p 相等。这种巧合在模 N 的数上看不出来，但两项之差被 p 整除，取一次 gcd 就把 p 取出来了。',
      'The ρ method does not guess factors. It waits for a coincidence: two terms of a sequence that agree modulo p. The coincidence is invisible in the numbers modulo N, but the difference of the two terms is divisible by p, and one gcd extracts p.'),
  });
}

let rhoData = null;

/** Tail + cycle length of x ← x² + 1 mod p, averaged over all starting points. */
function rhoAverage(p) {
  const next = new Int32Array(p), state = new Int8Array(p), len = new Int32Array(p);
  for (let x = 0; x < p; x++) next[x] = (x * x + 1) % p;
  for (let s = 0; s < p; s++) {
    if (state[s]) continue;
    const trail = [];
    let x = s;
    while (!state[x]) { state[x] = 1; trail.push(x); x = next[x]; }
    if (state[x] === 1) {                         // closed a new cycle inside this trail
      const from = trail.indexOf(x), size = trail.length - from;
      for (let i = from; i < trail.length; i++) { len[trail[i]] = size; state[trail[i]] = 2; }
      trail.length = from;
    }
    for (let i = trail.length - 1; i >= 0; i--) { len[trail[i]] = len[next[trail[i]]] + 1; state[trail[i]] = 2; }
  }
  let sum = 0;
  for (let x = 0; x < p; x++) sum += len[x];
  return sum / p;
}

function rhoLength() {
  const PER = 20;
  rhoData ||= [100, 400, 1600, 6400, 25600].map(size => {
    const primes = [];
    for (let p = size + 1; primes.length < PER; p++) { let ok = true; for (let d = 2; d * d <= p; d++) if (p % d === 0) { ok = false; break; } if (ok) primes.push(p); }
    const avg = primes.reduce((sum, p) => sum + rhoAverage(p), 0) / PER, meanP = primes.reduce((sum, p) => sum + p, 0) / PER;
    return {size, from: primes[0], to: primes.at(-1), avg, model: Math.sqrt(Math.PI * meanP / 2)};
  });
  const data = rhoData, base = 252, unit = 34, floor = Math.log2(data[0].model) - 1.2, Y = v => base - (Math.log2(v) - floor) * unit, X = i => 120 + i * 112;
  const S = new Scene(680, 300);
  S.frame(`对每个素数 p，把 x ← x² + 1 mod p 的全部 p 个起点各走一遍，量出“尾长 + 环长”，再对 ${PER} 个相邻素数取平均。竖轴是对数刻度；横线是随机映射的理论值 √(πp/2)。p ≈ ${data[0].size} 时平均为 ${data[0].avg.toFixed(1)}。`,
    `For each prime p, run x ← x² + 1 mod p from all p starting points, measure tail length plus cycle length, and average over ${PER} neighbouring primes. The vertical axis is logarithmic; the horizontal marks are the value √(πp/2) for a random map. For p ≈ ${data[0].size} the average is ${data[0].avg.toFixed(1)}.`);
  S.add(line(60, base, 660, base), text(20, 24, T('平均的“尾长 + 环长”（对数刻度）', 'average tail + cycle length (log scale)'), {cls: 'an-s', anchor: 'start'}),
    line(566, 20, 596, 20, {cls: 'warn'}), text(602, 24, '√(πp/2)', {cls: 'an-xs', anchor: 'start'}));
  data.forEach((d, i) => {
    const at = i === 0 ? 0 : S.frame(`p ≈ ${d.size}（上一组的 4 倍）：平均 ${d.avg.toFixed(1)}，是上一组的 ${(d.avg / data[i - 1].avg).toFixed(2)} 倍；√(πp/2) ≈ ${d.model.toFixed(1)}。`,
      `p ≈ ${d.size} (4 times the previous group): average ${d.avg.toFixed(1)}, which is ${(d.avg / data[i - 1].avg).toFixed(2)} times the previous one; √(πp/2) ≈ ${d.model.toFixed(1)}.`);
    const o = i === 0 ? {} : {a: at};
    S.add(`<rect x="${X(i) - 24}" y="${Y(d.avg).toFixed(1)}" width="48" height="${(base - Y(d.avg)).toFixed(1)}" class="an-bar accent"${timing(o)}/>`,
      line(X(i) - 34, Y(d.model), X(i) + 34, Y(d.model), {...o, cls: 'warn'}),
      text(X(i), Math.min(Y(d.avg), Y(d.model)) - 8, d.avg.toFixed(1), {...o, cls: 'an-m'}),
      text(X(i), base + 16, `p ≈ ${d.size}`, {...o, cls: 'an-xs'}),
      text(X(i), base + 30, `${d.from}…${d.to}`, {...o, cls: 'an-xs'}));
    if (i) S.add(text(X(i) - 56, (Y(d.avg) + Y(data[i - 1].avg)) / 2 - 16, `× ${(d.avg / data[i - 1].avg).toFixed(2)}`, {...o, cls: 'an-l'}));
  });
  const ratio = data.at(-1).avg / data[0].avg, growth = data.at(-1).size / data[0].size;
  const fin = S.frame(`p 增大到 ${growth} 倍，步数只增大到 ${ratio.toFixed(1)} 倍，约等于 √${growth} = ${Math.sqrt(growth).toFixed(0)}。这就是 ρ 法的代价 O(√p)：它取决于最小素因子 p，而不是 N 本身的大小。`,
    `p grew by a factor ${growth}, the step count only by ${ratio.toFixed(1)}, close to √${growth} = ${Math.sqrt(growth).toFixed(0)}. This is the O(√p) cost of the ρ method: it depends on the smallest prime factor p, not on the size of N.`);
  S.add(text(20, 46, T(`p × ${growth} ⇒ 步数 × ${ratio.toFixed(1)}`, `p × ${growth} ⇒ steps × ${ratio.toFixed(1)}`), {cls: 'an-ok', anchor: 'start', a: fin}));
  return S.done({
    input: T(`f(x) = x² + 1；p 取 ${data.map(d => d.size).join('、')} 之后的各 ${PER} 个素数；每个 p 取遍全部起点`, `f(x) = x² + 1; the ${PER} primes after each of ${data.map(d => d.size).join(', ')}; all starting points for each p`),
    title: T('二、为什么大约是 √p 步', '2. Why about √p steps'),
    lead: T('这是生日悖论：从 p 个值里随机取，取到约 √p 个时就很可能出现重复。x² + 1 不是随机映射，但轨道长度的统计与随机映射相近。下面的数字是实际算出来的：每个 p 的全部起点各走一遍。',
      'This is the birthday paradox: drawing at random from p values, a repeat becomes likely after about √p draws. The map x² + 1 is not random, but its orbit lengths behave statistically like those of a random map. The numbers below are measured: every starting point is run for each p.'),
  });
}

/* ---- p − 1 and p + 1: one exponent, two hidden groups ---- */

/** Lucas V_k(P) modulo n. */
export function lucasV(P, k, n) {
  let a = 2n, b = mod(P, n);
  for (const bit of BigInt(k).toString(2)) {
    if (bit === '1') { a = mod(a * b - P, n); b = mod(b * b - 2n, n); } else { b = mod(a * b - P, n); a = mod(a * a - 2n, n); }
  }
  return a;
}

function powerMethod(cfg) {
  const {N, start, B1, plus} = cfg, [[p], [q]] = factor(N);
  const powers = primesUpTo(B1).map(r => { let e = 1; while (r ** (e + 1) <= B1) e++; return {r, e, value: BigInt(r) ** BigInt(e)}; });
  const apply = (x, k, n) => (plus ? lucasV(x, k, n) : modpow(x, k, n));
  const unit = plus ? 2n : 1n;
  const ordIn = m => { if (!plus) return order(start, m); for (let k = 1n; ; k++) if (lucasV(start, k, m) === unit % m) return k; };
  // First hit: the prime whose group the exponent covers.
  let x = start, E = 1n;
  const trace = powers.map(pw => { x = apply(x, pw.value, N); E *= pw.value; return {...pw, x, E, g: gcd(x - unit, N)}; });
  const g = trace.at(-1).g;
  if (g === 1n || g === N) throw Error('power method: the demo does not split N');
  const hit = g, other = N / g, ordHit = ordIn(hit), ordOther = ordIn(other);
  const firstHit = trace.findIndex(row => row.g !== 1n);
  // Show the steps one by one up to the first hit, then the rest as one group.
  const shown = trace.slice(0, firstHit + 1), tail = trace.slice(firstHit + 1);
  const sym = plus ? 'V' : 'a', val = E1 => (plus ? `V${E1 === 'M' ? '_M' : ''}` : 'a'), M = trace.at(-1).E;
  const value = T('当前值', 'value'), groupName = m => (plus ? T(`α 模 ${m} 的阶`, `order of α mod ${m}`) : T(`${start} 模 ${m} 的阶`, `order of ${start} mod ${m}`));
  const S = new Scene(680, 310);
  S.frame(plus
    ? `输入 N = ${N}，取 P = ${start}，B₁ = ${B1}。指数 M 是不超过 B₁ 的素数幂之积：M = ${factorText(powers.map(pw => [BigInt(pw.r), pw.e]))} = ${M}。目标是 Lucas 序列的 V_M(P) mod N，逐个素数幂地把下标乘上去：V_{mn}(P) = V_m(V_n(P))。`
    : `输入 N = ${N}，取 a = ${start}，B₁ = ${B1}。指数 M 是不超过 B₁ 的素数幂之积：M = ${factorText(powers.map(pw => [BigInt(pw.r), pw.e]))}。目标是 a^M mod N，逐个素数幂地乘到指数上。`,
  plus
    ? `Input N = ${N}; take P = ${start} and B₁ = ${B1}. The exponent M is the product of the prime powers up to B₁: M = ${factorText(powers.map(pw => [BigInt(pw.r), pw.e]))} = ${M}. The goal is the Lucas value V_M(P) mod N, reached by multiplying the index by one prime power at a time: V_{mn}(P) = V_m(V_n(P)).`
    : `Input N = ${N}; take a = ${start} and B₁ = ${B1}. The exponent M is the product of the prime powers up to B₁: M = ${factorText(powers.map(pw => [BigInt(pw.r), pw.e]))}. The goal is a^M mod N, reached by raising to one prime power at a time.`);
  S.add(text(20, 26, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(130, 26, plus ? `P = ${start},  B₁ = ${B1},  M = ${M}` : `a = ${start},  B₁ = ${B1},  M = lcm(1…${B1})`, {cls: 'an-m', anchor: 'start'}));
  const dial = [{m: hit, ord: ordHit, cx: 440}, {m: other, ord: ordOther, cx: 592}];
  const f1 = S.frame(plus
    ? `算法看不到的事实：N = ${hit} × ${other}。模 ${hit} 时，D = P² − 4 = ${start * start - 4n} 是二次非剩余，α = (P + √D)/2 落在 𝔽ₚ² 的范数 1 子群里，它的阶 ${ordHit} 整除 p + 1 = ${hit + 1n}；V_k = αᵏ + α⁻ᵏ，所以 V_k ≡ 2 当且仅当 k 是阶的倍数。表盘上指针转一圈代表一个阶，指向正上方时值为 2。`
    : `算法看不到的事实：N = ${hit} × ${other}。${start} 模 ${hit} 的阶是 ${fact(ordHit)}，模 ${other} 的阶是 ${fact(ordOther)}。表盘上指针转一圈代表一个阶：指针指向正上方，当且仅当指数是阶的倍数，此时 a^E ≡ 1。`,
  plus
    ? `What the algorithm cannot see: N = ${hit} × ${other}. Modulo ${hit}, D = P² − 4 = ${start * start - 4n} is a non-residue, so α = (P + √D)/2 lies in the norm-1 subgroup of 𝔽ₚ², and its order ${ordHit} divides p + 1 = ${hit + 1n}. Since V_k = αᵏ + α⁻ᵏ, V_k ≡ 2 exactly when k is a multiple of that order. On each dial one turn is one order, and the hand points straight up when the value is 2.`
    : `What the algorithm cannot see: N = ${hit} × ${other}. The order of ${start} modulo ${hit} is ${fact(ordHit)}; modulo ${other} it is ${fact(ordOther)}. On each dial one turn is one order: the hand points straight up exactly when the exponent is a multiple of the order, and then a^E ≡ 1.`);
  const frames = shown.map((row, i) => {
    const up = row.E % ordHit === 0n;
    return S.frame(
      `乘上 ${row.r}${row.e > 1 ? sup(row.e) : ''} = ${row.value}：E = ${factorText(shown.slice(0, i + 1).map(s => [BigInt(s.r), s.e]))} = ${row.E}，模 N 的值为 ${row.x}。${up ? `E 已是 ${ordHit} 的倍数，模 ${hit} 的指针回到正上方；模 ${other} 的指针没有。` : `模 ${hit} 的指针转到 ${row.E % ordHit}/${ordHit} 圈处。`}`,
      `Multiply by ${row.r}${row.e > 1 ? sup(row.e) : ''} = ${row.value}: E = ${factorText(shown.slice(0, i + 1).map(s => [BigInt(s.r), s.e]))} = ${row.E}, and the value modulo N is ${row.x}. ${up ? `E is now a multiple of ${ordHit}, so the hand modulo ${hit} is back at the top; the hand modulo ${other} is not.` : `The hand modulo ${hit} stands at ${row.E % ordHit}/${ordHit} of a turn.`}`);
  });
  const fTail = tail.length ? S.frame(
    `余下的素数幂 ${tail.map(row => `${row.r}${row.e > 1 ? sup(row.e) : ''}`).join('、')} 继续乘上去：模 ${hit} 的指针保持在正上方，模 ${other} 的指针始终到不了，因为 ${ordOther} = ${factorText(factor(ordOther))} 含有超过 B₁ 的素因子。最后的值是 ${trace.at(-1).x}。`,
    `The remaining prime powers ${tail.map(row => `${row.r}${row.e > 1 ? sup(row.e) : ''}`).join(', ')} are multiplied in: the hand modulo ${hit} stays at the top, and the hand modulo ${other} never gets there, because ${ordOther} = ${factorText(factor(ordOther))} has a prime factor above B₁. The final value is ${trace.at(-1).x}.`) : null;
  const final = trace.at(-1), fG = S.frame(
    `模 ${hit} 时这个值是 ${unit}，模 ${other} 时不是。所以 gcd(${final.x} − ${unit}, N) = ${g}：恰好取出 ${hit}。`,
    `Modulo ${hit} this value is ${unit}; modulo ${other} it is not. Hence gcd(${final.x} − ${unit}, N) = ${g}: exactly the prime ${hit}.`);
  const fEnd = S.frame(
    `${N} = ${hit} × ${other}。成功的条件是 ${plus ? 'p + 1' : 'p − 1'}（准确地说是那个阶）只含不超过 B₁ 的素数幂。若两个素因子同时满足，gcd 会等于 N，需要减小 B₁ 或提早取 gcd；都不满足则 gcd = 1，这个方法对该 N 无效。`,
    `${N} = ${hit} × ${other}. The condition for success is that ${plus ? 'p + 1' : 'p − 1'} (more precisely, that order) is built from prime powers up to B₁. If both primes satisfy it the gcd is N, and B₁ must be lowered or the gcd taken earlier; if neither does, the gcd is 1 and the method fails on this N.`);
  const cols = [{w: 50, label: T('乘上', 'times')}, {w: 150, label: T('指数 E', 'exponent E')}, {w: 110, label: plus ? 'V_E(P) mod N' : 'a^E mod N'}];
  const rowsOut = shown.map((row, i) => ({cells: [`${row.r}${row.e > 1 ? sup(row.e) : ''}`, factorText(shown.slice(0, i + 1).map(s => [BigInt(s.r), s.e])), String(row.x)], a: frames[i], h: frames[i]}));
  if (tail.length) rowsOut.push({cells: ['…', `M = ${M}`.length > 20 ? 'M' : `M = ${M}`, String(final.x)], a: fTail, h: fTail});
  S.add(table(20, 48, cols, rowsOut, {rowH: 24}));
  const yBox = 48 + 22 + rowsOut.length * 24 + 16;
  S.add(box(20, yBox, 310, 44, `gcd(${final.x} − ${unit}, ${N}) = ${g}`, `${N} = ${hit} × ${other}`, {cls: 'accent', a: fG}));
  dial.forEach(({m, ord, cx}, k) => {
    const cy = 150, r = 54, steps = [[f1, 1n], ...shown.map((row, i) => [frames[i], row.E]), ...(tail.length ? [[fTail, final.E]] : [])];
    let angle = 0, prev = 0n;
    const rot = steps.map(([at, E1]) => { const turn = Number(E1 % ord) / Number(ord) * 360, from = Number(prev % ord) / Number(ord) * 360; angle += ((turn - from) % 360 + 360) % 360 || (E1 === prev ? 0 : 0); prev = E1; return [at, angle]; });
    const values = steps.map(([at, E1]) => [at, `${value}: ${apply(mod(start, m), E1, m)}`]);
    S.add(
      circle(cx, cy, r, {cls: 'ghost', a: f1}),
      line(cx, cy - r - 6, cx, cy - r + 6, {cls: k === 0 ? 'accent' : '', a: f1}),
      text(cx, cy - r - 12, plus ? '2' : '1', {cls: 'an-l', a: f1}),
      text(cx, 44, `mod ${m}`, {a: f1}),
      text(cx, cy + r + 22, `${groupName(m)}:`, {cls: 'an-s', a: f1}),
      text(cx, cy + r + 38, fact(ord), {cls: 'an-m', a: f1}),
      hand(cx, cy, r - 8, rot, {a: f1, cls: k === 0 ? '' : 'warn'}),
      seq(cx, cy + r + 60, values, {cls: 'an-m', h: k === 0 ? [[fG, fEnd]] : null}),
    );
  });
  S.add(text(516, 296, T(`只有模 ${hit} 的那一侧到达单位元`, `only the side modulo ${hit} reaches the identity`), {cls: 'an-s', a: fEnd}));
  return S.done({input: plus ? `N = ${N},  P = ${start},  B₁ = ${B1}` : `N = ${N},  a = ${start},  B₁ = ${B1}`});
}

/* ---- Fermat: N = a² − b² ---- */

function fermat() {
  const N = 5959n, a0 = isqrt(N) + (isSquare(N) ? 0n : 1n), tries = [];
  for (let a = a0; ; a++) { const r = a * a - N, ok = isSquare(r); tries.push({a, r, ok}); if (ok) break; }
  const a = tries.at(-1).a, b = isqrt(tries.at(-1).r), u = a - b, v = a + b;
  const S = new Scene(680, 300);
  const f0 = S.frame(`找 a、b 使 N = a² − b² = (a − b)(a + b)。a 至少是 ⌈√N⌉ = ${a0}，从这里往上试，看 a² − N 是不是完全平方。`,
    `Look for a and b with N = a² − b² = (a − b)(a + b). a is at least ⌈√N⌉ = ${a0}; start there and test whether a² − N is a perfect square.`);
  S.add(text(20, 26, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(120, 26, `⌈√N⌉ = ${a0}`, {cls: 'an-m', anchor: 'start'}));
  const frames = tries.map(t => (t.ok
    ? S.frame(`a = ${t.a}：${t.a}² − ${N} = ${t.r} = ${isqrt(t.r)}²，是完全平方，b = ${isqrt(t.r)}。`, `a = ${t.a}: ${t.a}² − ${N} = ${t.r} = ${isqrt(t.r)}², a perfect square, so b = ${isqrt(t.r)}.`)
    : S.frame(`a = ${t.a}：${t.a}² − ${N} = ${t.r}，介于 ${isqrt(t.r)}² 与 ${isqrt(t.r) + 1n}² 之间，不是平方。`, `a = ${t.a}: ${t.a}² − ${N} = ${t.r} lies between ${isqrt(t.r)}² and ${isqrt(t.r) + 1n}², so it is not a square.`)));
  S.add(table(20, 46, [{w: 50, label: 'a'}, {w: 90, label: 'a² − N'}, {w: 110, label: T('是平方吗', 'a square?')}], tries.map((t, i) => ({
    cells: [String(t.a), String(t.r), t.ok ? `= ${isqrt(t.r)}²  ✓` : '✗'], a: frames[i], h: frames[i], s: t.ok ? {[frames[i]]: 'ok'} : null,
  })), {rowH: 24}));
  const s = 1.7, A = Number(a) * s, Bq = Number(b) * s, x0 = 410, y0 = 62;
  const f4 = S.frame(`几何上：边长 a = ${a} 的正方形去掉一角边长 b = ${b} 的小正方形，剩下的 L 形面积正好是 a² − b² = N。`,
    `Geometrically: a square of side a = ${a} with a corner square of side b = ${b} removed leaves an L-shape of area a² − b² = N.`);
  const f5 = S.frame(`把 L 形上面那一条剪下来，转 90° 接到右边，拼成一个 (a − b) × (a + b) = ${u} × ${v} 的长方形，面积不变。`,
    `Cut off the top strip of the L, turn it by 90° and attach it on the right: the result is a rectangle of sides (a − b) × (a + b) = ${u} × ${v} with the same area.`);
  const f6 = S.frame(`所以 ${N} = ${u} × ${v}。试的次数是 (p + q)/2 − ⌈√N⌉ + 1 = ${tries.length}；两个因子接近 √N 时很快，相差悬殊时要试到约 (p + q)/2，比试除还慢。`,
    `Hence ${N} = ${u} × ${v}. The number of trials is (p + q)/2 − ⌈√N⌉ + 1 = ${tries.length}: fast when the two factors are close to √N, but about (p + q)/2 trials when they are far apart, slower than trial division.`);
  const stripFrom = [x0 + (A - Bq) / 2, y0 + Bq / 2], stripTo = [x0 + A + Bq / 2, y0 + Bq + (A - Bq) / 2];
  S.add(
    rect(x0, y0 + Bq, A, A - Bq, {cls: 'accent', rx: 0, a: f4}),
    rect(x0 + A - Bq, y0, Bq, Bq, {cls: 'ghost', rx: 0, a: f4, z: f4}),
    text(x0 + A - Bq / 2, y0 + Bq / 2 + 4, 'b²', {cls: 'an-s', a: f4, z: f4}),
    `<g class="an-mover"${timing({a: f4, m: [[f4, stripFrom], [f5, stripTo]]})}><g${timing({rot: [[f4, 0], [f5, 90]], origin: [0, 0]})}><rect x="${(-(A - Bq) / 2).toFixed(2)}" y="${(-Bq / 2).toFixed(2)}" width="${(A - Bq).toFixed(2)}" height="${Bq.toFixed(2)}" class="an-box warn" rx="0"/></g></g>`,
    text(x0 + A / 2, y0 + A + 16, `a = ${a}`, {cls: 'an-m', a: f4, z: f4}),
    text(x0 - 8, y0 + Bq + (A - Bq) / 2 + 4, `a − b = ${u}`, {cls: 'an-m', anchor: 'end', a: f4}),
    text(x0 + (A - Bq) / 2, y0 - 8, `a − b`, {cls: 'an-s', a: f4, z: f4}),
    text(x0 + A - Bq / 2, y0 - 8, `b = ${b}`, {cls: 'an-s', a: f4, z: f4}),
    text(x0 + (A + Bq) / 2, y0 + A + 16, `a + b = ${v}`, {cls: 'an-m', a: f5}),
    text(x0 + A / 2, y0 + Bq + (A - Bq) / 2 + 4, T(`面积 N = ${N}`, `area N = ${N}`), {a: f4}),
    text(x0 + (A + Bq) / 2, y0 + A + 44, `${N} = ${u} × ${v}`, {cls: 'an-ok', a: f6}),
  );
  void f0;
  return S.done({input: `N = ${N}`});
}

/* ---- batch GCD: product tree up, remainder tree down ---- */

function batchGcd() {
  const Ns = [221n, 899n, 323n, 1517n];
  const mid = [Ns[0] * Ns[1], Ns[2] * Ns[3]], P = mid[0] * mid[1];
  const rMid = mid.map(m => P % (m * m)), z = Ns.map((n, i) => rMid[i >> 1] % (n * n)), g = Ns.map((n, i) => gcd(n, z[i] / n));
  const S = new Scene(680, 320), leafX = i => 30 + i * 160, lw = 140;
  const midX = j => leafX(2 * j) + 80, yLeaf = 210, yMid = 118, yRoot = 30;
  S.frame(`输入 ${Ns.length} 个模数。目标：对每个 Nᵢ 求 gcd(Nᵢ, 其余模数之积)，但不做 ${Ns.length * (Ns.length - 1) / 2} 次两两 gcd。`,
    `Input: ${Ns.length} moduli. Goal: gcd(Nᵢ, product of all the others) for every Nᵢ, without the ${Ns.length * (Ns.length - 1) / 2} pairwise gcds.`);
  Ns.forEach((n, i) => S.add(box(leafX(i), yLeaf, lw, 34, `N${'₁₂₃₄'[i]} = ${n}`, '', {})));
  const f1 = S.frame(`乘积树，自底向上：相邻两个相乘，${Ns[0]} × ${Ns[1]} = ${mid[0]}，${Ns[2]} × ${Ns[3]} = ${mid[1]}。`,
    `Product tree, bottom-up: multiply neighbours, ${Ns[0]} × ${Ns[1]} = ${mid[0]} and ${Ns[2]} × ${Ns[3]} = ${mid[1]}.`);
  const f2 = S.frame(`再乘一层得到根：P = ${mid[0]} × ${mid[1]} = ${P}，它是全部模数的乘积。`,
    `One more level gives the root: P = ${mid[0]} × ${mid[1]} = ${P}, the product of all the moduli.`);
  const f3 = S.frame(`余数树，自顶向下：每个结点把父结点的值对“自己的平方”取余。P mod ${mid[0]}² = ${rMid[0]}，P mod ${mid[1]}² = ${rMid[1]}。`,
    `Remainder tree, top-down: every node reduces its parent's value modulo its own square. P mod ${mid[0]}² = ${rMid[0]} and P mod ${mid[1]}² = ${rMid[1]}.`);
  const f4 = S.frame(`到叶子：zᵢ = (父结点的余数) mod Nᵢ²，这就是 P mod Nᵢ²。例如 z₁ = ${rMid[0]} mod ${Ns[0]}² = ${z[0]}。`,
    `At the leaves: zᵢ = (parent's remainder) mod Nᵢ², which equals P mod Nᵢ². For instance z₁ = ${rMid[0]} mod ${Ns[0]}² = ${z[0]}.`);
  const f5 = S.frame(`zᵢ 一定被 Nᵢ 整除，且 zᵢ/Nᵢ ≡ P/Nᵢ (mod Nᵢ)，也就是“其余模数之积”模 Nᵢ。于是 gcd(Nᵢ, zᵢ/Nᵢ) 就是 Nᵢ 与其余模数的公因子：${g.join('、')}。`,
    `zᵢ is divisible by Nᵢ, and zᵢ/Nᵢ ≡ P/Nᵢ (mod Nᵢ): the product of the other moduli, reduced modulo Nᵢ. So gcd(Nᵢ, zᵢ/Nᵢ) is what Nᵢ shares with the rest: ${g.join(', ')}.`);
  const shared = Ns.map((n, i) => (g[i] !== 1n && g[i] !== n ? `${n} = ${g[i]} × ${n / g[i]}` : null)).filter(Boolean);
  const f6 = S.frame(`${shared.join('，')}；另外两个模数的 gcd 是 1，不受影响。两棵树的总代价对输入总长度几乎是线性的，所以能扫描上百万个公钥。若某个 gcd 等于 Nᵢ 本身（它的两个素因子都被别人共用），再对这几个做两两 gcd。`,
    `${shared.join(', ')}; the other two moduli have gcd 1 and are untouched. The two trees cost almost linear time in the total input length, which is why millions of public keys can be scanned. When a gcd equals Nᵢ itself (both of its primes are shared), fall back to pairwise gcds for those few.`);
  mid.forEach((m, j) => {
    S.add(box(midX(j) - 80, yMid, 160, 44, String(m), `${Ns[2 * j]} × ${Ns[2 * j + 1]}`, {a: f1, h: f1}),
      line(leafX(2 * j) + lw / 2, yLeaf, midX(j) - 30, yMid + 44, {a: f1}), line(leafX(2 * j + 1) + lw / 2, yLeaf, midX(j) + 30, yMid + 44, {a: f1}),
      line(midX(j), yMid, 340 + (j ? 40 : -40), yRoot + 44, {a: f2}),
      text(midX(j), yMid + 62, `P mod ${m}² = ${rMid[j]}`, {cls: 'an-m', a: f3, h: f3}));
  });
  S.add(box(240, yRoot, 200, 44, `P = ${P}`, T('全部模数之积', 'product of all moduli'), {cls: 'accent', a: f2, h: f2}));
  Ns.forEach((n, i) => {
    const cx = leafX(i) + lw / 2, split = g[i] !== 1n;
    S.add(text(cx, yLeaf + 52, `z${'₁₂₃₄'[i]} = ${z[i]}`, {cls: 'an-m', a: f4, h: f4}),
      text(cx, yLeaf + 72, `z${'₁₂₃₄'[i]}/N${'₁₂₃₄'[i]} = ${z[i] / n}`, {cls: 'an-m', a: f5}),
      text(cx, yLeaf + 94, `gcd = ${g[i]}`, {cls: split ? 'an-no' : 'an-t', a: f5}),
      `<rect x="${leafX(i)}" y="${yLeaf}" width="${lw}" height="34" rx="8" class="an-box ${split ? 'warn' : 'ghost'}"${timing({a: f6})} style="fill-opacity:0.35"/>`);
  });
  return S.done({input: `N = [${Ns.join(', ')}]`});
}

export const classical = {
  'trial-division': trialDivision,
  'pollard-rho': () => [rhoWalk(), rhoLength()],
  'pollard-p-minus-1': () => powerMethod({N: 98843n, start: 2n, B1: 32, plus: false}),
  'williams-p-plus-1': () => powerMethod({N: 8051n, start: 3n, B1: 10, plus: true}),
  fermat,
  'batch-gcd': batchGcd,
};
