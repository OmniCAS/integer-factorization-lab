/-
Two of the seventeen `ClassicalInputs` of the independent formalization of the randomized paper
(`jhparkerb/integer_factorization@ffa3ee2`, `IntegerFactorization/ClassicalInputs.lean`),
proved from Mathlib:

* C17 `DiscIndexFormula`: `disc(H) = [G : H]² disc(G)` for full lattices `H ⊆ G` of a number field;
* C12 `AbsDiscrPowLe`: `|Δ_F|^{[L:F]} ≤ |Δ_L|` for a subfield `F ⊆ L`.

Consequently `theorem_1_1_of_classical` holds with the remaining fifteen inputs as hypotheses.
-/
import IntegerFactorization.Main

namespace Cogentic

open IntegerFactorization NumberField Matrix

/-- C17 (Marcus, *Number Fields*, Ch. 2, Exercise 27(c)). -/
theorem discIndexFormula : DiscIndexFormula := by
  intro K _ _ b b' hle
  classical
  set P := b.toMatrix b' with hP
  have hvec : b ᵥ* P.map (algebraMap ℚ K) = ⇑b' := by
    funext j
    rw [← b.sum_toMatrix_smul_self b' j]
    simp [Matrix.vecMul, dotProduct, Algebra.smul_def, mul_comm, hP]
  have hdisc : Algebra.discr ℚ b' = P.det ^ 2 * Algebra.discr ℚ b := by
    rw [← Algebra.discr_of_matrix_vecMul, hvec]
  have hidx := AddSubgroup.relIndex_eq_abs_det (Submodule.span ℤ (Set.range b')).toAddSubgroup
    (Submodule.span ℤ (Set.range b)).toAddSubgroup hle b' b
    (by rw [Submodule.span_int_eq_addSubgroupClosure])
    (by rw [Submodule.span_int_eq_addSubgroupClosure])
  rw [hdisc, hidx, sq_abs, Module.Basis.det_apply]

attribute [local instance] FractionRing.liftAlgebra in
/-- C12 (Neukirch, Ch. III, Cor. 2.10): from Mathlib's
`natAbs_discr_eq_absNorm_differentIdeal_mul_natAbs_discr_pow`. -/
theorem absDiscrPowLe : AbsDiscrPowLe := by
  intro L _ _ F
  have hdvd : discr F ^ Module.finrank F L ∣ discr L := by
    rw [← Int.dvd_natAbs,
      natAbs_discr_eq_absNorm_differentIdeal_mul_natAbs_discr_pow F (𝓞 F) L (𝓞 L),
      Nat.cast_mul, Nat.cast_pow, ← Int.mul_sign_self, mul_pow, ← mul_assoc,
      mul_comm _ (discr F ^ _), mul_assoc]
    exact Int.dvd_mul_right _ _
  have hne : discr L ≠ 0 := discr_ne_zero L
  have hle : (discr F ^ Module.finrank F L).natAbs ≤ (discr L).natAbs :=
    Nat.le_of_dvd (Int.natAbs_pos.2 hne) (Int.natAbs_dvd_natAbs.2 hdvd)
  rw [Int.natAbs_pow] at hle
  have : ((discr F).natAbs : ℝ) ^ Module.finrank F L ≤ ((discr L).natAbs : ℝ) := by
    exact_mod_cast hle
  simpa [Nat.cast_natAbs, Int.cast_abs] using this

end Cogentic
