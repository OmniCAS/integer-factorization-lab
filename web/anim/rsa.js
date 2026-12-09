// Animations for the RSA pages that use extra information: a small private exponent (Wiener),
// a faulty CRT signature, an unpadded small message, a leaked φ(N) or d. Every number is
// computed here from the toy example of the page.

import {Scene, T, text, rect, box, cell, line, arrow, path, circle, mover, table, mark, timing} from './engine.js';
import {mod, gcd, modinv, modpow, isqrt, isSquare, iroot, bits, lll, polyMul, polyEval, realRoots, integerRoots, continuedFraction, crt2, resultantY, atX, sup, sub} from './math.js';

const TIP = '<path d="M0 0 L-6 -10 L6 -10 z" class="an-tip"/>';
const ring = r => `<circle r="${r}" class="an-ring"/>`;
const signed = (x, m) => (x === m - 1n ? '−1' : String(x));

/* ---- Wiener: k/d is a convergent of e/N ---- */

function wiener() {
  const N = 1022117n, e = 816077n, {quotients, convergents} = continuedFraction(e, N);
  const tests = [];
  for (const [k, d] of convergents) {
    const t = {k, d, frac: `${k}/${d}`};
    if (k === 0n) t.skip = true;
    else if ((e * d - 1n) % k) t.ndiv = true;
    else {
      t.phi = (e * d - 1n) / k; t.S = N + 1n - t.phi; t.D = t.S * t.S - 4n * N;
      t.ok = t.D >= 0n && isSquare(t.D) && (t.S + isqrt(t.D)) % 2n === 0n;
    }
    tests.push(t);
    if (t.ok) break;
  }
  const win = tests.at(-1), r = win.ok ? isqrt(win.D) : 0n, p = (win.S - r) / 2n, q = (win.S + r) / 2n;
  if (!win.ok || p * q !== N || (e * win.d) % ((p - 1n) * (q - 1n)) !== 1n) throw Error('wiener: the demo key is not broken by a convergent');
  const gap = (k, d) => Number(e * d - k * N) / Number(N * d);                 // e/N − k/d
  const bound = Math.pow(Number(N), 0.25) / 3, legendre = 1 / (2 * Number(win.d) ** 2);
  if (!(Math.abs(gap(win.k, win.d)) < legendre) || !(Number(win.d) < bound)) throw Error('wiener: the demo is outside the theorem');

  const S = new Scene(680, 320), cx = 340, axis = 104;
  const L = v => 30 + (Math.log10(v) + 3) / 3 * 270, X = (k, d) => { const g = gap(k, d); return cx + (g > 0 ? -1 : 1) * L(Math.abs(g)); };
  S.frame(`公钥 N = ${N}，e = ${e}，私钥指数 d 未知。若 d 很小，密钥方程里藏着的分数 k/d 与 e/N 极其接近，接近到 e/N 的连分数展开必定把它列出来。`,
    `Public key N = ${N}, e = ${e}; the private exponent d is unknown. If d is small, the fraction k/d hidden in the key equation is so close to e/N that the continued-fraction expansion of e/N is bound to list it.`);
  S.add(text(20, 26, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(160, 26, `e = ${e}`, {cls: 'an-b', anchor: 'start'}),
    line(cx - 310, axis, cx + 310, axis), line(cx, axis - 8, cx, axis + 8, {cls: 'accent'}), text(cx, axis - 14, 'e/N', {cls: 'an-l'}),
    [0.1, 0.01, 0.001].flatMap(v => [-1, 1].map(s => [line(cx + s * L(v), axis - 3, cx + s * L(v), axis + 3), text(cx + s * L(v), axis + 32, `10${sup(Math.log10(v))}`, {cls: 'an-xs'})])),
    text(cx - 310, axis - 14, T('k/d < e/N', 'k/d < e/N'), {cls: 'an-xs', anchor: 'start'}), text(cx + 310, axis - 14, T('k/d > e/N', 'k/d > e/N'), {cls: 'an-xs', anchor: 'end'}),
    text(cx, axis + 44, T('到 e/N 的距离（对数刻度）', 'distance from e/N (log scale)'), {cls: 'an-xs'}));
  const f1 = S.frame(`密钥方程 e·d − k·φ(N) = 1，k 是某个整数。两边除以 d·φ(N)：e/φ(N) − k/d = 1/(d·φ(N))，非常小。φ(N) = N − (p + q) + 1 与 N 只差约 2√N，所以 e/N 同样非常接近 k/d。`,
    `The key equation is e·d − k·φ(N) = 1 for some integer k. Divide by d·φ(N): e/φ(N) − k/d = 1/(d·φ(N)), a tiny number. φ(N) = N − (p + q) + 1 differs from N by only about 2√N, so e/N is very close to k/d as well.`);
  S.add(text(660, 26, 'e·d − k·φ(N) = 1  ⇒  e/N ≈ k/d', {cls: 'an-m', anchor: 'end', a: f1, h: f1}));
  const f2 = S.frame(`用欧几里得算法展开 e/N，商为 [${quotients.slice(0, 6).join(', ')}, …]。每个前缀给出一个渐近分数，它是分母不超过该大小的最佳有理逼近。Legendre 定理：凡满足 |e/N − k/d| < 1/(2d²) 的分数都在其中。`,
    `Expand e/N with the Euclidean algorithm: quotients [${quotients.slice(0, 6).join(', ')}, …]. Each prefix gives a convergent, the best rational approximation with a denominator up to its size. Legendre's theorem: every fraction with |e/N − k/d| < 1/(2d²) is among them.`);
  S.add(text(20, 54, `e/N = [${quotients[0]}; ${quotients.slice(1).join(', ')}]`, {cls: 'an-m', anchor: 'start', a: f2, h: f2}));
  const frames = tests.map(t => {
    if (t.skip) return S.frame(`渐近分数 ${t.frac}：k = 0 不可能来自密钥方程，跳过。`, `Convergent ${t.frac}: k = 0 cannot come from the key equation; skip it.`);
    if (t.ndiv) return S.frame(`渐近分数 ${t.frac}：e·${t.d} − 1 = ${e * t.d - 1n} 不能被 k = ${t.k} 整除，φ = (ed − 1)/k 不是整数，排除。`,
      `Convergent ${t.frac}: e·${t.d} − 1 = ${e * t.d - 1n} is not divisible by k = ${t.k}, so φ = (ed − 1)/k is not an integer. Reject.`);
    if (!t.ok) return S.frame(`渐近分数 ${t.frac}：φ = (e·${t.d} − 1)/${t.k} = ${t.phi}，于是 p + q 应为 S = N + 1 − φ = ${t.S}。p、q 应是 x² − Sx + N 的根，但 Δ = S² − 4N = ${t.D} 不是完全平方，排除。`,
      `Convergent ${t.frac}: φ = (e·${t.d} − 1)/${t.k} = ${t.phi}, so p + q would be S = N + 1 − φ = ${t.S}. Then p and q would be the roots of x² − Sx + N, but Δ = S² − 4N = ${t.D} is not a perfect square. Reject.`);
    return S.frame(`渐近分数 ${t.frac}：φ = (${e}·${t.d} − 1)/${t.k} = ${t.phi}，S = ${t.S}，Δ = ${t.D} = ${r}²，是完全平方。验证：|e/N − ${t.frac}| ≈ ${Math.abs(gap(t.k, t.d)).toPrecision(3)} < 1/(2·${t.d}²) = ${legendre}。`,
      `Convergent ${t.frac}: φ = (${e}·${t.d} − 1)/${t.k} = ${t.phi}, S = ${t.S}, Δ = ${t.D} = ${r}², a perfect square. Indeed |e/N − ${t.frac}| ≈ ${Math.abs(gap(t.k, t.d)).toPrecision(3)} < 1/(2·${t.d}²) = ${legendre}.`);
  });
  const cols = [{w: 54, label: 'k/d'}, {w: 76, label: T('k | ed − 1 ?', 'k | ed − 1 ?')}, {w: 96, label: 'φ = (ed − 1)/k'}, {w: 86, label: 'S = N + 1 − φ'}, {w: 114, label: 'Δ = S² − 4N'}, {w: 56, label: T('平方？', 'square?')}];
  S.add(table(20, 162, cols, tests.map((t, i) => ({
    cells: [t.frac, t.skip ? 'k = 0' : t.ndiv ? T('否', 'no') : T('是', 'yes'), t.phi ? String(t.phi) : '—', t.S ? String(t.S) : '—', t.D != null ? String(t.D) : '—', t.ok ? `${r}²  ✓` : '✗'],
    a: frames[i], h: frames[i], s: t.ok ? {[frames[i]]: 'ok'} : {[frames[i] + 1]: 'no'},
  })), {rowH: 24, a: frames[0]}));
  tests.forEach((t, i) => S.add(circle(X(t.k, t.d), axis, 5, {a: frames[i], cls: t.ok ? '' : 'warn'}), text(X(t.k, t.d), axis + 18, t.frac, {cls: 'an-m', a: frames[i]})));
  S.add(mover(ring(10), tests.map((t, i) => [frames[i], [X(t.k, t.d), axis]]), {a: frames[0]}));
  const fPQ = S.frame(`p, q = (S ∓ √Δ)/2 = (${win.S} ∓ ${r})/2，即 ${p} 和 ${q}，且 ${p} × ${q} = ${N}。私钥指数 d = ${win.d}。`,
    `p, q = (S ∓ √Δ)/2 = (${win.S} ∓ ${r})/2, that is ${p} and ${q}, and ${p} × ${q} = ${N}. The private exponent is d = ${win.d}.`);
  const fEnd = S.frame(`只试了 ${tests.length} 个渐近分数；一共只有 O(log N) 个。Wiener 的保证要求 d < N^(1/4)/3 ≈ ${bound.toFixed(1)}（且 q < p < 2q），这里 d = ${win.d}。d 超过这个界时逼近不够紧，要改用 Boneh–Durfee 的格方法。`,
    `Only ${tests.length} convergents were tried, and there are O(log N) in all. Wiener's guarantee needs d < N^(1/4)/3 ≈ ${bound.toFixed(1)} (and q < p < 2q); here d = ${win.d}. Above that bound the approximation is too loose, and Boneh–Durfee's lattice method takes over.`);
  S.add(box(540, 196, 130, 48, `${p} × ${q}`, T(`d = ${win.d}`, `d = ${win.d}`), {cls: 'accent', a: fPQ}),
    text(340, 306, T(`d = ${win.d} < N^(1/4)/3 ≈ ${bound.toFixed(1)}`, `d = ${win.d} < N^(1/4)/3 ≈ ${bound.toFixed(1)}`), {cls: 'an-ok', a: fEnd}));
  return S.done({input: `N = ${N},  e = ${e}`});
}

/* ---- a faulty CRT signature: one correct half gives a gcd ---- */

function crtSignature() {
  const N = 11413n, e = 17n, m = 42n, bad = 46n, p = 101n, q = 113n;
  const d = modinv(e, (p - 1n) * (q - 1n)), dp = d % (p - 1n), dq = d % (q - 1n);
  const sp = modpow(m, dp, p), sq = modpow(m, dq, q), s = crt2(sp, p, sq, q), faulty = crt2(sp, p, bad, q);
  const v = modpow(faulty, e, N), diff = mod(v - m, N), g = gcd(diff, N);
  if (p * q !== N || modpow(s, e, N) !== m || faulty !== bad || bad === sq || g !== p || diff % q === 0n) throw Error('crt-signature: the demo fault does not split N');
  const S = new Scene(680, 330), laneY = [74, 150], bx = [96, 286], bw = 120;
  S.frame(`签名者持有 p、q，用中国剩余定理把 s = m^d mod N 拆成模 p、模 q 两半分别计算，再拼回去，约快 4 倍。公开的只有 N = ${N}、e = ${e} 和编码后的消息 m = ${m}。`,
    `The signer knows p and q and uses the Chinese remainder theorem: s = m^d mod N is computed as two halves, modulo p and modulo q, and then recombined — about 4 times faster. Public: N = ${N}, e = ${e} and the encoded message m = ${m}.`);
  S.add(text(20, 26, `N = ${N},  e = ${e},  m = ${m}`, {cls: 'an-b', anchor: 'start'}),
    text(660, 26, T('签名者内部（攻击者看不到）', 'inside the signer (hidden)'), {cls: 'an-s', anchor: 'end'}),
    rect(14, 44, 652, 150, {cls: 'ghost', rx: 10}),
    laneY.map((y, i) => [text(24, y + 24, `mod ${[p, q][i]}`, {cls: 'an-l', anchor: 'start'}), box(bx[0], y, bw - 20, 40, `m ≡ ${m % [p, q][i]}`, '')]));
  const f1 = S.frame(`模 p = ${p} 一侧：d_p = d mod (p − 1) = ${dp}，s_p = ${m}^${dp} mod ${p} = ${sp}。`,
    `The half modulo p = ${p}: d_p = d mod (p − 1) = ${dp} and s_p = ${m}^${dp} mod ${p} = ${sp}.`);
  S.add(arrow(bx[0] + bw - 20, laneY[0] + 20, bx[1], laneY[0] + 20, {a: f1, label: `^${dp}`}), box(bx[1], laneY[0], bw, 40, `s_p = ${sp}`, '', {a: f1, cls: 'accent'}));
  const f2 = S.frame(`模 q = ${q} 一侧：d_q = d mod (q − 1) = ${dq}，s_q = ${m}^${dq} mod ${q} = ${sq}。正确拼回的签名是 s = ${s}，满足 s^e ≡ m (mod N)。`,
    `The half modulo q = ${q}: d_q = d mod (q − 1) = ${dq} and s_q = ${m}^${dq} mod ${q} = ${sq}. Recombined correctly, the signature would be s = ${s}, with s^e ≡ m (mod N).`);
  const fFault = S.frame(`一次硬件故障打乱了模 q 的那一半：寄存器里的 ${sq} 变成了 ${bad}。模 p 的那一半没有受影响。`,
    `A hardware fault corrupts the half modulo q: the register holding ${sq} now holds ${bad}. The half modulo p is untouched.`);
  const fOut = S.frame(`CRT 把 (${sp} mod ${p}, ${bad} mod ${q}) 拼成 s̃ = ${faulty} 并发出。正确签名应是 ${s}。`,
    `CRT recombines (${sp} mod ${p}, ${bad} mod ${q}) into s̃ = ${faulty}, which is released. The correct signature would have been ${s}.`);
  S.add(arrow(bx[0] + bw - 20, laneY[1] + 20, bx[1], laneY[1] + 20, {a: f2, label: `^${dq}`}),
    box(bx[1], laneY[1], bw, 40, `s_q = ${sq}`, '', {a: f2, z: fFault - 1, cls: 'accent'}),
    box(bx[1], laneY[1], bw, 40, `s_q = ${bad}`, T('故障', 'fault'), {a: fFault, cls: 'warn'}),
    arrow(bx[1] + bw, laneY[0] + 20, 450, 110, {a: fOut}), arrow(bx[1] + bw, laneY[1] + 20, 450, 128, {a: fOut}),
    box(450, 96, 70, 46, 'CRT', '', {a: fOut}), arrow(520, 119, 556, 119, {a: fOut}),
    box(556, 96, 100, 46, `s̃ = ${faulty}`, T(`应为 ${s}`, `should be ${s}`), {a: fOut, cls: 'warn'}));
  const fV = S.frame(`攻击者只有 N、e、m 和 s̃。计算 s̃^e mod N = ${v} ≠ ${m}：签名是错的。再算 s̃^e − m ≡ ${diff} (mod N)。`,
    `The attacker has N, e, m and s̃ only. Compute s̃^e mod N = ${v} ≠ ${m}: the signature is wrong. Then s̃^e − m ≡ ${diff} (mod N).`);
  const fLanes = S.frame(`看不见的两半：模 ${p} 那一半是正确的，所以 s̃^e ≡ m (mod ${p})，${diff} ≡ 0；模 ${q} 那一半是错的，${diff} ≡ ${diff % q} ≠ 0 (mod ${q})。`,
    `The two hidden halves: modulo ${p} the half was correct, so s̃^e ≡ m (mod ${p}) and ${diff} ≡ 0; modulo ${q} it was wrong, and ${diff} ≡ ${diff % q} ≠ 0 (mod ${q}).`);
  const fEnd = S.frame(`所以 ${diff} 被 ${p} 整除而不被 ${q} 整除，gcd(${diff}, ${N}) = ${g}：${N} = ${p} × ${q}。条件是恰好一半出错；签名者在发出前验证 s^e ≡ m 就能挡住这一攻击。`,
    `So ${diff} is divisible by ${p} but not by ${q}, and gcd(${diff}, ${N}) = ${g}: ${N} = ${p} × ${q}. It needs exactly one wrong half; a signer who checks s^e ≡ m before releasing s blocks the attack.`);
  S.add(path('M606 142 L606 206 L95 206 L95 234', {a: fV, cls: 'dash', arrow: true}), text(600, 220, T('公开发出', 'released'), {cls: 'an-xs', anchor: 'end', a: fV}),
    text(20, 228, T('攻击者', 'attacker'), {cls: 'an-l', anchor: 'start', a: fV}),
    box(20, 238, 150, 44, `s̃^${e} mod N = ${v}`, `≠ m = ${m}`, {a: fV}), arrow(170, 260, 196, 260, {a: fV}),
    box(196, 238, 140, 44, `s̃^e − m ≡ ${diff}`, '', {a: fV, h: fV}),
    arrow(336, 252, 366, 230, {a: fLanes}), arrow(336, 268, 366, 290, {a: fLanes}),
    box(366, 210, 156, 38, `${diff} mod ${p} = 0`, '', {a: fLanes, cls: 'accent'}),
    box(366, 272, 156, 38, `${diff} mod ${q} = ${diff % q}`, '', {a: fLanes, cls: 'warn'}),
    arrow(522, 229, 542, 252, {a: fEnd}), box(542, 238, 124, 44, `gcd = ${g}`, `${N} = ${p} × ${q}`, {a: fEnd, cls: 'accent'}));
  return S.done({input: `N = ${N},  e = ${e},  m = ${m},  s̃ = ${faulty}`});
}

/* ---- an unpadded small message never wraps around N ---- */

function messageRecovery() {
  const N = 3233n, e = 3n, c = 1728n, top = iroot(N, 3), wrapM = top + 1n, wrapC = modpow(wrapM, e, N);
  const steps = [];
  let lo = 0n, hi = top, m = null;
  while (lo <= hi) {
    const mid = (lo + hi) / 2n, cube = mid ** e;
    steps.push({lo, hi, mid, cube, cmp: cube < c ? -1 : cube > c ? 1 : 0});
    if (cube === c) { m = mid; break; }
    if (cube < c) lo = mid + 1n; else hi = mid - 1n;
  }
  if (m == null || modpow(m, e, N) !== c || m ** e >= N || wrapM ** e < N || iroot(wrapC, 3) ** 3n === wrapC) throw Error('message: the demo does not show a clean integer root');
  const S = new Scene(680, 290), X = v => 40 + Number(v) / Number(N) * 560, axis = 96;
  S.frame(`密文 c = m³ mod N。一般情况下模 N 开立方根需要知道 N 的分解。这里没有填充，消息 m 很小：先看 m³ 会不会超过 N。`,
    `The ciphertext is c = m³ mod N. In general, taking cube roots modulo N needs the factors of N. Here there is no padding and the message m is small: first ask whether m³ ever exceeds N.`);
  S.add(text(20, 26, `N = ${N},  e = ${e},  c = ${c}`, {cls: 'an-b', anchor: 'start'}),
    line(X(0), axis, X(N), axis), line(X(0), axis - 6, X(0), axis + 6), text(X(0), axis + 20, '0', {cls: 'an-xs'}),
    line(X(N), axis - 10, X(N), axis + 10, {cls: 'warn'}), text(X(N), axis + 22, `N = ${N}`, {cls: 'an-l'}));
  const f1 = S.frame(`1³ 到 ${top}³ 都小于 N = ${N}，而 ${wrapM}³ = ${wrapM ** e} 已超过 N。所以只要 m ≤ ${top}，加密时根本不取模：c 就是整数 m³。`,
    `The cubes 1³ … ${top}³ all lie below N = ${N}, while ${wrapM}³ = ${wrapM ** e} already exceeds it. So for any m ≤ ${top}, encryption never reduces modulo N: c is the ordinary integer m³.`);
  for (let k = 1n; k <= top; k++) S.add(line(X(k ** e), axis - 7, X(k ** e), axis, {a: f1}), k >= 8n ? text(X(k ** e), axis - 12, `${k}³`, {cls: 'an-xs', a: f1}) : '');
  S.add(path(`M${X(wrapM ** e)} ${axis} Q${X(wrapM ** e) + 30} ${axis + 40} ${X(N) - 40} ${axis + 46} L${X(wrapC) + 30} ${axis + 46} Q${X(wrapC)} ${axis + 40} ${X(wrapC)} ${axis + 6}`, {a: f1, cls: 'dash', arrow: true}),
    circle(X(wrapM ** e), axis, 4, {a: f1, cls: 'warn'}), text(X(wrapM ** e), axis - 12, `${wrapM}³`, {cls: 'an-xs', anchor: 'end', a: f1}),
    text(X(N) / 2 + 40, axis + 60, T(`${wrapM}³ 回绕到 ${wrapC}`, `${wrapM}³ wraps around to ${wrapC}`), {cls: 'an-xs', a: f1}));
  const f2 = S.frame(`c = ${c} 落在这段“不回绕”的范围里。若消息这么小，m 就是整数 ${c} 的普通立方根；普通的根很好求，用二分法在 0…${top} 里找。`,
    `c = ${c} lies in this no-wrap range. If the message is that small, m is the ordinary cube root of the integer ${c}, and ordinary roots are easy: bisect over 0 … ${top}.`);
  S.add(circle(X(c), axis, 5.5, {a: f2}), text(X(c), axis + 22, `c = ${c}`, {cls: 'an-l', a: f2}));
  const cx = i => 40 + i * 30;
  for (let i = 0n; i <= top; i++) {
    const out = steps.findIndex(st => i < st.lo || i > st.hi);
    S.add(cell(cx(Number(i)), 196, 26, 24, String(i), {a: f2, s: i === m ? {[f2 + steps.length]: 'ok'} : out > 0 ? {[f2 + out]: 'no'} : null}));
  }
  S.add(text(cx(0), 186, T('候选 m', 'candidate m'), {cls: 'an-s', anchor: 'start', a: f2}));
  const frames = steps.map(st => (st.cmp
    ? S.frame(`区间 [${st.lo}, ${st.hi}]，取中点 ${st.mid}：${st.mid}³ = ${st.cube} ${st.cmp < 0 ? '<' : '>'} ${c}，所以 m ${st.cmp < 0 ? `> ${st.mid}` : `< ${st.mid}`}，丢掉另一半。`,
      `Interval [${st.lo}, ${st.hi}], midpoint ${st.mid}: ${st.mid}³ = ${st.cube} ${st.cmp < 0 ? '<' : '>'} ${c}, so m ${st.cmp < 0 ? '>' : '<'} ${st.mid}; drop the other half.`)
    : S.frame(`中点 ${st.mid}：${st.mid}³ = ${st.cube} = c，正好相等。重新加密检验：${m}³ mod ${N} = ${modpow(m, e, N)} = c，所以 m = ${m}。`,
      `Midpoint ${st.mid}: ${st.mid}³ = ${st.cube} = c exactly. Re-encrypt to check: ${m}³ mod ${N} = ${modpow(m, e, N)} = c, so m = ${m}.`)));
  S.add(mover(TIP, steps.map((st, i) => [frames[i], [cx(Number(st.mid)) + 13, 192]]), {a: frames[0]}));
  steps.forEach((st, i) => S.add(text(500, 202 + i * 18, `${st.mid}³ = ${st.cube} ${st.cmp < 0 ? '<' : st.cmp > 0 ? '>' : '='} c`, {cls: 'an-m', anchor: 'start', a: frames[i], h: frames[i]})));
  const fEnd = S.frame(`m = ${m}，全程没有分解 ${N}。反例：m = ${wrapM} 时 c = ${wrapC}，${wrapC} 的立方根不是整数，方法失效。条件就是 m^e < N：填充（如 OAEP）让 m 又大又随机，必然回绕。广播攻击用中国剩余定理把多个模数拼成更大的“不回绕”范围，道理相同。`,
    `m = ${m}, and ${N} was never factored. Counter-example: for m = ${wrapM}, c = ${wrapC}, whose cube root is not an integer, and the method fails. The condition is m^e < N; padding such as OAEP makes m large and random, so it always wraps. The broadcast attack uses the Chinese remainder theorem to combine several moduli into a larger no-wrap range — the same idea.`);
  S.add(text(340, 276, T(`m = ${m}：${m}³ = ${c} < N，未取模`, `m = ${m}: ${m}³ = ${c} < N, never reduced`), {cls: 'an-ok', a: fEnd}));
  return S.done({input: `N = ${N},  e = ${e},  c = ${c}`});
}

/* ---- φ(N) or a key pair (e, d) gives the factors ---- */

function fromPhi() {
  const N = 3233n, phi = 3120n, Ssum = N + 1n - phi, D = Ssum * Ssum - 4n * N, r = isqrt(D), p = (Ssum - r) / 2n, q = (Ssum + r) / 2n;
  if (r * r !== D || p * q !== N || (p - 1n) * (q - 1n) !== phi) throw Error('totient: the demo φ is wrong');
  const v = Number(Ssum) / 2, h = Number(r) / 2, x0 = v - 1.7 * h, x1 = v + 1.7 * h, f = x => x * x - Number(Ssum) * x + Number(N);
  const yMin = f(v), yMax = f(x0), PX = x => 350 + (x - x0) / (x1 - x0) * 270, PY = y => 250 - (y - yMin) / (yMax - yMin) * 190;
  const S = new Scene(680, 290);
  S.frame(`已知 N = ${N} 和 φ(N) = ${phi}。未知的 p、q 满足两个方程：pq = N，(p − 1)(q − 1) = φ。两个方程、两个未知数。`,
    `Given N = ${N} and φ(N) = ${phi}. The unknown p and q satisfy two equations: pq = N and (p − 1)(q − 1) = φ. Two equations, two unknowns.`);
  S.add(text(20, 26, `N = ${N},  φ(N) = ${phi}`, {cls: 'an-b', anchor: 'start'}),
    text(20, 62, 'pq = N', {cls: 'an-m', anchor: 'start'}), text(20, 84, '(p − 1)(q − 1) = φ', {cls: 'an-m', anchor: 'start'}));
  const f1 = S.frame(`展开第二个方程：φ = pq − (p + q) + 1 = N − (p + q) + 1。所以和 S = p + q = N + 1 − φ = ${Ssum}。`,
    `Expand the second equation: φ = pq − (p + q) + 1 = N − (p + q) + 1. So the sum is S = p + q = N + 1 − φ = ${Ssum}.`);
  const f2 = S.frame(`知道和 S 与积 N，p、q 就是 x² − Sx + N = x² − ${Ssum}x + ${N} 的两个根（Vieta）。右图是这条抛物线。`,
    `Knowing the sum S and the product N, p and q are the two roots of x² − Sx + N = x² − ${Ssum}x + ${N} (Vieta). The parabola is on the right.`);
  const f3 = S.frame(`判别式 Δ = S² − 4N = ${Ssum * Ssum} − ${4n * N} = ${D} = ${r}²。两根对称地位于顶点 S/2 = ${v} 两侧，各相距 √Δ/2 = ${h}。`,
    `The discriminant is Δ = S² − 4N = ${Ssum * Ssum} − ${4n * N} = ${D} = ${r}². The roots sit symmetrically about the vertex S/2 = ${v}, each √Δ/2 = ${h} away.`);
  const f4 = S.frame(`p = (S − √Δ)/2 = (${Ssum} − ${r})/2 = ${p}，q = (S + √Δ)/2 = ${q}。`, `p = (S − √Δ)/2 = (${Ssum} − ${r})/2 = ${p} and q = (S + √Δ)/2 = ${q}.`);
  const f5 = S.frame(`验证：${p} × ${q} = ${N}，${p - 1n} × ${q - 1n} = ${phi}。知道 φ(N) 就等于知道分解，只差一次开平方。`,
    `Check: ${p} × ${q} = ${N} and ${p - 1n} × ${q - 1n} = ${phi}. Knowing φ(N) is as good as knowing the factors: it costs one square root.`);
  const pts = Array.from({length: 61}, (_, i) => { const x = x0 + (x1 - x0) * i / 60; return `${PX(x).toFixed(1)} ${PY(f(x)).toFixed(1)}`; });
  S.add(text(20, 116, `S = p + q = N + 1 − φ = ${Ssum}`, {cls: 'an-m', anchor: 'start', a: f1, h: f1}),
    text(20, 148, `x² − ${Ssum}x + ${N} = 0`, {cls: 'an-m', anchor: 'start', a: f2, h: f2}),
    text(20, 180, `Δ = S² − 4N = ${D} = ${r}²`, {cls: 'an-m', anchor: 'start', a: f3, h: f3}),
    text(20, 212, `p, q = (${Ssum} ∓ ${r})/2 = ${p}, ${q}`, {cls: 'an-m', anchor: 'start', a: f4, h: f4}),
    box(20, 232, 260, 40, `${N} = ${p} × ${q}`, `${p - 1n} × ${q - 1n} = ${phi}`, {cls: 'accent', a: f5}),
    line(PX(x0), PY(0), PX(x1), PY(0), {a: f2}), path(`M${pts.join(' L')}`, {a: f2, draw: true, cls: 'accent'}),
    text(PX(x1) + 4, PY(0) + 4, 'y = 0', {cls: 'an-xs', anchor: 'start', a: f2}),
    line(PX(v), PY(0) - 12, PX(v), PY(yMin) + 12, {a: f3, cls: 'dash'}), text(PX(v), PY(yMin) + 26, `S/2 = ${v}`, {cls: 'an-xs', a: f3}),
    line(PX(v - h), PY(0) - 18, PX(v + h), PY(0) - 18, {a: f3, cls: 'warn'}), line(PX(v - h), PY(0) - 23, PX(v - h), PY(0) - 13, {a: f3, cls: 'warn'}), line(PX(v + h), PY(0) - 23, PX(v + h), PY(0) - 13, {a: f3, cls: 'warn'}),
    text(PX(v), PY(0) - 26, `√Δ = ${r}`, {cls: 'an-l', a: f3}),
    [p, q].map((x, i) => [circle(PX(Number(x)), PY(0), 5.5, {a: f4, cls: 'warn'}), text(PX(Number(x)) + (i ? 8 : -8), PY(0) + 18, `${i ? 'q' : 'p'} = ${x}`, {cls: 'an-l', anchor: i ? 'start' : 'end', a: f4})]));
  return S.done({input: `N = ${N},  φ(N) = ${phi}`, title: T('一、从 φ(N)：解一个二次方程', '1. From φ(N): one quadratic equation'),
    lead: T('φ(N) 给出 p + q，N 给出 pq；和与积一起确定两个数。', 'φ(N) gives p + q and N gives pq; a sum and a product pin down the two numbers.')});
}

function fromKeyPair() {
  const N = 3233n, e = 17n, d = 2753n, p = 53n, q = 61n, K = e * d - 1n, lam = (p - 1n) * (q - 1n) / gcd(p - 1n, q - 1n);
  let t = K, s = 0;
  while (t % 2n === 0n) { t /= 2n; s++; }
  const chain = a => { const out = [modpow(a, t, N)]; for (let i = 0; i < s; i++) out.push(out.at(-1) ** 2n % N); return out; };
  const runs = [2n, 3n].map(a => {
    const xs = chain(a), i = xs.findIndex((x, j) => j + 1 < xs.length && xs[j + 1] === 1n && x !== 1n);
    return {a, xs, i, x: xs[i], split: xs[i] !== N - 1n};
  });
  const [bad, good] = runs, g = gcd(good.x - 1n, N);
  if (K % lam || bad.split || !good.split || g === 1n || g === N || p * q !== N) throw Error('totient: the demo bases do not behave as described');
  const S = new Scene(680, 320), bx = i => 120 + i * 108, rows = [62, 186];
  const lane = (x, m) => signed(x % m, m);
  S.frame(`这次没有 φ，只有一对密钥 e = ${e}、d = ${d}。K = ed − 1 = ${K} 是 λ(N) = ${lam} 的倍数，所以对每个与 N 互素的 a 都有 a^K ≡ 1。把 K 写成 2${sup(s)} · ${t}。`,
    `This time there is no φ, only a key pair e = ${e}, d = ${d}. K = ed − 1 = ${K} is a multiple of λ(N) = ${lam}, so a^K ≡ 1 for every a coprime to N. Write K = 2${sup(s)} · ${t}.`);
  S.add(text(20, 26, `N = ${N},  e = ${e},  d = ${d}`, {cls: 'an-b', anchor: 'start'}), text(660, 26, `K = ed − 1 = 2${sup(s)}·${t}`, {cls: 'an-m', anchor: 'end'}));
  const frames = [];
  runs.forEach((run, k) => {
    const y = rows[k];
    frames.push(S.frame(run.split
      ? `换 a = ${run.a}：x₀ = ${run.a}^${t} mod N = ${run.xs[0]}，平方得 ${run.xs.slice(1, run.i + 2).join(' → ')}。${run.x}² ≡ 1，而 ${run.x} 既不是 1 也不是 −1。`
      : `取 a = ${run.a}：x₀ = ${run.a}^${t} mod N = ${run.xs[0]}，再反复平方：${run.xs.slice(1, run.i + 2).map(x => signed(x, N)).join(' → ')}。链经过 −1 才到 1，平方根 −1 是平凡的，没有信息。`,
    run.split
      ? `Try a = ${run.a}: x₀ = ${run.a}^${t} mod N = ${run.xs[0]}, squaring gives ${run.xs.slice(1, run.i + 2).join(' → ')}. Now ${run.x}² ≡ 1 although ${run.x} is neither 1 nor −1.`
      : `Take a = ${run.a}: x₀ = ${run.a}^${t} mod N = ${run.xs[0]}, then square repeatedly: ${run.xs.slice(1, run.i + 2).map(x => signed(x, N)).join(' → ')}. The chain reaches 1 through −1, a trivial square root of 1: no information.`));
    const at = frames.at(-1);
    S.add(text(20, y + 22, `a = ${run.a}`, {cls: 'an-b', anchor: 'start', a: at}),
      text(20, y + 52, 'mod 53', {cls: 'an-xs', anchor: 'start', a: at}), text(20, y + 68, 'mod 61', {cls: 'an-xs', anchor: 'start', a: at}),
      run.xs.map((x, j) => [
        j ? arrow(bx(j - 1) + 88, y + 16, bx(j), y + 16, {a: at, label: '²'}) : '',
        box(bx(j), y, 88, 32, signed(x, N), `x${'₀₁₂₃₄₅₆'[j]}`, {a: at, cls: j === run.i ? (run.split ? 'warn' : '') : '', s: j > run.i + 1 ? {[at]: 'no'} : null}),
        text(bx(j) + 44, y + 52, lane(x, p), {cls: 'an-m', a: at + 1, s: j > run.i + 1 ? {[at + 1]: 'no'} : null}), text(bx(j) + 44, y + 68, lane(x, q), {cls: 'an-m', a: at + 1, s: j > run.i + 1 ? {[at + 1]: 'no'} : null}),
      ]));
    frames.push(S.frame(run.split
      ? `原因在两个看不见的影子里：模 53 时 ${run.x} ≡ ${lane(run.x, p)}，模 61 时 ${run.x} ≡ ${lane(run.x, q)}。两边在不同的步数到达 1，于是 x² ≡ 1 而 x ≢ ±1：这是 1 的非平凡平方根。`
      : `为什么失败：模 53 与模 61 两个影子在同一步变成 −1，又在同一步到达 1。x ≡ −1 在两边同时成立，gcd(x − 1, N) = 1。`,
    run.split
      ? `The reason lies in the two hidden shadows: modulo 53, ${run.x} ≡ ${lane(run.x, p)}; modulo 61, ${run.x} ≡ ${lane(run.x, q)}. The two sides reach 1 at different steps, so x² ≡ 1 while x ≢ ±1: a non-trivial square root of 1.`
      : `Why it fails: the shadows modulo 53 and modulo 61 turn into −1 at the same step and reach 1 at the same step. x ≡ −1 holds on both sides, and gcd(x − 1, N) = 1.`));
    S.add(rect(bx(run.i) - 4, y + 38, 96, 38, {cls: run.split ? 'warn ghost' : 'ghost', rx: 6, a: frames.at(-1)}));
  });
  const fEnd = S.frame(`x² − 1 = (x − 1)(x + 1) ≡ 0 (mod N)，但两个因子都不被 N 整除：61 | x − 1 = ${good.x - 1n}，53 | x + 1。gcd(${good.x - 1n}, ${N}) = ${g}，${N} = ${N / g} × ${g}。每个随机底数至少以 1/2 的概率成功，失败就换一个。`,
    `x² − 1 = (x − 1)(x + 1) ≡ 0 (mod N), but neither factor is divisible by N: 61 | x − 1 = ${good.x - 1n} and 53 | x + 1. gcd(${good.x - 1n}, ${N}) = ${g}, so ${N} = ${N / g} × ${g}. Each random base succeeds with probability at least 1/2; on failure take another.`);
  S.add(box(440, 270, 230, 42, `gcd(${good.x - 1n}, ${N}) = ${g}`, `${N} = ${N / g} × ${g}`, {cls: 'accent', a: fEnd}));
  return S.done({input: `N = ${N},  e = ${e},  d = ${d}`, title: T('二、从私钥 d：找 1 的非平凡平方根', '2. From the private exponent d: a non-trivial square root of 1'),
    lead: T('只知道 d 时，ed − 1 是群指数 λ(N) 的倍数。从随机底数出发沿平方链往回看，模 p 与模 q 两个影子到达 1 的步数一旦不同，就得到 1 的非平凡平方根，一次 gcd 给出因子。',
      'With only d, ed − 1 is a multiple of the group exponent λ(N). Walk the squaring chain from a random base: as soon as the shadows modulo p and modulo q reach 1 at different steps, the chain holds a non-trivial square root of 1, and one gcd gives a factor.')});
}

/* ---- small roots: the Coppersmith / Howgrave-Graham lattice (algorithms/coppersmith.py) ---- */

const LATTICES = new Map();
const lg = v => Math.log2(Number(v));
const powName = (base, e) => (e === 0 ? '' : e === 1 ? base : `${base}${sup(e)}`);
const polyText = h => h.map((c, k) => [c, k]).filter(([c]) => c).reverse().map(([c, k], i) => {
  const mag = c < 0n ? -c : c, sign = c < 0n ? (i ? ' − ' : '−') : (i ? ' + ' : '');
  return `${sign}${mag === 1n && k ? '' : mag}${k ? powName('x', k) : ''}`;
}).join('');

/** Rows x^j·N^(m−i)·f^i (i < m, j < δ) and x^j·f^m (j < t), column k scaled by X^k; LLL; the
 *  reduced rows read back as integer polynomials. `beta` = [num, den] is the promise b ≥ N^β for
 *  the unknown modulus b | N (β = 1 when the modulus is N itself). Cached: builders rerun. */
function smallRoot(N, f, X, m, t, beta = [1, 1]) {
  const key = [N, ...f, X, m, t, ...beta].join(',');
  if (LATTICES.has(key)) return LATTICES.get(key);
  const deg = f.length - 1;
  if (mod(f[deg], N) !== 1n) throw Error('lattice: f must be monic modulo N');
  const g = f.map(c => { const v = mod(c, N); return v > N / 2n ? v - N : v; });
  g[deg] = 1n;
  const powers = [[1n]];
  for (let i = 0; i < m; i++) powers.push(polyMul(powers[i], g));
  const dim = deg * m + t, rows = [], labels = [];
  const put = (poly, scale, j, label) => { const row = Array(dim).fill(0n); poly.forEach((c, k) => { row[k + j] = c * scale * X ** BigInt(k + j); }); rows.push(row); labels.push(label); };
  for (let i = 0; i < m; i++) for (let j = 0; j < deg; j++) put(powers[i], N ** BigInt(m - i), j, [powName('x', j), powName('N', m - i), powName('f', i)].filter(Boolean).join('·') || '1');
  for (let j = 0; j < t; j++) put(powers[m], 1n, j, [powName('x', j), powName('f', m)].filter(Boolean).join('·'));
  const reduced = lll(rows);
  const polys = reduced.map(row => row.map((v, k) => { if (v % X ** BigInt(k)) throw Error('lattice: row outside the scaled lattice'); return v / X ** BigInt(k); }));
  const norm2 = reduced[0].reduce((s, v) => s + v * v, 0n), [num, den] = beta.map(BigInt);
  const out = {rows, labels, reduced, polys, dim, deg, g, h: polys[0], norm2, certified: (BigInt(dim) * norm2) ** den < N ** (2n * BigInt(m) * num),
    rowBits: Math.max(...rows.flat().filter(Boolean).map(v => lg(v < 0n ? -v : v))), hBound: lg(BigInt(dim) * norm2) / 2};
  LATTICES.set(key, out);
  return out;
}

/** A matrix drawn as a heat map: one square per entry, darker for more bits, blank for 0. */
function heat(rows, x, y, c, maxBits, o = {}) {
  const lo = o.lo || 0, cap = o.cap || 1;
  return rows.map((row, i) => row.map((v, j) => {
    const b = v ? lg(v < 0n ? -v : v) : 0, op = v ? 0.1 + (cap - 0.1) * Math.max(0, Math.min(1, (b - lo) / (maxBits - lo))) : 1;
    return `<rect x="${x + j * c}" y="${y + i * c}" width="${c - 1.5}" height="${c - 1.5}" rx="2" class="an-heat${v ? '' : ' zero'}" style="fill-opacity:${op.toFixed(2)}"${timing(o)}/>`;
  }).join('')).join('');
}

/** Horizontal bars for sizes in bits: items [{label, bits, cls, a}]. */
const bitBars = (items, x, y, w, maxBits) => items.map((it, i) => [
  text(x - 6, y + i * 22 + 12, it.label, {cls: 'an-s', anchor: 'end', a: it.a}),
  `<rect x="${x}" y="${y + i * 22}" width="${(w * it.bits / maxBits).toFixed(1)}" height="15" rx="3" class="an-bar${it.cls ? ` ${it.cls}` : ''}"${timing({a: it.a, h: it.h})}/>`,
  text(x + w * it.bits / maxBits + 6, y + i * 22 + 12, T(`≈ ${it.bits.toFixed(1)} 位`, `≈ ${it.bits.toFixed(1)} bits`), {cls: 'an-m', anchor: 'start', a: it.a}),
]);

function coppersmithIdea() {
  const N = 10001n, f = [-222n, 5000n, 10n, 1n], X = 10n;
  const pts = [];
  for (let x = -X; x <= X; x++) { const v = polyEval(f, x), res = mod(v, N); pts.push({x, v, c: res > N / 2n ? res - N : res}); }
  const hits = pts.filter(o => o.c === 0n), real = realRoots(f);
  if (hits.length !== 1 || hits[0].v === 0n || real.some(x => Number.isInteger(x))) throw Error('coppersmith: the demo polynomial is not as described');
  const r = hits[0].x, k = hits[0].v / N, half = Number(N) / 2, lo = pts.reduce((a, o) => (o.v < a ? o.v : a), pts[0].v), hi = pts.reduce((a, o) => (o.v > a ? o.v : a), pts[0].v);
  const PX = x => 330 + Number(x) * 26, Y0 = 152, PY = v => Y0 - Math.sign(v) * Math.log10(1 + Math.abs(v)) / Math.log10(1 + half) * 92;
  const S = new Scene(680, 320);
  S.frame(`求 |r| < X = ${X} 使 f(r) ≡ 0 (mod N)。每根竖线是一个整数 x 处的 f(x) mod N（取 −N/2 到 N/2 之间的代表，纵轴为对数刻度）。模 N 的根就是长度为 0 的竖线。`,
    `Find |r| < X = ${X} with f(r) ≡ 0 (mod N). Each stem is f(x) mod N at an integer x (the representative between −N/2 and N/2, on a logarithmic axis). A root modulo N is a stem of length 0.`);
  S.add(text(20, 26, `N = ${N},  f(x) = ${polyText(f)},  X = ${X}`, {cls: 'an-b', anchor: 'start'}),
    line(PX(-X) - 8, Y0, PX(X) + 8, Y0),
    [10, 100, 1000].flatMap(v => [v, -v]).map(v => [line(PX(-X) - 8, PY(v), PX(X) + 8, PY(v), {cls: 'dash'}), text(PX(-X) - 14, PY(v) + 3.5, `${v < 0 ? '−' : ''}${Math.abs(v)}`, {cls: 'an-xs', anchor: 'end'})]),
    text(PX(-X) - 14, PY(half) + 3.5, 'N/2', {cls: 'an-xs', anchor: 'end'}), text(PX(-X) - 14, PY(-half) + 3.5, '−N/2', {cls: 'an-xs', anchor: 'end'}), text(PX(-X) - 14, Y0 + 3.5, '0', {cls: 'an-xs', anchor: 'end'}),
    pts.map(o => [line(PX(o.x), Y0, PX(o.x), PY(Number(o.c)), {cls: o.c ? '' : 'warn'}), circle(PX(o.x), PY(Number(o.c)), 3.2, {cls: 'ghost', s: o.x === r ? {2: 'hit'} : null})]),
    [-X, -5n, 0n, 5n, X].map(x => text(PX(x), 262, String(x).replace('-', '−'), {cls: 'an-xs'})), text(PX(X) + 12, 262, 'x', {cls: 'an-xs', anchor: 'start'}),
    text(660, 52, T('f(x) mod N（对数刻度）', 'f(x) mod N (log scale)'), {cls: 'an-s', anchor: 'end'}));
  const f1 = S.frame(`在整数上，f(x) 在这个区间里从 ${lo} 变到 ${hi}，f(x) = 0 只有一个实根 x ≈ ${real[0].toFixed(3)}，不是整数：直接解方程什么也得不到。偶数 x 的值离 N 的倍数很近，但“很近”不算。`,
    `Over the integers, f(x) runs from ${lo} to ${hi} on this interval, and f(x) = 0 has a single real root, x ≈ ${real[0].toFixed(3)}, which is not an integer: solving the equation finds nothing. At even x the value comes close to a multiple of N, but close does not count.`);
  S.add(text(20, 290, T(`整数上 f(x) = 0 只在 x ≈ ${real[0].toFixed(3)}`, `over ℤ, f(x) = 0 only at x ≈ ${real[0].toFixed(3)}`), {cls: 'an-l', anchor: 'start', a: f1}), circle(PX(real[0]), Y0, 3.5, {a: f1, cls: 'warn'}));
  const f2 = S.frame(`x = ${r}：f(${r}) = ${hits[0].v} = ${k}·N，余数正好是 0。所以 r = ${r} 是模 N 的根，尽管 f(${r}) ≠ 0。`,
    `At x = ${r}: f(${r}) = ${hits[0].v} = ${k}·N, so the remainder is exactly 0. r = ${r} is a root modulo N, although f(${r}) ≠ 0.`);
  S.add(circle(PX(r), Y0, 7, {a: f2, cls: 'warn'}), line(PX(r), Y0 + 10, PX(r), 272, {a: f2, cls: 'dash'}), text(PX(r), 286, `f(${r}) = ${k}N`, {cls: 'an-l', a: f2}));
  const f3 = S.frame(`这里 ${2n * X + 1n} 个值可以挨个试。Coppersmith 方法针对的是 X 大到无法试的情形：对 δ 次的 f，它能找出全部 |r| < N^(1/δ − ε) 的根；而不知道分解时，一般没有办法求模 N 的根。`,
    `Here the ${2n * X + 1n} values can simply be tried. Coppersmith's method is for X far too large to try: for f of degree δ it finds every root with |r| < N^(1/δ − ε), whereas without the factors nothing general is known for roots modulo N.`);
  S.parts.unshift(rect(PX(-X) - 8, 46, PX(X) - PX(-X) + 16, 224, {cls: 'band', rx: 4, a: f3}));
  S.add(text(668, 84, '|x| ≤ X', {cls: 'an-l', anchor: 'end', a: f3}));
  const f4 = S.frame(`思路：造一个多项式 h，它在 r 处同样是 N^m 的倍数，但在整个区间 |x| ≤ X 上的值都小于 N^m。一个比 N^m 还小的 N^m 的倍数只能是 0，于是 h(r) = 0 在整数上成立；整数多项式的根很好求。下一段用格来造 h。`,
    `The plan: build a polynomial h that is again a multiple of N^m at r, but whose values on the whole interval |x| ≤ X are smaller than N^m. A multiple of N^m that is smaller than N^m is 0, so h(r) = 0 over the integers, and roots of integer polynomials are easy to find. The next scene builds h with a lattice.`);
  S.add(box(474, 272, 198, 44, T('|h(x)| < Nᵐ（|x| ≤ X）', '|h(x)| < Nᵐ on |x| ≤ X'), T('且 Nᵐ | h(r) ⇒ h(r) = 0', 'and Nᵐ | h(r)  ⇒  h(r) = 0'), {cls: 'accent', a: f4}));
  return S.done({input: `N = ${N},  f(x) = ${polyText(f)},  X = ${X}`, title: T('一、模 N 的小根与整数根', '1. A small root modulo N is not a root over ℤ'),
    lead: T('求模 N 的根一般和分解一样难，求整数多项式的根却很容易。Coppersmith 方法把前者变成后者：只要根足够小。',
      'Finding roots modulo N is in general as hard as factoring, while roots of an integer polynomial are easy. Coppersmith’s method turns the first problem into the second — provided the root is small enough.')});
}

function coppersmithLattice() {
  const N = 10001n, f = [-222n, 5000n, 10n, 1n], X = 10n, m = 3, t = 0, L = smallRoot(N, f, X, m, t);
  const roots = integerRoots(L.h), Nm = N ** BigInt(m), maxBits = L.rowBits;
  if (!L.certified || roots.length !== 1 || polyEval(f, roots[0]) % N || !(L.hBound < lg(Nm))) throw Error('coppersmith: the demo lattice does not certify the root');
  const r = roots[0], hdeg = L.h.findLastIndex(c => c !== 0n), c = 19, ax = 100, bx = 340, y0 = 60;
  const S = new Scene(680, 336);
  S.frame(`取 m = ${m}，t = ${t}：${L.dim} 个移位多项式 x^j·N^(${m}−i)·f(x)^i（i, j = 0, 1, 2）。在 x = r 处它们都被 N³ 整除：N^(${m}−i) 贡献 N^(${m}−i)，f(r)^i 贡献 N^i。按 xᵏ 的系数（第 k 列乘 Xᵏ）排成下三角矩阵，颜色越深位数越多。`,
    `Take m = ${m}, t = ${t}: ${L.dim} shift polynomials x^j·N^(${m}−i)·f(x)^i (i, j = 0, 1, 2). At x = r each is divisible by N³: N^(${m}−i) supplies N^(${m}−i) and f(r)^i supplies N^i. Their coefficients, with column k scaled by Xᵏ, form a lower-triangular matrix; darker means more bits.`);
  S.add(text(20, 26, `N = ${N},  f(x) = ${polyText(f)},  X = ${X},  m = ${m}`, {cls: 'an-b', anchor: 'start'}),
    text(ax, y0 - 8, T(`系数 1, x, …, x${sup(L.dim - 1)}（乘 Xᵏ）`, `coefficients of 1, x, …, x${sup(L.dim - 1)} (× Xᵏ)`), {cls: 'an-xs', anchor: 'start'}),
    L.labels.map((lab, i) => text(ax - 6, y0 + i * c + c / 2 + 3, lab, {cls: 'an-xs', anchor: 'end'})), heat(L.rows, ax, y0, c, maxBits, {lo: 20}),
    text(ax, y0 + L.dim * c + 16, T(`最大元素 ≈ 2^${maxBits.toFixed(0)}`, `largest entry ≈ 2^${maxBits.toFixed(0)}`), {cls: 'an-xs', anchor: 'start'}));
  const f1 = S.frame(`这些行的任意整系数组合 h 仍满足 h(r) ≡ 0 (mod N³)。要找的是系数很小的组合。原来的基很大：最大的一项约 2^${maxBits.toFixed(0)}，而 N³ ≈ 2^${lg(Nm).toFixed(1)}。`,
    `Every integer combination h of these rows still has h(r) ≡ 0 (mod N³). We want one with small coefficients. The basis as built is large: its biggest entry is about 2^${maxBits.toFixed(0)}, while N³ ≈ 2^${lg(Nm).toFixed(1)}.`);
  S.add(rect(ax - 3, y0 - 3, L.dim * c + 4, L.dim * c + 4, {cls: 'warn ghost', rx: 4, a: f1, z: f1}));
  const redBits = Math.max(...L.reduced.flat().filter(Boolean).map(v => lg(v < 0n ? -v : v))), b1 = lg(L.norm2) / 2;
  const f2 = S.frame(`LLL 约化（精确整数运算）把它换成同一个格的一组短而近乎正交的基：最大元素从约 2^${maxBits.toFixed(0)} 降到 2^${redBits.toFixed(0)}，第一行最短，‖b₁‖ ≈ 2^${b1.toFixed(1)}。`,
    `LLL reduction (in exact integer arithmetic) replaces it by a short, nearly orthogonal basis of the same lattice: the largest entry drops from about 2^${maxBits.toFixed(0)} to 2^${redBits.toFixed(0)}, and the first row is the shortest, ‖b₁‖ ≈ 2^${b1.toFixed(1)}.`);
  S.add(arrow(ax + L.dim * c + 8, y0 + L.dim * c / 2, bx - 10, y0 + L.dim * c / 2, {a: f2, label: 'LLL', cls: 'accent'}), heat(L.reduced, bx, y0, c, maxBits, {a: f2, lo: 20}),
    text(bx, y0 + L.dim * c + 16, T(`最大元素 ≈ 2^${redBits.toFixed(0)}，‖b₁‖ ≈ 2^${b1.toFixed(1)}`, `largest entry ≈ 2^${redBits.toFixed(0)},  ‖b₁‖ ≈ 2^${b1.toFixed(1)}`), {cls: 'an-xs', anchor: 'start', a: f2}));
  const f3 = S.frame(`约化后的第一行，第 k 列除以 Xᵏ，就是一个整系数多项式 h(x) = h₀ + h₁x + … + h${'₀₁₂₃₄₅₆₇₈'[hdeg]}x${sup(hdeg)}。`,
    `The first reduced row, with column k divided by Xᵏ, is an integer polynomial h(x) = h₀ + h₁x + … + h${'₀₁₂₃₄₅₆₇₈'[hdeg]}x${sup(hdeg)}.`);
  S.add(rect(bx - 2, y0 - 2, L.dim * c + 2, c + 2, {cls: 'warn ghost', rx: 3, a: f3}),
    text(530, y0 - 8, T('h 的系数', 'coefficients of h'), {cls: 'an-xs', anchor: 'start', a: f3}),
    L.h.slice(0, hdeg + 1).map((v, k) => text(530, y0 + 8 + k * 19, `h${'₀₁₂₃₄₅₆₇₈'[k]} = ${String(v).replace('-', '−')}`, {cls: 'an-m', anchor: 'start', a: f3})));
  const f4 = S.frame(`对 |x| ≤ X：|h(x)| ≤ ∑|hₖ|Xᵏ ≤ √${L.dim}·‖b₁‖ ≈ 2^${L.hBound.toFixed(1)}，小于 N³ ≈ 2^${lg(Nm).toFixed(1)}（Howgrave-Graham 的判据）。`,
    `For |x| ≤ X: |h(x)| ≤ ∑|hₖ|Xᵏ ≤ √${L.dim}·‖b₁‖ ≈ 2^${L.hBound.toFixed(1)}, below N³ ≈ 2^${lg(Nm).toFixed(1)} (Howgrave-Graham's criterion).`);
  S.add(bitBars([{label: `√${L.dim}·‖b₁‖`, bits: L.hBound, cls: 'accent', a: f4}, {label: 'N³', bits: lg(Nm), cls: 'warn', a: f4}], 120, 262, 280, maxBits));
  const f5 = S.frame(`所以 h(r) 是 N³ 的倍数，绝对值却小于 N³：h(r) = 0 在整数上成立。h 的整数根只有 ${roots.join('、')}。`,
    `So h(r) is a multiple of N³ whose absolute value is smaller than N³: h(r) = 0 over the integers. The only integer root of h is ${roots.join(', ')}.`);
  S.add(text(530, 268, `h(${r}) = ${polyEval(L.h, r)}`, {cls: 'an-m', anchor: 'start', a: f5, h: f5}));
  const fEnd = S.frame(`检验：f(${r}) = ${polyEval(f, r)} = ${polyEval(f, r) / N} × ${N}。得到的是模 N 的根 r = ${r}，不是 N 的因子。δ = 3 时定理覆盖的范围约到 N^(1/3) ≈ ${Math.cbrt(Number(N)).toFixed(1)}，这里 X = ${X}。`,
    `Check: f(${r}) = ${polyEval(f, r)} = ${polyEval(f, r) / N} × ${N}. The output is the root r = ${r} modulo N, not a factor of N. With δ = 3 the theorem reaches about N^(1/3) ≈ ${Math.cbrt(Number(N)).toFixed(1)}; here X = ${X}.`);
  S.add(text(530, 296, `r = ${r}`, {cls: 'an-ok', anchor: 'start', a: fEnd}), text(530, 316, `f(${r}) = ${polyEval(f, r) / N}·N`, {cls: 'an-m', anchor: 'start', a: fEnd}));
  return S.done({input: `N = ${N},  f(x) = ${polyText(f)},  X = ${X},  m = ${m},  t = ${t}`, title: T('二、格：把 N³ 的倍数压到 N³ 以下', '2. The lattice: shrink a multiple of N³ below N³'),
    lead: T('所有在 r 处是 N³ 倍数的多项式构成一个格。LLL 在其中找出一个系数很小的 h；小到在整个区间上 |h| < N³ 时，h(r) 只能是 0。',
      'The polynomials that are multiples of N³ at r form a lattice. LLL finds one with small coefficients, h; once |h| < N³ on the whole interval, h(r) can only be 0.')});
}

/** The unknown-factor version: f(r) ≡ 0 modulo an unknown b | N with b ≥ N^β. Shared by the
 *  unknown-factor page and the partial-key pages. Returns the lattice data and the factor. */
function unknownFactorRun(N, f, X, m, t) {
  const L = smallRoot(N, f, X, m, t, [1, 2]), roots = integerRoots(L.h), inRange = roots.filter(r => (r < 0n ? -r : r) < X);
  const found = inRange.map(r => ({r, v: polyEval(f, r), g: gcd(polyEval(f, r), N)})), best = found.find(o => o.g * o.g >= N && o.g < N);
  if (!L.certified || !best) throw Error('unknown factor: the demo lattice does not give the factor');
  return {L, roots, inRange, found, best};
}

/** Picture of the 4×4 lattice with entry sizes written in, before and after LLL. */
function smallLattice(S, L, x, y, at, o = {}) {
  const c = o.c || 34, gap = o.gap || 150, maxBits = L.rowBits;
  const label = v => (v ? `${Math.round(lg(v < 0n ? -v : v))}` : '');
  const grid = (rows, x0, a) => [heat(rows, x0, y, c, maxBits, {a, cap: 0.55}), rows.map((row, i) => row.map((v, j) => text(x0 + j * c + (c - 1.5) / 2, y + i * c + c / 2 + 3, label(v), {cls: 'an-m', a})))];
  return [
    L.labels.map((lab, i) => text(x - 6, y + i * c + c / 2 + 3, lab, {cls: 'an-xs', anchor: 'end', a: at.basis})),
    text(x, y - 8, T('元素的位数', 'bits per entry'), {cls: 'an-xs', anchor: 'start', a: at.basis}),
    grid(L.rows, x, at.basis),
    arrow(x + L.dim * c + 6, y + L.dim * c / 2, x + gap - 8, y + L.dim * c / 2, {a: at.lll, label: 'LLL', cls: 'accent'}),
    grid(L.reduced, x + gap, at.lll),
    rect(x + gap - 2, y - 2, L.dim * c + 2, c + 2, {cls: 'warn ghost', rx: 3, a: at.h}),
  ];
}

function unknownFactor() {
  const N = 1000000016000000063n, f = [999999992n, 1n], X = 64n, m = 2, t = 2;
  const {L, roots, inRange, found, best} = unknownFactorRun(N, f, X, m, t), b = best.g, other = found.find(o => o !== best);
  const S = new Scene(680, 330), bm = 2 * lg(b);
  S.frame(`N = ${N} 有一个未知因子 b ≥ √N。f(x) = x + ${f[0]} 在模 b（不是模 N）下有一个小根 |r| < ${X}。b 本身不是输入。`,
    `N = ${N} has an unknown factor b ≥ √N, and f(x) = x + ${f[0]} has a small root |r| < ${X} modulo b — not modulo N. b itself is not an input.`);
  S.add(text(20, 26, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(660, 26, `f(x) = x + ${f[0]},  X = ${X},  β = 1/2`, {cls: 'an-m', anchor: 'end'}),
    box(20, 52, 120, 46, 'b = ?', T('b | N，b ≥ √N', 'b | N,  b ≥ √N'), {cls: 'ghost'}));
  const f1 = S.frame(`移位多项式 ${L.labels.join('、')}（m = ${m}，t = ${t}）。在 x = r 处每个都被 b² 整除：每个 N 贡献一个 b（因为 b | N），每个 f 贡献一个 b（因为 b | f(r)）。所以只用 N 就能建格。`,
    `Shift polynomials ${L.labels.join(', ')} (m = ${m}, t = ${t}). At x = r each is divisible by b²: every N supplies one factor b (because b | N) and every f one more (because b | f(r)). So the lattice is built from N alone.`);
  S.add(smallLattice(S, L, 210, 66, {basis: f1, lll: f1 + 1, h: f1 + 2}, {gap: 210}));
  const f2 = S.frame(`LLL 约化：第 k 列已乘 Xᵏ。原来的行有上百位，约化后的第一行只有约 2^${lg(L.norm2) / 2 > 0 ? (lg(L.norm2) / 2).toFixed(1) : 0}。`,
    `LLL reduction (column k carries the factor Xᵏ). The rows started with over a hundred bits; the first reduced row has norm about 2^${(lg(L.norm2) / 2).toFixed(1)}.`);
  const f3 = S.frame(`第一行给出 h(x) = ${polyText(L.h)}。对 |x| < X，|h(x)| ≤ √${L.dim}·‖b₁‖ ≈ 2^${L.hBound.toFixed(1)}，小于 N^(mβ) = N ≈ 2^${lg(N).toFixed(1)} ≤ b²。b² | h(r)，所以 h(r) = 0。门槛是 b^m 而不是 N^m。`,
    `The first row gives h(x) = ${polyText(L.h)}. For |x| < X, |h(x)| ≤ √${L.dim}·‖b₁‖ ≈ 2^${L.hBound.toFixed(1)}, below N^(mβ) = N ≈ 2^${lg(N).toFixed(1)} ≤ b². Since b² | h(r), h(r) = 0. The threshold is b^m, not N^m.`);
  S.add(bitBars([{label: `√${L.dim}·‖b₁‖`, bits: L.hBound, cls: 'accent', a: f3}, {label: 'b² ≥ N', bits: bm, cls: 'warn', a: f3}, {label: 'N²', bits: 2 * lg(N), a: f3}], 120, 226, 220, 2 * lg(N)));
  const f4 = S.frame(`h 的整数根：${roots.join('、')}。满足 |r| < ${X} 的是 ${inRange.join('、')}。`,
    `The integer roots of h: ${roots.join(', ')}. Those with |r| < ${X}: ${inRange.join(', ')}.`);
  S.add(text(20, 314, T(`h 的整数根：${roots.join(', ')}`, `integer roots of h: ${roots.join(', ')}`).replace(/-/g, '−'), {cls: 'an-m', anchor: 'start', a: f4, h: f4}));
  const f5 = S.frame(`f(${best.r}) = ${best.v}，gcd(f(${best.r}), N) = ${b} ≥ √N：这就是 b。N = ${b} × ${N / b}。f(${best.r}) 模 N 并不为 0——同余只在模 b 下成立。${other ? `（f(${other.r}) = ${other.v} 恰好是另一个素数，略小于 √N。）` : ''}`,
    `f(${best.r}) = ${best.v} and gcd(f(${best.r}), N) = ${b} ≥ √N: this is b. N = ${b} × ${N / b}. f(${best.r}) is not 0 modulo N — the congruence held only modulo b.${other ? ` (f(${other.r}) = ${other.v} happens to be the other prime, just below √N.)` : ''}`);
  S.add(box(470, 266, 200, 52, `b = ${b}`, `r = ${best.r},  N/b = ${N / b}`, {cls: 'accent', a: f5}));
  const fEnd = S.frame(`β 决定能走多远：线性的 f 在 m 足够大时可覆盖 |r| < N^(β²) = N^(1/4) ≈ 2^${(lg(N) / 4).toFixed(0)}。这里 m = ${m}、X = ${X} 已经足够。这一步正是部分密钥泄露类攻击的公共引擎。`,
    `β sets the reach: for a linear f, a large enough m covers |r| < N^(β²) = N^(1/4) ≈ 2^${(lg(N) / 4).toFixed(0)}. Here m = ${m} and X = ${X} are enough. This step is the common engine of the partial-key-exposure attacks.`);
  S.add(text(470, 250, T(`可达 |r| < N^(1/4) ≈ 2^${(lg(N) / 4).toFixed(0)}`, `reach |r| < N^(1/4) ≈ 2^${(lg(N) / 4).toFixed(0)}`), {cls: 'an-l', anchor: 'start', a: fEnd}));
  return S.done({input: `N = ${N},  f(x) = x + ${f[0]},  X = ${X},  β = 1/2,  m = ${m},  t = ${t}`});
}

/* ---- known high bits of p ---- */

function bitStrip(value, width, known, x, y, w, at) {
  const bitsOf = Array.from({length: width}, (_, i) => (value >> BigInt(width - 1 - i)) & 1n);
  return bitsOf.map((bit, i) => {
    const isKnown = i < width - known.low && i >= known.high0;
    return isKnown
      ? cell(x + i * w, y, w - 2, 22, String(bit), {cls: 'accent', tcls: 'an-m'})
      : [cell(x + i * w, y, w - 2, 22, '?', {cls: 'ghost', z: at.fill - 1}), cell(x + i * w, y, w - 2, 22, String(bit), {cls: 'warn', a: at.fill})];
  });
}

function partialPrimeBits() {
  const N = 1000000016000000063n, H = 3906250n, u = 8n, X = 64n, m = 2, t = 2, f = [H << u, 1n];
  const {L, roots, inRange, found, best} = unknownFactorRun(N, f, X, m, t), p = best.g, r = best.r, width = bits(p);
  if (p >> u !== H || N % p || r >= 1n << u) throw Error('partial-prime-bits: the leak does not match the factor');
  const other = found.find(o => o !== best), cw = 18, sx = 640 - width * cw;
  const S = new Scene(680, 320);
  S.frame(`N = ${N}。泄露的是一个素因子 p 的高位：H = ${H}（${bits(H)} 位）；低 ${u} 位未知。`,
    `N = ${N}. A leak reveals the high bits of one prime factor p: H = ${H} (${bits(H)} bits); the low ${u} bits are unknown.`);
  S.add(text(20, 26, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(20, 58, 'p =', {cls: 'an-t', anchor: 'start'}),
    bitStrip(p, width, {low: Number(u), high0: 0}, sx, 44, cw, {fill: 5}),
    text(sx + (width - Number(u)) * cw / 2, 84, T(`已知高位 H = ${H}`, `known high bits H = ${H}`), {cls: 'an-l'}),
    text(sx + (width - Number(u) / 2) * cw, 84, T(`未知 ${u} 位`, `${u} unknown bits`), {cls: 'an-s'}));
  const f1 = S.frame(`写成 p = H·2${sup(u)} + r，0 ≤ r < ${1n << u}。于是 f(x) = H·2${sup(u)} + x = ${H << u} + x 在模未知因子 p 下有小根 r。`,
    `Write p = H·2${sup(u)} + r with 0 ≤ r < ${1n << u}. Then f(x) = H·2${sup(u)} + x = ${H << u} + x has the small root r modulo the unknown factor p.`);
  S.add(text(20, 120, `p = H·2${sup(u)} + r  ⇒  f(x) = ${H << u} + x,  f(r) ≡ 0 (mod p)`, {cls: 'an-m', anchor: 'start', a: f1, h: f1}));
  const f2 = S.frame(`这正是“未知因子的小根”问题（β = 1/2，f 线性）。用 ${L.labels.join('、')} 建格，界取得更紧，X = ${X}，再做 LLL。`,
    `This is exactly the unknown-factor small-root problem (β = 1/2, linear f). Build the lattice from ${L.labels.join(', ')} with the tighter bound X = ${X}, and reduce it with LLL.`);
  S.add(smallLattice(S, L, 60, 160, {basis: f2, lll: f2, h: f2 + 1}, {c: 28, gap: 160}));
  const f3 = S.frame(`约化后的第一行 h(x) = ${polyText(L.h)} 在整数上为 0 于它的小根：整数根 ${roots.join('、')}。`,
    `The first reduced row, h(x) = ${polyText(L.h)}, vanishes over the integers at its small roots: integer roots ${roots.join(', ')}.`);
  S.add(text(360, 172, T('h 的整数根', 'integer roots of h'), {cls: 'an-xs', anchor: 'start', a: f3}), roots.map((x, i) => text(360, 192 + i * 18, String(x).replace('-', '−'), {cls: 'an-m', anchor: 'start', a: f3, h: x === r ? f3 + 1 : null})));
  const f4 = S.frame(`r = ${r}：f(${r}) = ${best.v} 整除 N。r 的 ${u} 位二进制 ${r.toString(2).padStart(Number(u), '0')} 填进空格。`,
    `r = ${r}: f(${r}) = ${best.v} divides N. The ${u} bits of r, ${r.toString(2).padStart(Number(u), '0')}, fill the gap.`);
  const f5 = S.frame(`p = ${p}，p >> ${u} = ${p >> u} = H，N / p = ${N / p}。${other ? `（r = ${other.r} 给出 f(${other.r}) = ${other.v}，正是另一个素数。）` : ''}`,
    `p = ${p}, p >> ${u} = ${p >> u} = H, and N / p = ${N / p}.${other ? ` (r = ${other.r} gives f(${other.r}) = ${other.v}, the other prime.)` : ''}`);
  S.add(box(440, 236, 230, 50, `p = ${p}`, `N / p = ${N / p}`, {cls: 'accent', a: f5}));
  const fEnd = S.frame(`经验法则：平衡素数的比特知道一半（即 N 的四分之一），其余就能在多项式时间内补全；未知部分要小于约 N^(1/4) ≈ 2^${(lg(N) / 4).toFixed(0)}。这里 ${width} 位中知道 ${width - Number(u)} 位，未知的 ${u} 位远在界内。已知低位时做法相同，f(x) = x + L·(2ᵗ)⁻¹ mod N。`,
    `Rule of thumb: knowing half the bits of a balanced prime (a quarter of the bits of N) lets the rest be completed in polynomial time; the unknown part must stay below about N^(1/4) ≈ 2^${(lg(N) / 4).toFixed(0)}. Here ${width - Number(u)} of ${width} bits were known, and the ${u} unknown bits are well inside the bound. Known low bits work the same way, with f(x) = x + L·(2ᵗ)⁻¹ mod N.`);
  S.add(text(440, 306, T(`已知 ${width - Number(u)}/${width} 位`, `${width - Number(u)} of ${width} bits known`), {cls: 'an-ok', anchor: 'start', a: fEnd}));
  return S.done({input: `N = ${N},  H = ${H},  ${T(`低 ${u} 位未知`, `${u} low bits unknown`)},  X = ${X}`});
}

/* ---- low bits of d: 2-adic lifting gives the low bits of p, the lattice completes p ---- */

/** Residues r mod 2^t with k·r² + b·r + k·N ≡ 0, found bit by bit. steps[i] lists the lifts tried
 *  modulo 2^(i+1) with their verdict; widths[i] counts the survivors. */
function lift2(k, b, N, t) {
  let res = [0n];
  const widths = [], steps = [];
  for (let i = 0; i < t; i++) {
    const M = 1n << BigInt(i + 1), tried = res.flatMap(r => [r, r + (1n << BigInt(i))]).map(c => ({c, ok: mod(k * c * c + b * c + k * N, M) === 0n}));
    res = tried.filter(o => o.ok).map(o => o.c);
    steps.push(tried); widths.push(res.length);
  }
  return {res, widths, steps};
}

const PPE = {N: 1000000104000000679n, e: 3n, d0: 21547n, t: 20, X: 1n << 10n, m: 4};
let ppeCache = null;

/** Every k, its lifted candidates, and the lattice run on each candidate until one gives a factor. */
function ppeRun() {
  if (ppeCache) return ppeCache;
  const {N, e, d0, t, X, m} = PPE, T2 = 1n << BigInt(t), inv = modinv(T2, N), lifts = [], tries = [];
  for (let k = 1n; k < e; k++) lifts.push({k, ...lift2(k, e * d0 - 1n - k * (N + 1n), N, t)});
  let hit = null;
  for (const {k, res} of lifts) for (const p0 of res) {
    if (hit) continue;
    const L = smallRoot(N, [mod(p0 * inv, N), 1n], X, m, m, [1, 2]), roots = integerRoots(L.h, 0, Number(X) - 1);
    const ok = roots.map(x => ({x, g: gcd(x * T2 + p0, N)})).find(o => o.g > 1n && o.g < N);
    tries.push({k, p0, roots, ok});
    if (ok) hit = {k, p0, x: ok.x, p: ok.g, L};
  }
  if (!hit) throw Error('partial-private-exponent: no candidate completes to a factor');
  const p = hit.p, q = N / p, phi = (p - 1n) * (q - 1n), d = (1n + hit.k * phi) / e, own = lifts[Number(hit.k) - 1].res;
  if ((1n + hit.k * phi) % e || d % T2 !== d0 || p % T2 !== hit.p0 || (hit.p0 + hit.x * T2) !== p || !own.includes(q % T2) || tries.slice(0, -1).some(o => o.ok)) throw Error('partial-private-exponent: the demo key does not check out');
  ppeCache = {lifts, tries, hit, p, q, phi, d};
  return ppeCache;
}

function ppeLift() {
  const {N, e, d0, t} = PPE, {lifts} = ppeRun(), ex = lifts[0].steps[3], par = lifts[0].steps[2].filter(o => o.ok).map(o => o.c);
  const kept = ex.filter(o => o.ok).length, all = lifts.flatMap(l => l.res), tests = lifts.reduce((s, l) => s + l.steps.reduce((a, st) => a + st.length, 0), 0);
  if (lifts.length !== 2 || kept === ex.length || kept === 0) throw Error('partial-private-exponent: the lifting example does not prune');
  const S = new Scene(680, 300), x0 = 300, bw = 17, base = [142, 228], short = w => `${w.slice(0, 4).join(', ')}, …, ${w.at(-1)}`;
  S.frame(`公钥 N = ${N}，e = ${e}。泄露的是私钥指数的低 t = ${t} 位：d₀ = d mod 2²⁰ = ${d0}。两个素因子各约 30 位。目标：分解 N。`,
    `Public key N = ${N}, e = ${e}. A leak gives the low t = ${t} bits of the private exponent: d₀ = d mod 2²⁰ = ${d0}. Each prime factor has about 30 bits. Goal: factor N.`);
  const nd = bits(ppeRun().d), bx = 8 * (nd - t);
  S.add(text(20, 26, `N = ${N},  e = ${e}`, {cls: 'an-b', anchor: 'start'}), text(660, 26, `d₀ = d mod 2²⁰ = ${d0}`, {cls: 'an-m', anchor: 'end'}),
    text(112, 136, 'd =', {cls: 'an-t', anchor: 'end', z: 0}), box(120, 116, bx, 30, T(`未知的 ${nd - t} 位`, `${nd - t} unknown bits`), '', {cls: 'ghost', z: 0}),
    box(120 + bx, 116, 8 * t, 30, `d₀ = ${d0}`, '', {cls: 'accent', z: 0}), text(120 + bx + 4 * t, 164, T(`已知的低 ${t} 位`, `the low ${t} bits, known`), {cls: 'an-l', z: 0}));
  const f1 = S.frame(`密钥方程 ed − 1 = k·φ(N) = k(N + 1 − p − q)，且 1 ≤ k < e，所以 k 只能是 1 或 2。把 d 换成 d₀、q 换成 N/p，乘以 p 再模 2²⁰：p 必须满足 k·p² + (e·d₀ − 1 − k(N + 1))·p + k·N ≡ 0 (mod 2²⁰)。`,
    `The key equation ed − 1 = k·φ(N) = k(N + 1 − p − q) has 1 ≤ k < e, so k is 1 or 2. Replace d by d₀ and q by N/p, multiply by p and reduce modulo 2²⁰: p must satisfy k·p² + (e·d₀ − 1 − k(N + 1))·p + k·N ≡ 0 (mod 2²⁰).`);
  S.add(text(20, 54, 'k·p² + (e·d₀ − 1 − k(N + 1))·p + k·N ≡ 0 (mod 2²⁰),   k ∈ {1, 2}', {cls: 'an-m', anchor: 'start', a: f1, h: f1}));
  const f2 = S.frame(`逐位求解。模 2^(i+1) 的解也是模 2^i 的解，所以每个幸存的 r 只需试两个提升：r 和 r + 2^i。例如 k = 1 从模 8 到模 16：${par.join('、')} 的 ${ex.length} 个提升里有 ${kept} 个满足同余式。`,
    `Solve it one bit at a time. A solution modulo 2^(i+1) is also one modulo 2^i, so each survivor r has just two lifts to test, r and r + 2^i. For k = 1, from mod 8 to mod 16: of the ${ex.length} lifts of ${par.join(', ')}, ${kept} satisfy the congruence.`);
  S.add(text(62, 76, 'mod 8', {cls: 'an-s', a: f2}), text(162, 76, 'mod 16', {cls: 'an-s', a: f2}), text(112, 240, T('k = 1 的一步提升', 'one lifting step, k = 1'), {cls: 'an-xs', a: f2}),
    par.map((r, i) => cell(40, 90 + i * 36, 44, 22, String(r), {a: f2})),
    ex.map((o, j) => [line(84, 101 + Math.floor(j / 2) * 36, 140, 92 + j * 18, {a: f2}),
      cell(140, 84 + j * 18, 44, 16, String(o.c), {a: f2, s: {[f2]: o.ok ? 'ok' : 'no'}}), mark(196, 97 + j * 18, o.ok, {a: f2})]));
  const fk = lifts.map(l => S.frame(l.k === 1n
    ? `k = 1：每一位后剩下的余数个数是 ${short(l.widths)}，最多 ${Math.max(...l.widths)} 个。20 位之后，p mod 2²⁰ 有 ${l.res.length} 个候选。`
    : `k = 2：个数是 ${short(l.widths)}，最多 ${Math.max(...l.widths)} 个，最后剩 ${l.res.length} 个候选。分支没有爆炸：每一位只比上一位多一个约束。`,
  l.k === 1n
    ? `k = 1: the number of surviving residues after each bit is ${short(l.widths)}, never more than ${Math.max(...l.widths)}. After 20 bits there are ${l.res.length} candidates for p mod 2²⁰.`
    : `k = 2: the counts are ${short(l.widths)}, at most ${Math.max(...l.widths)}, ending with ${l.res.length} candidates. The branching does not explode: each bit adds one more condition.`));
  S.add(text(x0, 70, T('每一位之后剩下的余数个数', 'surviving residues after each bit'), {cls: 'an-s', anchor: 'start', a: fk[0]}),
    lifts.map((l, n) => [
      text(x0 - 8, base[n] - 4, `k = ${l.k}`, {cls: 'an-l', anchor: 'end', a: fk[n]}), line(x0 - 4, base[n], x0 + t * bw, base[n], {a: fk[n]}),
      l.widths.map((w, i) => [`<rect x="${x0 + i * bw}" y="${base[n] - w * 7}" width="${bw - 4}" height="${w * 7}" rx="2" class="an-bar${n ? ' accent' : ''}"${timing({a: fk[n]})}/>`,
        text(x0 + i * bw + (bw - 4) / 2, base[n] - w * 7 - 3, String(w), {cls: 'an-xs', a: fk[n]})]),
      l.res.map((c, j) => cell(20 + (n ? lifts[0].res.length + j : j) * 54, 266, 50, 22, String(c), {a: fk[n]})),
      text(20 + (n ? lifts[0].res.length * 54 : 0), 258, T(`k = ${l.k} 的候选`, `candidates, k = ${l.k}`), {cls: 'an-l', anchor: 'start', a: fk[n]})]),
    text(x0, base[1] + 14, 'bit 1', {cls: 'an-xs', anchor: 'start', a: fk[1]}), text(x0 + t * bw - 4, base[1] + 14, `bit ${t}`, {cls: 'an-xs', anchor: 'end', a: fk[1]}));
  const fEnd = S.frame(`共 ${tests} 次检验，得到 p mod 2²⁰ 的 ${all.length} 个候选。同余式只是必要条件；它对 p、q 对称，所以 q mod 2²⁰ 也在其中。哪一个对，要靠下一段的格来判定。这一步要求 e 很小，k 才能逐个枚举。`,
    `${tests} tests in all leave ${all.length} candidates for p mod 2²⁰. The congruence is only a necessary condition, and it is symmetric in p and q, so q mod 2²⁰ is among them too. Which one is right is for the lattice in the next scene to decide. This step needs e small, so that k can be enumerated.`);
  S.add(text(660, 258, T(`${all.length} 个候选`, `${all.length} candidates`), {cls: 'an-ok', anchor: 'end', a: fEnd}));
  return S.done({input: `N = ${N},  e = ${e},  d₀ = ${d0},  t = ${t}`, title: T('一、从 d 的低位到 p 的低位', '1. From the low bits of d to the low bits of p'),
    lead: T('e 很小时，密钥方程里的 k 可以逐个枚举；每个 k 给出 p 的一个二次同余式，模 2 的幂逐位提升就得到 p 的低位候选。',
      'With e small, the k in the key equation can be enumerated; each k gives a quadratic congruence for p, and lifting it bit by bit modulo powers of 2 gives candidates for the low bits of p.')});
}

function ppeLattice() {
  const {N, e, d0, t, X, m} = PPE, {tries, hit, p, q, phi, d} = ppeRun(), L = hit.L, T2 = 1n << BigInt(t), n = ppeRun().lifts.reduce((s, l) => s + l.res.length, 0);
  const S = new Scene(680, 330), c = 14, hx = 70, rx = 210, hy = 122, deg = L.h.findLastIndex(v => v !== 0n);
  S.frame(`第一段留下 ${n} 个候选 p₀。若 p₀ 正确，p = 2²⁰·x + p₀，未知的只有高位 x < 2¹⁰（p 约 30 位）。乘以 (2²⁰)⁻¹ mod N：f(x) = x + p₀·(2²⁰)⁻¹ mod N 在模未知因子 p 下有小根 x。图中的 p₀ = ${hit.p0} 是最后成立的那个候选。`,
    `The first scene left ${n} candidates p₀. If p₀ is right, p = 2²⁰·x + p₀ and only the high part x < 2¹⁰ is unknown (p has about 30 bits). Multiply by (2²⁰)⁻¹ mod N: f(x) = x + p₀·(2²⁰)⁻¹ mod N has the small root x modulo the unknown factor p. The strip shows the candidate that turns out right, p₀ = ${hit.p0}.`);
  S.add(text(20, 26, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(660, 26, `X = 2¹⁰,  β = 1/2,  m = t = ${m}`, {cls: 'an-m', anchor: 'end'}),
    text(20, 60, 'p =', {cls: 'an-t', anchor: 'start'}), text(60 + 5 * 16, 86, T('未知的高位 x（10 位）', 'unknown x (10 bits)'), {cls: 'an-s'}),
    text(60 + 20 * 16, 86, T(`已知低位 p₀ = ${hit.p0}（20 位）`, `known low bits p₀ = ${hit.p0} (20 bits)`), {cls: 'an-l'}));
  const f1 = S.frame(`每个候选建同一种格：移位多项式 ${L.labels.join('、')}（m = t = ${m}，${L.dim} 维），第 k 列乘 Xᵏ。在小根处它们都被 p⁴ 整除。`,
    `Each candidate gets the same kind of lattice: the shifts ${L.labels.join(', ')} (m = t = ${m}, dimension ${L.dim}), column k scaled by Xᵏ. At the small root each is divisible by p⁴.`);
  S.add(text(hx, hy - 8, T('基', 'basis'), {cls: 'an-xs', anchor: 'start', a: f1}), heat(L.rows, hx, hy, c, L.rowBits, {a: f1, lo: 10}),
    L.labels.map((lab, i) => text(hx - 6, hy + i * c + c / 2 + 3, lab, {cls: 'an-xs', anchor: 'end', a: f1})));
  const f2 = S.frame(`LLL 约化后，第一行给出整系数多项式 h(x)，${deg} 次。它在小根处在整数上为 0，所以只需找 h 在 0 ≤ x < 2¹⁰ 的整数根，再检验 gcd(2²⁰·x + p₀, N)。`,
    `After LLL the first row gives an integer polynomial h(x) of degree ${deg} that vanishes over the integers at the small root. So find the integer roots of h with 0 ≤ x < 2¹⁰ and test gcd(2²⁰·x + p₀, N).`);
  S.add(arrow(hx + L.dim * c + 4, hy + L.dim * c / 2, rx - 6, hy + L.dim * c / 2, {a: f2, label: 'LLL', cls: 'accent'}), heat(L.reduced, rx, hy, c, L.rowBits, {a: f2, lo: 10}),
    rect(rx - 2, hy - 2, L.dim * c + 2, c + 2, {cls: 'warn ghost', rx: 3, a: f2}), text(rx, hy - 8, T('第一行 = h', 'first row = h'), {cls: 'an-xs', anchor: 'start', a: f2}));
  const wrong1 = tries.filter(o => o.k === 1n), wrong2 = tries.filter(o => o.k === 2n && !o.ok), rootsText = o => (o.roots.length ? o.roots.join(', ') : '—');
  const fW = S.frame(`k = 1 的 ${wrong1.length} 个候选：h 在 [0, 2¹⁰) 里的整数根 ${wrong1.some(o => o.roots.length) ? '都给不出 N 的因子' : '一个也没有'}。这些候选是错的。`,
    `The ${wrong1.length} candidates for k = 1: ${wrong1.some(o => o.roots.length) ? 'no integer root of h in [0, 2¹⁰) gives a factor of N' : 'h has no integer root in [0, 2¹⁰) at all'}. These candidates are wrong.`);
  const fH = S.frame(`k = 2：${wrong2.map(o => o.p0).join('、')} 同样失败；p₀ = ${hit.p0} 时 h 有根 x = ${hit.x}，gcd(2²⁰·${hit.x} + ${hit.p0}, N) = ${p}。`,
    `k = 2: ${wrong2.map(o => o.p0).join(', ')} ${wrong2.length > 1 ? 'fail' : 'fails'} as well; for p₀ = ${hit.p0}, h has the root x = ${hit.x}, and gcd(2²⁰·${hit.x} + ${hit.p0}, N) = ${p}.`);
  S.add(table(350, 110, [{w: 34, label: 'k'}, {w: 72, label: 'p₀'}, {w: 92, label: T('h 的根 x < 2¹⁰', 'roots x < 2¹⁰')}, {w: 116, label: 'gcd(2²⁰x + p₀, N)'}],
    tries.map(o => ({cells: [String(o.k), String(o.p0), rootsText(o), o.ok ? String(o.ok.g) : '1  ✗'], a: o.k === 1n ? fW : fH, s: o.ok ? {[fH]: 'ok'} : {[o.k === 1n ? fW + 1 : fH]: 'no'}})), {rowH: 22, a: fW}));
  const fP = S.frame(`p = 2²⁰·${hit.x} + ${hit.p0} = ${p}，高 10 位填进空格。q = N / p = ${q}。`,
    `p = 2²⁰·${hit.x} + ${hit.p0} = ${p}; its high 10 bits fill the gap. q = N / p = ${q}.`);
  S.add(bitStrip(p, 30, {low: 0, high0: 10}, 60, 44, 16, {fill: fP}), box(20, 262, 300, 44, `p = ${p}`, `q = N / p = ${q}`, {cls: 'accent', a: fP}));
  const fD = S.frame(`检验 d：φ = (p − 1)(q − 1) = ${phi}，d = (1 + ${hit.k}·φ)/${e} = ${d}，d mod 2²⁰ = ${d % T2} = d₀。`,
    `Check d: φ = (p − 1)(q − 1) = ${phi}, d = (1 + ${hit.k}·φ)/${e} = ${d}, and d mod 2²⁰ = ${d % T2} = d₀.`);
  S.add(text(350, 284, `d = (1 + ${hit.k}φ)/${e} = ${d}`, {cls: 'an-m', anchor: 'start', a: fD, h: fD}), text(350, 304, `d mod 2²⁰ = ${d % T2} = d₀  ✓`, {cls: 'an-m', anchor: 'start', a: fD, h: fD}));
  const fEnd = S.frame(`共跑了 ${tries.length} 个格，每个候选一个，直到成立。条件：e 小，k 才能从 1 枚举到 e − 1；格要求 p 的未知部分小于约 N^(1/4)，所以 d 的已知低位至少要有 N 的约四分之一位（Boneh–Durfee–Frankel）。这里 N 有 60 位，t = 20，x 只有 10 位。`,
    `${tries.length} lattices were run, one per candidate, until one succeeded. Conditions: e is small, so k runs from 1 to e − 1; and the lattice needs the unknown part of p below about N^(1/4), so the known low bits of d must cover about a quarter of the bits of N (Boneh–Durfee–Frankel). Here N has 60 bits, t = 20, and x has only 10.`);
  S.add(text(20, 324, T(`${tries.length} 个格，${tries.length - 1} 个候选被排除`, `${tries.length} lattices, ${tries.length - 1} candidates ruled out`), {cls: 'an-ok', anchor: 'start', a: fEnd}));
  return S.done({input: `N = ${N},  e = ${e},  d₀ = ${d0},  t = ${t},  X = 2¹⁰,  m = t = ${m}`, title: T('二、用格补全 p 的高位', '2. The lattice completes the high bits of p'),
    lead: T('p 的低 20 位已知时，高位是“未知因子的小根”问题。对每个候选跑一次格，只有正确的候选给出 N 的因子。',
      'Once the low 20 bits of p are known, the high bits are an unknown-factor small-root problem. One lattice per candidate; only the right candidate gives a factor of N.')});
}

/* ---- random known bits of p, q, d, d_p, d_q: Heninger–Shacham branch and prune ---- */

const HS = {p: (1n << 127n) - 1n, q: 340282366920938463463374607431768211297n, e: 17n, seed: 12345n, cap: 2048};
const FIELD = {p: 'p', q: 'q', d: 'd', dp: 'd_p', dq: 'd_q'};
const tau = x => { let t = 0; while (!(x & 1n)) { x >>= 1n; t++; } return t; };
let hsCache = null;

/** The key, its multipliers, and a fixed pseudo-random order of all bit positions: the first n
 *  positions of that order are the known ones (an LCG with a fixed seed, so the sets are nested). */
function hsKey() {
  if (hsCache) return hsCache;
  const {p, q, e} = HS, N = p * q, phi = (p - 1n) * (q - 1n), d = modinv(e, phi), dp = d % (p - 1n), dq = d % (q - 1n);
  const k = (e * d - 1n) / phi, kp = (e * dp - 1n) / (p - 1n), kq = (e * dq - 1n) / (q - 1n);
  const V = {p, q, d, dp, dq}, F = Object.keys(V), len = Object.fromEntries(F.map(f => [f, bits(V[f])]));
  let seed = HS.seed;
  const rnd = () => { seed = (seed * 1103515245n + 12345n) % 2147483648n; return Number(seed) / 2147483648; };
  const order = F.flatMap(f => Array.from({length: len[f]}, (_, i) => [f, i]));
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const known = n => { const mask = Object.fromEntries(F.map(f => [f, 0n])); order.slice(0, n).forEach(([f, i]) => { mask[f] |= 1n << BigInt(i); }); return mask; };
  hsCache = {N, e, k, kp, kq, V, F, len, total: order.length, known, runs: new Map()};
  return hsCache;
}

/** Branch and prune from the least significant bit. Children of a node fix bit i of p and q; the
 *  product fixes p_i ⊕ q_i, the key equations give d, d_p, d_q; a known bit that disagrees cuts the
 *  child. Levels up to `trace` keep every child with the field that cut it. */
function hsSearch(n, kp, kq, trace = 0) {
  const H = hsKey(), key = [n, kp, kq, trace].join(',');
  if (H.runs.has(key)) return H.runs.get(key);
  const {N, e, k, V} = H, mask = H.known(n), half = Math.max(H.len.p, H.len.q), sh = [tau(k), tau(kp), tau(kq)];
  const bad = (f, v, upto) => ((v ^ V[f]) & mask[f] & ((1n << BigInt(upto)) - 1n)) !== 0n;
  let nodes = [{p: 1n, q: 1n}], out = null;
  const widths = [1], levels = [];
  for (let i = 1; i < half && !out; i++) {
    const M = 1n << BigInt(i + 1), Ms = sh.map(s => M << BigInt(s)), inv = Ms.map(x => modinv(e, x)), next = [], tried = [];
    nodes.forEach((nd, parent) => { for (const pb of [0n, 1n]) for (const qb of [0n, 1n]) {
      const P = nd.p | (pb << BigInt(i)), Q = nd.q | (qb << BigInt(i));
      if (mod(P * Q - N, M)) continue;
      const D = mod(inv[0] * (k * (N - P - Q + 1n) + 1n), Ms[0]), DP = mod(inv[1] * (kp * (P - 1n) + 1n), Ms[1]), DQ = mod(inv[2] * (kq * (Q - 1n) + 1n), Ms[2]);
      const cut = bad('p', P, i + 1) ? 'p' : bad('q', Q, i + 1) ? 'q' : bad('d', D, i + 1 + sh[0]) ? 'd' : bad('dp', DP, i + 1 + sh[1]) ? 'dp' : bad('dq', DQ, i + 1 + sh[2]) ? 'dq' : '';
      if (i <= trace) tried.push({parent, pb, qb, cut});
      if (!cut) next.push({p: P, q: Q});
    } });
    if (i <= trace) levels.push(tried);
    nodes = next; widths.push(nodes.length);
    if (!nodes.length) out = {dead: i};
    else if (nodes.length > HS.cap) out = {stopped: i};
  }
  const res = {widths, levels, ...(out || {leaves: nodes.filter(nd => nd.p * nd.q === N)})};
  H.runs.set(key, res);
  return res;
}

function hsTree() {
  const H = hsKey(), {N, e, k, kp, kq, V, len, total} = H, n = 381, mask = H.known(n), half = Math.max(len.p, len.q);
  const tops = [];
  for (let kk = 1n; kk < e; kk++) {
    const dt = (kk * (N + 1n) + 1n) / e;
    let mis = 0, cnt = 0;
    for (let i = (len.d >> 1) + 2; i < len.d; i++) if ((mask.d >> BigInt(i)) & 1n) { cnt++; if (((dt ^ V.d) >> BigInt(i)) & 1n) mis++; }
    tops.push({k: kk, mis, cnt});
  }
  const roots = [];
  for (let x = 0n; x < e; x++) if (mod(x * x - (k * (N - 1n) + 1n) * x - k, e) === 0n) roots.push(x);
  const run = hsSearch(n, kp, kq, 8), wrong = hsSearch(n, kq, kp), match = tops.filter(o => !o.mis), cnt = tops[0].cnt;
  const max = Math.max(...run.widths), nodes = run.widths.reduce((s, w) => s + w, 0);
  if (match.length !== 1 || match[0].k !== k || roots.length !== 2 || !roots.includes(kp) || !roots.includes(kq) || !wrong.dead || wrong.dead > 8 || run.leaves?.length !== 1 || run.leaves[0].p !== V.p) throw Error('random-private-bits: the demo search does not behave as described');
  const S = new Scene(680, 340), xR = 650, bw = 2.2, ys = i => 44 + i * 16;
  const cutAt = i => run.levels[i - 1].filter(o => o.cut), fieldsCut = list => [...new Set(list.map(o => FIELD[o.cut]))].join(', ');
  S.frame(`N 有 ${bits(N)} 位，e = ${e}。私钥文件存五个字段：p（${len.p} 位）、q（${len.q}）、d（${len.d}）、d_p（${len.dp}）、d_q（${len.dq}），共 ${total} 位。已知其中随机分布的 ${n} 位（${(100 * n / total).toFixed(1)}%），条纹里实心的就是（最低位在右；位置由固定种子生成，仅作示意）。目标：恢复整把私钥。`,
    `N has ${bits(N)} bits, e = ${e}. A private-key file stores five fields: p (${len.p} bits), q (${len.q}), d (${len.d}), d_p (${len.dp}), d_q (${len.dq}) — ${total} bit positions. ${n} of them (${(100 * n / total).toFixed(1)}%) are known, scattered at random; they are the filled marks (least significant bit on the right; the positions come from a fixed seed and are illustrative). Goal: the whole key.`);
  S.add(text(20, 26, `N: ${bits(N)} ${T('位', 'bits')},  e = ${e}`, {cls: 'an-b', anchor: 'start'}), text(660, 26, T(`已知 ${n} / ${total} 位`, `${n} of ${total} bits known`), {cls: 'an-m', anchor: 'end'}),
    H.F.map((f, r) => {
      const segs = [];
      for (let i = 0; i < len[f]; i++) if ((mask[f] >> BigInt(i)) & 1n) segs.push(`M${(xR - (i + 1) * bw).toFixed(2)} ${ys(r)}h${bw}v10h-${bw}z`);
      return [text(xR - len[f] * bw - 8, ys(r) + 9, FIELD[f], {cls: 'an-m', anchor: 'end'}), `<rect x="${(xR - len[f] * bw).toFixed(1)}" y="${ys(r)}" width="${(len[f] * bw).toFixed(1)}" height="10" class="an-heat" style="fill-opacity:0.12"/>`,
        `<path d="${segs.join('')}" class="an-heat" style="fill-opacity:0.9" shape-rendering="crispEdges"/>`];
    }));
  const fK = S.frame(`先定乘数。e·d − 1 = k·φ(N) 里 1 ≤ k < e。对每个 k，d̃(k) = ⌊(k(N + 1) + 1)/e⌋ 与 d 相差不到 p + q，所以和 d 的上半部分一致。只有 k = ${k} 与那里全部 ${cnt} 个已知位相符。`,
    `First the multipliers. In e·d − 1 = k·φ(N), 1 ≤ k < e. For each k, d̃(k) = ⌊(k(N + 1) + 1)/e⌋ differs from d by less than p + q, so it agrees with the top half of d. Only k = ${k} matches all ${cnt} known bits there.`);
  S.parts.unshift(rect(xR - len.d * bw - 2, ys(2) - 3, (len.d - (len.d >> 1)) * bw + 2, 16, {cls: 'band', rx: 3, a: fK}));
  S.add(text(20, 140, T(`k = ${k}：d̃(k) 与 d 上半的 ${cnt} 个已知位全部一致`, `k = ${k}: d̃(k) matches all ${cnt} known bits of d’s top half`), {cls: 'an-m', anchor: 'start', a: fK, h: fK}));
  const fKp = S.frame(`于是 k_p、k_q 是 x² − (k(N − 1) + 1)·x − k ≡ 0 (mod e) 的两个根：${roots.join('、')}。哪个是哪个并不知道；(k_p, k_q) = (${kq}, ${kp}) 在第 ${wrong.dead} 位就全部剪光，所以是 (${kp}, ${kq})。`,
    `Then k_p and k_q are the two roots of x² − (k(N − 1) + 1)·x − k ≡ 0 (mod e): ${roots.join(' and ')}. Which is which is not known; the assignment (k_p, k_q) = (${kq}, ${kp}) is pruned away completely at bit ${wrong.dead}, so it is (${kp}, ${kq}).`);
  S.add(text(20, 160, `k_p, k_q ∈ {${roots.join(', ')}}:  (${kq}, ${kp}) ✗ ${T(`第 ${wrong.dead} 位`, `bit ${wrong.dead}`)},  (${kp}, ${kq}) ✓`, {cls: 'an-m', anchor: 'start', a: fKp, h: fKp}));
  const cx = i => 16 + i * 74, cy = j => 196 + j * 26;
  const l1 = cutAt(1);
  const fB = [S.frame(`从最低位开始同时生长五个字段；p、q 是奇数，第 0 位都是 1。第 i 位：p·q ≡ N (mod 2^(i+1)) 定下 p_i ⊕ q_i，四种选择剩两种；三个密钥方程再给出 d、d_p、d_q 的位。与已知位矛盾的孩子被剪掉：第 1 位剪掉 ${l1.length} 个（${fieldsCut(l1) || '—'}）。`,
    `Grow all five fields from the least significant bit; p and q are odd, so bit 0 is 1 in both. At bit i, p·q ≡ N (mod 2^(i+1)) fixes p_i ⊕ q_i, so 2 of the 4 choices remain, and the three key equations give the bits of d, d_p and d_q. A child that contradicts a known bit is cut: at bit 1, ${l1.length === 1 ? 'one child is' : `${l1.length} children are`} cut (by ${fieldsCut(l1) || '—'}).`)];
  const mid = [2, 3, 4].flatMap(cutAt), late = [5, 6, 7, 8].flatMap(cutAt);
  fB.push(S.frame(`第 2–4 位：每个活着的节点生两个孩子，p、q、d、d_p、d_q 的已知位剪掉错的（这里剪掉 ${mid.length} 个，依据 ${fieldsCut(mid)}）。树一直很窄。`,
    `Bits 2 to 4: every live node makes two children, and the known bits of p, q, d, d_p and d_q cut the wrong ones (${mid.length} cut here, by ${fieldsCut(mid)}). The tree stays narrow.`));
  fB.push(S.frame(`第 5–8 位同样（剪掉 ${late.length} 个，依据 ${fieldsCut(late)}）。错的分支只有在它的新位要么未知、要么碰巧相符时才活下来。`,
    `Bits 5 to 8, the same (${late.length} cut, by ${fieldsCut(late)}). A wrong branch survives a bit only when each of its new bits is unknown or happens to agree.`));
  const frameOf = i => (i === 1 ? fB[0] : i <= 4 ? fB[1] : fB[2]);
  S.add(text(cx(0), 182, 'bit 0', {cls: 'an-xs', anchor: 'start', a: fB[0]}), cell(cx(0), cy(0), 52, 18, '11', {a: fB[0], cls: 'accent'}),
    text(20, 318, T('格子：p、q 在这一位的比特；✗ 后是剪掉它的字段', 'cell: the bits of p and q at that position; after ✗, the field that cuts it'), {cls: 'an-xs', anchor: 'start', a: fB[0]}));
  let prevY = [cy(0)];
  run.levels.forEach((lv, li) => {
    const i = li + 1, at = frameOf(i), keptY = [];
    S.add(text(cx(i), 182, `bit ${i}`, {cls: 'an-xs', anchor: 'start', a: at}));
    lv.forEach((o, j) => {
      S.add(line(cx(i - 1) + 52, prevY[o.parent] + 9, cx(i), cy(j) + 9, {a: at}),
        cell(cx(i), cy(j), 52, 18, `${o.pb}${o.qb}${o.cut ? ` ✗${o.cut}` : ''}`, {a: at, s: {[at]: o.cut ? 'no' : 'ok'}}));
      if (!o.cut) keptY.push(cy(j));
    });
    prevY = keptY;
  });
  const fEnd = S.frame(`${half} 位之后 p、q 完整了。整个搜索每一层最多 ${max} 个节点（共 ${nodes} 个），只有一片叶子满足 p·q = N：p = 2¹²⁷ − 1，q = ${V.q}。由此 d、d_p、d_q 都确定，所有已知位都相符。条件：e 小（k 可枚举），已知位分散在五个字段里。`,
    `After ${half} bits p and q are complete. No level of the search held more than ${max} nodes (${nodes} in all), and one leaf has p·q = N: p = 2¹²⁷ − 1, q = ${V.q}. Then d, d_p and d_q follow, and every known bit matches. Conditions: small e (so k can be enumerated) and known bits spread over all five fields.`);
  S.add(text(20, 336, T(`第 ${half - 1} 位：一片叶子，p·q = N ✓（最多 ${max} 个/层，共 ${nodes} 个节点）`, `bit ${half - 1}: one leaf, p·q = N ✓ (at most ${max} per level, ${nodes} nodes)`), {cls: 'an-ok', anchor: 'start', a: fEnd}));
  return S.done({input: `N = (2¹²⁷ − 1) × q,  e = ${e},  ${T(`已知 ${n}/${total} 位`, `${n}/${total} bits known`)}`, title: T('一、逐位分支，用已知位剪枝', '1. Branch bit by bit, prune with the known bits'),
    lead: T('私钥的五个字段由乘积和三个密钥方程绑在一起。从最低位往上，每一位只有两种延续；随机泄露的已知位把错的那一支剪掉。',
      'The five fields of a private key are tied together by the product and three key equations. Going up from the least significant bit, each node has only two continuations, and the randomly leaked bits cut the wrong one.')});
}

function hsThreshold() {
  const H = hsKey(), {kp, kq, total} = H, ns = [381, Math.round(0.27 * total), Math.round(0.18 * total)], runs = ns.map(n => hsSearch(n, kp, kq));
  const g = f => 2 * (1 - f / 2) ** 5, f0 = 2 - 2 ** 0.8;
  if (!runs[0].leaves?.length || !runs[1].leaves?.length || !runs[2].stopped || !(g(ns[1] / total) < 1 && g(ns[2] / total) > 1)) throw Error('random-private-bits: the three leak rates do not show the threshold');
  const S = new Scene(680, 300), x0 = 80, bw = 3.2, yb = [96, 176, 256], bh = w => 4 + Math.log2(w) * 4;
  const PX = f => 530 + f / 0.6 * 130, PY = v => 196 - v * 60, pct = n => (100 * n / total).toFixed(1);
  S.frame(`同一把密钥、同一个搜索，已知位更少。已知位置取同一个随机顺序的前若干个，所以集合一个套一个。每根柱是某一位之后还活着的节点数（对数刻度）。`,
    `The same key and search with fewer known bits. The known positions are a prefix of one fixed random order, so each set contains the next. Each bar is the number of live nodes after a bit (log scale).`);
  S.add(text(20, 26, T('每一位之后活着的节点数', 'live nodes after each bit'), {cls: 'an-s', anchor: 'start'}),
    yb.map(y => line(x0, y, x0 + 127 * bw, y)), text(x0, yb[2] + 14, 'bit 1', {cls: 'an-xs', anchor: 'start'}), text(x0 + 127 * bw, yb[2] + 14, 'bit 127', {cls: 'an-xs', anchor: 'end'}));
  runs.forEach((r, n) => {
    const max = Math.max(...r.widths), sum = r.widths.reduce((s, w) => s + w, 0);
    const at = S.frame(r.stopped
      ? `已知 ${pct(ns[n])}%（${ns[n]} 位）：错的分支成倍增加，到第 ${r.stopped} 位活着的节点超过 ${HS.cap} 个，搜索停止。`
      : `已知 ${pct(ns[n])}%（${ns[n]} 位）：每一位最多 ${max} 个活节点，共 ${sum} 个${n ? '——仍然很小' : '（页面上的例子）'}。`,
    r.stopped
      ? `With ${pct(ns[n])}% known (${ns[n]} bits) the wrong branches multiply: by bit ${r.stopped} more than ${HS.cap} nodes are alive, and the search is stopped.`
      : `With ${pct(ns[n])}% known (${ns[n]} bits): at most ${max} live nodes at any bit, ${sum} in all${n ? ' — still small' : ' (the example on this page)'}.`);
    S.add(text(x0 - 8, yb[n] - 36, `${pct(ns[n])}%`, {cls: 'an-l', anchor: 'end', h: at}),
      text(x0 - 8, yb[n] - 22, r.stopped ? `> ${HS.cap}` : `max ${max}`, {cls: 'an-xs', anchor: 'end', a: at}),
      text(x0 - 8, yb[n] - 8, r.stopped ? T(`第 ${r.stopped} 位停`, `stop ${r.stopped}`) : T(`共 ${sum}`, `${sum} nodes`), {cls: 'an-xs', anchor: 'end', a: at}),
      r.widths.slice(1).map((w, i) => `<rect x="${(x0 + i * bw).toFixed(1)}" y="${(yb[n] - bh(w)).toFixed(1)}" width="${bw - 0.8}" height="${bh(w).toFixed(1)}" rx="0.6" class="an-bar${r.stopped ? ' warn' : n ? '' : ' accent'}"${timing({a: at})}/>`));
    if (r.stopped) S.add(line(x0, yb[n] - bh(HS.cap), x0 + 127 * bw, yb[n] - bh(HS.cap), {cls: 'dash', a: at}), text(x0 + 127 * bw, yb[n] - bh(HS.cap) - 4, String(HS.cap), {cls: 'an-xs', anchor: 'end', a: at}));
  });
  const fW = S.frame(`原因：一个错的节点生两个孩子，错的孩子要活下来，它的五个新位必须各自要么未知、要么碰巧相符，概率 (1 − f/2)⁵。所以错的子树每一位乘以 2(1 − f/2)⁵：18% 时 ${g(0.18).toFixed(2)}，27% 时 ${g(0.27).toFixed(2)}，50% 时 ${g(0.5).toFixed(2)}。`,
    `Why: a wrong node makes two children, and a wrong child survives only if each of its five new bits is unknown or agrees by chance, with probability (1 − f/2)⁵. So wrong subtrees grow by a factor 2(1 − f/2)⁵ per bit: ${g(0.18).toFixed(2)} at 18%, ${g(0.27).toFixed(2)} at 27%, ${g(0.5).toFixed(2)} at 50%.`);
  const pts = Array.from({length: 61}, (_, i) => `${PX(i / 100).toFixed(1)} ${PY(g(i / 100)).toFixed(1)}`);
  S.add(text(596, 52, '2(1 − f/2)⁵', {cls: 'an-m', a: fW}), line(PX(0), PY(0), PX(0.6), PY(0), {a: fW}), line(PX(0), PY(0), PX(0), PY(2), {a: fW}),
    line(PX(0), PY(1), PX(0.6), PY(1), {cls: 'dash', a: fW}), text(PX(0) - 4, PY(1) + 3.5, '1', {cls: 'an-xs', anchor: 'end', a: fW}), text(PX(0) - 4, PY(2) + 3.5, '2', {cls: 'an-xs', anchor: 'end', a: fW}),
    text(PX(0), PY(0) + 14, '0', {cls: 'an-xs', a: fW}), text(PX(0.6), PY(0) + 14, '60%', {cls: 'an-xs', a: fW}), path(`M${pts.join(' L')}`, {cls: 'accent', a: fW, draw: true}),
    ns.map((nn, i) => [circle(PX(nn / total), PY(g(nn / total)), 4, {cls: i === 2 ? 'warn' : '', a: fW}),
      text(PX(nn / total) + [-7, 7, 0][i], PY(g(nn / total)) + [3, 14, -8][i], `${Math.round(100 * nn / total)}%`, {cls: 'an-xs', anchor: ['end', 'start', 'middle'][i], a: fW})]));
  const fEnd = S.frame(`2(1 − f/2)⁵ = 1 在 f = 2 − 2^(4/5) ≈ ${(100 * f0).toFixed(1)}%。Heninger 与 Shacham 的分析给出：小 e、随机泄露时，已知约 27% 的位就有期望多项式时间（论文的结论，来自分析与实验）；在阈值附近，单个实例的表现会有起伏。只泄露部分字段时，每一位的检查更少，阈值更高。`,
    `2(1 − f/2)⁵ = 1 at f = 2 − 2^(4/5) ≈ ${(100 * f0).toFixed(1)}%. Heninger and Shacham's analysis gives expected polynomial time from about 27% known bits with small e and random leakage (the paper's claim, from analysis and experiments); near the threshold single instances vary. With fewer fields leaked there are fewer checks per bit and the threshold is higher.`);
  S.add(line(PX(f0), PY(1), PX(f0), PY(0), {cls: 'warn', a: fEnd}), text(PX(f0), PY(0) + 28, `f ≈ ${(100 * f0).toFixed(1)}%`, {cls: 'an-l', a: fEnd}));
  return S.done({input: `${T('同一把密钥', 'same key')},  e = ${HS.e},  ${T('已知', 'known')} ${ns.map(nn => `${pct(nn)}%`).join(' / ')}`, title: T('二、需要知道多少位', '2. How many bits must be known'),
    lead: T('已知位越少，错的分支被剪得越慢。每一位错的子树的增长因子是 2(1 − f/2)⁵；它小于 1 时搜索收敛，大于 1 时爆炸。',
      'The fewer bits are known, the slower wrong branches are cut. The growth factor of a wrong subtree per bit is 2(1 − f/2)⁵: below 1 the search converges, above 1 it explodes.')});
}

/* ---- Boneh–Durfee: a bivariate small root modulo e (Herrmann–May lattice, algorithms/boneh_durfee.py) ---- */

const binom = (n, k) => { let r = 1n; for (let i = 0; i < k; i++) r = r * BigInt(n - i) / BigInt(i + 1); return r; };
const BD = {N: 1000000016000000063n, e: 248469097932315241n, X: 1n << 17n, Y: 1n << 30n, m: 3, t: 1};
const sci = v => { const E = Math.floor(Math.log10(v)); return `${(v / 10 ** E).toFixed(1)}·10${sup(E)}`; };
let bdCache = null;

function bdRun() {
  if (bdCache) return bdCache;
  const {N, e, X, Y, m, t} = BD, A = (N + 1n) / 2n, U = X * Y + 1n;
  /** x^xs·y^ys·f^k·e^(m−k) with f = u + A·x and every xy replaced by u − 1: Map "a,b,c" → coefficient of uᵃxᵇyᶜ. */
  const shift = (k, xs, ys) => {
    const out = new Map();
    for (let px = 0; px <= k; px++) {
      const coef = binom(k, px) * A ** BigInt(px) * e ** BigInt(m - k), x = px + xs, pr = Math.min(x, ys);
      for (let s = 0; s <= pr; s++) {
        const key = `${k - px + s},${x - pr},${ys - pr}`;
        out.set(key, (out.get(key) || 0n) + coef * binom(pr, s) * ((pr - s) % 2 ? -1n : 1n));
      }
    }
    for (const [key, v] of out) if (!v) out.delete(key);
    return out;
  };
  const shifts = [], labels = [], diag = [];
  for (let k = 0; k <= m; k++) for (let i = 0; i <= m - k; i++) { shifts.push(shift(k, i, 0)); diag.push(`${k},${i},0`); labels.push([powName('x', i), powName('f', k), powName('e', m - k)].filter(Boolean).join('·')); }
  for (let j = 1; j <= t; j++) for (let k = Math.floor(m / t) * j; k <= m; k++) { shifts.push(shift(k, 0, j)); diag.push(`${k},0,${j}`); labels.push([powName('y', j), powName('f', k), powName('e', m - k)].filter(Boolean).join('·')); }
  const monos = [...new Set(shifts.flatMap(s => [...s.keys()]))].map(s => s.split(',').map(Number))
    .sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2] || a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  const scales = monos.map(([a, b, c]) => U ** BigInt(a) * X ** BigInt(b) * Y ** BigInt(c));
  const rows = shifts.map(s => monos.map((mo, i) => (s.get(mo.join(',')) || 0n) * scales[i]));
  const reduced = lll(rows);
  const toXY = row => {
    const P = new Map();
    row.forEach((v, c) => {
      if (!v) return;
      const [a, b, cc] = monos[c], co = v / scales[c];
      if (co * scales[c] !== v) throw Error('boneh-durfee: row outside the scaled lattice');
      for (let s = 0; s <= a; s++) { const key = `${s + b},${s + cc}`; P.set(key, (P.get(key) || 0n) + co * binom(a, s)); }
    });
    return P;
  };
  const polys = reduced.map(toXY), evalXY = (P, x, y) => [...P].reduce((s, [key, v]) => { const [i, j] = key.split(',').map(Number); return s + v * x ** BigInt(i) * y ** BigInt(j); }, 0n);
  let sol = null, tried = 0;
  for (let i = 0; i < 6 && !sol; i++) for (let j = i + 1; j < 6 && !sol; j++) {
    tried++;
    const R = resultantY(polys[i], polys[j]);
    if (R.every(v => v === 0n)) continue;
    for (const x0 of integerRoots(R, 1, Number(X) - 1).filter(x => x % 2n === 0n)) {
      const hy = atX(polys[i], x0), use = hy.some(Boolean) ? hy : atX(polys[j], x0);
      if (sol || !use.some(Boolean)) continue;
      for (const y0 of integerRoots(use, -Number(Y) + 1, -1)) {
        if (evalXY(polys[i], x0, y0) || evalXY(polys[j], x0, y0)) continue;
        const k = x0 / 2n, phi = N + 1n + 2n * y0, s = -2n * y0, D = s * s - 4n * N;
        if ((1n + k * phi) % e || D < 0n || !isSquare(D)) continue;
        const r = isqrt(D), p = (s - r) / 2n, q = (s + r) / 2n;
        if (p * q === N) sol = {i, j, R, x0, y0, k, phi, s, p, q, d: (1n + k * phi) / e};
      }
    }
  }
  if (!sol || (sol.p - 1n) * (sol.q - 1n) !== sol.phi || e * sol.d - 1n !== sol.k * sol.phi) throw Error('boneh-durfee: the demo lattice does not give the key');
  const absBits = v => lg(v < 0n ? -v : v), size = row => absBits(row.reduce((s, v) => s + v * v, 0n)) / 2 + Math.log2(rows.length) / 2;
  // For the picture: columns by total degree, then y, then fewer u first; rows by their diagonal monomial uᵏxⁱyʲ. Lower triangular.
  const cols = monos.map((_, i) => i).sort((a, b) => { const [ua, xa, ya] = monos[a], [ub, xb, yb] = monos[b]; return ua + xa + ya - ub - xb - yb || ya - yb || ua - ub; });
  const pos = new Map(cols.map((c, i) => [monos[c].join(','), i])), order = rows.map((_, i) => i).sort((a, b) => pos.get(diag[a]) - pos.get(diag[b]));
  const shown = order.map(r => cols.map(c => rows[r][c]));
  if (shown.some((row, i) => !row[i] || row.some((v, j) => j > i && v))) throw Error('boneh-durfee: the basis is not triangular in the drawn order');
  bdCache = {A, U, labels, monos, cols, shown, rows, reduced, polys, sol, tried, order, vanish: polys.map(P => evalXY(P, sol.x0, sol.y0) === 0n),
    rowBits: Math.max(...rows.flat().filter(Boolean).map(absBits)), redBits: Math.max(...reduced.flat().filter(Boolean).map(absBits)),
    sizes: reduced.slice(0, 6).map(size), em: lg(e ** BigInt(m)), Rbits: Math.max(...sol.R.map(absBits)), Rdeg: sol.R.findLastIndex(v => v !== 0n)};
  return bdCache;
}

function bdIdea() {
  const {N, e} = BD, {convergents} = continuedFraction(e, N);
  const wienerHits = convergents.filter(([k, d]) => {
    if (!k || (e * d - 1n) % k) return false;
    const S2 = N + 1n - (e * d - 1n) / k, D = S2 * S2 - 4n * N;
    return D >= 0n && isSquare(D) && (S2 + isqrt(D)) % 2n === 0n;
  });
  if (wienerHits.length) throw Error('boneh-durfee: Wiener already breaks the demo key');
  const wb = Math.pow(Number(N), 0.25) / 3, bb = Math.pow(Number(N), 0.292), L = v => 40 + (Math.log10(v) - 3) / 3 * 600, axis = 92;
  const S = new Scene(680, 300);
  S.parts.unshift(rect(L(1e3), axis - 12, L(wb) - L(1e3), 18, {cls: 'band', rx: 4}));
  S.frame(`公钥 N = ${N}，e = ${e}；e 与 N 差不多大，d 可能很小。Wiener 的连分数能抓到 d < N^(1/4)/3 ≈ ${wb.toFixed(0)}；Boneh 与 Durfee 用格把界推到 N^0.292 ≈ ${sci(bb)}。这把密钥的 d 在哪里？`,
    `Public key N = ${N}, e = ${e}; e is about as large as N, so d may be small. Wiener's continued fractions catch d < N^(1/4)/3 ≈ ${wb.toFixed(0)}; Boneh and Durfee push the bound to N^0.292 ≈ ${sci(bb)} with a lattice. Where is d for this key?`);
  S.add(text(20, 26, `N = ${N},  e = ${e}`, {cls: 'an-b', anchor: 'start'}),
    line(L(1e3), axis, L(1e6), axis), [1e3, 1e4, 1e5, 1e6].map(v => [line(L(v), axis - 4, L(v), axis + 4), text(L(v), axis + 18, `10${sup(Math.log10(v))}`, {cls: 'an-xs'})]),
    text(L(1e6), axis + 34, T('d（对数刻度）', 'd (log scale)'), {cls: 'an-xs', anchor: 'end'}),
    text((L(1e3) + L(wb)) / 2, axis - 22, `Wiener: d < ${wb.toFixed(0)}`, {cls: 'an-s'}),
    line(L(bb), axis - 16, L(bb), axis + 16, {cls: 'accent'}), text(L(bb), axis - 22, `N^0.292 ≈ ${sci(bb)}`, {cls: 'an-l'}));
  const f1 = S.frame(`先试 Wiener：e/N 共有 ${convergents.length} 个渐近分数，没有一个通过检验（φ 为整数，且 p + q 与 pq 给出完全平方的判别式）。按 Wiener 定理（两个素数大小相近时），d 在 N^(1/4)/3 之上。`,
    `Wiener first: e/N has ${convergents.length} convergents, and none passes the test (an integer φ, with p + q and pq giving a square discriminant). By Wiener's theorem (for primes of similar size), d lies above N^(1/4)/3.`);
  S.add(rect(L(1e3), axis - 12, L(wb) - L(1e3), 18, {cls: 'warn ghost', rx: 4, a: f1}), text((L(1e3) + L(wb)) / 2, axis + 38, T(`✗ ${convergents.length} 个渐近分数都不行`, `✗ none of ${convergents.length} convergents`), {cls: 'an-no', a: f1}));
  const f2 = S.frame(`写出密钥方程 e·d = 1 + k·φ(N)，φ(N) = N + 1 − (p + q)。令 A = (N + 1)/2、y = −(p + q)/2，则 φ(N) = 2(A + y)；再令 x = 2k，得 1 + x(A + y) ≡ 0 (mod e)。所以 (x₀, y₀) = (2k, −(p + q)/2) 是 f(x, y) = x(A + y) + 1 模 e 的根。`,
    `Write the key equation e·d = 1 + k·φ(N) with φ(N) = N + 1 − (p + q). Put A = (N + 1)/2 and y = −(p + q)/2, so φ(N) = 2(A + y); with x = 2k, 1 + x(A + y) ≡ 0 (mod e). So (x₀, y₀) = (2k, −(p + q)/2) is a root of f(x, y) = x(A + y) + 1 modulo e.`);
  S.add(text(20, 160, 'e·d = 1 + k·φ(N),   φ(N) = N + 1 − (p + q) = 2(A + y)', {cls: 'an-m', anchor: 'start', a: f2}),
    text(20, 182, 'A = (N + 1)/2,   y = −(p + q)/2,   x = 2k', {cls: 'an-m', anchor: 'start', a: f2}),
    text(20, 206, 'f(x, y) = x(A + y) + 1 ≡ 0 (mod e)   at (x₀, y₀) = (2k, −(p + q)/2)', {cls: 'an-m', anchor: 'start', a: f2, h: f2}));
  const f3 = S.frame(`两个坐标都比 e ≈ 2^${lg(e).toFixed(1)} 小得多：e < φ(N) 推出 k < d，所以 0 < x₀ = 2k < 2d，X = 2¹⁷ 覆盖 d < 2¹⁶；|y₀| = (p + q)/2 ≈ √N < Y = 2³⁰。这是两个变量的模 e 小根问题，Coppersmith 的情形。`,
    `Both coordinates are small next to e ≈ 2^${lg(e).toFixed(1)}: e < φ(N) gives k < d, so 0 < x₀ = 2k < 2d, and X = 2¹⁷ covers d < 2¹⁶; |y₀| = (p + q)/2 ≈ √N < Y = 2³⁰. A small root of a polynomial modulo e, in two variables: Coppersmith's setting.`);
  S.add(bitBars([{label: 'e', bits: lg(e), cls: 'warn', a: f3}, {label: 'X = 2¹⁷ > x₀', bits: 17, cls: 'accent', a: f3}, {label: 'Y = 2³⁰ > |y₀|', bits: 30, cls: 'accent', a: f3}], 120, 226, 260, 60));
  const fEnd = S.frame(`方案：造许多在 (x₀, y₀) 处被 e³ 整除的多项式，LLL 约化，取两个短的、在整数上也为 0 的，再用结式消去 y。d < N^0.292 时格能把它们压得足够短；两个多项式代数无关则是启发式假设，要逐例检验。`,
    `The plan: many polynomials that vanish modulo e³ at (x₀, y₀), LLL, two short ones that vanish over ℤ as well, then eliminate y with a resultant. For d < N^0.292 the lattice makes them short enough; that the two are algebraically independent is a heuristic, checked on each instance.`);
  S.add(box(470, 230, 196, 50, T('格 + 结式', 'lattice + resultant'), T('下一段', 'next scene'), {cls: 'accent', a: fEnd}));
  return S.done({input: `N = ${N},  e = ${e}`, title: T('一、把密钥方程写成模 e 的小根', '1. The key equation as a small root modulo e'),
    lead: T('d 太大时 Wiener 的逼近不够紧。Boneh–Durfee 把 e·d = 1 + k·φ(N) 看成两个小未知数 2k 与 −(p + q)/2 的模 e 方程。',
      'When d is too large, Wiener’s approximation is too loose. Boneh–Durfee read e·d = 1 + k·φ(N) as an equation modulo e in two small unknowns, 2k and −(p + q)/2.')});
}

function bdLattice() {
  const {N, e, X, Y, m, t} = BD, B = bdRun(), {sol, labels, monos, cols, shown, rows, reduced, order, vanish, sizes, em} = B, c = 12, bx = 84, rx = 254, y0 = 52;
  const mono = ([a, b, cc]) => `${powName('u', a)}${powName('x', b)}${powName('y', cc)}` || '1', delta = lg(sol.d) / lg(N), wb = Math.pow(Number(N), 0.25) / 3, bb = Math.pow(Number(N), 0.292);
  const lo = 150, hi = 190, BX = 470, BW = 150, sx = v => BX + (v - lo) / (hi - lo) * BW, below = sizes.filter(v => v < em).length, I = sol.i + 1, J = sol.j + 1;
  const y0s = String(sol.y0).replace('-', '−'), vrows = vanish.map((v, i) => (v ? `b${sub(i + 1)}` : '')).filter(Boolean);
  const S = new Scene(680, 340);
  S.frame(`移位多项式 x^i·f^k·e^(${m}−k)（k ≤ ${m}，i ≤ ${m} − k）加一个 y 移位 y·f³，共 ${rows.length} 个；每个在 (x₀, y₀) 处被 e³ 整除。Herrmann–May 线性化：令 u = xy + 1，则 f = u + A·x，所有 xy 换成 u − 1 后只剩 ${monos.length} 个单项式（${cols.map(c => mono(monos[c])).join('、')}）。第 uᵃxᵇyᶜ 列乘 UᵃXᵇYᶜ（U = XY + 1）。x^i·f^k 这一行含 u^k·x^i，系数 e^(${m}−k)，且没有更靠后的列：基是三角的。`,
    `Shift polynomials x^i·f^k·e^(${m}−k) (k ≤ ${m}, i ≤ ${m} − k) and one y-shift y·f³: ${rows.length} in all, each divisible by e³ at (x₀, y₀). Herrmann–May linearization: with u = xy + 1, f = u + A·x, and once every xy is replaced by u − 1 only ${monos.length} monomials remain (${cols.map(c => mono(monos[c])).join(', ')}). Column uᵃxᵇyᶜ is scaled by UᵃXᵇYᶜ with U = XY + 1. Row x^i·f^k contains u^k·x^i with coefficient e^(${m}−k), and no later column: the basis is triangular.`);
  S.add(text(20, 26, `f = u + A·x,  u = xy + 1,  m = ${m},  t = ${t},  X = 2¹⁷,  Y = 2³⁰`, {cls: 'an-m', anchor: 'start'}),
    text(bx, y0 - 8, T(`基（${rows.length} × ${rows.length}）`, `basis (${rows.length} × ${rows.length})`), {cls: 'an-xs', anchor: 'start'}),
    order.map((r, i) => text(bx - 6, y0 + i * c + c / 2 + 3, labels[r], {cls: 'an-xs', anchor: 'end'})), heat(shown, bx, y0, c, B.rowBits, {lo: 40}));
  const f1 = S.frame(`LLL（精确整数运算）约化这 ${rows.length} 行：最大元素从约 2^${B.rowBits.toFixed(0)} 降到 2^${B.redBits.toFixed(0)}。每个约化行去掉缩放、把 u = xy + 1 代回，就是一个整系数多项式 bᵢ(x, y)，在 (x₀, y₀) 处仍被 e³ 整除。`,
    `LLL (exact integers) reduces the ${rows.length} rows: the largest entry drops from about 2^${B.rowBits.toFixed(0)} to 2^${B.redBits.toFixed(0)}. Each reduced row, unscaled and with u = xy + 1 put back, is an integer polynomial bᵢ(x, y) that is still divisible by e³ at (x₀, y₀).`);
  S.add(arrow(bx + rows.length * c + 4, y0 + rows.length * c / 2, rx - 6, y0 + rows.length * c / 2, {a: f1, label: 'LLL', cls: 'accent'}), heat(reduced.map(row => cols.map(j => row[j])), rx, y0, c, B.rowBits, {a: f1, lo: 40}),
    reduced.map((_, i) => text(rx + rows.length * c + 4, y0 + i * c + c / 2 + 3, `b${sub(i + 1)}`, {cls: 'an-xs', anchor: 'start', a: f1})));
  const f2 = S.frame(`Howgrave-Graham 的充分条件是 √${rows.length}·‖bᵢ‖ < e³ ≈ 2^${em.toFixed(1)}。最短的六行是 2^${Math.min(...sizes).toFixed(1)} 到 2^${Math.max(...sizes).toFixed(1)}：${below ? `只有 ${below} 行在界下` : '都不在界下'}。所以这里不能保证它们在整数上为 0，只能试，再检验。`,
    `Howgrave-Graham's sufficient condition is √${rows.length}·‖bᵢ‖ < e³ ≈ 2^${em.toFixed(1)}. The six shortest rows are at 2^${Math.min(...sizes).toFixed(1)} to 2^${Math.max(...sizes).toFixed(1)}: ${below ? `only ${below} below the bound` : 'none below the bound'}. So vanishing over ℤ is not guaranteed here; it is tried, then checked.`);
  S.add(text(BX, y0 - 8, T(`√${rows.length}·‖bᵢ‖ 的位数`, `bits of √${rows.length}·‖bᵢ‖`), {cls: 'an-xs', anchor: 'start', a: f2}),
    sizes.map((v, i) => [text(BX - 6, y0 + 10 + i * 20, `b${sub(i + 1)}`, {cls: 'an-xs', anchor: 'end', a: f2}),
      `<rect x="${BX}" y="${y0 + i * 20}" width="${(sx(v) - BX).toFixed(1)}" height="13" rx="3" class="an-bar"${timing({a: f2, s: vanish[i] ? {[f2 + 4]: 'ok'} : null})}/>`,
      text(sx(v) + 4, y0 + 10 + i * 20, v.toFixed(1), {cls: 'an-xs', anchor: 'start', a: f2})]),
    line(sx(em), y0 - 4, sx(em), y0 + 120, {cls: 'warn', a: f2}), text(sx(em), y0 + 134, `e³ ≈ 2^${em.toFixed(1)}`, {cls: 'an-l', a: f2}));
  const f3 = S.frame(`找两行在整数上有公共零点：对最短六行中的每一对，取关于 y 的结式（只剩 x 的多项式），看它在 (0, X) 里有没有偶数整数根。按顺序试，第一对成立的是 b${sub(I)}、b${sub(J)}（15 对中的第 ${B.tried} 对）：结式 ${B.Rdeg} 次，系数最多 ${B.Rbits.toFixed(0)} 位，根 x₀ = ${sol.x0}。`,
    `Look for two rows with a common zero over ℤ: for each pair among the six shortest rows, take the resultant in y (a polynomial in x alone) and look for even integer roots in (0, X). Trying the pairs in order, the first that works is b${sub(I)} and b${sub(J)} (pair ${B.tried} of 15): the resultant has degree ${B.Rdeg}, coefficients up to ${B.Rbits.toFixed(0)} bits, and the root x₀ = ${sol.x0}.`);
  S.add(text(20, 222, `Res_y(b${sub(I)}, b${sub(J)}): ${T(`${B.Rdeg} 次，系数 ≤ ${B.Rbits.toFixed(0)} 位；(0, X) 里的偶数根 x₀ = ${sol.x0}`, `degree ${B.Rdeg}, coefficients ≤ ${B.Rbits.toFixed(0)} bits; even root in (0, X): x₀ = ${sol.x0}`)}`, {cls: 'an-m', anchor: 'start', a: f3, h: f3}),
    [I, J].map(r => rect(rx - 2, y0 + (r - 1) * c - 1, rows.length * c + 1, c, {cls: 'warn ghost', rx: 3, a: f3})));
  const f4 = S.frame(`代入 x₀：b${sub(I)}(${sol.x0}, y) 有整数根 y₀ = ${y0s} ∈ (−Y, 0)，b${sub(J)}(x₀, y₀) 也为 0。`,
    `Substitute x₀: b${sub(I)}(${sol.x0}, y) has the integer root y₀ = ${y0s} in (−Y, 0), and b${sub(J)}(x₀, y₀) = 0 as well.`);
  S.add(text(20, 244, `b${sub(I)}(x₀, y) = 0  ⇒  y₀ = ${y0s};   b${sub(J)}(x₀, y₀) = 0`, {cls: 'an-m', anchor: 'start', a: f4, h: f4}));
  const f5 = S.frame(`k = x₀/2 = ${sol.k}，φ = N + 1 + 2y₀ = ${sol.phi}。p + q = −2y₀ = ${sol.s}，所以 p、q 是 z² − ${sol.s}z + N 的根：${sol.p} 和 ${sol.q}。`,
    `k = x₀/2 = ${sol.k} and φ = N + 1 + 2y₀ = ${sol.phi}. p + q = −2y₀ = ${sol.s}, so p and q are the roots of z² − ${sol.s}z + N: ${sol.p} and ${sol.q}.`);
  S.add(text(20, 266, `k = x₀/2 = ${sol.k},   φ = N + 1 + 2y₀ = ${sol.phi},   p + q = ${sol.s}`, {cls: 'an-m', anchor: 'start', a: f5, h: f5}));
  const f6 = S.frame(`d = (1 + k·φ)/e = ${sol.d}，e·d − 1 = ${sol.k}·φ 精确成立。事后检验：约化行 ${vrows.join('、')} 在 (x₀, y₀) 处在整数上为 0。`,
    `d = (1 + k·φ)/e = ${sol.d}, and e·d − 1 = ${sol.k}·φ exactly. Checked afterwards: the reduced rows ${vrows.join(', ')} vanish at (x₀, y₀) over ℤ.`);
  S.add(box(20, 280, 330, 44, `N = ${sol.p} × ${sol.q}`, `d = (1 + kφ)/e = ${sol.d}`, {cls: 'accent', a: f6}));
  const fEnd = S.frame(`d = ${sol.d} ≈ N^${delta.toFixed(3)}：在 Wiener 的 N^(1/4)/3 ≈ ${wb.toFixed(0)} 之上，N^0.292 ≈ ${sci(bb)} 之下。条件：e·d ≡ 1 (mod φ(N))（只对 λ(N) 成立的 d 不一定给出整数 k）；两个约化行要代数无关——这是 N^0.292 背后的启发式假设，这里由精确解验证。`,
    `d = ${sol.d} ≈ N^${delta.toFixed(3)}: above Wiener's N^(1/4)/3 ≈ ${wb.toFixed(0)}, below N^0.292 ≈ ${sci(bb)}. Conditions: e·d ≡ 1 (mod φ(N)) — a d valid only modulo λ(N) need not give an integer k — and two reduced rows must be algebraically independent, the heuristic behind N^0.292, here confirmed by the exact solution.`);
  S.add(text(370, 296, `${wb.toFixed(0)} < d = ${sol.d} < ${sci(bb)}`, {cls: 'an-ok', anchor: 'start', a: fEnd}), text(370, 316, `d ≈ N^${delta.toFixed(3)}`, {cls: 'an-m', anchor: 'start', a: fEnd}));
  return S.done({input: `N = ${N},  e = ${e},  X = 2¹⁷,  Y = 2³⁰,  m = ${m},  t = ${t}`, title: T('二、Herrmann–May 格与结式', '2. The Herrmann–May lattice and a resultant'),
    lead: T('11 个移位多项式在 (x₀, y₀) 处都被 e³ 整除。LLL 找出系数小的组合；取两个在整数上有公共零点的，结式消去 y 得到 x₀，再回代得到 y₀ 与 φ(N)。',
      'Eleven shift polynomials are divisible by e³ at (x₀, y₀). LLL finds combinations with small coefficients; two with a common zero over ℤ are combined in a resultant that eliminates y, giving x₀, and substituting back gives y₀ and φ(N).')});
}

/* ---- ROCA: primes confined to a small subgroup modulo M (algorithms/roca_toy.py) ---- */

function roca() {
  const N = 10333826672731n, M = 30030n, g = 65537n, primes = [2n, 3n, 5n, 7n, 11n, 13n], m = 4, beta = [49, 100];
  const X = (2n * isqrt(N) + M - 1n) / M + 1n, phiM = primes.reduce((s, l) => s * (l - 1n), 1n), sub0 = [1n];
  while (sub0.at(-1) * g % M !== 1n) sub0.push(sub0.at(-1) * g % M);
  const ord = sub0.length, fp = sub0.indexOf(N % M), inv = modinv(M, N), tries = [];
  for (const [a, r] of sub0.entries()) {
    if (tries.at(-1)?.hit) break;
    const L = smallRoot(N, [mod(r * inv, N), 1n], X, m, m, beta), roots = integerRoots(L.h, 0, Number(X) - 1);
    tries.push({a, r, roots, hit: roots.map(k => ({k, p: M * k + r})).find(o => o.p > 1n && o.p < N && N % o.p === 0n)});
  }
  const last = tries.at(-1), hit = last.hit, p = hit?.p, q = p ? N / p : 0n, aq = sub0.indexOf(q % M);
  if (primes.reduce((s, l) => s * l, 1n) !== M || gcd(M, N) !== 1n || fp < 0 || !hit || aq < 0 || (last.a + aq) % ord !== fp || p ** 100n < N ** 49n || tries.slice(0, -1).some(o => o.hit)) throw Error('roca: the demo key does not have the restricted form');
  const S = new Scene(680, 320), cx = 150, cy = 178, R = 88, ang = a => (-90 + a * 360 / ord) * Math.PI / 180;
  const at = (a, r) => [cx + r * Math.cos(ang(a)), cy + r * Math.sin(ang(a))];
  S.frame(`N = ${N}（${bits(N)} 位）。它的素数来自一个快速生成器：p = k·M + (65537^a mod M)，M = 2·3·5·7·11·13 = ${M}，a 和 k 保密。目标：分解 N。`,
    `N = ${N} (${bits(N)} bits). Its primes come from a fast generator: p = k·M + (65537^a mod M) with M = 2·3·5·7·11·13 = ${M}, and a, k secret. Goal: factor N.`);
  S.add(text(20, 26, `N = ${N}`, {cls: 'an-b', anchor: 'start'}), text(660, 26, `M = 2·3·5·7·11·13 = ${M},  g = ${g}`, {cls: 'an-m', anchor: 'end'}),
    text(340, 150, `p = k·${M} + (${g}ᵃ mod ${M})`, {cls: 'an-b', z: 0}), text(340, 178, T('a、k 保密；q 也这样生成', 'a and k secret; q is made the same way'), {cls: 'an-s', z: 0}));
  const f1 = S.frame(`g^a mod M（a = 0…${ord - 1}）构成一个 ${ord} 阶循环子群，就是这个环。随机素数模 M 可以落在 φ(M) = ${phiM} 个可逆剩余类中的任何一个；这种素数只用其中 ${ord} 个。`,
    `The residues g^a mod M (a = 0 … ${ord - 1}) form a cyclic subgroup of order ${ord}: the ring. A random prime can sit in any of the φ(M) = ${phiM} invertible classes modulo M; these primes use only ${ord} of them.`);
  S.add(circle(cx, cy, R, {cls: 'ghost', a: f1}), text(cx, cy - 4, `⟨${g}⟩ mod ${M}`, {cls: 'an-s', a: f1}), text(cx, cy + 12, T(`${ord} 个剩余`, `${ord} residues`), {cls: 'an-xs', a: f1}),
    sub0.map((r, a) => {
      const [x, y] = at(a, R), [lx, ly] = at(a, R + 22), anchor = lx < cx - 5 ? 'end' : lx > cx + 5 ? 'start' : 'middle';
      return [circle(x, y, 5, {a: f1, s: a === fp ? {[f1 + 1]: 'hit'} : null}), text(lx, ly + 4, String(r), {cls: 'an-xs', anchor, a: f1})];
    }),
    text(300, 64, T(`随机素数：φ(M) = ${phiM} 个剩余类`, `random prime: φ(M) = ${phiM} classes`), {cls: 'an-s', anchor: 'start', a: f1}),
    `<rect x="300" y="72" width="360" height="12" rx="3" class="an-bar"${timing({a: f1})}/>`,
    `<rect x="300" y="90" width="${Math.max(2, 360 * ord / Number(phiM)).toFixed(1)}" height="12" rx="1" class="an-bar warn"${timing({a: f1})}/>`,
    text(308, 100, T(`这个生成器：${ord} 个（${ord}/${phiM}）`, `this generator: ${ord} (${ord}/${phiM})`), {cls: 'an-s', anchor: 'start', a: f1}));
  const f2 = S.frame(`指纹：N mod M = ${N % M} = g^${fp} mod M。若 p ≡ g^a、q ≡ g^b，则 N ≡ g^(a+b) 也在子群里。随机模数这样的概率是 ${ord}/${phiM} = 1/${phiM / BigInt(ord)}。指纹只说明有这种结构，并不给出因子。`,
    `Fingerprint: N mod M = ${N % M} = g^${fp} mod M. If p ≡ g^a and q ≡ g^b, then N ≡ g^(a+b) lies in the subgroup too; a random modulus does so with probability ${ord}/${phiM} = 1/${phiM / BigInt(ord)}. The fingerprint shows the structure; it does not give the factors.`);
  S.add(text(300, 134, `N mod M = ${N % M} = g${sup(fp)} mod M`, {cls: 'an-m', anchor: 'start', a: f2, h: f2}), circle(...at(fp, R), 6, {cls: 'warn', a: f2}));
  const f3 = S.frame(`猜 a：p = M·k + r，r = g^a mod M 已知，0 ≤ k < X = ${X}（素数大小相近时 p < 2√N）。乘以 M⁻¹ mod N：f(x) = x + r·M⁻¹ mod N 在模 p ≥ N^0.49 下有小根 k——未知因子的小根问题。每个猜测跑一次 m = t = ${m} 的格（${2 * m} 维）。`,
    `Guess a: then p = M·k + r with r = g^a mod M known and 0 ≤ k < X = ${X} (p < 2√N for primes of similar size). Multiply by M⁻¹ mod N: f(x) = x + r·M⁻¹ mod N has the small root k modulo p ≥ N^0.49, the unknown-factor problem. One lattice with m = t = ${m} (dimension ${2 * m}) per guess.`);
  S.add(text(300, 160, `p = M·k + r,   0 ≤ k < X = ${X}`, {cls: 'an-m', anchor: 'start', a: f3}), text(300, 180, `f(x) = x + r·M⁻¹ mod N,   β = 0.49`, {cls: 'an-m', anchor: 'start', a: f3}));
  const fT = tries.map(o => (o.hit
    ? S.frame(`a = ${o.a}，r = ${o.r}：h 有根 k = ${o.hit.k}，p = ${M}·${o.hit.k} + ${o.r} = ${p} 整除 N。`, `a = ${o.a}, r = ${o.r}: h has the root k = ${o.hit.k}, and p = ${M}·${o.hit.k} + ${o.r} = ${p} divides N.`)
    : S.frame(`a = ${o.a}，r = ${o.r}：${o.roots.length ? `h 的根 ${o.roots.join('、')} 给出的 M·k + r 都不整除 N` : 'h 在 [0, X) 里没有整数根'}。猜错了。`,
      `a = ${o.a}, r = ${o.r}: ${o.roots.length ? `the roots ${o.roots.join(', ')} of h give no M·k + r dividing N` : 'h has no integer root in [0, X)'}. Wrong guess.`)));
  S.add(table(300, 196, [{w: 30, label: 'a'}, {w: 64, label: 'r'}, {w: 96, label: T('h 的根 k < X', 'roots k < X')}, {w: 120, label: 'p = M·k + r'}],
    tries.map((o, i) => ({cells: [String(o.a), String(o.r), o.roots.length ? o.roots.join(', ') : '—', o.hit ? String(o.hit.p) : '✗'], a: fT[i], s: {[fT[i]]: o.hit ? 'ok' : 'no'}})), {rowH: 22, a: fT[0]}),
    mover(ring(10), tries.map((o, i) => [fT[i], at(o.a, R)]), {a: fT[0]}), circle(...at(last.a, R), 8, {a: fT.at(-1)}));
  const fQ = S.frame(`q = N / p = ${q} = ${M}·${q / M} + ${q % M}，而 ${q % M} = g^${aq} mod M：${last.a} + ${aq} = ${fp}，与指纹一致。`,
    `q = N / p = ${q} = ${M}·${q / M} + ${q % M}, and ${q % M} = g^${aq} mod M: ${last.a} + ${aq} = ${fp}, as the fingerprint said.`);
  S.add(circle(...at(aq, R), 8, {cls: 'warn', a: fQ}), box(300, 266, 270, 44, `${N} = ${p} × ${q}`, `p ≡ g${sup(last.a)},  q ≡ g${sup(aq)} (mod M)`, {cls: 'accent', a: fQ}));
  const fEnd = S.frame(`最多 ${ord} 次猜测，每次一个小格，而不是去搜 k。条件：素数确实是这种形式，子群小到可以枚举。真实的 ROCA（Nemec 等，CCS 2017，Infineon RSALib）里 M 是多得多的小素数之积；攻击改用 M 的一个精心挑选的因子 M′，在猜测次数与格的大小之间折中；论文给出的最坏情况是 1024 位密钥不到 3 个 CPU 月、2048 位不到 100 CPU 年（单核，期望时间为其一半；作者的估计）。`,
    `At most ${ord} guesses, one small lattice each, instead of a search over k. Conditions: the primes really have this form, and the subgroup is small enough to enumerate. In the real ROCA attack (Nemec et al., CCS 2017, Infineon's RSALib) M is a product of many more small primes; the attack replaces M by a well-chosen divisor M′ to balance the number of guesses against the lattice size, and the authors give worst cases of less than 3 CPU-months for 1024-bit keys and less than 100 CPU-years for 2048-bit keys on a single core, with the expected time half of that.`);
  S.add(text(586, 293, T(`${tries.length} 次猜测`, `${tries.length} guesses`), {cls: 'an-ok', anchor: 'start', a: fEnd}));
  return S.done({input: `N = ${N},  M = ${M},  g = ${g},  X = ${X},  β = 0.49,  m = t = ${m}`});
}

export const rsa = {
  wiener,
  'crt-signature-gcd': crtSignature,
  'rsa-message-recovery': messageRecovery,
  'totient-reduction': () => [fromPhi(), fromKeyPair()],
  coppersmith: () => [coppersmithIdea(), coppersmithLattice()],
  'coppersmith-unknown-factor': unknownFactor,
  'partial-prime-bits': partialPrimeBits,
  'partial-private-exponent': () => [ppeLift(), ppeLattice()],
  'random-private-bits': () => [hsTree(), hsThreshold()],
  'boneh-durfee': () => [bdIdea(), bdLattice()],
  roca,
};
