"""Pollard p-1 stage 1 only; no large-prime second stage."""

from __future__ import annotations

from math import gcd

from .budget import Budget, integer, prime_powers, use_budget


def pollard_pminus1(
    n: int, *, b1: int = 1000, bases: tuple[int, ...] = (2, 3, 5),
    budget: Budget | None = None,
) -> int | None:
    integer(n, "n", 2)
    integer(b1, "b1", 2)
    for base in bases:
        integer(base, "base", 2)
    work = use_budget(budget)
    work.tick()
    if n < 4:
        return None
    if n % 2 == 0:
        return 2
    powers = prime_powers(b1, work)
    for base in bases:
        work.tick()
        divisor = gcd(base, n)
        if 1 < divisor < n:
            return divisor
        if divisor == n:
            continue
        a = base % n
        for power in powers:
            work.tick()
            a = pow(a, power, n)
            # Intermediate checks can find a factor before both components
            # reach 1; this still belongs entirely to stage 1.
            work.tick()
            divisor = gcd(a - 1, n)
            if 1 < divisor < n:
                return divisor
            if divisor == n:
                break
    return None
