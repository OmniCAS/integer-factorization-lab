// Animations for the rigorous and asymptotic pages: Lenstra–Pomerance (class groups),
// Harvey–Hittmeir, the two Cogentic papers and Fan Factories. Cost curves are drawn from the
// leading terms only, and the captions say so; the claims of unreviewed papers stay claims.

import {Scene, T, text, rect, box, cell, line, arrow, path, circle, node, mover, table, timing} from './engine.js';
import {mod, gcd, egcd, modinv, modpow, isqrt, factor, factorText, sup} from './math.js';

const ring = r => `<circle r="${r}" class="an-ring"/>`;
const floorDiv = (a, b) => { const q = a / b; return (a % b !== 0n && (a < 0n) !== (b < 0n)) ? q - 1n : q; };
const curve = (fn, x0, x1, X, Y, n = 80) => `M${Array.from({length: n + 1}, (_, i) => { const x = x0 + (x1 - x0) * i / n; return `${X(x).toFixed(1)} ${Y(fn(x)).toFixed(1)}`; }).join(' L')}`;
const pow10 = e => `10${sup(e)}`;

/* ---- binary quadratic forms of discriminant D < 0 ---- */

export function formReduce([a, b, c], D) {
  for (;;) {
    if (a > c || (a === c && b < 0n)) { [a, c] = [c, a]; b = -b; }
    if (b > a || b <= -a) { b = mod(b + a - 1n, 2n * a) - a + 1n; c = (b * b - D) / (4n * a); continue; }
    return [a, b, c];
  }
}

/** Gauss composition of two forms of discriminant D, reduced. */
export function formCompose(f, g, D) {
  const [a1, b1] = f, [a2, b2] = g, s = (b1 + b2) / 2n;
  const [d, u, v] = egcd(a1, a2), [e, w, z] = egcd(d, s);
  const a3 = a1 * a2 / (e * e), B = mod((u * w * a1 * b2 + v * w * a2 * b1 + z * (b1 * b2 + D) / 2n) / e, 2n * a3);
  return formReduce([a3, B, (B * B - D) / (4n * a3)], D);
}

