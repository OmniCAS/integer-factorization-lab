"""Actual child-process checks: exact partitions, interruption and accounting."""
import csv
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import unittest

from benchmarks.protocol import checkpoint, partition
from benchmarks.runner import csv_text, run_one


@unittest.skipUnless(os.name == "posix", "process-group/resource benchmark requires POSIX")
class BenchmarkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = Path(os.environ.get("IFLAB_BENCH_TEST_DIR", Path(__file__).resolve().parents[1] / "benchmarks/playground"))
        cls.base.mkdir(parents=True, exist_ok=True)

    @classmethod
    def tearDownClass(cls):
        try:
            cls.base.rmdir()
        except OSError:
            pass

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="check-", dir=self.base)
        self.directory = Path(self.temporary.name)

    def tearDown(self):
        self.temporary.cleanup()

    def run_mock(self, code, n="8051", seconds=1, cancel=None):
        return run_one(n, "command", directory=self.directory, seconds=seconds, proof_seconds=2,
                       command=[sys.executable, "-u", "-c", code], cancel=cancel)

    def test_real_timeout_keeps_complete_checkpoint_and_reaps_grandchild(self):
        code = '''import json,sys,subprocess,time
s=json.load(sys.stdin)
p=subprocess.Popen([sys.executable,"-c","import time; time.sleep(30)"])
print(json.dumps({"protocol":"iflab-benchmark-v1","type":"phase","descendant_pid":p.pid}),flush=True)
print(json.dumps({"protocol":"iflab-benchmark-v1","type":"checkpoint","input":s["n"],"factors":[{"value":"83","exponent":1,"primality":"prime"}],"remaining":["97"]}),flush=True)
print('{"protocol":',end='',flush=True)
time.sleep(30)
'''
        result = self.run_mock(code, seconds=2)
        self.assertEqual(result["status"], "timeout")
        self.assertEqual(result["factorization_status"], "complete")
        self.assertEqual(result["proven_factor_count"], 2)
        self.assertTrue(result["verified_product"])
        self.assertIsNotNone(result["first_split_seconds"])
        self.assertTrue(result["backend_execution"]["partial_line_discarded"])
        self.assertTrue(result["backend_execution"]["cleanup_complete"])
        self.assertLess(result["total_wall_seconds"], 6)
        records = [json.loads(line) for line in Path(result["backend_execution"]["logs"]["stdout"]).read_text().splitlines() if line.endswith("}")]
        pid = next(item["descendant_pid"] for item in records if "descendant_pid" in item)
        if sys.platform.startswith("linux"):
            self.assertFalse(Path(f"/proc/{pid}").exists(), "grandchild must be reaped, including its zombie")

    def test_invalid_partition_is_rejected_and_prime_label_not_trusted(self):
        with self.assertRaises(ValueError):
            partition("8051", [{"value": "84", "exponent": 1}], ["97"])
        code = '''import json,sys
s=json.load(sys.stdin)
print(json.dumps({"protocol":"iflab-benchmark-v1","type":"checkpoint","input":s["n"],"factors":[{"value":"9","exponent":2,"primality":"prime"}],"remaining":[]}),flush=True)
'''
        result = self.run_mock(code, n="81")
        self.assertEqual(result["proven_factor_count"], 0)
        self.assertEqual(result["remaining"], ["9", "9"])
        self.assertEqual(result["largest_unresolved_bits"], 4)
        self.assertEqual(result["verified_blocks"][0]["primality"], "composite")
        invalid = code.replace('"9"', '"8"')
        result = self.run_mock(invalid, n="81")
        self.assertEqual(result["status"], "protocol_error")
        self.assertEqual(result["remaining"], ["81"])

    def test_python_budget_prime_and_small_control(self):
        result = run_one("8051", "python:rho", directory=self.directory / "budget", seconds=2,
                         proof_seconds=2, parameters={"operations": 1})
        self.assertEqual(result["status"], "budget")
        self.assertEqual(result["remaining"], ["8051"])
        result = run_one("101", "python:trial", directory=self.directory / "prime", seconds=2, proof_seconds=2)
        self.assertEqual(result["factorization_status"], "complete")
        self.assertIsNone(result["first_split_seconds"])
        result = run_one("8051", "python:fermat", directory=self.directory / "small", seconds=2, proof_seconds=2)
        self.assertEqual([entry["value"] for entry in result["factors"]], ["83", "97"])
        self.assertTrue(result["verified_product"])
        if hasattr(os, "sched_getaffinity"):
            limits = result["metadata"][0]["effective_limits"]
            self.assertEqual(len(limits["cpu_affinity"]), 1)
            self.assertEqual(limits["workers"], 1)
        result = run_one(str(2 ** 127 - 1), "python:trial", directory=self.directory / "large-prime", seconds=2, proof_seconds=2)
        library = result["metadata"][0]["versions"]["python_flint"]
        self.assertEqual(result["factorization_status"], "complete" if library else "probable")
        self.assertEqual(result["proven_factor_count"], 1 if library else 0)

    def test_cancel_terminates_real_process(self):
        cancel = threading.Event()
        timer = threading.Timer(0.2, cancel.set)
        timer.start()
        try:
            result = self.run_mock("import json,sys,time; json.load(sys.stdin); time.sleep(30)", seconds=20, cancel=cancel)
        finally:
            timer.cancel()
        self.assertEqual(result["status"], "cancelled")
        self.assertTrue(result["backend_execution"]["cleanup_complete"])
        self.assertIsNone(result["first_split_seconds"])

    def test_csv_retains_large_decimal_and_no_answers_in_request(self):
        n = "9007199254740993"
        code = '''import json,sys
s=json.load(sys.stdin)
assert "factors" not in s and "resume" not in s
n=int(s["n"])
print(json.dumps({"protocol":"iflab-benchmark-v1","type":"checkpoint","input":s["n"],"factors":[{"value":"3","exponent":1}],"remaining":[str(n//3)]}),flush=True)
'''
        result = self.run_mock(code, n=n)
        row = next(csv.DictReader(io.StringIO(csv_text([result]))))
        self.assertEqual(row["n"], n)
        self.assertEqual(result["n"], n)
        self.assertTrue(result["verified_product"])
        self.assertFalse(result["history_factors_injected"])
        self.assertEqual(row["verified_product"], "True")


if __name__ == "__main__":
    unittest.main()
