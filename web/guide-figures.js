// Static figures for the "In Depth" sections of the algorithm pages (the `explain` field of a guide).
// Each figure is a pure function returning an SVG string. Every number it shows is computed here,
// on a small example, and each fact the picture relies on is asserted, so a changed parameter
// cannot silently draw a wrong picture. Prose in content/ only names the inputs; the computed
// numbers are stated in the figure notes below. Notes may contain $formulas$ (see inlineHTML).
import {escapeHTML as e, inlineHTML} from './lib.js';
import {tr} from './i18n.js';

/* ---------------------------------------------------------------- small helpers */

const cache = new Map();
const memo = (key, compute) => { if (!cache.has(key)) cache.set(key, compute()); return cache.get(key); };
const need = (ok, message) => { if (!ok) throw new Error(`guide figure: ${message}`); };

const SUP = {'0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻'};
const sup = value => [...String(value)].map(c => SUP[c] ?? c).join('');
const num = value => Number(value).toLocaleString('en-US');
const round = (value, digits = 1) => { const k = 10 ** digits; return Math.round(value * k) / k; };
/** A count with two significant digits when it is large, one decimal when it is small. */
const approx = value => (value >= 100 ? num(Number(value.toPrecision(2))) : value >= 10 ? String(Math.round(value)) : String(round(value)));

function primesUpTo(limit) {
  const composite = new Uint8Array(limit + 1), out = [];
  for (let i = 2; i <= limit; i++) {
    if (composite[i]) continue;
    out.push(i);
    for (let j = i * i; j <= limit; j += i) composite[j] = 1;
  }
  return out;
}
const isPrime = n => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
/** Prime factorization of a number below 2^53 as [[prime, exponent], …]. */
function factorize(n) {
  const out = [];
  for (let q = 2; q * q <= n; q++) {
    if (n % q) continue;
    let exponent = 0;
    while (n % q === 0) { n /= q; exponent++; }
    out.push([q, exponent]);
  }
  if (n > 1) out.push([n, 1]);
  return out;
}
const factorText = n => factorize(n).map(([q, k]) => `${q}${k > 1 ? sup(k) : ''}`).join('·');
const largestPrimePower = n => Math.max(1, ...factorize(n).map(([q, k]) => q ** k));
/** log₂ lcm(1, …, B): the number of ladder steps of a stage 1 with bound B. */
const ladderBits = B => primesUpTo(B).reduce((sum, q) => sum + Math.floor(Math.log(B) / Math.log(q) + 1e-9) * Math.log2(q), 0);

/* ---------------------------------------------------------------- drawing */

const px = value => round(value, 1);
const text = (x, y, content, cls = 'gf-s', anchor = 'middle') => `<text x="${px(x)}" y="${px(y)}" class="${cls}" text-anchor="${anchor}">${e(content)}</text>`;
const line = (x1, y1, x2, y2, cls = 'gf-axis') => `<line x1="${px(x1)}" y1="${px(y1)}" x2="${px(x2)}" y2="${px(y2)}" class="${cls}"/>`;
const rect = (x, y, w, h, cls = 'gf-bar') => `<rect x="${px(x)}" y="${px(y)}" width="${px(Math.max(w, 0))}" height="${px(Math.max(h, 0))}" class="${cls}"/>`;
const dot = (x, y, cls = 'gf-dot', r = 4) => `<circle cx="${px(x)}" cy="${px(y)}" r="${r}" class="${cls}"/>`;
const polyline = (points, cls) => `<polyline points="${points.map(([x, y]) => `${px(x)},${px(y)}`).join(' ')}" class="gf-line ${cls}"/>`;
const linear = (d0, d1, r0, r1) => value => r0 + (value - d0) / (d1 - d0) * (r1 - r0);
const logScale = (d0, d1, r0, r1) => value => r0 + (Math.log(value) - Math.log(d0)) / (Math.log(d1) - Math.log(d0)) * (r1 - r0);
const power10 = k => (k < 4 ? num(10 ** k) : `10${sup(k)}`);
/** A straight arrow with a drawn head (no marker ids, so several figures can share a page). */
function arrow(x1, y1, x2, y2, cls = 'gf-arrow') {
  const length = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / length, uy = (y2 - y1) / length, size = 7;
  const bx = x2 - ux * size, by = y2 - uy * size;
  return `${line(x1, y1, bx, by, cls)}<polygon points="${px(x2)},${px(y2)} ${px(bx - uy * size * 0.45)},${px(by + ux * size * 0.45)} ${px(bx + uy * size * 0.45)},${px(by - ux * size * 0.45)}" class="gf-head"/>`;
}
/** A box with one or two centred lines of text. */
const box = (x, y, w, h, first, second = '', cls = '') => `<rect x="${px(x)}" y="${px(y)}" width="${w}" height="${h}" rx="7" class="gf-cell ${cls}"/>${text(x + w / 2, second ? y + h / 2 - 4 : y + h / 2 + 4, first, 'gf-b')}${second ? text(x + w / 2, y + h / 2 + 14, second, 'gf-t') : ''}`;
const figure = (w, h, inner, title, note) => `<figure class="guide-figure"><p class="gf-title">${e(title)}</p><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${e(title)}">${inner}</svg><figcaption>${inlineHTML(note)}</figcaption></figure>`;

/* ---------------------------------------------------------------- elliptic curve method */

/** Orders of all nonsingular curves y² = x³ + ax + b over 𝔽_p (b fixed), by counting points. */
function curveOrders(p, b) {
  const chi = new Int8Array(p);
  for (let x = 1; x < p; x++) chi[(x * x) % p] = 1;
  for (let x = 1; x < p; x++) if (!chi[x]) chi[x] = -1;
  const out = [];
  for (let a = 0; a < p; a++) {
    if ((4 * (a * a % p) * a + 27 * b * b) % p === 0) continue;
    let order = p + 1;
    for (let x = 0; x < p; x++) order += chi[((x * x % p) * x + a * x + b) % p];
    out.push(order);
  }
  return out;
}

