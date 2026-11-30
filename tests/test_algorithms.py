from __future__ import annotations

import json
from math import isqrt, prod
import os
from pathlib import Path
import random
import subprocess
import sys
import unittest

from algorithms import (
    Budget, BudgetExceeded, ecm_stage1, factor_integer, fermat, find_factor,
    pollard_pminus1, pollard_rho, primality_test, quadratic_sieve, trial_division,
)
from algorithms.ecm import _CurveFailure, _FactorFound, _inverse_or_factor, _point_add
from algorithms.qs import (
    Relation, _factor_base, _factor_from_dependency, _modular_sqrt,
    _sieve_block, dependency_masks,
)


ROOT = Path(__file__).resolve().parents[1]


class BudgetTests(unittest.TestCase):
    def test_shared_limit_does_not_overrun(self):
        budget = Budget(2)
        budget.tick()
        budget.tick()
        with self.assertRaises(BudgetExceeded):
            budget.tick()
        self.assertEqual(budget.used, 2)

    def test_zero_work_and_deadline(self):
        with self.assertRaises(BudgetExceeded):
            trial_division(91, budget=Budget(0))
        with self.assertRaises(BudgetExceeded) as raised:
            Budget(100, seconds=0).tick()
        self.assertEqual(raised.exception.reason, "time")

    def test_invalid_limits(self):
        for value in (-1, True, 1.5):
            with self.assertRaises(ValueError):
                Budget(value)
        for seconds in (-1, float("nan"), float("inf"), True):
            with self.assertRaises(ValueError):
                Budget(seconds=seconds)


class PrimalityTests(unittest.TestCase):
    def test_small_values_against_exhaustive_division(self):
        for n in range(2000):
            expected = n >= 2 and all(n % d for d in range(2, isqrt(n) + 1))
            self.assertEqual(primality_test(n).status == "prime", expected, n)

    def test_pseudoprimes_are_rejected(self):
        for n in (561, 1105, 1729, 3215031751, 341550071728321, 3825123056546413051):
            self.assertEqual(primality_test(n).status, "composite", n)

    def test_large_64_bit_prime(self):
        result = primality_test(18446744073709551557)
        self.assertEqual(result.status, "prime")
        self.assertTrue(result.to_dict()["deterministic"])

    def test_larger_primes_are_only_probable(self):
        result = primality_test((1 << 127) - 1, seed=7)
        self.assertEqual(result.status, "probable")
        self.assertFalse(result.to_dict()["deterministic"])

    def test_larger_composites_never_become_certified_primes(self):
        result = primality_test(((1 << 127) - 1) * 101, seed=7)
        self.assertEqual(result.status, "composite")


