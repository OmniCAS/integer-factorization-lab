"""Shared deterministic work limits, with an optional cooperative time limit."""

from __future__ import annotations

from dataclasses import dataclass, field
from math import isfinite
from time import monotonic


class BudgetExceeded(RuntimeError):
    """The shared work or time allowance was exhausted."""

    def __init__(self, reason: str) -> None:
        self.reason = reason
        super().__init__(f"factorization budget exhausted: {reason}")


@dataclass
class Budget:
    """Count coarse work units, not CPU instructions or bit operations.

    A time limit is checked between operations; it cannot interrupt a Python
    integer multiplication or modular exponentiation already in progress.
    """

    limit: int = 200_000
    seconds: float | None = None
    used: int = field(default=0, init=False)
    _started: float = field(default_factory=monotonic, init=False, repr=False)

    def __post_init__(self) -> None:
        if isinstance(self.limit, bool) or not isinstance(self.limit, int) or self.limit < 0:
            raise ValueError("budget limit must be a nonnegative integer")
        if self.seconds is not None:
            if isinstance(self.seconds, bool) or not isfinite(self.seconds) or self.seconds < 0:
                raise ValueError("seconds must be finite and nonnegative")

    def check(self) -> None:
        if self.seconds is not None and monotonic() - self._started >= self.seconds:
            raise BudgetExceeded("time")

    def tick(self, units: int = 1) -> None:
        if isinstance(units, bool) or not isinstance(units, int) or units < 1:
            raise ValueError("work units must be a positive integer")
        self.check()
        if self.used + units > self.limit:
            raise BudgetExceeded("steps")
        self.used += units

    @property
    def exhausted(self) -> bool:
        return self.used >= self.limit or (
            self.seconds is not None and monotonic() - self._started >= self.seconds
        )


def use_budget(budget: Budget | None) -> Budget:
    return budget if budget is not None else Budget()


def integer(value: int, name: str, minimum: int = 0) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < minimum:
        raise ValueError(f"{name} must be an integer >= {minimum}")
    return value


def primes_up_to(bound: int, budget: Budget) -> list[int]:
    """Small bounded sieve shared by the teaching implementations."""
    integer(bound, "bound", 2)
    if bound > 1_000_000:
        raise ValueError("teaching implementation requires bound <= 1000000")
    marks = bytearray(b"\x01") * (bound + 1)
    marks[0:2] = b"\x00\x00"
    p = 2
    while p * p <= bound:
        budget.tick()
        if marks[p]:
            for multiple in range(p * p, bound + 1, p):
                budget.tick()
                marks[multiple] = 0
        p += 1
    result = []
    for p in range(2, bound + 1):
        budget.tick()
        if marks[p]:
            result.append(p)
    return result


def prime_powers(bound: int, budget: Budget) -> list[int]:
    """The largest power of each prime not exceeding bound."""
    result = []
    for p in primes_up_to(bound, budget):
        power = p
        while power <= bound // p:
            budget.tick()
            power *= p
        result.append(power)
    return result
