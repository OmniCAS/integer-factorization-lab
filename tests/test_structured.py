"""Small exact tests; no original competition integer or external service."""

import math
import random
import unittest

from algorithms.budget import Budget, BudgetExceeded
from algorithms.perfect_power import integer_nth_root, perfect_power
from algorithms.structured import (
    batch_gcd, crt_signature_factor, factor_from_multiple,
    factor_from_phi, factor_from_private_exponent, pair_gcd, product_tree, wiener,
)


class SharedFactorTests(unittest.TestCase):
    def test_tree_odd_layers_and_empty(self):
        self.assertEqual(product_tree([]), [])
        values = [15, 21, 35, 143, 323]
        tree = product_tree(values)
        self.assertEqual([len(level) for level in tree], [5, 3, 2, 1])
        self.assertEqual(tree[-1][0], math.prod(values))
        self.assertEqual(batch_gcd([]), [])
        self.assertEqual(pair_gcd([]), [])

    def test_whole_gcd_can_hide_two_different_shared_factors(self):
        values = [15, 21, 35]
        unresolved = batch_gcd(values, resolve_whole=False)
        self.assertTrue(all(r.status == "whole-modulus-shared" for r in unresolved))
        recovered = batch_gcd(values)
        self.assertEqual([r.factor for r in recovered], [3, 3, 5])
        self.assertEqual([r.shared_gcd for r in recovered], values)
        for r in recovered:
            self.assertEqual(r.factor * r.cofactor, r.modulus)

    def test_duplicates_and_containment_are_not_fake_factors(self):
        for method in (pair_gcd, batch_gcd):
            repeated = method([15, 15, 77])
            self.assertEqual([r.factor for r in repeated], [None, None, None])
            self.assertEqual([r.duplicate_count for r in repeated], [1, 1, 0])
            self.assertEqual([r.status for r in repeated], ["whole-modulus-shared", "whole-modulus-shared", "no-shared-factor"])
            self.assertEqual([r.factor for r in method([15, 45])], [None, 15])
            self.assertEqual([r.factor for r in method([15, 15, 21])], [3, 3, 3])
        repeated_work = Budget(10_000)
        repeated = batch_gcd([15] * 100, budget=repeated_work)
        self.assertTrue(all(r.factor is None and r.duplicate_count == 99 for r in repeated))
        self.assertLess(repeated_work.used, 1000)

    def test_batch_gcd_matches_independent_product_oracle(self):
        rng = random.Random(117)
        primes = [3, 5, 7, 11, 13, 17, 19]
        for count in range(1, 18):
            values = [rng.choice(primes) * rng.choice(primes) for _ in range(count)]
            batch, pairs = batch_gcd(values), pair_gcd(values)
            for i, result in enumerate(batch):
                oracle = math.gcd(values[i], math.prod(values[:i] + values[i + 1:]))
                self.assertEqual(result.shared_gcd, oracle)
                self.assertEqual(pairs[i].shared_gcd, oracle)
                exists_proper_pair = any(1 < math.gcd(values[i], other) < values[i] for j, other in enumerate(values) if j != i)
                if result.factor is not None:
                    self.assertTrue(1 < result.factor < values[i])
                    self.assertEqual(values[i] % result.factor, 0)
                self.assertEqual(result.factor is not None, exists_proper_pair)

    def test_collection_limits_and_budget(self):
        for method in (product_tree, pair_gcd, batch_gcd):
            with self.assertRaises(BudgetExceeded):
                method([15, 21], budget=Budget(0))
            with self.assertRaises(ValueError):
                method([15, 21, 35], max_moduli=2)
            with self.assertRaises(ValueError):
                method([15, 21], max_total_bits=3)
            for values in ([True], [1], [-15]):
                with self.assertRaises(ValueError):
                    method(values)
        work = Budget(5)
        with self.assertRaises(BudgetExceeded):
            batch_gcd([15, 21, 35], budget=work)
        self.assertEqual(work.used, work.limit)


