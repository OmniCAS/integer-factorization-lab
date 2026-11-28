"""Bounded trial division; return one proper factor or None."""

from __future__ import annotations

from math import isqrt

from .budget import Budget, integer, use_budget


def trial_division(
    n: int, *, max_divisor: int | None = None, budget: Budget | None = None
) -> int | None:
    integer(n, "n", 2)
    if max_divisor is not None:
        integer(max_divisor, "max_divisor", 2)
    work = use_budget(budget)
    work.tick()
    if n < 4:
        return None
    if n % 2 == 0:
        return 2
    stop = isqrt(n)
    if max_divisor is not None:
        stop = min(stop, max_divisor)
    for divisor in range(3, stop + 1, 2):
        work.tick()
        if n % divisor == 0:
            return divisor
    return None
