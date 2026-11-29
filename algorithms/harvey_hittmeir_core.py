"""Finite Harvey--Hittmeir main-search core, not their complete N**(1/5) solver.

Implements Prop.3.3, Algorithms4.3/4.1 of arXiv:2105.11105v1:
2D Gauss vectors, residue/interval giant steps, product trees and a genuine
Bluestein convolution over Z/NZ. No trial division, factorint, known factor,
or ordinary discrete-log BSGS stands in for the search.

The full Algorithm4.6 high-order construction, general-input preprocessing,
asymptotic parameter schedule and complexity claim are deliberately absent.
Use the practices subprocess deadline around opaque FLINT multiplication.
https://arxiv.org/html/2105.11105v1
"""
from __future__ import annotations

import hashlib
import json
from bisect import bisect_left
from math import gcd, isqrt

from .budget import integer, use_budget


def _norm(vector):
    return sum(value * value for value in vector)


def gauss_short_vector(first, second, *, budget=None):
    """Exact Lagrange--Gauss rank-2 reduction, including membership tracking."""
    work = use_budget(budget)
    u, v = list(first), list(second)
    if len(u) != 2 or len(v) != 2:
        raise ValueError("independent two-dimensional basis required")
    determinant = u[0] * v[1] - u[1] * v[0]
    if determinant == 0:
        raise ValueError("independent two-dimensional basis required")
    trace_u, trace_v = [1, 0], [0, 1]
    while True:
        work.tick()
        if _norm(v) < _norm(u):
            u, v, trace_u, trace_v = v, u, trace_v, trace_u
        denominator, dot = _norm(u), sum(a * b for a, b in zip(u, v))
        multiple = (2 * dot + denominator) // (2 * denominator)
        if multiple == 0:
            break
        v = [a - multiple * b for a, b in zip(v, u)]
        trace_v = [a - multiple * b for a, b in zip(trace_v, trace_u)]
    if u != [trace_u[0] * first[i] + trace_u[1] * second[i] for i in range(2)]:
        raise ArithmeticError("short-vector lattice membership mismatch")
    if _norm(u) > 4 * abs(determinant):
        raise ArithmeticError("Lemma3.1 short-vector bound not satisfied")
    return tuple(u)


def interval_coefficients(n, m, m0, sigma0, sigma, *, budget=None):
    """Prop.3.3, computed entirely from public interval/residue parameters."""
    work = use_budget(budget)
    work.tick()
    if min(n, m, m0, sigma0, sigma) < 1 or gcd(m, n) != 1 or not 1 <= sigma <= m or gcd(sigma, m) != 1:
        raise ValueError("invalid interval/residue lattice inputs")
    gamma = n * pow(sigma * sigma, -1, m) % m
    first = (n, -n * m0 + m0 * sigma0 * sigma0 * gamma)
    second = (0, m0 * sigma0 * sigma0 * m)
    c, d = gauss_short_vector(first, second, budget=work)
    if c % n:
        raise ArithmeticError("lattice inverse transformation is nonintegral")
    a = c // n
    numerator, denominator = d + n * m0 * a, m0 * sigma0 * sigma0
    if numerator % denominator:
        raise ArithmeticError("lattice inverse transformation is nonintegral")
    b = numerator // denominator
    bound_squared = 4 * n * m * m0 * sigma0 * sigma0
    if (a == b == 0) or (b - gamma * a) % m or max(c * c, d * d) > bound_squared:
        raise ArithmeticError("Prop.3.3 congruence/norm verification failed")
    return a, b, {"sigma": str(sigma), "sigma0": str(sigma0), "a": str(a), "b": str(b),
                  "c": str(c), "d": str(d), "coordinate_bound_squared": str(bound_squared)}


def _ring(n):
    try:
        from flint import fmpz_mod_poly_ctx
    except ImportError as error:
        raise ImportError("HH finite practice requires optional python-flint==0.9.0") from error
    return fmpz_mod_poly_ctx(n)


def product_tree_polynomial(values, n, *, budget=None):
    """Balanced product of (x-v) in the composite-modulus polynomial ring."""
    work = use_budget(budget)
    work.tick()
    ring = _ring(n)
    if not values:
        return [1]
    level = [ring([-value % n, 1]) for value in values]
    while len(level) > 1:
        next_level = []
        for index in range(0, len(level), 2):
            work.tick()
            next_level.append(level[index] * level[index + 1] if index + 1 < len(level) else level[index])
        level = next_level
    return [int(value) for value in level[0].coeffs()]


