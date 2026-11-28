"""Pollard rho with Brent cycle detection and batched gcd operations."""

from __future__ import annotations

from math import gcd, isqrt
import random

from .budget import Budget, integer, use_budget


class _EvaluationLimit(Exception):
    pass


def pollard_rho(
    n: int, *, seed: int = 0, attempts: int = 8, max_steps: int = 20_000,
    batch_size: int = 32, budget: Budget | None = None,
) -> int | None:
    integer(n, "n", 2)
    integer(seed, "seed")
    integer(attempts, "attempts")
    integer(max_steps, "max_steps")
    integer(batch_size, "batch_size", 1)
    work = use_budget(budget)
    work.tick()
    if n < 4:
        return None
    if n % 2 == 0:
        return 2
    root = isqrt(n)
    if root * root == n:
        return root
    rng = random.Random(seed)
    evaluations = 0

    def step(value: int, constant: int) -> int:
        nonlocal evaluations
        if evaluations >= max_steps:
            raise _EvaluationLimit
        work.tick()
        evaluations += 1
        return (value * value + constant) % n

    try:
        for _ in range(attempts):
            y, c = rng.randrange(1, n), rng.randrange(1, n)
            span, divisor, saved_y, x = 1, 1, y, y
            while divisor == 1:
                x = y
                for _ in range(span):
                    y = step(y, c)
                offset = 0
                while offset < span and divisor == 1:
                    saved_y = y
                    product = 1
                    count = min(batch_size, span - offset)
                    for _ in range(count):
                        y = step(y, c)
                        work.tick()
                        product = product * abs(x - y) % n
                    work.tick()
                    divisor = gcd(product, n)
                    offset += count
                span *= 2
            if divisor == n:
                divisor = 1
                while divisor == 1:
                    saved_y = step(saved_y, c)
                    work.tick()
                    divisor = gcd(abs(x - saved_y), n)
            if 1 < divisor < n:
                return divisor
    except _EvaluationLimit:
        return None
    return None