function lenstraPomerance() {
  const N = 1517n, D = -4n * N, one = formReduce([1n, 0n, N], D), f = formReduce([3n, 2n, (4n - D) / 12n], D);
  const same = (u, v) => u.every((x, i) => x === v[i]), show = u => `(${u.join(', ')})`;
  const powers = [one];
  for (let g = f; !same(g, one); g = formCompose(g, f, D)) powers.push(g);
  const ord = powers.length;
  let t = ord, s = 0;
  while (t % 2 === 0) { t /= 2; s++; }
  const chain = Array.from({length: s + 1}, (_, j) => t * 2 ** j), amb = powers[chain[s - 1]];
  const g1 = [gcd(amb[0], N), gcd(2n * amb[0] - amb[1], N), gcd(2n * amb[0] + amb[1], N)].find(x => x > 1n && x < N);
  if (!g1 || s < 2) throw Error('lenstra-pomerance: the demo form does not split N');
  const C = [150, 168], R = 108, at = k => { const ang = (k % ord) / ord * 2 * Math.PI; return [C[0] + R * Math.sin(ang), C[1] - R * Math.cos(ang)]; };
  const S = new Scene(680, 320);
  S.frame(`N = ${N}，判别式 Δ = −4N = ${D}。满足 b² − 4ac = Δ 的二次型 (a, b, c) 在等价意义下构成一个有限交换群（类群），乘法是 Gauss 合成，单位元是 ${show(one)}。取 f = ${show(f)}，它的 ${ord} 个幂排成一圈。`,
    `N = ${N}, with discriminant Δ = −4N = ${D}. The forms (a, b, c) with b² − 4ac = Δ, up to equivalence, make a finite commutative group (the class group); the product is Gauss composition and the identity is ${show(one)}. Take f = ${show(f)}: its ${ord} powers are arranged in a circle.`);
  S.add(text(20, 24, `N = ${N},  Δ = ${String(D).replace('-', '−')}`, {cls: 'an-b', anchor: 'start'}));
  powers.forEach((_, k) => { const [x, y] = at(k); S.add(circle(x, y, chain.includes(k) || k === 0 || k === 1 ? 4.5 : 2.8, {cls: k === 0 || chain.includes(k) ? '' : 'ghost'})); });
  const lab = (k, str, o = {}) => { const [x, y] = at(k), out = 1 + 20 / R; return text(C[0] + (x - C[0]) * out, C[1] + (y - C[1]) * out + 4, str, {cls: 'an-l', ...o}); };
  S.add(lab(0, '1'), lab(1, 'f'));
  const rx = 320, lineAt = i => 58 + i * 23;
  S.add(text(rx, lineAt(0), `f = ${show(f)}`, {cls: 'an-m', anchor: 'start'}), text(rx, lineAt(1), T(`f 的阶：${ord} = ${factorText(factor(ord))}`, `order of f: ${ord} = ${factorText(factor(ord))}`), {cls: 'an-m', anchor: 'start'}));
  const f1 = S.frame(`把阶写成 2${sup(s)}·${t}。先取奇数部分的幂：g = f${sup(t)} = ${show(powers[t])}，它的阶是 2 的幂（${2 ** s}）。`,
    `Write the order as 2${sup(s)}·${t}. First raise to the odd part: g = f${sup(t)} = ${show(powers[t])}, whose order is a power of two (${2 ** s}).`);
  const frames = [f1];
  for (let j = 1; j <= s; j++) {
    const k = chain[j], isOne = j === s;
    frames.push(isOne
      ? S.frame(`再平方：g${sup(2 ** j)} = ${show(one)}，回到单位元。所以上一步的 g${sup(2 ** (j - 1))} = ${show(amb)} 是一个 2 阶元。`,
        `Square again: g${sup(2 ** j)} = ${show(one)}, the identity. So the previous element g${sup(2 ** (j - 1))} = ${show(amb)} has order 2.`)
      : S.frame(`平方：g${sup(2 ** j)} = ${show(powers[k % ord])}，还不是单位元。`, `Square: g${sup(2 ** j)} = ${show(powers[k % ord])}, not yet the identity.`));
  }
  chain.forEach((k, j) => {
    const name = j === 0 ? `g = f${sup(t)}` : `g${sup(2 ** j)}`;
    if (j < s) S.add(lab(k, j === 0 ? 'g' : `g${sup(2 ** j)}`, {a: frames[j]}));
    S.add(text(rx, lineAt(2 + j), `${name} = ${show(powers[k % ord])}`, {cls: 'an-m', anchor: 'start', a: frames[j], h: frames[j]}));
  });
  const fAmb = S.frame(`2 阶元等于自己的逆，这样的型是“歧型”，约化后形如 (a, 0, c)。于是 Δ = −4ac，即 N = a·c：${N} = ${amb[0]} × ${amb[2]}。`,
    `An element of order 2 equals its own inverse; such a form is ambiguous, and reduced it looks like (a, 0, c). Then Δ = −4ac, that is N = a·c: ${N} = ${amb[0]} × ${amb[2]}.`);
  const fEnd = S.frame(`这里 f 的阶是把幂逐个算出来得到的，只为演示。真正的算法不知道类数，它像 p − 1 法那样用一个足够光滑的指数，或由型之间的关系求出阶的倍数；Lenstra 与 Pomerance 证明了这样做的期望时间是 L_N[1/2, 1]，不依赖任何未证明的假设。若得到的是平凡的歧型，就换一个 f 重来。`,
    `The order of f was found here by listing its powers, for the demo only. The real algorithm does not know the class number: like the p − 1 method it uses a sufficiently smooth exponent, or derives a multiple of the order from relations between forms. Lenstra and Pomerance proved an expected running time L_N[1/2, 1] for this, with no unproved hypothesis. If the ambiguous form found is a trivial one, start again with another f.`);
  S.add(
    mover(ring(9), [[f1, at(chain[0])], ...chain.slice(1).map((k, j) => [frames[j + 1], at(k)])], {a: f1, cls: 'warn'}),
    text(C[0], C[1] - 4, T('f 的幂', 'powers of f'), {cls: 'an-s'}), text(C[0], C[1] + 12, T(`共 ${ord} 个`, `${ord} in all`), {cls: 'an-s'}),
    box(rx, lineAt(2 + s) + 14, 340, 44, `${show(amb)}:  Δ = −4·${amb[0]}·${amb[2]}`, `${N} = ${amb[0]} × ${amb[2]}`, {cls: 'accent', a: fAmb}),
    text(rx, lineAt(2 + s) + 84, T('示例中的阶由穷举得到；算法本身不需要穷举', 'order found by enumeration here, for the demo only'), {cls: 'an-xs', anchor: 'start', a: fEnd}),
  );
  return S.done({input: `N = ${N},  Δ = −4N,  f = ${show(f)}`});
}

/* ---- Harvey–Hittmeir: the main search (Prop. 3.3 and Algorithms 4.3/4.1 of arXiv:2105.11105) ---- */

function gaussShort(first, second) {
  let u = [...first], v = [...second];
  const norm = w => w[0] * w[0] + w[1] * w[1];
  for (;;) {
    if (norm(v) < norm(u)) [u, v] = [v, u];
    const k = floorDiv(2n * (u[0] * v[0] + u[1] * v[1]) + norm(u), 2n * norm(u));
    if (k === 0n) return u;
    v = [v[0] - k * u[0], v[1] - k * u[1]];
  }
}

// Lemma 2.4: from aq + bp = total recover a factor, or null.
function hhRecover(N, a, b, total) {
  const disc = total * total - 4n * a * b * N;
  if (disc < 0n) return null;
  const r = isqrt(disc);
  if (r * r !== disc || (total + r) % 2n) return null;
  for (const value of [(total + r) / 2n, (total - r) / 2n]) for (const c of [a, b]) {
    if (c && value % c === 0n && value / c > 1n && value / c < N && N % (value / c) === 0n) return value / c;
  }
  return null;
}