def _chirp(alpha, count, n, work):
    value, increment, result = 1, 1, []
    for _ in range(count):
        work.tick()
        result.append(value)
        value, increment = value * increment % n, increment * alpha % n
    return result


def bluestein_evaluate(coefficients, alpha, count, n, *, budget=None):
    """F(alpha**i) using one chirp convolution, not per-point Horner.

    ij=C(i+j,2)-C(i,2)-C(j,2). Reverse the weighted coefficients so that
    convolution coefficient degree+i is the desired cross-correlation.
    All exponents are integers; only alpha is inverted, never 2 modulo N.
    """
    integer(count, "count", 1)
    if gcd(alpha, n) != 1 or not coefficients:
        raise ValueError("unit alpha and nonempty polynomial required")
    work = use_budget(budget)
    work.tick()
    ring = _ring(n)
    degree = len(coefficients) - 1
    positive = _chirp(alpha, degree + count, n, work)
    inverse = _chirp(pow(alpha, -1, n), max(degree + 1, count), n, work)
    left = list(reversed([value * inverse[j] % n for j, value in enumerate(coefficients)]))
    work.tick()
    convolution = ring(left) * ring(positive)
    return [int(convolution[degree + i]) * inverse[i] % n for i in range(count)]


def batch_collision_factor(n, alpha, count, giants, *, budget=None, stats=None):
    """Algorithm4.1, including the gcd=N zero-divisor fallback."""
    work = use_budget(budget)
    integer(n, "n", 2)
    integer(count, "count", 1)
    if gcd(alpha, n) != 1:
        raise ValueError("unit alpha required")
    if any(type(value) is not int for value in giants):
        raise ValueError("integer giant-step residues required")
    giants = [value % n for value in giants]
    points, point = [], 1
    for _ in range(count):
        work.tick()
        points.append(point)
        point = point * alpha % n
    ordered = sorted(points)
    if any(a == b for a, b in zip(ordered, ordered[1:])):
        raise ValueError("Algorithm4.1 requires distinct baby steps and no full-N matches")
    for value in giants:
        work.tick()
        index = bisect_left(ordered, value)
        if index < count and ordered[index] == value:
            raise ValueError("Algorithm4.1 requires distinct baby steps and no full-N matches")
    coefficients = product_tree_polynomial(giants, n, budget=work)
    evaluations = bluestein_evaluate(coefficients, alpha, count, n, budget=work)
    divisors = []
    for value in evaluations:
        work.tick()
        divisors.append(gcd(n, value))
    information = {"called": True, "product_tree_degree": len(coefficients) - 1,
        "product_coefficients": list(map(str, coefficients)), "evaluation_points": list(map(str, points)),
        "evaluations": list(map(str, evaluations)), "gcds": list(map(str, divisors)),
        "giant_values": list(map(str, giants)), "bluestein_convolutions": 1,
        "whole_modulus_fallback": False}
    for index, divisor in enumerate(divisors):
        work.tick()
        if 1 < divisor < n:
            information.update(collision_index=index, factor=str(divisor))
            if stats is not None:
                stats.update(information)
            return divisor
        if divisor == n:
            information["whole_modulus_fallback"] = True
            for value in giants:
                work.tick()
                part = gcd(n, value - points[index])
                if 1 < part < n:
                    information.update(collision_index=index, factor=str(part))
                    if stats is not None:
                        stats.update(information)
                    return part
    if stats is not None:
        stats.update(information)
    return None


