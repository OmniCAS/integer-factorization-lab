/-
Proof of Lemma 3.1(3) of the deterministic paper (compatible multiquadratic square roots, §3,
pp. 14–15). Natural-language proof: `reports/proofs.md` §3.
-/
import CogenticLean.Defs.SqrtRoots
import CogenticLean.SplitTest

namespace Cogentic

noncomputable section

open Finset

/-! ### Products over sub- and symmetric differences -/

theorem prod_mul_prod_eq_symmDiff {ι M : Type*} [DecidableEq ι] [CommMonoid M] (f : ι → M)
    (A B : Finset ι) :
    (∏ i ∈ A, f i) * ∏ i ∈ B, f i = (∏ i ∈ symmDiff A B, f i) * (∏ i ∈ A ∩ B, f i) ^ 2 := by
  have hA : (∏ i ∈ A \ B, f i) * ∏ i ∈ A ∩ B, f i = ∏ i ∈ A, f i := by
    rw [← Finset.sdiff_inter_self_left, Finset.prod_sdiff Finset.inter_subset_left]
  have hB : (∏ i ∈ B \ A, f i) * ∏ i ∈ A ∩ B, f i = ∏ i ∈ B, f i := by
    rw [Finset.inter_comm, ← Finset.sdiff_inter_self_left, Finset.prod_sdiff Finset.inter_subset_left]
  have hS : ∏ i ∈ symmDiff A B, f i = (∏ i ∈ A \ B, f i) * ∏ i ∈ B \ A, f i := by
    rw [symmDiff_def, Finset.sup_eq_union, Finset.prod_union disjoint_sdiff_sdiff]
  rw [← hA, ← hB, hS, sq]; ac_rfl

theorem sum_add_sum_eq_symmDiff {ι : Type*} [DecidableEq ι] (f : ι → ℕ) (A B : Finset ι) :
    (∑ i ∈ A, f i) + ∑ i ∈ B, f i = (∑ i ∈ symmDiff A B, f i) + 2 * ∑ i ∈ A ∩ B, f i := by
  have hA : (∑ i ∈ A \ B, f i) + ∑ i ∈ A ∩ B, f i = ∑ i ∈ A, f i := by
    rw [← Finset.sdiff_inter_self_left, Finset.sum_sdiff Finset.inter_subset_left]
  have hB : (∑ i ∈ B \ A, f i) + ∑ i ∈ A ∩ B, f i = ∑ i ∈ B, f i := by
    rw [Finset.inter_comm, ← Finset.sdiff_inter_self_left, Finset.sum_sdiff Finset.inter_subset_left]
  have hS : ∑ i ∈ symmDiff A B, f i = (∑ i ∈ A \ B, f i) + ∑ i ∈ B \ A, f i := by
    rw [symmDiff_def, Finset.sup_eq_union, Finset.sum_union disjoint_sdiff_sdiff]
  rw [← hA, ← hB, hS]; ring

/-! ### The base numbers `q_j` -/

section Base

variable {K : ℕ}

theorem nth_prime_injective : Function.Injective (Nat.nth Nat.Prime) :=
  Nat.nth_injective Nat.infinite_setOf_prime

/-- `|q_j|`: `1` for `j = 0`, the `j`-th prime otherwise. -/
noncomputable def absQ (j : Fin (K + 1)) : ℕ := if (j : ℕ) = 0 then 1 else Nat.nth Nat.Prime ((j : ℕ) - 1)

theorem baseQ_eq (j : Fin (K + 1)) : baseQ K j = (if (j : ℕ) = 0 then -1 else 1) * (absQ j : ℤ) := by
  unfold baseQ absQ; split_ifs <;> simp

theorem natAbs_baseQ (j : Fin (K + 1)) : (baseQ K j).natAbs = absQ j := by
  unfold baseQ absQ; split_ifs <;> simp

theorem absQ_prime {j : Fin (K + 1)} (hj : (j : ℕ) ≠ 0) : (absQ j).Prime := by
  unfold absQ; rw [if_neg hj]; exact Nat.prime_nth_prime _

theorem absQ_pos (j : Fin (K + 1)) : 0 < absQ j := by
  unfold absQ; split_ifs
  · norm_num
  · exact (Nat.prime_nth_prime _).pos

theorem absQ_inj {i j : Fin (K + 1)} (hi : (i : ℕ) ≠ 0) (hj : (j : ℕ) ≠ 0) (h : absQ i = absQ j) :
    i = j := by
  unfold absQ at h; rw [if_neg hi, if_neg hj] at h
  have := nth_prime_injective h
  ext; omega

/-- `Q(S) = ∏_{j ∈ S} q_j`. -/
def Qp (S : Finset (Fin (K + 1))) : ℤ := ∏ j ∈ S, baseQ K j

theorem natAbs_Qp (S : Finset (Fin (K + 1))) : (Qp S).natAbs = ∏ j ∈ S, absQ j := by
  unfold Qp; rw [Int.natAbs_prod]; simp [natAbs_baseQ]

theorem prod_absQ_pos (S : Finset (Fin (K + 1))) : 0 < ∏ j ∈ S, absQ j :=
  Finset.prod_pos fun j _ => absQ_pos j

theorem Qp_ne_zero (S : Finset (Fin (K + 1))) : Qp S ≠ 0 := by
  rw [← Int.natAbs_ne_zero, natAbs_Qp]; exact (prod_absQ_pos S).ne'

theorem baseQ_pos {j : Fin (K + 1)} (hj : (j : ℕ) ≠ 0) : 0 < baseQ K j := by
  unfold baseQ; rw [if_neg hj]; exact_mod_cast (Nat.prime_nth_prime _).pos

theorem baseQ_zero : baseQ K 0 = -1 := by unfold baseQ; simp

theorem Qp_pos {S : Finset (Fin (K + 1))} (h0 : (0 : Fin (K + 1)) ∉ S) : 0 < Qp S := by
  unfold Qp
  apply Finset.prod_pos
  intro j hj
  apply baseQ_pos
  intro hj0
  exact h0 (by rwa [show j = 0 from Fin.ext hj0] at hj)

/-- `Q(S) < 0` exactly when `0 ∈ S`. -/
theorem Qp_neg_iff (S : Finset (Fin (K + 1))) : Qp S < 0 ↔ (0 : Fin (K + 1)) ∈ S := by
  by_cases h0 : (0 : Fin (K + 1)) ∈ S
  · simp only [h0, iff_true]
    have : Qp S = baseQ K 0 * Qp (S.erase 0) := by
      unfold Qp; rw [Finset.mul_prod_erase _ _ h0]
    rw [this, baseQ_zero, neg_one_mul, neg_neg_iff_pos]
    exact Qp_pos (Finset.notMem_erase 0 S)
  · simp only [h0, iff_false, not_lt]
    exact (Qp_pos h0).le

