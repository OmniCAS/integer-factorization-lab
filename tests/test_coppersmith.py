"""Exact equations and leak conditions, not expected-factor substitution."""
import importlib.util
from math import gcd
import unittest

from algorithms import Budget, BudgetExceeded
from algorithms.coppersmith import (coppersmith_univariate, evaluate, factor_from_high_bits,
    factor_from_low_bits, factor_from_private_low_bits_small_e)

DEPENDENCIES = all(importlib.util.find_spec(name) is not None for name in ("sympy", "flint"))


@unittest.skipUnless(DEPENDENCIES, "optional Coppersmith practice requires SymPy and python-flint")
class SmallRootsTests(unittest.TestCase):
    def test_modulus_root_and_lattice_certificate(self):
        f, stats = [-222, 5000, 10, 1], {}
        roots = coppersmith_univariate(f, 10001, 10, stats=stats, max_polynomials=2)
        self.assertIn(4, roots)
        self.assertTrue(all(evaluate(f, root) % 10001 == 0 and abs(root) < 10 for root in roots))
        self.assertTrue(stats["unimodular_transformation_verified"])
        self.assertTrue(any(row["hg_norm_sufficient"] for row in stats["row_certificates"]))

    def test_unknown_divisor_does_not_require_mod_N_root(self):
        n = 1000000016000000063
        f = [999999992, 1]
        roots = coppersmith_univariate(f, n, 64, beta="1/2", max_polynomials=2)
        self.assertIn(17, roots)
        for root in roots:
            divisor = gcd(n, evaluate(f, root))
            self.assertTrue(1 < divisor < n and divisor ** 2 >= n)
            self.assertNotEqual(evaluate(f, root) % n, 0)

    def test_high_and_low_bits_are_checked_after_reconstruction(self):
        n = 1000000016000000063
        high = factor_from_high_bits(n, 3906250, 8, max_polynomials=2)
        low = factor_from_low_bits(n, 10144265, 24, 64, max_polynomials=2)
        self.assertIsNotNone(high)
        self.assertIsNotNone(low)
        self.assertEqual(high >> 8, 3906250)
        self.assertEqual(low % (1 << 24), 10144265)
        self.assertEqual(n % high, 0)
        self.assertEqual(n % low, 0)

    def test_partial_private_LSB_uses_lifting_and_real_lattice(self):
        n, stats = 1000000104000000679, {}
        p = factor_from_private_low_bits_small_e(n, 3, 21547, 20, 30, stats=stats, max_polynomials=1)
        self.assertIsNotNone(p)
        q = n // p
        self.assertEqual(p * q, n)
        self.assertEqual(pow(3, -1, (p - 1) * (q - 1)) % (1 << 20), 21547)
        self.assertGreater(stats["lifting_nodes"], 0)
        self.assertTrue(any(row["lattice"]["unimodular_transformation_verified"] for row in stats["attempts"]))

    def test_signed_bound_and_no_false_root_on_insufficient_X(self):
        self.assertIn(-7, coppersmith_univariate([7, 1], 10001, 10, max_polynomials=2))
        self.assertEqual(coppersmith_univariate([-222, 5000, 10, 1], 10001, 1, max_polynomials=2), [])


class SmallRootsGuardTests(unittest.TestCase):
    def test_invalid_models_and_cooperative_budget(self):
        with self.assertRaises(BudgetExceeded):
            coppersmith_univariate([1, 1], 101, 4, budget=Budget(0))
        with self.assertRaises(ValueError):
            coppersmith_univariate([1, 2], 101, 4)
        with self.assertRaises(ValueError):
            coppersmith_univariate([1, 1], 101, 4, max_dimension=1)
        with self.assertRaises(ValueError):
            coppersmith_univariate([1, 1], 101, 4, beta=0.5)
        with self.assertRaises(ValueError):
            factor_from_low_bits(100, 1, 4, 4)
        with self.assertRaises(ValueError):
            factor_from_private_low_bits_small_e(101, 65537, 1, 4, 8)


if __name__ == "__main__":
    unittest.main()
