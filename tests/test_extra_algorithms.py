import math
import unittest

from algorithms.class_group import (
    QuadraticForm,
    compose_forms,
    extract_factor_from_ambiguous,
    form_pow,
    reduce_form,
    squfof,
)
from algorithms.frontier_mechanisms import (
    congruence_of_squares_split,
    prefix_interval_feasible,
    prune_factor_prefixes,
    schnorr_cvp_energy,
    search_low_energy_cvp,
)
from algorithms.gnfs_toy import choose_base_m_polynomial, eval_homogeneous, gnfs_toy_demo
from algorithms.pplus1 import lucas_v, williams_p_plus_1
from algorithms.primality_suite import (
    aks_primality,
    pocklington_prove,
    pocklington_verify,
    trial_primality,
)


class ExtraAlgorithmsTests(unittest.TestCase):
    def test_primality_suite(self):
        self.assertTrue(trial_primality(97).is_prime)
        comp = trial_primality(49)
        self.assertFalse(comp.is_prime)
        self.assertEqual(comp.divisor, 7)

        cert = pocklington_prove(97, [(2, 5)])
        self.assertIsNotNone(cert)
        self.assertTrue(pocklington_verify(cert))

        aks_prime = aks_primality(31)
        self.assertTrue(aks_prime.is_prime)
        aks_comp = aks_primality(561)
        self.assertFalse(aks_comp.is_prime)

    def test_williams_p_plus_1(self):
        # V_2520(3) mod 8051 = 1496, gcd(1494, 8051) = 83
        self.assertEqual(lucas_v(2520, 3, 8051), 1496)
        res = williams_p_plus_1(8051, bound_b1=10, parameters=[3])
        self.assertIsNotNone(res.factor)
        self.assertEqual(8051 % res.factor, 0)
        self.assertIn(res.factor, (83, 97))

    def test_class_group_and_squfof(self):
        # N = 21, Delta = -84, ambiguous form (3, 0, 7)
        amb = QuadraticForm(3, 0, 7)
        self.assertEqual(amb.discriminant, -84)
        self.assertEqual(extract_factor_from_ambiguous(amb, 21), 3)
        sq = compose_forms(amb, amb)
        self.assertEqual(reduce_form(sq), QuadraticForm(1, 0, 21))
        self.assertEqual(form_pow(amb, 2), QuadraticForm(1, 0, 21))

        n = 10007 * 10009
        d = squfof(n)
        self.assertIsNotNone(d)
        self.assertTrue(1 < d < n and n % d == 0)

    def test_gnfs_toy_homogeneous_and_demo(self):
        # Verify N = 45113 with f(x) = x^3 + 15x^2 + 29x + 8, m = 31
        coeffs = [8, 29, 15, 1]
        self.assertEqual(eval_homogeneous(coeffs, 31, 1), 45113)
        self.assertEqual(eval_homogeneous(coeffs, -1, 1), -7)
        self.assertEqual(eval_homogeneous(coeffs, -8, 1), 224)

        poly_coeffs, m = choose_base_m_polynomial(45113, degree=3)
        self.assertEqual(eval_homogeneous(poly_coeffs, m, 1), 45113)

        split = gnfs_toy_demo(1649)
        if split is not None:
            p, q = split
            self.assertEqual(p * q, 1649)
            self.assertTrue(1 < p < 1649)

    def test_frontier_mechanisms(self):
        split = congruence_of_squares_split(77, 20, 13)
        self.assertEqual(split, (7, 11))

        energy, bits = search_low_energy_cvp(
            target=[1.0, 1.0],
            b_cl=[0.0, 0.0],
            directions=[[1.0, 0.0], [0.0, 1.0]],
            signs=[1, 1],
        )
        self.assertAlmostEqual(energy, 0.0)
        self.assertEqual(bits, [1, 1])
        self.assertAlmostEqual(
            schnorr_cvp_energy([1.0, 1.0], [0.0, 0.0], [[1.0, 0.0], [0.0, 1.0]], [1, 1], bits),
            0.0,
        )

        # N = 143 = 11 * 13 (4-bit primes)
        self.assertTrue(prefix_interval_feasible(143, 1, 1, 3))
        found = prune_factor_prefixes(143, factor_bits=4)
        self.assertIsNotNone(found)
        self.assertEqual(found[0] * found[1], 143)
        self.assertEqual(math.gcd(found[0], 143), found[0])


if __name__ == "__main__":
    unittest.main()