function hhSearch(N, m, m0, beta) {
  const den = (m * m0) ** 3n;
  let lam = isqrt(16n * N / den);
  if (lam * lam * den < 16n * N) lam++;
  const count = Number(2n * lam + 1n), alpha = modpow(beta, m * m, N), babies = [];
  for (let i = 0, x = 1n; i < count; i++, x = x * alpha % N) babies.push(x);
  const starts = [];
  for (let s = 1n; s * s < N; s = ((m0 + 1n) * s + m0 - 1n) / m0) starts.push(s);
  const giants = [];
  for (let sigma = 1n; sigma <= m; sigma++) {
    if (gcd(sigma, m) !== 1n) continue;
    const gamma = N * modinv(sigma * sigma, m) % m;
    starts.forEach((s0, idx) => {
      const [c, d] = gaussShort([N, -N * m0 + m0 * s0 * s0 * gamma], [0n, m0 * s0 * s0 * m]);
      const a = c / N, b = (d + N * m0 * a) / (m0 * s0 * s0);
      const tau0 = floorDiv(a * N + b * s0 * s0, s0 * m * m), tau = mod(a * N * modinv(sigma, m * m) + b * sigma, m * m);
      const offset = m * m * (tau0 - lam) + tau, e = a * N + b - offset;
      giants.push({sigma, s0, idx, a, b, offset, value: e >= 0n ? modpow(beta, e, N) : modpow(modinv(beta, N), -e, N)});
    });
  }
  // Algorithm 4.3 first removes giant steps equal to a baby step modulo N itself and tests them with Lemma 2.4.
  const exact = [], rest = [];
  for (const h of giants) {
    const i = babies.indexOf(h.value);
    if (i < 0) rest.push(h); else exact.push({...h, i, factor: hhRecover(N, h.a, h.b, m * m * BigInt(i) + h.offset)});
  }
  const evals = babies.map(x => rest.reduce((prod, h) => prod * mod(x - h.value, N) % N, 1n));
  return {lam, count, alpha, babies, starts, giants, exact, rest, evals, gcds: evals.map(v => gcd(v, N))};
}

