"""Dense classical statevector simulation of Shor's order-finding circuit.

This genuinely evolves H gates, controlled modular-multiplication permutations,
and an inverse QFT before sampling. It does not find the period classically and
then synthesize a measurement distribution. Modular arithmetic, continued
fractions and gcd extraction are exact integers; amplitudes use Python complex
floating-point numbers. The simulator uses exponentially many amplitudes.

The modular multiplier is an ideal reversible permutation, not a decomposition
into a fault-tolerant elementary arithmetic circuit. Hence its gate counter is
not a quantum hardware resource estimate. Source: Shor, quant-ph/9508027v2.
"""
from __future__ import annotations

import argparse
import cmath
from dataclasses import dataclass
import json
import math
import random

from .budget import Budget, integer


class SimulationLimit(ValueError):
    """The requested dense classical Hilbert space exceeds the explicit cap."""


class _Statevector:
    def __init__(self, qubits, budget):
        self.state = [0j] * (1 << qubits)
        self.budget = budget
        self.gates = {"hadamard": 0, "controlled_modular_multiply": 0,
                      "controlled_phase": 0, "swap": 0}

    def hadamard(self, bit):
        mask, scale = 1 << bit, 1 / math.sqrt(2)
        for index in range(len(self.state)):
            if index & mask:
                continue
            self.budget.tick()
            other = index | mask
            a, b = self.state[index], self.state[other]
            self.state[index], self.state[other] = (a + b) * scale, (a - b) * scale
        self.gates["hadamard"] += 1

    def controlled_multiply(self, control_bit, target_qubits, multiplier, n):
        if math.gcd(multiplier, n) != 1:
            raise ValueError("modular multiplication must be a permutation")
        mask, width = 1 << control_bit, 1 << target_qubits
        output = [0j] * len(self.state)
        for index, amplitude in enumerate(self.state):
            self.budget.tick()
            target = index % width
            destination = index
            if index & mask and target < n:
                destination = index - target + multiplier * target % n
            # States with target>=N are fixed, completing the unitary on the
            # entire power-of-two target space rather than dropping amplitude.
            output[destination] = amplitude
        self.state = output
        self.gates["controlled_modular_multiply"] += 1

    def controlled_phase(self, first, second, angle):
        mask = (1 << first) | (1 << second)
        phase = cmath.exp(1j * angle)
        for index in range(len(self.state)):
            if index & mask == mask:
                self.budget.tick()
                self.state[index] *= phase
        self.gates["controlled_phase"] += 1

    def swap(self, first, second):
        a, b = 1 << first, 1 << second
        for index in range(len(self.state)):
            if index & a and not index & b:
                self.budget.tick()
                other = index ^ a ^ b
                self.state[index], self.state[other] = self.state[other], self.state[index]
        self.gates["swap"] += 1


