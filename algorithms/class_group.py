"""Binary quadratic forms, Gauss composition, and ambiguous-form factoring.

This module implements the concrete algebraic engine underlying class-group
factoring methods (Shanks's infrastructure/SQUFOF and Lenstra-Pomerance's
rigorous L[1/2] class-group algorithm):
  1. Positive-definite binary quadratic forms (a, b, c) of discriminant Delta < 0.
  2. Gauss reduction and Dirichlet/Gauss composition in Cl(Delta).
  3. Ambiguous-form factor extraction (elements of order 2 in Cl(-4N)).
  4. Shanks's SQUFOF (positive-discriminant square-form cycle) as a fast
     runnable companion demonstrating class-group ambiguous forms.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Optional, Tuple


@dataclass(frozen=True)
class QuadraticForm:
    """Binary quadratic form Q(x, y) = a*x^2 + b*x*y + c*y^2."""

    a: int
    b: int
    c: int

    @property
    def discriminant(self) -> int:
        return self.b * self.b - 4 * self.a * self.c

    def is_ambiguous(self) -> bool:
        """True iff this reduced positive-definite form has order dividing 2."""
        return self.b == 0 or self.b == self.a or self.a == self.c


def reduce_form(form: QuadraticForm) -> QuadraticForm:
    """Gauss reduction of a positive-definite binary quadratic form (Delta < 0)."""
    a, b, c = form.a, form.b, form.c
    if a <= 0 or form.discriminant >= 0:
        raise ValueError("reduce_form requires a positive-definite form (a > 0, Delta < 0)")
    while True:
        # Normalize -a < b <= a
        if not (-a < b <= a):
            q = (a - b) // (2 * a)
            b_new = b + 2 * a * q
            c = a * q * q + b * q + c
            b = b_new
        if a > c or (a == c and b < 0):
            a, b, c = c, -b, a
            continue
        break
    return QuadraticForm(a, b, c)


def _egcd(x: int, y: int) -> Tuple[int, int, int]:
    old_r, r = x, y
    old_s, s = 1, 0
    old_t, t = 0, 1
    while r != 0:
        q = old_r // r
        old_r, r = r, old_r - q * r
        old_s, s = s, old_s - q * s
        old_t, t = t, old_t - q * t
    return old_r, old_s, old_t


def compose_forms(f1: QuadraticForm, f2: QuadraticForm) -> QuadraticForm:
    """Gauss composition of two positive-definite forms with the same discriminant."""
    delta = f1.discriminant
    if delta != f2.discriminant or delta >= 0:
        raise ValueError("Forms must share the same negative discriminant")
    a1, b1, c1 = f1.a, f1.b, f1.c
    a2, b2, c2 = f2.a, f2.b, f2.c
    s = (b1 + b2) // 2
    n = (b1 - b2) // 2

    d1, u, v = _egcd(a1, a2)
    d, w, z = _egcd(d1, s)
    # u*a1 + v*a2 = d1; w*d1 + z*s = d
    a3 = (a1 * a2) // (d * d)
    # Solve for b3 congruent to b1 (mod 2*a1/d), b2 (mod 2*a2/d), and b3^2 == delta (mod 4*a3)
    k = (z * (c1 * (a2 // d) - n * u * (b1 + b2) // 2) - w * u * n) if False else None
    # Standard Buell / Cohen Algorithm 5.4.7 composition:
    # Let y1 = w*u, y2 = w*v, y3 = z so y1*a1 + y2*a2 + y3*s = d.
    # Then b3 = b2 + 2*(a2/d) * (y1*(b1 - b2)/2 - y3*c2) mod (2*a3).
    y1 = w * u
    y3 = z
    step = (y1 * n - y3 * c2) % (a1 // d)
    b3 = b2 + 2 * (a2 // d) * step
    # Adjust b3 mod 2*a3
    two_a3 = 2 * a3
    b3 = ((b3 + a3) % two_a3) - a3
    c3 = (b3 * b3 - delta) // (4 * a3)
    return reduce_form(QuadraticForm(a3, b3, c3))


def form_pow(form: QuadraticForm, exp: int) -> QuadraticForm:
    """Binary exponentiation in the class group Cl(Delta)."""
    delta = form.discriminant
    if delta % 4 == 0:
        identity = reduce_form(QuadraticForm(1, 0, -delta // 4))
    else:
        identity = reduce_form(QuadraticForm(1, 1, (1 - delta) // 4))
    res = identity
    base = reduce_form(form)
    e = exp
    while e > 0:
        if e & 1:
            res = compose_forms(res, base)
        e >>= 1
        if e > 0:
            base = compose_forms(base, base)
    return res


def extract_factor_from_ambiguous(form: QuadraticForm, n: int) -> Optional[int]:
    """Given an ambiguous reduced form of discriminant -4N, try to read a factor of N."""
    for candidate in (form.a, form.c, form.a + form.b + form.c):
        g = math.gcd(candidate, n)
        if 1 < g < n:
            return g
    return None


def squfof(n: int, multipliers: Tuple[int, ...] = (1, 3, 5, 7, 11, 15, 21, 35)) -> Optional[int]:
    """Shanks's SQUFOF: finds an ambiguous form in the positive-discriminant cycle."""
    if n < 4:
        return None
    if n % 2 == 0:
        return 2
    root = math.isqrt(n)
    if root * root == n:
        return root

    for k in multipliers:
        d = k * n
        s = math.isqrt(d)
        if s * s == d:
            continue
        p0, q0 = s, 1
        q1 = d - p0 * p0
        if q1 == 0:
            continue
        # Forward cycle until Q_i is a square at an even step
        limit = 4 * math.isqrt(2 * s) + 20
        found_r = None
        for i in range(1, limit):
            b = (s + p0) // q1
            p1 = b * q1 - p0
            q2 = q0 + b * (p0 - p1)
            if i % 2 == 0:
                r = math.isqrt(q1)
                if r * r == q1 and r > 1:
                    found_r = (p0, r)
                    break
            p0, q0, q1 = p1, q1, q2

        if found_r is None:
            continue
        p_hit, r = found_r
        # Reverse cycle to reach the ambiguous form (P_{j+1} == P_j)
        b0 = (s - p_hit) // r
        p0 = b0 * r + p_hit
        q0 = r
        q1 = (d - p0 * p0) // q0
        for _ in range(limit):
            b = (s + p0) // q1
            p1 = b * q1 - p0
            q2 = q0 + b * (p0 - p1)
            if p1 == p0:
                g = math.gcd(n, p1)
                if 1 < g < n:
                    return g
                break
            p0, q0, q1 = p1, q1, q2
    return None


if __name__ == "__main__":
    # Worked example from handbook: N = 21, Delta = -84, ambiguous form (3, 0, 7)
    amb = reduce_form(QuadraticForm(3, 0, 7))
    assert amb.discriminant == -84
    assert amb.is_ambiguous()
    assert extract_factor_from_ambiguous(amb, 21) == 3
    # Verify class-group composition: squaring an ambiguous form gives identity (1, 0, 21)
    sq = compose_forms(amb, amb)
    assert sq == QuadraticForm(1, 0, 21)
    # Verify SQUFOF on small composites
    for comp in (11111, 10403, 1022117):
        f = squfof(comp)
        assert f is not None and 1 < f < comp and comp % f == 0
    print("class_group.py self-check passed.")