function harveyHittmeir() {
  const N = 42316993n, m = 30n, m0 = 20n, beta = 2n, run = hhSearch(N, m, m0, beta);
  const hits = run.gcds.map((g, i) => (g > 1n && g < N ? i : -1)).filter(i => i >= 0), hitAt = hits[0];
  if (hits.length !== 1 || run.gcds.some(g => g === N) || run.exact.some(h => h.factor || h.a !== 0n)) throw Error('harvey-hittmeir: the demo parameters no longer give one clean collision');
  const p = run.gcds[hitAt], q = N / p, upper = h => run.starts[h.idx + 1] ?? isqrt(N) + 1n;
  const hit = run.rest.find(h => h.sigma === mod(p, m) && h.s0 <= p && p < upper(h));               // the cell that contains p
  if (!hit || mod(run.babies[hitAt] - hit.value, p) !== 0n) throw Error('harvey-hittmeir: the cell of p does not give the collision');
  const classes = [...new Set(run.giants.map(h => h.sigma))], root = Math.sqrt(Number(N)), next = upper(hit);
  const X = v => 60 + 590 * Math.log(Number(v)) / Math.log(root), rowY = k => 132 + k * 14, cellX = i => 130 + i * 106;
  const S = new Scene(680, 366);
  S.frame(`N = ${N}，参数 m = ${m}、m₀ = ${m0}、β = ${beta}。这个算法不做任何随机选择。未知的素因子 p ≤ √N 由两条可以穷举的信息定位：它落在哪个小区间里，以及它模 m 的剩余类。`,
    `N = ${N}, with parameters m = ${m}, m₀ = ${m0} and β = ${beta}. The algorithm makes no random choice. The unknown prime p ≤ √N is pinned down by two pieces of information that can be enumerated: the short interval it lies in, and its residue class modulo m.`);
  S.add(text(20, 24, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(170, 24, `m = ${m},  m₀ = ${m0},  β = ${beta}`, {cls: 'an-m', anchor: 'start'}));
  const f1 = S.frame(`小步：α = β^(m²) mod N = ${run.alpha}，取它的前 ${run.count} 个幂 α⁰…α${sup(run.count - 1)}。`,
    `Baby steps: α = β^(m²) mod N = ${run.alpha}; take its first ${run.count} powers α⁰…α${sup(run.count - 1)}.`);
  S.add(text(20, 56, T('小步 αⁱ', 'baby steps αⁱ'), {cls: 'an-s', anchor: 'start', a: f1}),
    run.babies.map((x, i) => [cell(cellX(i), 40, 98, 26, String(x), {a: f1}), text(cellX(i) + 49, 80, `α${sup(i)}`, {cls: 'an-xs', a: f1})]));
  const f2 = S.frame(`大步：把 [1, √N) 切成 ${run.starts.length} 个区间 [σ₀, σ₀(1 + 1/m₀))，再乘上与 m 互素的 ${classes.length} 个剩余类 σ，共 ${run.giants.length} 个格子。每个格子用二维格的 Gauss 约化求出一对短的 (a, b)，并算出一个大步 v = β^(aN + b − offset) mod N。`,
    `Giant steps: cut [1, √N) into ${run.starts.length} intervals [σ₀, σ₀(1 + 1/m₀)) and combine them with the ${classes.length} residue classes σ coprime to m: ${run.giants.length} cells in all. For each cell, Gauss reduction of a 2-dimensional lattice gives a short pair (a, b), and one giant step v = β^(aN + b − offset) mod N is computed.`);
  const yAxis = rowY(classes.length) + 10;
  S.add(text(20, 112, T(`${run.starts.length} 个区间 × ${classes.length} 个剩余类 = ${run.giants.length} 个大步`, `${run.starts.length} intervals × ${classes.length} residue classes = ${run.giants.length} giant steps`), {cls: 'an-s', anchor: 'start', a: f2}),
    text(60, yAxis, '1', {cls: 'an-xs', a: f2}), text(650, yAxis, `√N ≈ ${root.toFixed(0)}`, {cls: 'an-xs', anchor: 'end', a: f2}),
    text(355, yAxis, T('σ₀（对数刻度）', 'σ₀ (log scale)'), {cls: 'an-xs', a: f2}));
  classes.forEach((sigma, k) => S.add(text(52, rowY(k) + 9, `σ=${sigma}`, {cls: 'an-xs', anchor: 'end', a: f2}),
    rect(60, rowY(k), 590, 10, {cls: 'ghost', rx: 2, a: f2}),
    `<path d="${run.starts.map(s0 => `M${X(s0).toFixed(1)} ${rowY(k)}v10`).join('')}" class="an-rule"${timing({a: f2})}/>`));
  const f3 = S.frame(`有 ${run.exact.length} 个大步与某个小步模 N 本身就相等：它们都来自 σ₀ 很小、a = 0 的退化格子，单独检验后不给出因子，先剔除。其余 ${run.rest.length} 个做成一个多项式 F(x) = ∏(x − v) mod N（用乘积树），再在 ${run.count} 个小步上同时求值（Bluestein 卷积）。`,
    `${run.exact.length} giant steps equal a baby step modulo N itself: they all come from degenerate cells with very small σ₀ and a = 0, are tested separately, give no factor, and are set aside. The remaining ${run.rest.length} are combined into one polynomial F(x) = ∏(x − v) mod N (by a product tree), which is evaluated at the ${run.count} baby steps at once (Bluestein convolution).`);
  const f4 = S.frame(`对每个值取 gcd(F(αⁱ), N)：${run.gcds.join('、')}。只有 i = ${hitAt} 处不是 1，得到 ${p}。`,
    `Take gcd(F(αⁱ), N) for each value: ${run.gcds.join(', ')}. Only at i = ${hitAt} is it not 1: there it is ${p}.`);
  const yF = yAxis + 18;
  S.add(text(20, yF + 16, 'F(αⁱ)', {cls: 'an-s', anchor: 'start', a: f3}), text(20, yF + 46, 'gcd(F(αⁱ), N)', {cls: 'an-s', anchor: 'start', a: f4}),
    run.evals.map((v, i) => [cell(cellX(i), yF, 98, 24, String(v), {a: f3, s: i === hitAt ? {[f4]: 'hit'} : null}),
      text(cellX(i) + 49, yF + 46, String(run.gcds[i]), {cls: i === hitAt ? 'an-no' : 'an-m', a: f4})]));
  const total = hit.a * q + hit.b * p, steps = (total - hit.offset) / (m * m);
  if (steps !== BigInt(hitAt) || (total - hit.offset) % (m * m) !== 0n) throw Error('harvey-hittmeir: exponent bookkeeping is off');
  const f5 = S.frame(`为什么：p = ${p} 落在 σ₀ = ${hit.s0}、σ = ${hit.sigma} 的格子里，那里 (a, b) = (${hit.a}, ${hit.b})。短向量保证 aq + bp 只在很小的范围里变动：aq + bp = ${total} = m²·${steps} + offset，offset = ${hit.offset}。由费马小定理 β^(aN + b) ≡ β^(aq + bp) (mod p)，所以这个大步 v ≡ α${sup(steps)} (mod p)，F(α${sup(steps)}) 的因子 (α${sup(steps)} − v) 被 p 整除。`,
    `Why: p = ${p} lies in the cell σ₀ = ${hit.s0}, σ = ${hit.sigma}, where (a, b) = (${hit.a}, ${hit.b}). The short vector keeps aq + bp within a small range: aq + bp = ${total} = m²·${steps} + offset, with offset = ${hit.offset}. By Fermat's little theorem β^(aN + b) ≡ β^(aq + bp) (mod p), so this giant step satisfies v ≡ α${sup(steps)} (mod p), and the factor (α${sup(steps)} − v) of F(α${sup(steps)}) is divisible by p.`);
  const fEnd = S.frame(`${N} = ${p} × ${q}。工作量是“小步数 + 大步数”量级的多项式运算，而不是两者之积；参数平衡时两者都约为 N^(1/5)。这里只实现并演示了主搜索（Prop. 3.3 与 Algorithms 4.3/4.1），参数是玩具值；完整算法还要构造高阶元并按渐近公式选参数。`,
    `${N} = ${p} × ${q}. The work is polynomial arithmetic of size about (baby steps + giant steps), not their product; with balanced parameters both are about N^(1/5). Only the main search (Prop. 3.3 and Algorithms 4.3/4.1) is implemented and shown here, on toy parameters; the full algorithm also constructs an element of high order and chooses parameters from the asymptotic formulas.`);
  const k = classes.indexOf(hit.sigma);
  S.add(rect(X(hit.s0) - 1, rowY(k) - 2, Math.max(5, X(next) - X(hit.s0) + 2), 14, {cls: 'warn', rx: 2, a: f5}),
    text(X(hit.s0), rowY(0) - 6, `p = ${p}`, {cls: 'an-l', a: f5}),
    text(20, yF + 76, `(a, b) = (${hit.a}, ${hit.b}):  aq + bp = ${total} = ${m * m}·${steps} + (${hit.offset})`, {cls: 'an-m', anchor: 'start', a: f5}),
    text(660, yF + 76, `${N} = ${p} × ${q}`, {cls: 'an-ok', anchor: 'end', a: fEnd}));
  return S.done({input: `N = ${N},  m = ${m},  m₀ = ${m0},  β = ${beta}`});
}

/* ---- leading-term cost curves ---- */

const lnN = bitsCount => bitsCount * Math.LN2;
const Lexp = (alpha, c) => x => c * x ** alpha * Math.log(x) ** (1 - alpha);         // exponent of L_N[α, c], x = ln N

function cogenticRandomized() {
  const curves = [
    {fn: Lexp(1 / 2, 1), cls: '', zh: 'L[1/2, 1]：1992 年严格界', en: 'L[1/2, 1]: rigorous, 1992'},
    {fn: Lexp(1 / 3, 1.923), cls: 'accent', zh: 'L[1/3, 1.923]：数域筛，启发式', en: 'L[1/3, 1.923]: number field sieve, heuristic'},
    {fn: Lexp(1 / 3, 105), cls: 'warn', zh: 'L[1/3, 105]：2026 年论文声称的严格界', en: 'L[1/3, 105]: rigorous bound claimed in 2026'},
  ];
  const x0 = 2, x1 = 14.6, y0 = 1, y1 = 8.4, X = v => 70 + (v - x0) * 560 / (x1 - x0), Y = v => 262 - (v - y0) * 226 / (y1 - y0);
  const E = (c, logBits) => Math.log10(c.fn(lnN(10 ** logBits)));
  let lo = 100, hi = 1e16;                                                              // crossover of the first and third curves, in ln N
  for (let i = 0; i < 200; i++) { const mid = Math.sqrt(lo * hi); if (curves[2].fn(mid) > curves[0].fn(mid)) lo = mid; else hi = mid; }
  const cross = lo, crossBits = cross / Math.LN2, rsa = 2048, vals = curves.map(c => c.fn(lnN(rsa)));
  const S = new Scene(680, 320);
  S.frame(`横轴是 N 的位数，纵轴是代价 e^E 的指数 E，两轴都是对数刻度，只画领先项。第一条线：1992 年 Lenstra–Pomerance 证明的 L_N[1/2, 1]，三十多年里最好的严格界。`,
    `The horizontal axis is the bit length of N and the vertical axis the exponent E of the cost e^E; both are logarithmic, and only leading terms are drawn. First curve: L_N[1/2, 1], proved by Lenstra and Pomerance in 1992 and for thirty years the best rigorous bound.`);
  S.add(line(X(x0), Y(y0), X(x1), Y(y0)), line(X(x0), Y(y0), X(x0), Y(y1)),
    [2, 4, 6, 8, 10, 12, 14].map(e => [line(X(e), Y(y0), X(e), Y(y0) + 4), text(X(e), Y(y0) + 16, pow10(e), {cls: 'an-xs'})]),
    [2, 4, 6, 8].map(e => [line(X(x0) - 4, Y(e), X(x0), Y(e)), text(X(x0) - 8, Y(e) + 4, pow10(e), {cls: 'an-xs', anchor: 'end'})]),
    text(X(x1), Y(y0) + 34, T('N 的位数', 'bits of N'), {cls: 'an-s', anchor: 'end'}), text(X(x0) - 44, Y(y1) - 8, T('指数 E', 'exponent E'), {cls: 'an-s', anchor: 'start'}));
  const frames = [0, S.frame('第二条线：实际使用的数域筛，L_N[1/3, 1.923]。它低得多，但这个界依赖未证明的光滑性假设。',
    'Second curve: the number field sieve used in practice, L_N[1/3, 1.923]. It is much lower, but the bound rests on unproved smoothness assumptions.'),
  S.frame('第三条线：2026 年 11 月的论文声称无条件证明了 L_N[1/3, 105]（尚未经同行评审）。它与数域筛的线平行，同属 1/3 这一类，但常数是 105 而不是 1.923。',
    'Third curve: a paper of November 2026 claims an unconditional proof of L_N[1/3, 105] (not yet peer reviewed). It runs parallel to the sieve curve — the same class 1/3 — with the constant 105 in place of 1.923.')];
  const labelAt = [[11.6, -10, 'end'], [9.0, 18, 'start'], [6.6, -10, 'end']];
  curves.forEach((c, i) => S.add(path(curve(v => E(c, v), x0, x1, X, Y), {cls: c.cls, ...(i ? {a: frames[i], draw: true} : {})}),
    text(X(labelAt[i][0]), Y(E(c, labelAt[i][0])) + labelAt[i][1], T(c.zh, c.en), {cls: i === 2 ? 'an-l' : 'an-s', anchor: labelAt[i][2], ...(i ? {a: frames[i]} : {})})));
  const f3 = S.frame(`在 RSA-2048 处读数：E = ${vals[0].toFixed(1)}（L[1/2, 1]）、${vals[1].toFixed(1)}（数域筛）、${vals[2].toFixed(0)}（L[1/3, 105]）。按领先项，新的严格界在这个大小上比 1992 年的界差得多。`,
    `Reading off at RSA-2048: E = ${vals[0].toFixed(1)} (L[1/2, 1]), ${vals[1].toFixed(1)} (number field sieve), ${vals[2].toFixed(0)} (L[1/3, 105]). By leading terms, the new rigorous bound is far worse than the 1992 bound at this size.`);
  const f4 = S.frame(`两条严格界的交点在 ln N ≈ ${cross.toExponential(2)}，即 N 约有 ${crossBits.toExponential(1)} 位（${(cross / Math.LN10).toExponential(1)} 位十进制）。只有超过这个大小，L[1/3, 105] 才更小。`,
    `The two rigorous bounds cross at ln N ≈ ${cross.toExponential(2)}, that is, for N of about ${crossBits.toExponential(1)} bits (${(cross / Math.LN10).toExponential(1)} decimal digits). Only beyond that size is L[1/3, 105] the smaller one.`);
  const f5 = S.frame('所以这个结果的意义在复杂度理论：它把“可以严格证明的指数”从 1/2 降到 1/3，而不是让分解变快。实际分解仍然用启发式的数域筛。',
    'So the result matters for complexity theory: it lowers the exponent that can be rigorously proved from 1/2 to 1/3. It does not make factoring faster; practical factoring still uses the heuristic number field sieve.');
  const xr = Math.log10(rsa), xc = Math.log10(crossBits);
  S.add(line(X(xr), Y(y0), X(xr), Y(y1) + 6, {cls: 'dash', a: f3}), text(X(xr) + 6, Y(y1) + 14, 'RSA-2048', {cls: 'an-s', anchor: 'start', a: f3}),
    curves.map((c, i) => circle(X(xr), Y(Math.log10(vals[i])), 4, {cls: c.cls === 'warn' ? 'warn' : c.cls === 'accent' ? '' : 'ghost', a: f3})),
    text(X(xr) + 8, Y(Math.log10(vals[2])) + 16, `E ≈ ${vals[2].toFixed(0)}`, {cls: 'an-m', anchor: 'start', a: f3}),
    text(X(xr) + 8, Y(Math.log10(vals[0])) + 18, `E ≈ ${vals[0].toFixed(0)}, ${vals[1].toFixed(0)}`, {cls: 'an-m', anchor: 'start', a: f3}),
    line(X(xc), Y(y0), X(xc), Y(y1) + 6, {cls: 'warn dash', a: f4}), circle(X(xc), Y(Math.log10(curves[0].fn(cross))), 5, {cls: 'warn', a: f4}),
    text(X(xc) - 6, Y(y1) + 14, T(`交点：约 ${crossBits.toExponential(1)} 位`, `crossover: about ${crossBits.toExponential(1)} bits`), {cls: 'an-l', anchor: 'end', a: f4}),
    text(X(x1), 312, T('领先项；作者声称的界，待独立核验', 'leading terms; bound as claimed by the authors, awaiting independent verification'), {cls: 'an-xs', anchor: 'end', a: f5}));
  return S.done({input: T('领先项 E = c·(ln N)^α·(ln ln N)^(1−α)', 'leading terms E = c·(ln N)^α·(ln ln N)^(1−α)')});
}

function fanFactories() {
  const ln = 1024 * Math.LN2, s = Math.cbrt(ln) * Math.log(ln) ** (2 / 3), cG = 1.922999427, cC = 1.7929;
  const G = cG * s / Math.LN10, C = cC * s / Math.LN10, P = G;                         // log₁₀ of the three costs
  const indep = k => G + k, factory = k => Math.log10(10 ** (P - C) + 10 ** k) + C, ratio = k => 10 ** (indep(k) - factory(k));
  const x0 = 0, x1 = 6, y0 = Math.floor(C), y1 = Math.ceil(G + x1), X = v => 80 + (v - x0) * 540 / (x1 - x0), Y = v => 250 - (v - y0) * 210 / (y1 - y0);
  const marks = [0, Math.log10(10 ** (P - C)), 4];
  const S = new Scene(680, 310);
  S.frame(`取 1024 位的 N，只看 L 记号的领先项：s = (ln N)^(1/3)(ln ln N)^(2/3) ≈ ${s.toFixed(3)}。独立做一次数域筛的代价记为 G = e^(${cG.toFixed(4)}·s)。K 个目标各做一次，总代价是 K·G：对数坐标下是一条斜率为 1 的直线。`,
    `Take a 1024-bit N and keep only the leading terms of the L-notation: s = (ln N)^(1/3)(ln ln N)^(2/3) ≈ ${s.toFixed(3)}. One independent number field sieve costs G = e^(${cG.toFixed(4)}·s). Doing K targets separately costs K·G: a line of slope 1 on logarithmic axes.`);
  S.add(line(X(x0), Y(y0), X(x1), Y(y0)), line(X(x0), Y(y0), X(x0), Y(y1)),
    [0, 1, 2, 3, 4, 5, 6].map(e => [line(X(e), Y(y0), X(e), Y(y0) + 4), text(X(e), Y(y0) + 16, e ? pow10(e) : '1', {cls: 'an-xs'})]),
    Array.from({length: Math.floor((y1 - y0) / 2) + 1}, (_, i) => y0 + 2 * i).map(e => [line(X(x0) - 4, Y(e), X(x0), Y(e)), text(X(x0) - 8, Y(e) + 4, pow10(e), {cls: 'an-xs', anchor: 'end'})]),
    text(X(x1), Y(y0) + 34, T('目标个数 K', 'number of targets K'), {cls: 'an-s', anchor: 'end'}), text(X(x0) - 60, Y(y1) - 10, T('总代价（领先项）', 'total cost (leading terms)'), {cls: 'an-s', anchor: 'start'}),
    path(curve(indep, x0, x1, X, Y, 2), {}), text(X(3.4), Y(indep(3.4)) - 10, T('K 次独立的数域筛：K·G', 'K independent sieves: K·G'), {cls: 'an-s', anchor: 'end'}));
  const f1 = S.frame(`工厂模型：先付一次预计算 P = e^(${cG.toFixed(4)}·s)，与一次独立数域筛同量级，换来一张共享的关系表。`,
    `The factory model: pay a precomputation P = e^(${cG.toFixed(4)}·s) once — the same order as one independent sieve — to build a shared table of relations.`);
  const f2 = S.frame(`之后每个目标的边际代价是 C = e^(${cC}·s)。K 个目标的总代价是 P + K·C：K 小时由 P 主导（水平段），K 大时斜率为 1，但比独立做低一截。`,
    `After that each target costs the marginal amount C = e^(${cC}·s). K targets cost P + K·C in total: dominated by P for small K (the flat part), of slope 1 for large K, but below the independent line.`);
  const f3 = S.frame(`两条线的比值 K·G / (P + K·C)：K = 1 时是 ${ratio(0).toFixed(2)}；K = ${(10 ** marks[1]).toFixed(1)}（此时 K·C = P）时是 ${ratio(marks[1]).toFixed(1)}；K = 10⁴ 时是 ${ratio(4).toFixed(1)}，极限是 G/C = ${(10 ** (G - C)).toFixed(2)}。`,
    `Ratio of the two lines, K·G / (P + K·C): ${ratio(0).toFixed(2)} at K = 1; ${ratio(marks[1]).toFixed(1)} at K = ${(10 ** marks[1]).toFixed(1)} (where K·C = P); ${ratio(4).toFixed(1)} at K = 10⁴; the limit is G/C = ${(10 ** (G - C)).toFixed(2)}.`);
  const f4 = S.frame('这个比值不是加速比。它只比较了领先项，没有计入低阶项、表的存储（1024 位时约 2⁷⁵ 条记录）和通信；论文也没有实现这个工厂。实际的交叉点只能由实现和多目标实验给出。',
    'This ratio is not a speedup. It compares leading terms only and leaves out lower-order terms, the storage of the table (about 2⁷⁵ records at 1024 bits) and communication; the paper does not implement the factory either. A real crossover can only come from an implementation and multi-target experiments.');
  S.add(line(X(x0), Y(P), X(x1), Y(P), {cls: 'warn dash', a: f1}), text(X(x1), Y(P) + 16, T('预计算 P（只付一次）', 'precomputation P (paid once)'), {cls: 'an-l', anchor: 'end', a: f1}),
    path(curve(factory, x0, x1, X, Y, 90), {cls: 'accent', a: f2, draw: true}), text(X(4.6), Y(factory(4.6)) + 22, T('工厂：P + K·C', 'factory: P + K·C'), {cls: 'an-l', anchor: 'start', a: f2}),
    marks.map(k => [line(X(k), Y(factory(k)), X(k), Y(indep(k)), {cls: 'warn', a: f3}), circle(X(k), Y(factory(k)), 4, {a: f3}), circle(X(k), Y(indep(k)), 4, {cls: 'ghost', a: f3}),
      text(X(k) + 8, ratio(k) < 2 ? Y(indep(k)) - 12 : (Y(factory(k)) + Y(indep(k))) / 2 + 4, `× ${ratio(k).toFixed(ratio(k) < 10 ? 2 : 1)}`, {cls: 'an-m', anchor: 'start', a: f3})]),
    text(X(x1), 302, T('领先项模型，不含存储与通信；不是加速比', 'leading-term model without storage or communication; not a speedup'), {cls: 'an-xs', anchor: 'end', a: f4}));
  return S.done({input: T(`ln N = 1024·ln 2，s ≈ ${s.toFixed(5)}`, `ln N = 1024·ln 2,  s ≈ ${s.toFixed(5)}`)});
}

/* ---- the splitting step of the deterministic Cogentic paper on N = 35 ---- */

function cogenticDeterministic() {
  const N = 35n, Mt = 12n, z = 2n, [[p], [q]] = factor(N);
  let t = Mt, s = 0;
  while (t % 2n === 0n) { t /= 2n; s++; }
  const chain = [modpow(z, t, N)];
  for (let j = 1; j <= s; j++) chain.push(chain[j - 1] ** 2n % N);
  const at = chain.findIndex((b, j) => j + 1 < chain.length && b !== 1n && b !== N - 1n && chain[j + 1] === 1n);
  if (at < 0) throw Error('cogentic-deterministic: the demo witness does not split N');
  const b = chain[at], g1 = gcd(b - 1n, N), g2 = gcd(b + 1n, N), v2 = n => { let e = 0; while (n % 2n === 0n) { n /= 2n; e++; } return e; };
  const signed = (x, m) => (x === m - 1n ? '−1' : String(x)), lanes = [{m: N, label: `mod ${N}`}, {m: p, label: `mod ${p}`}, {m: q, label: `mod ${q}`}];
  const bx = j => 190 + j * 150, ly = k => 74 + k * 62;
  const S = new Scene(680, 320);
  S.frame(`N = ${N}。假设已经有一个偶数 M̃ = ${Mt}，使 N 的每个素因子 p 都满足 (p − 1) | M̃（论文的前一半就是确定性地造出它；这里直接给定）。写 M̃ = 2${sup(s)}·${t}。`,
    `N = ${N}. Suppose an even number M̃ = ${Mt} is already known with (p − 1) | M̃ for every prime p of N (constructing it deterministically is the first half of the paper; here it is given). Write M̃ = 2${sup(s)}·${t}.`);
  S.add(text(20, 26, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(110, 26, `M̃ = ${Mt} = 2${sup(s)}·${t},  z = ${z}`, {cls: 'an-m', anchor: 'start'}),
    lanes.map((lane, k) => text(20, ly(k) + 24, lane.label, {cls: k ? 'an-s' : 'an-t', anchor: 'start', ...(k ? {a: 1} : {})})));
  const frames = chain.map((x, j) => (j === 0
    ? S.frame(`取 z = ${z}，算 b₀ = z${sup(t)} mod N = ${x}。同一个数模 ${p} 是 ${signed(x % p, p)}，模 ${q} 是 ${signed(x % q, q)}（算法看不到这两行）。`,
      `Take z = ${z} and compute b₀ = z${sup(t)} mod N = ${x}. The same number is ${signed(x % p, p)} modulo ${p} and ${signed(x % q, q)} modulo ${q} (the algorithm does not see these two rows).`)
    : S.frame(`平方：b${'₀₁₂₃₄'[j]} = ${chain[j - 1]}² mod N = ${x}；模 ${p} 是 ${signed(x % p, p)}，模 ${q} 是 ${signed(x % q, q)}。`,
      `Square: b${'₀₁₂₃₄'[j]} = ${chain[j - 1]}² mod N = ${x}; this is ${signed(x % p, p)} modulo ${p} and ${signed(x % q, q)} modulo ${q}.`)));
  chain.forEach((x, j) => lanes.forEach((lane, k) => {
    S.add(box(bx(j), ly(k), 96, 40, k ? signed(x % lane.m, lane.m) : String(x), `b${'₀₁₂₃₄'[j]}`, {a: frames[j], cls: j === at && k ? (x % lane.m === lane.m - 1n ? 'warn' : 'accent') : '', h: j === at && !k ? [[frames[j], 99]] : null}));
    if (j) S.add(arrow(bx(j - 1) + 96, ly(k) + 20, bx(j), ly(k) + 20, {label: k ? '' : T('平方', 'square'), a: frames[j]}));
  }));
  const fG = S.frame(`b${'₀₁₂₃₄'[at]} = ${b} 的平方是 1，但它本身模 ${p} 是 ${signed(b % p, p)}、模 ${q} 是 ${signed(b % q, q)}：两侧不一致。所以 gcd(${b} − 1, N) = ${g1}，gcd(${b} + 1, N) = ${g2}。`,
    `b${'₀₁₂₃₄'[at]} = ${b} squares to 1, yet it is ${signed(b % p, p)} modulo ${p} and ${signed(b % q, q)} modulo ${q}: the two sides disagree. Hence gcd(${b} − 1, N) = ${g1} and gcd(${b} + 1, N) = ${g2}.`);
  const big = v2(p - 1n) > v2(q - 1n) ? p : q;
  const fEnd = S.frame(`两侧到达 1 的时刻不同，是因为 v₂(${p} − 1) = ${v2(p - 1n)} 而 v₂(${q} − 1) = ${v2(q - 1n)}，且 z = ${z} 是模 ${big} 的二次非剩余（“活跃特征”χ(z) = −1）。随机取 z 有一半机会如此；难点是不用随机数也保证找到这样的 z。论文声称用二次域中的单位与短生成元做到了这一点，这部分尚未经独立核验。`,
    `The two sides reach 1 at different times because v₂(${p} − 1) = ${v2(p - 1n)} while v₂(${q} − 1) = ${v2(q - 1n)}, and z = ${z} is a quadratic non-residue modulo ${big} (the “active character” has χ(z) = −1). A random z works half of the time; the difficulty is to guarantee such a z without randomness. The paper claims to do this with units and short generators in quadratic fields; that part has not been independently verified.`);
  S.add(box(190, ly(3) + 4, 396, 42, `gcd(${b} − 1, ${N}) = ${g1},   gcd(${b} + 1, ${N}) = ${g2}`, `${N} = ${g2} × ${g1}`, {cls: 'accent', a: fG}),
    text(20, 312, T('M̃ 与 z 在此直接给定；确定性地找到它们是论文声称的内容', 'M̃ and z are given here; finding them deterministically is what the paper claims'), {cls: 'an-xs', anchor: 'start', a: fEnd}));
  return S.done({input: `N = ${N},  M̃ = ${Mt},  z = ${z}`});
}

export const theory = {
  'lenstra-pomerance': lenstraPomerance,
  'harvey-hittmeir': harveyHittmeir,
  'cogentic-randomized': cogenticRandomized,
  'cogentic-deterministic': cogenticDeterministic,
  'fan-factories': fanFactories,
};