function ecmOrders() {
  const p = 1019, B1 = 32;
  const data = memo('ecm-orders', () => {
    const orders = curveOrders(p, 1);
    const lo = Math.ceil(p + 1 - 2 * Math.sqrt(p)), hi = Math.floor(p + 1 + 2 * Math.sqrt(p));
    const count = new Map();
    for (const order of orders) { need(order >= lo && order <= hi, 'order outside the Hasse interval'); count.set(order, (count.get(order) || 0) + 1); }
    const good = [...count.keys()].filter(order => largestPrimePower(order) <= B1).sort((u, v) => count.get(v) - count.get(u) || u - v);
    return {orders, lo, hi, count, good, goodCurves: good.reduce((sum, order) => sum + count.get(order), 0), top: Math.max(...count.values())};
  });
  const {orders, lo, hi, count, good, goodCurves, top} = data;
  need(isPrime(p) && largestPrimePower(p - 1) > B1, 'p − 1 must not be covered by B₁');
  need(good.length >= 3 && goodCurves > 0, 'no smooth orders');
  const W = 680, H = 262, left = 46, right = 660, base = 206, topY = 44;
  const x = linear(lo - 0.5, hi + 0.5, left, right), y = linear(0, Math.ceil(top / 10) * 10, base, topY), bar = (right - left) / (hi - lo + 1);
  let inner = '';
  for (let tick = 0; tick <= Math.ceil(top / 10) * 10; tick += 10) inner += line(left, y(tick), right, y(tick), tick ? 'gf-grid' : 'gf-axis') + text(left - 8, y(tick) + 4, tick, 'gf-s', 'end');
  for (const [order, c] of count) inner += rect(x(order) - bar / 2 + 0.6, y(c), bar - 1.2, base - y(c), `gf-bar${good.includes(order) ? ' ok' : ''}`);
  for (const tick of [lo, p + 1, hi]) inner += line(x(tick), base, x(tick), base + 5) + text(x(tick), base + 19, tick === p + 1 ? `p + 1 = ${tick}` : tick, 'gf-s');
  inner += text(x(lo) - 8, base + 34, 'p + 1 − 2√p', 'gf-xs', 'start') + text(x(hi) + 8, base + 34, 'p + 1 + 2√p', 'gf-xs', 'end') + text((left + right) / 2, base + 48, tr('群阶 #E(𝔽ₚ)', 'group order #E(𝔽ₚ)'), 'gf-s');
  // The single order available to the p − 1 method.
  inner += line(x(p - 1), topY - 14, x(p - 1), base, 'gf-mark') + text(x(p - 1) + 7, topY - 18, `p − 1 = ${p - 1} = ${factorText(p - 1)}`, 'gf-hit', 'start');
  inner += rect(left + 8, 12, 11, 11, 'gf-bar ok') + text(left + 25, 22, tr(`阶整除 lcm(1, …, ${B1})`, `order divides lcm(1, …, ${B1})`), 'gf-t', 'start')
    + rect(left + 8, 29, 11, 11, 'gf-bar') + text(left + 25, 39, tr('其余的阶', 'other orders'), 'gf-t', 'start');
  inner += text(14, (base + topY) / 2, tr('曲线条数', 'curves'), 'gf-s gf-rot');
  const samples = good.slice(0, 3).sort((u, v) => u - v).map(order => `${order} = ${factorText(order)}`);
  const note = tr(
    `模 p = ${p} 的全部 ${num(orders.length)} 条非奇异曲线 y² = x³ + ax + 1，按群阶计数。其中 ${goodCurves} 条（青绿）的阶整除 lcm(1, …, ${B1})，例如 ${samples.join('、')}；在这些曲线上，B₁ = ${B1} 的第一阶段必然找到 p。p − 1 法只有 ${p - 1} = ${factorText(p - 1)} 这一个阶可用，需要 B₁ ≥ ${largestPrimePower(p - 1)}。`,
    `All ${num(orders.length)} nonsingular curves y² = x³ + ax + 1 modulo p = ${p}, counted by group order. ${goodCurves} of them (teal) have an order that divides lcm(1, …, ${B1}), for example ${samples.join(', ')}; on those curves stage 1 with B₁ = ${B1} is certain to find p. The p − 1 method has the single order ${p - 1} = ${factorText(p - 1)} and needs B₁ ≥ ${largestPrimePower(p - 1)}.`);
  return figure(W, H, inner, tr(`换曲线就是换群阶：p = ${p} 时各群阶出现的次数`, `A new curve is a new group order: how often each order occurs for p = ${p}`), note);
}

/**
 * For every integer of the Hasse interval of p: is it built from prime powers ≤ B (stage 1), or
 * from such prime powers and one further prime in (B, ratio·B] (stage 2)? Exact counts.
 */
function hasseSmoothCounts(p, bounds, ratio) {
  const lo = Math.ceil(p + 1 - 2 * Math.sqrt(p)), hi = Math.floor(p + 1 + 2 * Math.sqrt(p)), length = hi - lo + 1;
  const rest = new Float64Array(length), first = new Float64Array(length), second = new Float64Array(length), single = new Uint8Array(length);
  for (let i = 0; i < length; i++) rest[i] = lo + i;
  // first / second: the two largest prime-power parts; single: the largest one is a prime to the first power.
  const push = (i, part, isPrimeItself) => {
    if (part > first[i]) { second[i] = first[i]; first[i] = part; single[i] = isPrimeItself ? 1 : 0; } else if (part > second[i]) second[i] = part;
  };
  for (const q of primesUpTo(Math.floor(Math.sqrt(hi)) + 1)) {
    for (let i = (q - (lo % q)) % q; i < length; i += q) {
      let part = 1, exponent = 0;
      while (rest[i] % q === 0) { rest[i] /= q; part *= q; exponent++; }
      push(i, part, exponent === 1);
    }
  }
  for (let i = 0; i < length; i++) if (rest[i] > 1) push(i, rest[i], true);
  return {length, rows: bounds.map(B => {
    let stage1 = 0, stage2 = 0;
    for (let i = 0; i < length; i++) {
      if (first[i] <= B) stage1++;
      else if (second[i] <= B && single[i] && first[i] <= ratio * B) stage2++;
    }
    return {B, stage1, stage2, bits: ladderBits(B)};
  })};
}

const ECM_P = 1000000007, ECM_RATIO = 100;
const ECM_BOUNDS = [60, 80, 100, 130, 170, 220, 300, 400, 500, 700, 1000, 1400, 2000, 3000, 4000, 6000, 10000];
const ecmCounts = () => memo('ecm-counts', () => {
  need(isPrime(ECM_P), 'the prime of the trade-off figure');
  const counts = hasseSmoothCounts(ECM_P, ECM_BOUNDS, ECM_RATIO);
  for (const row of counts.rows) need(row.stage1 >= 5, `too few smooth orders at B₁ = ${row.B}`);
  return counts;
});

function ecmTradeoff() {
  const {length, rows} = ecmCounts();
  const points = rows.map(row => ({B: row.B, curves: length / row.stage1, steps: row.bits, work: row.bits * length / row.stage1}));
  const best = points.reduce((u, v) => (v.work < u.work ? v : u));
  need(best !== points[0] && best !== points.at(-1), 'the minimum must lie inside the plotted range');
  const small = points.find(point => point.B === 100);
  const W = 680, H = 318, left = 56, right = 560, base = 262, topY = 22;
  const x = logScale(points[0].B, points.at(-1).B, left, right), y = logScale(1, 1e6, base, topY);
  let inner = '';
  for (let k = 0; k <= 6; k++) inner += line(left, y(10 ** k), right, y(10 ** k), k ? 'gf-grid' : 'gf-axis') + text(left - 8, y(10 ** k) + 4, power10(k), 'gf-s', 'end');
  for (const tick of [100, 300, 1000, 3000, 10000]) inner += line(x(tick), base, x(tick), base + 5) + text(x(tick), base + 19, num(tick), 'gf-s');
  inner += text((left + right) / 2, base + 40, tr('第一阶段的界 B₁', 'stage 1 bound B₁'), 'gf-s');
  inner += polyline(points.map(point => [x(point.B), y(point.steps)]), 'c3')
    + polyline(points.map(point => [x(point.B), y(point.curves)]), 'c2')
    + polyline(points.map(point => [x(point.B), y(point.work)]), 'c1 thick');
  const last = points.at(-1);
  inner += text(right + 10, y(last.work) + 4, tr('总工作量', 'total work'), 'gf-ok', 'start')
    + text(right + 10, y(last.steps) + 4, tr('每条曲线的步数', 'steps per curve'), 'gf-t', 'start')
    + text(right + 10, y(last.curves) + 4, tr('期望曲线条数', 'curves needed'), 'gf-hit', 'start');
  inner += dot(x(best.B), y(best.work), 'gf-dot ok') + line(x(best.B), y(best.work) + 6, x(best.B), base, 'gf-mark ok')
    + text(x(best.B), y(best.work) - 12, tr(`最小值：B₁ = ${num(best.B)}`, `minimum at B₁ = ${num(best.B)}`), 'gf-ok');
  const note = tr(
    `p = ${num(ECM_P)}。对每个 B₁，在 p 的 Hasse 区间（${num(length)} 个整数）里精确数出素数幂因子都不超过 B₁ 的整数，以这个比例作为一条曲线成功的概率（把群阶看成区间里的随机整数，是启发式假设）；每条曲线的步数取 log₂ lcm(1, …, B₁)。乘积在 B₁ = ${num(best.B)} 附近最小：约 ${approx(best.curves)} 条曲线，每条 ${num(Math.round(best.steps))} 步。B₁ = 100 时总工作量是最小值的 ${round(small.work / best.work)} 倍。这个 p 的 p − 1 = ${factorText(ECM_P - 1)}，p − 1 法对它无能为力。`,
    `p = ${num(ECM_P)}. For each B₁, the integers of the Hasse interval of p (${num(length)} of them) whose prime-power factors are all at most B₁ are counted exactly, and that fraction is taken as the chance of one curve (treating the group order as a random integer of the interval is a heuristic); the steps per curve are log₂ lcm(1, …, B₁). The product is smallest near B₁ = ${num(best.B)}: about ${approx(best.curves)} curves of ${num(Math.round(best.steps))} steps each. At B₁ = 100 the total is ${round(small.work / best.work)} times the minimum. For this prime p − 1 = ${factorText(ECM_P - 1)}, so the p − 1 method cannot find it at all.`);
  return figure(W, H, inner, tr('B₁ 的取舍：每条曲线的代价与成功率', 'Choosing B₁: the price of a curve against its chance'), note);
}

