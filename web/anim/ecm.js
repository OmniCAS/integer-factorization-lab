// The elliptic curve method in three scenes: the group law, one curve modulo N seen through its
// two shadows, and what changing the curve changes. Every number is computed here.

import {Scene, T, text, rect, box, line, path, circle, node, mover, table} from './engine.js';
import {mod, modinv, gcd, factor, factorText} from './math.js';

/* ---- affine arithmetic on y² = x³ + a·x + b modulo n (points are [x, y]; null is O) ---- */

/** P + Q. `g` = gcd(denominator, n): 1 when the slope exists; otherwise `pt` is null, and for a
 *  composite n a value 1 < g < n is a proper factor. */
export function ecAdd(P, Q, a, n) {
  if (!P) return {pt: Q, g: 1n};
  if (!Q) return {pt: P, g: 1n};
  const [x1, y1] = P, [x2, y2] = Q, dbl = x1 === x2 && y1 === y2;
  const den = mod(dbl ? 2n * y1 : x2 - x1, n), g = gcd(den, n);
  if (g !== 1n) return {pt: null, den, g, dbl};
  const lam = mod((dbl ? 3n * x1 * x1 + a : y2 - y1) * modinv(den, n), n), x3 = mod(lam * lam - x1 - x2, n);
  return {pt: [x3, mod(lam * (x1 - x3) - y1, n)], den, g, dbl};
}

/** Affine points of the curve over 𝔽_p (p small). */
export function ecPoints(a, b, p) {
  const out = [];
  for (let x = 0n; x < p; x++) for (let y = 0n; y < p; y++) if (mod(y * y - x * x * x - a * x - b, p) === 0n) out.push([x, y]);
  return out;
}

/** Order of P in E(𝔽_p). */
export function ecOrder(P, a, p) {
  let Q = P, k = 1n;
  while (Q) { Q = ecAdd(Q, P, a, p).pt; k++; }
  return k;
}

/** Stage 1: multiply P by each entry of `muls` in turn (binary method), all modulo N. Stops at the
 *  first addition whose denominator is not invertible. Each op records the multiples it adds. */
export function ecStage1(N, a, P, muls) {
  const ops = [];
  let Q = P, k = 1;
  for (const l of muls) {
    let R = Q, m = 1;
    const step = (U, V, mu, mv) => { const r = ecAdd(U, V, a, N); ops.push({...r, u: mu * k, v: mv * k}); return r; };
    for (const bit of l.toString(2).slice(1)) {
      let r = step(R, R, m, m);
      if (!r.pt) return {ops, g: r.g};
      R = r.pt; m *= 2;
      if (bit === '1') {
        r = step(R, Q, m, 1);
        if (!r.pt) return {ops, g: r.g};
        R = r.pt; m += 1;
      }
    }
    Q = R; k *= l;
  }
  return {ops, g: 1n, Q, k};
}

const show = pt => (pt ? `(${pt[0]}, ${pt[1]})` : 'O');
const fact = n => { const list = factor(n); return list.length === 1 && list[0][1] === 1 ? T(`${n}（素数）`, `${n} (prime)`) : `${n} = ${factorText(list)}`; };
const name = k => (k === 1 ? 'P' : `${k}P`);
const RING = '<circle r="7.5" class="an-ring"/>';

/* ---- scene 1: chord and tangent on a real curve ---- */

