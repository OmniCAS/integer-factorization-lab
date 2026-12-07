// Animations for the sieve family: quadratic sieve (two scenes), GNFS, SNFS, GPU NFS.
// Every number is computed here; the number-field-sieve scenes stop at relation collection and
// show the later stages as a schematic without invented numbers.

import {Scene, T, text, rect, box, cell, line, arrow, table, timing} from './engine.js';
import {mod, gcd, isqrt, iroot, factor, factorText, signedFactorText, largestPrime, primesUpTo, dickman, bits, sup, abs} from './math.js';

const tiny = n => String(n).replace('-', '−');
/** "−39 = −3·13", or just "29" when the value is ±1 or ± a prime. */
const withFactors = n => { const list = factor(n); return list.length === 0 || (list.length === 1 && list[0][1] === 1) ? tiny(n) : `${tiny(n)} = ${signedFactorText(n)}`; };

/* ---- quadratic sieve on N = 1649 ---- */

const QS = (() => {
  const N = 1649n, from = 41n, count = 10, bound = 7;
  const base = primesUpTo(bound).map(BigInt).filter(p => p === 2n || [...Array(Number(p)).keys()].some(r => mod(BigInt(r) * BigInt(r) - N, p) === 0n));
  const skipped = primesUpTo(bound).map(BigInt).filter(p => !base.includes(p));
  const xs = Array.from({length: count}, (_, i) => from + BigInt(i));
  const cells = xs.map(x => {
    const q = x * x - N, steps = [];
    let rest = q;
    for (const p of base) { let e = 0; while (rest % p === 0n) { rest /= p; e++; } steps.push({p, e, rest}); }
    return {x, q, steps, rest, smooth: rest === 1n};
  });
  const roots = p => [...Array(Number(p)).keys()].filter(r => mod(BigInt(r) * BigInt(r) - N, p) === 0n);
  return {N, base, skipped, cells, roots, relations: cells.filter(c => c.smooth)};
})();

