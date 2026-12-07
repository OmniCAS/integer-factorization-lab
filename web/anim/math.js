// Exact integer helpers for the animations. Everything works on BigInt; convert with Number()
// only for drawing.

export const big = value => BigInt(value);
export const abs = value => (value < 0n ? -value : value);
export const mod = (value, m) => ((value % m) + m) % m;

export function gcd(a, b) {
  a = abs(a); b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

/** [g, x, y] with a·x + b·y = g. */
export function egcd(a, b) {
  let [r0, r1, s0, s1, t0, t1] = [a, b, 1n, 0n, 0n, 1n];
  while (r1) { const q = r0 / r1; [r0, r1, s0, s1, t0, t1] = [r1, r0 - q * r1, s1, s0 - q * s1, t1, t0 - q * t1]; }
  return r0 < 0n ? [-r0, -s0, -t0] : [r0, s0, t0];
}

/** Inverse of a modulo m, or null when gcd(a, m) ≠ 1. */
export function modinv(a, m) {
  const [g, x] = egcd(mod(a, m), m);
  return g === 1n ? mod(x, m) : null;
}

export function modpow(base, exponent, m) {
  let result = 1n, b = mod(base, m), e = exponent;
  while (e > 0n) { if (e & 1n) result = (result * b) % m; b = (b * b) % m; e >>= 1n; }
  return result;
}

/** ⌊√n⌋. */
export function isqrt(n) {
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; }
}

export const isSquare = n => n >= 0n && isqrt(n) ** 2n === n;

/** ⌊n^(1/k)⌋. */
export function iroot(n, k) {
  let lo = 0n, hi = 1n << BigInt(Math.ceil(n.toString(2).length / k) + 1);
  while (lo < hi) { const mid = (lo + hi + 1n) >> 1n; if (mid ** BigInt(k) <= n) lo = mid; else hi = mid - 1n; }
  return lo;
}

export function primesUpTo(limit) {
  const sieve = new Uint8Array(limit + 1), out = [];
  for (let i = 2; i <= limit; i++) { if (sieve[i]) continue; out.push(i); for (let j = i * i; j <= limit; j += i) sieve[j] = 1; }
  return out;
}

export const isPrime = n => { n = big(n); if (n < 2n) return false; for (let d = 2n; d * d <= n; d++) if (n % d === 0n) return false; return true; };

/** Trial-division factorisation of a small integer: [[prime, exponent], …] (sign ignored). */
export function factor(n) {
  n = abs(big(n));
  const out = [];
  for (let d = 2n; d * d <= n; d++) { let e = 0; while (n % d === 0n) { n /= d; e++; } if (e) out.push([d, e]); }
  if (n > 1n) out.push([n, 1]);
  return out;
}

/** Multiplicative order of a modulo m (gcd must be 1; m small). */
export function order(a, m) {
  let x = mod(a, m), k = 1n;
  while (x !== 1n) { x = (x * mod(a, m)) % m; k++; }
  return k;
}

export const bits = n => (n === 0n ? 0 : abs(n).toString(2).length);

const SUP = {'0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻'};
const SUB = {'0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉'};
/** Superscript and subscript digits for labels: sup(12) = "¹²". */
export const sup = value => [...String(value)].map(c => SUP[c] ?? c).join('');
export const sub = value => [...String(value)].map(c => SUB[c] ?? c).join('');

/** "2⁵·5²" from [[2n, 5], [5n, 2]]; "1" for the empty product. */
export const factorText = list => (list.length ? list.map(([p, e]) => `${p}${e > 1 ? sup(e) : ''}`).join('·') : '1');

const floorDiv = (a, b) => { const q = a / b; return (a % b !== 0n && (a < 0n) !== (b < 0n)) ? q - 1n : q; };
const dot = (u, v) => u.reduce((sum, x, i) => sum + x * v[i], 0n);