def recover_linear_combination(n, a, b, total):
    """Lemma2.4, including signed/zero coefficients, with exact division."""
    discriminant = total * total - 4 * a * b * n
    if discriminant < 0:
        return None
    root = isqrt(discriminant)
    if root * root != discriminant or (total + root) % 2:
        return None
    for value in ((total + root) // 2, (total - root) // 2):
        for coefficient in (a, b):
            if coefficient and value % coefficient == 0:
                candidate = value // coefficient
                if 1 < candidate < n and n % candidate == 0:
                    return candidate
    return None


def harvey_hittmeir_main_search(n, m, m0, beta, *, budget=None, max_babies=4096,
                               max_giants=4096, max_bits=64, stats=None):
    """Algorithm4.3 under an explicit prime-or-distinct-semiprime input contract.

    Public N alone verifies the required order lower bound via the first kappa
    powers. No high-order finding algorithm or N**(1/5) parameter claim is made.
    A None return is inconclusive here, never a generic primality certificate.
    """
    for value, name in ((n, "n"), (m, "m"), (m0, "m0"), (beta, "beta")):
        integer(value, name, 1)
    if n < 2 or n.bit_length() > max_bits or gcd(m, n) != 1 or gcd(beta, n) != 1:
        raise ValueError("finite input guard or unit precondition failed")
    work = use_budget(budget)
    work.tick()
    denominator = (m * m0) ** 3
    lam = isqrt((16 * n) // denominator)
    if lam * lam * denominator < 16 * n:
        lam += 1
    count, alpha = 2 * lam + 1, pow(beta, m * m, n)
    if count > max_babies or m > max_giants:
        raise ValueError("baby-step/residue guard exceeded")
    babies, point = [], 1
    for index in range(count):
        work.tick()
        if index and point == 1:
            raise ValueError("public order lower-bound precondition fails")
        babies.append(point)
        point = point * alpha % n
    evidence = {"lambda": lam, "kappa": count, "alpha": str(alpha),
        "order_lower_bound_publicly_verified": True, "baby_values": list(map(str, babies)),
        "short_vectors": 0, "short_vector_checks_passed": True, "lattice_samples": [],
        "full_modulus_matches": 0, "batch": {"called": False},
        "scope": "Prop3.3 + Algorithms4.3/4.1 finite core; full Algorithm4.6 omitted"}
    def finish(factor, path):
        evidence.update(path=path, factor=None if factor is None else str(factor), work_units=work.used)
        if stats is not None:
            stats.update(evidence)
        return factor
    for value in babies:
        work.tick()
        divisor = gcd(n, value - 1)
        if 1 < divisor < n:
            return finish(divisor, "baby-gcd; no lattice/bulk claim")
    giants, intervals = [], []
    start = 1
    while start * start < n:
        work.tick()
        if len(intervals) >= max_giants:
            raise ValueError("interval guard exceeded")
        intervals.append(start)
        start = ((m0 + 1) * start + m0 - 1) // m0
    if len(intervals) > max_giants:
        raise ValueError("interval guard exceeded")
    for sigma in range(1, m + 1):
        work.tick()
        if gcd(sigma, m) != 1:
            continue
        for sigma0 in intervals:
            if len(giants) >= max_giants:
                raise ValueError("giant-step guard exceeded")
            a, b, lattice = interval_coefficients(n, m, m0, sigma0, sigma, budget=work)
            evidence["short_vectors"] += 1
            if len(evidence["lattice_samples"]) < 6:
                evidence["lattice_samples"].append(lattice)
            tau0 = (a * n + b * sigma0 * sigma0) // (sigma0 * m * m)
            tau = (a * n * pow(sigma, -1, m * m) + b * sigma) % (m * m)
            offset = m * m * (tau0 - lam) + tau
            value = pow(beta, a * n + b - offset, n)
            giants.append((value, a, b, offset))
    evidence.update(interval_starts=list(map(str, intervals)), giant_count=len(giants),
        giant_records_sha256=hashlib.sha256(json.dumps([[str(x) for x in row] for row in giants], separators=(",", ":")).encode()).hexdigest())
    # Deterministic sort/merge; all matching giant metadata is preserved.
    sorted_babies, pointer, unmatched = sorted((value, i) for i, value in enumerate(babies)), 0, []
    for value, a, b, offset in sorted(giants):
        work.tick()
        while pointer < count and sorted_babies[pointer][0] < value:
            pointer += 1
        if pointer < count and sorted_babies[pointer][0] == value:
            evidence["full_modulus_matches"] += 1
            total = m * m * sorted_babies[pointer][1] + offset
            factor = recover_linear_combination(n, a, b, total)
            if factor is not None:
                return finish(factor, "full-modulus match; no bulk claim")
        else:
            unmatched.append(value)
    if not unmatched:
        return finish(None, "all giant steps filtered; inconclusive finite core")
    factor = batch_collision_factor(n, alpha, count, unmatched, budget=work, stats=evidence["batch"])
    return finish(factor, "lattice + product-tree + Bluestein batch gcd")
