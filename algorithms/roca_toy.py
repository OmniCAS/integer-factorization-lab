"""ROCA-style small-primorial recovery by subgroup enumeration and real LLL.

Primary source: Nemec et al., CCS 2017, authors' preprint, sections 2.1 (prime
form), 2.2 (fingerprint), 2.3.2 (naive subgroup enumeration), and 2.5.2 (monic
polynomial). https://crocs.fi.muni.cz/_media/public/papers/nemec_roca_ccs17_preprint.pdf

This is an independently written *toy model*, not the official ROCA attack or
an Infineon generator. It does not implement optimized M' selection, production
key-size parameters, Pohlig-Hellman, or distributed searches. Fingerprint
membership alone neither factors N nor establishes provenance. For M=30030,
ord_M(65537)=12, whereas lambda(M)=60; those are different quantities.
"""
from __future__ import annotations

from fractions import Fraction
from math import gcd

from .budget import Budget, integer, use_budget

PRIMARY_SOURCE = "https://crocs.fi.muni.cz/_media/public/papers/nemec_roca_ccs17_preprint.pdf"


def generated_subgroup(M: int, g: int = 65537, *, max_order: int = 60,
                       budget: Budget | None = None) -> list[int]:
    """Return g**a mod M in exponent order, starting at a=0, with a small cap."""
    integer(M, "M", 2);integer(g, "g", 2);integer(max_order, "max_order", 1)
    if max_order > 4096 or gcd(g, M) != 1:
        raise ValueError("toy subgroup requires an invertible generator and max_order<=4096")
    work, residue, values = use_budget(budget), 1, []
    for _ in range(max_order):
        work.tick();values.append(residue)
        residue = residue*g % M
        if residue == 1:
            return values
    raise ValueError("subgroup order exceeds the explicit toy cap")


def subgroup_fingerprint(n: int, M: int = 30030, g: int = 65537, *, max_order=60,
                         budget: Budget | None = None) -> dict:
    """Test the exact tiny subgroup, not the production ROCA detector."""
    integer(n, "n", 2)
    values = generated_subgroup(M, g, max_order=max_order, budget=budget)
    residue = n % M
    return {"matches": residue in values, "residue": str(residue), "order": len(values),
            "exponent": None if residue not in values else values.index(residue),
            "groupResidues": list(map(str, values)),
            "qualification": "necessary membership for this toy structure only; not an Infineon provenance test or a factorization"}


def factor_roca_style(n: int, M: int, g: int, X: int, *, beta="49/100",
                      max_order=60, max_candidates=60, max_polynomials=1,
                      m=None, t=None, budget: Budget | None = None, stats=None) -> int | None:
    """Enumerate r=g**a mod M, recover k in p=M*k+r through a HG/May lattice.

    Inputs contain no known a or factor. Each guess uses the monic equivalent
    x+r*M^(-1) mod N; the recovered candidate is reconstructed with the
    *original* M*x+r and checked for exact nontrivial divisibility. Require the
    target divisor >=N**beta and 0<=k<X. Finite lattice parameters can fail.
    Only subgroup residues are enumerated, never the root interval 0..X-1.
    Optional dependencies are imported lazily by the owned Coppersmith module;
    practices' parent process supplies the hard deadline around opaque LLL.
    """
    integer(n, "n", 2);integer(M, "M", 2);integer(g, "g", 2);integer(X, "X", 1)
    integer(max_candidates, "max_candidates");integer(max_polynomials, "max_polynomials", 1)
    if n.bit_length() > 64 or M > 1_000_000 or max_candidates > 4096:
        raise ValueError("toy recovery is capped at 64-bit N, M<=1000000, and 4096 subgroup candidates")
    if gcd(M, n) != 1:
        raise ValueError("monic lattice model requires gcd(M,N)=1; a separate gcd must not masquerade as LLL recovery")
    if isinstance(beta, bool) or not isinstance(beta, (str, int, Fraction)):
        raise ValueError("beta must be an exact rational string or Fraction")
    bound = Fraction(beta)
    if not 0 < bound <= 1:
        raise ValueError("require 0<beta<=1 as an exact rational")
    work, info = use_budget(budget), stats if stats is not None else {}
    fingerprint = subgroup_fingerprint(n, M, g, max_order=max_order, budget=work)
    info.update(fingerprint=fingerprint, attempts=[], actualLllCalls=0,
                searchOrder="ascending subgroup exponents from zero; no exponent hint",
                rootIntervalEnumerated=False, expectedFactorSupplied=False,
                model="small-primorial ROCA-style structure; not optimized official ROCA")
    if not fingerprint["matches"]:
        return None
    from .coppersmith import coppersmith_univariate
    inverse = pow(M, -1, n)
    for exponent, residue_string in enumerate(fingerprint["groupResidues"][:max_candidates]):
        work.tick()
        residue, lattice = int(residue_string), {}
        constant = residue*inverse % n
        roots = coppersmith_univariate([constant, 1], n, X, beta=str(bound),
                    m=m, t=t, max_polynomials=max_polynomials, budget=work, stats=lattice)
        info["actualLllCalls"] += 1
        attempt = {"exponentCandidate": exponent, "residue": str(residue),
                   "monicPolynomial": [str(constant), "1"], "roots": list(map(str, roots)),
                   "lattice": lattice, "acceptedFactor": None}
        info["attempts"].append(attempt)
        for root in roots:
            work.tick()
            candidate = M*root+residue
            if 0 <= root < X and 1 < candidate < n and n % candidate == 0:
                if candidate**bound.denominator < n**bound.numerator:
                    raise ArithmeticError("candidate does not meet the declared divisor-size condition")
                attempt["acceptedFactor"] = str(candidate)
                info["recoveredQuotient"] = str(root)
                return candidate
    return None
