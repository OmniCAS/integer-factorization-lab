from math import cos, pi, sin, sqrt
import unittest

from algorithms import Budget, BudgetExceeded
from algorithms.quantum_toy import (
    SimulationLimit, _Statevector, _inverse_qft, order_finding_distribution, shor_statevector,
)


class QuantumCircuitTests(unittest.TestCase):
    def test_hadamard_twice_preserves_complex_state(self):
        sim = _Statevector(2, Budget(1000))
        expected = [0.5 + 0j, 0.5j, -0.5 + 0j, -0.5j]
        sim.state = expected.copy()
        sim.hadamard(1)
        sim.hadamard(1)
        for actual, value in zip(sim.state, expected):
            self.assertAlmostEqual(abs(actual - value), 0)

    def test_modular_permutation_has_inverse_and_fixes_unused_target(self):
        sim = _Statevector(5, Budget(1000))
        expected = [complex(index, -index) for index in range(32)]
        sim.state = expected.copy()
        sim.controlled_multiply(4, 4, 2, 15)
        self.assertEqual(sim.state[31], expected[31])  # target15 is outside0..14
        sim.controlled_multiply(4, 4, 8, 15)  # 2*8=1 mod15
        self.assertEqual(sim.state, expected)
        with self.assertRaises(ValueError):
            sim.controlled_multiply(4, 4, 3, 15)

    def test_inverse_qft_against_independently_constructed_fourier_states(self):
        for frequency in range(8):
            sim = _Statevector(4, Budget(10000))
            for value in range(8):
                angle = 2 * pi * value * frequency / 8
                sim.state[2 * value + 1] = complex(cos(angle), sin(angle)) / sqrt(8)
            _inverse_qft(sim, 1, 3)
            self.assertAlmostEqual(abs(sim.state[2 * frequency + 1]) ** 2, 1)
            for index, amplitude in enumerate(sim.state):
                if index != 2 * frequency + 1:
                    self.assertLess(abs(amplitude), 1e-12)

    def test_phase_estimation_for_15_has_four_equal_peaks(self):
        result = order_finding_distribution(15, 2)
        self.assertEqual((result.counting_qubits, result.target_qubits), (8, 4))
        for index, probability in enumerate(result.probabilities):
            self.assertAlmostEqual(probability, 0.25 if index in (0, 64, 128, 192) else 0)
        self.assertAlmostEqual(result.state_norm, 1)
        self.assertEqual(result.gates["controlled_modular_multiply"], 8)
        self.assertEqual(result.gates["controlled_phase"], 28)

    def test_non_power_of_two_order_and_factor_recovery(self):
        result = shor_statevector(21, 2, seed=0)
        self.assertEqual(result["status"], "factor_found")
        self.assertIn(int(result["factor"]), (3, 7))
        self.assertEqual(int(result["factor"]) * int(result["cofactor"]), 21)
        self.assertEqual(pow(2, int(result["period_multiple"]), 21), 1)
        self.assertEqual(result["total_qubits"], 15)
        self.assertTrue(result["measurements"])

    def test_seed_reproducibility_and_honest_unsuccessful_shots(self):
        first = shor_statevector(15, seed=0)
        second = shor_statevector(15, seed=0)
        self.assertEqual(first, second)
        # Prime7 still has a valid order-finding circuit; gcds cannot split it.
        failed = shor_statevector(7, seed=0, shots=4)
        self.assertEqual(failed["status"], "no_factor_from_shots")
        self.assertIsNone(failed["factor"])

    def test_size_guard_input_and_budget(self):
        with self.assertRaises(SimulationLimit):
            order_finding_distribution((1 << 1000) + 1)
        with self.assertRaises(BudgetExceeded):
            order_finding_distribution(15, budget=Budget(0))
        for n, base in ((1, 2), (15, 3), (15, 15)):
            with self.assertRaises(ValueError):
                order_finding_distribution(n, base)


if __name__ == "__main__":
    unittest.main()
