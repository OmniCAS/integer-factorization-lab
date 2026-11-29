"""Small bounded Herrmann--May linearized Boneh--Durfee lattice practice.

Not Wiener, not enumeration of d. Explicit m/t/X/Y; no universal .292 claim.
f=1+x(A+y), A=(N+1)//2, x0=2k, y0=-(p+q)//2. Linearize u=xy+1;
build modular e^m shifts, LLL, then exact pairwise resultants and validation.
https://www.cits.ruhr-uni-bochum.de/imperia/md/content/may/paper/pkc10_rsa_unraveled.pdf
https://cs.stanford.edu/people/dabo/pubs/abstracts/lowRSAexp.html
"""
from itertools import combinations
from math import comb, isqrt
import time

from .budget import integer, use_budget


def _shift(A, e, m, k, x_shift, y_shift, work):
    """Expand x^i y^j (u+A*x)^k e^(m-k), reducing every xy to u-1."""
    result = {}
    for power_x in range(k + 1):
        coefficient = comb(k, power_x) * A ** power_x * e ** (m - k)
        u, x, y = k - power_x, power_x + x_shift, y_shift
        paired = min(x, y)
        for extra_u in range(paired + 1):
            work.tick()
            monomial = (u + extra_u, x - paired, y - paired)
            value = coefficient * comb(paired, extra_u) * (-1) ** (paired - extra_u)
            result[monomial] = result.get(monomial, 0) + value
    return {monomial: value for monomial, value in result.items() if value}


def boneh_durfee_hm(n, e, X, Y, *, m=2, t=1, budget=None,
                    max_dimension=40, max_pairs=15, stats=None):
    """Return a nontrivial factor from an explicit bounded bivariate lattice.

    Assumes odd balanced RSA N=pq, inverse convention ed=1 mod phi(N),
    0<d<phi(N), |2k|<X and |(p+q)/2|<Y. Pairwise algebraic independence
    is not guaranteed; None means this finite attempt recovered no factor.
    Budget is cooperative around opaque LLL/resultant calls. Use a hard
    subprocess deadline (practices CLI) to interrupt those calls.
    """
    for value, label in ((n, "n"), (e, "e"), (X, "X"), (Y, "Y"), (m, "m"), (t, "t"), (max_pairs, "max_pairs")):
        integer(value, label, 1)
    if n % 2 == 0 or not 1 < e < n or not 1 <= t <= m <= 6:
        raise ValueError("require odd N, 1<e<N and 1<=t<=m<=6")
    if n.bit_length() * (m + 2) + max(X.bit_length(), Y.bit_length()) * (2 * m + 1) > 100_000:
        raise ValueError("coefficient-size guard")
    work = use_budget(budget)
    work.tick()
    A, U, shifts = (n + 1) // 2, X * Y + 1, []
    for k in range(m + 1):
        for i in range(m - k + 1):
            shifts.append(_shift(A, e, m, k, i, 0, work))
    for j in range(1, t + 1):
        for k in range((m // t) * j, m + 1):
            shifts.append(_shift(A, e, m, k, 0, j, work))
    monomials = sorted(set().union(*(set(row) for row in shifts)), key=lambda p: (sum(p), p[2], p[1], p[0]))
    if max(len(shifts), len(monomials)) > max_dimension or len(shifts) > len(monomials):
        raise ValueError("lattice dimension guard or shape constraint")
    try:
        import sympy
        from sympy import Poly, Symbol, ZZ
        import flint
    except ImportError as error:
        raise ImportError("HM practice requires optional sympy==1.14.0 and python-flint==0.9.0") from error
    scales = [U ** a * X ** b * Y ** c for a, b, c in monomials]
    rows = [[row.get(monomial, 0) * scale for monomial, scale in zip(monomials, scales)] for row in shifts]
    started, matrix = time.monotonic(), flint.fmpz_mat(rows)
    if matrix.rank() != len(rows):
        raise ArithmeticError("shift lattice has dependent rows")
    work.tick()
    reduced, transform = matrix.lll(transform=True, delta=0.75)
    work.tick()
    if transform * matrix != reduced or abs(int(transform.det())) != 1:
        raise ArithmeticError("LLL unimodular transformation mismatch")
    x, y, relations, norm_certificates = Symbol("x"), Symbol("y"), [], []
    for index in range(min(reduced.nrows(), 6)):
        expression = 0
        for column, ((u_power, x_power, y_power), scale) in enumerate(zip(monomials, scales)):
            work.tick()
            value = int(reduced[index, column])
            if value % scale:
                raise ArithmeticError("LLL column is not divisible by its monomial scale")
            expression += (value // scale) * (x * y + 1) ** u_power * x ** x_power * y ** y_power
        relations.append(Poly(expression, x, y, domain=ZZ))
        norm_squared = sum(int(reduced[index, column]) ** 2 for column in range(len(monomials)))
        norm_certificates.append(len(monomials) * norm_squared < e ** (2 * m))
    summary = {"m": m, "t": t, "X": str(X), "Y": str(Y), "U": str(U),
               "rows": len(rows), "columns": len(monomials), "unimodular_transformation_verified": True,
               "sympy_version": sympy.__version__, "python_flint_version": flint.__version__,
               "flint_version": flint.__FLINT_VERSION__, "pairs": [],
               "hg_norm_sufficient": norm_certificates,
               "scope": "finite HM/BD modular lattice; resultant independence is heuristic; no .292 coverage claim"}
    for pair_index, (i, j) in enumerate(combinations(range(len(relations)), 2)):
        if pair_index >= max_pairs:
            break
        work.tick()
        resultant = sympy.resultant(relations[i].as_expr(), relations[j].as_expr(), y)
        polynomial = Poly(resultant, x, domain=ZZ)
        entry = {"rows": [i, j], "nonzero_resultant": not polynomial.is_zero}
        summary["pairs"].append(entry)
        if polynomial.is_zero or polynomial.degree() <= 0:
            continue
        for root_x in polynomial.ground_roots():
            work.tick()
            if not root_x.is_Integer or not 0 < int(root_x) < X or int(root_x) % 2:
                continue
            common = sympy.gcd(Poly(relations[i].as_expr().subs(x, root_x), y, domain=ZZ),
                               Poly(relations[j].as_expr().subs(x, root_x), y, domain=ZZ))
            if common.is_zero or common.degree() <= 0:
                continue
            for root_y in common.ground_roots():
                work.tick()
                if not root_y.is_Integer or not -Y < int(root_y) < 0:
                    continue
                a, b = int(root_x), int(root_y)
                if relations[i].as_expr().subs({x: a, y: b}) != 0 or relations[j].as_expr().subs({x: a, y: b}) != 0:
                    continue
                phi, total = n + 1 + 2 * b, -2 * b
                discriminant = total * total - 4 * n
                if phi <= 0 or discriminant < 0 or (1 + a * (A + b)) % e:
                    continue
                root = isqrt(discriminant)
                if root * root != discriminant or (total + root) % 2:
                    continue
                factor = (total + root) // 2
                d = (1 + a * (A + b)) // e
                if not 1 < factor < n or n % factor or not 0 < d < phi or e * d - 1 != (a // 2) * phi:
                    continue
                summary.update(x_root=str(a), y_root=str(b), recovered_d=str(d), recovered_phi=str(phi),
                               selected_rows=[i, j],
                               wall_seconds=time.monotonic() - started)
                if stats is not None:
                    stats.update(summary)
                return factor
    summary["wall_seconds"] = time.monotonic() - started
    if stats is not None:
        stats.update(summary)
    return None
