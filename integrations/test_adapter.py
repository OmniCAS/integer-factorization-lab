from pathlib import Path
import tempfile
import unittest

from benchmarks.protocol import validate_message
from .adapter import cado_final_factors, cado_parameter_available, parts_checkpoint, refine, yafu_candidate, yafu_seed_argument


class ParserTests(unittest.TestCase):
    def test_yafu_current_uint64_seed_and_random_sentinel(self):
        self.assertEqual(yafu_seed_argument(1), "1")
        self.assertEqual(yafu_seed_argument(2 ** 64 - 1), str(2 ** 64 - 1))
        for value in (0, -1, 2 ** 64, True, "1"):
            with self.assertRaises(ValueError):
                yafu_seed_argument(value)

    def test_yafu_accepts_only_labeled_proper_divisors(self):
        self.assertEqual(yafu_candidate("P2 = 83", 8051), 83)
        self.assertEqual(yafu_candidate("PRP2 = 97", 8051), 97)
        self.assertEqual(yafu_candidate("C2 = 77", 1001), 77)
        for line in ("Using 83 primes", "83", "P4 = 8051", "P3 = 83", "P2 = 89", "P1 = 1", "P2 = 8.3"):
            self.assertIsNone(yafu_candidate(line, 8051), line)

    def test_cado_requires_exact_complete_final_partition(self):
        self.assertEqual(cado_final_factors("83 97", 8051), [83, 97])
        for line in ("8051", "83 89", "1 8051", "factors 83 97", "83.0 97", "83 97 extra"):
            self.assertIsNone(cado_final_factors(line, 8051), line)

    def test_repeated_and_refined_composite_blocks(self):
        n = 3 ** 3 * 7 * 11
        parts, changed = refine([(n, False)], 21)
        self.assertTrue(changed)
        validate_message(parts_checkpoint(str(n), parts), str(n))
        parts, _ = refine(parts, 3)
        parts, _ = refine(parts, 7)
        parts, _ = refine(parts, 11)
        message = parts_checkpoint(str(n), parts)
        validate_message(message, str(n))
        self.assertEqual(message["remaining"], [])
        self.assertEqual(message["factors"], [{"value": "3", "exponent": 3}, {"value": "7", "exponent": 1}, {"value": "11", "exponent": 1}])

    def test_default_parameter_matching(self):
        # TemporaryDirectory explicitly lives under repository integrations,
        # never the global /tmp workspace.
        with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as directory:
            prefix = Path(directory)
            data = prefix / "share/cado-nfs-2.3.0/factor"
            data.mkdir(parents=True)
            (data / "params.c30").write_text("name=c30\n")
            self.assertTrue(cado_parameter_available(prefix, 29))
            self.assertTrue(cado_parameter_available(prefix, 30))
            self.assertFalse(cado_parameter_available(prefix, 432))


if __name__ == "__main__":
    unittest.main()
