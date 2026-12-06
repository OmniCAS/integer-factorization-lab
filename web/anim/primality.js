// Animations for the four primality-test pages. Every number is computed here.

import {Scene, T, text, rect, box, cell, line, arrow, circle, mover, mark, seq} from './engine.js';
import {modpow, gcd, isqrt, iroot, order, sup} from './math.js';

const TIP = '<path d="M0 0 L-6 -10 L6 -10 z" class="an-tip"/>';

/* ---- trial division as a primality test: 97, then 49 ---- */

function trialPrime() {
  const S = new Scene(680, 250);
  const row = (N, y, first) => {
    const root = Number(isqrt(BigInt(N)));
    const ds = [2];
    for (let d = 3; d <= root; d += 2) ds.push(d);
    const beyond = ds[ds.length - 1] === 2 ? 3 : ds[ds.length - 1] + 2;
    const x0 = 150, step = 64, w = 52, cx = i => x0 + i * step + w / 2;
    const intro = first
      ? S.frame(`先算 ⌊√${N}⌋ = ${root}：若 ${N} = u·v，较小的那个因子不超过 ${root}，所以只需试到这里。`, `Compute ⌊√${N}⌋ = ${root}: if ${N} = u·v, the smaller factor is at most ${root}, so the scan stops there.`)
      : S.frame(`对照 N = ${N}：⌊√${N}⌋ = ${root}，边界上的 ${root} 本身也必须试。`, `Compare N = ${N}: ⌊√${N}⌋ = ${root}, and the boundary value ${root} itself must be tried.`);
    const hitAt = ds.findIndex(d => N % d === 0), tried = hitAt < 0 ? ds : ds.slice(0, hitAt + 1);
    const frames = tried.map(d => {
      const r = N % d;
      return r
        ? S.frame(`${N} mod ${d} = ${r}，不整除，继续。`, `${N} mod ${d} = ${r}: not a divisor, continue.`)
        : S.frame(`${N} mod ${d} = 0：找到因子 ${d}。`, `${N} mod ${d} = 0: ${d} is a factor.`);
    });
    const verdict = hitAt < 0
      ? S.frame(`下一个候选 ${beyond} > ${root}，停止：${N} 是素数。`, `The next candidate ${beyond} exceeds ${root}; stop: ${N} is prime.`)
      : S.frame(`${N} = ${ds[hitAt]} × ${N / ds[hitAt]}，是合数。`, `${N} = ${ds[hitAt]} × ${N / ds[hitAt]} is composite.`);
    const edge = x0 + ds.length * step - 6;
    S.add(
      text(20, y + 14, `N = ${N}`, {cls: 'an-b', anchor: 'start', a: intro}),
      text(20, y + 32, `⌊√N⌋ = ${root}`, {cls: 'an-s', anchor: 'start', a: intro}),
      text(20, y + 50, 'N mod d', {cls: 'an-s', anchor: 'start', a: frames[0]}),
      line(edge, y - 26, edge, y + 56, {cls: 'warn dash', a: intro}),
      text(edge + 4, y - 16, `√${N} ≈ ${Math.sqrt(N).toFixed(2)}`, {cls: 'an-l', anchor: 'start', a: intro}),
      cell(edge + 10, y, w, 32, String(beyond), {cls: 'ghost', a: intro}),
    );
    ds.forEach((d, i) => {
      const at = frames[i];
      S.add(cell(x0 + i * step, y, w, 32, String(d), {a: intro, h: at, s: at == null ? null : {[at + 1]: N % d ? 'no' : 'hit', ...(N % d ? {} : {[at]: 'hit'})}}));
      if (at != null) S.add(text(cx(i), y + 50, `${N % d}`, {cls: 'an-m', a: at, h: N % d ? null : [[at, verdict]]}));
    });
    const stops = [[intro, [cx(0), y - 4]], ...frames.map((at, i) => [at, [cx(i), y - 4]])];
    if (hitAt < 0) stops.push([verdict, [edge + 10 + w / 2, y - 4]]);
    S.add(mover(TIP, stops, {a: intro}));
    S.add(text(600, y + 20, hitAt < 0 ? T(`${N} 是素数`, `${N} is prime`) : `${N} = ${ds[hitAt]} × ${N / ds[hitAt]}`, {cls: hitAt < 0 ? 'an-ok' : 'an-no', a: verdict}));
  };
  row(97, 56, true);
  row(49, 166, false);
  return S.done({input: T('N = 97，对照 N = 49', 'N = 97, compared with N = 49')});
}

/* ---- Miller–Rabin: one base that is fooled, one that is a witness ---- */