class SplitterTests(unittest.TestCase):
    def assertProper(self, factor, n):
        self.assertIsInstance(factor, int)
        self.assertTrue(1 < factor < n)
        self.assertEqual(n % factor, 0)

    def test_trial_and_local_limit(self):
        self.assertEqual(trial_division(91, max_divisor=10), 7)
        self.assertIsNone(trial_division(91, max_divisor=5))
        self.assertIsNone(trial_division(97))

    def test_fermat_close_square_and_prime(self):
        self.assertProper(fermat(1009 * 1013, max_steps=1), 1009 * 1013)
        self.assertEqual(fermat(101 * 101, max_steps=1), 101)
        self.assertIsNone(fermat(101, max_steps=64))
        self.assertIsNone(fermat(1009 * 1013, max_steps=0))

    def test_rho_reproducibility_and_prime(self):
        n = 10007 * 10009
        first, second = Budget(), Budget()
        a = pollard_rho(n, seed=23, budget=first)
        b = pollard_rho(n, seed=23, budget=second)
        self.assertProper(a, n)
        self.assertEqual((a, first.used), (b, second.used))
        self.assertIsNone(pollard_rho(101, max_steps=200))
        self.assertIsNone(pollard_rho(n, max_steps=0))

    def test_rho_repeated_factor(self):
        self.assertEqual(pollard_rho(10007 ** 2), 10007)

    def test_pminus1_stage1_success_and_failure(self):
        self.assertProper(pollard_pminus1(101 * 107, b1=25), 101 * 107)
        self.assertIsNone(pollard_pminus1(101, b1=25))
        self.assertIsNone(pollard_pminus1(101 * 107, b1=2, bases=(2,)))

    def test_ecm_seeded_example_and_prime(self):
        self.assertProper(ecm_stage1(101 * 103, seed=0, curves=20, b1=30), 101 * 103)
        self.assertIsNone(ecm_stage1(101, seed=0, curves=8, b1=20))
        self.assertIsNone(ecm_stage1(101 * 103, curves=0, b1=20))

    def test_ecm_montgomery_stages_and_edge_cases(self):
        from algorithms.ecm_montgomery import _ladder, _suyama, ecm_montgomery
        n = (1 << 127) - 1
        x, z, a24 = _suyama(7, n)
        direct, nested = _ladder(35, x, z, a24, n), _ladder(5, *_ladder(7, x, z, a24, n), a24, n)
        self.assertEqual(direct[0] * nested[1] % n, nested[0] * direct[1] % n)
        self.assertProper(ecm_montgomery(101 * 103, seed=0, curves=20, b1=30), 101 * 103)
        semiprime = 832328713672817 * 1208925819614750508040051
        self.assertProper(ecm_montgomery(semiprime, seed=0, curves=40, b1=2000), semiprime)
        self.assertEqual(ecm_montgomery(49), 7)
        self.assertEqual(ecm_montgomery(33), 3)
        self.assertIsNone(ecm_montgomery(101, seed=0, curves=8, b1=20))
        self.assertIsNone(ecm_montgomery(101 * 103, curves=0, b1=20))
        self.assertEqual(factor_integer(semiprime, method="ecm2", b1=2000, curves=40,
                                        budget=Budget(10 ** 7)).status, "probable")
        with self.assertRaises(BudgetExceeded):
            ecm_montgomery(semiprime, b1=2000, budget=Budget(10))
        with self.assertRaises(ValueError):
            ecm_montgomery(91, b1=100, b2=50)

    def test_ecm_noninvertible_denominator_reveals_factor(self):
        # Both points lie on y²=x³+x+25 mod 35; doubling needs inverse(10).
        with self.assertRaises(_FactorFound) as raised:
            _point_add((0, 5), (0, 5), 1, 35, Budget())
        self.assertEqual(raised.exception.factor, 5)

    def test_ecm_whole_modulus_is_failure_not_factor(self):
        with self.assertRaises(_CurveFailure):
            _inverse_or_factor(0, 35, Budget())
        self.assertIsNone(_point_add((0, 0), (0, 0), 1, 35, Budget()))

    def test_ecm_mixed_crt_signs(self):
        # y=1 and y=6 have equal squares mod 35, but are not globally opposite.
        with self.assertRaises(_FactorFound) as raised:
            _point_add((0, 1), (0, 6), 1, 35, Budget())
        self.assertIn(raised.exception.factor, (5, 7))

    def test_invalid_input_and_parameters(self):
        for method in (trial_division, fermat, pollard_rho, pollard_pminus1, ecm_stage1, quadratic_sieve):
            for n in (0, 1, -15, True):
                with self.assertRaises(ValueError, msg=(method.__name__, n)):
                    method(n)
        with self.assertRaises(ValueError):
            quadratic_sieve(91, bound=10001)
        with self.assertRaises(ValueError):
            ecm_stage1(91, b1=1000001)

    def test_shared_budget_each_algorithm(self):
        for method in (trial_division, fermat, pollard_rho, pollard_pminus1, ecm_stage1, quadratic_sieve):
            with self.assertRaises(BudgetExceeded, msg=method.__name__):
                method(1009 * 1013, budget=Budget(0))


class QuadraticSieveTests(unittest.TestCase):
    def test_tonelli_shanks_against_all_small_residues(self):
        for p in (2, 3, 5, 13, 17, 41):
            for value in range(p):
                expected = any(x * x % p == value for x in range(p))
                root = _modular_sqrt(value, p, Budget())
                self.assertEqual(root is not None, expected, (p, value))
                if root is not None:
                    self.assertEqual(root * root % p, value)

    def test_complete_relations_include_sign_and_exact_exponents(self):
        work = Budget()
        base, roots, factor = _factor_base(91, 5, work)
        self.assertIsNone(factor)
        relations = list(_sieve_block(91, 1, 32, base, roots, work))
        self.assertTrue(any(relation.q < 0 for relation in relations))
        for relation in relations:
            self.assertEqual(relation.q, relation.x ** 2 - 91)
            self.assertEqual(prod(p ** e for p, e in zip(base, relation.exponents)), relation.q)

    def test_gf2_dependency_masks(self):
        rows = [0b11, 0b01, 0b10, 0, 0b11]
        masks = list(dependency_masks(rows))
        self.assertEqual(len(masks), 3)
        for mask in masks:
            value = 0
            for index, row in enumerate(rows):
                if mask >> index & 1:
                    value ^= row
            self.assertEqual(value, 0)

    def test_negative_relations_extract_a_factor(self):
        base = (-1, 2, 3, 5)
        relations = [Relation(4, -75, (1, 0, 1, 2)), Relation(8, -27, (1, 0, 3, 0))]
        factor = _factor_from_dependency(91, base, relations, 0b11, Budget())
        self.assertIn(factor, (7, 13))
        with self.assertRaises(ValueError):
            _factor_from_dependency(91, base, relations, 0b01, Budget())

    def test_complete_qs_pipeline(self):
        stats = {}
        factor = quadratic_sieve(91, bound=5, max_candidates=64, block_size=16, stats=stats)
        self.assertIn(factor, (7, 13))
        self.assertGreater(stats["relations"], 0)
        self.assertGreater(stats["dependencies"], 0)
        self.assertGreater(stats["negative_relations"], 0)
        self.assertGreater(stats["candidates"], 0)
        self.assertIn(quadratic_sieve(1009 * 1013, bound=29, max_candidates=512), (1009, 1013))

    def test_qs_prime_and_insufficient_search(self):
        self.assertIsNone(quadratic_sieve(101, bound=7, max_candidates=64))
        self.assertIsNone(quadratic_sieve(1009 * 1013, bound=5, max_candidates=0))
        self.assertEqual(quadratic_sieve(101 ** 2), 101)


