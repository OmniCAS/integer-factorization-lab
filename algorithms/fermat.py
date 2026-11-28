"""Integer-only Fermat search for close factors, with a local step cap."""

from __future__ import annotations

from math import isqrt

from .budget import Budget, integer, use_budget


def fermat(
    n: int, *, max_steps: int = 10_000, budget: Budget | None = None
) -> int | None:
    integer(n, "n", 2)
    integer(max_steps, "max_steps")
    work = use_budget(budget)
    work.tick()
    if n < 4:
        return None
    if n % 2 == 0:
        return 2
    a = isqrt(n)
    if a * a < n:
        a += 1
    for _ in range(max_steps):
        work.tick()
        difference = a * a - n
        b = isqrt(difference)
        if b * b == difference:
            divisor = a - b
            return divisor if 1 < divisor < n else None
        a += 1
    return None
