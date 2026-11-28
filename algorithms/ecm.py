"""Educational affine Weierstrass ECM stage 1, using exact arithmetic.

This prioritizes readable denominator/gcd behavior over speed. It is not
Montgomery x-only ECM and has no stage 2 or optimized curve selection.
"""

from __future__ import annotations

from math import gcd, isqrt
import random

from .budget import Budget, integer, prime_powers, use_budget


Point = tuple[int, int] | None  # None is the point at infinity.


class _FactorFound(Exception):
    def __init__(self, factor: int) -> None:
        self.factor = factor


class _CurveFailure(Exception):
    """The whole modulus divides a denominator; this is not a proper factor."""


def _inverse_or_factor(denominator: int, n: int, budget: Budget) -> int:
    budget.tick()
    denominator %= n
    divisor = gcd(denominator, n)
    if 1 < divisor < n:
        raise _FactorFound(divisor)
    if divisor == n:
        raise _CurveFailure
    return pow(denominator, -1, n)


def _point_add(p: Point, q: Point, a: int, n: int, budget: Budget) -> Point:
    budget.tick()
    if p is None:
        return q
    if q is None:
        return p
    x1, y1 = p
    x2, y2 = q
    if x1 == x2:
        if (y1 + y2) % n == 0:
            return None
        if y1 != y2:
            # The points may be opposite on one CRT component only.
            for difference in (y1 - y2, y1 + y2):
                budget.tick()
                divisor = gcd(difference, n)
                if 1 < divisor < n:
                    raise _FactorFound(divisor)
            raise _CurveFailure
        numerator, denominator = 3 * x1 * x1 + a, 2 * y1
    else:
        numerator, denominator = y2 - y1, x2 - x1
    slope = numerator * _inverse_or_factor(denominator, n, budget) % n
    x3 = (slope * slope - x1 - x2) % n
    return x3, (slope * (x1 - x3) - y1) % n


def _point_multiply(k: int, point: Point, a: int, n: int, budget: Budget) -> Point:
    result = None
    while k:
        budget.tick()
        if k & 1:
            result = _point_add(result, point, a, n, budget)
        k >>= 1
        if k:
            point = _point_add(point, point, a, n, budget)
    return result


def ecm_stage1(
    n: int, *, b1: int = 100, curves: int = 20, seed: int = 0,
    budget: Budget | None = None,
) -> int | None:
    integer(n, "n", 2)
    integer(b1, "b1", 2)
    integer(curves, "curves")
    integer(seed, "seed")
    work = use_budget(budget)
    work.tick()
    if n < 4:
        return None
    if n % 2 == 0:
        return 2
    root = isqrt(n)
    if root * root == n:
        return root
    powers = prime_powers(b1, work)
    rng = random.Random(seed)
    for _ in range(curves):
        work.tick()
        x, y, a = (rng.randrange(1, n) for _ in range(3))
        b = (y * y - x * x * x - a * x) % n
        work.tick()
        discriminant_gcd = gcd(4 * a * a * a + 27 * b * b, n)
        if 1 < discriminant_gcd < n:
            return discriminant_gcd
        if discriminant_gcd == n:
            continue
        point: Point = (x, y)
        try:
            for power in powers:
                point = _point_multiply(power, point, a, n, work)
                if point is None:
                    break
        except _FactorFound as found:
            return found.factor
        except _CurveFailure:
            continue
    return None