class CompositionTests(unittest.TestCase):
    def test_repeated_factors_and_identity(self):
        n = 2 ** 8 * 3 ** 5 * 101 ** 2
        result = factor_integer(n)
        self.assertEqual(result.status, "complete")
        self.assertEqual(result.factors, ((2, 8, "prime"), (3, 5, "prime"), (101, 2, "prime")))
        self.assertTrue(result.verified_product)
        self.assertEqual(factor_integer(1).factors, ())
        self.assertEqual(factor_integer(1).status, "complete")

    def test_random_compositions(self):
        rng = random.Random(99)
        for _ in range(40):
            n = prod(rng.choice((2, 3, 5, 7, 11, 13, 101, 1009)) for _ in range(5))
            result = factor_integer(n)
            self.assertEqual(result.status, "complete", n)
            self.assertTrue(result.verified_product, n)

    def test_prime_and_probable_status(self):
        self.assertEqual(factor_integer(101).factors, ((101, 1, "prime"),))
        result = factor_integer((1 << 127) - 1)
        self.assertEqual(result.status, "probable")
        self.assertEqual(result.factors[0][2], "probable")

    def test_exhaustion_preserves_every_pending_value(self):
        for limit in (0, 10, 100, 200):
            n = 2 ** 30 * 1009 * 1013
            result = factor_integer(n, budget=Budget(limit))
            self.assertEqual(result.status, "partial")
            self.assertTrue(result.exhausted)
            self.assertEqual(result.stop_reason, "steps")
            self.assertTrue(result.verified_product)

    def test_local_failure_is_not_primality(self):
        n = 1009 * 1013
        result = factor_integer(n, method="trial", trial_limit=3)
        self.assertEqual(result.status, "partial")
        self.assertEqual(result.remaining, (n,))
        self.assertFalse(result.exhausted)
        self.assertTrue(result.verified_product)


class CLITests(unittest.TestCase):
    def test_unsupported_python_reports_minimum_version(self):
        process = subprocess.run(
            [sys.executable, "-c", "import sys; sys.version_info = (3, 9, 0); import algorithms"],
            cwd=ROOT, text=True, capture_output=True,
            env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"), timeout=20,
        )
        self.assertNotEqual(process.returncode, 0)
        self.assertIn("requires Python 3.10 or newer", process.stderr)
        self.assertNotIn("unsupported operand type", process.stderr)

    def run_cli(self, *arguments):
        environment = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")
        process = subprocess.run(
            [sys.executable, "-m", "algorithms", *arguments, "--json"],
            cwd=ROOT, text=True, capture_output=True, env=environment, timeout=20,
        )
        return process.returncode, json.loads(process.stdout)

    def test_factor_and_exact_large_string(self):
        code, output = self.run_cli("factor", "100160063", "--method", "rho")
        self.assertEqual(code, 0)
        self.assertEqual(output["status"], "complete")
        self.assertTrue(output["verified_product"])
        n = (1 << 127) - 1
        code, output = self.run_cli("prime", str(n))
        self.assertEqual(output["value"], str(n))
        self.assertEqual(output["status"], "probable")

    def test_budget_and_invalid_input(self):
        code, output = self.run_cli("factor", "91", "--budget", "0")
        self.assertEqual(code, 0)
        self.assertEqual(output["remaining"], ["91"])
        code, output = self.run_cli("split", "91", "--budget", "0")
        self.assertEqual(output["status"], "budget_exhausted")
        code, output = self.run_cli("factor", "0")
        self.assertEqual(code, 2)
        self.assertEqual(output["status"], "invalid_input")

    def test_literal_input_and_local_failure(self):
        code, output = self.run_cli("split", "0x5b", "--method", "trial", "--trial-limit", "5")
        self.assertEqual(code, 0)
        self.assertEqual(output["input"], "91")
        self.assertEqual(output["status"], "not_found")


if __name__ == "__main__":
    unittest.main()
