"""Bounded educational univariate Coppersmith/Howgrave-Graham lattices.

Uses python-flint for genuine integer LLL and SymPy for exact polynomial roots. No
factorint, enumeration of the root interval, or expected factor is used.
Budget checks surround opaque SymPy calls; use practices' subprocess deadline
when a hard wall limit is required. Finite parameters need not find every root.

Primary mechanism references:
https://doi.org/10.1007/3-540-68339-9_14
https://doi.org/10.1007/BFb0024458
https://doc.sagemath.org/html/en/reference/polynomial_rings/sage/rings/polynomial/polynomial_modn_dense_ntl.html
"""
from __future__ import annotations

from fractions import Fraction
import hashlib
import json
from math import gcd
import time

from .budget import Budget, integer, use_budget


def _rational(value, name):
    if not isinstance(value, (str, int, Fraction)) or isinstance(value, bool):
        raise ValueError(f"{name} must be an exact rational string/Fraction")
    return Fraction(value)


def evaluate(coefficients, root):
    """Coefficients are in increasing-power order."""
    value = 0
    for coefficient in reversed(coefficients):
        value = value * root + coefficient
    return value


def _multiply(left, right, work):
    output = [0] * (len(left) + len(right) - 1)
    for i, a in enumerate(left):
        for j, b in enumerate(right):
            work.tick()
            output[i + j] += a * b
    return output


