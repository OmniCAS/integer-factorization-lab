"""Recursive composition with explicit unresolved cofactors."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from math import prod

from .budget import Budget, BudgetExceeded, integer, use_budget
from .ecm import ecm_stage1
from .ecm_montgomery import ecm_montgomery
from .fermat import fermat
from .pminus1 import pollard_pminus1
from .primality import primality_test
from .qs import quadratic_sieve
from .rho import pollard_rho
from .trial import trial_division


METHODS = ("auto", "trial", "fermat", "rho", "pminus1", "ecm", "ecm2", "qs")


@dataclass(frozen=True)
class Factorization:
    value: int
    factors: tuple[tuple[int, int, str], ...]  # (value, multiplicity, primality)
    remaining: tuple[int, ...]
    method: str
    seed: int
    steps: int
    exhausted: bool
    stop_reason: str | None = None

    @property
    def status(self) -> str:
        if self.remaining:
            return "partial"
        if any(status == "probable" for _, _, status in self.factors):
            return "probable"
        return "complete"

    @property
    def verified_product(self) -> bool:
        return prod(p ** exponent for p, exponent, _ in self.factors) * prod(self.remaining) == self.value

    def to_dict(self) -> dict:
        return {
            "input": str(self.value), "status": self.status, "method": self.method,
            "seed": self.seed, "steps": self.steps, "budget_exhausted": self.exhausted,
            "stop_reason": self.stop_reason,
            "factors": [
                {"value": str(p), "exponent": exponent, "primality": status}
                for p, exponent, status in self.factors
            ],
            "remaining": [str(value) for value in self.remaining],
            "verified_product": self.verified_product,
        }


def find_factor(
    n: int, *, method: str = "auto", seed: int = 0, budget: Budget | None = None,
    trial_limit: int = 1000, fermat_steps: int = 1000, rho_steps: int = 20_000,
    b1: int = 100, curves: int = 12, b2: int | None = None, qs_bound: int = 50, qs_candidates: int = 4096,
) -> int | None:
    integer(n, "n", 2)
    integer(seed, "seed")
    if method not in METHODS:
        raise ValueError(f"unknown method: {method}")
    work = use_budget(budget)
    parameters = {
        "trial": lambda: trial_division(n, max_divisor=trial_limit, budget=work),
        "fermat": lambda: fermat(n, max_steps=fermat_steps, budget=work),
        "rho": lambda: pollard_rho(n, seed=seed, max_steps=rho_steps, budget=work),
        "pminus1": lambda: pollard_pminus1(n, b1=b1, budget=work),
        "ecm": lambda: ecm_stage1(n, b1=b1, curves=curves, seed=seed, budget=work),
        "ecm2": lambda: ecm_montgomery(n, b1=b1, b2=b2, curves=curves, seed=seed, budget=work),
        "qs": lambda: quadratic_sieve(n, bound=qs_bound, max_candidates=qs_candidates, budget=work),
    }
    choices = ("trial", "fermat", "rho", "pminus1", "ecm", "qs") if method == "auto" else (method,)
    for choice in choices:
        divisor = parameters[choice]()
        if divisor is not None:
            if not 1 < divisor < n or n % divisor:
                raise ArithmeticError(f"{choice} returned an invalid factor")
            return divisor
    return None


def factor_integer(
    n: int, *, method: str = "auto", seed: int = 0, budget: Budget | None = None,
    rounds: int = 16, **parameters: int,
) -> Factorization:
    integer(n, "n", 1)
    integer(seed, "seed")
    integer(rounds, "rounds", 1)
    if method not in METHODS:
        raise ValueError(f"unknown method: {method}")
    work = use_budget(budget)
    pending = [n] if n > 1 else []
    terminals: list[tuple[int, str]] = []
    unresolved: list[int] = []
    stop_reason = None
    while pending:
        current = pending.pop()
        try:
            result = primality_test(current, rounds=rounds, seed=seed, budget=work)
            if result.is_candidate_prime:
                terminals.append((current, result.status))
                continue
            divisor = find_factor(current, method=method, seed=seed, budget=work, **parameters)
            if divisor is None:
                unresolved.append(current)
            else:
                pending.extend((divisor, current // divisor))
        except BudgetExceeded as exhausted:
            unresolved.extend((current, *pending))
            pending.clear()
            stop_reason = exhausted.reason
    counts = Counter(terminals)
    factors = tuple((p, count, status) for (p, status), count in sorted(counts.items()))
    output = Factorization(
        n, factors, tuple(sorted(unresolved)), method, seed, work.used,
        stop_reason is not None, stop_reason,
    )
    if not output.verified_product:
        raise ArithmeticError("factorization product invariant failed")
    return output