class ExtraInformationTests(unittest.TestCase):
    def assertFactor(self, n, factor):
        self.assertIsNotNone(factor)
        self.assertTrue(1 < factor < n)
        self.assertEqual(n % factor, 0)

    def test_wiener_known_small_private_exponent(self):
        n, e = 239 * 379, 17993  # d=5; e*d=1 mod ((239-1)*(379-1)).
        self.assertFactor(n, wiener(n, e))
        self.assertIsNone(wiener(101 * 113, 17))
        self.assertIsNone(wiener(97, 17))

    def test_phi_semiprime_model_and_bad_candidates(self):
        n = 61 * 53
        self.assertFactor(n, factor_from_phi(n, 60 * 52))
        self.assertIsNone(factor_from_phi(n, 60 * 52 + 2))
        self.assertIsNone(factor_from_phi(97, 96))
        # An exact split does not certify the supplied number as Euler's phi.
        # Here phi(16)=8, but the candidate 9 happens to encode the split 4*4.
        self.assertEqual(factor_from_phi(16, 9), 4)
        with self.assertRaises(ValueError):
            factor_from_phi(n, 0)

    def test_lambda_multiple_and_reproducibility(self):
        a, b = Budget(), Budget()
        first = factor_from_multiple(7 * 11, 30, seed=0, budget=a)
        second = factor_from_multiple(7 * 11, 30, seed=0, budget=b)
        self.assertFactor(77, first)
        self.assertEqual((first, a.used), (second, b.used))
        self.assertIsNone(factor_from_multiple(77, 30, attempts=0))
        self.assertIsNone(factor_from_multiple(77, 1))
        self.assertIsNone(factor_from_multiple(101, 100))

    def test_known_private_exponent_reduction(self):
        self.assertFactor(61 * 53, factor_from_private_exponent(61 * 53, 17, 2753, seed=0))
        self.assertIsNone(factor_from_private_exponent(77, 3, 2))
        for n in (2, 3):
            self.assertIsNone(factor_from_multiple(n, 2))
        self.assertEqual(factor_from_multiple(14, 6), 2)

    def test_crt_component_vs_full_signature(self):
        p, q, e, d, message = 61, 53, 17, 2753, 65
        component = pow(message, d % (p - 1), p)
        self.assertEqual(crt_signature_factor(p * q, e, message, component), p)
        self.assertEqual(crt_signature_factor(p * q, e, message + 2 * p * q, component), p)
        signature = pow(message, d, p * q)
        self.assertIsNone(crt_signature_factor(p * q, e, message, signature))
        self.assertIsNone(crt_signature_factor(77, 3, 2, 2))
        self.assertIsNone(crt_signature_factor(77, 3, 0, 0))

    def test_no_false_divisors_in_small_exponent_sweeps(self):
        for p, q in ((7, 11), (11, 13), (17, 23)):
            n, phi = p * q, (p - 1) * (q - 1)
            for e in range(3, 22, 2):
                if math.gcd(e, phi) != 1:
                    continue
                d = pow(e, -1, phi)
                self.assertFactor(n, factor_from_private_exponent(n, e, d, seed=5, attempts=32))
                found = wiener(n, e)
                if found is not None:
                    self.assertFactor(n, found)

    def test_invalid_inputs_and_shared_limits(self):
        calls = [lambda b: wiener(90581, 17993, budget=b),
                 lambda b: factor_from_phi(3233, 3120, budget=b),
                 lambda b: factor_from_multiple(77, 30, budget=b),
                 lambda b: factor_from_private_exponent(3233, 17, 2753, budget=b),
                 lambda b: crt_signature_factor(3233, 17, 65, 39, budget=b)]
        for call in calls:
            with self.assertRaises(BudgetExceeded):
                call(Budget(0))
            with self.assertRaises(BudgetExceeded):
                call(Budget(seconds=0))
        with self.assertRaises(ValueError):
            wiener(True, 17)
        with self.assertRaises(ValueError):
            factor_from_multiple(77, 0)
        with self.assertRaises(ValueError):
            factor_from_multiple(77, 30, seed=-1)
        with self.assertRaises(ValueError):
            crt_signature_factor(77, 3, -1, 2)
        work = Budget(5)
        with self.assertRaises(BudgetExceeded):
            factor_from_multiple(77, 30, seed=0, budget=work)
        self.assertEqual(work.used, work.limit)


class PerfectPowerTests(unittest.TestCase):
    def test_floor_root_inequalities(self):
        for n in range(201):
            for exponent in range(1, 10):
                root = integer_nth_root(n, exponent)
                self.assertLessEqual(root ** exponent, n)
                self.assertLess(n, (root + 1) ** exponent)

    def test_large_exact_power_without_float(self):
        base = (1 << 130) + 12345
        self.assertEqual(integer_nth_root(base ** 7, 7), base)
        self.assertEqual(integer_nth_root(base ** 7 - 1, 7), base - 1)
        self.assertEqual(perfect_power(729), (3, 6))
        self.assertEqual(perfect_power(4096), (2, 12))
        self.assertEqual(perfect_power(36), (6, 2))
        self.assertEqual(perfect_power(4096, max_exponent=3), (16, 3))

    def test_nonpowers_limits_and_invalid(self):
        for n in (2, 3, 12, 66, 97, 101 * 113):
            self.assertIsNone(perfect_power(n))
        for call in (lambda b: integer_nth_root(729, 6, budget=b),
                     lambda b: perfect_power(729, budget=b)):
            with self.assertRaises(BudgetExceeded):
                call(Budget(0))
        for n in (0, 1, -8, True):
            with self.assertRaises(ValueError):
                perfect_power(n)
        with self.assertRaises(ValueError):
            integer_nth_root(8, 0)
        work = Budget(5)
        with self.assertRaises(BudgetExceeded):
            perfect_power(4096, budget=work)
        self.assertEqual(work.used, work.limit)


if __name__ == "__main__":
    unittest.main()
