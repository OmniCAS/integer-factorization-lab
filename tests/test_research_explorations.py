from fractions import Fraction
import math
import unittest

from algorithms.cogentic_param_audit import (
    PAPER_BASELINE,
    audit_schedule,
    level0_k_sensitivity,
    optimize_margin_preserving,
)
from algorithms.coppersmith_explorer import (
    asymptotic_pruned_limit,
    pruned_sublattice_bound,
    rectangular_y_bound,
    sweep_finite_m,
    x_only_bound,
)


class CogenticParamAuditTests(unittest.TestCase):
    def test_paper_baseline_reproduces_105_anatomy(self):
        base = audit_schedule(PAPER_BASELINE)
        self.assertAlmostEqual(base.delta_g, 1.5)
        self.assertAlmostEqual(base.wcut_margin, 4.0)
        self.assertAlmostEqual(base.u0_alg, 17.0 / 18.0, places=6)
        self.assertAlmostEqual(base.c_cap, 21.0)
        self.assertAlmostEqual(base.recursion_multiplier, 1.0 / (1.0 - 2.0 ** (-1.0 / 3.0)), places=6)
        # 21.0 * 4.847322... = 101.7937..., and with 21.15 slack = 102.52 -> 104 -> 105
        self.assertGreater(base.c_total, 101.7)
        self.assertLess(base.c_total, 101.9)
        self.assertAlmostEqual(base.c_gauss, 54.0)
        self.assertAlmostEqual(base.s_workspace, 36.0)

    def test_margin_preserving_optimization_reduces_constant(self):
        base = audit_schedule(PAPER_BASELINE)
        opt = optimize_margin_preserving()
        self.assertGreaterEqual(opt.delta_g, 1.05 - 1e-9)
        self.assertGreaterEqual(opt.wcut_margin, 3.9 - 1e-9)
        self.assertLessEqual(opt.path_sum, 0.40 + 1e-9)
        self.assertLessEqual(opt.u0_alg, 0.96 + 1e-9)
        self.assertLessEqual(opt.cofactor_exp, 0.10 + 1e-9)
        self.assertGreaterEqual(opt.eq_gap, 4.20 - 1e-9)
        self.assertLess(opt.c_total, 77.0)
        self.assertLess(opt.c_total, base.c_total - 24.0)

    def test_k_way_recursion_crossover_with_gaussian_elimination(self):
        rows = level0_k_sensitivity(PAPER_BASELINE, (2, 4, 8))
        # At k=2 smooth recursion (101.8) dominates Gauss (54); at k=8 Gauss (54) exceeds smooth recursion (42)
        self.assertGreater(rows[0][2], 100.0)
        self.assertLess(rows[2][2], 43.0)
        self.assertAlmostEqual(rows[2][3], 54.0)


class CoppersmithExplorerTests(unittest.TestCase):
    @staticmethod
    def direct_rectangular_score(m, alpha, gamma, t):
        rows = [((m-k)*alpha+k*gamma, Fraction(k+i))
                for k in range(m+1) for i in range(m-k+1)]
        rows += [((m-k)*alpha+(k+j)*gamma, Fraction(k))
                 for k in range(m+1) for j in range(1,t+1)]
        return (m*alpha*len(rows)-sum(a for a,_ in rows))/sum(b for _,b in rows)

    def test_rectangular_search_does_not_stop_at_old_fixed_cutoff(self):
        m, alpha, gamma = 1, Fraction(10), Fraction(1,100)
        result = rectangular_y_bound(m,alpha,gamma)
        self.assertEqual(result.max_t,30)
        self.assertEqual(result.delta_bound,Fraction(30039,3200))
        old_best = max(self.direct_rectangular_score(m,alpha,gamma,t) for t in range(2*m+3))
        self.assertGreater(result.delta_bound,old_best)

    def test_rectangular_matches_independent_explicit_rows_and_first_tie(self):
        for m,alpha,gamma in [(1,Fraction(1),Fraction(1,2)),(3,Fraction(1),Fraction(1,2)),
                              (2,Fraction(2),Fraction(1,10)),(1,Fraction(10),Fraction(1,100)),
                              (1,Fraction(5),Fraction(1))]:
            scores=[self.direct_rectangular_score(m,alpha,gamma,t) for t in range(100)]
            result=rectangular_y_bound(m,alpha,gamma)
            self.assertEqual(result.delta_bound,max(scores))
            self.assertEqual(result.max_t,scores.index(max(scores)))
            self.assertEqual(result.dim,(m+1)*(m+2)//2+(m+1)*result.max_t)

    def test_invalid_parameters_and_interrupted_fixed_point_are_not_results(self):
        for method in [x_only_bound,rectangular_y_bound,pruned_sublattice_bound]:
            for args in [(0,Fraction(1),Fraction(1,2)),(1,Fraction(1),Fraction(0)),
                         (1,Fraction(0),Fraction(1,2))]:
                with self.assertRaises(ValueError):method(*args)
            with self.assertRaises(TypeError):method(1,1.0,Fraction(1,2))
        with self.assertRaises(RuntimeError):pruned_sublattice_bound(3,max_iterations=1)
        self.assertEqual(pruned_sublattice_bound(3,max_iterations=2).delta_bound,Fraction(6,23))

    def test_m3_exact_11_dim_sublattice(self):
        x3 = x_only_bound(3)
        r3 = rectangular_y_bound(3)
        p3 = pruned_sublattice_bound(3)
        self.assertEqual(x3.delta_bound, Fraction(1, 4))
        self.assertEqual(r3.delta_bound, Fraction(1, 4))
        self.assertEqual(p3.dim, 11)
        self.assertEqual(p3.y_rows, 1)
        self.assertEqual(p3.delta_bound, Fraction(6, 23))

    def test_pruned_beats_rectangular_and_approaches_closed_form(self):
        # At m=5, pruned uses smaller dimension (25 vs 27) and achieves a strictly higher bound
        r5 = rectangular_y_bound(5)
        p5 = pruned_sublattice_bound(5)
        self.assertLess(p5.dim, r5.dim)
        self.assertGreater(p5.delta_bound, r5.delta_bound)

        # At m=40, pruned converges toward 1 - 1/sqrt(2) > (7 - 2*sqrt(7))/6
        r40 = rectangular_y_bound(40)
        p40 = pruned_sublattice_bound(40)
        rect_lim = (7.0 - 2.0 * math.sqrt(7.0)) / 6.0
        pruned_lim = asymptotic_pruned_limit(1.0, 0.5)
        self.assertLess(float(r40.delta_bound), rect_lim)
        self.assertGreater(float(p40.delta_bound), rect_lim)
        self.assertLess(float(p40.delta_bound), pruned_lim)

    def test_general_alpha_gamma_limits(self):
        for alpha,gamma in [(1,4),(0,1),(1,0),(float('nan'),1),(float('inf'),1)]:
            with self.assertRaises(ValueError):asymptotic_pruned_limit(alpha,gamma)
        for alpha, gamma in [
            (Fraction(3, 4), Fraction(1, 2)),
            (Fraction(1), Fraction(3, 5)),
            (Fraction(1), Fraction(2, 3)),
            (Fraction(1), Fraction(3, 4)),
        ]:
            p = pruned_sublattice_bound(40, alpha, gamma)
            lim = asymptotic_pruned_limit(float(alpha), float(gamma))
            self.assertLess(float(p.delta_bound), lim)
            self.assertGreater(float(p.delta_bound), lim - 0.005)
        self.assertEqual(len(sweep_finite_m((1, 3, 5))), 3)


if __name__ == "__main__":
    unittest.main()
