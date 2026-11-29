from __future__ import annotations

from dataclasses import replace
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
import unittest

from algorithms import Budget, BudgetExceeded
from algorithms.rsa_messages import recover_small_message, recover_broadcast, recover_common_modulus
from practices._worker import execute
from practices.registry import PracticeCase, get_cases
from practices.runner import run_case, run_cases

ROOT = Path(__file__).resolve().parents[1]


class MessageRecoveryTests(unittest.TestCase):
    def test_small_message_exact_root_and_nonroot(self):
        self.assertEqual(recover_small_message(12345**3, 3, modulus=1000000007*1000000009), 12345)
        self.assertEqual(recover_small_message(0, 3, modulus=77), 0)
        self.assertIsNone(recover_small_message(65, 3, modulus=77))
        with self.assertRaises(ValueError):
            recover_small_message(80, 3, modulus=77)
        with self.assertRaises(ValueError):
            recover_small_message(8, 1)

    def test_broadcast_wraps_each_modulus_but_not_product(self):
        ns, m = [101*113, 107*127, 109*131], 1234
        cs = [pow(m, 3, n) for n in ns]
        self.assertTrue(all(m**3 > n for n in ns))
        self.assertLess(m**3, math.prod(ns))
        self.assertEqual(recover_broadcast(ns, cs, 3), m)
        self.assertIsNone(recover_broadcast([101], [2], 3))

    def test_broadcast_rejects_non_coprime_missing_or_invalid_inputs(self):
        for ns, cs in [([77, 91], [2, 2]), ([], []), ([77], []), ([77], [77])]:
            with self.assertRaises(ValueError):
                recover_broadcast(ns, cs, 3)
        with self.assertRaises(ValueError):
            recover_broadcast([77, 143], [1, 1], 3, max_moduli=1)

    def test_common_modulus_signed_bezout_and_failure_boundaries(self):
        n, m = 101*113, 42
        self.assertEqual(recover_common_modulus(n, 11, 17, pow(m, 11, n), pow(m, 17, n)), m)
        self.assertIsNone(recover_common_modulus(n, 6, 10, pow(m, 6, n), pow(m, 10, n)))
        with self.assertRaises(ValueError):
            recover_common_modulus(n, 11, 17, 0, 0)
        with self.assertRaises(ValueError):
            recover_common_modulus(n, 11, 17, n, 2)

    def test_all_message_paths_observe_work_budget(self):
        calls = [lambda b: recover_small_message(64, 3, budget=b),
                 lambda b: recover_broadcast([77, 221], [8, 8], 3, budget=b),
                 lambda b: recover_common_modulus(11413, 11, 17, 3, 4, budget=b)]
        for call in calls:
            with self.assertRaises(BudgetExceeded):
                call(Budget(0))


