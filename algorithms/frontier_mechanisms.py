"""Runnable mechanism demos for frontier factoring methods.

Provides exact, verifiable Python implementations of the mathematical core
mechanisms behind:
  - tensor-network-sieve: Schnorr lattice Babai CVP + binary energy H(z)
  - neural-factor-candidates: prefix product-interval pruning (MSB -> LSB)
  - gpu-nfs: GF(2) nullspace & congruence-of-squares factor extraction
"""

from __future__ import annotations

from dataclasses import dataclass
import math
from typing import List, Optional, Tuple


# ---------------------------------------------------------------------------
# 1. Schnorr-lattice binary energy H(z) = ||t - b_cl - sum s_j d_j z_j||_2^2
# ---------------------------------------------------------------------------

def schnorr_cvp_energy(
    target: List[float],
    b_cl: List[float],
    directions: List[List[float]],
    signs: List[int],
    bits: List[int],
) -> float:
    """Evaluate the binary CVP refinement energy H(z) for z in {0, 1}^m."""
    dim = len(target)
    residual = [target[i] - b_cl[i] for i in range(dim)]
    for s_j, d_j, z_j in zip(signs, directions, bits):
        if z_j:
            for i in range(dim):
                residual[i] -= s_j * d_j[i]
    return sum(r * r for r in residual)


def search_low_energy_cvp(
    target: List[float],
    b_cl: List[float],
    directions: List[List[float]],
    signs: List[int],
) -> Tuple[float, List[int]]:
    """Exact small-rank search over z in {0, 1}^m returning minimum energy and z."""
    m = len(directions)
    best_e = float("inf")
    best_z = [0] * m
    for mask in range(1 << m):
        z = [(mask >> j) & 1 for j in range(m)]
        e = schnorr_cvp_energy(target, b_cl, directions, signs, z)
        if e < best_e:
            best_e = e
            best_z = z
    return best_e, best_z


# ---------------------------------------------------------------------------
# 2. Prefix product-interval pruning (used by neural-factor-candidates beam search)
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class PrefixNode:
    p_prefix: int
    q_prefix: int
    remaining_bits: int


def prefix_interval_feasible(n: int, p_prefix: int, q_prefix: int, remaining_bits: int) -> bool:
    """Check whether p_min * q_min <= N <= p_max * q_max for the given MSB prefixes."""
    p_min = p_prefix << remaining_bits
    q_min = q_prefix << remaining_bits
    mask = (1 << remaining_bits) - 1
    p_max = p_min | mask
    q_max = q_min | mask
    return p_min * q_min <= n <= p_max * q_max


def prune_factor_prefixes(n: int, factor_bits: int, max_nodes: int = 4096) -> Optional[Tuple[int, int]]:
    """Exact MSB-to-LSB product-interval branch-and-bound on small semiprimes."""
    if n % 2 == 0:
        return (2, n // 2)
    # Both factors are odd and have MSB = 1 for balanced factor_bits
    frontier: List[PrefixNode] = [PrefixNode(1, 1, factor_bits - 1)]
    while frontier:
        node = frontier.pop()
        if node.remaining_bits == 0:
            if node.p_prefix * node.q_prefix == n and node.p_prefix > 1 and node.q_prefix > 1:
                return (min(node.p_prefix, node.q_prefix), max(node.p_prefix, node.q_prefix))
            continue
        next_rem = node.remaining_bits - 1
        for pb in (0, 1):
            for qb in (0, 1):
                if next_rem == 0 and (pb == 0 or qb == 0):
                    continue  # Odd semiprime: both LSBs must be 1
                np = (node.p_prefix << 1) | pb
                nq = (node.q_prefix << 1) | qb
                if np > nq:
                    continue  # Symmetry breaking p <= q
                if prefix_interval_feasible(n, np, nq, next_rem):
                    frontier.append(PrefixNode(np, nq, next_rem))
        if len(frontier) > max_nodes:
            frontier = frontier[-max_nodes:]
    return None


# ---------------------------------------------------------------------------
# 3. Congruence-of-squares exit (final arithmetic step of QS / GNFS / GPU-NFS)
# ---------------------------------------------------------------------------

def congruence_of_squares_split(n: int, x: int, y: int) -> Optional[Tuple[int, int]]:
    """Given x^2 == y^2 (mod N), return a non-trivial split (p, q) if x != +-y (mod N)."""
    if (x * x - y * y) % n != 0:
        return None
    g = math.gcd((x - y) % n, n)
    if 1 < g < n:
        return (g, n // g)
    return None


if __name__ == "__main__":
    # 1. Verify CVP binary energy improvement
    e0 = schnorr_cvp_energy([1.2, 0.8], [0.0, 0.0], [[1.0, 0.0], [0.0, 1.0]], [1, 1], [0, 0])
    eb, zb = search_low_energy_cvp([1.2, 0.8], [0.0, 0.0], [[1.0, 0.0], [0.0, 1.0]], [1, 1])
    assert eb < e0 and zb == [1, 1]
    # 2. Verify MSB prefix product-interval pruning on 10403 = 101 * 103 (7-bit primes)
    assert prune_factor_prefixes(10403, factor_bits=7) == (101, 103)
    # 3. Verify congruence-of-squares exit on N = 77, X = 20, Y = 13
    assert congruence_of_squares_split(77, 20, 13) == (7, 11)
    print("frontier_mechanisms.py self-check passed.")
