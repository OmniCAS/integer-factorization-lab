"""Exact examples for the quantum chapter; the circuit is a classical simulation.

The N=21 distribution is produced by H gates, controlled modular permutations
and inverse QFT, not by supplying its order to a probability generator. The
independent probability oracle groups the *public* values a**x mod N and is used
only for this tiny check, not as a factoring implementation.
"""
from collections import defaultdict
from fractions import Fraction
from math import cos, gcd, pi, sin
import unittest

from algorithms.quantum_toy import (
    _convergent_denominators, _factor_from_period_multiple,
    order_finding_distribution,
)


class QuantumChapterExamples(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Q=512 >= N**2 is selected from public N, not from its unknown order.
        cls.distribution = order_finding_distribution(21, 2, counting_qubits=9)

    def test_15_exact_peak_continued_fraction_and_gcd(self):
        candidates = _convergent_denominators(64, 256, 15)
        self.assertIn(4, candidates)
        self.assertEqual(pow(2, 4, 15), 1)
        midpoint = pow(2, 2, 15)
        self.assertEqual(midpoint, 4)
        self.assertEqual((gcd(midpoint - 1, 15), gcd(midpoint + 1, 15)), (3, 5))
        self.assertIn(_factor_from_period_multiple(15, 2, 4), (3, 5))

    def test_21_near_peak_not_exact_fraction_and_candidate_verification(self):
        measured = Fraction(85, 512)
        self.assertNotEqual(measured, Fraction(1, 6))
        self.assertEqual(abs(measured - Fraction(1, 6)), Fraction(1, 1536))
        self.assertLess(abs(measured - Fraction(1, 6)), Fraction(1, 2 * 6**2))
        candidates = _convergent_denominators(85, 512, 21)
        self.assertEqual(candidates, [6])
        verified = [value for value in candidates if pow(2, value, 21) == 1]
        self.assertEqual(verified, [6])
        midpoint = pow(2, verified[0] // 2, 21)
        self.assertEqual(midpoint, 8)
        self.assertEqual((gcd(midpoint - 1, 21), gcd(midpoint + 1, 21)), (7, 3))

    def test_non_dyadic_order_has_near_peaks_and_tails_in_actual_circuit(self):
        distribution = self.distribution
        self.assertEqual((distribution.counting_qubits, distribution.target_qubits), (9, 5))
        self.assertEqual(distribution.total_qubits, 14)
        self.assertEqual(distribution.gates['controlled_modular_multiply'], 9)
        self.assertAlmostEqual(sum(distribution.probabilities), 1)
        self.assertGreater(distribution.probabilities[85], 0.1)
        self.assertGreater(distribution.probabilities[86], 1e-4)
        self.assertGreater(sum(p > 1e-8 for p in distribution.probabilities), 6)

    def test_distribution_against_independent_finite_fourier_sum(self):
        n, base, q = 21, 2, 512
        groups = defaultdict(list)
        for x in range(q):
            groups[pow(base, x, n)].append(x)
        for measured in (0, 84, 85, 86, 171, 256):
            probability = 0.0
            for exponents in groups.values():
                amplitude = sum(complex(cos(-2*pi*measured*x/q), sin(-2*pi*measured*x/q))
                                for x in exponents)
                probability += abs(amplitude)**2 / q**2
            self.assertAlmostEqual(self.distribution.probabilities[measured], probability, places=12)

    def test_odd_order_and_trivial_square_roots_do_not_split(self):
        self.assertEqual(pow(4, 3, 21), 1)  # true order 3 is odd
        self.assertIsNone(_factor_from_period_multiple(21, 4, 3))
        self.assertEqual(pow(5, 3, 21), 20)  # true order 6, midpoint -1
        self.assertIsNone(_factor_from_period_multiple(21, 5, 6))
        self.assertEqual(pow(2, 6, 21), 1)   # verified multiple 12 has midpoint +1
        self.assertIsNone(_factor_from_period_multiple(21, 2, 12))

    def test_nonunit_base_is_a_classical_factor_not_a_quantum_success(self):
        self.assertEqual(gcd(3, 15), 3)
        with self.assertRaises(ValueError):
            order_finding_distribution(15, 3)

    def test_zero_or_reduced_phase_denominator_is_not_automatically_an_order(self):
        self.assertEqual(_convergent_denominators(0, 256, 15), [])
        self.assertEqual(_convergent_denominators(128, 256, 15), [2])
        self.assertNotEqual(pow(2, 2, 15), 1)
        self.assertIsNone(_factor_from_period_multiple(15, 2, 2))


if __name__ == '__main__':
    unittest.main()
