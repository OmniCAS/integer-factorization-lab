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
