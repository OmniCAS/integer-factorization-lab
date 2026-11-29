"""Optional practice plugin for a synthetic 44-bit ROCA-style modulus."""
from fractions import Fraction
from math import isqrt

from practices.registry import PracticeCase
from .roca_toy import PRIMARY_SOURCE, factor_roca_style


def run(inputs, parameters, seed, budget):
    n, M, g, X = (int(inputs[key]) for key in ("n", "M", "g", "X"))
    statistics = {}
    factor = factor_roca_style(n, M, g, X, budget=budget, stats=statistics, **parameters)
    import sympy, flint
    return {"factor": None if factor is None else str(factor),
            "cofactor": None if factor is None else str(n//factor),
            "primeStatus": "not-claimed-by-search", "statistics": statistics,
            "dependencyVersions": {"sympy": sympy.__version__, "python-flint": flint.__version__, "FLINT": flint.__FLINT_VERSION__},
            "sourceUrls": [PRIMARY_SOURCE],
            "sourceScope": "authors' preprint sections 2.1/2.2/2.3.2/2.5.2; independently written toy code, not the official ROCA implementation"}


def _small_prime(n):
    if n.bit_length() > 24:
        return False  # This independent certificate is restricted to tiny outputs.
    return n >= 2 and all(n % d for d in range(2, isqrt(n)+1))


def validate(inputs, outputs):
    n, M, g, X = (int(inputs[key]) for key in ("n", "M", "g", "X"))
    factor = outputs["factor"]
    if factor is None:
        return {"passed": False, "checks": [{"name": "lattice_factor_found", "passed": False}]}
    p, q, statistics = int(factor), int(outputs["cofactor"]), outputs["statistics"]
    # Recompute the group and fingerprint directly using integer pow, rather
    # than accepting the search's membership labels or order assertion.
    residues = [pow(g, a, M) for a in range(60)]
    order = next(a for a in range(1, 61) if pow(g, a, M) == 1)
    distinct = set(residues[:order]);last = statistics["attempts"][-1]
    root, r = int(statistics["recoveredQuotient"]), int(last["residue"])
    beta = Fraction("49/100")
    checks = {
        "exact_nontrivial_product": 1 < p < n and p*q == n,
        "toy_subgroup_order_recomputed": order == statistics["fingerprint"]["order"] == len(distinct),
        "modulus_fingerprint": n % M in distinct and statistics["fingerprint"]["matches"],
        "both_recovered_factors_have_toy_form": p % M in distinct and q % M in distinct,
        "original_polynomial_and_root_bound": 0 <= root < X and M*root+r == p,
        "divisor_size_condition": p**beta.denominator >= n**beta.numerator,
        "actual_lll_recovery": statistics["actualLllCalls"] == len(statistics["attempts"]) > 0,
        "unimodular_lll_transforms": all(a["lattice"]["unimodular_transformation_verified"] for a in statistics["attempts"]),
        "root_present_in_reduced_polynomial_certificate": any(str(root) in c["accepted_roots"] for c in last["lattice"]["row_certificates"]),
        "no_exponent_hint_or_root_enumeration": statistics["expectedFactorSupplied"] is False and statistics["rootIntervalEnumerated"] is False,
        "both_tiny_factors_prime_by_exhaustive_division": _small_prime(p) and _small_prime(q),
    }
    return {"passed": all(checks.values()), "checks": [{"name": key, "passed": value} for key, value in checks.items()],
            "factorizationComplete": all(checks.values()),
            "primeCertification": "independent exhaustive trial division of each <=24-bit output; not a primality assertion by the search"}


# These constants were produced by the synthetic form with two distinct
# 22-bit primes. Neither the construction exponents nor p/q are inputs to run.
N = 10333826672731
M = 30030
X = (2*isqrt(N)+M-1)//M+1
CASES = [PracticeCase(
    "roca-small-primorial", "ROCA-style小primorial：群指纹后真实格恢复", ("roca",), "factor-split",
    {"n": str(N), "M": str(M), "g": "65537", "X": str(X)},
    {"beta": "49/100", "max_order": 60, "max_candidates": 60, "max_polynomials": 1}, 0,
    "Synthetic 44-bit N, two 22-bit primes p=kM+g^a modM, M=30030. Enumerates the actual 12-element subgroup and runs genuine unknown-divisor HG/May LLL; no a/p/q hints or root-interval brute force. X uses the stated p,q<2sqrt(N) fixture condition. Requires an interpreter with optional SymPy1.14.0/python-flint0.9.0. This is not an Infineon 512/2048-bit key, optimized M' search, or the official ROCA implementation; tiny-group membership does not establish provenance.",
    ("algorithms/roca_toy.py", "algorithms/roca_practices.py", "algorithms/coppersmith.py"), run, validate,
)]
