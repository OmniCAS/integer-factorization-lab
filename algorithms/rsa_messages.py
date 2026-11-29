"""Exact textbook-RSA message recovery under explicitly supplied conditions.

These routines return messages, not factors. They do not remove padding or
solve arbitrary RSA ciphertexts. Cooperative budgets cannot interrupt one
already-running Python integer operation; practices supplies a process limit.
"""
from __future__ import annotations

from math import gcd
from typing import Iterable

from .budget import Budget, integer, use_budget
from .perfect_power import integer_nth_root


def recover_small_message(ciphertext: int, exponent: int, *, modulus: int | None = None,
                          budget: Budget | None = None) -> int | None:
    """Try c=m**e as an integer, requiring no modular wraparound or padding.

    An exact root is a candidate satisfying that equation; the caller must
    justify the small-message model. A non-root returns None, not a factor.
    """
    integer(ciphertext, "ciphertext")
    integer(exponent, "exponent", 2)
    if modulus is not None:
        integer(modulus, "modulus", 2)
        if ciphertext >= modulus:
            raise ValueError("ciphertext must be its canonical residue below modulus")
    work = use_budget(budget)
    root = integer_nth_root(ciphertext, exponent, budget=work)
    work.tick()
    return root if root ** exponent == ciphertext else None


def recover_broadcast(moduli: Iterable[int], ciphertexts: Iterable[int], exponent: int,
                      *, budget: Budget | None = None, max_moduli: int = 256) -> int | None:
    """CRT + exact root for the same unpadded message and exponent.

    Require pairwise-coprime moduli and m**e < product(moduli). At least e
    moduli and m < each modulus are a common sufficient bound, not enforced
    substitutes for verifying the final exact-root and congruence conditions.
    Non-coprime inputs are rejected rather than silently treated as factoring.
    """
    integer(exponent, "exponent", 2)
    integer(max_moduli, "max_moduli", 1)
    work = use_budget(budget)
    ns, cs = [], []
    for value in moduli:
        work.tick();integer(value, "modulus", 2)
        if len(ns) >= max_moduli:
            raise ValueError("too many moduli")
        ns.append(value)
    for value in ciphertexts:
        work.tick();integer(value, "ciphertext")
        if len(cs) >= max_moduli:
            raise ValueError("too many ciphertexts")
        cs.append(value)
    if not ns or len(ns) != len(cs):
        raise ValueError("matching nonempty moduli and ciphertexts are required")
    combined, product = 0, 1
    for n, c in zip(ns, cs):
        work.tick()
        if c >= n:
            raise ValueError("ciphertexts must be canonical residues")
        if gcd(product, n) != 1:
            raise ValueError("broadcast recovery requires pairwise-coprime moduli")
        correction = ((c - combined) * pow(product, -1, n)) % n
        combined += product * correction
        product *= n
    root = recover_small_message(combined, exponent, budget=work)
    if root is None:
        return None
    for n, c in zip(ns, cs):
        work.tick()
        if pow(root, exponent, n) != c:
            raise ArithmeticError("recovered broadcast message failed re-encryption")
    return root


def recover_common_modulus(n: int, e1: int, e2: int, c1: int, c2: int,
                           *, budget: Budget | None = None) -> int | None:
    """Bezout recovery for the same message/modulus and coprime exponents.

    Negative powers need invertible ciphertexts. A failed inverse can reveal
    a gcd in another attack, but this message routine rejects that case and
    does not claim to have factored the modulus. Non-coprime exponents return
    None; taking an extra integer root is not generally valid after reduction.
    """
    integer(n, "n", 2)
    integer(e1, "e1", 2);integer(e2, "e2", 2)
    integer(c1, "c1");integer(c2, "c2")
    if c1 >= n or c2 >= n:
        raise ValueError("ciphertexts must be canonical residues")
    work = use_budget(budget)
    a, b, x0, x1, y0, y1 = e1, e2, 1, 0, 0, 1
    while b:
        work.tick();q, remainder = divmod(a, b)
        a, b, x0, x1, y0, y1 = b, remainder, x1, x0-q*x1, y1, y0-q*y1
    if a != 1:
        return None
    def signed_power(value: int, power: int) -> int:
        work.tick()
        if power < 0:
            if gcd(value, n) != 1:
                raise ValueError("negative Bezout power needs an invertible ciphertext")
            value, power = pow(value, -1, n), -power
        return pow(value, power, n)
    message = signed_power(c1, x0) * signed_power(c2, y0) % n
    work.tick()
    return message if pow(message, e1, n) == c1 and pow(message, e2, n) == c2 else None