/-- The primes `absQ j`, `j ∈ S`, are pairwise coprime (and `absQ 0 = 1`), so disjoint index sets
give coprime products. -/
theorem coprime_prod_absQ {A B : Finset (Fin (K + 1))} (h : Disjoint A B) :
    Nat.Coprime (∏ j ∈ A, absQ j) (∏ j ∈ B, absQ j) := by
  apply Nat.Coprime.prod_left; intro i hi
  apply Nat.Coprime.prod_right; intro j hj
  have hij : i ≠ j := fun hij => Finset.disjoint_left.1 h hi (hij ▸ hj)
  by_cases hi0 : (i : ℕ) = 0
  · unfold absQ; rw [if_pos hi0]; exact Nat.coprime_one_left _
  by_cases hj0 : (j : ℕ) = 0
  · unfold absQ; rw [if_pos hj0]; exact Nat.coprime_one_right _
  exact (Nat.coprime_primes (absQ_prime hi0) (absQ_prime hj0)).2 fun e => hij (absQ_inj hi0 hj0 e)

theorem gcd_Qp (A B : Finset (Fin (K + 1))) :
    Int.gcd (Qp A) (Qp B) = ∏ j ∈ A ∩ B, absQ j := by
  rw [Int.gcd, natAbs_Qp, natAbs_Qp]
  have hA : (∏ j ∈ A ∩ B, absQ j) * ∏ j ∈ A \ B, absQ j = ∏ j ∈ A, absQ j := by
    rw [mul_comm, ← Finset.sdiff_inter_self_left, Finset.prod_sdiff Finset.inter_subset_left]
  have hB : (∏ j ∈ B ∩ A, absQ j) * ∏ j ∈ B \ A, absQ j = ∏ j ∈ B, absQ j := by
    rw [mul_comm, ← Finset.sdiff_inter_self_left, Finset.prod_sdiff Finset.inter_subset_left]
  rw [Finset.inter_comm B A] at hB
  rw [← hA, ← hB, Nat.gcd_mul_left, Nat.Coprime.gcd_eq_one (coprime_prod_absQ disjoint_sdiff_sdiff),
    mul_one]

theorem squarefree_prod_absQ (S : Finset (Fin (K + 1))) : Squarefree (∏ j ∈ S, absQ j) := by
  induction S using Finset.induction_on with
  | empty => simp
  | insert a S ha ih =>
    rw [Finset.prod_insert ha, Nat.squarefree_mul_iff]
    refine ⟨?_, ?_, ih⟩
    · have := coprime_prod_absQ (A := {a}) (B := S) (Finset.disjoint_singleton_left.2 ha)
      simpa using this
    · by_cases ha0 : (a : ℕ) = 0
      · unfold absQ; rw [if_pos ha0]; exact squarefree_one
      · exact (absQ_prime ha0).squarefree

theorem Qp_injective {A B : Finset (Fin (K + 1))} (h : Qp A = Qp B) : A = B := by
  have h0 : ((0 : Fin (K + 1)) ∈ A ↔ (0 : Fin (K + 1)) ∈ B) := by
    rw [← Qp_neg_iff, ← Qp_neg_iff, h]
  have hP : ∏ j ∈ A, absQ j = ∏ j ∈ B, absQ j := by rw [← natAbs_Qp, ← natAbs_Qp, h]
  have key : ∀ {X Y : Finset (Fin (K + 1))}, ∏ j ∈ X, absQ j = ∏ j ∈ Y, absQ j →
      ∀ j ∈ X, (j : ℕ) ≠ 0 → j ∈ Y := by
    intro X Y hXY j hj hj0
    have hdvd : absQ j ∣ ∏ i ∈ Y, absQ i := hXY ▸ Finset.dvd_prod_of_mem _ hj
    obtain ⟨i, hi, hji⟩ := (Prime.dvd_finsetProd_iff (absQ_prime hj0).prime _).1 hdvd
    by_cases hi0 : (i : ℕ) = 0
    · have hi1 : absQ i = 1 := by unfold absQ; rw [if_pos hi0]
      rw [hi1] at hji
      exact absurd (Nat.le_of_dvd one_pos hji) (by have := (absQ_prime hj0).two_le; omega)
    · have := (Nat.prime_dvd_prime_iff_eq (absQ_prime hj0) (absQ_prime hi0)).1 hji
      rwa [absQ_inj hj0 hi0 this]
  ext j
  by_cases hj0 : (j : ℕ) = 0
  · have : j = 0 := Fin.ext hj0
    subst this; exact h0
  · exact ⟨fun hj => key hP j hj hj0, fun hj => key hP.symm j hj hj0⟩

theorem prod_absQ_univ : ∏ j : Fin (K + 1), absQ j = ∏ j ∈ range K, Nat.nth Nat.Prime j := by
  rw [Fin.prod_univ_succ]
  have h0 : absQ (0 : Fin (K + 1)) = 1 := by simp [absQ]
  have hs : ∀ i : Fin K, absQ i.succ = Nat.nth Nat.Prime i := by intro i; simp [absQ]
  rw [h0, one_mul, Finset.prod_congr rfl (fun i _ => hs i)]
  exact Fin.prod_univ_eq_prod_range (fun i => Nat.nth Nat.Prime i) K

theorem Qp_dvd_primorialK (S : Finset (Fin (K + 1))) : Qp S ∣ primorialK K := by
  rw [← Int.natAbs_dvd_natAbs, natAbs_Qp]
  have : (primorialK K).natAbs = ∏ j ∈ range K, Nat.nth Nat.Prime j := by
    unfold primorialK; rw [Int.natAbs_prod]; simp
  rw [this, ← prod_absQ_univ]
  exact Finset.prod_dvd_prod_of_subset _ _ _ (Finset.subset_univ S)

end Base

/-! ### `d_ℓ` as a product over an index set -/

section Formulas

variable {K : ℕ} (jstar : Fin (K + 1)) (m : Fin (K + 1) → ℕ)

/-- The index set of `d_ℓ`: `{i_r : ℓ_r = 1}`, plus `j*` when `ε(ℓ) = 1`. -/
def Sidx (ℓ : Finset (Fin K)) : Finset (Fin (K + 1)) :=
  ℓ.map jstar.succAboveEmb ∪ (if wt jstar m ℓ % 2 = 1 then {jstar} else ∅)

theorem jstar_not_mem_map (ℓ : Finset (Fin K)) : jstar ∉ ℓ.map jstar.succAboveEmb := by
  simp only [Finset.mem_map, Fin.succAboveEmb_apply, not_exists, not_and]
  intro r _ h; exact Fin.succAbove_ne jstar r h

theorem dEll_eq_Qp (ℓ : Finset (Fin K)) : dEll jstar m ℓ = Qp (Sidx jstar m ℓ) := by
  unfold dEll Qp Sidx
  have hd := jstar_not_mem_map jstar ℓ
  have hmod : wt jstar m ℓ % 2 = 0 ∨ wt jstar m ℓ % 2 = 1 := Nat.mod_two_eq_zero_or_one _
  rcases hmod with h | h
  · rw [h, if_neg (by norm_num), Finset.union_empty, Finset.prod_map, pow_zero, one_mul]; rfl
  · rw [h, if_pos rfl, Finset.prod_union (Finset.disjoint_singleton_right.2 hd),
      Finset.prod_singleton, Finset.prod_map, pow_one, mul_comm]; rfl