function qsSieve() {
  const {N, base, skipped, cells, roots} = QS, x0 = 104, cw = 56, w = 50, rowY = i => 100 + i * 42;
  const S = new Scene(680, 300);
  S.frame(`N = ${N}。对 x = ${cells[0].x}…${cells.at(-1).x} 计算 Q(x) = x² − N。目标是找出只含小素数的 Q(x)。因子基取 {${base.join(', ')}}：${skipped.length ? `${skipped.join('、')} 不在其中，因为 N 模它不是平方，它永远不整除 x² − N。` : ''}`,
    `N = ${N}. Compute Q(x) = x² − N for x = ${cells[0].x}…${cells.at(-1).x}. The aim is to find the values Q(x) built from small primes only. The factor base is {${base.join(', ')}}: ${skipped.length ? `${skipped.join(', ')} is left out because N is not a square modulo it, so it never divides x² − N.` : ''}`);
  S.add(text(14, 34, 'x', {cls: 'an-s', anchor: 'start'}), text(14, 64, 'Q(x) = x² − N', {cls: 'an-s', anchor: 'start'}),
    cells.map((c, i) => [text(x0 + i * cw + w / 2, 34, String(c.x), {cls: 'an-m'}), cell(x0 + i * cw, 46, w, 26, String(c.q), {})]));
  const frames = base.map((p, k) => {
    const r = roots(p), hits = cells.filter(c => c.steps[k].e > 0);
    const where = p === 2n ? T('x 为奇数', 'x odd') : `x ≡ ${r.join(', ')} (mod ${p})`;
    const at = S.frame(
      `筛 p = ${p}：${p} | Q(x) 当且仅当 ${where}，所以命中的格子按步长 ${p} 排列，不用逐个试除。把这些格子里的 ${p} 全部除掉：${hits.map(c => `${k ? c.steps[k - 1].rest : c.q} → ${c.steps[k].rest}`).join('，')}。`,
      `Sieve with p = ${p}: ${p} divides Q(x) exactly when ${where}, so the hits sit at stride ${p} and no cell is trial-divided. Remove every factor ${p} from those cells: ${hits.map(c => `${k ? c.steps[k - 1].rest : c.q} → ${c.steps[k].rest}`).join(', ')}.`);
    S.add(text(14, rowY(k) + 10, `p = ${p}`, {anchor: 'start', a: at}), text(14, rowY(k) + 26, where, {cls: 'an-xs', anchor: 'start', a: at}));
    cells.forEach((c, i) => S.add(c.steps[k].e
      ? cell(x0 + i * cw, rowY(k), w, 26, String(c.steps[k].rest), {cls: 'accent', a: at})
      : rect(x0 + i * cw, rowY(k), w, 26, {cls: 'ghost', rx: 4, a: at})));
    return at;
  });
  const yEnd = rowY(base.length), smooth = cells.filter(c => c.smooth);
  const fEnd = S.frame(`余数变成 1 的格子就是光滑的：x = ${smooth.map(c => c.x).join('、')}。其余格子还剩一个因子基之外的素因子。`,
    `Cells whose remainder has become 1 are smooth: x = ${smooth.map(c => c.x).join(', ')}. Every other cell still holds a prime outside the factor base.`);
  S.add(text(14, yEnd + 17, T('剩余', 'left over'), {cls: 'an-s', anchor: 'start', a: fEnd}),
    cells.map((c, i) => cell(x0 + i * cw, yEnd, w, 26, c.smooth ? '1 ✓' : String(c.rest), {a: fEnd, cls: c.smooth ? 'accent' : '', s: c.smooth ? {[fEnd]: 'ok'} : {[fEnd]: 'no'}})));
  const fLog = S.frame(`真正的筛不做除法：在命中的格子上累加 log p，最后与 log Q(x) 比较，够大的才取出来精确分解。每个素数只碰约 1/p 的格子，总工作量约为区间长度 × ∑ 1/p。`,
    `A real sieve does not divide: it adds log p to the cells that are hit and compares the sums with log Q(x) at the end; only cells that come close are factored exactly. Each prime touches about 1/p of the cells, so the total work is about the interval length times ∑ 1/p.`);
  S.add(text(340, yEnd + 52, T(`光滑关系：${smooth.map(c => `${c.x}² − N = ${factorText(factor(c.q))}`).join('，')}`, `smooth relations: ${smooth.map(c => `${c.x}² − N = ${factorText(factor(c.q))}`).join(',  ')}`), {cls: 'an-m', a: fLog}));
  void frames;
  return S.done({
    input: `N = ${N},  x = ${cells[0].x}…${cells.at(-1).x},  ${T('因子基', 'factor base')} {${base.join(', ')}}`,
    title: T('一、筛：用步长代替试除', '1. Sieving: strides instead of trial division'),
    lead: T('二次筛要找很多个 x，使 Q(x) = x² − N 只含因子基里的素数。关键在于：素数 p 整除 Q(x) 的那些 x 构成等差数列（模 p 的一两个剩余类），所以可以像埃氏筛那样按步长 p 走，而不必对每个 Q(x) 逐个试除。',
      'The quadratic sieve needs many x for which Q(x) = x² − N has only primes from the factor base. The key fact: the x with p | Q(x) form arithmetic progressions (one or two residue classes modulo p), so one can walk through them at stride p, as in the sieve of Eratosthenes, instead of trial-dividing every Q(x).'),
  });
}

