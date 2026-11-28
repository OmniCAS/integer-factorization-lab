"""Budgeted arithmetic for explicitly structured/extra-information inputs.

All code is independently written using the Python standard library.  Finding
one divisor does not certify the primality of that divisor or its cofactor.
These methods must not be applied to a lone modulus as though missing leaked
information were supplied.  Budget/time checks are cooperative.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from math import gcd, isqrt
import random
from typing import Iterable

from .budget import Budget, integer, use_budget


@dataclass(frozen=True)
class SharedFactorResult:
    modulus: int
    factor: int | None
    status: str  # factor-found / no-shared-factor / whole-modulus-shared
    shared_gcd: int
    duplicate_count: int

    @property
    def cofactor(self) -> int | None:
        return None if self.factor is None else self.modulus // self.factor

    def to_dict(self) -> dict:
        return {
            "modulus": str(self.modulus),
            "factor": None if self.factor is None else str(self.factor),
            "cofactor": None if self.cofactor is None else str(self.cofactor),
            "status": self.status,
            "shared_gcd": str(self.shared_gcd),
            "duplicate_count": self.duplicate_count,
        }


def _moduli(
    values: Iterable[int], work: Budget, max_moduli: int, max_total_bits: int
) -> list[int]:
    integer(max_moduli, "max_moduli", 1)
    integer(max_total_bits, "max_total_bits", 1)
    numbers, total_bits = [], 0
    for value in values:
        work.tick()
        integer(value, "modulus", 2)
        total_bits += value.bit_length()
        if len(numbers) >= max_moduli or total_bits > max_total_bits:
            raise ValueError("moduli exceed the teaching collection-size/bit limit")
        numbers.append(value)
    return numbers


def _tree(numbers: list[int], work: Budget) -> list[list[int]]:
    if not numbers:
        return []
    levels = [numbers[:]]
    while len(levels[-1]) > 1:
        lower, upper = levels[-1], []
        for index in range(0, len(lower), 2):
            work.tick()
            upper.append(lower[index] * lower[index + 1] if index + 1 < len(lower) else lower[index])
        levels.append(upper)
    return levels


def product_tree(
    values: Iterable[int], *, budget: Budget | None = None,
    max_moduli: int = 10_000, max_total_bits: int = 1_000_000,
) -> list[list[int]]:
    """Return leaves-to-root pairwise product levels; [] for an empty input."""
    work = use_budget(budget)
    return _tree(_moduli(values, work, max_moduli, max_total_bits), work)


def _result(n: int, factor: int | None, shared: int, duplicates: int) -> SharedFactorResult:
    if factor is not None:
        if not 1 < factor < n or n % factor:
            raise ArithmeticError("invalid shared factor")
        status = "factor-found"
    else:
        status = "no-shared-factor" if shared == 1 else "whole-modulus-shared"
    return SharedFactorResult(n, factor, status, shared, duplicates)


def pair_gcd(
    values: Iterable[int], *, budget: Budget | None = None,
    max_moduli: int = 10_000, max_total_bits: int = 1_000_000,
) -> list[SharedFactorResult]:
    """Inspect pairs; repeated whole moduli do not count as proper factors."""
    work = use_budget(budget)
    numbers = _moduli(values, work, max_moduli, max_total_bits)
    factors: list[int | None] = [None] * len(numbers)
    shared = [1] * len(numbers)
    counts = Counter(numbers)
    for i, n in enumerate(numbers):
        for j in range(i + 1, len(numbers)):
            work.tick()
            divisor = gcd(n, numbers[j])
            for index in (i, j):
                work.tick()
                shared[index] = gcd(numbers[index], shared[index] * divisor)
                if factors[index] is None and 1 < divisor < numbers[index]:
                    factors[index] = divisor
    return [_result(n, factors[i], shared[i], counts[n] - 1) for i, n in enumerate(numbers)]


def batch_gcd(
    values: Iterable[int], *, budget: Budget | None = None,
    resolve_whole: bool = True, max_moduli: int = 10_000,
    max_total_bits: int = 1_000_000,
) -> list[SharedFactorResult]:
    """Product/remainder-tree batch gcd, with an explicit ambiguous-case fallback.

    For P=product(N_i), compute r_i=P mod N_i**2 via a remainder tree and
    gcd(N_i, r_i//N_i).  A whole-modulus gcd can arise from exact duplicates or
    from sharing its different factors with different peers.  By default only
    these ambiguous rows receive a pairwise scan; this fallback can be O(k²).
    resolve_whole=False leaves them explicitly unresolved.  No factor found is
    not evidence of primality or of security against another algorithm.
    """
    if not isinstance(resolve_whole, bool):
        raise ValueError("resolve_whole must be a boolean")
    work = use_budget(budget)
    numbers = _moduli(values, work, max_moduli, max_total_bits)
    levels = _tree(numbers, work)
    if not levels:
        return []
    remainders = levels[-1][:]
    for level in reversed(levels[:-1]):
        children = []
        for index, value in enumerate(level):
            work.tick()
            children.append(remainders[index // 2] % (value * value))
        remainders = children
    counts, results = Counter(numbers), []
    resolutions: dict[int, int | None] = {}
    for index, n in enumerate(numbers):
        work.tick()
        if remainders[index] % n:
            raise ArithmeticError("remainder-tree divisibility invariant failed")
        shared = gcd(n, remainders[index] // n)
        factor = shared if 1 < shared < n else None
        if shared == n and resolve_whole:
            if n not in resolutions:
                resolutions[n] = None
                # Repeated identical inputs are not independent information;
                # scan each distinct peer only once and count skipped peers too.
                for other in counts:
                    work.tick()
                    if other == n:
                        continue
                    divisor = gcd(n, other)
                    if 1 < divisor < n:
                        resolutions[n] = divisor
                        break
            factor = resolutions[n]
        results.append(_result(n, factor, shared, counts[n] - 1))
    return results


def factor_from_phi(n: int, phi: int, *, budget: Budget | None = None) -> int | None:
    """For two-distinct-prime N=pq, use p+q=N+1-phi and validate a divisor.

    Incorrect candidates return None unless they happen to provide an actual
    nontrivial divisor.  A successful divisor does not certify the supplied
    value as Euler's totient, nor certify the two factors as primes.
    """
    integer(n, "n", 2)
    integer(phi, "phi", 1)
    work = use_budget(budget)
    work.tick()
    total = n + 1 - phi
    discriminant = total * total - 4 * n
    if total <= 0 or discriminant < 0:
        return None
    work.tick()
    root = isqrt(discriminant)
    if root * root != discriminant or (total - root) % 2:
        return None
    p, q = (total - root) // 2, (total + root) // 2
    work.tick()
    return p if 1 < p < n and p * q == n else None


def wiener(n: int, e: int, *, budget: Budget | None = None) -> int | None:
    """Try e/N continued-fraction convergents for a small RSA private exponent.

    Classical sufficient conditions include balanced distinct odd primes,
    ed=1 mod phi(N), e<phi(N), and d<(1/3)*N**(1/4).  Success is always verified;
    lack of success does not prove that the private exponent is large.
    """
    integer(n, "n", 2)
    integer(e, "e", 2)
    work = use_budget(budget)
    numerator, denominator = e, n
    previous_k, k = 0, 1
    previous_d, d = 1, 0
    while denominator:
        work.tick()
        quotient, remainder = divmod(numerator, denominator)
        numerator, denominator = denominator, remainder
        previous_k, k = k, quotient * k + previous_k
        previous_d, d = d, quotient * d + previous_d
        if k == 0 or d == 0:
            continue
        work.tick()
        candidate = e * d - 1
        if candidate <= 0 or candidate % k:
            continue
        phi = candidate // k
        if phi < 1:
            continue
        divisor = factor_from_phi(n, phi, budget=work)
        if divisor is not None:
            return divisor
    return None


def _modpow(base: int, exponent: int, n: int, work: Budget) -> int:
    """Repeated squaring with work checks between modular multiplications."""
    value, base = 1, base % n
    while exponent:
        work.tick()
        if exponent & 1:
            work.tick()
            value = value * base % n
        exponent >>= 1
        if exponent:
            work.tick()
            base = base * base % n
    return value


def factor_from_multiple(
    n: int, multiple: int, *, seed: int = 0, attempts: int = 32,
    budget: Budget | None = None,
) -> int | None:
    """Split using a supplied positive multiple of lambda(N), with retries.

    The caller supplies the exponent information; this routine does not find
    it from N.  Odd/inadequate candidates or unlucky finite retries can return
    None.  Fixed-seed Random is reproducible, not a cryptographic source or an
    adversarial per-input error guarantee.  Returned divisors are checked.
    """
    integer(n, "n", 2)
    integer(multiple, "multiple", 1)
    integer(seed, "seed")
    integer(attempts, "attempts")
    work = use_budget(budget)
    work.tick()
    if n <= 3 or attempts == 0:
        return None
    if n % 2 == 0:
        return 2
    if multiple % 2:
        return None
    odd, power = multiple, 0
    while odd % 2 == 0:
        work.tick()
        odd //= 2
        power += 1
    rng = random.Random(seed)
    for _ in range(attempts):
        work.tick()
        base = rng.randrange(2, n - 1)
        divisor = gcd(base, n)
        if 1 < divisor < n:
            return divisor
        x = _modpow(base, odd, n, work)
        if x in (1, n - 1):
            continue
        for _ in range(power):
            work.tick()
            y = x * x % n
            if y == 1:
                work.tick()
                divisor = gcd(x - 1, n)
                if 1 < divisor < n and n % divisor == 0:
                    return divisor
                break
            if y == n - 1:
                break
            x = y
    return None


def factor_from_private_exponent(
    n: int, e: int, d: int, *, seed: int = 0, attempts: int = 32,
    budget: Budget | None = None,
) -> int | None:
    """Use known e,d via the candidate exponent multiple ed-1, not phi=ed-1."""
    integer(n, "n", 2)
    integer(e, "e", 2)
    integer(d, "d", 1)
    work = use_budget(budget)
    work.tick()
    return factor_from_multiple(n, e * d - 1, seed=seed, attempts=attempts, budget=work)


def crt_signature_factor(
    n: int, e: int, message: int, signature_component: int,
    *, budget: Budget | None = None,
) -> int | None:
    """Return gcd(s_component**e-message,N) only when it is nontrivial.

    This needs a known CRT signature component or a signature correct modulo
    only some factors.  A full correct signature produces gcd=N, not a factor.
    """
    integer(n, "n", 2)
    integer(e, "e", 1)
    integer(message, "message")
    integer(signature_component, "signature_component")
    work = use_budget(budget)
    work.tick()
    value = _modpow(signature_component, e, n, work)
    work.tick()
    divisor = gcd((value - message) % n, n)
    return divisor if 1 < divisor < n else None
