"""Exact rational determinant-model explorer for shift-polynomial selections.

Considers the linearized equation f(x, y) = x(A + y) + 1 = u + A*x == 0 (mod e)
with e = N^alpha, |x| < N^delta, |y| < N^gamma, U = XY = N^{delta + gamma}.

All finite-m model thresholds delta*(m) use exact Fraction arithmetic:
  - x-only shifts:      0 <= k <= m, 0 <= i <= m - k      (asymptotic limit: (alpha - gamma)/2)
  - rectangular y:      0 <= k <= m, 1 <= j <= t          (alpha=1, gamma=1/2 -> (7 - 2*sqrt(7))/6)
  - pruned row model (fixed-point selection keeping diag(r) < e^m):
                        has the limit alpha - sqrt(alpha * gamma) for 0 < gamma <= alpha.

This module does not construct an integer polynomial lattice, prove that a
selected submatrix preserves it, run LLL, or prove algebraic independence of
recovered polynomials. Its determinant scores alone are not root-recovery
guarantees or optimality bounds for all Coppersmith attacks.
"""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
import math
from typing import List, Tuple


def _parameters(m: int, alpha: Fraction, gamma: Fraction) -> Tuple[Fraction, Fraction]:
    if isinstance(m, bool) or not isinstance(m, int) or m < 1:
        raise ValueError("m must be a positive integer")
    if any(isinstance(x, bool) or not isinstance(x, (int, Fraction)) for x in (alpha, gamma)):
        raise TypeError("alpha and gamma must be integers or exact Fraction values")
    alpha, gamma = Fraction(alpha), Fraction(gamma)
    if alpha <= 0 or gamma <= 0:
        raise ValueError("alpha and gamma must be positive")
    return alpha, gamma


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
    alpha, gamma = _parameters(m, alpha, gamma)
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
    """Maximize the rectangular determinant score over every integer t >= 0.

    The numerator is a concave quadratic in t and the positive denominator is
    linear. The sign of score(t+1)-score(t) decreases strictly on t >= 0, so
    bracketing and binary search locate the first maximum exactly. No arbitrary
    t <= 2*m+2 cutoff, floating-point optimization, or O(t) row allocation.
    """
    alpha, gamma = _parameters(m, alpha, gamma)
    x_rows = _x_shift_rows(m, alpha, gamma)
    a = m * alpha * len(x_rows) - sum(x for x, _ in x_rows)
    b = Fraction(m + 1, 2) * (m * (alpha - gamma) - gamma)
    c = Fraction(m + 1, 2) * gamma
    d = sum(y for _, y in x_rows)
    e = Fraction(m * (m + 1), 2)

    def improvement(t: int) -> Fraction:
        return (b - c) * d - e * a - 2 * c * d * t - c * e * t * (t + 1)

    t = 0
    if improvement(0) > 0:
        lo, hi = 0, 1
        while improvement(hi) > 0:
            lo, hi = hi, 2 * hi
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if improvement(mid) > 0:
                lo = mid
            else:
                hi = mid
        t = hi
    return SublatticeResult(
        m=m, mode="rectangular", delta_bound=(a + b * t - c * t * t) / (d + e * t),
        dim=len(x_rows) + (m + 1) * t, x_rows=len(x_rows),
        y_rows=(m + 1) * t, max_t=t,
    )


def pruned_sublattice_bound(
    m: int, alpha: Fraction = Fraction(1), gamma: Fraction = Fraction(1, 2),
    *, max_iterations: int = 40,
) -> SublatticeResult:
    """Find a fixed point of the exact row-score model within a stated budget.

    Raises on nonconvergence instead of presenting an interrupted iteration as
    a certified fixed point. It does not certify an actual polynomial basis.
    """
    alpha, gamma = _parameters(m, alpha, gamma)
    if isinstance(max_iterations, bool) or not isinstance(max_iterations, int) or max_iterations < 1:
        raise ValueError("max_iterations must be a positive integer")
    x_rows = _x_shift_rows(m, alpha, gamma)
    delta = _bound_from_rows(m, alpha, x_rows)
    y_rows: List[Tuple[Fraction, Fraction]] = []
    max_j = 0
    for _ in range(max_iterations):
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
    else:
        raise RuntimeError("row-score iteration did not converge within max_iterations")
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
    """Continuum row-model limit for 0 < gamma <= alpha, not an attack theorem."""
    if not (math.isfinite(alpha) and math.isfinite(gamma) and 0 < gamma <= alpha):
        raise ValueError("the continuum-limit formula requires 0 < gamma <= alpha")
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
