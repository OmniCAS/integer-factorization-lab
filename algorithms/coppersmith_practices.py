"""Explicit optional-dependency practices; inputs contain no expected factors."""
from fractions import Fraction
from math import gcd

from practices.registry import PracticeCase
from .coppersmith import (coppersmith_univariate, evaluate, factor_from_high_bits,
                          factor_from_low_bits, factor_from_private_low_bits_small_e)
from .boneh_durfee import boneh_durfee_hm

SOURCES = [
    "https://doi.org/10.1007/3-540-68339-9_14",
    "https://doi.org/10.1007/BFb0024458",
    "https://doc.sagemath.org/html/en/reference/polynomial_rings/sage/rings/polynomial/polynomial_modn_dense_ntl.html",
    "https://python-flint.readthedocs.io/en/latest/fmpz_mat.html",
]


def _checks(**values):
    return {"passed": all(values.values()), "checks": [{"name": key, "passed": bool(value)} for key, value in values.items()]}


def run_roots(inputs, parameters, seed, budget):
    stats = {}
    coefficients = list(map(int, inputs["coefficients"]))
    roots = coppersmith_univariate(coefficients, int(inputs["n"]), int(inputs["X"]),
                                  beta=inputs["beta"], budget=budget, stats=stats, **parameters)
    return {"roots": list(map(str, roots)), "gcds": [str(gcd(int(inputs["n"]), evaluate(coefficients, r))) for r in roots],
            "statistics": stats, "sourceUrls": SOURCES,
            "dependencyVersions": {"sympy": stats["sympy_version"], "python-flint": stats["python_flint_version"], "FLINT": stats["flint_version"]},
            "outputMeaning": "verified small modular roots; modulus-N roots need not factor N"}


def validate_roots(inputs, outputs):
    n, X, beta = int(inputs["n"]), int(inputs["X"]), Fraction(inputs["beta"])
    f, roots = list(map(int, inputs["coefficients"])), list(map(int, outputs["roots"]))
    actual = [gcd(n, evaluate(f, r)) for r in roots]
    return _checks(nonempty_verified_roots=bool(roots), strict_root_bound=all(abs(r) < X for r in roots),
                   original_equation_or_divisor=all(g ** beta.denominator >= n ** beta.numerator for g in actual),
                   reported_gcds_exact=actual == list(map(int, outputs["gcds"])),
                   unimodular_transform=outputs["statistics"]["unimodular_transformation_verified"])


