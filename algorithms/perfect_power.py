"""Exact, budgeted perfect-power detection without floating-point roots.

The returned base need not be prime.  This is a preprocessing routine, not a
general factorization algorithm; a negative result is not a primality result.
"""

from __future__ import annotations

from math import isqrt

from .budget import Budget, integer, use_budget


def integer_nth_root(n: int, exponent: int, *, budget: Budget | None = None) -> int:
    """Return floor(n ** (1/exponent)) using exact integer comparisons.

    Work is checked between comparisons, not inside a Python big-int operation.
    The search bound keeps intermediate powers to O(n.bit_length()+exponent)
    bits.  The exponent-one and zero-input cases are defined explicitly.
    """
    integer(n, "n")
    integer(exponent, "exponent", 1)
    work = use_budget(budget)
    work.tick()
    if exponent == 1 or n < 2:
        return n
    if exponent == 2:
        return isqrt(n)
    if exponent >= n.bit_length():
        return 1
    low, high = 1, 1 << ((n.bit_length() + exponent - 1) // exponent)
    while high - low > 1:
        work.tick()
        middle = (low + high) // 2
        if pow(middle, exponent) <= n:
            low = middle
        else:
            high = middle
    return low


def perfect_power(
    n: int, *, max_exponent: int | None = None, budget: Budget | None = None
) -> tuple[int, int] | None:
    """Find n = base**exponent, base >= 2 and exponent >= 2, or return None.

    Exponents are checked in descending order, so the first result has the
    largest exponent within the requested range.  With max_exponent=None the
    complete range 2..floor(log2(n)) is tested.  A capped search says nothing
    about powers with an exponent above the cap.  Budget exhaustion propagates.
    """
    integer(n, "n", 2)
    if max_exponent is not None:
        integer(max_exponent, "max_exponent", 2)
    work = use_budget(budget)
    work.tick()
    upper = n.bit_length() - 1
    if max_exponent is not None:
        upper = min(upper, max_exponent)
    for exponent in range(upper, 1, -1):
        work.tick()
        base = integer_nth_root(n, exponent, budget=work)
        work.tick()
        if base >= 2 and pow(base, exponent) == n:
            return base, exponent
    return None
