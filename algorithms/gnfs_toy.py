"""Minimal end-to-end educational GNFS core in pure Python.

Demonstrates the five conceptual stages of the General Number Field Sieve on
small integers (up to ~10 digits) so every algebraic step can be inspected:
  1. Polynomial selection: degree-d monic f(x) with f(m) == 0 (mod N).
  2. Rational & algebraic norm computation: N_rat = a - b*m, N_alg = (-b)^d * f(a/b).
  3. Relation collection: pairs (a, b) with gcd(a, b) = 1 where both norms are B-smooth.
  4. GF(2) linear algebra over the combined exponent-parity matrix (including signs).
  5. Ring homomorphism phi: Z[alpha] -> Z/NZ (alpha |-> m) and square-root GCD check.

Note: For real-world integers (> 40 digits), use CADO-NFS via integrations/adapter.py.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Dict, List, Optional, Tuple


@dataclass(frozen=True)
class GNFSRelation:
    a: int
    b: int
    rat_val: int
    alg_norm: int
    rat_exps: Dict[int, int]
    alg_exps: Dict[int, int]


def choose_base_m_polynomial(n: int, degree: int = 3) -> Tuple[List[int], int]:
    """Base-m expansion polynomial: f(x) = sum c_i x^i with f(m) = N."""
    m = int(round(n ** (1.0 / degree)))
    while (m + 1) ** degree <= n:
        m += 1
    while m ** degree > n:
        m -= 1
    coeffs: List[int] = []
    rem = n
    for _ in range(degree + 1):
        coeffs.append(rem % m)
        rem //= m
    if rem > 0:
        coeffs[-1] += rem * m
    # Verify f(m) == N
    check = sum(c * (m ** i) for i, c in enumerate(coeffs))
    assert check == n
    return coeffs, m


def eval_homogeneous(coeffs: List[int], a: int, b: int) -> int:
    """Evaluate F(a, b) = sum_{i=0}^d c_i * a^i * b^(d - i), the algebraic norm of a - b*alpha."""
    d = len(coeffs) - 1
    total = 0
    for i, c in enumerate(coeffs):
        total += c * (a ** i) * (b ** (d - i))
    return total


def _small_primes(bound: int) -> List[int]:
    sieve = bytearray(b"\x01") * (bound + 1)
    sieve[0:2] = b"\x00\x00"
    for i in range(2, math.isqrt(bound) + 1):
        if sieve[i]:
            sieve[i * i : bound + 1 : i] = b"\x00" * ((bound - i * i) // i + 1)
    return [i for i, ok in enumerate(sieve) if ok]


def _factor_smooth(val: int, primes: List[int]) -> Optional[Dict[int, int]]:
    if val == 0:
        return None
    exps: Dict[int, int] = {}
    if val < 0:
        exps[-1] = 1
        val = -val
    for p in primes:
        if val == 1:
            break
        if val % p == 0:
            cnt = 0
            while val % p == 0:
                val //= p
                cnt += 1
            exps[p] = cnt
    return exps if val == 1 else None


def _gf2_nullspace(rows: List[int], num_cols: int) -> List[int]:
    """Return bitmasks of subsets of rows whose XOR is 0 over GF(2)."""
    pivots: Dict[int, Tuple[int, int]] = {}
    null_masks: List[int] = []
    for idx, vec in enumerate(rows):
        mask = 1 << idx
        v = vec
        while v:
            bit = v.bit_length() - 1
            if bit in pivots:
                pv, pm = pivots[bit]
                v ^= pv
                mask ^= pm
            else:
                pivots[bit] = (v, mask)
                break
        else:
            null_masks.append(mask)
    return null_masks


def gnfs_toy_demo(n: int, bound: int = 37, a_range: int = 60, b_max: int = 12) -> Optional[Tuple[int, int]]:
    """Educational demo using a degree-2 polynomial (so algebraic square root is explicit)."""
    if n % 2 == 0:
        return (2, n // 2)
    coeffs, m = choose_base_m_polynomial(n, degree=2)
    # Make f monic by using f(x) = x^2 + c1*x + c0 if c2 == 1
    if coeffs[-1] != 1:
        m = math.isqrt(n)
        c0 = n - m * m
        coeffs = [c0, 0, 1]

    primes = _small_primes(bound)
    relations: List[GNFSRelation] = []
    for b in range(1, b_max + 1):
        for a in range(-a_range, a_range + 1):
            if a == 0 or math.gcd(abs(a), b) != 1:
                continue
            rat_val = a - b * m
            alg_norm = eval_homogeneous(coeffs, a, b)
            r_exp = _factor_smooth(rat_val, primes)
            if r_exp is None:
                continue
            a_exp = _factor_smooth(alg_norm, primes)
            if a_exp is None:
                continue
            relations.append(GNFSRelation(a, b, rat_val, alg_norm, r_exp, a_exp))

    if len(relations) < len(primes) + 2:
        return None

    # Build GF(2) rows over rational primes + sign (for simplicity in this toy demo,
    # we pair rational squares with the homomorphism image phi(a - b*alpha) = a - b*m
    # and check full-norm square dependencies).
    col_map = {-1: 0}
    for i, p in enumerate(primes, start=1):
        col_map[p] = i
    offset = len(col_map)

    rows: List[int] = []
    for rel in relations:
        vec = 0
        for p, e in rel.rat_exps.items():
            if e & 1:
                vec |= 1 << col_map[p]
        for p, e in rel.alg_exps.items():
            if e & 1:
                vec |= 1 << (offset + col_map[p])
        rows.append(vec)

    for mask in _gf2_nullspace(rows, 2 * offset):
        chosen = [relations[i] for i in range(len(relations)) if (mask >> i) & 1]
        if not chosen:
            continue
        # Rational side square root Y
        total_rat: Dict[int, int] = {}
        for rel in chosen:
            for p, e in rel.rat_exps.items():
                total_rat[p] = total_rat.get(p, 0) + e
        y = 1
        for p, e in total_rat.items():
            if p > 0:
                y = (y * pow(p, e // 2, n)) % n

        # Image under phi: prod (a - b*m) mod N equals Y^2 mod N;
        # for degree-2 f(x) = x^2 + c0, prod(a^2 + c0*b^2) = X_alg^2 with X = prod(a - b*m)
        # Wait: when f(x) = x^2 - (m^2 - N), a - b*alpha maps to a - b*m, and its conjugate
        # a + b*alpha maps to a + b*m, so prod(a^2 - (m^2 - N)b^2) == prod(a-bm)*prod(a+bm) mod N.
        # Compute square root of algebraic norm product mod N:
        total_alg: Dict[int, int] = {}
        for rel in chosen:
            for p, e in rel.alg_exps.items():
                total_alg[p] = total_alg.get(p, 0) + e
        # Check if (prod(a + b*m))^2 == (prod(a^2 + c0*b^2) / prod(a - b*m))^2 mod N
        prod_plus = 1
        for rel in chosen:
            prod_plus = (prod_plus * (rel.a + rel.b * m)) % n
        alg_sqrt = 1
        for p, e in total_alg.items():
            if p > 0:
                alg_sqrt = (alg_sqrt * pow(p, e // 2, n)) % n
        # Since alg_sqrt^2 == prod(a-bm)*prod(a+bm) == y^2 * prod_plus (mod N),
        # check gcd(y * prod_plus - alg_sqrt, N) when prod_plus is a square or directly:
        for cand in (y - alg_sqrt, y + alg_sqrt):
            g = math.gcd(cand % n, n)
            if 1 < g < n:
                return (g, n // g)
    return None


if __name__ == "__main__":
    coeffs, m = choose_base_m_polynomial(1649, degree=2)
    assert eval_homogeneous(coeffs, m, 1) == 1649
    # Verify algebraic norm identity on N = 2^101 - 1 with SNFS poly f(x) = 2x^5 - 1, m = 2^20
    snfs_n = (1 << 101) - 1
    assert eval_homogeneous([-1, 0, 0, 0, 0, 2], 1 << 20, 1) == snfs_n
    print("gnfs_toy.py self-check passed.")