theorem mem_Sidx_jstar (ℓ : Finset (Fin K)) :
    jstar ∈ Sidx jstar m ℓ ↔ wt jstar m ℓ % 2 = 1 := by
  unfold Sidx
  rw [Finset.mem_union]
  have := jstar_not_mem_map jstar ℓ
  split_ifs with h <;> simp_all

theorem mem_Sidx_succAbove (ℓ : Finset (Fin K)) (r : Fin K) :
    jstar.succAbove r ∈ Sidx jstar m ℓ ↔ r ∈ ℓ := by
  unfold Sidx
  have hm : jstar.succAbove r ∈ ℓ.map jstar.succAboveEmb ↔ r ∈ ℓ := Finset.mem_map' jstar.succAboveEmb
  rw [Finset.mem_union, hm]
  have : jstar.succAbove r ∉ (if wt jstar m ℓ % 2 = 1 then {jstar} else ∅ : Finset (Fin (K + 1))) := by
    split_ifs <;> simp [Fin.succAbove_ne]
  constructor
  · rintro (h | h)
    · exact h
    · exact absurd h this
  · intro h; exact Or.inl h

theorem Sidx_symmDiff (ℓ₁ ℓ₂ : Finset (Fin K)) :
    Sidx jstar m (symmDiff ℓ₁ ℓ₂) = symmDiff (Sidx jstar m ℓ₁) (Sidx jstar m ℓ₂) := by
  have hw := sum_add_sum_eq_symmDiff (delta jstar m) ℓ₁ ℓ₂
  ext x
  by_cases hx : x = jstar
  · subst hx
    rw [Finset.mem_symmDiff, mem_Sidx_jstar, mem_Sidx_jstar, mem_Sidx_jstar]
    unfold wt
    omega
  · obtain ⟨r, rfl⟩ := Fin.exists_succAbove_eq hx
    rw [Finset.mem_symmDiff, mem_Sidx_succAbove, mem_Sidx_succAbove, mem_Sidx_succAbove,
      Finset.mem_symmDiff]

theorem Sidx_inter (ℓ₁ ℓ₂ : Finset (Fin K)) :
    Sidx jstar m ℓ₁ ∩ Sidx jstar m ℓ₂ = (ℓ₁ ∩ ℓ₂).map jstar.succAboveEmb ∪
      (if wt jstar m ℓ₁ % 2 = 1 ∧ wt jstar m ℓ₂ % 2 = 1 then {jstar} else ∅) := by
  have hd := jstar_not_mem_map jstar (ℓ₁ ∩ ℓ₂)
  ext x
  by_cases hx : x = jstar
  · subst hx
    rw [Finset.mem_inter, mem_Sidx_jstar, mem_Sidx_jstar, Finset.mem_union]
    split_ifs with h <;> simp_all
  · obtain ⟨r, rfl⟩ := Fin.exists_succAbove_eq hx
    have hm : jstar.succAbove r ∈ (ℓ₁ ∩ ℓ₂).map jstar.succAboveEmb ↔ r ∈ ℓ₁ ∩ ℓ₂ :=
      Finset.mem_map' jstar.succAboveEmb
    rw [Finset.mem_inter, mem_Sidx_succAbove, mem_Sidx_succAbove, Finset.mem_union, hm,
      Finset.mem_inter]
    have : jstar.succAbove r ∉ (if wt jstar m ℓ₁ % 2 = 1 ∧ wt jstar m ℓ₂ % 2 = 1 then {jstar}
        else ∅ : Finset (Fin (K + 1))) := by
      split_ifs <;> simp [Fin.succAbove_ne]
    tauto

end Formulas

/-! ### The integer claims of Lemma 3.1(3) -/

section IntegerClaims

variable {K : ℕ} (jstar : Fin (K + 1)) (m : Fin (K + 1) → ℕ)

theorem dEll_ne_one {ℓ : Finset (Fin K)} (hℓ : ℓ.Nonempty) : dEll jstar m ℓ ≠ 1 := by
  rw [dEll_eq_Qp]
  intro h1
  obtain ⟨r, hr⟩ := hℓ
  have hmem : jstar.succAbove r ∈ Sidx jstar m ℓ := (mem_Sidx_succAbove jstar m ℓ r).2 hr
  have hne : (jstar.succAbove r : ℕ) ≠ 0 ∨ (jstar.succAbove r : ℕ) = 0 := by omega
  have hP : ∏ j ∈ Sidx jstar m ℓ, absQ j = 1 := by rw [← natAbs_Qp, h1]; rfl
  have hneg := (Qp_neg_iff (Sidx jstar m ℓ)).not.1 (by rw [h1]; norm_num)
  rcases hne with h | h
  · have : absQ (jstar.succAbove r) ∣ 1 := hP ▸ Finset.dvd_prod_of_mem _ hmem
    have := (absQ_prime h).one_lt
    have := Nat.le_of_dvd one_pos ‹_›
    omega
  · exact hneg (by rwa [show jstar.succAbove r = 0 from Fin.ext h] at hmem)

theorem dEll_squarefree (ℓ : Finset (Fin K)) : Squarefree (dEll jstar m ℓ) := by
  rw [dEll_eq_Qp, ← Int.squarefree_natAbs, natAbs_Qp]; exact squarefree_prod_absQ _

theorem dEll_dvd (ℓ : Finset (Fin K)) : dEll jstar m ℓ ∣ primorialK K := by
  rw [dEll_eq_Qp]; exact Qp_dvd_primorialK _

theorem dEll_injective {ℓ₁ ℓ₂ : Finset (Fin K)} (h : dEll jstar m ℓ₁ = dEll jstar m ℓ₂) :
    ℓ₁ = ℓ₂ := by
  rw [dEll_eq_Qp, dEll_eq_Qp] at h
  have hS := Qp_injective h
  ext r
  have key : ∀ ℓ : Finset (Fin K), r ∈ ℓ ↔ jstar.succAbove r ∈ Sidx jstar m ℓ :=
    fun ℓ => (mem_Sidx_succAbove jstar m ℓ r).symm
  rw [key ℓ₁, key ℓ₂, hS]

theorem prod_dBase (ℓ : Finset (Fin K)) :
    ∏ r ∈ ℓ, dBase jstar m r =
      dEll jstar m ℓ * ((baseQ K jstar).natAbs ^ (wt jstar m ℓ / 2) : ℕ) ^ 2 := by
  unfold dBase dEll
  rw [Finset.prod_mul_distrib, Finset.prod_pow_eq_pow_sum]
  have hw : (∑ r ∈ ℓ, delta jstar m r) = wt jstar m ℓ := rfl
  rw [hw]
  have hsq : (((baseQ K jstar).natAbs ^ (wt jstar m ℓ / 2) : ℕ) : ℤ) ^ 2 =
      baseQ K jstar ^ (2 * (wt jstar m ℓ / 2)) := by
    push_cast
    rw [← pow_mul, mul_comm (wt jstar m ℓ / 2) 2, pow_mul, sq_abs, ← pow_mul]
  rw [hsq]
  conv_lhs => rw [← Nat.mod_add_div (wt jstar m ℓ) 2, pow_add]
  ring