function ecmStage2() {
  const {length, rows} = ecmCounts();
  const picked = [100, 300, 1000, 3000].map(B => rows.find(row => row.B === B));
  need(picked.every(Boolean), 'stage 2 bounds missing');
  const W = 680, H = 232, left = 96, right = 600, topY = 34, rowH = 38;
  const x = logScale(1, 1e4, left, right);
  let inner = '';
  for (let k = 0; k <= 4; k++) inner += line(x(10 ** k), topY - 6, x(10 ** k), topY + rowH * picked.length, k ? 'gf-grid' : 'gf-axis') + text(x(10 ** k), topY + rowH * picked.length + 16, power10(k), 'gf-s');
  inner += text((left + right) / 2, topY + rowH * picked.length + 34, tr('期望曲线条数（对数刻度）', 'curves needed (log scale)'), 'gf-s');
  picked.forEach((row, i) => {
    const top = topY + i * rowH, one = length / row.stage1, two = length / (row.stage1 + row.stage2);
    need(two < one, 'stage 2 must help');
    inner += text(left - 10, top + 20, `B₁ = ${num(row.B)}`, 'gf-t', 'end')
      + rect(left, top + 2, x(one) - left, 12, 'gf-bar hit') + text(x(one) + 6, top + 12, approx(one), 'gf-hit', 'start')
      + rect(left, top + 17, x(two) - left, 12, 'gf-bar ok') + text(x(two) + 6, top + 28, approx(two), 'gf-ok', 'start');
  });
  inner += rect(left + 250, 6, 11, 11, 'gf-bar hit') + text(left + 267, 16, tr('只做第一阶段', 'stage 1 only'), 'gf-t', 'start')
    + rect(left + 370, 6, 11, 11, 'gf-bar ok') + text(left + 387, 16, tr(`加第二阶段，B₂ = ${ECM_RATIO}·B₁`, `with stage 2, B₂ = ${ECM_RATIO}·B₁`), 'gf-t', 'start');
  const note = tr(
    `同一个 p = ${num(ECM_P)}、同一种计数。第二阶段还接受“除一个落在 (B₁, B₂] 里的素数（一次幂）之外，其余素数幂都不超过 B₁”的群阶。B₁ 越小，增益越大。图中没有计入第二阶段自身的运算量。`,
    `Same prime p = ${num(ECM_P)} and the same exact count. Stage 2 also accepts an order whose prime powers are at most B₁ except for one further prime, to the first power, in (B₁, B₂]. The smaller B₁, the larger the gain. The work of stage 2 itself is not included.`);
  return figure(W, H, inner, tr('第二阶段：多容许一个大素数', 'Stage 2: one large prime is allowed'), note);
}

function ecmCostBySize() {
  const digits = [];
  for (let d = 5; d <= 70; d += 1) digits.push(d);
  const lnP = d => d * Math.LN10;
  const model = {trial: d => d, rho: d => d / 2, ecm: d => Math.sqrt(2 * lnP(d) * Math.log(lnP(d))) / Math.LN10};
  const cross = digits.find(d => model.ecm(d) < model.rho(d));
  need(cross > 5 && cross < 30, 'crossing of ρ and the elliptic curve method');
  const W = 680, H = 300, left = 56, right = 508, base = 246, topY = 20, top = 40;
  const x = linear(5, 70, left, right), y = linear(0, top, base, topY);
  let inner = '';
  for (let k = 0; k <= top; k += 10) inner += line(left, y(k), right, y(k), k ? 'gf-grid' : 'gf-axis') + text(left - 8, y(k) + 4, k ? `10${sup(k)}` : '1', 'gf-s', 'end');
  for (const tick of [10, 20, 30, 40, 50, 60, 70]) inner += line(x(tick), base, x(tick), base + 5) + text(x(tick), base + 19, tick, 'gf-s');
  inner += text((left + right) / 2, base + 40, tr('素因子 p 的十进制位数', 'decimal digits of the prime factor p'), 'gf-s');
  const curve = (f, cls) => polyline(digits.filter(d => f(d) <= top).map(d => [x(d), y(f(d))]), cls);
  inner += curve(model.trial, 'c3') + curve(model.rho, 'c2') + curve(model.ecm, 'c1 thick');
  inner += text(x(34), y(model.trial(34)) + 4, tr('试除：p', 'trial division: p'), 'gf-t', 'end')
    + text(x(60), y(model.rho(60)) - 8, tr('ρ：√p', 'ρ: √p'), 'gf-hit', 'end')
    + text(right + 10, y(model.ecm(70)) + 4, tr('椭圆曲线法', 'elliptic curves'), 'gf-ok', 'start')
    + text(right + 10, y(model.ecm(70)) + 19, 'exp(√(2 ln p · ln ln p))', 'gf-s', 'start');
  inner += dot(x(cross), y(model.ecm(cross)), 'gf-dot ok') + text(x(cross) + 8, y(model.ecm(cross)) + 16, tr(`${cross} 位处越过 ρ`, `passes ρ at ${cross} digits`), 'gf-ok', 'start');
  const note = tr(
    `只画各方法的领先项：试除 p，ρ 法 √p，椭圆曲线法 exp(√(2 ln p · ln ln p))。常数和一次运算的代价（取决于 N 的长度）都略去，所以这些曲线比较的是增长速度，不是运行时间。按这个模型，p 为 50 位时 ρ 的领先项是 10${sup(Math.round(model.rho(50)))}，椭圆曲线法是 10${sup(Math.round(model.ecm(50)))}。三条曲线都只与 p 有关。`,
    `Leading terms only: trial division p, the ρ method √p, the elliptic curve method exp(√(2 ln p · ln ln p)). Constants and the cost of one operation (which depends on the length of N) are left out, so the curves compare growth rates, not running times. In this model a 50-digit p gives 10${sup(Math.round(model.rho(50)))} for ρ and 10${sup(Math.round(model.ecm(50)))} for the elliptic curve method. All three depend on p alone.`);
  return figure(W, H, inner, tr('代价由因子 p 的大小决定，与 N 无关', 'The cost is set by the size of the factor p, not by N'), note);
}

/* ---------------------------------------------------------------- Pollard ρ */

const gcdBig = (a, b) => { a = a < 0n ? -a : a; while (b) [a, b] = [b, a % b]; return a; };
const powmod = (b, exponent, m) => { let result = 1n; b %= m; while (exponent) { if (exponent & 1n) result = result * b % m; b = b * b % m; exponent >>= 1n; } return result; };
/** Miller–Rabin with the first twelve primes as bases: a proof of primality below 3.3·10²⁴. */
function isPrimeBig(n) {
  const bases = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
  if (n < 2n) return false;
  for (const q of bases) { if (n === q) return true; if (n % q === 0n) return false; }
  let d = n - 1n, s = 0;
  while (!(d & 1n)) { d >>= 1n; s++; }
  witness: for (const a of bases) {
    let x = powmod(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let i = 1; i < s; i++) { x = x * x % n; if (x === n - 1n) continue witness; }
    return false;
  }
  return true;
}

