"""Two-stage ECM on Montgomery curves with x-only (X:Z) arithmetic.

Compared with the affine teaching version in ``ecm.py`` this one needs no
modular inversion per group operation, uses Suyama's parametrization (group
order divisible by 12), and adds a baby-step/giant-step second stage that
catches one prime of the group order between B1 and B2.  It is still plain
Python integer arithmetic: no Montgomery reduction, PRAC chains or FFT
continuation, so it is not a replacement for GMP-ECM.
"""

from __future__ import annotations

from math import gcd, isqrt
import random

from .budget import Budget, integer, prime_powers, use_budget

_GIANT = 210  # 2*3*5*7; every prime > 7 is j*210 +- i with gcd(i, 210) = 1, i < 105
_CHECK = 32  # stage-1 prime powers between gcd checks
_BABY = tuple(i for i in range(1, _GIANT // 2) if gcd(i, _GIANT) == 1)


def _double(x: int, z: int, a24: int, n: int) -> tuple[int, int]:
    s = (x + z) * (x + z) % n
    d = (x - z) * (x - z) % n
    t = s - d
    return s * d % n, t * (d + a24 * t) % n


def _add(xp: int, zp: int, xq: int, zq: int, xd: int, zd: int, n: int) -> tuple[int, int]:
    """P + Q from P, Q and their difference P - Q."""
    u = (xp - zp) * (xq + zq) % n
    v = (xp + zp) * (xq - zq) % n
    s, d = u + v, u - v
    return zd * s * s % n, xd * d * d % n


def _ladder(k: int, x: int, z: int, a24: int, n: int) -> tuple[int, int]:
    x0, z0 = x, z
    x1, z1 = _double(x, z, a24, n)
    for bit in bin(k)[3:]:
        if bit == "1":
            x0, z0 = _add(x0, z0, x1, z1, x, z, n)
            x1, z1 = _double(x1, z1, a24, n)
        else:
            x1, z1 = _add(x0, z0, x1, z1, x, z, n)
            x0, z0 = _double(x0, z0, a24, n)
    return x0, z0


def _suyama(sigma: int, n: int) -> tuple[int, int, int] | int | None:
    """Return (x, z, a24), a proper factor met while inverting, or None."""
    u, v = (sigma * sigma - 5) % n, 4 * sigma % n
    x, z = pow(u, 3, n), pow(v, 3, n)
    denominator = 16 * x * v % n  # 4 * u^3 * v, times 4 for a24 = (A + 2) / 4
    divisor = gcd(denominator, n)
    if divisor != 1:
        return divisor if divisor < n else None
    a24 = pow(v - u, 3, n) * (3 * u + v) % n * pow(denominator, -1, n) % n
    return x, z, a24


def _stage2(x: int, z: int, a24: int, n: int, b1: int, b2: int, work: Budget) -> int:
    """gcd of n with the product of X(jD) - x(i)Z(jD) over j*210 +- i in (B1, B2]."""
    # Baby points i*Q for odd i < 105, stepping by 2Q.
    x2, z2 = _double(x, z, a24, n)
    odd = {1: (x, z)}
    x3, z3 = _add(x2, z2, x, z, x, z, n)
    odd[3] = (x3, z3)
    for i in range(5, _GIANT // 2, 2):
        odd[i] = _add(*odd[i - 2], x2, z2, *odd[i - 4], n)
    work.tick(len(odd))
    # Scale the baby points to Z = 1 with one shared inversion.
    prefix, running = [], 1
    for i in _BABY:
        prefix.append(running)
        running = running * odd[i][1] % n
    divisor = gcd(running, n)
    if divisor != 1:
        return divisor
    inverse, baby = pow(running, -1, n), []
    for i, before in zip(reversed(_BABY), reversed(prefix)):
        baby.append(odd[i][0] * inverse * before % n)
        inverse = inverse * odd[i][1] % n
    # Giant points j*D*Q by differential additions with step D*Q.
    step = _ladder(_GIANT, x, z, a24, n)
    first = max(1, (b1 - _GIANT // 2) // _GIANT)
    last = (b2 + _GIANT // 2) // _GIANT
    previous = _ladder(first, *step, a24, n) if first > 1 else step
    current = _ladder(first + 1, *step, a24, n)
    product = 1
    for j in range(first, last + 1):
        work.tick()
        gx, gz = previous
        for bx in baby:
            product = product * (gx - bx * gz) % n
        if j % 64 == 0:
            divisor = gcd(product, n)
            if divisor != 1:
                return divisor
        previous, current = current, _add(*current, *step, *previous, n)
    return gcd(product, n)


def ecm_montgomery(
    n: int, *, b1: int = 2000, b2: int | None = None, curves: int = 20, seed: int = 0,
    ramp: bool = True, budget: Budget | None = None,
) -> int | None:
    """Try ``curves`` Suyama curves; return a proper factor or None.

    ``b2`` defaults to 50 * b1; pass ``b2=b1`` to skip the second stage.
    One budget unit is charged per stage-1 prime power and per giant step.
    Stage 1 takes a gcd every 32 prime powers, so small factors are returned
    early instead of being merged into one composite divisor.  With ``ramp``
    and b1 >= 10000 the first 4 curves use b1/100 and the next 8 use b1/10, so
    small factors do not pay for the full bound.  Curves are drawn from
    (seed, n): a cofactor gets fresh curves instead of replaying failed ones.
    """
    integer(n, "n", 2)
    integer(b1, "b1", 2)
    integer(curves, "curves")
    integer(seed, "seed")
    default_b2 = b2 is None
    b2 = 50 * b1 if b2 is None else integer(b2, "b2", b1)
    work = use_budget(budget)
    work.tick()
    if n < 4:
        return None
    for p in (2, 3):
        if n % p == 0:
            return p if n > p else None
    root = isqrt(n)
    if root * root == n:
        return root
    schedule = [(b1, b2, curves)]
    if ramp and b1 >= 10000 and default_b2:
        low, mid = min(4, curves), min(8, max(0, curves - 4))
        schedule = [(b1 // 100, b1 // 2, low), (b1 // 10, 5 * b1, mid), (b1, b2, curves - low - mid)]
    rng = random.Random(f"{seed}:{n}")
    for bound1, bound2, count in schedule:
        divisor = _run_curves(n, bound1, bound2, count, rng, work)
        if divisor is not None:
            return divisor
    return None


def _run_curves(n: int, b1: int, b2: int, curves: int, rng: random.Random, work: Budget) -> int | None:
    if curves == 0:
        return None
    powers = prime_powers(b1, work)
    for _ in range(curves):
        work.tick()
        curve = _suyama(rng.randrange(6, max(7, min(n, 1 << 62))), n)
        if curve is None:
            continue
        if isinstance(curve, int):
            return curve
        x, z, a24 = curve
        divisor = 1
        for start in range(0, len(powers), _CHECK):
            saved = x, z
            for power in powers[start:start + _CHECK]:
                work.tick()
                x, z = _ladder(power, x, z, a24, n)
            divisor = gcd(z, n)
            if divisor == n:
                # Several prime factors were hit inside one batch: replay it
                # one prime power at a time so they can separate.
                x, z = saved
                for power in powers[start:start + _CHECK]:
                    work.tick()
                    x, z = _ladder(power, x, z, a24, n)
                    divisor = gcd(z, n)
                    if divisor != 1:
                        break
            if divisor != 1:
                break
        if divisor == 1 and b2 > b1:
            divisor = _stage2(x, z, a24, n, b1, b2, work)
        if 1 < divisor < n:
            return divisor
    return None