function millerRabin() {
  const N = 1373653n, bases = [2n, 325n];
  let d = N - 1n, s = 0;
  while (d % 2n === 0n) { d /= 2n; s++; }
  const S = new Scene(680, 290);
  const f0 = S.frame(`把 N − 1 拆成 2ˢ·d：${N - 1n} = 2${sup(s)} × ${d}，所以 s = ${s}，d = ${d}。`, `Write N − 1 as 2ˢ·d: ${N - 1n} = 2${sup(s)} × ${d}, so s = ${s} and d = ${d}.`);
  S.add(
    text(20, 34, `N − 1 = ${N - 1n} =`, {anchor: 'start'}),
    box(210, 12, 90, 36, `2${sup(s)}`, `s = ${s}`, {cls: 'accent', a: f0}),
    text(315, 35, '×', {a: f0}),
    box(330, 12, 150, 36, String(d), T('d，奇数', 'd, odd'), {a: f0}),
  );
  const verdicts = [];
  bases.forEach((a, lane) => {
    const y = 88 + lane * 92, mid = y + 23;
    const chain = [modpow(a, d, N)];
    for (let j = 1; j < s; j++) chain.push(chain[j - 1] ** 2n % N);
    const passAt = chain[0] === 1n ? 0 : chain.findIndex(x => x === N - 1n), pass = passAt >= 0;
    const shown = pass ? chain.slice(0, passAt + 1) : chain;
    const span = 395 / shown.length, bx = j => 155 + j * span, bw = span - 60;
    const frames = shown.map((x, j) => (j === 0
      ? S.frame(`取底数 a = ${a}：x₀ = ${a}ᵈ mod N = ${x}。`, `Take base a = ${a}: x₀ = ${a}ᵈ mod N = ${x}.`)
      : S.frame(`平方：x${'₀₁₂₃₄₅₆₇₈₉'[j]} = ${shown[j - 1]}² mod N = ${x}${x === N - 1n ? T(' = N − 1，也就是 −1', ' = N − 1, that is −1') : T('，不是 −1', ', which is not −1')}。`,
        `Square: x${'₀₁₂₃₄₅₆₇₈₉'[j]} = ${shown[j - 1]}² mod N = ${x}${x === N - 1n ? ' = N − 1, that is −1' : ', which is not −1'}.`)));
    const end = pass
      ? S.frame(`链上出现了 −1，这一轮通过：底数 ${a} 没能揭穿 N。通过只说明“可能是素数”。`, `−1 appeared, so this round passes: base ${a} does not expose N. Passing only means “probably prime”.`)
      : S.frame(`s − 1 = ${s - 1} 次平方用完，始终没有出现 −1：${a} 是见证，N 一定是合数。`, `All s − 1 = ${s - 1} squarings are used and −1 never appeared: ${a} is a witness, so N is certainly composite.`);
    verdicts.push({a, pass});
    S.add(box(20, y, 75, 46, `a = ${a}`, '', {cls: 'accent', a: frames[0]}), arrow(95, mid, bx(0), mid, {label: 'aᵈ', a: frames[0]}));
    shown.forEach((x, j) => {
      const minus = x === N - 1n, one = x === 1n;
      S.add(box(bx(j), y, bw, 46, String(x), `x${'₀₁₂₃₄₅₆₇₈₉'[j]}${minus ? ' ≡ −1' : one ? ' = 1' : ' ≠ ±1'}`, {a: frames[j], h: frames[j], s: minus || one ? {[end]: 'ok'} : pass ? null : {[end]: 'hit'}}));
      if (j + 1 < shown.length) S.add(arrow(bx(j) + bw, mid, bx(j + 1), mid, {label: T('平方', 'square'), a: frames[j + 1]}));
    });
    const last = shown.length - 1;
    S.add(
      arrow(bx(last) + bw, mid, 550, mid, {a: end}),
      box(550, y, 120, 46, pass ? T('本轮通过', 'Round passes') : T('见证', 'Witness'), pass ? T('可能是素数', 'probably prime') : T('N 是合数', 'N is composite'), {cls: pass ? 'accent' : 'warn', a: end, h: end}),
      mover(circle(0, 0, 5, {cls: pass ? '' : 'warn'}), [...frames.map((at, j) => [at, [bx(j) + bw / 2, y - 9]]), [end, [610, y - 9]]], {a: frames[0]}),
    );
  });
  const witness = verdicts.find(v => !v.pass);
  const fin = S.frame(
    `结论：N = ${N} 是合数（见证底数 ${witness.a}）。这个结论不依赖任何假设，但检验本身不给出因子。`,
    `Conclusion: N = ${N} is composite (witness base ${witness.a}). This is unconditional, but the test does not produce a factor.`);
  S.add(text(340, 276, T(`N = ${N} 是合数`, `N = ${N} is composite`), {cls: 'an-no', a: fin}));
  return S.done({input: `N = ${N}, a = ${bases.join(', ')}`});
}