/-- Lemma 3.1(3), first bullet: `m_ℓ ∣ P_K^K`. -/
theorem mEll_dvd (ℓ : Finset (Fin K)) :
    (((baseQ K jstar).natAbs ^ (wt jstar m ℓ / 2) : ℕ) : ℤ) ∣ primorialK K ^ K := by
  have h1 : |baseQ K jstar| ∣ primorialK K := by
    have := Qp_dvd_primorialK (K := K) {jstar}
    unfold Qp at this; rw [Finset.prod_singleton] at this
    exact (abs_dvd _ _).2 this
  have hk : wt jstar m ℓ / 2 ≤ K := by
    have : wt jstar m ℓ ≤ ℓ.card := by
      unfold wt delta
      calc ∑ r ∈ ℓ, m (jstar.succAbove r) % 2 ≤ ∑ _r ∈ ℓ, 1 :=
            Finset.sum_le_sum fun r _ => Nat.le_of_lt_succ (Nat.mod_lt _ (by norm_num))
        _ = ℓ.card := by simp
    have : ℓ.card ≤ K := by simpa using Finset.card_le_univ ℓ
    omega
  push_cast
  exact (pow_dvd_pow_of_dvd h1 _).trans (pow_dvd_pow _ hk)

theorem dEll_symmDiff (ℓ₁ ℓ₂ : Finset (Fin K)) :
    dEll jstar m (symmDiff ℓ₁ ℓ₂) =
      dEll jstar m ℓ₁ * dEll jstar m ℓ₂ / (Int.gcd (dEll jstar m ℓ₁) (dEll jstar m ℓ₂) : ℤ) ^ 2 := by
  rw [dEll_eq_Qp, dEll_eq_Qp, dEll_eq_Qp, Sidx_symmDiff, gcd_Qp]
  have e1 : Qp (Sidx jstar m ℓ₁) * Qp (Sidx jstar m ℓ₂) =
      Qp (symmDiff (Sidx jstar m ℓ₁) (Sidx jstar m ℓ₂)) *
        Qp (Sidx jstar m ℓ₁ ∩ Sidx jstar m ℓ₂) ^ 2 :=
    prod_mul_prod_eq_symmDiff _ _ _
  have e2 : ((∏ j ∈ Sidx jstar m ℓ₁ ∩ Sidx jstar m ℓ₂, absQ j : ℕ) : ℤ) ^ 2 =
      Qp (Sidx jstar m ℓ₁ ∩ Sidx jstar m ℓ₂) ^ 2 := by
    rw [← natAbs_Qp, Int.natAbs_sq]
  rw [e1, e2, Int.mul_ediv_cancel _ (pow_ne_zero 2 (Qp_ne_zero _))]

/-- `η₁₂ = Q(S_{ℓ₁} ∩ S_{ℓ₂})`. -/
theorem eta_eq (ℓ₁ ℓ₂ : Finset (Fin K)) :
    eta (dEll jstar m ℓ₁) (dEll jstar m ℓ₂) = Qp (Sidx jstar m ℓ₁ ∩ Sidx jstar m ℓ₂) := by
  rw [dEll_eq_Qp, dEll_eq_Qp]
  unfold eta
  rw [gcd_Qp]
  set I := Sidx jstar m ℓ₁ ∩ Sidx jstar m ℓ₂ with hI
  have habs : ((∏ j ∈ I, absQ j : ℕ) : ℤ) = |Qp I| := by
    rw [← natAbs_Qp, Int.natCast_natAbs]
  by_cases h : Qp (Sidx jstar m ℓ₁) < 0 ∧ Qp (Sidx jstar m ℓ₂) < 0
  · rw [if_pos h, habs]
    have : Qp I < 0 := (Qp_neg_iff I).2
      (Finset.mem_inter.2 ⟨(Qp_neg_iff _).1 h.1, (Qp_neg_iff _).1 h.2⟩)
    rw [abs_of_neg this, neg_neg]
  · rw [if_neg h, habs]
    have : 0 ≤ Qp I := by
      by_contra hc
      rw [not_le] at hc
      obtain ⟨a, b⟩ := Finset.mem_inter.1 ((Qp_neg_iff I).1 hc)
      exact h ⟨(Qp_neg_iff _).2 a, (Qp_neg_iff _).2 b⟩
    rw [abs_of_nonneg this]

end IntegerClaims

/-! ### The modular claims of Lemma 3.1(3) -/

section Modular

variable {K N M : ℕ} (jstar : Fin (K + 1)) (m : Fin (K + 1) → ℕ) (ζ rs : ℕ)

/-- The hypotheses on `(ζ, r*, m_j)` that the procedure guarantees: every `q_j` is a unit mod `N`,
`q_j^{u_odd} ≡ ζ^{m_j}`, `q_{j*}^{u_odd} ≡ ζ`, `ζ^{2^{r*}} ≡ 1`. -/
structure RootData (N M : ℕ) (K : ℕ) (jstar : Fin (K + 1)) (m : Fin (K + 1) → ℕ) (ζ rs : ℕ) :
    Prop where
  unit : ∀ j, IsUnit (baseQ K j : ZMod N)
  pow_m : ∀ j, (baseQ K j : ZMod N) ^ oddPart M = (ζ : ZMod N) ^ m j
  pow_star : (baseQ K jstar : ZMod N) ^ oddPart M = (ζ : ZMod N)
  zeta_pow : (ζ : ZMod N) ^ 2 ^ rs = 1
  odd : Odd (oddPart M)

variable {jstar m ζ rs}

theorem sBase_sq (h : RootData N M K jstar m ζ rs) (r : Fin K) :
    sBase jstar m N M ζ rs r ^ 2 = (dBase jstar m r : ZMod N) := by
  unfold sBase
  set u := oddPart M
  set D := (dBase jstar m r : ZMod N)
  set mi := m (jstar.succAbove r)
  set δ := delta jstar m r
  have hu : 2 * ((u + 1) / 2) = u + 1 := by
    obtain ⟨t, ht⟩ := h.odd; omega
  have hmd : 2 * ((mi + δ) / 2) = mi + δ := by
    have : δ = mi % 2 := rfl
    omega
  have hDu : D ^ u = (ζ : ZMod N) ^ (δ + mi) := by
    simp only [D, dBase]
    push_cast
    rw [mul_pow, ← pow_mul, mul_comm δ u, pow_mul, h.pow_star, h.pow_m, pow_add]
  calc (D ^ ((u + 1) / 2) * ((ζ : ZMod N) ^ (2 ^ rs - 1)) ^ ((mi + δ) / 2)) ^ 2
      = D ^ (2 * ((u + 1) / 2)) * ((ζ : ZMod N) ^ (2 ^ rs - 1)) ^ (2 * ((mi + δ) / 2)) := by
        rw [mul_pow, ← pow_mul, ← pow_mul, mul_comm ((u + 1) / 2), mul_comm ((mi + δ) / 2)]
    _ = D * (ζ : ZMod N) ^ (δ + mi) * ((ζ : ZMod N) ^ (2 ^ rs - 1)) ^ (mi + δ) := by
        rw [hu, hmd, pow_succ, hDu]; ring
    _ = D * ((ζ : ZMod N) ^ 2 ^ rs) ^ (mi + δ) := by
        rw [mul_assoc, ← pow_mul, ← pow_add, ← pow_mul]
        congr 2
        have : 1 ≤ 2 ^ rs := Nat.one_le_two_pow
        rw [add_comm δ mi, Nat.sub_mul, one_mul, mul_comm (2 ^ rs) (mi + δ)]
        have : mi + δ ≤ (mi + δ) * 2 ^ rs := Nat.le_mul_of_pos_right _ (by positivity)
        omega
    _ = D := by rw [h.zeta_pow, one_pow, mul_one]

