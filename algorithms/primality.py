"""Miller--Rabin: deterministic below 2**64, probable above that bound."""

from __future__ import annotations

from dataclasses import dataclass
import random

from .budget import Budget, integer, use_budget


_SMALL_PRIMES = (2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37)
_BASES_64 = (2, 325, 9375, 28178, 450775, 9780504, 1795265022)


@dataclass(frozen=True)
class PrimalityResult:
    value: int
    status: str  # composite, prime, probable
    rounds: int
    witness: int | None = None

    @property
    def is_candidate_prime(self) -> bool:
        return self.status in ("prime", "probable")

    def to_dict(self) -> dict:
        return {
            "value": str(self.value),
            "status": self.status,
            "deterministic": self.status != "probable",
            "rounds": self.rounds,
            "witness": None if self.witness is None else str(self.witness),
        }


def primality_test(
    n: int, *, rounds: int = 16, seed: int = 0, budget: Budget | None = None
) -> PrimalityResult:
    integer(n, "n")
    integer(rounds, "rounds", 1)
    integer(seed, "seed")
    work = use_budget(budget)
    work.tick()
    if n < 2:
        return PrimalityResult(n, "composite", 0)
    for p in _SMALL_PRIMES:
        work.tick()
        if n == p:
            return PrimalityResult(n, "prime", 0)
        if n % p == 0:
            return PrimalityResult(n, "composite", 0, p)
    d, s = n - 1, 0
    while d % 2 == 0:
        work.tick()
        d //= 2
        s += 1
    deterministic = n < 1 << 64
    rng = random.Random(seed)
    bases = _BASES_64 if deterministic else [rng.randrange(2, n - 1) for _ in range(rounds)]
    tested = 0
    for base in bases:
        a = base % n
        if a in (0, 1):
            continue
        work.tick()
        x = pow(a, d, n)
        tested += 1
        if x in (1, n - 1):
            continue
        for _ in range(s - 1):
            work.tick()
            x = x * x % n
            if x == n - 1:
                break
        else:
            return PrimalityResult(n, "composite", tested, a)
    return PrimalityResult(n, "prime" if deterministic else "probable", tested)
