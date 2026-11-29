import copy
from pathlib import Path
import unittest

from .regev_example import validate_result, verify_source


def recorded_math_fixture():
    return {"input": "15", "parameters": {"classical_test_type": 1},
            "quantum_result": {"basis_squares": ["4", "49"], "total_shots": 32},
            "outputs": {"factors": ["3", "5"], "lattice_vector": [1, -1],
                        "nontrivial_square_root_of_one": "11"}}


class RegevValidationTests(unittest.TestCase):
    def test_actual_unit_bases_and_square_root_witness(self):
        result = validate_result(recorded_math_fixture())
        self.assertEqual(result["basisB"], ["2", "7"])
        self.assertEqual(result["baseGcds"], ["1", "1"])
        self.assertEqual(result["gcdMinus"], "5")
        self.assertEqual(result["gcdPlus"], "3")
        self.assertTrue(result["passed"])

    def test_reject_nonunits_classical_replacement_and_false_witness(self):
        for modify in (lambda x: x["quantum_result"].update(basis_squares=["4", "9"]),
                       lambda x: x["parameters"].update(classical_test_type=3),
                       lambda x: x["outputs"].update(nontrivial_square_root_of_one="1"),
                       lambda x: x["outputs"].update(factors=["1", "15"])):
            fixture = copy.deepcopy(recorded_math_fixture())
            modify(fixture)
            with self.assertRaises(ValueError):
                validate_result(fixture)

    def test_wrong_upstream_is_not_accepted(self):
        with self.assertRaises(ValueError):
            verify_source(Path(__file__).resolve().parent)


if __name__ == "__main__":
    unittest.main()