theorem dBase_unit (h : RootData N M K jstar m ζ rs) (r : Fin K) :
    IsUnit (dBase jstar m r : ZMod N) := by
  unfold dBase; push_cast
  exact ((h.unit jstar).pow _).mul (h.unit _)

theorem Qp_unit (h : RootData N M K jstar m ζ rs) (S : Finset (Fin (K + 1))) :
    IsUnit (Qp S : ZMod N) := by
  unfold Qp; push_cast
  exact IsUnit.prod_iff.2 fun j _ => h.unit j

/-- `s_ℓ · q_{j*}^{k(ℓ)} = ∏_{ℓ_r = 1} s^{(r)}`. -/
theorem sEll_mul_pow (h : RootData N M K jstar m ζ rs) (ℓ : Finset (Fin K)) :
    sEll jstar m N M ζ rs ℓ * (baseQ K jstar : ZMod N) ^ (wt jstar m ℓ / 2) =
      ∏ r ∈ ℓ, sBase jstar m N M ζ rs r := by
  unfold sEll
  rw [mul_comm, ← mul_assoc, ← mul_pow, ZMod.mul_inv_of_unit _ (h.unit jstar), one_pow, one_mul]

theorem prod_sBase_sq (h : RootData N M K jstar m ζ rs) (ℓ : Finset (Fin K)) :
    (∏ r ∈ ℓ, sBase jstar m N M ζ rs r) ^ 2 = ((∏ r ∈ ℓ, dBase jstar m r : ℤ) : ZMod N) := by
  rw [← Finset.prod_pow, Int.cast_prod]
  exact Finset.prod_congr rfl fun r _ => sBase_sq h r

/-- Lemma 3.1(3)(b): `s_ℓ² ≡ d_ℓ (mod N)` and `s_ℓ` is a unit. -/
theorem sEll_sq (h : RootData N M K jstar m ζ rs) (ℓ : Finset (Fin K)) :
    sEll jstar m N M ζ rs ℓ ^ 2 = (dEll jstar m ℓ : ZMod N) ∧ IsUnit (sEll jstar m N M ζ rs ℓ) := by
  have hq := h.unit jstar
  have h1 : (sEll jstar m N M ζ rs ℓ * (baseQ K jstar : ZMod N) ^ (wt jstar m ℓ / 2)) ^ 2 =
      (∏ r ∈ ℓ, sBase jstar m N M ζ rs r) ^ 2 := by rw [sEll_mul_pow h ℓ]
  rw [prod_sBase_sq h, prod_dBase, mul_pow] at h1
  push_cast at h1
  have h2 : (((|baseQ K jstar| : ℤ) : ZMod N) ^ (wt jstar m ℓ / 2)) ^ 2 =
      ((baseQ K jstar : ZMod N) ^ (wt jstar m ℓ / 2)) ^ 2 := by
    rw [← pow_mul, ← pow_mul, mul_comm (wt jstar m ℓ / 2) 2, pow_mul, pow_mul, ← Int.cast_pow,
      sq_abs, Int.cast_pow]
  rw [h2] at h1
  have hu : IsUnit (((baseQ K jstar : ZMod N) ^ (wt jstar m ℓ / 2)) ^ 2) := (hq.pow _).pow 2
  have hsq : sEll jstar m N M ζ rs ℓ ^ 2 = (dEll jstar m ℓ : ZMod N) := by
    apply hu.mul_left_cancel
    rw [mul_comm, h1, mul_comm]
  refine ⟨hsq, ?_⟩
  have hd : IsUnit (dEll jstar m ℓ : ZMod N) := by rw [dEll_eq_Qp]; exact Qp_unit h _
  rw [← hsq] at hd
  exact (isUnit_pow_iff two_ne_zero).1 hd