function rhoBirthday() {
  const data = memo('rho-birthday', () => [100, 10000, 1000000].map(p => {
    const points = [[0, 0]];
    let distinct = 1, half = 0;
    for (let k = 1; k <= Math.ceil(3 * Math.sqrt(p)); k++) {
      distinct *= 1 - (k - 1) / p; // probability that the first k draws are all different
      points.push([k / Math.sqrt(p), 1 - distinct]);
      if (!half && 1 - distinct >= 0.5) half = k;
    }
    return {p, points, half};
  }));
  const [small, middle, large] = data;
  for (const row of data) need(Math.abs(row.half / Math.sqrt(row.p) - 1.18) < 0.13, 'the half point is near 1.18·√p');
  const W = 680, H = 300, left = 56, right = 610, base = 246, topY = 22;
  const x = linear(0, 3, left, right), y = linear(0, 1, base, topY);
  let inner = '';
  for (const tick of [0, 0.25, 0.5, 0.75, 1]) inner += line(left, y(tick), right, y(tick), tick ? 'gf-grid' : 'gf-axis') + text(left - 8, y(tick) + 4, `${tick * 100}%`, 'gf-s', 'end');
  for (const tick of [0, 0.5, 1, 1.5, 2, 2.5, 3]) inner += line(x(tick), base, x(tick), base + 5) + text(x(tick), base + 19, tick ? `${tick}·√p` : '0', 'gf-s');
  inner += text((left + right) / 2, base + 40, tr('已取的值的个数 k', 'number of values drawn, k'), 'gf-s');
  inner += polyline(large.points.map(([t, v]) => [x(t), y(v)]), 'c1 thick') + polyline(middle.points.map(([t, v]) => [x(t), y(v)]), 'c3 dash');
  for (const [t, v] of small.points) inner += dot(x(t), y(v), 'gf-dot hit', 2.6);
  const halfAt = large.half / Math.sqrt(large.p);
  inner += line(x(halfAt), y(0.5), x(halfAt), base, 'gf-mark ok') + dot(x(halfAt), y(0.5), 'gf-dot ok')
    + text(x(halfAt) + 10, y(0.5) + 16, tr(`一半：k ≈ ${round(halfAt, 2)}·√p`, `one half at k ≈ ${round(halfAt, 2)}·√p`), 'gf-ok', 'start');
  const lx = x(2.2), ly = y(0.4);
  inner += dot(lx, ly, 'gf-dot hit', 2.6) + text(lx + 10, ly + 4, 'p = 100', 'gf-t', 'start')
    + line(lx - 8, ly + 18, lx + 8, ly + 18, 'gf-line c3 dash') + text(lx + 14, ly + 22, 'p = 10,000', 'gf-t', 'start')
    + line(lx - 8, ly + 36, lx + 8, ly + 36, 'gf-line c1 thick') + text(lx + 14, ly + 40, 'p = 1,000,000', 'gf-t', 'start');
  const note = tr(
    `从 p 个值里随机取 k 个，其中出现重复的概率，按 1 − ∏(1 − i/p) 精确算出。p = 100、10,000、1,000,000 时，概率达到一半的 k 分别是 ${data.map(row => num(row.half)).join('、')}。把 k 以 √p 为单位来量，三条曲线重合：需要的步数与 √p 成正比，首次重复的期望位置约为 √(πp/2) ≈ 1.25·√p。`,
    `The probability that k values drawn at random from p possibilities contain a repeat, computed exactly as 1 − ∏(1 − i/p). For p = 100, 10,000 and 1,000,000 it reaches one half at k = ${data.map(row => num(row.half)).join(', ')}. With k measured in units of √p the three curves coincide: the number of steps needed is proportional to √p, and the expected position of the first repeat is about √(πp/2) ≈ 1.25·√p.`);
  return figure(W, H, inner, tr('生日悖论：重复出现在 √p 的量级', 'The birthday paradox: a repeat arrives on the scale of √p'), note);
}

function rhoSameSteps() {
  const p = 1009n, cofactors = [1021n, 1000003n, 1000000007n, 1000000000039n, 1000000000000037n];
  const rows = memo('rho-same-steps', () => cofactors.map(q => {
    need(isPrimeBig(q), `${q} is prime`);
    const N = p * q;
    let slow = 2n, fast = 2n;
    for (let step = 1; step < 100000; step++) {
      slow = (slow * slow + 1n) % N;
      fast = (fast * fast + 1n) % N; fast = (fast * fast + 1n) % N;
      const d = gcdBig(slow - fast, N);
      if (d > 1n) return {q, N, step, d};
    }
    throw new Error('guide figure: ρ did not finish');
  }));
  need(isPrimeBig(p) && rows.every(row => row.d === p && row.step === rows[0].step), 'the same step count for every cofactor');
  const W = 680, rowH = 30, topY = 40, H = topY + rows.length * rowH + 12;
  const digitX = linear(0, 20, 236, 436), stepX = linear(0, 60, 490, 660);
  let inner = text(14, 22, 'N = p × q', 'gf-t', 'start') + text(236, 22, tr('N 的十进制位数', 'decimal digits of N'), 'gf-t', 'start') + text(490, 22, tr('出现因子所需的步数', 'steps until the factor'), 'gf-t', 'start');
  inner += line(14, 30, 666, 30, 'gf-grid');
  rows.forEach((row, i) => {
    const mid = topY + i * rowH + 12, digits = String(row.N).length;
    inner += text(14, mid + 4, `${p} × ${row.q}`, 'gf-m', 'start')
      + rect(236, mid - 7, digitX(digits) - 236, 14, 'gf-bar') + text(digitX(digits) + 6, mid + 4, digits, 'gf-t', 'start')
      + rect(490, mid - 7, stepX(row.step) - 490, 14, 'gf-bar ok') + text(stepX(row.step) + 6, mid + 4, row.step, 'gf-ok', 'start');
  });
  const note = tr(
    `x ← x² + 1，x₀ = 2，用 Floyd 判圈。N 从 ${String(rows[0].N).length} 位增长到 ${String(rows.at(-1).N).length} 位，因子 ${p} 每次都在第 ${rows[0].step} 步出现：序列模 ${p} 始终是同一个序列，与另一个因子无关。`,
    `x ← x² + 1 from x₀ = 2, with Floyd's cycle finding. N grows from ${String(rows[0].N).length} to ${String(rows.at(-1).N).length} digits, and the factor ${p} appears at step ${rows[0].step} every time: the sequence modulo ${p} is the same sequence, whatever the other factor is.`);
  return figure(W, H, inner, tr('步数只取决于 p：换掉另一个因子，步数不变', 'The step count depends on p alone: changing the other factor changes nothing'), note);
}

/* ---------------------------------------------------------------- Pollard p − 1 */

const PM1_B1 = 1000, PM1_RATIO = 100;
/** Stage reached for a prime p: 1 if p − 1 divides lcm(1, …, B₁), 2 if one further prime ≤ B₂ is needed, else 0. */
function pm1Stage(parts, B1, B2) {
  const sorted = [...parts].sort((u, v) => v.part - u.part);
  if (sorted[0].part <= B1) return 1;
  return sorted[0].exponent === 1 && sorted[0].part <= B2 && (sorted[1]?.part ?? 1) <= B1 ? 2 : 0;
}