function qsLinear() {
  const {N, base, relations} = QS;
  const vec = c => c.steps.map(s => s.e);
  // Smallest non-empty subset of relations whose exponent vectors sum to an even vector.
  let pick = null;
  for (let mask = 1; mask < 1 << relations.length && !pick; mask++) {
    const rows = relations.filter((_, i) => mask >> i & 1), sum = base.map((_, j) => rows.reduce((t, c) => t + vec(c)[j], 0));
    if (sum.every(e => e % 2 === 0)) pick = {rows, sum};
  }
  if (!pick) throw Error('qs: no dependency among the demo relations');
  const X = pick.rows.reduce((t, c) => t * c.x % N, 1n), Y = base.reduce((t, p, j) => t * p ** BigInt(pick.sum[j] / 2) % N, 1n);
  const g1 = gcd(X - Y, N), g2 = gcd(X + Y, N), prod = pick.rows.map(c => c.x).join('·');
  const S = new Scene(680, 270);
  S.frame(`筛出的 ${relations.length} 个关系：每个都是 x² ≡ Q(x) (mod N)，右边完全分解在因子基 {${base.join(', ')}} 上。记下每个素数的指数。`,
    `The ${relations.length} relations from the sieve: each says x² ≡ Q(x) (mod N), with the right side factored over the base {${base.join(', ')}}. Record the exponent of each prime.`);
  const f1 = S.frame('只关心指数的奇偶：把指数向量模 2。一个数是平方，当且仅当每个素数的指数都是偶数。',
    'Only the parity of the exponents matters: reduce the vectors modulo 2. A number is a square exactly when every prime occurs to an even power.');
  const f2 = S.frame(`在 GF(2) 上找一组和为零的行：x = ${pick.rows.map(c => c.x).join(' 与 ')} 的两行相同，相加为 (${base.map(() => 0).join(', ')})。`,
    `Over GF(2), find rows that sum to zero: the rows of x = ${pick.rows.map(c => c.x).join(' and ')} are equal, so their sum is (${base.map(() => 0).join(', ')}).`);
  const picked = new Set(pick.rows.map(c => c.x));
  S.add(table(16, 20, [{w: 40, label: 'x'}, {w: 130, label: 'Q(x) = x² − N'}, {w: 96, label: `(${base.map(p => `e${p}`).join(', ')})`}, {w: 80, label: 'mod 2'}],
    relations.map(c => ({cells: [String(c.x), `${c.q} = ${factorText(factor(c.q))}`, `(${vec(c).join(', ')})`, ''], s: picked.has(c.x) ? {[f2]: 'ok'} : null})), {rowH: 26}));
  relations.forEach((c, i) => S.add(text(16 + 40 + 130 + 96 + 40, 42 + i * 26 + 16, `(${vec(c).map(e => e % 2).join(', ')})`, {cls: 'an-m', a: f1, h: f1})));
  const yb = 42 + relations.length * 26 + 22;
  S.add(text(16, yb, T(`和：(${pick.sum.join(', ')})，全是偶数`, `sum: (${pick.sum.join(', ')}), all even`), {cls: 'an-l', anchor: 'start', a: f2}));
  const f3 = S.frame(`把这几个关系相乘：(${prod})² ≡ ${factorText(base.map((p, j) => [p, pick.sum[j]]).filter(([, e]) => e))} (mod N)。右边指数全偶，是 Y = ${factorText(base.map((p, j) => [p, pick.sum[j] / 2]).filter(([, e]) => e))} = ${Y} 的平方；左边是 X = ${prod} mod N = ${X} 的平方。`,
    `Multiply those relations: (${prod})² ≡ ${factorText(base.map((p, j) => [p, pick.sum[j]]).filter(([, e]) => e))} (mod N). The right side has even exponents, so it is the square of Y = ${factorText(base.map((p, j) => [p, pick.sum[j] / 2]).filter(([, e]) => e))} = ${Y}; the left side is the square of X = ${prod} mod N = ${X}.`);
  const f4 = S.frame(`X² ≡ Y² (mod N) 说明 N 整除 (X − Y)(X + Y)。这里 X ≢ ±Y，所以 N 的素因子分在两个括号里：gcd(${X} − ${Y}, N) = ${g1}，gcd(${X} + ${Y}, N) = ${g2}。`,
    `X² ≡ Y² (mod N) means N divides (X − Y)(X + Y). Here X ≢ ±Y, so the primes of N are split between the two brackets: gcd(${X} − ${Y}, N) = ${g1} and gcd(${X} + ${Y}, N) = ${g2}.`);
  const f5 = S.frame(`${N} = ${g1} × ${g2}。一般地，关系数只要多于因子基的大小，GF(2) 上就一定有线性相关；对两个不同奇素数之积，每个相关给出非平凡分解的概率至少是 1/2，所以多取几个相关即可。`,
    `${N} = ${g1} × ${g2}. In general, as soon as there are more relations than primes in the base, a dependency over GF(2) must exist; for a product of two distinct odd primes each dependency gives a proper split with probability at least 1/2, so a few spare dependencies suffice.`);
  const rx = 384;
  S.add(
    text(rx, 40, `(${prod})² ≡ ${pick.rows.map(c => factorText(factor(c.q))).join(' · ')}`, {cls: 'an-m', anchor: 'start', a: f3}),
    text(rx, 62, `        = ${factorText(base.map((p, j) => [p, pick.sum[j]]).filter(([, e]) => e))}  (mod N)`, {cls: 'an-m', anchor: 'start', a: f3}),
    text(rx, 92, `X = ${prod} mod N = ${X}`, {cls: 'an-m', anchor: 'start', a: f3, h: f3}),
    text(rx, 114, `Y = ${factorText(base.map((p, j) => [p, pick.sum[j] / 2]).filter(([, e]) => e))} = ${Y}`, {cls: 'an-m', anchor: 'start', a: f3, h: f3}),
    text(rx, 146, `N | (X − Y)(X + Y)`, {cls: 'an-m', anchor: 'start', a: f4}),
    text(rx, 168, `gcd(${X - Y}, ${N}) = ${g1}`, {cls: 'an-m', anchor: 'start', a: f4, h: f4}),
    text(rx, 190, `gcd(${X + Y}, ${N}) = ${g2}`, {cls: 'an-m', anchor: 'start', a: f4, h: f4}),
    box(rx, 212, 270, 40, `${N} = ${g1} × ${g2}`, 'X² ≡ Y²,  X ≢ ±Y  (mod N)', {cls: 'accent', a: f5}),
  );
  return S.done({
    input: `N = ${N},  ${T('关系', 'relations')}: x = ${relations.map(c => c.x).join(', ')}`,
    title: T('二、线性代数：把关系拼成平方同余', '2. Linear algebra: combining relations into a congruence of squares'),
    lead: T('单个 Q(x) 一般不是平方，但几个光滑的 Q(x) 相乘可以是平方：只要每个素数的总指数是偶数。这是 GF(2) 上的线性方程组。得到 X² ≡ Y² (mod N) 之后，gcd(X − Y, N) 就可能是真因子。',
      'A single Q(x) is rarely a square, but a product of several smooth Q(x) can be one: every prime just has to occur to an even total power. That is a linear system over GF(2). Once X² ≡ Y² (mod N) is in hand, gcd(X − Y, N) may be a proper factor.'),
  });
}

