from __future__ import annotations

from importlib.util import find_spec
from math import gcd, lcm
import unittest

from algorithms import Budget, BudgetExceeded
from algorithms.roca_toy import generated_subgroup, subgroup_fingerprint, factor_roca_style
from algorithms.roca_practices import CASES
from practices._worker import execute

OPTIONAL = find_spec("sympy") is not None and find_spec("flint") is not None


class RocaGroupTests(unittest.TestCase):
    def test_generator_order_is_not_the_whole_group_exponent(self):
        values = generated_subgroup(30030, 65537)
        self.assertEqual(len(values), 12)
        self.assertEqual(len(set(values)), 12)
        self.assertEqual(pow(65537, len(values), 30030), 1)
        self.assertTrue(all(pow(65537, a, 30030) != 1 for a in range(1, len(values))))
        self.assertEqual(lcm(1, 2, 4, 6, 10, 12), 60)
        self.assertEqual(values, [pow(65537, a, 30030) for a in range(12)])

    def test_fingerprint_is_only_membership_not_a_provenance_or_factor_result(self):
        n = int(CASES[0].inputs["n"])
        fingerprint = subgroup_fingerprint(n)
        self.assertTrue(fingerprint["matches"])
        self.assertEqual(pow(65537, fingerprint["exponent"], 30030), n % 30030)
        self.assertFalse(subgroup_fingerprint(2)["matches"])
        self.assertNotIn("factor", fingerprint)
        self.assertIn("not an Infineon", fingerprint["qualification"])

    def test_guards_and_work_budget(self):
        with self.assertRaises(ValueError):
            generated_subgroup(30030, max_order=11)
        with self.assertRaises(ValueError):
            generated_subgroup(30030, 3)
        with self.assertRaises(BudgetExceeded):
            generated_subgroup(30030, budget=Budget(0))
        with self.assertRaises(ValueError):
            factor_roca_style(77, 30030, 65537, 216)
        with self.assertRaises(ValueError):
            factor_roca_style(1 << 65, 30030, 65537, 216)
        with self.assertRaises(ValueError):
            factor_roca_style(int(CASES[0].inputs["n"]), 30030, 65537, 216, beta=True)


@unittest.skipUnless(OPTIONAL, "ROCA-style lattice toy needs optional SymPy and python-flint")
class RocaLatticeTests(unittest.TestCase):
    def test_actual_lattice_recovery_and_independent_validation(self):
        result = execute(CASES[0], 1_000_000)
        self.assertEqual(result["status"], "completed", result)
        self.assertTrue(result["validation"]["passed"])
        self.assertTrue(result["validation"]["factorizationComplete"])
        output, n = result["outputs"], int(CASES[0].inputs["n"])
        p, q = int(output["factor"]), int(output["cofactor"])
        self.assertEqual(p*q, n)
        statistics = output["statistics"]
        self.assertGreater(statistics["actualLllCalls"], 0)
        self.assertFalse(statistics["rootIntervalEnumerated"])
        self.assertFalse(statistics["expectedFactorSupplied"])
        for attempt in statistics["attempts"]:
            self.assertTrue(attempt["lattice"]["unimodular_transformation_verified"])
            self.assertGreater(attempt["lattice"]["dimension"], 1)
        last = statistics["attempts"][-1]
        self.assertEqual(last["acceptedFactor"], str(p))
        self.assertEqual(30030*int(statistics["recoveredQuotient"])+int(last["residue"]), p)
        self.assertEqual(gcd(n, p), p)

    def test_finite_incorrect_residue_and_root_bounds_do_not_return_false_split(self):
        n = int(CASES[0].inputs["n"])
        statistics = {}
        self.assertIsNone(factor_roca_style(n, 30030, 65537, 216, max_candidates=1, stats=statistics))
        self.assertEqual(statistics["actualLllCalls"], 1)
        self.assertIsNone(statistics["attempts"][0]["acceptedFactor"])
        self.assertIsNone(factor_roca_style(n, 30030, 65537, 1))
        with self.assertRaises(BudgetExceeded):
            factor_roca_style(n, 30030, 65537, 216, budget=Budget(0))


if __name__ == "__main__":
    unittest.main()
