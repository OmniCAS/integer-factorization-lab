"""Standalone primality tests and certificates: trial division, Pocklington, and AKS.

Each algorithm is written for clarity and exact integer arithmetic (no floating-point
rounding in bounds or root checks). Compatible with Python 3.9+.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Dict, List, Optional, Tuple


@dataclass(frozen=True)
class TrialPrimeResult:
    n: int
    is_prime: bool
    divisor: Optional[int]
    checked: int


def trial_primality(n: int) -> TrialPrimeResult:
    """Deterministic primality test by checking divisors up to floor(sqrt(n))."""
    if n < 2:
        return TrialPrimeResult(n, False, None, 0)
    if n in (2, 3):
        return TrialPrimeResult(n, True, None, 1)
    if n % 2 == 0:
        return TrialPrimeResult(n, False, 2, 1)
    limit = math.isqrt(n)
    checked = 1
    d = 3
    while d <= limit:
        checked += 1
        if n % d == 0:
            return TrialPrimeResult(n, False, d, checked)
        d += 2
    return TrialPrimeResult(n, True, None, checked)


@dataclass(frozen=True)
class PocklingtonCertificate:
    n: int
    factored_part: int
    prime_factors: Tuple[Tuple[int, int], ...]
    witnesses: Dict[int, int]


def pocklington_verify(cert: PocklingtonCertificate) -> bool:
    """Verify a Pocklington primality certificate for cert.n.

    Assumes each prime q in cert.prime_factors has itself been proven prime.
    """
    n = cert.n
    if n < 2:
        return False
    if n == 2:
        return True
    if n % 2 == 0:
        return False

    f = 1
    for q, exp in cert.prime_factors:
        if q < 2 or exp < 1:
            return False
        f *= q ** exp
    if f != cert.factored_part:
        return False
    if (n - 1) % f != 0:
        return False
    # Exact integer check for F > sqrt(N): F^2 > N.
    if f * f <= n:
        return False

    for q, _ in cert.prime_factors:
        a = cert.witnesses.get(q)
        if a is None or a <= 1 or a >= n:
            return False
        if pow(a, n - 1, n) != 1:
            return False
        if math.gcd(pow(a, (n - 1) // q, n) - 1, n) != 1:
            return False
    return True


def pocklington_prove(
    n: int,
    factored_part_factors: List[Tuple[int, int]],
    max_base: int = 200,
) -> Optional[PocklingtonCertificate]:
    """Search for witness bases to build a Pocklington certificate given factors of F | (n - 1)."""
    if n <= 2 or n % 2 == 0:
        return None
    f = 1
    for q, exp in factored_part_factors:
        f *= q ** exp
    if (n - 1) % f != 0 or f * f <= n:
        return None

    witnesses: Dict[int, int] = {}
    for q, _ in factored_part_factors:
        found = None
        for a in range(2, min(n, max_base + 2)):
            if pow(a, n - 1, n) != 1:
                return None  # Fermat witness: n is composite
            g = math.gcd(pow(a, (n - 1) // q, n) - 1, n)
            if 1 < g < n:
                return None  # Non-trivial factor found: n is composite
            if g == 1:
                found = a
                break
        if found is None:
            return None
        witnesses[q] = found

    cert = PocklingtonCertificate(
        n=n,
        factored_part=f,
        prime_factors=tuple(factored_part_factors),
        witnesses=witnesses,
    )
    return cert if pocklington_verify(cert) else None


def _is_perfect_power(n: int) -> Optional[Tuple[int, int]]:
    """Return (a, b) with a^b == n and b >= 2, or None if n is not a perfect power."""
    if n < 4:
        return None
    max_b = n.bit_length()
    for b in range(2, max_b + 1):
        lo, hi = 2, 1 << ((n.bit_length() + b - 1) // b + 1)
        while lo <= hi:
            mid = (lo + hi) // 2
            val = mid ** b
            if val == n:
                return (mid, b)
            if val < n:
                lo = mid + 1
            else:
                hi = mid - 1
    return None


def _euler_phi(r: int) -> int:
    result = r
    x = r
    d = 2
    while d * d <= x:
        if x % d == 0:
            while x % d == 0:
                x //= d
            result -= result // d
        d += 1
    if x > 1:
        result -= result // x
    return result


def _poly_mul_mod(a: List[int], b: List[int], r: int, n: int) -> List[int]:
    """Multiply two polynomials in (Z/nZ)[X] / (X^r - 1)."""
    res = [0] * r
    for i, ai in enumerate(a):
        if ai == 0:
            continue
        for j, bj in enumerate(b):
            if bj == 0:
                continue
            idx = i + j
            if idx >= r:
                idx -= r
            res[idx] = (res[idx] + ai * bj) % n
    return res


def _poly_pow_x_plus_a(a: int, exp: int, r: int, n: int) -> List[int]:
    """Compute (X + a)^exp in (Z/nZ)[X] / (X^r - 1) by binary exponentiation."""
    result = [0] * r
    result[0] = 1
    base = [0] * r
    base[0] = a % n
    base[1 % r] = (base[1 % r] + 1) % n
    e = exp
    while e > 0:
        if e & 1:
            result = _poly_mul_mod(result, base, r, n)
        e >>= 1
        if e > 0:
            base = _poly_mul_mod(base, base, r, n)
    return result


@dataclass(frozen=True)
class AKSResult:
    n: int
    is_prime: bool
    stage: str
    r: Optional[int] = None
    checked_a: int = 0
    witness: Optional[int] = None


def aks_primality(n: int) -> AKSResult:
    """Deterministic polynomial-time AKS primality test (Agrawal-Kayal-Saxena 2004)."""
    if n < 2:
        return AKSResult(n, False, "trivial")
    if n == 2:
        return AKSResult(n, True, "trivial")

    # Step 1: Perfect power check
    pp = _is_perfect_power(n)
    if pp is not None:
        return AKSResult(n, False, "perfect-power", witness=pp[0])

    # Step 2: Find smallest r with ord_r(n) > (ceil(log2 n))^2
    log2_ceil = (n - 1).bit_length()
    order_bound = log2_ceil * log2_ceil
    r = 2
    while True:
        g = math.gcd(n, r)
        if 1 < g < n:
            return AKSResult(n, False, "order-gcd", r=r, witness=g)
        if g == 1:
            val = n % r
            k = 1
            while k <= order_bound and val != 1:
                val = (val * n) % r
                k += 1
            if val != 1:
                break
        r += 1

    # Step 3: Check small divisors a <= r
    for a in range(2, min(r, n - 1) + 1):
        g = math.gcd(a, n)
        if 1 < g < n:
            return AKSResult(n, False, "small-gcd", r=r, witness=g)

    # Step 4: If n <= r, n is prime
    if n <= r:
        return AKSResult(n, True, "small-prime", r=r)

    # Step 5: Polynomial congruence checks (X + a)^n == X^n + a mod (X^r - 1, n)
    phi_r = _euler_phi(r)
    limit_a = (math.isqrt(phi_r) + 1) * log2_ceil
    rhs_x_pos = n % r
    for a in range(1, limit_a + 1):
        lhs = _poly_pow_x_plus_a(a, n, r, n)
        rhs = [0] * r
        rhs[0] = a % n
        rhs[rhs_x_pos] = (rhs[rhs_x_pos] + 1) % n
        if lhs != rhs:
            return AKSResult(n, False, "polynomial", r=r, checked_a=a, witness=a)

    return AKSResult(n, True, "polynomial", r=r, checked_a=limit_a)


if __name__ == "__main__":
    assert trial_primality(97).is_prime is True
    assert trial_primality(49).divisor == 7
    cert_97 = pocklington_prove(97, [(2, 5)])
    assert cert_97 is not None and pocklington_verify(cert_97)
    assert aks_primality(31).is_prime is True
    assert aks_primality(341).is_prime is False
    print("primality_suite.py self-check passed.")