def coppersmith_univariate(
    coefficients, n: int, X: int, *, beta="1", epsilon=None, m=None, t=None,
    budget: Budget | None = None, max_dimension: int = 40,
    max_coefficient_bits: int = 100_000, max_polynomials: int = 8, stats=None,
) -> list[int]:
    """Return exactly verified |r|<X with gcd(N,f(r)) >= N**beta.

    Require f monic modulo N and an explicit root bound X. For beta=1 this
    requires f(r)=0 mod N. For beta<1 the useful modulus is an unknown divisor
    b>=N**beta, not N itself. Rational comparisons use integer powers.

    Basis: x**j N**(m-i) f**i, 0<=i<m, 0<=j<degree; plus x**j f**m,
    0<=j<t. Column k is multiplied by X**k. Reduced rows are converted back
    into integer polynomials and their exact integer roots are tested.
    """
    integer(n, "n", 2)
    integer(X, "X", 1)
    integer(max_dimension, "max_dimension", 1)
    integer(max_coefficient_bits, "max_coefficient_bits", 1)
    integer(max_polynomials, "max_polynomials", 1)
    work = use_budget(budget)
    work.tick()
    if not isinstance(coefficients, (tuple, list)) or not 2 <= len(coefficients) <= 11:
        raise ValueError("provide degree 1..10 integer coefficients in increasing-power order")
    if any(type(value) is not int for value in coefficients) or coefficients[-1] % n != 1:
        raise ValueError("polynomial must be monic modulo N with integer coefficients")
    degree, b = len(coefficients) - 1, _rational(beta, "beta")
    eps = b / 8 if epsilon is None else _rational(epsilon, "epsilon")
    if not 0 < b <= 1 or not 0 < eps < b * b / degree:
        raise ValueError("require 0<beta<=1 and 0<epsilon<beta^2/degree")
    if m is None:
        bound = max(b * b / (degree * eps), 7 * b / degree)
        m = (bound.numerator + bound.denominator - 1) // bound.denominator
    integer(m, "m", 1)
    if t is None:
        bound = degree * m * (1 / b - 1)
        t = bound.numerator // bound.denominator
    integer(t, "t", 0)
    dimension = degree * m + t
    if dimension > max_dimension or n.bit_length() * m + X.bit_length() * dimension > max_coefficient_bits:
        raise ValueError("requested lattice exceeds dimension/coefficient-size guard")
    try:
        import sympy
        from sympy import Poly, Symbol, ZZ
        import flint
    except ImportError as error:
        raise ImportError("Coppersmith practice requires optional sympy==1.14.0 and python-flint==0.9.0") from error
    started = time.monotonic()
    # Center representatives; changing by N multiples preserves roots mod b|N.
    f = [value % n for value in coefficients]
    f = [value - n if value > n // 2 else value for value in f]
    f[-1] = 1
    powers = [[1]]
    for _ in range(m):
        powers.append(_multiply(powers[-1], f, work))
    rows = []
    for i in range(m):
        scale = n ** (m - i)
        for shift in range(degree):
            work.tick()
            row = [0] * dimension
            for k, value in enumerate(powers[i]):
                work.tick()
                row[k + shift] = value * scale * X ** (k + shift)
            rows.append(row)
    for shift in range(t):
        row = [0] * dimension
        for k, value in enumerate(powers[m]):
            work.tick()
            row[k + shift] = value * X ** (k + shift)
        rows.append(row)
    basis_digest = hashlib.sha256(json.dumps([[str(x) for x in row] for row in rows], separators=(",", ":")).encode()).hexdigest()
    work.tick()
    lll_started = time.monotonic()
    basis = flint.fmpz_mat(rows)
    reduced, transformation = basis.lll(transform=True, delta=0.75)
    lll_seconds = time.monotonic() - lll_started
    work.tick()
    if transformation * basis != reduced or abs(int(transformation.det())) != 1:
        raise ArithmeticError("LLL unimodular basis-transformation verification failed")
    roots, certificates, x = set(), [], Symbol("x")
    for index in range(min(max_polynomials, dimension)):
        work.tick()
        row = [int(reduced[index, k]) for k in range(dimension)]
        if any(value % (X ** k) for k, value in enumerate(row)):
            raise ArithmeticError("LLL row is not in the scaled integer coefficient lattice")
        h = [value // (X ** k) for k, value in enumerate(row)]
        norm_squared = sum(value * value for value in row)
        # Exact HG sufficient condition, using the promised b>=N**beta.
        certified = (dimension * norm_squared) ** b.denominator < n ** (2 * m * b.numerator)
        polynomial = Poly.from_list(list(reversed(h)), x, domain=ZZ)
        if polynomial.degree() <= 0:
            continue
        found = polynomial.ground_roots()  # exact rational/integer roots, not interval enumeration
        work.tick()
        accepted = []
        for candidate in found:
            work.tick()
            if not candidate.is_Integer:
                continue
            root = int(candidate)
            divisor = gcd(n, evaluate(coefficients, root))
            if abs(root) < X and divisor ** b.denominator >= n ** b.numerator:
                roots.add(root)
                accepted.append(str(root))
        certificates.append({"row": index, "hg_norm_sufficient": certified,
                             "integer_polynomial": [str(value) for value in h],
                             "accepted_roots": accepted})
    if stats is not None:
        stats.update(degree=degree, dimension=dimension, m=m, t=t, beta=str(b), epsilon=str(eps),
                     X=str(X), sympy_version=sympy.__version__, lll_delta="3/4", basis_sha256=basis_digest,
                     python_flint_version=flint.__version__, flint_version=flint.__FLINT_VERSION__,
                     unimodular_transformation_verified=True,
                     lll_seconds=lll_seconds, wall_seconds=time.monotonic() - started,
                     row_certificates=certificates, work_units=work.used,
                     completion_claim="finite lattice attempt; every returned root verified; no claim all roots found")
    return sorted(roots)


def factor_from_high_bits(n, high, unknown_bits, *, beta="1/2", budget=None, stats=None, **options):
    """Recover a factor p=(high<<unknown_bits)+r, 0<=r<2**unknown_bits."""
    integer(high, "high", 1)
    integer(unknown_bits, "unknown_bits", 1)
    if unknown_bits > 4096:
        raise ValueError("unknown_bits guard is 4096")
    offset, X = high << unknown_bits, 1 << unknown_bits
    roots = coppersmith_univariate([offset, 1], n, X, beta=beta, budget=budget, stats=stats, **options)
    for root in roots:
        candidate = offset + root
        if 0 <= root < X and 1 < candidate < n and n % candidate == 0:
            return candidate
    return None


def factor_from_low_bits(n, low, known_bits, X, *, beta="1/2", budget=None, stats=None, **options):
    """Recover p=2**known_bits*r+low with 0<=r<X, for odd N.

    Multiplication by inverse(2**known_bits mod N) makes the polynomial monic;
    invertibility is a required algebraic condition, not an ignored exception.
    """
    integer(n, "n", 3)
    integer(low, "low", 0)
    integer(known_bits, "known_bits", 1)
    if known_bits > 4096 or low >= 1 << known_bits or n % 2 == 0:
        raise ValueError("require odd N, 0<=low<2**known_bits, known_bits<=4096")
    scale = 1 << known_bits
    constant = low * pow(scale, -1, n) % n
    roots = coppersmith_univariate([constant, 1], n, X, beta=beta, budget=budget, stats=stats, **options)
    for root in roots:
        candidate = scale * root + low
        if 0 <= root < X and 1 < candidate < n and n % candidate == 0:
            return candidate
    return None


def factor_from_private_low_bits_small_e(
    n, e, d_low, known_bits, factor_bits, *, beta="1/2", budget=None,
    max_candidates=256, stats=None, **options,
):
    """Small-public-exponent, contiguous-LSB partial-d subcase.

    Assumes distinct odd primes, ed=1 mod phi(N), 0<d<phi(N), and the target
    factor has at most factor_bits bits. Enumerate only 1<=k<e (e<=17), lift
    roots of k*p^2+(e*d_low-1-k*(N+1))*p+k*N modulo 2**known_bits, then use
    the genuine low-factor-bits lattice. This is not general partial-d or BD.
    Even k is handled by direct 2-adic lifting, never an invalid inverse.
    """
    integer(n, "n", 3)
    integer(e, "e", 3)
    integer(d_low, "d_low", 0)
    integer(known_bits, "known_bits", 1)
    integer(factor_bits, "factor_bits", 2)
    integer(max_candidates, "max_candidates", 1)
    if n % 2 == 0 or e % 2 == 0 or e > 17 or not known_bits < factor_bits <= 4096 or d_low >= 1 << known_bits:
        raise ValueError("require odd N, odd 3<=e<=17, valid d LSBs, and known_bits<factor_bits<=4096")
    work, attempts, lifting_nodes = use_budget(budget), [], 0
    for k in range(1, e):
        middle = e * d_low - 1 - k * (n + 1)
        residues = [0]
        for bit in range(known_bits):
            modulus, increment, lifted = 1 << (bit + 1), 1 << bit, []
            for residue in residues:
                for candidate in (residue, residue + increment):
                    work.tick()
                    lifting_nodes += 1
                    if (k * candidate * candidate + middle * candidate + k * n) % modulus == 0:
                        lifted.append(candidate)
            if len(lifted) > max_candidates:
                raise ValueError("2-adic candidate guard reached; no general-case result claimed")
            residues = lifted
        for low in residues:
            work.tick()
            if low % 2 == 0:
                continue
            trial = {}
            factor = factor_from_low_bits(n, low, known_bits, 1 << (factor_bits - known_bits),
                                          beta=beta, budget=work, stats=trial, **options)
            attempts.append({"k": str(k), "factor_low_candidate": str(low), "lattice": trial,
                             "factor_returned": None if factor is None else str(factor)})
            if factor is not None and factor.bit_length() <= factor_bits:
                if stats is not None:
                    stats.update(lifting_nodes=lifting_nodes, attempts=attempts,
                                 subcase="small e; phi(N) convention; contiguous d LSBs; factor-size bound")
                return factor
    if stats is not None:
        stats.update(lifting_nodes=lifting_nodes, attempts=attempts)
    return None