/-- Lemma 3.1(3)(c): `s_{ℓ₁} s_{ℓ₂} ≡ η₁₂ s_{ℓ₁+ℓ₂} (mod N)`. -/
theorem sEll_compat (h : RootData N M K jstar m ζ rs) (ℓ₁ ℓ₂ : Finset (Fin K)) :
    sEll jstar m N M ζ rs ℓ₁ * sEll jstar m N M ζ rs ℓ₂ =
      (eta (dEll jstar m ℓ₁) (dEll jstar m ℓ₂) : ZMod N) * sEll jstar m N M ζ rs (symmDiff ℓ₁ ℓ₂) := by
  set q := (baseQ K jstar : ZMod N) with hqdef
  have hq := h.unit jstar
  set w₁ := wt jstar m ℓ₁
  set w₂ := wt jstar m ℓ₂
  set w₃ := wt jstar m (symmDiff ℓ₁ ℓ₂)
  set wI := wt jstar m (ℓ₁ ∩ ℓ₂)
  have hw : w₁ + w₂ = w₃ + 2 * wI := sum_add_sum_eq_symmDiff (delta jstar m) ℓ₁ ℓ₂
  set c := if w₁ % 2 = 1 ∧ w₂ % 2 = 1 then 1 else 0 with hc
  have hk : w₁ / 2 + w₂ / 2 + c = w₃ / 2 + wI := by
    simp only [hc]; split_ifs with hh <;> omega
  -- the product identity
  have hprod := prod_mul_prod_eq_symmDiff (sBase jstar m N M ζ rs) ℓ₁ ℓ₂
  rw [← sEll_mul_pow h, ← sEll_mul_pow h, ← sEll_mul_pow h] at hprod
  have hI : (∏ r ∈ ℓ₁ ∩ ℓ₂, sBase jstar m N M ζ rs r) ^ 2 =
      q ^ wI * ∏ r ∈ ℓ₁ ∩ ℓ₂, (baseQ K (jstar.succAbove r) : ZMod N) := by
    rw [prod_sBase_sq h]
    unfold dBase
    push_cast
    rw [Finset.prod_mul_distrib, Finset.prod_pow_eq_pow_sum]
    rfl
  rw [hI] at hprod
  -- `η₁₂ = q^c ∏_{ℓ₁ ∩ ℓ₂} q_{i_r}`
  have heta : (eta (dEll jstar m ℓ₁) (dEll jstar m ℓ₂) : ZMod N) =
      q ^ c * ∏ r ∈ ℓ₁ ∩ ℓ₂, (baseQ K (jstar.succAbove r) : ZMod N) := by
    rw [eta_eq, Sidx_inter]
    unfold Qp
    have hd := jstar_not_mem_map jstar (ℓ₁ ∩ ℓ₂)
    simp only [hc]
    split_ifs with hh
    · rw [Finset.prod_union (Finset.disjoint_singleton_right.2 hd), Finset.prod_singleton,
        Finset.prod_map]
      push_cast; simp [Fin.succAboveEmb_apply, mul_comm, hqdef]
    · rw [Finset.union_empty, Finset.prod_map]; push_cast; simp [Fin.succAboveEmb_apply]
  -- combine and cancel `q^{k₁+k₂}`
  have hu : IsUnit (q ^ (w₁ / 2 + w₂ / 2)) := hq.pow _
  apply hu.mul_left_cancel
  calc q ^ (w₁ / 2 + w₂ / 2) * (sEll jstar m N M ζ rs ℓ₁ * sEll jstar m N M ζ rs ℓ₂)
      = sEll jstar m N M ζ rs ℓ₁ * q ^ (w₁ / 2) * (sEll jstar m N M ζ rs ℓ₂ * q ^ (w₂ / 2)) := by
        rw [pow_add]; ring
    _ = sEll jstar m N M ζ rs (symmDiff ℓ₁ ℓ₂) * q ^ (w₃ / 2) *
          (q ^ wI * ∏ r ∈ ℓ₁ ∩ ℓ₂, (baseQ K (jstar.succAbove r) : ZMod N)) := hprod
    _ = sEll jstar m N M ζ rs (symmDiff ℓ₁ ℓ₂) * q ^ (w₃ / 2 + wI) *
          ∏ r ∈ ℓ₁ ∩ ℓ₂, (baseQ K (jstar.succAbove r) : ZMod N) := by rw [pow_add]; ring
    _ = sEll jstar m N M ζ rs (symmDiff ℓ₁ ℓ₂) * q ^ (w₁ / 2 + w₂ / 2) * q ^ c *
          ∏ r ∈ ℓ₁ ∩ ℓ₂, (baseQ K (jstar.succAbove r) : ZMod N) := by rw [← hk, pow_add]; ring
    _ = q ^ (w₁ / 2 + w₂ / 2) * ((eta (dEll jstar m ℓ₁) (dEll jstar m ℓ₂) : ZMod N) *
          sEll jstar m N M ζ rs (symmDiff ℓ₁ ℓ₂)) := by rw [heta]; ring

end Modular

/-! ### The discrete logarithm -/

section Dlog

variable {N : ℕ}