def run_leak(inputs, parameters, seed, budget):
    n, stats = int(inputs["n"]), {}
    if inputs["leak"] == "high":
        factor = factor_from_high_bits(n, int(inputs["high"]), int(inputs["unknownBits"]), budget=budget, stats=stats, **parameters)
    elif inputs["leak"] == "low":
        factor = factor_from_low_bits(n, int(inputs["low"]), int(inputs["knownBits"]), int(inputs["X"]), budget=budget, stats=stats, **parameters)
    else:
        factor = factor_from_private_low_bits_small_e(n, int(inputs["e"]), int(inputs["dLow"]),
                    int(inputs["knownBits"]), int(inputs["factorBits"]), budget=budget, stats=stats, **parameters)
    import sympy, flint
    return {"factor": None if factor is None else str(factor), "cofactor": None if factor is None else str(n // factor),
            "statistics": stats, "primeStatus": "not-claimed", "sourceUrls": SOURCES +
            (["https://theory.stanford.edu/~dabo/abstracts/bits_of_d.html"] if inputs["leak"] == "private-low" else []),
            "dependencyVersions": {"sympy": sympy.__version__, "python-flint": flint.__version__, "FLINT": flint.__FLINT_VERSION__}}


def validate_leak(inputs, outputs):
    if outputs["factor"] is None:
        return _checks(nontrivial_divisor_found=False)
    n, factor, cofactor = int(inputs["n"]), int(outputs["factor"]), int(outputs["cofactor"])
    conditions = dict(nontrivial=1 < factor < n, exact_product=factor * cofactor == n)
    if inputs["leak"] == "high":
        conditions["provided_high_bits"] = factor >> int(inputs["unknownBits"]) == int(inputs["high"])
    elif inputs["leak"] == "low":
        conditions["provided_low_bits"] = factor % (1 << int(inputs["knownBits"])) == int(inputs["low"])
        conditions["provided_high_part_bound"] = factor >> int(inputs["knownBits"]) < int(inputs["X"])
    else:
        # Independent reconstruction from the returned split; no stored p/q/d answer.
        phi, e = (factor - 1) * (cofactor - 1), int(inputs["e"])
        conditions["inverse_exists"] = gcd(phi, e) == 1
        conditions["provided_private_lsb"] = gcd(phi, e) == 1 and pow(e, -1, phi) % (1 << int(inputs["knownBits"])) == int(inputs["dLow"])
        conditions["provided_factor_size_bound"] = factor.bit_length() <= int(inputs["factorBits"])
    return {**_checks(**conditions), "primeStatus": "not-claimed", "factorizationComplete": False}


IMPLEMENTATION = ("algorithms/coppersmith.py", "algorithms/coppersmith_practices.py", "algorithms/coppersmith-requirements.txt")
N = "1000000016000000063"
SCOPE = "Genuine HG/May univariate scaled lattice and FLINT LLL, exact polynomial root extraction and equation checks; finite parameters, no general guarantee or 2018 claim. Optional SymPy1.14.0/python-flint0.9.0."
CASES = [
    PracticeCase("coppersmith-modn", "模N一元小根：Sage官方三次示例", ("coppersmith",), "small-roots",
        {"n": "10001", "coefficients": ["-222", "5000", "10", "1"], "X": "10", "beta": "1"},
        {"max_polynomials": 2}, 0, SCOPE, IMPLEMENTATION, run_roots, validate_roots),
    PracticeCase("coppersmith-unknown-divisor", "未知因子模数的一元小根", ("coppersmith-unknown-factor",), "small-roots-and-gcd",
        {"n": N, "coefficients": ["999999992", "1"], "X": "64", "beta": "1/2"},
        {"max_polynomials": 2}, 0, SCOPE + " Target divisor must be >=sqrt(N); balanced alone is insufficient.", IMPLEMENTATION, run_roots, validate_roots),
    PracticeCase("partial-prime-high", "连续因子高位→一元未知因子格", ("partial-prime-bits",), "nontrivial-factor",
        {"n": N, "leak": "high", "high": "3906250", "unknownBits": "8"},
        {"max_polynomials": 2}, 0, SCOPE + " Explicit contiguous high bits, not scattered bits.", IMPLEMENTATION, run_leak, validate_leak),
    PracticeCase("partial-prime-low", "连续因子低位→monic未知因子格", ("partial-prime-bits",), "nontrivial-factor",
        {"n": N, "leak": "low", "low": "10144265", "knownBits": "24", "X": "64"},
        {"max_polynomials": 2}, 0, SCOPE + " N must be odd so 2^k is invertible mod N.", IMPLEMENTATION, run_leak, validate_leak),
    PracticeCase("partial-d-low-small-e", "小e连续d低位：2-adic提升再接因子小根", ("partial-private-exponent",), "nontrivial-factor",
        {"n": "1000000104000000679", "leak": "private-low", "e": "3", "dLow": "21547", "knownBits": "20", "factorBits": "30"},
        {"max_polynomials": 1}, 0, SCOPE + " Explicit small-e, phi(N) convention, contiguous LSB and factor-size subcase; not general partial-d/Boneh–Durfee.", IMPLEMENTATION, run_leak, validate_leak),
]


def run_bd(inputs, parameters, seed, budget):
    stats = {}
    factor = boneh_durfee_hm(int(inputs["n"]), int(inputs["e"]), int(inputs["X"]), int(inputs["Y"]),
                            budget=budget, stats=stats, **parameters)
    return {"factor": None if factor is None else str(factor),
            "cofactor": None if factor is None else str(int(inputs["n"]) // factor),
            "statistics": stats, "primeStatus": "not-claimed",
            "dependencyVersions": {"sympy": stats["sympy_version"], "python-flint": stats["python_flint_version"], "FLINT": stats["flint_version"]},
            "sourceUrls": ["https://cs.stanford.edu/people/dabo/pubs/abstracts/lowRSAexp.html",
                "https://www.cits.ruhr-uni-bochum.de/imperia/md/content/may/paper/pkc10_rsa_unraveled.pdf",
                "https://www.nature.com/articles/s41598-025-10019-9"]}


def validate_bd(inputs, outputs):
    if outputs["factor"] is None:
        return _checks(nontrivial_divisor_found=False)
    from .primality import primality_test
    n, e, p, q = int(inputs["n"]), int(inputs["e"]), int(outputs["factor"]), int(outputs["cofactor"])
    phi, s = (p - 1) * (q - 1), outputs["statistics"]
    d, x, y = int(s["recovered_d"]), int(s["x_root"]), int(s["y_root"])
    return _checks(nontrivial=1 < p < n, exact_product=p * q == n,
                   distinct_prime_model=p != q and primality_test(p).status == "prime" and primality_test(q).status == "prime",
                   phi_key_equation=e * d - 1 == (x // 2) * phi and x % 2 == 0,
                   half_sum_relation=y == -(p + q) // 2,
                   public_root_bounds=0 < x < int(inputs["X"]) and abs(y) < int(inputs["Y"]),
                   independent_d_inverse=pow(e, -1, phi) == d,
                   real_LLL_transform=s["unimodular_transformation_verified"],
                   exact_nonzero_resultant=any(row["nonzero_resultant"] for row in s["pairs"]))


CASES.append(PracticeCase("boneh-durfee-hm", "Boneh–Durfee/Herrmann–May：11维格与resultant", ("boneh-durfee",), "nontrivial-factor",
    {"n": N, "e": "248469097932315241", "X": "131072", "Y": "1073741824"},
    {"m": 3, "t": 1}, 0,
    "Actual HM shifts, u=xy+1 quotient linearization, FLINT LLL, pairwise resultants and exact phi/factor checks. Balanced RSA phi(N) convention; finite synthetic instance, not a claim of .292 coverage or superiority to Wiener. The original HM asymptotic analysis has a 2025 correction.",
    IMPLEMENTATION + ("algorithms/boneh_durfee.py",), run_bd, validate_bd))