/* ---- number field sieve, toy polynomial ---- */

const NFS = (() => {
  const N = 45113n, m = 31n, f = [8n, 29n, 15n, 1n];                       // f(x) = x³ + 15x² + 29x + 8
  const F = (a, b) => f.reduce((sum, c, i) => sum + c * a ** BigInt(i) * b ** BigInt(f.length - 1 - i), 0n);
  if (F(m, 1n) !== N) throw Error('nfs: f(m) ≠ N');
  const point = (a, b) => { const r = a - b * m, n = F(a, b); return {a, b, r, n, lr: largestPrime(r), ln: n === 0n ? 0n : largestPrime(n)}; };
  return {N, m, F, point, fText: 'x³ + 15x² + 29x + 8'};
})();

function gnfs() {
  const {N, m, point, fText} = NFS, B = 13n;
  const row = [];
  for (let a = -10n; a <= 9n; a++) row.push(point(a, 1n));
  const okR = p => p.lr <= B, okN = p => p.n !== 0n && p.ln <= B, both = row.filter(p => okR(p) && okN(p));
  const x0 = 96, cw = 28.5, w = 26;
  const S = new Scene(680, 320);
  S.frame(`N = ${N}，f(x) = ${fText}，m = ${m}，满足 f(m) = N。记 α 为 f 的一个根。每一对 (a, b) 同时给出两个数：整数 a − b·m，以及数域里的 a − bα。映射 φ: α ↦ m (mod N) 把后者送到前者。`,
    `N = ${N}, f(x) = ${fText} and m = ${m}, with f(m) = N. Let α be a root of f. Each pair (a, b) gives two objects at once: the integer a − b·m, and the number-field element a − bα. The map φ: α ↦ m (mod N) sends the second to the first.`);
  S.add(text(14, 26, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(120, 26, `f(x) = ${fText},  m = ${m},  f(m) = N`, {cls: 'an-m', anchor: 'start'}),
    text(14, 62, 'a  (b = 1)', {cls: 'an-s', anchor: 'start'}), row.map((p, i) => text(x0 + i * cw + w / 2, 62, String(p.a).replace('-', '−'), {cls: 'an-xs'})));
  const f1 = S.frame(`有理侧：a − m。光滑界取 ${B}。深色格是只含不超过 ${B} 的素数的值，例如 ${row.filter(okR).slice(0, 3).map(p => `${p.r} = ${signedFactorText(p.r)}`).join('，')}。`,
    `Rational side: a − m, with smoothness bound ${B}. Dark cells are the values with no prime above ${B}, for example ${row.filter(okR).slice(0, 3).map(p => `${p.r} = ${signedFactorText(p.r)}`).join(', ')}.`);
  const f2 = S.frame(`代数侧：a − bα 的范数是 F(a, b) = b³·f(a/b)，b = 1 时就是 f(a)。同样标出 ${B}-光滑的范数。`,
    `Algebraic side: the norm of a − bα is F(a, b) = b³·f(a/b), which is f(a) when b = 1. Mark the ${B}-smooth norms in the same way.`);
  const f3 = S.frame(`两侧都光滑的 (a, b) 才是一个关系。这一行里有 ${both.length} 个：a = ${both.map(p => p.a).join('、')}。`,
    `Only a pair that is smooth on both sides is a relation. This row has ${both.length}: a = ${both.map(p => p.a).join(', ')}.`);
  S.add(text(14, 92, 'a − b·m', {cls: 'an-s', anchor: 'start', a: f1}), text(14, 126, 'F(a, b)', {cls: 'an-s', anchor: 'start', a: f2}));
  row.forEach((p, i) => {
    const x = x0 + i * cw, hit = okR(p) && okN(p);
    S.add(cell(x, 76, w, 24, tiny(p.r), {a: f1, tcls: 'an-xs', cls: okR(p) ? 'accent' : '', s: okR(p) ? null : {[f1]: 'no'}}),
      cell(x, 110, w, 24, tiny(p.n), {a: f2, tcls: 'an-xs', cls: okN(p) ? 'accent' : '', s: okN(p) ? null : {[f2]: 'no'}}));
    if (hit) S.add(rect(x - 2, 72, w + 4, 66, {cls: 'ghost', rx: 5, a: f3}), `<path d="M${x + w / 2 - 5} 144 l5 6 l5 -6 z" class="an-tip"${timing({a: f3})}/>`);
  });
  S.add(table(96, 150, [{w: 60, label: '(a, b)'}, {w: 150, label: 'a − b·m'}, {w: 150, label: 'F(a, b)'}], both.map(p => ({
    cells: [`(${tiny(p.a)}, ${p.b})`, withFactors(p.r), withFactors(p.n)], a: f3,
  })), {rowH: 20, a: f3}));
  const f4 = S.frame('收集的关系要多于未知指数的个数（有理侧的素数、代数侧的素理想，再加符号与二次特征）。然后在 GF(2) 上解线性方程组，挑出一个子集，使两侧的乘积同时是平方。',
    'Collect more relations than there are unknown exponents (rational primes, prime ideals on the algebraic side, plus the sign and quadratic characters). Then solve a linear system over GF(2) to pick a subset whose product is a square on both sides at once.');
  const f5 = S.frame(`对两侧分别开方，再用 φ 把代数侧的平方根送到 ℤ/Nℤ，得到 X² ≡ Y² (mod N)，最后取 gcd(X − Y, N)。这里只演示了关系是什么：${both.length} 个关系远不够凑出一个相关，线性代数与开方两步用示意表示，没有给出数值。`,
    `Take a square root on each side and use φ to carry the algebraic one into ℤ/Nℤ: this gives X² ≡ Y² (mod N), and gcd(X − Y, N) finishes. The demo only shows what a relation is: ${both.length} relations are far too few for a dependency, so the linear algebra and square-root stages are drawn as a schematic, without numbers.`);
  const yb = 244;
  S.add(
    box(30, yb, 190, 46, T('ℤ：∏(a − b·m) = u²', 'ℤ:  ∏(a − b·m) = u²'), T('有理侧的平方', 'a square on the rational side'), {a: f4}),
    box(250, yb, 190, 46, T('ℤ[α]：∏(a − bα) = β²', 'ℤ[α]:  ∏(a − bα) = β²'), T('代数侧的平方', 'a square on the algebraic side'), {a: f4}),
    arrow(440, yb + 23, 480, yb + 23, {label: 'φ', a: f5}),
    box(480, yb, 186, 46, 'φ(β)² ≡ u²  (mod N)', 'gcd(φ(β) − u, N)', {cls: 'accent', a: f5}),
    text(340, 310, T('示意：线性代数与开方（无数值）', 'schematic: linear algebra and square roots (no numbers)'), {cls: 'an-xs', a: f4}),
  );
  return S.done({input: `N = ${N},  f(x) = ${fText},  m = ${m},  b = 1,  a = −10…9,  ${T('光滑界', 'smoothness bound')} ${B}`});
}

function snfs() {
  const e = 101n, N = 2n ** e - 1n, d = 5;
  const special = {m: 2n ** 20n, f: [-1n, 0n, 0n, 0n, 0n, 2n]};
  const evalAt = (f, x) => f.reduceRight((acc, c) => acc * x + c, 0n);
  if (evalAt(special.f, special.m) !== N) throw Error('snfs: f(m) ≠ N');
  // The base-m polynomial any integer of this size gets: m = ⌊N^(1/d)⌋, digits of N in base m.
  const gm = iroot(N, d), general = {m: gm, f: []};
  for (let rest = N, i = 0; i <= d; i++) { general.f.push(rest % gm); rest /= gm; }
  if (evalAt(general.f, gm) !== N) throw Error('snfs: base-m expansion failed');
  const a = 1000n, b = 997n, norm = poly => abs(poly.f.reduce((sum, c, i) => sum + c * a ** BigInt(i) * b ** BigInt(d - i), 0n));
  const sides = [special, general].map(poly => ({...poly, coefBits: poly.f.map(c => bits(c)), alg: bits(norm(poly)), rat: bits(abs(a - b * poly.m))}));
  const Bbits = 14, chance = side => dickman(side.alg / Bbits) * dickman(side.rat / Bbits), ratio = chance(sides[0]) / chance(sides[1]);
  const colX = [40, 370], barX = (k, i) => colX[k] + 16 + i * 46, base = 150, unit = 3.4;
  const S = new Scene(680, 320);
  S.frame(`N = 2${sup(e)} − 1 有特殊形式：N = 2·(2²⁰)⁵ − 1，所以 f(x) = 2x⁵ − 1、m = 2²⁰ 满足 f(m) = N。系数只有 2 和 −1。`,
    `N = 2${sup(e)} − 1 has a special form: N = 2·(2²⁰)⁵ − 1, so f(x) = 2x⁵ − 1 and m = 2²⁰ satisfy f(m) = N. The coefficients are just 2 and −1.`);
  const f1 = S.frame(`同样大小的一般整数没有这种多项式，只能用 m 进制展开：m = ⌊N^(1/5)⌋ = ${general.m}，系数是 N 的 m 进制数字，每个约 ${Math.max(...sides[1].coefBits.slice(0, d))} 位。竖条是各系数的二进制位数。`,
    `A general integer of the same size has no such polynomial and must use a base-m expansion: m = ⌊N^(1/5)⌋ = ${general.m}, with the base-m digits of N as coefficients, about ${Math.max(...sides[1].coefBits.slice(0, d))} bits each. The bars show the bit length of each coefficient.`);
  const f2 = S.frame(`在同一个筛点 (a, b) = (${a}, ${b}) 上比较要分解的数。代数侧范数 |F(a, b)|：特殊多项式 ${sides[0].alg} 位，m 进制多项式 ${sides[1].alg} 位。有理侧 |a − b·m| 分别是 ${sides[0].rat} 与 ${sides[1].rat} 位。`,
    `Compare the numbers to be factored at the same sieve point (a, b) = (${a}, ${b}). Algebraic norm |F(a, b)|: ${sides[0].alg} bits for the special polynomial, ${sides[1].alg} bits for the base-m one. The rational side |a − b·m| has ${sides[0].rat} and ${sides[1].rat} bits.`);
  const f3 = S.frame(`数越小越容易光滑。取光滑界 2${sup(Bbits)}，用 Dickman 函数 ρ(u)（u = 位数/${Bbits}）估计两侧同时光滑的概率：${chance(sides[0]).toExponential(1)} 对 ${chance(sides[1]).toExponential(1)}，相差约 ${ratio.toFixed(0)} 倍。`,
    `Smaller numbers are smooth more often. With smoothness bound 2${sup(Bbits)}, Dickman's ρ(u) (u = bits/${Bbits}) estimates the chance that both sides are smooth: ${chance(sides[0]).toExponential(1)} against ${chance(sides[1]).toExponential(1)}, a factor of about ${ratio.toFixed(0)}.`);
  const f4 = S.frame('这就是特殊数域筛更快的原因：流程与一般数域筛相同，只是多项式系数小，范数小，关系多。渐近指数从 (64/9)^(1/3) ≈ 1.923 降到 (32/9)^(1/3) ≈ 1.526。它只适用于 bⁿ ± c 这类特殊形式的 N，结果不能代表同样大小的 RSA 模数。',
    'This is why the special number field sieve is faster: the pipeline is that of the general sieve, but small coefficients give small norms and hence more relations. The asymptotic constant drops from (64/9)^(1/3) ≈ 1.923 to (32/9)^(1/3) ≈ 1.526. It applies only to N of a special form such as bⁿ ± c, and says nothing about RSA moduli of the same size.');
  sides.forEach((side, k) => {
    const at = k ? f1 : 0, o = k ? {a: at} : {};
    S.add(text(colX[k], 26, k ? T('m 进制多项式（一般整数）', 'base-m polynomial (general integer)') : T('特殊多项式 f(x) = 2x⁵ − 1', 'special polynomial f(x) = 2x⁵ − 1'), {anchor: 'start', ...o}),
      text(colX[k], 44, k ? `m = ${general.m}` : `m = 2²⁰ = ${special.m}`, {cls: 'an-m', anchor: 'start', ...o}),
      line(colX[k], base, colX[k] + 290, base, o));
    side.coefBits.forEach((n, i) => S.add(
      `<rect x="${barX(k, i)}" y="${base - Math.max(n, 0.6) * unit}" width="30" height="${Math.max(n, 0.6) * unit}" class="an-bar${k ? '' : ' accent'}"${timing(o)}/>`,
      text(barX(k, i) + 15, base - n * unit - 6, String(n), {cls: 'an-m', ...o}), text(barX(k, i) + 15, base + 14, `c${'₀₁₂₃₄₅'[i]}`, {cls: 'an-xs', ...o})));
    const y = 186, scale = 2.4;
    S.add(text(colX[k], y + 12, '|F(a, b)|', {cls: 'an-s', anchor: 'start', a: f2}), `<rect x="${colX[k] + 70}" y="${y}" width="${side.alg * scale}" height="16" class="an-bar${k ? ' warn' : ' accent'}"${timing({a: f2})}/>`,
      text(colX[k] + 76 + side.alg * scale, y + 12, T(`${side.alg} 位`, `${side.alg} bits`), {cls: 'an-m', anchor: 'start', a: f2}),
      text(colX[k], y + 36, '|a − b·m|', {cls: 'an-s', anchor: 'start', a: f2}), `<rect x="${colX[k] + 70}" y="${y + 24}" width="${side.rat * scale}" height="16" class="an-bar"${timing({a: f2})}/>`,
      text(colX[k] + 76 + side.rat * scale, y + 36, T(`${side.rat} 位`, `${side.rat} bits`), {cls: 'an-m', anchor: 'start', a: f2}),
      text(colX[k], y + 68, T(`两侧光滑的概率 ≈ ρ(${(side.alg / Bbits).toFixed(2)})·ρ(${(side.rat / Bbits).toFixed(2)})`, `chance both smooth ≈ ρ(${(side.alg / Bbits).toFixed(2)})·ρ(${(side.rat / Bbits).toFixed(2)})`), {cls: 'an-s', anchor: 'start', a: f3}),
      text(colX[k], y + 90, `≈ ${chance(side).toExponential(1)}`, {cls: k ? 'an-no' : 'an-ok', anchor: 'start', a: f3}));
  });
  S.add(text(340, 308, T(`同一个筛点上，特殊多项式的关系约多 ${ratio.toFixed(0)} 倍`, `at the same sieve point the special polynomial yields about ${ratio.toFixed(0)} times more relations`), {cls: 'an-l', a: f4}));
  return S.done({input: `N = 2${sup(e)} − 1 = ${N}`});
}

function gpuNfs() {
  const {N, m, point, fText} = NFS, B = 31n, bs = [1n, 2n, 3n, 4n], as = Array.from({length: 25}, (_, i) => BigInt(i - 12));
  const grid = bs.map(b => as.map(a => ({...point(a, b), valid: gcd(a, b) === 1n})));
  const flat = grid.flat(), okR = p => p.valid && p.lr <= B, okN = p => p.valid && p.n !== 0n && p.ln <= B, hits = flat.filter(p => okR(p) && okN(p));
  const x0 = 60, cw = 23, w = 21, y0 = 56, ch = 24;
  const S = new Scene(680, 320);
  S.frame(`同一个玩具多项式（N = ${N}，f(x) = ${fText}，m = ${m}）。一块筛区里的每个格子是一对 (a, b)，共 ${flat.length} 个；gcd(a, b) > 1 的格子不用（虚线）。GPU 上这些格子不是逐个处理，而是整块同时处理。`,
    `The same toy polynomial (N = ${N}, f(x) = ${fText}, m = ${m}). Each cell of a sieve region is one pair (a, b), ${flat.length} in all; cells with gcd(a, b) > 1 are unused (dashed). On a GPU the cells are not visited one by one: the whole block is processed at once.`);
  S.add(text(14, 26, T('筛区：a = −12…12，b = 1…4', 'sieve region: a = −12…12, b = 1…4'), {anchor: 'start'}),
    as.filter((_, i) => i % 4 === 0).map(a => text(x0 + (Number(a) + 12) * cw + w / 2, y0 - 6, tiny(a), {cls: 'an-xs'})),
    bs.map((b, j) => text(x0 - 10, y0 + j * ch + 15, `b=${b}`, {cls: 'an-xs', anchor: 'end'})));
  const f1 = S.frame(`第一遍（有理侧）：所有格子并行地累加 log p，标出 a − b·m 是 ${B}-光滑的格子。这里有 ${flat.filter(okR).length} 个。`,
    `Pass 1 (rational side): every cell accumulates log p in parallel; the cells whose a − b·m is ${B}-smooth are marked. There are ${flat.filter(okR).length} of them.`);
  const f2 = S.frame(`第二遍（代数侧）：同样并行地检查范数 F(a, b)。两遍都通过的格子只剩 ${hits.length} 个。`,
    `Pass 2 (algebraic side): the norms F(a, b) are checked in parallel in the same way. Only ${hits.length} cells pass both.`);
  grid.forEach((cells, j) => cells.forEach((p, i) => {
    const x = x0 + i * cw, y = y0 + j * ch, both = okR(p) && okN(p);
    S.add(`<rect x="${x}" y="${y}" width="${w}" height="${ch - 3}" rx="3" class="an-g-cell"${timing({s: p.valid ? {...(okR(p) ? {[f1]: 'r'} : {[f1]: 'out'}), ...(okR(p) ? {[f2]: both ? 'both' : 'out'} : {})} : {0: 'void'}})}/>`);
  }));
  const f3 = S.frame(`幸存的格子稀疏地散在整块里。先把它们压缩成一张紧凑的表（流压缩），再成批送去做余因子分解：小素数除掉之后剩下的部分用批量的 ECM 或乘积树处理。`,
    `The survivors lie scattered across the block. They are first compacted into a dense list (stream compaction) and then sent in batches to cofactorization: what remains after removing the small primes is handled by batched ECM or product trees.`);
  const shown = hits.slice(0, 5);
  S.add(table(60, 160, [{w: 70, label: '(a, b)'}, {w: 220, label: 'a − b·m'}, {w: 240, label: 'F(a, b)'}], shown.map(p => ({
    cells: [`(${tiny(p.a)}, ${p.b})`, withFactors(p.r), withFactors(p.n)], a: f3,
  })), {rowH: 19, a: f3}));
  const f4 = S.frame(`${hits.length} 个关系${hits.length > shown.length ? `（表中列出前 ${shown.length} 个）` : ''}进入过滤与稀疏线性代数。数学上每一步都与 CPU 上的数域筛相同，渐近复杂度仍是 L_N[1/3, 1.923]；GPU 改变的是每秒能处理的格子数。`,
    `${hits.length} relations${hits.length > shown.length ? ` (the first ${shown.length} are listed)` : ''} go on to filtering and sparse linear algebra. Every step is mathematically the same as in a CPU number field sieve, and the asymptotic cost is still L_N[1/3, 1.923]; what the GPU changes is the number of cells handled per second.`);
  const f5 = S.frame('这段动画只演示流程，用的是玩具参数，不复现任何纪录。RSA-896 等纪录的资源数字出自完成者的报告；单个内核的加速不等于端到端的加速。',
    'This animation shows the pipeline only, on toy parameters, and reproduces no record. Resource figures for records such as RSA-896 come from the teams that ran them; a faster kernel is not the same as a faster end-to-end run.');
  S.add(text(340, 150, T(`幸存：${hits.length} / ${flat.filter(p => p.valid).length}`, `survivors: ${hits.length} of ${flat.filter(p => p.valid).length}`), {cls: 'an-l', a: f2}),
    box(60, 288, 250, 28, T('过滤 → 稀疏线性代数 → 开方', 'filtering → sparse linear algebra → square root'), '', {a: f4}),
    text(660, 304, T('机制演示，非纪录复现', 'mechanism only, not a reproduction'), {cls: 'an-s', anchor: 'end', a: f5}));
  return S.done({input: `N = ${N},  f(x) = ${fText},  m = ${m},  ${T('光滑界', 'smoothness bound')} ${B}`});
}

export const sieve = {'quadratic-sieve': () => [qsSieve(), qsLinear()], gnfs, snfs, 'gpu-nfs': gpuNfs};