function pm1Primes() {
  const rows = memo('pm1-primes', () => {
    const out = [];
    for (let p = 1000001; out.length < 14; p += 2) {
      if (!isPrime(p)) continue;
      const parts = factorize(p - 1).map(([q, k]) => ({q, exponent: k, part: q ** k}));
      out.push({p, parts, stage: pm1Stage(parts, PM1_B1, PM1_RATIO * PM1_B1)});
    }
    return out;
  });
  const counts = [0, 1, 2].map(stage => rows.filter(row => row.stage === stage).length);
  need(counts.every(Boolean), 'all three outcomes occur');
  const W = 680, rowH = 18, topY = 60, left = 92, right = 420, H = topY + rows.length * rowH + 40, bottom = topY + rows.length * rowH;
  const x = logScale(1, 1e6, left, right);
  const label = [tr('未找到', 'not found'), tr('第一阶段', 'stage 1'), tr('第二阶段', 'stage 2')], cls = ['hit', 'ok', 'ok2'];
  let inner = text(14, 18, 'p', 'gf-t', 'start') + text((left + right) / 2, 18, tr('p − 1 的各个素数幂因子（对数刻度）', 'prime-power factors of p − 1 (log scale)'), 'gf-t') + text(436, 18, 'p − 1', 'gf-t', 'start') + text(666, 18, tr('结果', 'outcome'), 'gf-t', 'end');
  for (let k = 0; k <= 6; k++) inner += line(x(10 ** k), topY - 6, x(10 ** k), bottom, 'gf-grid') + text(x(10 ** k), bottom + 16, power10(k), 'gf-s');
  for (const [bound, name] of [[PM1_B1, 'B₁'], [PM1_RATIO * PM1_B1, 'B₂']]) inner += line(x(bound), topY - 14, x(bound), bottom, 'gf-mark') + text(x(bound), topY - 18, `${name} = ${num(bound)}`, 'gf-hit');
  rows.forEach((row, i) => {
    const mid = topY + i * rowH + 9, biggest = Math.max(...row.parts.map(item => item.part));
    inner += text(14, mid + 4, row.p, 'gf-m', 'start') + line(left, mid, right, mid, 'gf-grid');
    for (const item of row.parts) inner += item.part === biggest ? '' : dot(x(item.part), mid, 'gf-dot', 3);
    inner += dot(x(biggest), mid, `gf-dot ${cls[row.stage]}`, 5)
      + text(436, mid + 4, factorText(row.p - 1), 'gf-s', 'start') + text(666, mid + 4, label[row.stage], row.stage ? 'gf-ok' : 'gf-hit', 'end');
  });
  const note = tr(
    `1,000,000 之后的 ${rows.length} 个素数。每行的点是 p − 1 的素数幂因子，大点是其中最大的一个。B₁ = ${num(PM1_B1)} 时第一阶段找到其中 ${counts[1]} 个（最大的素数幂不超过 B₁）；第二阶段（B₂ = ${num(PM1_RATIO * PM1_B1)}）再找到 ${counts[2]} 个（只有一个素数落在 B₁ 与 B₂ 之间）；${counts[0]} 个找不到。相邻的素数，结果毫无规律：成败取决于 p − 1 的分解，而不是 p 的大小。`,
    `The ${rows.length} primes after 1,000,000. The dots of a row are the prime-power factors of p − 1; the large dot is the biggest of them. With B₁ = ${num(PM1_B1)}, stage 1 finds ${counts[1]} of these primes (largest prime power at most B₁), stage 2 with B₂ = ${num(PM1_RATIO * PM1_B1)} finds ${counts[2]} more (a single prime between B₁ and B₂), and ${counts[0]} are missed. Neighbouring primes behave unrelatedly: success depends on the factorization of p − 1, not on the size of p.`);
  return figure(W, H, inner, tr('成败由 p − 1 的最大素数幂因子决定', 'Success is decided by the largest prime-power factor of p − 1'), note);
}

function pm1Fraction() {
  const lo = 100000, hi = 1000000;
  const data = memo('pm1-fraction', () => {
    const spf = new Uint32Array(hi + 1);
    for (let i = 2; i <= hi; i++) if (!spf[i]) for (let j = i; j <= hi; j += i) if (!spf[j]) spf[j] = i;
    const first = [], second = [], single = [];
    for (let p = lo + 1; p < hi; p++) {
      if (spf[p] !== p) continue;
      let m = p - 1, a = 1, b = 1, one = 0;
      while (m > 1) {
        const q = spf[m];
        let part = 1, exponent = 0;
        while (m % q === 0) { m /= q; part *= q; exponent++; }
        if (part > a) { b = a; a = part; one = exponent === 1 ? 1 : 0; } else if (part > b) b = part;
      }
      first.push(a); second.push(b); single.push(one);
    }
    const bounds = Array.from({length: 31}, (_, i) => Math.round(10 ** (1 + i / 6)));
    const curve = bounds.map(B => {
      let stage1 = 0, stage2 = 0;
      for (let i = 0; i < first.length; i++) {
        if (first[i] <= B) stage1++;
        else if (second[i] <= B && single[i] && first[i] <= PM1_RATIO * B) stage2++;
      }
      return {B, one: stage1 / first.length, two: (stage1 + stage2) / first.length};
    });
    const sorted = [...first].sort((u, v) => u - v);
    return {count: first.length, curve, median: sorted[sorted.length >> 1]};
  });
  const {count, curve, median} = data;
  const at = B => curve.find(row => row.B === B);
  need(at(1000) && at(100) && curve.at(-1).one === 1, 'curve of the p − 1 fraction');
  const W = 680, H = 300, left = 56, right = 610, base = 246, topY = 22;
  const x = logScale(10, 1e6, left, right), y = linear(0, 1, base, topY);
  let inner = '';
  for (const tick of [0, 0.25, 0.5, 0.75, 1]) inner += line(left, y(tick), right, y(tick), tick ? 'gf-grid' : 'gf-axis') + text(left - 8, y(tick) + 4, `${tick * 100}%`, 'gf-s', 'end');
  for (let k = 1; k <= 6; k++) inner += line(x(10 ** k), base, x(10 ** k), base + 5) + text(x(10 ** k), base + 19, power10(k), 'gf-s');
  inner += text((left + right) / 2, base + 40, tr('第一阶段的界 B₁', 'stage 1 bound B₁'), 'gf-s');
  inner += polyline(curve.map(row => [x(row.B), y(row.two)]), 'c1 dash') + polyline(curve.map(row => [x(row.B), y(row.one)]), 'c1 thick');
  inner += line(x(median), y(0.5), x(median), base, 'gf-mark ok') + dot(x(median), y(0.5), 'gf-dot ok')
    + text(x(median) + 10, y(0.5) + 18, tr(`一半的素数需要 B₁ ≥ ${num(median)}`, `half of the primes need B₁ ≥ ${num(median)}`), 'gf-ok', 'start');
  inner += text(x(30000) + 8, y(0.74), tr('只做第一阶段', 'stage 1 only'), 'gf-t', 'start') + text(x(200) - 8, y(0.74), tr(`加第二阶段，B₂ = ${PM1_RATIO}·B₁`, `with stage 2, B₂ = ${PM1_RATIO}·B₁`), 'gf-t', 'end');
  const percent = value => `${round(value * 100)}%`;
  const note = tr(
    `10⁵ 与 10⁶ 之间的全部 ${num(count)} 个素数 p：p − 1 整除 lcm(1, …, B₁) 的比例（实线），以及再容许一个不超过 ${PM1_RATIO}·B₁ 的素数时的比例（虚线），均为精确计数。B₁ = 100 时第一阶段只覆盖 ${percent(at(100).one)}，B₁ = 1,000 时覆盖 ${percent(at(1000).one)}，加上第二阶段为 ${percent(at(1000).two)}。要覆盖所有素数，B₁ 必须接近 p 本身，那就不比试除快。`,
    `All ${num(count)} primes p between 10⁵ and 10⁶: the fraction for which p − 1 divides lcm(1, …, B₁) (solid), and the fraction when one further prime up to ${PM1_RATIO}·B₁ is allowed (dashed), both counted exactly. Stage 1 covers ${percent(at(100).one)} at B₁ = 100 and ${percent(at(1000).one)} at B₁ = 1,000; with stage 2 the latter becomes ${percent(at(1000).two)}. Covering every prime needs B₁ close to p itself, which is no better than trial division.`);
  return figure(W, H, inner, tr('B₁ 能覆盖多少素数', 'How many primes a bound B₁ reaches'), note);
}

/* ---------------------------------------------------------------- quadratic sieve */

const legendre = (n, p) => { if (p === 2) return n % 2; let result = 1, b = n % p, k = (p - 1) / 2; while (k) { if (k & 1) result = result * b % p; b = b * b % p; k >>= 1; } return result === 1 ? 1 : 0; };

