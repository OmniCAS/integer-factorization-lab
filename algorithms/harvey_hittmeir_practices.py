"""One faithful finite HH main-search core case, with independent arithmetic checks."""
from math import gcd, isqrt

from practices.registry import PracticeCase
from .harvey_hittmeir_core import harvey_hittmeir_main_search

SCOPE = ("Harvey–Hittmeir Prop3.3/Algorithms4.3 and4.1 finite main-search core: "
    "rank-2 Gauss vectors, full residue/interval giant steps, product tree and actual "
    "Bluestein convolution batch gcd. Explicit small parameters and publicly verified "
    "order condition. Not the complete Algorithm4.6 or an N^(1/5) complexity implementation.")
SOURCES = ["https://arxiv.org/html/2105.11105v1", "https://arxiv.org/abs/2010.05450",
           "https://python-flint.readthedocs.io/en/latest/fmpz_mod_poly.html"]
GAP = ("Full Algorithm4.6 remains unimplemented: Hit18 deterministic high-order-element "
    "construction/primality alternatives, general integers to prime/distinct-semiprime "
    "preprocessing, asymptotic parameter choice and the unspecified small-N cutoff N0. "
    "The finite core does not claim their bit-complexity bound; a None result is inconclusive.")


def run(inputs, parameters, seed, budget):
    statistics = {}
    n = int(inputs["n"])
    factor = harvey_hittmeir_main_search(n, parameters["m"], parameters["m0"], parameters["beta"],
                                       budget=budget, stats=statistics)
    import flint
    return {"factor": None if factor is None else str(factor),
            "cofactor": None if factor is None else str(n // factor), "primeStatus": "not-claimed",
            "statistics": statistics, "sourceUrls": SOURCES,
            "dependencyVersions": {"python-flint": flint.__version__, "FLINT": flint.__FLINT_VERSION__},
            "remainingGap": GAP}


def validate(inputs, outputs):
    n, value = int(inputs["n"]), outputs["factor"]
    if value is None:
        return {"passed": False, "checks": [{"name": "factor_returned", "passed": False}]}
    factor, cofactor = int(value), int(outputs["cofactor"])
    s, batch = outputs["statistics"], outputs["statistics"]["batch"]
    # Fixed public fixture parameters; no hidden factors or expected roots.
    m, m0, beta = 6, 30, 2
    lam, count, alpha = s["lambda"], s["kappa"], int(s["alpha"])
    babies = list(map(int, s["baby_values"]))
    exact_order = count == 2 * lam + 1 and alpha == pow(beta, m * m, n)
    exact_order &= babies == [pow(alpha, i, n) for i in range(count)] and len(set(babies)) == count
    lambda_ok = lam * lam * (m * m0) ** 3 >= 16 * n and (lam - 1) ** 2 * (m * m0) ** 3 < 16 * n
    traces_ok = True
    for row in s["lattice_samples"]:
        sigma, start, a, b, c, d = (int(row[k]) for k in ("sigma", "sigma0", "a", "b", "c", "d"))
        traces_ok &= c == n * a and d == -n * m0 * a + m0 * start * start * b
        traces_ok &= (b - n * pow(sigma * sigma, -1, m) * a) % m == 0
        traces_ok &= max(c * c, d * d) <= 4 * n * m * m0 * start * start
    starts = list(map(int, s["interval_starts"]))
    interval_ok = starts[0] == 1 and all(b == ((m0 + 1) * a + m0 - 1) // m0 for a, b in zip(starts, starts[1:]))
    interval_ok &= starts[-1] ** 2 < n and (((m0 + 1) * starts[-1] + m0 - 1) // m0) ** 2 >= n
    if not batch["called"]:
        return {"passed": False, "checks": [{"name": "actual_bulk_path_required", "passed": False}]}
    giants = list(map(int, batch["giant_values"]))
    # Deliberately independent quadratic-time coefficient construction for this
    # tiny validation fixture, not used by the search or as a replacement algorithm.
    coefficients = [1]
    for giant in giants:
        after = [0] * (len(coefficients) + 1)
        for j, value in enumerate(coefficients):
            after[j] = (after[j] - giant * value) % n
            after[j + 1] = (after[j + 1] + value) % n
        coefficients = after
    evaluations = []
    for point in babies:
        value = 0
        for coefficient in reversed(coefficients):
            value = (value * point + coefficient) % n
        evaluations.append(value)
    small_primes = all(part >= 2 and all(part % d for d in range(2, isqrt(part) + 1)) for part in (factor, cofactor))
    checks = {
        "nontrivial_exact_product": 1 < factor < n and factor * cofactor == n,
        "prime_or_distinct_semiprime_fixture": factor != cofactor and small_primes,
        "public_order_condition": exact_order and gcd(beta, n) == 1,
        "integer_lambda_bounds": lambda_ok,
        "rank2_congruence_and_norm": traces_ok and s["short_vectors"] > 0 and s["short_vector_checks_passed"],
        "integer_interval_cover": interval_ok,
        "bulk_full_modulus_exclusion": all(value not in babies for value in giants),
        "balanced_product_tree_matches_independent_product": coefficients == list(map(int, batch["product_coefficients"])),
        "bluestein_matches_independent_horner": evaluations == list(map(int, batch["evaluations"])) and batch["bluestein_convolutions"] == 1,
        "batch_gcd_values": [gcd(n, value) for value in evaluations] == list(map(int, batch["gcds"])),
        "actual_lattice_and_bulk_success_path": s["path"] == "lattice + product-tree + Bluestein batch gcd",
    }
    return {"passed": all(checks.values()), "checks": [{"name": key, "passed": bool(value)} for key, value in checks.items()],
            "primeCertification": "independent exhaustive division of the two tiny outputs only",
            "factorizationComplete": True, "scope": "finite core fixture; no full Algorithm4.6 claim"}


CASES = [PracticeCase("harvey-hittmeir-finite-core", "Harvey–Hittmeir有限主搜索：格与批量碰撞",
    ("harvey-hittmeir",), "nontrivial-factor", {"n": "1010707"},
    {"m": 6, "m0": 30, "beta": 2}, 0, SCOPE,
    ("algorithms/harvey_hittmeir_core.py", "algorithms/harvey_hittmeir_practices.py"), run, validate)]