/** Exact LLL reduction (δ = 3/4) of linearly independent integer rows, all in BigInt
 *  (Cohen, A Course in Computational Algebraic Number Theory, Algorithm 2.6.7). */
export function lll(rows) {
  const b = rows.map(row => row.map(big)), n = b.length;
  const d = Array(n + 1).fill(0n), lam = Array.from({length: n}, () => Array(n).fill(0n));
  // d[i + 1] is Cohen's d_i for the 0-based row i; d[0] = 1.
  d[0] = 1n; d[1] = dot(b[0], b[0]);
  const red = (k, l) => {
    if (2n * abs(lam[k][l]) <= d[l + 1]) return;
    const q = floorDiv(2n * lam[k][l] + d[l + 1], 2n * d[l + 1]);
    b[k] = b[k].map((x, i) => x - q * b[l][i]);
    lam[k][l] -= q * d[l + 1];
    for (let i = 0; i < l; i++) lam[k][i] -= q * lam[l][i];
  };
  const swap = (k, kmax) => {
    [b[k], b[k - 1]] = [b[k - 1], b[k]];
    for (let j = 0; j < k - 1; j++) [lam[k][j], lam[k - 1][j]] = [lam[k - 1][j], lam[k][j]];
    const l = lam[k][k - 1], B = (d[k - 1] * d[k + 1] + l * l) / d[k];
    for (let i = k + 1; i <= kmax; i++) {
      const t = lam[i][k];
      lam[i][k] = (d[k + 1] * lam[i][k - 1] - l * t) / d[k];
      lam[i][k - 1] = (B * t + l * lam[i][k]) / d[k + 1];
    }
    d[k] = B;
  };
  let k = 1, kmax = 0;
  while (k < n) {
    if (k > kmax) {
      kmax = k;
      for (let j = 0; j <= k; j++) {
        let u = dot(b[k], b[j]);
        for (let i = 0; i < j; i++) u = (d[i + 1] * u - lam[k][i] * lam[j][i]) / d[i];
        if (j < k) lam[k][j] = u; else d[k + 1] = u;
      }
      if (d[k + 1] === 0n) throw Error('lll: rows are linearly dependent');
    }
    red(k, k - 1);
    if (4n * d[k + 1] * d[k - 1] < 3n * d[k] * d[k] - 4n * lam[k][k - 1] * lam[k][k - 1]) {
      swap(k, kmax);
      k = Math.max(1, k - 1);
    } else {
      for (let l = k - 2; l >= 0; l--) red(k, l);
      k++;
    }
  }
  return b;
}

/* ---- integer polynomials as coefficient arrays, lowest degree first ---- */

export const polyMul = (f, g) => { const out = Array(f.length + g.length - 1).fill(0n); f.forEach((a, i) => g.forEach((c, j) => { out[i + j] += a * c; })); return out; };
export const polyPow = (f, e) => { let out = [1n]; for (let i = 0; i < e; i++) out = polyMul(out, f); return out; };
export const polyEval = (f, x) => f.reduceRight((acc, c) => acc * x + c, 0n);
export const polyScale = (f, X) => f.map((c, i) => c * X ** BigInt(i));

/* ---- smooth numbers ---- */

let dickmanTable = null;
/** Dickman's ρ(u): the limiting density of integers n whose prime factors are all ≤ n^(1/u).
 *  Numerical solution of u·ρ′(u) = −ρ(u − 1) on a grid of step 1/400 (about 3 correct digits). */
export function dickman(u) {
  const H = 400, MAX = 12;
  if (!dickmanTable) {
    dickmanTable = new Float64Array(MAX * H + 1).fill(1);
    for (let i = H + 1; i <= MAX * H; i++) dickmanTable[i] = dickmanTable[i - 1] - (dickmanTable[i - 1 - H] / (i - 1) + dickmanTable[i - H] / i) / 2;
  }
  if (u <= 1) return 1;
  if (u >= MAX) return 0;
  const at = u * H, i = Math.floor(at), t = at - i;
  return dickmanTable[i] * (1 - t) + dickmanTable[i + 1] * t;
}

