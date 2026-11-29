"""Real HM quotient shifts, LLL/resultants and independent RSA checks."""
import importlib.util
from math import isqrt
import unittest

from algorithms import Budget, BudgetExceeded, wiener
from algorithms.boneh_durfee import _shift, boneh_durfee_hm

DEPENDENCIES = all(importlib.util.find_spec(name) is not None for name in ("sympy", "flint"))


class HMShiftTests(unittest.TestCase):
    def test_y_shift_quotient_identity(self):
        # y*(u+A*x)^2 with xy=u-1; independently expanded coefficients.
        result = _shift(5, 17, 2, 2, 0, 1, Budget(100))
        self.assertEqual(result, {(2, 0, 1): 1, (2, 0, 0): 10,
                                  (1, 0, 0): -10, (1, 1, 0): 25, (0, 1, 0): -25})

    def test_budget_and_model_guards(self):
        with self.assertRaises(BudgetExceeded):
            boneh_durfee_hm(101, 17, 8, 16, budget=Budget(0))
        with self.assertRaises(ValueError):
            boneh_durfee_hm(100, 17, 8, 16)
        with self.assertRaises(ValueError):
            boneh_durfee_hm(101, 17, 8, 16, m=2, t=3)


@unittest.skipUnless(DEPENDENCIES, "optional HM practice requires SymPy and python-flint")
class HMRecoveryTests(unittest.TestCase):
    def test_eleven_dimensional_lattice_recovers_key_not_found_by_wiener(self):
        n, e, stats = 1000000016000000063, 248469097932315241, {}
        self.assertIsNone(wiener(n, e, budget=Budget(10000)))
        p = boneh_durfee_hm(n, e, 131072, 1 << 30, m=3, t=1, stats=stats)
        self.assertIsNotNone(p)
        q, d = n // p, int(stats["recovered_d"])
        self.assertEqual(p * q, n)
        self.assertEqual(pow(e, -1, (p - 1) * (q - 1)), d)
        self.assertEqual(stats["rows"], 11)
        self.assertTrue(stats["unimodular_transformation_verified"])
        self.assertTrue(any(pair["nonzero_resultant"] for pair in stats["pairs"]))

    def test_seven_dimensional_determinant_and_small_instance(self):
        import flint
        n, e, X, Y = 1000000016000000063, 910696447271576185, 8192, 1 << 30
        A, U, m, work = (n + 1) // 2, X * Y + 1, 2, Budget(10000)
        polynomials = [_shift(A, e, m, k, i, 0, work) for k in range(3) for i in range(3 - k)]
        polynomials.append(_shift(A, e, m, 2, 0, 1, work))
        columns = [(0, 0, 0), (0, 1, 0), (0, 2, 0), (1, 0, 0), (1, 1, 0), (2, 0, 0), (2, 0, 1)]
        matrix = flint.fmpz_mat([[poly.get((a, b, c), 0) * U ** a * X ** b * Y ** c
                                  for a, b, c in columns] for poly in polynomials])
        self.assertEqual(abs(int(matrix.det())), e ** 8 * X ** 4 * U ** 6 * Y)
        p = boneh_durfee_hm(n, e, X, Y, m=2, t=1)
        self.assertIsNotNone(p)
        self.assertEqual(n % p, 0)


if __name__ == "__main__":
    unittest.main()