theorem dlogLoop_spec (hN : 1 < N) {rs : ℕ} (ζ : ZMod N) (ζinv : ℕ)
    (hinv : (ζinv : ZMod N) = ζ ^ (2 ^ rs - 1)) (hneg : 1 ≤ rs → ζ ^ 2 ^ (rs - 1) = -1) (z : ℕ) :
    ∀ n ν m, ν + n = rs → ((z : ZMod N) * (ζinv : ZMod N) ^ m) ^ 2 ^ (rs - ν) = 1 →
      (∀ g, dlogLoop N ζinv rs z ν m n = .factor g → 1 < g ∧ g < N ∧ g ∣ N) ∧
      (∀ m', dlogLoop N ζinv rs z ν m n = .ok m' → (z : ZMod N) * (ζinv : ZMod N) ^ m' = 1) := by
  intro n
  induction n with
  | zero =>
    intro ν m hν hinvar
    refine ⟨fun g h => by simp [dlogLoop] at h, fun m' h => ?_⟩
    simp only [dlogLoop, DlogResult.ok.injEq] at h
    subst h
    rw [show rs - ν = 0 by omega, pow_zero, pow_one] at hinvar
    exact hinvar
  | succ n ih =>
    intro ν m hν hinvar
    have hrs : 1 ≤ rs := by omega
    set y := (z : ZMod N) * (ζinv : ZMod N) ^ m with hy
    set w := (z * ζinv ^ m % N) ^ (2 ^ (rs - 1 - ν)) % N with hw
    have hwN : w < N := Nat.mod_lt _ (by omega)
    have hwcast : (w : ZMod N) = y ^ 2 ^ (rs - 1 - ν) := by
      rw [hw, ZMod.natCast_mod, Nat.cast_pow, ZMod.natCast_mod, Nat.cast_mul, Nat.cast_pow]
    have hw2 : (w : ZMod N) ^ 2 = 1 := by
      rw [hwcast, ← pow_mul, ← pow_succ, show rs - 1 - ν + 1 = rs - ν by omega]
      exact hinvar
    rw [dlogLoop]
    rw [← hw]
    split_ifs with hg h1
    · exact ⟨fun g h => by
        simp only [DlogResult.factor.injEq] at h; subst h
        exact ⟨hg.1, hg.2, Nat.gcd_dvd_right _ _⟩, fun m' h => by simp at h⟩
    · apply ih (ν + 1) m (by omega)
      rw [show rs - (ν + 1) = rs - 1 - ν by omega, ← hwcast, h1, Nat.cast_one]
    · rcases gcd_pred_cases hN hwN hg with h | h
      · exact absurd h h1
      · have hwneg : (w : ZMod N) = -1 := eq_neg_one_of_sq hw2 h
        apply ih (ν + 1) (m + 2 ^ ν) (by omega)
        rw [show rs - (ν + 1) = rs - 1 - ν by omega, pow_add, ← mul_assoc, mul_pow, ← hy,
          ← hwcast, hwneg, ← pow_mul, ← pow_add, show ν + (rs - 1 - ν) = rs - 1 by omega, hinv]
        have hz2 : (ζ ^ (2 ^ rs - 1)) ^ 2 ^ (rs - 1) = (ζ ^ 2 ^ (rs - 1)) ^ (2 ^ rs - 1) := by
          rw [← pow_mul, ← pow_mul, mul_comm]
        rw [hz2, hneg hrs]
        have hodd : Odd (2 ^ rs - 1) := by
          have : 2 ≤ 2 ^ rs := by
            calc 2 = 2 ^ 1 := by norm_num
              _ ≤ 2 ^ rs := Nat.pow_le_pow_right (by norm_num) hrs
          rw [Nat.odd_iff]
          have h2 : 2 ^ rs % 2 = 0 := by
            rw [Nat.pow_mod]; simp [show rs ≠ 0 by omega]
          omega
        rw [hodd.neg_one_pow]; ring

/-- Correctness of `dlog`: given `ζ^{2^{r*}} = 1`, `ζ^{2^{r*−1}} = −1` (if `r* ≥ 1`) and
`z^{2^{r*}} = 1`, `dlog` returns a nontrivial divisor of `N`, or `m` with `z ≡ ζ^m (mod N)`. -/
theorem dlog_spec (hN : 1 < N) {ζ rs z : ℕ} (hζ : (ζ : ZMod N) ^ 2 ^ rs = 1)
    (hneg : 1 ≤ rs → (ζ : ZMod N) ^ 2 ^ (rs - 1) = -1) (hz : (z : ZMod N) ^ 2 ^ rs = 1) :
    (∀ g, dlog N ζ rs z = .factor g → 1 < g ∧ g < N ∧ g ∣ N) ∧
    (∀ m, dlog N ζ rs z = .ok m → (z : ZMod N) = (ζ : ZMod N) ^ m) := by
  have hinv : ((ζ ^ (2 ^ rs - 1) % N : ℕ) : ZMod N) = (ζ : ZMod N) ^ (2 ^ rs - 1) := by
    rw [ZMod.natCast_mod, Nat.cast_pow]
  obtain ⟨h1, h2⟩ := dlogLoop_spec hN (ζ : ZMod N) _ hinv hneg z rs 0 0 (by omega)
    (by simpa using hz)
  refine ⟨h1, fun m hm => ?_⟩
  have := h2 m hm
  rw [hinv] at this
  have hone : ((ζ : ZMod N) ^ (2 ^ rs - 1)) ^ m * (ζ : ZMod N) ^ m = 1 := by
    rw [← mul_pow, ← pow_succ, Nat.sub_add_cancel Nat.one_le_two_pow, hζ, one_pow]
  calc (z : ZMod N) = (z : ZMod N) * (((ζ : ZMod N) ^ (2 ^ rs - 1)) ^ m * (ζ : ZMod N) ^ m) := by
        rw [hone, mul_one]
    _ = (ζ : ZMod N) ^ m := by rw [← mul_assoc, this, one_mul]

end Dlog

/-! ### The procedure -/

section Procedure

variable {N M K : ℕ}

theorem baseQ_facts (hN3 : 3 ≤ N) (hK : 1 ≤ K)
    (hmin : ∀ p, p.Prime → p ∣ N → Nat.nth Nat.Prime (K - 1) < p) (j : Fin (K + 1)) :
    ¬ (N : ℤ) ∣ baseQ K j ∧ IsUnit (baseQ K j : ZMod N) := by
  by_cases hj : (j : ℕ) = 0
  · have hb : baseQ K j = -1 := by unfold baseQ; rw [if_pos hj]
    rw [hb]
    refine ⟨?_, by simp⟩
    intro h
    have := Int.le_of_dvd one_pos (by simpa using h)
    omega
  · have hb : baseQ K j = (Nat.nth Nat.Prime ((j : ℕ) - 1) : ℤ) := by unfold baseQ; rw [if_neg hj]
    have hpp := Nat.prime_nth_prime ((j : ℕ) - 1)
    have hle : Nat.nth Nat.Prime ((j : ℕ) - 1) ≤ Nat.nth Nat.Prime (K - 1) :=
      (Nat.nth_strictMono Nat.infinite_setOf_prime).monotone (by omega)
    have hndvd : ¬ Nat.nth Nat.Prime ((j : ℕ) - 1) ∣ N := by
      intro hd
      have := hmin _ hpp hd
      omega
    rw [hb]
    refine ⟨?_, ?_⟩
    · intro h
      have hNd : N ∣ Nat.nth Nat.Prime ((j : ℕ) - 1) := by exact_mod_cast h
      have := Nat.minFac_prime (show N ≠ 1 by omega)
      have h1 := hmin _ this (Nat.minFac_dvd N)
      have h2 : N.minFac ∣ Nat.nth Nat.Prime ((j : ℕ) - 1) := (Nat.minFac_dvd N).trans hNd
      have h3 := (Nat.prime_dvd_prime_iff_eq this hpp).1 h2
      omega
    · rw [Int.cast_natCast, ZMod.isUnit_iff_coprime]
      exact (Nat.Prime.coprime_iff_not_dvd hpp).2 hndvd

/-- The procedure either returns a nontrivial divisor of `N`, or data satisfying `RootData`. -/
theorem sqrtRoots_cases (hNodd : Odd N) (hN3 : 3 ≤ N) (hMeven : Even M) (hM0 : 0 < M)
    (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (hK : 1 ≤ K)
    (hmin : ∀ p, p.Prime → p ∣ N → Nat.nth Nat.Prime (K - 1) < p) :
    (∃ g, sqrtRoots N M K = .factor g ∧ 1 < g ∧ g < N ∧ g ∣ N) ∨
    (∃ jstar ζ rs m, sqrtRoots N M K = .roots jstar ζ rs m ∧ RootData N M K jstar m ζ rs) := by
  have h311 := fun j : Fin (K + 1) => lemma_3_1_1 hNodd hN3 hMeven hM0 hP (baseQ K j)
  have hbase := baseQ_facts hN3 hK hmin
  have hN1 : 1 < N := by omega
  unfold sqrtRoots
  simp only []
  split
  · rename_i g hg
    left
    obtain ⟨j, -, hj⟩ := List.exists_of_findSome?_eq_some hg
    refine ⟨g, rfl, ?_⟩
    split at hj
    · rename_i g' hfac
      simp only [Option.some.injEq] at hj; subst hj
      exact (h311 j).2.2.1 _ hfac
    · simp at hj
  · rename_i hnone
    rw [List.findSome?_eq_none_iff] at hnone
    -- every answer is `ORDER`
    have hord : ∀ j : Fin (K + 1), splitTest N M (baseQ K j) =
        .order (splitTest N M (baseQ K j)).ordR (splitTest N M (baseQ K j)).ordB := by
      intro j
      have hj := hnone j (List.mem_finRange j)
      obtain ⟨hT, hF, -, -⟩ := h311 j
      match hs : splitTest N M (baseQ K j) with
      | .order r b => rfl
      | .factor g => rw [hs] at hj; simp at hj
      | .trivial => exact absurd (hT.1 hs) (hbase j).1
      | .fail => exact absurd hs hF
    split_ifs with hall
    swap
    · exfalso; apply hall; rw [List.all_eq_true]; intro j _; rw [hord j]
    set r : Fin (K + 1) → ℕ := fun j => (splitTest N M (baseQ K j)).ordR with hr
    set z : Fin (K + 1) → ℕ := fun j => (splitTest N M (baseQ K j)).ordB with hz
    set jstar : Fin (K + 1) := ((List.finRange (K + 1)).argmax r).getD 0 with hjstar
    have hmax : ∀ j, r j ≤ r jstar := by
      intro j
      have hne : (List.finRange (K + 1)).argmax r ≠ none := by
        rw [Ne, List.argmax_eq_none]; simp
      obtain ⟨a, ha⟩ := Option.ne_none_iff_exists'.1 hne
      have : jstar = a := by rw [hjstar, ha]; rfl
      rw [this]
      exact List.le_of_mem_argmax (List.mem_finRange j) ha
    -- the facts from Lemma 3.1(1) for each `j`
    have hfact : ∀ j, (z j : ZMod N) = (baseQ K j : ZMod N) ^ oddPart M ∧
        (z j : ZMod N) ^ 2 ^ r j = 1 ∧ (1 ≤ r j → (z j : ZMod N) ^ 2 ^ (r j - 1) = -1) := by
      intro j
      obtain ⟨-, -, -, h4⟩ := h311 j
      obtain ⟨-, -, a3, a4, a5, -, -⟩ := h4 _ _ (hord j)
      exact ⟨a3, a4, a5⟩
    have hzpow : ∀ j, (z j : ZMod N) ^ 2 ^ r jstar = 1 := by
      intro j
      obtain ⟨c, hc⟩ := pow_dvd_pow 2 (hmax j)
      rw [hc, pow_mul, (hfact j).2.1, one_pow]
    have hdl := fun j => dlog_spec hN1 (hzpow jstar) (hfact jstar).2.2 (hzpow j)
    split
    · rename_i g hg
      left
      obtain ⟨j, -, hj⟩ := List.exists_of_findSome?_eq_some hg
      refine ⟨g, rfl, ?_⟩
      split at hj
      · rename_i g' hfac
        simp only [Option.some.injEq] at hj; subst hj
        exact (hdl j).1 _ hfac
      · simp at hj
    · rename_i hnone2
      rw [List.findSome?_eq_none_iff] at hnone2
      right
      refine ⟨jstar, z jstar, r jstar, _, rfl, ?_⟩
      have hok : ∀ j, ∃ mj, dlog N (z jstar) (r jstar) (z j) = .ok mj := by
        intro j
        have := hnone2 j (List.mem_finRange j)
        match hd : dlog N (z jstar) (r jstar) (z j) with
        | .ok mj => exact ⟨mj, rfl⟩
        | .factor g => rw [hd] at this; simp at this
      refine ⟨fun j => (hbase j).2, ?_, (hfact jstar).1.symm, hzpow jstar, oddPart_odd hM0.ne'⟩
      intro j
      obtain ⟨mj, hmj⟩ := hok j
      rw [hmj, ← (hfact j).1]
      exact (hdl j).2 mj hmj

/-- **Lemma 3.1(3)** (compatible multiquadratic square roots). For odd `N ≥ 3`, even `M̃` with
`(p − 1) ∣ M̃` for every prime `p ∣ N`, and `K ≥ 1` with every prime factor of `N` larger than
`q_K`, the procedure returns a nontrivial divisor of `N`, or data for which, for all nonzero
`ℓ ∈ 𝔽₂^K`: `d_ℓ ≠ 1` is squarefree and divides `P_K`, `∏_{ℓ_r=1} d^{(r)} = d_ℓ m_ℓ²` with
`m_ℓ ∣ P_K^K`, `s_ℓ` is a unit with `s_ℓ² ≡ d_ℓ (mod N)`; the `d_ℓ` are pairwise distinct; and
for distinct `ℓ₁, ℓ₂`, `d_{ℓ₁+ℓ₂} = d_{ℓ₁}d_{ℓ₂}/gcd(|d_{ℓ₁}|, |d_{ℓ₂}|)²` and
`s_{ℓ₁}s_{ℓ₂} ≡ η₁₂ s_{ℓ₁+ℓ₂} (mod N)`. -/
theorem lemma_3_1_3 (hNodd : Odd N) (hN3 : 3 ≤ N) (hMeven : Even M) (hM0 : 0 < M)
    (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (hK : 1 ≤ K)
    (hmin : ∀ p, p.Prime → p ∣ N → Nat.nth Nat.Prime (K - 1) < p) :
    (∀ g, sqrtRoots N M K = .factor g → 1 < g ∧ g < N ∧ g ∣ N) ∧
    sqrtRoots N M K ≠ .fail ∧
    ∀ jstar ζ rs m, sqrtRoots N M K = .roots jstar ζ rs m →
      (∀ ℓ : Finset (Fin K), ℓ.Nonempty →
        dEll jstar m ℓ ≠ 1 ∧ Squarefree (dEll jstar m ℓ) ∧ dEll jstar m ℓ ∣ primorialK K ∧
        (∃ mℓ : ℕ, 1 ≤ mℓ ∧ (mℓ : ℤ) ∣ primorialK K ^ K ∧
          ∏ r ∈ ℓ, dBase jstar m r = dEll jstar m ℓ * (mℓ : ℤ) ^ 2) ∧
        IsUnit (sEll jstar m N M ζ rs ℓ) ∧
        sEll jstar m N M ζ rs ℓ ^ 2 = (dEll jstar m ℓ : ZMod N)) ∧
      (∀ ℓ₁ ℓ₂ : Finset (Fin K), dEll jstar m ℓ₁ = dEll jstar m ℓ₂ → ℓ₁ = ℓ₂) ∧
      (∀ ℓ₁ ℓ₂ : Finset (Fin K),
        dEll jstar m (symmDiff ℓ₁ ℓ₂) =
          dEll jstar m ℓ₁ * dEll jstar m ℓ₂ / (Int.gcd (dEll jstar m ℓ₁) (dEll jstar m ℓ₂) : ℤ) ^ 2 ∧
        sEll jstar m N M ζ rs ℓ₁ * sEll jstar m N M ζ rs ℓ₂ =
          (eta (dEll jstar m ℓ₁) (dEll jstar m ℓ₂) : ZMod N) *
            sEll jstar m N M ζ rs (symmDiff ℓ₁ ℓ₂)) := by
  rcases sqrtRoots_cases hNodd hN3 hMeven hM0 hP hK hmin with ⟨g, hg, hg'⟩ | ⟨js, z, rs, m, hr, hdata⟩
  · refine ⟨?_, by rw [hg]; simp, ?_⟩
    · intro g' h; rw [hg] at h; cases h; exact hg'
    · intro _ _ _ _ h; rw [hg] at h; cases h
  · refine ⟨?_, by rw [hr]; simp, ?_⟩
    · intro g' h; rw [hr] at h; cases h
    · intro jstar ζ rs' m' h
      rw [hr] at h
      cases h
      refine ⟨fun ℓ hℓ => ⟨dEll_ne_one js m hℓ, dEll_squarefree js m ℓ, dEll_dvd js m ℓ,
        ⟨_, Nat.one_le_iff_ne_zero.2 (pow_ne_zero _ ?_), mEll_dvd js m ℓ, ?_⟩,
        (sEll_sq hdata ℓ).2, (sEll_sq hdata ℓ).1⟩, fun ℓ₁ ℓ₂ h => dEll_injective js m h,
        fun ℓ₁ ℓ₂ => ⟨dEll_symmDiff js m ℓ₁ ℓ₂, sEll_compat hdata ℓ₁ ℓ₂⟩⟩
      · apply Int.natAbs_ne_zero.2
        have := Qp_ne_zero (K := K) {js}
        unfold Qp at this
        rwa [Finset.prod_singleton] at this
      · exact prod_dBase js m ℓ

end Procedure

end

end Cogentic