function qsSquareRoots() {
  const p = 17, q = 97, N = p * q, Y = 80;
  const roots = [];
  for (let X = 0; X < N; X++) if ((X * X - Y * Y) % N === 0) roots.push(X);
  need(roots.length === 4, 'four square roots modulo a product of two odd primes');
  const gcd = (a, b) => { a = Math.abs(a); while (b) [a, b] = [b, a % b]; return a; };
  const cell = (signP, signQ) => {
    const X = roots.find(root => (root - signP * Y) % p === 0 && (root - signQ * Y) % q === 0);
    return {X, d: gcd(X - Y, N)};
  };
  const grid = [[cell(1, 1), cell(1, -1)], [cell(-1, 1), cell(-1, -1)]];
  need(grid[0][0].d === N && grid[1][1].d === 1 && grid[0][1].d === p && grid[1][0].d === q, 'two trivial and two splitting roots');
  const W = 680, H = 214, cw = 196, ch = 62, x0 = 246, y0 = 66;
  let inner = text(14, 24, `N = ${N} = ${p} × ${q},  Y = ${Y}`, 'gf-b', 'start') + text(14, 44, tr('X² ≡ Y² (mod N) 的四个解', 'the four solutions of X² ≡ Y² (mod N)'), 'gf-t', 'start');
  [`X ≡ +Y (mod ${q})`, `X ≡ −Y (mod ${q})`].forEach((label, j) => { inner += text(x0 + j * (cw + 12) + cw / 2, y0 - 10, label, 'gf-t'); });
  [`X ≡ +Y (mod ${p})`, `X ≡ −Y (mod ${p})`].forEach((label, i) => { inner += text(x0 - 14, y0 + i * (ch + 10) + ch / 2 + 4, label, 'gf-t', 'end'); });
  grid.forEach((cells, i) => cells.forEach((item, j) => {
    const x = x0 + j * (cw + 12), y = y0 + i * (ch + 10), splits = item.d > 1 && item.d < N;
    inner += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="7" class="gf-cell${splits ? ' ok' : ''}"/>`
      + text(x + cw / 2, y + 25, `X = ${item.X}${i === j ? (i ? ' ≡ −Y' : ' = Y') : ''}`, 'gf-b')
      + text(x + cw / 2, y + 46, `gcd(X − Y, N) = ${item.d === N ? 'N' : item.d}`, splits ? 'gf-ok' : 'gf-s');
  }));
  const note = tr(
    `模 ${p} 和模 ${q}，X 各自只能是 +Y 或 −Y，由中国剩余定理拼出四个解。两处符号相同的两个解（X ≡ ±Y）给出 gcd = N 或 1，没有信息；符号不同的两个解 ${grid[0][1].X} 和 ${grid[1][0].X}，X − Y 恰被其中一个素数整除，gcd 给出 ${p} 和 ${q}。随机得到的平方同余有一半的机会分解 N。`,
    `Modulo ${p} and modulo ${q} separately, X can only be +Y or −Y; the Chinese remainder theorem combines the choices into four solutions. The two with equal signs (X ≡ ±Y) give gcd = N or 1 and carry no information. In the two with opposite signs, ${grid[0][1].X} and ${grid[1][0].X}, X − Y is divisible by exactly one of the primes, and the gcd returns ${p} and ${q}. A congruence of squares found at random splits N half the time.`);
  return figure(W, H, inner, tr('平方同余为什么能分解 N', 'Why a congruence of squares splits N'), note);
}

function qsLogSieve() {
  const N = 211901, bound = 30, span = 100, start = Math.ceil(Math.sqrt(N));
  const base = primesUpTo(bound).filter(p => legendre(N, p) === 1);
  const cells = Array.from({length: span}, (_, i) => {
    const x = start + i, value = x * x - N;
    let rest = value, logs = 0;
    for (const p of base) while (rest % p === 0) { rest /= p; logs += Math.log(p); }
    return {x, value, ratio: logs / Math.log(value), smooth: rest === 1};
  });
  const hits = cells.filter(item => item.smooth);
  need(factorize(N).length === 2 && hits.length === base.length + 1, 'one more relation than primes in the base');
  const W = 680, H = 286, left = 50, right = 664, base0 = 232, topY = 48;
  const x = linear(start - 0.5, start + span - 0.5, left, right), y = linear(0, 1, base0, topY), bar = (right - left) / span;
  let inner = '';
  for (const tick of [0, 0.5, 1]) inner += line(left, y(tick), right, y(tick), tick === 1 ? 'gf-mark ok' : tick ? 'gf-grid' : 'gf-axis') + text(left - 8, y(tick) + 4, `${tick * 100}%`, 'gf-s', 'end');
  for (const item of cells) inner += rect(x(item.x) - bar / 2 + 0.7, y(item.ratio), bar - 1.4, base0 - y(item.ratio), `gf-bar${item.smooth ? ' ok' : ''}`);
  for (const item of hits) inner += text(x(item.x), y(1) - 7, item.x, 'gf-ok');
  for (let tick = Math.ceil(start / 20) * 20; tick < start + span; tick += 20) inner += line(x(tick), base0, x(tick), base0 + 5) + text(x(tick), base0 + 19, tick, 'gf-s');
  inner += text((left + right) / 2, base0 + 40, 'x', 'gf-s') + text(left, 20, tr(`N = ${num(N)}，Q(x) = x² − N，因子基 {${base.join(', ')}}`, `N = ${num(N)}, Q(x) = x² − N, factor base {${base.join(', ')}}`), 'gf-b', 'start');
  const show = hits.slice(0, 2).map(item => `${item.x}² − N = ${factorText(item.value)}`);
  const note = tr(
    `柱高是筛子在每个 x 上累加的 ∑ log p（按素数幂计）占 log Q(x) 的比例。只有达到 100% 的位置才是完全分解在因子基上的 Q(x)：这 ${span} 个 x 里有 ${hits.length} 个，例如 ${show.join('，')}。${hits.length} 个关系对 ${base.length} 个素数，必有一组指数全为偶数的组合。筛子本身不做除法，只在每个素数的两条等差数列上做加法；只有柱子接近 100% 的位置才需要真正分解。`,
    `The height of a bar is the sum ∑ log p that the sieve accumulates at x (prime powers included), as a fraction of log Q(x). Only where it reaches 100% does Q(x) factor completely over the base: ${hits.length} of these ${span} values of x, for example ${show.join(' and ')}. With ${hits.length} relations for ${base.length} primes, some combination must have all exponents even. The sieve itself never divides; it only adds along two arithmetic progressions per prime, and exact factoring is needed only where a bar comes close to 100%.`);
  return figure(W, H, inner, tr('筛的结果：哪些 Q(x) 在因子基上完全分解', 'What the sieve reports: which Q(x) factor completely over the base'), note);
}

function qsTradeoff() {
  const N = 10002200057, bounds = [70, 100, 150, 200, 300, 500, 700, 1000, 1500, 2000, 3000];
  const points = memo('qs-tradeoff', () => {
    need(factorText(N) === '100003·100019', 'the modulus of the trade-off figure');
    const start = Math.ceil(Math.sqrt(N)), primes = primesUpTo(bounds.at(-1)).filter(p => legendre(N % p, p) === 1);
    // One more relation than unknowns: the primes of the base up to B, and the sign.
    const wanted = bounds.map(B => primes.filter(p => p <= B).length + 2), found = bounds.map(() => 0), tested = bounds.map(() => 0);
    let open = bounds.length, examined = 0;
    for (let k = 0; open; k++) {
      need(k < 100000, 'the search for relations ends');
      for (const x of k ? [start + k, start - k - 1] : [start]) {
        examined++;
        let rest = Math.abs(x * x - N), largest = 1;
        for (const p of primes) { if (rest % p === 0) { largest = p; do rest /= p; while (rest % p === 0); if (rest === 1) break; } }
        if (rest !== 1) continue;
        bounds.forEach((B, i) => { if (!tested[i] && largest <= B && ++found[i] === wanted[i]) { tested[i] = examined; open--; } });
      }
    }
    return bounds.map((B, i) => ({B, wanted: wanted[i], tested: tested[i], each: tested[i] / wanted[i]}));
  });
  const best = points.reduce((u, v) => (v.tested < u.tested ? v : u));
  need(best !== points[0] && best !== points.at(-1), 'the minimum lies inside the plotted range');
  const W = 680, H = 318, left = 56, right = 520, base = 262, topY = 22;
  const x = logScale(points[0].B, points.at(-1).B, left, right), y = logScale(1, 1e4, base, topY);
  let inner = '';
  for (let k = 0; k <= 4; k++) inner += line(left, y(10 ** k), right, y(10 ** k), k ? 'gf-grid' : 'gf-axis') + text(left - 8, y(10 ** k) + 4, power10(k), 'gf-s', 'end');
  for (const tick of [100, 300, 1000, 3000]) inner += line(x(tick), base, x(tick), base + 5) + text(x(tick), base + 19, num(tick), 'gf-s');
  inner += text((left + right) / 2, base + 40, tr('因子基的界 B', 'factor base bound B'), 'gf-s');
  inner += polyline(points.map(point => [x(point.B), y(point.wanted)]), 'c3') + polyline(points.map(point => [x(point.B), y(point.each)]), 'c2') + polyline(points.map(point => [x(point.B), y(point.tested)]), 'c1 thick');
  const last = points.at(-1);
  inner += text(right + 10, y(last.tested) + 4, tr('要检查的 Q(x) 总数', 'values Q(x) examined'), 'gf-ok', 'start')
    + text(right + 10, y(last.wanted) + 4, tr('需要的关系数', 'relations needed'), 'gf-t', 'start')
    + text(right + 10, y(last.each) + 4, tr('每个关系要查几个', 'examined per relation'), 'gf-hit', 'start');
  inner += dot(x(best.B), y(best.tested), 'gf-dot ok') + line(x(best.B), y(best.tested) + 6, x(best.B), base, 'gf-mark ok')
    + text(x(best.B), y(best.tested) - 12, tr(`最小值：B = ${num(best.B)}`, `minimum at B = ${num(best.B)}`), 'gf-ok');
  const first = points[0];
  const note = tr(
    `N = ${num(N)} = ${factorText(N).replace('·', ' × ')}。对每个 B，从 √N 向两侧逐个检查 Q(x) = x² − N，直到光滑的个数比未知数（因子基里不超过 B 的素数，加符号位）多一个，记下一共检查了多少个 x；全部是精确计数。B = ${first.B} 时只需 ${first.wanted} 个关系，但平均每 ${approx(first.each)} 个 x 才出一个；B = ${num(last.B)} 时每 ${approx(last.each)} 个就出一个，但需要 ${last.wanted} 个。总量在 B = ${num(best.B)} 处最小（${num(best.tested)} 个）。线性代数的代价约按关系数的平方增长，图中未计入。`,
    `N = ${num(N)} = ${factorText(N).replace('·', ' × ')}. For each B, the values Q(x) = x² − N are examined outward from √N until the smooth ones outnumber the unknowns (the base primes up to B, and the sign) by one, and the number of x examined is recorded; all counts are exact. At B = ${first.B} only ${first.wanted} relations are needed, but one turns up per ${approx(first.each)} values; at B = ${num(last.B)} one turns up per ${approx(last.each)}, but ${last.wanted} are needed. The total is smallest at B = ${num(best.B)} (${num(best.tested)} values). The linear algebra, whose cost grows roughly like the square of the number of relations, is not included.`);
  return figure(W, H, inner, tr('B 的取舍：关系更容易出现，但需要更多', 'Choosing B: relations become easier to find, but more are needed'), note);
}

/* ---------------------------------------------------------------- number field sieve */

const NFS = {N: 45113, m: 31, f: [8, 29, 15, 1], bound: 13};
const nfsNorm = (a, b) => NFS.f.reduce((sum, c, i) => sum + c * a ** i * b ** (NFS.f.length - 1 - i), 0); // F(a, b) = b³·f(a/b)
const smoothOver = (n, bound) => { n = Math.abs(n); if (!n) return false; for (const p of primesUpTo(bound)) while (n % p === 0) n /= p; return n === 1; };
const signedFactorText = n => (n < 0 ? '−' : '') + (Math.abs(n) === 1 ? '1' : factorText(Math.abs(n)));
const coprime = (a, b) => { a = Math.abs(a); while (b) [a, b] = [b, a % b]; return a === 1; };

function nfsSquare() {
  const {N, m, bound} = NFS, a = -8, b = 1;
  need(nfsNorm(m, 1) === N, 'f(m) = N');
  const rational = a - b * m, norm = nfsNorm(a, b);
  need(smoothOver(rational, bound) && smoothOver(norm, bound), 'the example pair is a relation');
  const W = 680, H = 262;
  let inner = box(230, 12, 220, 54, 'ℤ[x]', `a − b·x = ${String(a).replace('-', '−')} − x`)
    + box(20, 104, 260, 58, tr('有理侧：整数 ℤ', 'rational side: the integers ℤ'), `a − b·m = ${String(rational).replace('-', '−')} = ${signedFactorText(rational)}`, 'hit')
    + box(400, 104, 260, 58, tr('代数侧：ℤ[α]，f(α) = 0', 'algebraic side: ℤ[α], f(α) = 0'), tr(`a − b·α，范数 ${norm} = ${signedFactorText(norm)}`, `a − b·α, norm ${norm} = ${signedFactorText(norm)}`), 'hit')
    + box(230, 200, 220, 50, 'ℤ/Nℤ', tr(`两条路都得到 ${String(rational).replace('-', '−')} mod N`, `both routes give ${String(rational).replace('-', '−')} mod N`), 'ok');
  inner += arrow(290, 66, 190, 102) + text(222, 80, 'x ↦ m', 'gf-t', 'end') + arrow(390, 66, 490, 102) + text(458, 80, 'x ↦ α', 'gf-t', 'start')
    + arrow(190, 162, 290, 198) + text(222, 190, tr('取模 N', 'reduce mod N'), 'gf-t', 'end') + arrow(490, 162, 390, 198) + text(458, 190, 'φ: α ↦ m', 'gf-t', 'start');
  const note = tr(
    `N = ${num(N)}，f(x) = x³ + 15x² + 29x + 8，m = ${m}，f(m) = N。因为 f(m) ≡ 0 (mod N)，把 α 送到 m 的映射 φ 是环同态，所以图中两条路在 ℤ/Nℤ 里相等。一对 (a, b) = (${String(a).replace('-', '−')}, ${b}) 同时给出两个要分解的数：整数 a − b·m，和 a − b·α 的范数 b³·f(a/b)。两者都只含不超过 ${bound} 的素数时，这一对就是一个关系。`,
    `N = ${num(N)}, f(x) = x³ + 15x² + 29x + 8, m = ${m}, f(m) = N. Because f(m) ≡ 0 (mod N), the map φ sending α to m is a ring homomorphism, so the two routes of the diagram agree in ℤ/Nℤ. One pair (a, b) = (${String(a).replace('-', '−')}, ${b}) therefore yields two numbers to factor: the integer a − b·m, and the norm b³·f(a/b) of a − b·α. When both contain only primes up to ${bound}, the pair is a relation.`);
  return figure(W, H, inner, tr('同一个 a − b·x 的两个像', 'Two images of the same a − b·x'), note);
}

function nfsLattice() {
  const {m, bound} = NFS, p = 7, aMax = 14, bMax = 8;
  const mRoot = m % p, fRoots = [...Array(p).keys()].filter(r => nfsNorm(r, 1) % p === 0);
  need(fRoots.length === 1, 'f has one root modulo 7');
  const pairs = [];
  for (let b = 1; b <= bMax; b++) for (let a = -aMax; a <= aMax; a++) {
    const rational = (a - b * m) % p === 0, algebraic = nfsNorm(a, b) % p === 0;
    need(rational === ((a - mRoot * b) % p === 0) && algebraic === ((a - fRoots[0] * b) % p === 0), 'divisibility by 7 is a congruence on (a, b)');
    pairs.push({a, b, rational, algebraic, relation: coprime(a, b) && smoothOver(a - b * m, bound) && smoothOver(nfsNorm(a, b), bound)});
  }
  const relations = pairs.filter(item => item.relation);
  need(relations.length >= 3, 'relations in the window');
  const W = 680, H = 232, cw = 10.2, ch = 16, top = 52;
  const grid = (x0, key, title) => {
    let out = text(x0 + (2 * aMax + 1) * cw / 2, 20, title, 'gf-t');
    for (const item of pairs) {
      const x = x0 + (item.a + aMax) * cw, y = top + (bMax - item.b) * ch;
      out += `<rect x="${px(x + 0.8)}" y="${px(y + 0.8)}" width="${px(cw - 1.6)}" height="${px(ch - 1.6)}" rx="2" class="gf-g${item[key] ? ' hit' : ''}"/>`;
      if (item.relation) out += `<rect x="${px(x - 0.6)}" y="${px(y - 0.6)}" width="${px(cw + 1.2)}" height="${px(ch + 1.2)}" rx="3" class="gf-ring"/>`;
    }
    for (const tick of [-14, -7, 0, 7, 14]) out += text(x0 + (tick + aMax + 0.5) * cw, top + bMax * ch + 15, String(tick).replace('-', '−'), 'gf-s');
    for (const tick of [1, 4, 8]) out += text(x0 - 6, top + (bMax - tick) * ch + 12, tick, 'gf-s', 'end');
    return out + text(x0 + (2 * aMax + 1) * cw / 2, top + bMax * ch + 32, 'a', 'gf-s') + text(x0 - 20, top + bMax * ch / 2 + 4, 'b', 'gf-s', 'end');
  };
  const inner = grid(34, 'rational', tr(`7 | a − ${m}b  ⇔  a ≡ ${mRoot}b (mod 7)`, `7 | a − ${m}b  ⇔  a ≡ ${mRoot}b (mod 7)`))
    + grid(374, 'algebraic', tr(`7 | F(a, b)  ⇔  a ≡ ${fRoots[0]}b (mod 7)`, `7 | F(a, b)  ⇔  a ≡ ${fRoots[0]}b (mod 7)`));
  const note = tr(
    `每个小格是一对 (a, b)。左：7 整除有理侧 a − ${m}b 的格子；右：7 整除代数侧范数 F(a, b) = b³·f(a/b) 的格子。两侧都是 (a, b) 平面上的一个格（一族等距的斜线），只是斜率不同：左边由 m mod 7 = ${mRoot} 决定，右边由 f 模 7 的根 ${fRoots[0]} 决定。所以两侧都可以像二次筛那样按步长筛，不必逐个试除。带框的 ${relations.length} 格（${relations.map(item => `(${String(item.a).replace('-', '−')}, ${item.b})`).join('、')}）两侧都只含不超过 ${bound} 的素数，是关系。`,
    `Each cell is a pair (a, b). Left: the cells where 7 divides the rational value a − ${m}b. Right: the cells where 7 divides the algebraic norm F(a, b) = b³·f(a/b). On both sides they form a lattice in the (a, b) plane, a family of equally spaced slanted lines, with different slopes: the left one is fixed by m mod 7 = ${mRoot}, the right one by the root ${fRoots[0]} of f modulo 7. Both sides can therefore be sieved by strides, as in the quadratic sieve, with no trial division. The ${relations.length} framed cells, ${relations.map(item => `(${String(item.a).replace('-', '−')}, ${item.b})`).join(', ')}, contain only primes up to ${bound} on both sides: they are relations.`);
  return figure(W, H, inner, tr('被一个素数整除的 (a, b) 构成格：两侧都能筛', 'The pairs (a, b) divisible by a prime form a lattice: both sides can be sieved'), note);
}

function nfsDegree() {
  const bitLength = 768, lnN = bitLength * Math.LN2, digitsN = lnN / Math.LN10;
  const digitsA = Math.cbrt(8 / 9) * Math.cbrt(lnN) * Math.log(lnN) ** (2 / 3) / Math.LN10; // A = L_N[1/3, (8/9)^(1/3)]
  const rows = [2, 3, 4, 5, 6, 7, 8, 9].map(d => {
    const rational = digitsA + digitsN / d, algebraic = Math.log10(d + 1) + d * digitsA + digitsN / d;
    return {d, rational, algebraic, total: rational + algebraic};
  });
  const best = rows.reduce((u, v) => (v.total < u.total ? v : u));
  need(best.d > 2 && best.d < 9, 'the best degree lies inside the range');
  const W = 680, H = 300, left = 56, right = 640, base = 246, topY = 30, top = 300;
  const y = linear(0, top, base, topY), slot = (right - left) / rows.length, bw = 36;
  let inner = '';
  for (let tick = 0; tick <= top; tick += 100) inner += line(left, y(tick), right, y(tick), tick ? 'gf-grid' : 'gf-axis') + text(left - 8, y(tick) + 4, tick, 'gf-s', 'end');
  rows.forEach((row, i) => {
    const cx = left + slot * (i + 0.5);
    inner += rect(cx - bw / 2, y(row.rational), bw, base - y(row.rational), 'gf-bar') + rect(cx - bw / 2, y(row.total), bw, y(row.rational) - y(row.total), `gf-bar ${row === best ? 'ok' : 'hit'}`)
      + text(cx, y(row.total) - 7, Math.round(row.total), row === best ? 'gf-ok' : 'gf-t') + text(cx, base + 19, `d = ${row.d}`, 'gf-s');
  });
  inner += text(14, (base + topY) / 2, tr('十进制位数', 'decimal digits'), 'gf-s gf-rot') + text((left + right) / 2, base + 40, tr('多项式 f 的次数 d', 'degree d of the polynomial f'), 'gf-s');
  inner += rect(right - 290, 8, 11, 11, 'gf-bar') + text(right - 273, 18, tr('有理侧 a − b·m', 'rational value a − b·m'), 'gf-t', 'start') + rect(right - 110, 8, 11, 11, 'gf-bar hit') + text(right - 93, 18, tr('代数侧范数', 'algebraic norm'), 'gf-t', 'start');
  const note = tr(
    `${bitLength} bit（${Math.ceil(digitsN)} 位）的 N，取 $m ≈ N^{1/d}$，筛区 |a|, b ≤ A，$A = L_N[1/3, (8/9)^{1/3}] ≈ 10^{${round(digitsA)}}$。按教科书估计，有理侧约为 $A·N^{1/d}$，代数侧约为 $(d + 1)·A^d·N^{1/d}$，图中是两者的位数。d 小时 $N^{1/d}$ 太大，d 大时 $A^d$ 太大；两者之和在 d = ${best.d} 处最小，约 ${Math.round(best.total)} 位，其中有理侧 ${Math.round(best.rational)} 位、代数侧 ${Math.round(best.total) - Math.round(best.rational)} 位。这是量级估计，不是某次实际计算的参数。`,
    `For an N of ${bitLength} bits (${Math.ceil(digitsN)} digits), take $m ≈ N^{1/d}$ and a sieve region |a|, b ≤ A with $A = L_N[1/3, (8/9)^{1/3}] ≈ 10^{${round(digitsA)}}$. By the textbook estimate the rational value is about $A·N^{1/d}$ and the algebraic norm about $(d + 1)·A^d·N^{1/d}$; the bars show their numbers of digits. For small d the factor $N^{1/d}$ is too large, for large d the factor $A^d$ is; the sum is smallest at d = ${best.d}, about ${Math.round(best.total)} digits, of which ${Math.round(best.rational)} are rational and ${Math.round(best.total) - Math.round(best.rational)} algebraic. These are order-of-magnitude estimates, not the parameters of an actual computation.`);
  return figure(W, H, inner, tr('次数 d 的取舍：两侧要分解的数有多大', 'Choosing the degree d: how large the numbers on the two sides are'), note);
}

/* ---------------------------------------------------------------- registry */

const figures = {
  'ecm-orders': ecmOrders,
  'ecm-tradeoff': ecmTradeoff,
  'ecm-stage2': ecmStage2,
  'ecm-cost-by-size': ecmCostBySize,
  'rho-birthday': rhoBirthday,
  'rho-same-steps': rhoSameSteps,
  'pm1-primes': pm1Primes,
  'pm1-fraction': pm1Fraction,
  'qs-square-roots': qsSquareRoots,
  'qs-log-sieve': qsLogSieve,
  'qs-tradeoff': qsTradeoff,
  'nfs-square': nfsSquare,
  'nfs-lattice': nfsLattice,
  'nfs-degree': nfsDegree,
};

export const guideFigureIds = () => Object.keys(figures);
export const guideFigureHTML = id => figures[id]?.() ?? '';
