"""Exact rational shift-polynomial and sublattice explorer for multivariate
Coppersmith / Boneh-Durfee / Herrmann-May modular equations.

Considers the linearized equation f(x, y) = x(A + y) + 1 = u + A*x == 0 (mod e)
with e = N^alpha, |x| < N^delta, |y| < N^gamma, U = XY = N^{delta + gamma}.

All finite-m root thresholds delta*(m) are computed in exact Fraction arithmetic:
  - x-only shifts:      0 <= k <= m, 0 <= i <= m - k      (asymptotic limit: (alpha - gamma)/2)
  - rectangular y:      0 <= k <= m, 1 <= j <= t          (alpha=1, gamma=1/2 -> (7 - 2*sqrt(7))/6)
  - optimal pruned sublattice (fixed-point row selection keeping diag(r) < e^m):
                        converges to exact closed-form limit alpha - sqrt(alpha * gamma).
"""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
import math
from typing import List, Tuple


@dataclass(frozen=True)
class SublatticeResult:
    m: int
    mode: str
    delta_bound: Fraction
    dim: int
    x_rows: int
    y_rows: int
    max_t: int


def _x_shift_rows(m: int, alpha: Fraction, gamma: Fraction) -> List[Tuple[Fraction, Fraction]]:
    return [
        ((m - k) * alpha + k * gamma, Fraction(k + i))
        for k in range(m + 1)
        for i in range(m - k + 1)
    ]


def _bound_from_rows(m: int, alpha: Fraction, rows: List[Tuple[Fraction, Fraction]]) -> Fraction:
    dim = len(rows)
    num = m * alpha * dim - sum(a for a, _ in rows)
    den = sum(b for _, b in rows)
    return num / den


def x_only_bound(m: int, alpha: Fraction = Fraction(1), gamma: Fraction = Fraction(1, 2)) -> SublatticeResult:
    rows = _x_shift_rows(m, alpha, gamma)
    return SublatticeResult(
        m=m,
        mode="x_only",
        delta_bound=_bound_from_rows(m, alpha, rows),
        dim=len(rows),
        x_rows=len(rows),
        y_rows=0,
        max_t=0,
    )


def rectangular_y_bound(
    m: int, alpha: Fraction = Fraction(1), gamma: Fraction = Fraction(1, 2)
) -> SublatticeResult:
    """Best rectangular y-shift set (0 <= k <= m, 1 <= j <= t) over all integer t >= 0."""
    x_rows = _x_shift_rows(m, alpha, gamma)
    best: SublatticeResult | None = None
    for t in range(0, 2 * m + 3):
        y_rows = [
            ((m - k) * alpha + (k + j) * gamma, Fraction(k))
            for k in range(m + 1)
            for j in range(1, t + 1)
        ]
        all_rows = x_rows + y_rows
        bound = _bound_from_rows(m, alpha, all_rows)
        cand = SublatticeResult(
            m=m,
            mode="rectangular",
            delta_bound=bound,
            dim=len(all_rows),
            x_rows=len(x_rows),
            y_rows=len(y_rows),
            max_t=t,
        )
        if best is None or cand.delta_bound > best.delta_bound:
            best = cand
    assert best is not None
    return best


def pruned_sublattice_bound(
    m: int, alpha: Fraction = Fraction(1), gamma: Fraction = Fraction(1, 2)
) -> SublatticeResult:
    """Exact fixed-point greedy sublattice pruner: keep y-row (k, j) iff diag(k, j) < e^m."""
    x_rows = _x_shift_rows(m, alpha, gamma)
    delta = _bound_from_rows(m, alpha, x_rows)
    y_rows: List[Tuple[Fraction, Fraction]] = []
    max_j = 0
    for _ in range(40):
        y_rows = []
        max_j = 0
        for k in range(1, m + 1):
            j = 1
            while (m - k) * alpha + (k + j) * gamma + k * delta < m * alpha:
                y_rows.append(((m - k) * alpha + (k + j) * gamma, Fraction(k)))
                if j > max_j:
                    max_j = j
                j += 1
        new_delta = _bound_from_rows(m, alpha, x_rows + y_rows)
        if new_delta == delta:
            break
        delta = new_delta
    return SublatticeResult(
        m=m,
        mode="pruned",
        delta_bound=delta,
        dim=len(x_rows) + len(y_rows),
        x_rows=len(x_rows),
        y_rows=len(y_rows),
        max_t=max_j,
    )


def asymptotic_pruned_limit(alpha: float, gamma: float) -> float:
    """Closed-form limit delta*(alpha, gamma) = alpha - sqrt(alpha * gamma)."""
    return alpha - math.sqrt(alpha * gamma)


def sweep_finite_m(
    ms: Tuple[int, ...] = (1, 2, 3, 4, 5, 8, 12, 20, 40),
    alpha: Fraction = Fraction(1),
    gamma: Fraction = Fraction(1, 2),
) -> List[Tuple[SublatticeResult, SublatticeResult, SublatticeResult]]:
    return [
        (x_only_bound(m, alpha, gamma), rectangular_y_bound(m, alpha, gamma), pruned_sublattice_bound(m, alpha, gamma))
        for m in ms
    ]


if __name__ == "__main__":
    for x_res, r_res, p_res in sweep_finite_m():
        print(
            f"m={x_res.m:2d}: x_only={float(x_res.delta_bound):.6f} | "
            f"rect={float(r_res.delta_bound):.6f} (dim={r_res.dim}) | "
            f"pruned={float(p_res.delta_bound):.6f} (dim={p_res.dim}, y={p_res.y_rows})"
        )