/* ---- Pocklington: a certificate from a partial factorisation of N − 1 ---- */

function pocklington() {
  const N = 97n, F = 32n, q = 2n, a = 5n, R = (N - 1n) / F;
  const fermat = modpow(a, N - 1n, N), half = modpow(a, (N - 1n) / q, N), g = gcd(half - 1n, N);
  const checks = [F * F > N, fermat === 1n, g === 1n];
  const S = new Scene(680, 290);
  const f0 = S.frame(`N − 1 = ${N - 1n} = ${F} × ${R}。只用已经分解的部分 F = ${F} = 2⁵；余下的 R = ${R} 不需要分解。`, `N − 1 = ${N - 1n} = ${F} × ${R}. Only the factored part F = ${F} = 2⁵ is used; the rest R = ${R} need not be factored.`);
  const total = Math.log2(Number(N - 1n)), wF = 440 * Math.log2(Number(F)) / total;
  S.add(
    text(20, 36, `N − 1 = ${N - 1n}`, {anchor: 'start'}),
    box(150, 14, wF, 36, `F = ${F} = 2⁵`, T('已分解', 'factored'), {cls: 'accent', a: f0}),
    box(150 + wF, 14, 440 - wF, 36, `R = ${R}`, T('不必分解', 'left alone'), {cls: 'ghost', a: f0}),
  );
  const rows = [
    [`F² = ${F * F} > ${N}`, T('门槛：F 超过 √N', 'threshold: F exceeds √N')],
    [`${a}${sup(N - 1n)} mod ${N} = ${fermat}`, T('费马条件', 'Fermat condition')],
    [`${a}${sup((N - 1n) / q)} mod ${N} = ${half},  gcd(${half} − 1, ${N}) = ${g}`, T(`对 F 的素因子 q = ${q}`, `for the prime q = ${q} of F`)],
  ];
  const caps = [
    [`门槛：F² = ${F * F} > ${N}，也就是 F > √N。`, `Threshold: F² = ${F * F} > ${N}, that is F > √N.`],
    [`取 a = ${a}：${a}${sup(N - 1n)} mod ${N} = ${fermat}，费马条件成立。`, `Take a = ${a}: ${a}${sup(N - 1n)} mod ${N} = ${fermat}, so the Fermat condition holds.`],
    [`对 F 的素因子 q = ${q}：${a}${sup((N - 1n) / q)} mod ${N} = ${half}，gcd(${half} − 1, ${N}) = ${g}。`, `For the prime q = ${q} of F: ${a}${sup((N - 1n) / q)} mod ${N} = ${half}, and gcd(${half} − 1, ${N}) = ${g}.`],
  ];
  rows.forEach(([formula, note], i) => {
    const at = S.frame(...caps[i]), y = 86 + i * 27;
    S.add(mark(28, y, checks[i], {a: at}), text(48, y, formula, {cls: 'an-m', anchor: 'start', a: at, h: at}), text(660, y, note, {cls: 'an-s', anchor: 'end', a: at}));
  });
  const x = v => 40 + v * 6, axis = 232;
  const candidates = [];
  for (let p = 1n + F; p <= N; p += F) candidates.push(Number(p));
  const f4 = S.frame(`两项合起来说明：${N} 的每个素因子 p 都满足 p ≡ 1 (mod ${F})，候选只有 ${candidates.join('、')}。`, `Together they show that every prime factor p of ${N} satisfies p ≡ 1 (mod ${F}); the only candidates are ${candidates.join(', ')}.`);
  S.add(line(x(0), axis, x(100), axis, {a: f4}), text(x(0), axis + 16, '0', {cls: 'an-xs', a: f4}), text(x(100), axis + 16, '100', {cls: 'an-xs', a: f4}));
  candidates.forEach(p => S.add(circle(x(p), axis, 5, {a: f4}), text(x(p), axis - 12, String(p), {cls: 'an-m', a: f4})));
  const root = Math.sqrt(Number(N));
  const f5 = S.frame(`合数必有不超过 √${N} ≈ ${root.toFixed(2)} 的素因子，而最小的候选是 ${candidates[0]}。所以 ${N} 没有真因子：它是素数，(F, a) = (${F}, ${a}) 就是证书。`, `A composite has a prime factor at most √${N} ≈ ${root.toFixed(2)}, yet the smallest candidate is ${candidates[0]}. So ${N} has no proper factor: it is prime, and (F, a) = (${F}, ${a}) is the certificate.`);
  S.add(
    rect(x(2), axis - 9, x(root) - x(2), 18, {cls: 'band', rx: 3, a: f5}),
    line(x(root), axis - 30, x(root), axis + 14, {cls: 'warn dash', a: f5}),
    text(x(root) + 5, axis - 22, `√${N} ≈ ${root.toFixed(2)}`, {cls: 'an-l', anchor: 'start', a: f5}),
    text(x(0), axis + 34, T('合数的最小素因子只能在这一段，这里没有候选', 'the least prime factor of a composite must lie here, and no candidate does'), {cls: 'an-s', anchor: 'start', a: f5}),
    text(600, axis + 40, T(`${N} 是素数`, `${N} is prime`), {cls: 'an-ok', a: f5}),
  );
  return S.done({input: `N = ${N}, F = ${F}, a = ${a}`});
}

