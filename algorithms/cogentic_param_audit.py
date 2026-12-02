"""Exact parameter-schedule auditor and optimizer for the 2026 Cogentic
unconditional randomized L_N[1/3, 105] factoring paper.

Models the asymptotic exponent inequalities from Definition 2.7, Lemma 2.8,
Lemma 4.2, Lemma 4.6, and Section 6 Step 4. Optimizing the asymptotic
parameter schedule identifies slack and structural bottlenecks; turning an
optimized schedule into a full theorem still requires re-checking every
intermediate explicit constant in Sections 3-5.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import List, Tuple


@dataclass(frozen=True)
class CogenticParams:
    delta: float
    g: float
    tau: float
    mu: float
    beta: float
    eta0: float
    rho: float


@dataclass(frozen=True)
class CogenticAudit:
    params: CogenticParams
    delta_g: float
    wcut_margin: float
    path_sum: float
    u0_alg: float
    u0_rat: float
    cofactor_exp: float
    eq_gap: float
    c_ratio: float
    c_cap: float
    recursion_multiplier: float
    c_smooth_rec: float
    c_descent_rec: float
    c_gauss: float
    c_wiedemann: float
    c_total: float
    s_workspace: float


PAPER_BASELINE = CogenticParams(
    delta=0.5,
    g=3.0,
    tau=1.0 / 3.0,
    mu=8.0,
    beta=18.0,
    eta0=2.0,
    rho=0.75,
)


def audit_schedule(params: CogenticParams, level0_split_k: int = 2) -> CogenticAudit:
    """Evaluate all leading-order exponent constraints for a parameter tuple."""
    if level0_split_k < 2:
        raise ValueError("level0_split_k must be >= 2")
    delta_g = params.delta * params.g
    wcut_margin = (params.mu - 1.0) - params.g
    path_sum = params.tau / (2.0 * (1.0 - params.rho ** 2))
    u0_alg = (params.mu + params.delta * params.eta0) / params.beta + params.delta / (
        2.0 * params.rho ** 2
    )
    u0_rat = (params.g - params.tau / 2.0) / params.beta
    cofactor_exp = params.delta * params.tau / 2.0
    # q > B = L_N(1/3, beta), E_q = sqrt(q) L_N(1/3, eta0) => q / E_q >= L_N(1/3, beta/2 - eta0)
    eq_gap = params.beta / 2.0 - params.eta0
    # Two Level-0 smooth-ratio numbers up to sqrt(N)/2 into r0 = Upsilon/(2*tau) primes <= Q0
    c_ratio = 1.0 / params.tau
    c_cap = params.beta + c_ratio
    recursion_multiplier = 1.0 / (1.0 - (level0_split_k ** (-1.0 / 3.0)))
    c_smooth_rec = c_cap * recursion_multiplier
    c_descent_rec = (
        (c_cap + params.eta0) / (1.0 - cofactor_exp ** (1.0 / 3.0))
        if 0.0 < cofactor_exp < 1.0
        else float("inf")
    )
    c_gauss = 3.0 * params.beta
    c_wiedemann = 2.0 * params.beta
    c_total = max(c_smooth_rec, c_descent_rec, c_gauss, 2.0 * params.beta)
    s_workspace = 2.0 * params.beta
    return CogenticAudit(
        params=params,
        delta_g=delta_g,
        wcut_margin=wcut_margin,
        path_sum=path_sum,
        u0_alg=u0_alg,
        u0_rat=u0_rat,
        cofactor_exp=cofactor_exp,
        eq_gap=eq_gap,
        c_ratio=c_ratio,
        c_cap=c_cap,
        recursion_multiplier=recursion_multiplier,
        c_smooth_rec=c_smooth_rec,
        c_descent_rec=c_descent_rec,
        c_gauss=c_gauss,
        c_wiedemann=c_wiedemann,
        c_total=c_total,
        s_workspace=s_workspace,
    )


def optimize_margin_preserving(
    *,
    min_delta_g: float = 1.05,
    min_wcut_margin: float = 3.9,
    max_path_sum: float = 0.40,
    max_u0_alg: float = 0.96,
    max_cofactor_exp: float = 0.10,
    min_eq_gap: float = 4.20,
    eta0: float = 2.0,
) -> CogenticAudit:
    """Grid-search (delta, rho, tau, g, mu, beta) preserving Lemma 2.8/4.2/4.6 margins.

    Also enforces eq_gap = beta/2 - eta0 >= min_eq_gap (4.20 = ln(H0)/Lambda_{1/3}).
    """
    best: CogenticAudit | None = None
    for delta_i in range(15, 70):
        delta = delta_i / 100.0
        g = max(min_delta_g / delta, 1.5)
        mu = g + 1.0 + min_wcut_margin
        for rho_i in range(60, 95):
            rho = rho_i / 100.0
            tau_max = min(2.0 * max_path_sum * (1.0 - rho ** 2), 2.0 * max_cofactor_exp / delta)
            if tau_max < 0.05:
                continue
            denom = max_u0_alg - delta / (2.0 * rho ** 2)
            if denom <= 0.05:
                continue
            beta = max((mu + delta * eta0) / denom, 2.0 * (eta0 + min_eq_gap))
            candidate = audit_schedule(
                CogenticParams(
                    delta=delta,
                    g=g,
                    tau=tau_max,
                    mu=mu,
                    beta=beta,
                    eta0=eta0,
                    rho=rho,
                )
            )
            if best is None or candidate.c_total < best.c_total:
                best = candidate
    assert best is not None
    return best


def level0_k_sensitivity(
    params: CogenticParams, ks: Tuple[int, ...] = (2, 3, 4, 6, 8)
) -> List[Tuple[int, float, float, float]]:
    """Return (k, multiplier, c_smooth_rec, c_total) for hypothetical N^(1/k) Level-0 recursion."""
    rows: List[Tuple[int, float, float, float]] = []
    for k in ks:
        a = audit_schedule(params, level0_split_k=k)
        rows.append((k, a.recursion_multiplier, a.c_smooth_rec, a.c_total))
    return rows


if __name__ == "__main__":
    base = audit_schedule(PAPER_BASELINE)
    opt = optimize_margin_preserving()
    print(
        f"Baseline:  c_cap={base.c_cap:.3f}, rec_mult={base.recursion_multiplier:.4f}x, "
        f"C={base.c_total:.2f}, S={base.s_workspace:.2f}"
    )
    print(
        f"Optimized: delta={opt.params.delta:.2f}, beta={opt.params.beta:.2f}, tau={opt.params.tau:.4f}, "
        f"c_cap={opt.c_cap:.3f}, C={opt.c_total:.2f}, S={opt.s_workspace:.2f}"
    )