def _inverse_qft(simulator, target_qubits, counting_qubits):
    # Little-endian control bits: swaps undo the forward QFT's final reversal.
    for bit in range(counting_qubits // 2):
        simulator.swap(target_qubits + bit, target_qubits + counting_qubits - 1 - bit)
    for high in range(counting_qubits):
        for low in range(high):
            simulator.controlled_phase(target_qubits + low, target_qubits + high,
                                       -math.pi / (1 << (high - low)))
        simulator.hadamard(target_qubits + high)


@dataclass(frozen=True)
class OrderFindingDistribution:
    n: int
    base: int
    counting_qubits: int
    target_qubits: int
    probabilities: tuple[float, ...]
    state_norm: float
    work_units: int
    gates: dict

    @property
    def total_qubits(self):
        return self.counting_qubits + self.target_qubits


def order_finding_distribution(n, base=2, *, counting_qubits=None, max_qubits=18, budget=None):
    """Simulate the joint counting+target registers, then marginalize target.

    For n with b bits, the default uses 2b counting+b target qubits, storing
    2**(3b) complex amplitudes. This is an exponential classical simulation,
    despite the polynomial quantum-circuit family. The explicit cap is checked
    before allocation. Smaller custom counting registers are permitted for
    experiments but do not satisfy the standard Q>=N**2 resolution guarantee.
    """
    integer(n, "n", 3)
    integer(base, "base", 2)
    integer(max_qubits, "max_qubits", 1)
    if not base < n or math.gcd(base, n) != 1:
        raise ValueError("choose 2<=base<N coprime to N; no gcd-factor shortcut is used")
    target = n.bit_length()
    counting = 2 * target if counting_qubits is None else integer(counting_qubits, "counting_qubits", 1)
    if counting + target > max_qubits or max_qubits > 20:
        raise SimulationLimit("dense simulator requires total_qubits<=max_qubits<=20; default max_qubits=18")
    work = budget if budget is not None else Budget(20_000_000)
    work.tick()
    simulator = _Statevector(counting + target, work)
    simulator.state[1] = 1 + 0j  # |counting=0>|target=1>, never a precomputed orbit.
    for bit in range(counting):
        simulator.hadamard(target + bit)
    for bit in range(counting):
        # U_a**(2**bit) is a known modular permutation. Computing its multiplier
        # by modular exponentiation does not compute the unknown period.
        multiplier = pow(base, 1 << bit, n)
        simulator.controlled_multiply(target + bit, target, multiplier, n)
    _inverse_qft(simulator, target, counting)
    width = 1 << target
    probabilities = []
    for control in range(1 << counting):
        values = []
        for position in range(control * width, (control + 1) * width):
            work.tick()
            amplitude = simulator.state[position]
            values.append(amplitude.real ** 2 + amplitude.imag ** 2)
        probabilities.append(math.fsum(values))
    norm = math.fsum(probabilities)
    if not math.isfinite(norm) or abs(norm - 1) > 1e-9:
        raise ArithmeticError("statevector lost normalization")
    return OrderFindingDistribution(n, base, counting, target,
                                    tuple(value / norm for value in probabilities),
                                    norm, work.used, dict(simulator.gates))


def _convergent_denominators(numerator, denominator, bound):
    previous_numerator, current_numerator = 0, 1
    previous_denominator, current_denominator = 1, 0
    result = []
    while denominator:
        quotient, remainder = divmod(numerator, denominator)
        previous_numerator, current_numerator = current_numerator, quotient * current_numerator + previous_numerator
        previous_denominator, current_denominator = current_denominator, quotient * current_denominator + previous_denominator
        if current_denominator > bound:
            break
        if current_denominator >= 2:
            result.append(current_denominator)
        numerator, denominator = denominator, remainder
    return result


def _factor_from_period_multiple(n, base, period):
    if period < 2 or period % 2 or pow(base, period, n) != 1:
        return None
    midpoint = pow(base, period // 2, n)
    for value in (midpoint - 1, midpoint + 1):
        factor = math.gcd(value, n)
        if 1 < factor < n:
            return factor
    return None


def shor_statevector(n, base=2, *, seed=0, shots=16, counting_qubits=None, max_qubits=18, budget=None):
    """Sample the actual circuit distribution and use CF/LCM/gcd postprocessing.

    Failure is honest: no trial division, rho, or exhaustive classical order
    finder supplies the answer. A returned period_multiple is verified, but is
    not claimed to be the minimal multiplicative order.
    """
    integer(seed, "seed")
    integer(shots, "shots", 1)
    if shots > 256:
        raise SimulationLimit("teaching simulator limits shots to256")
    distribution = order_finding_distribution(n, base, counting_qubits=counting_qubits,
                                              max_qubits=max_qubits, budget=budget)
    rng, measurements, accumulated = random.Random(seed), [], 1
    factor, period = None, None
    for _ in range(shots):
        draw, cumulative, measured = rng.random(), 0.0, len(distribution.probabilities) - 1
        for index, probability in enumerate(distribution.probabilities):
            cumulative += probability
            if draw < cumulative:
                measured = index
                break
        candidates = _convergent_denominators(measured, 1 << distribution.counting_qubits, n)
        tests = list(reversed(candidates))
        if candidates:
            proposal = math.lcm(accumulated, candidates[-1])
            if proposal <= n:
                accumulated = proposal
                tests.append(accumulated)
        entry = {"measurement": str(measured), "denominator_candidates": [str(value) for value in candidates]}
        for candidate in tests:
            if pow(base, candidate, n) == 1:
                entry["verified_period_multiple"] = str(candidate)
                divisor = _factor_from_period_multiple(n, base, candidate)
                if divisor is not None:
                    factor, period = divisor, candidate
                    break
        measurements.append(entry)
        if factor is not None:
            break
    verified = factor is not None and 1 < factor < n and n % factor == 0
    peaks = sorted(enumerate(distribution.probabilities), key=lambda item: item[1], reverse=True)[:8]
    return {"method": "shor", "implementation": "classical dense statevector with phase estimation and inverse QFT",
            "input": str(n), "base": str(base), "seed": seed, "requested_shots": shots,
            "status": "factor_found" if verified else "no_factor_from_shots",
            "factor": str(factor) if verified else None,
            "cofactor": str(n // factor) if verified else None,
            "verified_product": factor * (n // factor) == n if verified else None,
            "period_multiple": str(period) if period is not None else None,
            "counting_qubits": distribution.counting_qubits, "target_qubits": distribution.target_qubits,
            "total_qubits": distribution.total_qubits, "amplitudes": str(1 << distribution.total_qubits),
            "complex128_payload_lower_bound_bytes": str(16 * (1 << distribution.total_qubits)),
            "state_norm": distribution.state_norm, "work_units": distribution.work_units,
            "gates": distribution.gates, "measurements": measurements,
            "largest_probabilities": [{"measurement": str(index), "probability": probability} for index, probability in peaks],
            "scope": "Exponential classical simulation; ideal modular-multiply gates; not quantum hardware or a general classical polynomial-time factoring algorithm"}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("n", type=int)
    parser.add_argument("--base", type=int, default=2)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--shots", type=int, default=16)
    parser.add_argument("--max-qubits", type=int, default=18)
    args = parser.parse_args(argv)
    print(json.dumps(shor_statevector(args.n, args.base, seed=args.seed, shots=args.shots,
                                     max_qubits=args.max_qubits), sort_keys=True))


if __name__ == "__main__":
    main()
