"""HH-specific lattice, geometry and composite-ring batch collision checks."""
import importlib.util
from math import gcd
import unittest

from algorithms import Budget, BudgetExceeded
from algorithms.harvey_hittmeir_core import (gauss_short_vector, interval_coefficients,
    product_tree_polynomial, bluestein_evaluate, batch_collision_factor,
    recover_linear_combination, harvey_hittmeir_main_search)

FLINT = importlib.util.find_spec("flint") is not None


class LatticeCoreTests(unittest.TestCase):
    def test_gauss_vector_against_tiny_exhaustive_oracle(self):
        first, second = (25, 10), (3, 16)
        vector = gauss_short_vector(first, second)
        norm = lambda v: sum(x * x for x in v)
        oracle = min(norm([a * first[j] + b * second[j] for j in range(2)])
                     for a in range(-8, 9) for b in range(-8, 9) if a or b)
        self.assertEqual(norm(vector), oracle)

    def test_interval_lattice_congruence_and_real_factor_bound(self):
        n, p, q, m, m0, start, sigma = 1010707, 101, 10007, 6, 30, 100, 5
        a, b, data = interval_coefficients(n, m, m0, start, sigma)
        self.assertEqual(p * q, n)
        self.assertEqual((a * q + b * p - (a * n * pow(sigma, -1, m * m) + b * sigma)) % (m * m), 0)
        error_numerator = (a * q + b * p) * start - a * n - b * start * start
        self.assertLessEqual(error_numerator ** 2 * m0 ** 3, 16 * n * m * start ** 2)

    def test_signed_and_zero_linear_combination_recovery(self):
        self.assertIn(recover_linear_combination(77, 3, -2, 19), (7, 11))
        self.assertEqual(recover_linear_combination(77, 0, 6, 42), 7)
        self.assertIsNone(recover_linear_combination(77, 1, 1, 5))

    def test_budget_and_public_precondition_guards(self):
        with self.assertRaises(BudgetExceeded):
            harvey_hittmeir_main_search(1010707, 6, 30, 2, budget=Budget(0))
        with self.assertRaises(ValueError):
            harvey_hittmeir_main_search(1010707, 6, 30, 1)
        with self.assertRaises(ValueError):
            harvey_hittmeir_main_search(1010707, 6, 30, 2, max_babies=2)
        with self.assertRaises(ValueError):
            harvey_hittmeir_main_search(1010707, 6, 30, 2, max_giants=6)


@unittest.skipUnless(FLINT, "optional HH practice requires python-flint")
class PolynomialCoreTests(unittest.TestCase):
    def test_product_tree_over_composite_modulus(self):
        self.assertEqual(product_tree_polynomial([8, 12], 77), [19, 57, 1])

    def test_bluestein_against_horner_with_zero_divisors_in_ring(self):
        f, n, alpha = [17, 5, 11, 2, 0, 1], 77, 2
        expected = []
        for i in range(9):
            point, value = pow(alpha, i, n), 0
            for coefficient in reversed(f):
                value = (value * point + coefficient) % n
            expected.append(value)
        self.assertEqual(bluestein_evaluate(f, alpha, 9, n), expected)

    def test_whole_modulus_collision_is_resolved(self):
        data = {}
        factor = batch_collision_factor(77, 2, 3, [8, 12], stats=data)
        self.assertIn(factor, (7, 11))
        self.assertTrue(data["whole_modulus_fallback"])
        self.assertEqual(data["bluestein_convolutions"], 1)
        with self.assertRaises(ValueError):
            batch_collision_factor(77, 2, 3, [1])

    def test_main_search_actually_reaches_batch_collision(self):
        data = {}
        factor = harvey_hittmeir_main_search(1010707, 6, 30, 2, stats=data)
        self.assertIn(factor, (101, 10007))
        self.assertGreater(data["short_vectors"], 0)
        self.assertTrue(data["batch"]["called"])
        self.assertGreater(data["batch"]["product_tree_degree"], 0)
        self.assertEqual(data["batch"]["bluestein_convolutions"], 1)


if __name__ == "__main__":
    unittest.main()
