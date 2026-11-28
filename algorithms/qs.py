"""A small complete-relation quadratic sieve, not MPQS or SIQS.

The single polynomial is Q(x) = x*x - n. Modular roots locate divisible
entries in blocks; exact division records complete factor-base valuations.
Incremental GF(2) elimination then supplies dependencies for square/gcd
extraction. There are no large-prime partial relations or logarithmic scores.
"""

from __future__ import annotations

from dataclasses import dataclass
from math import gcd, isqrt
from typing import Iterable, Iterator

from .budget import Budget, integer, primes_up_to, use_budget


@dataclass(frozen=True)
class Relation:
    x: int
    q: int
    exponents: tuple[int, ...]  # First column represents -1.

    @property
    def parity(self) -> int:
        return sum((exponent & 1) << column for column, exponent in enumerate(self.exponents))


def _modular_sqrt(value: int, prime: int, budget: Budget) -> int | None:
    """Tonelli--Shanks for a known prime, returning one root when it exists."""
    budget.tick()
    value %= prime
    if prime == 2 or value == 0:
        return value
    if pow(value, (prime - 1) // 2, prime) != 1:
        return None
    if prime % 4 == 3:
        return pow(value, (prime + 1) // 4, prime)
    odd, s = prime - 1, 0
    while odd % 2 == 0:
        budget.tick()
        odd //= 2
        s += 1
    nonresidue = 2
    while pow(nonresidue, (prime - 1) // 2, prime) != prime - 1:
        budget.tick()
        nonresidue += 1
    c = pow(nonresidue, odd, prime)
    root = pow(value, (odd + 1) // 2, prime)
    remainder = pow(value, odd, prime)
    order_power = s
    while remainder != 1:
        budget.tick()
        i, squared = 0, remainder
        while squared != 1:
            budget.tick()
            squared = squared * squared % prime
            i += 1
            if i >= order_power:
                raise ArithmeticError("invalid Tonelli--Shanks state")
        adjustment = pow(c, 1 << (order_power - i - 1), prime)
        root = root * adjustment % prime
        c = adjustment * adjustment % prime
        remainder = remainder * c % prime
        order_power = i
    return root


def _factor_base(
    n: int, bound: int, budget: Budget
) -> tuple[tuple[int, ...], dict[int, tuple[int, ...]], int | None]:
    base = [-1]
    roots: dict[int, tuple[int, ...]] = {}
    for prime in primes_up_to(bound, budget):
        budget.tick()
        if n % prime == 0:
            if prime < n:
                return tuple(base), roots, prime
            continue
        root = _modular_sqrt(n, prime, budget)
        if root is not None:
            base.append(prime)
            roots[prime] = tuple(sorted({root, (-root) % prime}))
    return tuple(base), roots, None


def _sieve_block(
    n: int, start: int, length: int, base: tuple[int, ...],
    roots: dict[int, tuple[int, ...]], budget: Budget,
) -> Iterator[Relation]:
    residuals: list[int] = []
    signs: list[int] = []
    for x in range(start, start + length):
        budget.tick()
        value = x * x - n
        residuals.append(abs(value))
        signs.append(int(value < 0))
    exponents = [[sign] + [0] * (len(base) - 1) for sign in signs]
    for column, prime in enumerate(base[1:], 1):
        for root in roots[prime]:
            for index in range((root - start) % prime, length, prime):
                while residuals[index] and residuals[index] % prime == 0:
                    budget.tick()
                    residuals[index] //= prime
                    exponents[index][column] += 1
    for index, residual in enumerate(residuals):
        budget.tick()
        if residual == 1:
            x = start + index
            yield Relation(x, x * x - n, tuple(exponents[index]))


def dependency_masks(parities: Iterable[int], budget: Budget | None = None) -> Iterator[int]:
    """Yield a basis of dependencies as bitmasks selecting input rows.

    This is incremental Gaussian elimination over GF(2), using integers as
    bit vectors. It enumerates fundamental dependencies, not their exponential
    number of combinations.
    """
    work = use_budget(budget)
    pivots: dict[int, tuple[int, int]] = {}
    for index, row in enumerate(parities):
        integer(row, "parity row")
        work.tick()
        combination = 1 << index
        while row:
            work.tick()
            pivot = row.bit_length() - 1
            if pivot not in pivots:
                pivots[pivot] = row, combination
                break
            other, selected = pivots[pivot]
            row ^= other
            combination ^= selected
        if row == 0:
            yield combination


def _factor_from_dependency(
    n: int, base: tuple[int, ...], relations: list[Relation], mask: int, budget: Budget
) -> int | None:
    if mask <= 0 or mask >> len(relations):
        raise ValueError("dependency must select existing relations")
    totals = [0] * len(base)
    x_product = 1
    for index, relation in enumerate(relations):
        if mask >> index & 1:
            budget.tick()
            if len(relation.exponents) != len(base):
                raise ValueError("relation/factor-base length mismatch")
            x_product = x_product * relation.x % n
            for column, exponent in enumerate(relation.exponents):
                budget.tick()
                totals[column] += exponent
    if any(exponent % 2 for exponent in totals):
        raise ValueError("selected rows are not a GF(2) dependency")
    # The sign column must be even. Its half can only change the choice of
    # square root by a sign; both gcd branches below are checked.
    y_product = 1
    for prime, exponent in zip(base[1:], totals[1:]):
        budget.tick()
        y_product = y_product * pow(prime, exponent // 2, n) % n
    if (x_product * x_product - y_product * y_product) % n:
        raise ArithmeticError("relation reconstruction failed")
    for difference in (x_product - y_product, x_product + y_product):
        budget.tick()
        divisor = gcd(difference, n)
        if 1 < divisor < n:
            return divisor
    return None


def quadratic_sieve(
    n: int, *, bound: int = 50, max_candidates: int = 4096,
    block_size: int = 128, max_relations: int | None = None,
    budget: Budget | None = None, stats: dict | None = None,
) -> int | None:
    integer(n, "n", 2)
    integer(bound, "bound", 2)
    integer(max_candidates, "max_candidates")
    integer(block_size, "block_size", 1)
    if bound > 10_000 or block_size > 4096:
        raise ValueError("teaching QS requires bound <= 10000 and block_size <= 4096")
    if max_relations is not None:
        integer(max_relations, "max_relations", 1)
    work = use_budget(budget)
    work.tick()
    info = stats if stats is not None else {}
    info.update(candidates=0, relations=0, dependencies=0, negative_relations=0)
    if n < 4:
        return None
    if n % 2 == 0:
        return 2
    root = isqrt(n)
    if root * root == n:
        return root
    base, roots, small_factor = _factor_base(n, bound, work)
    info["factor_base"] = list(base)
    if small_factor is not None:
        return small_factor
    relation_cap = max_relations if max_relations is not None else len(base) + 64
    # A fixed interval straddling sqrt(n) includes Q(x)<0, exercising the -1
    # parity column. Blocks bound memory independently of interval length.
    start = max(1, root - max_candidates // 2)
    relations: list[Relation] = []
    pivots: dict[int, tuple[int, int]] = {}
    for offset in range(0, max_candidates, block_size):
        length = min(block_size, max_candidates - offset)
        block_relations = list(_sieve_block(n, start + offset, length, base, roots, work))
        info["candidates"] += length
        for relation in block_relations:
            info["relations"] += 1
            info["negative_relations"] += int(relation.q < 0)
            index = len(relations)
            relations.append(relation)
            row, combination = relation.parity, 1 << index
            while row:
                work.tick()
                pivot = row.bit_length() - 1
                if pivot not in pivots:
                    pivots[pivot] = row, combination
                    break
                other, selected = pivots[pivot]
                row ^= other
                combination ^= selected
            if row == 0:
                info["dependencies"] += 1
                divisor = _factor_from_dependency(n, base, relations, combination, work)
                if divisor is not None:
                    return divisor
            if len(relations) >= relation_cap:
                return None
    return None