/** Largest prime factor of |n| (1 for n = ±1; n must be non-zero and small). */
export const largestPrime = n => { const list = factor(n); return list.length ? list[list.length - 1][0] : 1n; };

/** "−2⁵·7" style text for a signed integer. */
export const signedFactorText = n => (n < 0n ? '−' : '') + factorText(factor(n));

/* ---- continued fractions ---- */

/** Continued fraction of a/b (a, b ≥ 0): quotients and the convergents [h, k] of each prefix. */
export function continuedFraction(a, b) {
  const quotients = [], convergents = [];
  let [h0, h1, k0, k1] = [0n, 1n, 1n, 0n];
  while (b) {
    const q = a / b;
    [a, b] = [b, a % b];
    [h0, h1] = [h1, q * h1 + h0];
    [k0, k1] = [k1, q * k1 + k0];
    quotients.push(q); convergents.push([h1, k1]);
  }
  return {quotients, convergents};
}

/** x with x ≡ a (mod m) and x ≡ b (mod n), 0 ≤ x < m·n (gcd(m, n) = 1). */
export const crt2 = (a, m, b, n) => mod(a + m * mod((b - a) * modinv(m, n), n), m * n);

/* ---- roots of integer polynomials (coefficients lowest degree first) ---- */

const trimPoly = f => { const out = [...f]; while (out.length > 1 && out.at(-1) === 0n) out.pop(); return out; };

/** Real roots in [lo, hi] of a polynomial with floating-point coefficients: the roots of the
 *  derivative cut the interval into monotone pieces, and each sign change is bisected. */
function floatRoots(c, lo, hi) {
  while (c.length > 1 && c.at(-1) === 0) c = c.slice(0, -1);
  const n = c.length - 1;
  if (n < 1) return [];
  if (n === 1) { const x = -c[0] / c[1]; return x >= lo && x <= hi ? [x] : []; }
  const value = x => c.reduceRight((acc, k) => acc * x + k, 0);
  const cuts = [lo, ...floatRoots(c.slice(1).map((k, i) => k * (i + 1)), lo, hi).filter(x => x > lo && x < hi), hi], out = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    let a = cuts[i], b = cuts[i + 1];
    const fa = value(a);
    if (fa === 0) { out.push(a); continue; }
    if (Math.sign(fa) === Math.sign(value(b))) continue;
    for (let k = 0; k < 200; k++) { const mid = (a + b) / 2; if (mid === a || mid === b) break; if (Math.sign(value(mid)) === Math.sign(fa)) a = mid; else b = mid; }
    out.push((a + b) / 2);
  }
  return out;
}

/** v / 2^E as a float, without overflow for large BigInts. */
const scaled = (v, E) => { const s = Math.max(0, bits(v) - 60); return Number(v >> BigInt(s)) * 2 ** (s - E); };

/** Real roots of an integer polynomial in [lo, hi] (floating-point approximations). The variable is
 *  rescaled to [−1, 1] and the coefficients normalised, so huge coefficients do not overflow. */
export function realRoots(f, lo, hi) {
  f = trimPoly(f.map(big));
  const n = f.length - 1;
  if (n < 1) return [];
  if (lo == null) { const lead = abs(f[n]), top = f.slice(0, n).reduce((m, c) => (abs(c) > m ? abs(c) : m), 0n); hi = 2 ** (bits(top / lead + 1n) + 1); lo = -hi; }
  const H = Math.max(Math.abs(lo), Math.abs(hi), 1), Hb = BigInt(Math.ceil(H)), g = f.map((c, i) => c * Hb ** BigInt(i));
  const E = Math.max(...g.map(c => bits(c)));
  const scale = Number(Hb);
  return floatRoots(g.map(c => scaled(c, E)), lo / scale, hi / scale).map(s => s * scale);
}

