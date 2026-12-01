"""Williams p+1 factoring using Lucas sequences V_k(P) mod N.

When the discriminant D = P^2 - 4 is a quadratic non-residue modulo an unknown
prime factor p | N, the companion element lies in the norm-1 subgroup of F_{p^2}*
whose order divides p + 1. If p + 1 divides M = lcm(1..B1), then V_M(P) == 2 (mod p),
so gcd(V_M(P) - 2, N) reveals p.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
from typing import List, Optional


@dataclass(frozen=True)
class PPlus1Result:
    n: int
    factor: Optional[int]
    parameter_p: int
    bound_b1: int
    steps: int


def lucas_v(k: int, p_param: int, n: int) -> int:
    """Compute V_k(P) mod N for Q = 1 using the binary Lucas ladder in O(log k) steps.

    Identities used:
      V_{2m}   = V_m^2 - 2 (mod N)
      V_{2m+1} = V_m * V_{m+1} - P (mod N)
    """
    if k == 0:
        return 2 % n
    if k == 1:
        return p_param % n
    v0 = 2 % n
    v1 = p_param % n
    for bit in bin(k)[2:]:
        if bit == "0":
            v1 = (v0 * v1 - p_param) % n
            v0 = (v0 * v0 - 2) % n
        else:
            v0 = (v0 * v1 - p_param) % n
            v1 = (v1 * v1 - 2) % n
    return v0


def _small_primes(limit: int) -> List[int]:
    if limit < 2:
        return []
    sieve = bytearray(b"\x01") * (limit + 1)
    sieve[0:2] = b"\x00\x00"
    for i in range(2, math.isqrt(limit) + 1):
        if sieve[i]:
            sieve[i * i : limit + 1 : i] = b"\x00" * ((limit - i * i) // i + 1)
    return [i for i, ok in enumerate(sieve) if ok]


def williams_p_plus_1(
    n: int,
    bound_b1: int = 1000,
    parameters: Optional[List[int]] = None,
) -> PPlus1Result:
    """Stage-1 Williams p+1 factoring over one or more starting values P."""
    if n < 4:
        return PPlus1Result(n, None, 0, bound_b1, 0)
    if n % 2 == 0:
        return PPlus1Result(n, 2, 0, bound_b1, 1)

    primes = _small_primes(bound_b1)
    candidates = parameters if parameters is not None else [3, 5, 7, 11, 13, 17, 19, 23]
    steps = 0

    for p0 in candidates:
        g = math.gcd(p0 * p0 - 4, n)
        if 1 < g < n:
            return PPlus1Result(n, g, p0, bound_b1, steps + 1)

        v = p0 % n
        for q in primes:
            q_pow = q
            while q_pow * q <= bound_b1:
                q_pow *= q
            v = lucas_v(q_pow, v, n)
            steps += q_pow.bit_length()
            g = math.gcd(v - 2, n)
            if 1 < g < n:
                return PPlus1Result(n, g, p0, bound_b1, steps)
            if g == n:
                break

    return PPlus1Result(n, None, candidates[-1] if candidates else 0, bound_b1, steps)


if __name__ == "__main__":
    # Worked example from the handbook: N = 8051 = 83 * 97, P = 3, B1 = 10
    v_2520 = lucas_v(2520, 3, 8051)
    assert v_2520 == 1496, f"Expected 1496, got {v_2520}"
    assert math.gcd(v_2520 - 2, 8051) == 83
    res = williams_p_plus_1(8051, bound_b1=10, parameters=[3])
    assert res.factor == 83
    print("pplus1.py self-check passed.")