function groupLaw() {
  const a = -7, b = 10, P = [1, 2], Q = [3, 4];
  const f = x => x ** 3 + a * x + b;
  const lamC = (Q[1] - P[1]) / (Q[0] - P[0]);
  const xs = lamC ** 2 - P[0] - Q[0], ys = lamC * (P[0] - xs) - P[1];
  const lamT = (3 * P[0] ** 2 + a) / (2 * P[1]);
  const xd = lamT ** 2 - 2 * P[0], yd = lamT * (P[0] - xd) - P[1];
  if (![lamC, xs, ys, lamT, xd, yd].every(Number.isInteger) || ys ** 2 !== f(xs) || yd ** 2 !== f(xd)) throw Error('ecm: the group-law example is not integral');
  let lo = -4, hi = -3;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (f(mid) < 0) lo = mid; else hi = mid; }
  const X = x => 186 + x * 36, Y = y => 158 - y * 17, xMax = 4.25;
  const upper = [];
  for (let i = 0; i <= 80; i++) { const x = hi + (xMax - hi) * (i / 80) ** 2; upper.push([x, Math.sqrt(Math.max(0, f(x)))]); }
  const curve = `M${[...upper].reverse().map(([x, y]) => `${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join(' L')} L${upper.slice(1).map(([x, y]) => `${X(x).toFixed(1)} ${Y(-y).toFixed(1)}`).join(' L')}`;
  const through = (pt, slope, x0, x1, o) => line(X(x0), Y(pt[1] + slope * (x0 - pt[0])), X(x1), Y(pt[1] + slope * (x1 - pt[0])), o);
  const dot = (pt, label, o, dx = 8, dy = -7) => [circle(X(pt[0]), Y(pt[1]), 4.5, o), text(X(pt[0]) + dx, Y(pt[1]) + dy, label, {...o, cls: 'an-t', anchor: dx < 0 ? 'end' : 'start'})];
  const sgn = v => (v < 0 ? `− ${-v}` : `+ ${v}`), n = v => (v < 0 ? `−${-v}` : String(v));
  const eq = `y² = x³ ${sgn(a)}x ${sgn(b)}`;

  const S = new Scene(680, 320);
  S.frame(`椭圆曲线：满足 ${eq} 的点 (x, y)，再加上一个“无穷远点”O。P = (${P}) 和 Q = (${Q}) 都在曲线上。`,
    `An elliptic curve: the points (x, y) with ${eq}, together with one extra point O “at infinity”. P = (${P.join(', ')}) and Q = (${Q.join(', ')}) lie on it.`);
  S.add(
    line(X(-3.8), Y(0), X(4.4), Y(0), {cls: 'dash'}), line(X(0), Y(8), X(0), Y(-8), {cls: 'dash'}),
    path(curve, {cls: 'accent'}),
    dot(P, 'P'), dot(Q, 'Q'),
    text(380, 34, `E: ${eq}`, {cls: 'an-b', anchor: 'start'}),
    text(380, 58, `P = (${P.join(', ')}),  Q = (${Q.join(', ')})`, {cls: 'an-m', anchor: 'start'}),
  );
  const f1 = S.frame(`求 P + Q：过 P、Q 作直线，斜率 λ = (${Q[1]} − ${P[1]})/(${Q[0]} − ${P[0]}) = ${lamC}。`,
    `To add P and Q, draw the line through them. Its slope is λ = (${Q[1]} − ${P[1]})/(${Q[0]} − ${P[0]}) = ${lamC}.`);
  const f2 = S.frame(`直线与三次曲线交于三点。第三个交点 R 的横坐标是 λ² − x₁ − x₂ = ${n(xs)}，即 R = (${n(xs)}, ${n(-ys)})。`,
    `A line meets a cubic in three points. The third one, R, has x = λ² − x₁ − x₂ = ${n(xs)}: R = (${n(xs)}, ${n(-ys)}).`);
  const f3 = S.frame(`把 R 关于 x 轴翻折，就得到和：P + Q = (${n(xs)}, ${n(ys)})。`,
    `Reflect R in the x-axis to get the sum: P + Q = (${n(xs)}, ${n(ys)}).`);
  const f4 = S.frame(`求 2P：改用 P 处的切线，斜率 λ = (3x₁² + a)/(2y₁) = (${3 * P[0] ** 2} ${sgn(a)})/${2 * P[1]} = ${n(lamT)}。它再交曲线于 (${n(xd)}, ${n(-yd)})，翻折得 2P = (${n(xd)}, ${n(yd)})。`,
    `To double P, use the tangent at P: λ = (3x₁² + a)/(2y₁) = (${3 * P[0] ** 2} ${sgn(a)})/${2 * P[1]} = ${n(lamT)}. It meets the curve again at (${n(xd)}, ${n(-yd)}); reflecting gives 2P = (${n(xd)}, ${n(yd)}).`);
  const f5 = S.frame(`P 与它的镜像 −P = (${P[0]}, ${n(-P[1])}) 横坐标相同，连线是竖直线，没有斜率：公式要除以 x₂ − x₁ = 0。规定这时的和是 O，它是这个群的单位元。`,
    `P and its mirror image −P = (${P[0]}, ${n(-P[1])}) have the same x. The line through them is vertical and has no slope: the formula would divide by x₂ − x₁ = 0. The sum is defined to be O, the identity of the group.`);
  const f6 = S.frame('每做一次加法就要做一次除法。在 𝔽ₚ 上公式不变，除法换成求模逆；“除数为 0”正是到达 O 的标志。椭圆曲线法靠的就是这一点。',
    'Every addition costs one division. Over 𝔽ₚ the formulas are the same, with division replaced by a modular inverse — and a zero divisor is exactly how a computation notices that it has reached O. The elliptic curve method is built on this.');
  S.add(
    through(P, lamC, -3.7, 4.2, {a: f1, z: f3, draw: true, cls: 'warn'}),
    dot([xs, -ys], 'R', {a: f2, z: f3}, 8, 16),
    line(X(xs), Y(-ys), X(xs), Y(ys), {a: f3, z: f3, cls: 'dash'}),
    dot([xs, ys], 'P + Q', {a: f3, z: f3, cls: 'warn'}, 8, -8),
    through(P, lamT, -2.6, 3.6, {a: f4, z: f4, draw: true, cls: 'warn'}),
    circle(X(xd), Y(-yd), 3.5, {a: f4, z: f4, cls: 'ghost'}),
    line(X(xd), Y(-yd), X(xd), Y(yd), {a: f4, z: f4, cls: 'dash'}),
    dot([xd, yd], '2P', {a: f4, z: f4, cls: 'warn'}, 8, 14),
    line(X(P[0]), Y(7.6), X(P[0]), Y(-7.6), {a: f5, draw: true, cls: 'warn'}),
    dot([P[0], -P[1]], '−P', {a: f5}, 8, 14),
    text(X(P[0]) + 8, Y(7.2), T('通向 O', 'towards O'), {cls: 'an-l', anchor: 'start', a: f5}),
    text(380, 92, T(`弦：λ = (y₂ − y₁)/(x₂ − x₁) = ${lamC}`, `chord:  λ = (y₂ − y₁)/(x₂ − x₁) = ${lamC}`), {cls: 'an-m', anchor: 'start', a: f1, h: f1}),
    text(380, 114, `x₃ = λ² − x₁ − x₂ = ${n(xs)}`, {cls: 'an-m', anchor: 'start', a: f2, h: f2}),
    text(380, 136, `y₃ = λ(x₁ − x₃) − y₁ = ${n(ys)}`, {cls: 'an-m', anchor: 'start', a: f3, h: f3}),
    text(380, 158, `P + Q = (${n(xs)}, ${n(ys)})`, {anchor: 'start', a: f3}),
    text(380, 192, T(`切线：λ = (3x₁² + a)/(2y₁) = ${n(lamT)}`, `tangent:  λ = (3x₁² + a)/(2y₁) = ${n(lamT)}`), {cls: 'an-m', anchor: 'start', a: f4, h: f4}),
    text(380, 214, `2P = (${n(xd)}, ${n(yd)})`, {anchor: 'start', a: f4}),
    text(380, 248, T('竖直线：x₂ − x₁ = 0，无斜率', 'vertical:  x₂ − x₁ = 0, no slope'), {cls: 'an-m', anchor: 'start', a: f5, h: f5}),
    text(380, 270, 'P + (−P) = O', {anchor: 'start', a: f5}),
    box(380, 284, 280, 30, T('一次加法 = 一次除法', 'one addition = one division'), '', {cls: 'accent', a: f6}),
  );
  return S.done({
    input: `E: ${eq},  P = (${P.join(', ')}),  Q = (${Q.join(', ')})`,
    title: T('一、点的加法：弦与切线', '1. Adding points: chord and tangent'),
    lead: T(
      '椭圆曲线上的点可以相加，全体点构成一个交换群。加法由几何定义：过两点作直线，取第三个交点再翻折。写成公式就是求一个斜率 λ，而求 λ 要做一次除法。',
      'Points of an elliptic curve can be added, and under this addition they form a commutative group. The rule is geometric: draw the line through two points, take the third intersection, and reflect it. In formulas it is one slope λ — and computing λ takes one division.'),
  });
}

/* ---- scene 2: one curve modulo N and its two shadows ---- */

const N = 2047n, B = 1n, BASE = [0n, 1n], MULS = [2, 2, 3, 5], M = MULS.reduce((u, v) => u * v, 1);

function oneCurve() {
  const a = 2n, [[p], [q]] = factor(N);
  const {ops, g} = ecStage1(N, a, BASE, MULS), last = ops[ops.length - 1];
  if (g === 1n || g === N) throw Error('ecm: the demo curve does not split N');
  const [hit, other] = g === p ? [p, q] : [q, p];
  const pts = ecPoints(a, B, hit), ordHit = ecOrder(BASE, a, hit), ordOther = ecOrder(BASE, a, other);
  const shadow = (k, m) => { let R = null; for (let i = 0; i < k; i++) R = ecAdd(R, BASE, a, m).pt; return R; };
  const eq = `y² = x³ + ${a}x + ${B}`, cellSize = 207 / Number(hit);
  const gx = v => 30 + (Number(v) + 0.5) * cellSize, gy = v => 290 - (Number(v) + 0.5) * cellSize;
  const O = [262, 96];
  const at = k => { const pt = shadow(k, hit); return pt ? [gx(pt[0]), gy(pt[1])] : O; };

  const S = new Scene(680, 316);
  S.frame(`输入只有 N = ${N}。取曲线 E: ${eq} 和点 P = (${BASE.join(', ')})，所有运算都模 N。目标：算出 ${M}·P，其中 ${M} = 2²·3·5 是不超过 B₁ = 5 的素数幂之积。`,
    `The only input is N = ${N}. Take the curve E: ${eq} and the point P = (${BASE.join(', ')}), with all arithmetic modulo N. Goal: compute ${M}·P, where ${M} = 2²·3·5 is the product of the prime powers up to B₁ = 5.`);
  S.add(
    text(20, 26, `N = ${N}`, {cls: 'an-b', anchor: 'start'}),
    text(128, 26, `E: ${eq}  (mod N)`, {cls: 'an-m', anchor: 'start'}),
    text(400, 26, `P = (${BASE.join(', ')})`, {cls: 'an-m', anchor: 'start'}),
    text(660, 26, `M = ${M} = 2²·3·5`, {cls: 'an-m', anchor: 'end'}),
  );
  const f1 = S.frame(`算法看不到的事实：N = ${hit} × ${other}。把同一个方程模 ${hit} 来看，是 𝔽${hit === 23n ? '₂₃' : ''} 上的一条曲线，共 ${pts.length + 1} 个点（含 O），P 的阶是 ${ordHit}；模 ${other} 来看，P 的阶是 ${ordOther} = ${factorText(factor(ordOther))}。模 N 的每一步运算，同时推动这两个“影子”。`,
    `What the algorithm cannot see: N = ${hit} × ${other}. Read modulo ${hit}, the same equation is a curve with ${pts.length + 1} points (counting O), on which P has order ${ordHit}; read modulo ${other}, P has order ${ordOther} = ${factorText(factor(ordOther))}. Every operation modulo N moves both of these shadows at once.`);
  S.add(
    text(30, 62, T(`影子：E(𝔽ₚ)，p = ${hit}`, `shadow: E(𝔽ₚ), p = ${hit}`), {cls: 'an-l', anchor: 'start', a: f1}),
    rect(30, 83, 207, 207, {cls: 'ghost', rx: 2, a: f1}),
    text(30, 304, '0', {cls: 'an-xs', a: f1}), text(237, 304, String(hit - 1n), {cls: 'an-xs', a: f1}), text(133, 304, 'x', {cls: 'an-xs', a: f1}),
    pts.map(pt => circle(gx(pt[0]), gy(pt[1]), 2.4, {cls: 'ghost', a: f1})),
  );
  const orbit = new Map();
  for (let k = 1; k < Number(ordHit); k++) orbit.set(k, shadow(k, hit));
  const visited = new Set([1, ...ops.flatMap(op => [op.u, op.v, op.u + op.v])].map(k => k % Number(ordHit)));
  orbit.forEach((pt, k) => {
    S.add(circle(gx(pt[0]), gy(pt[1]), 3.8, {a: f1}));
    if (visited.has(k)) S.add(k === 1 ? text(gx(pt[0]) - 9, gy(pt[1]) + 4, name(k), {cls: 'an-xs', anchor: 'end', a: f1}) : text(gx(pt[0]) + 7, gy(pt[1]) - 6, name(k), {cls: 'an-xs', anchor: 'start', a: f1}));
  });
  const cols = [
    {w: 66, label: T('运算', 'step')}, {w: 46, label: 'd'}, {w: 50, label: 'gcd(d, N)'},
    {w: 96, label: T('结果 mod N', 'result mod N')}, {w: 62, label: `mod ${hit}`}, {w: 62, label: `mod ${other}`},
  ];
  const frames = ops.map(op => {
    const label = op.dbl ? `2·${name(op.u)}` : `${name(op.u)} + ${name(op.v)}`, res = op.u + op.v;
    return op.pt
      ? S.frame(`${label}：斜率的分母 d = ${op.den}，gcd(d, N) = 1，模 N 可逆。得到 ${name(res)} = ${show(op.pt)}。`,
        `${label}: the slope has denominator d = ${op.den}, and gcd(d, N) = 1, so 1/d exists modulo N. Result: ${name(res)} = ${show(op.pt)}.`)
      : S.frame(`${label}：分母 d = x(${name(op.v)}) − x(${name(op.u)}) mod N = ${op.den}，而 gcd(d, N) = ${op.g}。d 模 N 不可逆，这一步算不下去。`,
        `${label}: the denominator is d = x(${name(op.v)}) − x(${name(op.u)}) mod N = ${op.den}, and gcd(d, N) = ${op.g}. d has no inverse modulo N; the step cannot be carried out.`);
  });
  const fail = frames[frames.length - 1];
  S.add(table(292, 50, cols, ops.map((op, i) => ({
    cells: [op.dbl ? `2·${name(op.u)}` : `${name(op.u)} + ${name(op.v)}`, String(op.den), String(op.g), op.pt ? show(op.pt) : '—', show(shadow(op.u + op.v, hit)), show(shadow(op.u + op.v, other))],
    a: frames[i], h: frames[i], s: op.pt ? null : {[fail]: 'hit'},
  })), {rowH: 24, a: f1}));
  const su = shadow(last.u, hit), sv = shadow(last.v, hit);
  const fWhy = S.frame(`原因：模 ${hit} 时 ${name(last.u)} ≡ ${show(su)}、${name(last.v)} ≡ ${show(sv)} 互为镜像，和是 E(𝔽ₚ) 的 O——${last.u + last.v} 是 P 的阶 ${ordHit} 的倍数。模 ${other} 时两点横坐标不同，所以 d 不被 ${other} 整除。`,
    `Why: modulo ${hit}, ${name(last.u)} ≡ ${show(su)} and ${name(last.v)} ≡ ${show(sv)} are mirror images, so their sum is O on E(𝔽ₚ) — ${last.u + last.v} is a multiple of the order ${ordHit} of P. Modulo ${other} the two points have different x, so d is not divisible by ${other}.`);
  const fEnd = S.frame(`于是 gcd(d, N) = ${g} 就是一个真因子：${N} = ${g} × ${N / g}。只用了一条曲线上的 ${ops.length} 次点加法，全程没有用到 p。`,
    `So gcd(d, N) = ${g} is a proper factor: ${N} = ${g} × ${N / g}. It took ${ops.length} point additions on one curve, and p was never used.`);
  const top = 72 + ops.length * 24 + 26;
  S.add(
    node(O[0], O[1], 12, 'O', {a: f1, s: {[fail]: 'hit'}}),
    text(O[0], O[1] - 18, T('无穷远点', 'infinity'), {cls: 'an-xs', a: f1}),
    mover(RING, [[f1, at(1)], ...ops.map((op, i) => [frames[i], at(op.u + op.v)])], {a: f1, cls: 'warn'}),
    text(292, top, `d = ${last.den} = ${factorText(factor(last.den))}`, {cls: 'an-m', anchor: 'start', a: fWhy}),
    text(292, top + 22, `d mod ${hit} = ${last.den % hit}`, {cls: 'an-m', anchor: 'start', a: fWhy, h: fWhy}),
    text(480, top + 22, `d mod ${other} = ${last.den % other}`, {cls: 'an-m', anchor: 'start', a: fWhy}),
    box(292, top + 38, 382, 44, `gcd(${last.den}, ${N}) = ${g}`, `${N} = ${g} × ${N / g}`, {cls: 'accent', a: fEnd}),
  );
  return S.done({
    input: `N = ${N},  E: ${eq},  P = (${BASE.join(', ')}),  B₁ = 5`,
    title: T('二、模 N 算一次，两个影子同时走', '2. One computation modulo N, two shadows'),
    lead: T(
      `p 是未知的，所以椭圆曲线法从不“模 p”计算，它把弦切公式原样搬到模 N 上。按中国剩余定理，模 N = p·q 的一个数等同于一对数（模 p 的值，模 q 的值），因此同一串运算同时推动两个影子点：一个在 E(𝔽ₚ) 上，一个在 E(𝔽_q) 上。若 E(𝔽ₚ) 上的影子先到达 O，下一个斜率的分母就被 p 整除而不被 q 整除：模逆不存在，而 gcd(分母, N) = p。`,
      'The prime p is unknown, so the method never computes modulo p. It runs the chord-and-tangent formulas modulo N. By the Chinese remainder theorem a number modulo N = p·q is a pair (its value mod p, its value mod q), so one chain of operations moves two shadow points at once: one on E(𝔽ₚ), one on E(𝔽_q). If the shadow on E(𝔽ₚ) reaches O first, the next slope has a denominator divisible by p but not by q: the modular inverse does not exist, and gcd(denominator, N) = p.'),
  });
}

/* ---- scene 3: every curve draws a new group order ---- */

function manyCurves() {
  const [[p], [q]] = factor(N), pn = Number(p), width = 2 * Math.sqrt(pn);
  const curves = [];
  for (let a = 1n; curves.length < 12; a++) {
    if (gcd(4n * a ** 3n + 27n * B * B, N) !== 1n) continue;
    curves.push({a, size: BigInt(ecPoints(a, B, p).length + 1), ord: ecOrder(BASE, a, p), g: ecStage1(N, a, BASE, MULS).g});
  }
  const lo = Math.floor(pn + 1 - width), hi = Math.ceil(pn + 1 + width), X = v => 50 + (v - lo) * 580 / (hi - lo), axis = 112;
  const outcome = c => (c.g === 1n ? T('没有因子', 'no factor') : c.g === N ? 'gcd = N' : `gcd = ${c.g}  ✓`);
  const won = c => c.g !== 1n && c.g !== N;
  const fixed = factor(p - 1n), smooth = n => factor(n).every(([r]) => r <= 5n);

  const S = new Scene(680, 322);
  S.frame(`p − 1 法只有一个群可用：(ℤ/pℤ)*，阶是 p − 1 = ${p - 1n} = ${factorText(fixed)}。取 B₁ = 5 时 M = ${M} 不是 ${p - 1n} 的倍数，而这个阶换不了。`,
    `The p − 1 method has a single group to work with, (ℤ/pℤ)*, of order p − 1 = ${p - 1n} = ${factorText(fixed)}. With B₁ = 5 the exponent M = ${M} is not a multiple of ${p - 1n}, and that order cannot be changed.`);
  S.add(line(X(lo), axis, X(hi), axis));
  for (let v = lo; v <= hi; v++) S.add(line(X(v), axis, X(v), axis + 4), text(X(v), axis + 16, String(v), {cls: 'an-xs'}));
  S.add(
    line(X(pn - 1), axis + 22, X(pn - 1), axis + 30, {cls: 'warn'}),
    text(X(pn - 1), axis + 44, `p − 1 = ${p - 1n} = ${factorText(fixed)}`, {cls: 'an-l'}),
    text(20, 22, `p = ${p}`, {cls: 'an-b', anchor: 'start'}),
  );
  const f1 = S.frame(`椭圆曲线的群阶由 Hasse 定理限制在 p + 1 ± 2√p 之内，对 p = ${p} 就是 ${Math.ceil(pn + 1 - width)} 到 ${Math.floor(pn + 1 + width)}；不同的曲线给出不同的阶。`,
    `For an elliptic curve, Hasse's theorem puts the group order within 2√p of p + 1 — for p = ${p}, between ${Math.ceil(pn + 1 - width)} and ${Math.floor(pn + 1 + width)} — and different curves have different orders.`);
  S.add(
    rect(X(pn + 1 - width), axis - 9, X(pn + 1 + width) - X(pn + 1 - width), 18, {cls: 'band', rx: 3, a: f1}),
    text(100, 22, T('Hasse 区间：|#E(𝔽ₚ) − (p + 1)| ≤ 2√p', 'Hasse interval: |#E(𝔽ₚ) − (p + 1)| ≤ 2√p'), {cls: 'an-s', anchor: 'start', a: f1}),
  );
  const groups = [[0, 1], [1, 2], [2, 4], [4, 8], [8, 12]];
  const starts = groups.map(([from, to]) => {
    const part = curves.slice(from, to), c = part[0];
    if (part.length === 1) {
      return c.g === 1n
        ? S.frame(`曲线 a = ${c.a}（y² = x³ + ${c.a}x + ${B}，P = (0, 1)）：#E = ${fact(c.size)}，P 的阶是 ${c.ord}。${smooth(c.ord) ? '' : `素因子 ${factor(c.ord).at(-1)[0]} 超过 B₁ = 5，`}${M}·P 仍是普通点，每个 gcd 都是 1：这条曲线没有结果。`,
          `Curve a = ${c.a} (y² = x³ + ${c.a}x + ${B}, P = (0, 1)): #E = ${fact(c.size)} and P has order ${c.ord}. ${smooth(c.ord) ? '' : `The prime ${factor(c.ord).at(-1)[0]} exceeds B₁ = 5, so `}${M}·P is an ordinary point and every gcd is 1: nothing is learned from this curve.`)
        : S.frame(`换一条曲线，a = ${c.a}：#E = ${c.size} = ${factorText(factor(c.size))}，P 的阶是 ${c.ord}${M % Number(c.ord) === 0 ? `，整除 ${M}` : ''}。这一次求逆失败，得到 ${outcome(c).replace('  ✓', '')}。`,
          `Change the curve, a = ${c.a}: #E = ${c.size} = ${factorText(factor(c.size))} and P has order ${c.ord}${M % Number(c.ord) === 0 ? `, which divides ${M}` : ''}. This time an inversion fails and gives ${outcome(c).replace('  ✓', '')}.`);
    }
    const wins = part.filter(won).map(k => k.a).join(', ');
    return S.frame(`曲线 a = ${part[0].a}…${part.at(-1).a}：群阶 ${part.map(k => k.size).join('、')}。${wins ? `a = ${wins} 找到了因子。` : '都没有结果。'}`,
      `Curves a = ${part[0].a}…${part.at(-1).a}: orders ${part.map(k => k.size).join(', ')}. ${wins ? `A factor is found for a = ${wins}.` : 'None of them gives a factor.'}`);
  });
  const stack = new Map(), cols = [{w: 34, label: 'a'}, {w: 100, label: '#E(𝔽ₚ)'}, {w: 66, label: T('P 的阶', 'ord P')}, {w: 100, label: T(`${M}·P 的结果`, `outcome of ${M}·P`)}];
  const frameOf = i => starts[groups.findIndex(([from, to]) => i >= from && i < to)];
  curves.forEach((c, i) => {
    const level = stack.get(c.size) || 0, at = frameOf(i);
    stack.set(c.size, level + 1);
    S.add(node(X(Number(c.size)), axis - 22 - level * 21, 9.5, String(c.a), {a: at, cls: won(c) ? 'accent' : '', tcls: 'an-xs'}));
  });
  const rowsOf = (from, to) => curves.slice(from, to).map((c, i) => ({
    cells: [String(c.a), fact(c.size), String(c.ord), outcome(c)], a: frameOf(from + i), s: won(c) ? {[frameOf(from + i)]: 'ok'} : null,
  }));
  S.add(table(30, 162, cols, rowsOf(0, 6), {rowH: 21, a: starts[0]}), table(350, 162, cols, rowsOf(6, 12), {rowH: 21, a: starts[3]}));
  const wins = curves.filter(won).length, both = curves.filter(c => c.g === N).length;
  const fin = S.frame(`${curves.length} 条曲线里有 ${wins} 条给出因子。只要途中算到的某个倍数模 ${p} 为 O 而模 ${q} 不是，因子就出现；P 的阶整除 M 时这一定发生。${both ? 'gcd = N 表示两个影子在同一步到达 O，没有信息，换下一条。' : ''}真实大小的 p 上，光滑的阶稀少得多，但做法相同：一条不行就换一条。`,
    `${wins} of the ${curves.length} curves give a factor. One appears whenever some multiple computed along the way is O modulo ${p} but not modulo ${q}; this is guaranteed when the order of P divides M. ${both ? 'gcd = N means both shadows reached O in the same step — no information, take the next curve. ' : ''}For a p of real size, smooth orders are far rarer, but the recipe is the same: if one curve fails, draw another.`);
  S.add(text(660, 22, T(`${curves.length} 条曲线中 ${wins} 条成功`, `${wins} of ${curves.length} curves succeed`), {cls: 'an-ok', anchor: 'end', a: fin}));
  return S.done({
    input: `N = ${N},  y² = x³ + a·x + ${B},  P = (0, 1),  a = 1…${curves.at(-1).a},  B₁ = 5`,
    title: T('三、换曲线 = 重新抽一个群阶', '3. A new curve is a new draw of the group order'),
    lead: T(
      '第一阶段成功的条件是：P 在 E(𝔽ₚ) 中的阶整除 M，也就是这个阶只含不超过 B₁ 的素数幂。p − 1 法只有 p − 1 这一个阶可碰运气；椭圆曲线法每换一条曲线，就在 Hasse 区间里换一个阶。期望要试的曲线数，大约是“p 附近的整数是 B₁-光滑数”的概率的倒数。',
      'Stage 1 succeeds when the order of P in E(𝔽ₚ) divides M, that is, when this order is built from prime powers up to B₁. The p − 1 method has the single order p − 1 to be lucky with; the elliptic curve method gets a different order in the Hasse interval with every curve. The expected number of curves is roughly the reciprocal of the probability that an integer near p is B₁-smooth.'),
  });
}

export const ecm = {ecm: () => [groupLaw(), oneCurve(), manyCurves()]};