/** The integer roots of an integer polynomial (in [lo, hi] if given), each confirmed by exact evaluation. */
export function integerRoots(f, lo, hi) {
  f = trimPoly(f.map(big));
  if (f.every(x => x === 0n)) throw Error('integerRoots: zero polynomial');
  const found = new Set();
  for (const x of realRoots(f, lo, hi)) for (const d of [-1n, 0n, 1n]) { const r = BigInt(Math.round(x)) + d; if ((lo == null || (r >= lo && r <= hi)) && polyEval(f, r) === 0n) found.add(r); }
  return [...found].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/* ---- polynomials over ℤ[x] and resultants ---- */

const pTrim = a => { const o = [...a]; while (o.length > 1 && o.at(-1) === 0n) o.pop(); return o; };
const pZero = a => a.every(v => v === 0n);
const pAdd = (a, b) => pTrim(Array.from({length: Math.max(a.length, b.length)}, (_, i) => (a[i] || 0n) + (b[i] || 0n)));
const pMul = (a, b) => (pZero(a) || pZero(b) ? [0n] : pTrim(polyMul(a, b)));
function pDivExact(a, b) {
  a = pTrim(a); b = pTrim(b);
  if (pZero(a)) return [0n];
  const q = Array(Math.max(1, a.length - b.length + 1)).fill(0n), r = [...a];
  for (let i = a.length - b.length; i >= 0; i--) {
    const c = r[i + b.length - 1];
    if (c % b.at(-1)) throw Error('pDivExact: not exact');
    q[i] = c / b.at(-1);
    for (let j = 0; j < b.length; j++) r[i + j] -= q[i] * b[j];
  }
  if (!pZero(r)) throw Error('pDivExact: remainder');
  return pTrim(q);
}

/** Determinant of a square matrix whose entries are integer polynomials in x (Bareiss). */
export function polyDet(rows) {
  const M = rows.map(r => r.map(e => [...e])), n = M.length;
  let prev = [1n], sign = 1n;
  for (let k = 0; k < n - 1; k++) {
    if (pZero(M[k][k])) {
      const s = M.findIndex((r, i) => i > k && !pZero(r[k]));
      if (s < 0) return [0n];
      [M[k], M[s]] = [M[s], M[k]]; sign = -sign;
    }
    for (let i = k + 1; i < n; i++) for (let j = k + 1; j < n; j++) M[i][j] = pDivExact(pAdd(pMul(M[k][k], M[i][j]), pMul(M[i][k], M[k][j]).map(v => -v)), prev);
    prev = M[k][k];
  }
  return sign < 0n ? M[n - 1][n - 1].map(v => -v) : M[n - 1][n - 1];
}

/** A bivariate polynomial given as Map "i,j" → coefficient of xⁱyʲ, as a list over y of polynomials in x. */
export function inY(P) {
  const deg = Math.max(0, ...[...P.keys()].map(k => Number(k.split(',')[1]))), out = Array.from({length: deg + 1}, () => [0n]);
  for (const [key, v] of P) { const [i, j] = key.split(',').map(Number), c = Array(i + 1).fill(0n); c[i] = v; out[j] = pAdd(out[j], c); }
  return out;
}

/** Res_y(P, Q) ∈ ℤ[x] from the Sylvester matrix. */
export function resultantY(P, Q) {
  const a = inY(P), b = inY(Q), n = a.length - 1, m = b.length - 1, size = n + m;
  if (!size) return [1n];
  const row = (coeffs, deg, shift) => { const r = Array.from({length: size}, () => [0n]); for (let j = 0; j <= deg; j++) r[shift + j] = coeffs[deg - j]; return r; };
  return polyDet([...Array.from({length: m}, (_, i) => row(a, n, i)), ...Array.from({length: n}, (_, i) => row(b, m, i))]);
}

/** P(x₀, y) as an integer polynomial in y. */
export const atX = (P, x) => inY(P).map(c => polyEval(c, x));