class PracticeCasesTests(unittest.TestCase):
    def test_all_builtins_execute_and_independently_validate(self):
        cases = get_cases()
        required = {"trial-small", "rho-small", "fermat-close", "pminus1-smooth", "ecm-stage1", "qs-relations",
                    "perfect-power", "pair-gcd", "batch-gcd", "wiener-small-d", "known-phi",
                    "known-order-multiple", "known-private-exponent", "crt-signature-component",
                    "rsa-exact-root", "rsa-broadcast", "rsa-common-modulus"}
        self.assertTrue(required <= cases.keys())
        for case in cases.values():
            with self.subTest(case=case.id):
                result = execute(case, 1_000_000)
                self.assertEqual(result["status"], "completed", result)
                self.assertTrue(result["validation"]["passed"])
        qs = execute(cases["qs-relations"], 1_000_000)["outputs"]["statistics"]
        self.assertGreater(qs["relations"], 0)
        self.assertGreater(qs["dependencies"], 0)

    def test_no_candidate_budget_exhaustion_and_invalid_candidate_are_distinct(self):
        base = get_cases()["trial-small"]
        no_result = execute(replace(base, parameters={"max_divisor": 3}), 1_000_000)
        self.assertEqual(no_result["status"], "no_result")
        self.assertIsNone(no_result["validation"]["passed"])
        exhausted = execute(base, 0)
        self.assertEqual(exhausted["status"], "budget_exhausted")
        self.assertIsNone(exhausted["validation"]["passed"])
        invalid = replace(base, run=lambda inputs, parameters, seed, budget: {"factor": "2", "cofactor": str(int(inputs["n"])//2)})
        rejected = execute(invalid, 100)
        self.assertEqual(rejected["status"], "validation_failed")
        self.assertFalse(rejected["validation"]["passed"])

    def test_validator_gets_unmodified_original_input(self):
        def mutate(inputs, parameters, seed, budget):
            inputs["values"].append(2)
            return {"length": len(inputs["values"])}
        case = PracticeCase("copy-check", "Copy check", ("test",), "mechanism", {"values": [1]}, {}, 0,
                            "test-only mutation boundary", ("tests/test_practices.py",), mutate,
                            lambda inputs, outputs: {"passed": inputs["values"] == [1] and outputs["length"] == 2, "checks": []})
        self.assertTrue(execute(case, 100)["validation"]["passed"])
        self.assertEqual(case.inputs, {"values": [1]})

    def test_registry_rejects_duplicate_ids_and_path_like_plugin_names(self):
        with self.assertRaises(ValueError):
            get_cases(("practices.cases",))
        with self.assertRaises(ValueError):
            get_cases(("../private.py",))


class PracticeProcessTests(unittest.TestCase):
    def test_real_process_result_and_source_fingerprints_reproduce_outputs(self):
        case = get_cases()["rho-small"]
        a, b = run_case(case), run_case(case)
        for result in (a, b):
            self.assertEqual(result["status"], "completed")
            self.assertEqual(result["exitCode"], 0)
            self.assertTrue(result["validation"]["passed"])
            self.assertGreater(result["timing"]["wallSeconds"], 0)
            self.assertGreaterEqual(result["timing"]["workerCpuSeconds"], 0)
            self.assertNotIn("/Users/", json.dumps(result))
            for evidence in result["sourceEvidence"]:
                self.assertEqual(hashlib.sha256((ROOT/evidence["path"]).read_bytes()).hexdigest(), evidence["sha256"])
        self.assertEqual(a["outputs"], b["outputs"])
        self.assertEqual(a["operationsUsed"], b["operationsUsed"])

    def test_hard_timeout_is_reaped_without_false_success_or_zero_algorithm_time(self):
        # Interpreter startup alone exceeds this deadline; no giant search or
        # uncooperative infinite worker is needed to exercise real termination.
        result = run_case(get_cases()["trial-small"], seconds=0.001)
        self.assertEqual(result["status"], "timeout")
        self.assertIsNone(result["outputs"])
        self.assertIsNone(result["validation"]["passed"])
        self.assertIsNone(result["timing"]["algorithmWallSeconds"])
        self.assertIsNotNone(result["exitCode"])
        self.assertLess(result["timing"]["wallSeconds"], 2)
        for value in (0, -1, float("inf")):
            with self.assertRaises(ValueError):
                run_case(get_cases()["trial-small"], seconds=value)

    def test_serial_schema_preserves_large_integer_strings_and_message_scope(self):
        cases = get_cases()
        result = run_cases([cases["fermat-close"], cases["rsa-common-modulus"]])
        first, message = result["cases"]
        self.assertGreater(int(first["inputs"]["n"]), 2**53)
        self.assertIsInstance(first["inputs"]["n"], str)
        self.assertEqual(message["outputType"], "message")
        self.assertFalse(message["outputs"]["outputIsFactorization"])
        self.assertFalse(message["validation"]["outputIsFactorization"])

    def test_cli_json_is_a_real_case_result(self):
        completed = subprocess.run([sys.executable, "-m", "practices", "--case", "rsa-exact-root", "--seconds", "2", "--json"],
                                   cwd=ROOT, text=True, capture_output=True, timeout=5)
        self.assertEqual(completed.returncode, 0, completed.stderr)
        result = json.loads(completed.stdout)
        self.assertEqual(result["cases"][0]["outputs"]["message"], "12345")


if __name__ == "__main__":
    unittest.main()