/* ---- AKS: the four stages on N = 31 ---- */

function aks() {
  const n = 31, ell = Math.ceil(Math.log2(n)), bound = ell * ell;
  const powers = [];
  for (let k = 2; 2 ** k <= n; k++) { const b = Number(iroot(BigInt(n), k)); powers.push({k, b, value: b ** k}); }
  const ords = [];
  let r = 0;
  for (let c = 2; !r; c++) { const o = Number(order(BigInt(n % c), BigInt(c))); ords.push({r: c, o}); if (o > bound) r = c; }
  let phi = 0;
  for (let c = 1; c < r; c++) if (gcd(BigInt(c), BigInt(r)) === 1n) phi++;
  const limit = Math.floor(Math.sqrt(phi) * Math.log2(n));
  // (X + a)^n modulo (X^r − 1, n), coefficients lowest degree first.
  const mul = (f, g) => { const out = Array(r).fill(0); f.forEach((u, i) => u && g.forEach((v, j) => { out[(i + j) % r] = (out[(i + j) % r] + u * v) % n; })); return out; };
  const left = a => { let out = Array(r).fill(0), base = Array(r).fill(0); out[0] = 1; base[0] = a % n; base[1] = 1; for (let e = n; e; e >>= 1) { if (e & 1) out = mul(out, base); base = mul(base, base); } return out; };
  const right = a => { const out = Array(r).fill(0); out[n % r] = 1; out[0] = (out[0] + a) % n; return out; };
  let passed = 0;
  for (let a = 1; a <= limit; a++) if (left(a).every((c, i) => c === right(a)[i])) passed++;
  const allPass = passed === limit;

  const S = new Scene(680, 330);
  const f0 = S.frame(`第一步：${n} 不是真幂。对 k = 2…${powers[powers.length - 1].k}，⌊${n}^(1/k)⌋ 的 k 次方都不等于 ${n}。`, `Step 1: ${n} is not a perfect power. For k = 2…${powers[powers.length - 1].k}, the k-th power of ⌊${n}^(1/k)⌋ never equals ${n}.`);
  S.add(text(20, 28, T('① 不是真幂', '① Not a perfect power'), {anchor: 'start', a: f0}));
  powers.forEach(({k, b, value}, i) => S.add(box(180 + i * 160, 6, 150, 36, `${b}${sup(k)} = ${value} ≠ ${n}`, `k = ${k}`, {a: f0})));

  const base = 164, scale = 2.4, bx = c => 62 + (c - 2) * 21;
  const f1 = S.frame(`第二步：找最小的 r，使 ${n} 模 r 的阶超过 ℓ² = ${bound}（ℓ = ⌈log₂ ${n}⌉ = ${ell}）。竖条是 r = 2…${r} 各自的阶。`, `Step 2: find the least r for which the order of ${n} modulo r exceeds ℓ² = ${bound} (ℓ = ⌈log₂ ${n}⌉ = ${ell}). The bars are the orders for r = 2…${r}.`);
  const f2 = S.frame(`r = ${r}：${n} ≡ ${n % r} (mod ${r})，阶为 ${ords[ords.length - 1].o} > ${bound}。取 r = ${r}。`, `r = ${r}: ${n} ≡ ${n % r} (mod ${r}) has order ${ords[ords.length - 1].o} > ${bound}. Take r = ${r}.`);
  S.add(
    text(20, 66, T(`② 找 r：ord_r(${n}) > ${bound}`, `② Find r with ord_r(${n}) > ${bound}`), {anchor: 'start', a: f1}),
    line(58, base, 652, base, {a: f1}),
    line(58, base - bound * scale, 652, base - bound * scale, {cls: 'warn dash', a: f1}),
    text(52, base - bound * scale + 4, String(bound), {cls: 'an-l', anchor: 'end', a: f1}),
  );
  ords.forEach(({r: c, o}) => S.add(
    `<rect x="${bx(c)}" y="${base - o * scale}" width="15" height="${o * scale}" class="an-bar" data-a="${f1}"${c === r ? ` data-s="${f2}:ok"` : ''}/>`,
    text(bx(c) + 7.5, base + 12, String(c), {cls: 'an-xs', a: f1, h: c === r ? [[f2, 99]] : null}),
  ));

  const f3 = S.frame(`第三步：a = 2…${r} 与 ${n} 的 gcd 全是 1，且 ${n} > ${r}，进入多项式检验。`, `Step 3: gcd(a, ${n}) = 1 for a = 2…${r}, and ${n} > ${r}; go on to the polynomial test.`);
  S.add(text(20, 204, T(`③ gcd(a, ${n}) = 1（a = 2…${r}），${n} > ${r}`, `③ gcd(a, ${n}) = 1 for a = 2…${r}, and ${n} > ${r}`), {anchor: 'start', a: f3}), mark(660, 205, true, {a: f3, anchor: 'end'}));

  const picks = [...new Set([1, 2, 3, limit])].filter(a => a <= limit);
  const top = 240, cw = 22, xi = i => 22 + i * cw;
  const frames = picks.map((a, i) => (i === 0
    ? S.frame(`第四步：在模 (X${sup(r)} − 1, ${n}) 下比较 (X + a)${sup(n)} 与 X${sup(n)} + a。${r} 个格子是 X⁰…X${sup(r - 1)} 的系数；a = ${a} 时左边化成 X${sup(n % r)} + ${a}，与右边相同。`,
      `Step 4: compare (X + a)${sup(n)} with X${sup(n)} + a modulo (X${sup(r)} − 1, ${n}). The ${r} cells are the coefficients of X⁰…X${sup(r - 1)}; for a = ${a} the left side reduces to X${sup(n % r)} + ${a}, equal to the right side.`)
    : S.frame(`a = ${a}：系数仍然只有 X${sup(n % r)} 的 1 和常数项 ${a % n}，恒等式成立。`, `a = ${a}: again only the coefficient 1 of X${sup(n % r)} and the constant ${a % n} remain; the identity holds.`)));
  const first = frames[0];
  S.add(text(20, top - 12, T(`④ (X + a)${sup(n)} ≡ X${sup(n % r)} + a  (mod X${sup(r)} − 1, ${n})`, `④ (X + a)${sup(n)} ≡ X${sup(n % r)} + a  (mod X${sup(r)} − 1, ${n})`), {anchor: 'start', a: first}));
  S.add(seq(660, top - 12, picks.map((a, i) => [frames[i], `a = ${a}`]), {cls: 'an-l', anchor: 'end'}));
  const sample = left(picks[0]);
  for (let i = 0; i < r; i++) {
    const fixed = i !== 0;
    S.add(cell(xi(i), top, cw - 2, 24, fixed ? String(sample[i]) : '', {a: first, cls: sample[i] || !fixed ? 'accent' : ''}));
  }
  S.add(seq(xi(0) + (cw - 2) / 2, top + 16, picks.map((a, i) => [frames[i], String(left(a)[0])]), {cls: 'an-m'}));
  [0, n % r, r - 1].forEach(i => S.add(text(xi(i) + (cw - 2) / 2, top + 38, `X${sup(i)}`, {cls: 'an-xs', a: first})));
  const fin = S.frame(
    allPass ? `a = 1…${limit} 全部通过，所以 ${n} 是素数。整个过程不用随机数，也不依赖未证明的假设。` : `有 a 未通过，${n} 是合数。`,
    allPass ? `All a = 1…${limit} pass, so ${n} is prime. No randomness and no unproved hypothesis is used.` : `Some a fails, so ${n} is composite.`);
  S.add(text(340, 312, allPass ? T(`a = 1…${limit} 全部通过 ⇒ ${n} 是素数`, `all a = 1…${limit} pass ⇒ ${n} is prime`) : T(`${n} 是合数`, `${n} is composite`), {cls: allPass ? 'an-ok' : 'an-no', a: fin}));
  return S.done({input: `N = ${n}`});
}

export const primality = {'trial-prime': trialPrime, primality: millerRabin, pocklington, aks};
