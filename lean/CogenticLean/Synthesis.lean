/-
Proof of §11.3 of the deterministic paper: Theorem 1.1 from Theorems 1.2(a) and 1.3 (taken as the
specifications `Thm12aSpec`, `Thm13Spec`). Natural-language proof: `reports/proofs.md` §5.
-/
import CogenticLean.Defs.Synthesis

namespace Cogentic

open Filter Topology

/-! ### Step 2: perfect powers -/

theorem ppRoot_some {N x : ℕ} (h : ppRoot N = some x) : 2 ≤ x ∧ ∃ k, 2 ≤ k ∧ x ^ k = N := by
  have := List.find?_some h
  simp only [Bool.and_eq_true, decide_eq_true_eq, List.any_eq_true, beq_iff_eq] at this
  obtain ⟨hx, k, -, hk, hxk⟩ := this
  exact ⟨hx, k, hk, hxk⟩

theorem ppRoot_none {N : ℕ} (h : ppRoot N = none) : ¬ IsPerfectPower N := by
  rintro ⟨x, k, hx, hk, hxk⟩
  rw [ppRoot, List.find?_eq_none] at h
  have hxN : x ≤ N := by
    rw [← hxk]
    calc x = x ^ 1 := (pow_one x).symm
      _ ≤ x ^ k := Nat.pow_le_pow_right (by omega) (by omega)
  have hkN : k ≤ Nat.log 2 N := by
    apply Nat.le_log_of_pow_le (by norm_num)
    rw [← hxk]; exact Nat.pow_le_pow_left hx k
  apply h x (List.mem_range.2 (by omega))
  simp only [Bool.and_eq_true, decide_eq_true_eq, List.any_eq_true, beq_iff_eq]
  exact ⟨hx, k, List.mem_range.2 (by omega), hk, hxk⟩

/-! ### Correctness -/

theorem nine_le_of_odd_composite {N : ℕ} (h4 : 4 ≤ N) (hodd : N % 2 ≠ 0) (hc : ¬ N.Prime) :
    9 ≤ N := by
  by_contra h
  interval_cases N <;> simp_all <;> norm_num at hc

/-- **Theorem 1.1, correctness** (§11.3): from the specifications of Theorems 1.2(a) and 1.3,
`A_factor` outputs a nontrivial divisor of every composite `N ≥ 4`. -/
theorem afactor_correct {Aexp : ℕ → ExpOutput} {costExp : ℕ → ℝ} {Asplit : ℕ → ℕ → ℕ}
    {costSplit : ℕ → ℕ → ℝ} (h13 : Thm13Spec Aexp costExp) (h12 : Thm12aSpec Asplit costSplit)
    {N : ℕ} (h4 : 4 ≤ N) (hc : ¬ N.Prime) :
    1 < Afactor Aexp Asplit N ∧ Afactor Aexp Asplit N < N ∧ Afactor Aexp Asplit N ∣ N := by
  unfold Afactor
  split_ifs with h2
  · exact ⟨by norm_num, by omega, Nat.dvd_of_mod_eq_zero h2⟩
  · match hp : ppRoot N with
    | some x =>
      dsimp only
      obtain ⟨hx, k, hk, hxk⟩ := ppRoot_some hp
      refine ⟨by omega, ?_, ?_⟩
      · rw [← hxk]
        calc x < x ^ 2 := by nlinarith
          _ ≤ x ^ k := Nat.pow_le_pow_right (by omega) hk
      · rw [← hxk]; exact dvd_pow_self x (by omega)
    | none =>
      dsimp only
      have hpp := ppRoot_none hp
      have h9 := nine_le_of_odd_composite h4 h2 hc
      have hodd : Odd N := Nat.odd_iff.2 (by omega)
      rcases h13.correct N h9 hodd hc hpp with ⟨d, hd, hd1, hd2, hd3⟩ | ⟨M, hM, hMe, hM2, hMp, -⟩
      · rw [hd]
        simp only
        rw [if_pos (show 1 < d ∧ d < N ∧ N % d = 0 from ⟨hd1, hd2, Nat.mod_eq_zero_of_dvd hd3⟩)]
        exact ⟨hd1, hd2, hd3⟩
      · rw [hM]
        exact h12.correct N M h4 hc hpp hMe hM2 hMp

/-! ### Cost -/

/-- `c x^a ≤ x^b/4 + K` for `x ≥ 1`, when `0 ≤ a < b`. -/
theorem rpow_le_quarter {c a b : ℝ} (hc : 0 ≤ c) (ha : 0 ≤ a) (hab : a < b) :
    ∃ K, ∀ x : ℝ, 1 ≤ x → c * x ^ a ≤ x ^ b / 4 + K := by
  set X := (4 * c + 1) ^ (1 / (b - a)) with hX
  have hX1 : 1 ≤ X := Real.one_le_rpow (by linarith) (div_nonneg zero_le_one (by linarith))
  refine ⟨c * X ^ a, fun x hx => ?_⟩
  have hK : 0 ≤ c * X ^ a := by positivity
  have hxa : 0 ≤ x ^ a := by positivity
  rcases le_or_gt X x with hXx | hxX
  · have hpow : 4 * c + 1 ≤ x ^ (b - a) := by
      calc 4 * c + 1 = X ^ (b - a) := by
            rw [hX, ← Real.rpow_mul (by linarith), one_div, inv_mul_cancel₀ (by linarith),
              Real.rpow_one]
        _ ≤ x ^ (b - a) := Real.rpow_le_rpow (by linarith) hXx (by linarith)
    have hsplit : x ^ b = x ^ (b - a) * x ^ a := by
      rw [← Real.rpow_add (by linarith)]; ring_nf
    have : c * x ^ a ≤ x ^ b / 4 := by
      rw [hsplit]
      nlinarith
    linarith
  · have : x ^ a ≤ X ^ a := Real.rpow_le_rpow (by linarith) hxX.le ha
    have : c * x ^ a ≤ c * X ^ a := mul_le_mul_of_nonneg_left this hc
    have : 0 ≤ x ^ b / 4 := by positivity
    linarith

/-- The cost arithmetic of §11.3: for `L = ln N`, `N ≥ 4`,
`C₀ L⁵ + C_exp e^{3L^{3/4}} + C₁ e^{C_s L^{1/2} ln ln(N+16)} e^{L^{0.65}} L² ≤ C e^{3L^{3/4}}`. -/
theorem cost_arith (C₀ Cexp C₁ Cs : ℝ) : ∃ C : ℝ, ∀ N : ℕ, 4 ≤ N →
    |C₀| * Real.log N ^ 5 + |Cexp| * Real.exp (3 * Real.log N ^ (3 / 4 : ℝ)) +
      |C₁| * Real.exp (|Cs| * Real.log N ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) *
        Real.exp (Real.log N ^ (0.65 : ℝ)) * Real.log N ^ 2 ≤
      C * Real.exp (3 * Real.log N ^ (3 / 4 : ℝ)) := by
  obtain ⟨K₁, hK₁⟩ := rpow_le_quarter (c := 40) (a := 1 / 8) (b := 3 / 4) (by norm_num)
    (by norm_num) (by norm_num)
  obtain ⟨K₂, hK₂⟩ := rpow_le_quarter (c := |Cs| * Real.log 3) (a := 1 / 2) (b := 3 / 4)
    (by positivity) (by norm_num) (by norm_num)
  obtain ⟨K₃, hK₃⟩ := rpow_le_quarter (c := 8 * |Cs|) (a := 5 / 8) (b := 3 / 4)
    (by positivity) (by norm_num) (by norm_num)
  obtain ⟨K₄, hK₄⟩ := rpow_le_quarter (c := 1) (a := 0.65) (b := 3 / 4)
    (by norm_num) (by norm_num) (by norm_num)
  obtain ⟨K₅, hK₅⟩ := rpow_le_quarter (c := 16) (a := 1 / 8) (b := 3 / 4)
    (by norm_num) (by norm_num) (by norm_num)
  refine ⟨|C₀| * Real.exp K₁ + |Cexp| + |C₁| * Real.exp (K₂ + K₃ + K₄ + K₅), fun N hN => ?_⟩
  set L := Real.log N with hL
  have hN' : (4 : ℝ) ≤ N := by exact_mod_cast hN
  have hL1 : 1 ≤ L := by
    rw [hL, ← Real.log_exp 1]
    apply Real.log_le_log (Real.exp_pos 1)
    have := Real.exp_one_lt_d9
    linarith
  have hL0 : 0 < L := by linarith
  have hlogL : Real.log L ≤ 8 * L ^ (1 / 8 : ℝ) := by
    have := Real.log_le_rpow_div hL0.le (by norm_num : (0 : ℝ) < 1 / 8)
    linarith [show L ^ (1 / 8 : ℝ) / (1 / 8) = 8 * L ^ (1 / 8 : ℝ) by ring]
  set E := Real.exp (3 * L ^ (3 / 4 : ℝ)) with hE
  -- term 1: `L⁵ ≤ e^{K₁} E`
  have t1 : L ^ 5 ≤ Real.exp K₁ * E := by
    have : L ^ 5 = Real.exp (5 * Real.log L) := by
      rw [show (5 : ℝ) * Real.log L = Real.log (L ^ 5) by rw [Real.log_pow]; norm_num,
        Real.exp_log (by positivity)]
    rw [this, hE, ← Real.exp_add]
    apply Real.exp_le_exp.2
    have := hK₁ L hL1
    have : 0 ≤ L ^ (3 / 4 : ℝ) := by positivity
    nlinarith
  -- term 3: the exponent
  have hlnln : Real.log (Real.log (N + 16)) ≤ Real.log 3 + Real.log L := by
    have h16 : 1 < Real.log ((N : ℝ) + 16) := by
      rw [← Real.log_exp 1]
      apply Real.log_lt_log (Real.exp_pos 1)
      have := Real.exp_one_lt_d9
      linarith
    have h3L : Real.log ((N : ℝ) + 16) ≤ 3 * L := by
      calc Real.log ((N : ℝ) + 16) ≤ Real.log (5 * N) :=
            Real.log_le_log (by positivity) (by linarith)
        _ = Real.log 5 + L := by rw [Real.log_mul (by norm_num) (by positivity)]
        _ ≤ 3 * L := by
            have : Real.log 5 ≤ 2 := by
              rw [Real.log_le_iff_le_exp (by norm_num)]
              have := Real.add_one_le_exp 2
              have h' : Real.exp 2 = Real.exp 1 ^ 2 := by rw [← Real.exp_nat_mul]; norm_num
              have := Real.exp_one_gt_d9
              nlinarith
            linarith
    calc Real.log (Real.log ((N : ℝ) + 16)) ≤ Real.log (3 * L) :=
          Real.log_le_log (by linarith) h3L
      _ = Real.log 3 + Real.log L := Real.log_mul (by norm_num) hL0.ne'
  have hsqrt : 0 ≤ L ^ (1 / 2 : ℝ) := by positivity
  have hexp3 : |Cs| * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16)) + L ^ (0.65 : ℝ) +
      2 * Real.log L ≤ 3 * L ^ (3 / 4 : ℝ) + (K₂ + K₃ + K₄ + K₅) := by
    have e1 : |Cs| * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16)) ≤
        |Cs| * Real.log 3 * L ^ (1 / 2 : ℝ) + 8 * |Cs| * L ^ (5 / 8 : ℝ) := by
      have hmul : L ^ (1 / 2 : ℝ) * L ^ (1 / 8 : ℝ) = L ^ (5 / 8 : ℝ) := by
        rw [← Real.rpow_add hL0]; norm_num
      calc |Cs| * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))
          ≤ |Cs| * L ^ (1 / 2 : ℝ) * (Real.log 3 + 8 * L ^ (1 / 8 : ℝ)) := by
            apply mul_le_mul_of_nonneg_left (hlnln.trans (by linarith)) (by positivity)
        _ = |Cs| * Real.log 3 * L ^ (1 / 2 : ℝ) + 8 * |Cs| * (L ^ (1 / 2 : ℝ) * L ^ (1 / 8 : ℝ)) := by
            ring
        _ = _ := by rw [hmul]
    have := hK₂ L hL1
    have := hK₃ L hL1
    have := hK₄ L hL1
    have := hK₅ L hL1
    have : 0 ≤ L ^ (3 / 4 : ℝ) := by positivity
    nlinarith
  have t3 : Real.exp (|Cs| * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) *
      Real.exp (L ^ (0.65 : ℝ)) * L ^ 2 ≤ Real.exp (K₂ + K₃ + K₄ + K₅) * E := by
    have : L ^ 2 = Real.exp (2 * Real.log L) := by
      rw [show (2 : ℝ) * Real.log L = Real.log (L ^ 2) by rw [Real.log_pow]; norm_num,
        Real.exp_log (by positivity)]
    rw [this, ← Real.exp_add, ← Real.exp_add, hE, ← Real.exp_add]
    apply Real.exp_le_exp.2
    linarith
  calc |C₀| * L ^ 5 + |Cexp| * E +
        |C₁| * Real.exp (|Cs| * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) *
          Real.exp (L ^ (0.65 : ℝ)) * L ^ 2
      = |C₀| * L ^ 5 + |Cexp| * E +
        |C₁| * (Real.exp (|Cs| * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) *
          Real.exp (L ^ (0.65 : ℝ)) * L ^ 2) := by ring
    _ ≤ |C₀| * (Real.exp K₁ * E) + |Cexp| * E + |C₁| * (Real.exp (K₂ + K₃ + K₄ + K₅) * E) := by
        gcongr
    _ = (|C₀| * Real.exp K₁ + |Cexp| + |C₁| * Real.exp (K₂ + K₃ + K₄ + K₅)) * E := by ring

/-- **Theorem 1.1, cost** (§11.3): `T_factor(N) ≤ C_fac exp(3 (ln N)^{3/4})` for composite `N ≥ 4`. -/
theorem afactor_cost {Aexp : ℕ → ExpOutput} {costExp : ℕ → ℝ} {Asplit : ℕ → ℕ → ℕ}
    {costSplit : ℕ → ℕ → ℝ} (h13 : Thm13Spec Aexp costExp) (h12 : Thm12aSpec Asplit costSplit)
    (c12 : ℕ → ℝ) (hc12 : ∃ C₀ : ℝ, ∀ N, 4 ≤ N → c12 N ≤ C₀ * Real.log N ^ 5) :
    ∃ Cfac : ℝ, ∀ N, 4 ≤ N → ¬ N.Prime →
      factorCost c12 Aexp costExp costSplit N ≤ Cfac * Real.exp (3 * Real.log N ^ (3 / 4 : ℝ)) := by
  obtain ⟨C₀, hC₀⟩ := hc12
  obtain ⟨Cexp, hCexp⟩ := h13.cost_le
  obtain ⟨C₁, Cs, hC₁⟩ := h12.cost_le
  obtain ⟨C, hC⟩ := cost_arith C₀ Cexp C₁ Cs
  refine ⟨C, fun N hN hc => ?_⟩
  set L := Real.log N with hL
  have hL0 : 0 ≤ L := Real.log_nonneg (by exact_mod_cast (by omega : 1 ≤ N))
  have hE0 : 0 ≤ Real.exp (3 * L ^ (3 / 4 : ℝ)) := (Real.exp_pos _).le
  have hX0 : 0 ≤ |C₁| * Real.exp (|Cs| * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) *
      Real.exp (L ^ (0.65 : ℝ)) * L ^ 2 := by positivity
  have hc12' : c12 N ≤ |C₀| * L ^ 5 :=
    (hC₀ N hN).trans (mul_le_mul_of_nonneg_right (le_abs_self _) (by positivity))
  have hmain := hC N hN
  rw [← hL] at hmain
  have hA : |C₀| * L ^ 5 ≤ C * Real.exp (3 * L ^ (3 / 4 : ℝ)) := by
    have : 0 ≤ |Cexp| * Real.exp (3 * L ^ (3 / 4 : ℝ)) := by positivity
    linarith
  unfold factorCost
  split_ifs with h2
  · exact hc12'.trans hA
  · match hp : ppRoot N with
    | some x => exact hc12'.trans hA
    | none =>
      simp only
      have hpp := ppRoot_none hp
      have h9 := nine_le_of_odd_composite hN h2 hc
      have hodd : Odd N := Nat.odd_iff.2 (by omega)
      have hexp : costExp N ≤ |Cexp| * Real.exp (3 * L ^ (3 / 4 : ℝ)) :=
        (hCexp N h9 hodd hc hpp).trans (mul_le_mul_of_nonneg_right (le_abs_self _) hE0)
      rcases h13.correct N h9 hodd hc hpp with ⟨d, hd, -⟩ | ⟨M, hM, hMe, hM2, hMp, hMlog⟩
      · rw [hd]; simp only
        linarith
      · rw [hM]; simp only
        have hsplit := hC₁ N M hN hc hpp hMe hM2 hMp
        rw [← hL] at hsplit
        have hlogM : 0 ≤ Real.log M := Real.log_nonneg (by exact_mod_cast (by omega : 1 ≤ M))
        have hlnln : 0 ≤ Real.log (Real.log ((N : ℝ) + 16)) := by
          apply Real.log_nonneg
          rw [← Real.log_exp 1]
          apply Real.log_le_log (Real.exp_pos 1)
          have := Real.exp_one_lt_d9
          have : (4 : ℝ) ≤ N := by exact_mod_cast hN
          linarith
        have hsplit' : costSplit N M ≤ |C₁| *
            Real.exp (|Cs| * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) *
            Real.exp (L ^ (0.65 : ℝ)) * L ^ 2 := by
          refine hsplit.trans ?_
          have e1 : Real.exp (Cs * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) ≤
              Real.exp (|Cs| * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) := by
            apply Real.exp_le_exp.2
            apply mul_le_mul_of_nonneg_right _ hlnln
            exact mul_le_mul_of_nonneg_right (le_abs_self _) (by positivity)
          calc C₁ * Real.exp (Cs * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) *
                Real.log M * L ^ 2
              ≤ |C₁| * Real.exp (Cs * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) *
                Real.log M * L ^ 2 := by gcongr; exact le_abs_self _
            _ ≤ |C₁| * Real.exp (|Cs| * L ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) *
                Real.exp (L ^ (0.65 : ℝ)) * L ^ 2 := by gcongr
        linarith

/-- `(ln N)^{3/4} (ln ln N)^{1/4}`. -/
noncomputable def lam34 (N : ℕ) : ℝ := Real.log N ^ (3 / 4 : ℝ) * Real.log (Real.log N) ^ (1 / 4 : ℝ)

theorem one_lt_log_of_four_le {N : ℕ} (hN : 4 ≤ N) : 1 < Real.log N := by
  rw [← Real.log_exp 1]
  apply Real.log_lt_log (Real.exp_pos 1)
  have := Real.exp_one_lt_d9
  have : (4 : ℝ) ≤ N := by exact_mod_cast hN
  linarith

theorem lam34_pos {N : ℕ} (hN : 4 ≤ N) : 0 < lam34 N := by
  have h1 := one_lt_log_of_four_le hN
  have : 0 < Real.log (Real.log N) := Real.log_pos h1
  unfold lam34
  positivity

/-- From `T(N) ≤ C e^{3(ln N)^{3/4}}` on a set of `N ≥ 4` to `T(N) ≤ exp(c(N) (ln N)^{3/4}
(ln ln N)^{1/4})` with `c(N) → 0` (the end of §11.3). -/
theorem littleO_form (T : ℕ → ℝ) (P : ℕ → Prop) [DecidablePred P] (hP : ∀ N, P N → 4 ≤ N)
    (C : ℝ) (hT : ∀ N, P N → T N ≤ C * Real.exp (3 * Real.log N ^ (3 / 4 : ℝ))) :
    ∃ c : ℕ → ℝ, Tendsto c atTop (𝓝 0) ∧ ∀ N, P N →
      T N ≤ Real.exp (c N * Real.log N ^ (3 / 4 : ℝ) * Real.log (Real.log N) ^ (1 / 4 : ℝ)) := by
  have hC' : 1 ≤ max C 1 := le_max_right _ _
  refine ⟨fun N => if P N then Real.log (max (T N) 1) / lam34 N else 0, ?_, ?_⟩
  · have hLtop : Tendsto (fun N : ℕ => Real.log N) atTop atTop :=
      Real.tendsto_log_atTop.comp tendsto_natCast_atTop_atTop
    have hLLtop : Tendsto (fun N : ℕ => Real.log (Real.log N)) atTop atTop :=
      Real.tendsto_log_atTop.comp hLtop
    have hq : Tendsto (fun N : ℕ => Real.log (Real.log N) ^ (1 / 4 : ℝ)) atTop atTop :=
      (tendsto_rpow_atTop (by norm_num)).comp hLLtop
    have hDtop : Tendsto lam34 atTop atTop :=
      ((tendsto_rpow_atTop (by norm_num)).comp hLtop).atTop_mul_atTop₀ hq
    have h1 : Tendsto (fun N => Real.log (max C 1) / lam34 N) atTop (𝓝 0) :=
      tendsto_const_nhds.div_atTop hDtop
    have h2 : Tendsto (fun N : ℕ => 3 / Real.log (Real.log N) ^ (1 / 4 : ℝ)) atTop (𝓝 0) :=
      tendsto_const_nhds.div_atTop hq
    have hu := h1.add h2
    rw [add_zero] at hu
    apply tendsto_of_tendsto_of_tendsto_of_le_of_le' tendsto_const_nhds hu
    · filter_upwards [eventually_ge_atTop 4] with N hN
      split_ifs
      · exact div_nonneg (Real.log_nonneg (le_max_right _ _)) (lam34_pos hN).le
      · exact le_rfl
    · filter_upwards [eventually_ge_atTop 4] with N hN
      have hDN := lam34_pos hN
      have hlog1 := one_lt_log_of_four_le hN
      have hq0 : 0 < Real.log (Real.log N) ^ (1 / 4 : ℝ) :=
        Real.rpow_pos_of_pos (Real.log_pos hlog1) _
      have hp0 : 0 < Real.log N ^ (3 / 4 : ℝ) := Real.rpow_pos_of_pos (by linarith) _
      have hu0 : 0 ≤ Real.log (max C 1) / lam34 N + 3 / Real.log (Real.log N) ^ (1 / 4 : ℝ) := by
        have : 0 ≤ Real.log (max C 1) := Real.log_nonneg hC'
        positivity
      split_ifs with hPN
      · have hE1 : 1 ≤ Real.exp (3 * Real.log N ^ (3 / 4 : ℝ)) :=
          Real.one_le_exp (by positivity)
        have hT' : max (T N) 1 ≤ max C 1 * Real.exp (3 * Real.log N ^ (3 / 4 : ℝ)) := by
          apply max_le
          · exact (hT N hPN).trans (mul_le_mul_of_nonneg_right (le_max_left _ _) (by positivity))
          · nlinarith
        have hlog : Real.log (max (T N) 1) ≤
            Real.log (max C 1) + 3 * Real.log N ^ (3 / 4 : ℝ) := by
          calc Real.log (max (T N) 1)
              ≤ Real.log (max C 1 * Real.exp (3 * Real.log N ^ (3 / 4 : ℝ))) :=
                Real.log_le_log (lt_of_lt_of_le one_pos (le_max_right _ _)) hT'
            _ = Real.log (max C 1) + 3 * Real.log N ^ (3 / 4 : ℝ) := by
                rw [Real.log_mul (by positivity) (Real.exp_pos _).ne', Real.log_exp]
        calc Real.log (max (T N) 1) / lam34 N
            ≤ (Real.log (max C 1) + 3 * Real.log N ^ (3 / 4 : ℝ)) / lam34 N :=
              div_le_div_of_nonneg_right hlog hDN.le
          _ = Real.log (max C 1) / lam34 N + 3 / Real.log (Real.log N) ^ (1 / 4 : ℝ) := by
              rw [add_div]
              congr 1
              unfold lam34
              field_simp
      · exact hu0
  · intro N hPN
    have hDN := lam34_pos (hP N hPN)
    dsimp only
    rw [if_pos hPN, mul_assoc, show Real.log N ^ (3 / 4 : ℝ) * Real.log (Real.log N) ^ (1 / 4 : ℝ)
      = lam34 N from rfl, div_mul_cancel₀ _ hDN.ne',
      Real.exp_log (lt_of_lt_of_le one_pos (le_max_right _ _))]
    exact le_max_left _ _

/-- **Theorem 1.1, `L_N[3/4, o(1)]` form**: `T_factor(N) ≤ exp(c(N) (ln N)^{3/4} (ln ln N)^{1/4})`
for composite `N ≥ 4`, with `c(N) → 0`. -/
theorem afactor_cost_littleO {Aexp : ℕ → ExpOutput} {costExp : ℕ → ℝ} {Asplit : ℕ → ℕ → ℕ}
    {costSplit : ℕ → ℕ → ℝ} (h13 : Thm13Spec Aexp costExp) (h12 : Thm12aSpec Asplit costSplit)
    (c12 : ℕ → ℝ) (hc12 : ∃ C₀ : ℝ, ∀ N, 4 ≤ N → c12 N ≤ C₀ * Real.log N ^ 5) :
    ∃ c : ℕ → ℝ, Tendsto c atTop (𝓝 0) ∧ ∀ N, 4 ≤ N → ¬ N.Prime →
      factorCost c12 Aexp costExp costSplit N ≤
        Real.exp (c N * Real.log N ^ (3 / 4 : ℝ) * Real.log (Real.log N) ^ (1 / 4 : ℝ)) := by
  obtain ⟨C, hC⟩ := afactor_cost h13 h12 c12 hc12
  obtain ⟨c, hc, hcT⟩ := littleO_form (factorCost c12 Aexp costExp costSplit)
    (fun N => 4 ≤ N ∧ ¬ N.Prime) (fun N h => h.1) C (fun N h => hC N h.1 h.2)
  exact ⟨c, hc, fun N h4 hp => hcT N ⟨h4, hp⟩⟩

end Cogentic

namespace Cogentic

/-- The two specifications are satisfiable (so the statements above are not vacuous): `A_exp` and
`A_split` returning the least prime factor, with cost `0`. -/
theorem specs_satisfiable :
    (∃ Aexp : ℕ → ExpOutput, ∃ cost : ℕ → ℝ, Thm13Spec Aexp cost) ∧
    (∃ Asplit : ℕ → ℕ → ℕ, ∃ cost : ℕ → ℕ → ℝ, Thm12aSpec Asplit cost) := by
  have hmin : ∀ N, 4 ≤ N → ¬ N.Prime → 1 < N.minFac ∧ N.minFac < N ∧ N.minFac ∣ N := by
    intro N h4 hc
    refine ⟨(Nat.minFac_prime (by omega)).one_lt, ?_, Nat.minFac_dvd N⟩
    exact lt_of_le_of_ne (Nat.minFac_le (by omega)) (fun h => hc (h ▸ Nat.minFac_prime (by omega)))
  refine ⟨⟨fun N => .divisor N.minFac, fun _ => 0, ⟨?_, ⟨0, fun N _ _ _ _ => by simp⟩⟩⟩,
    ⟨fun N _ => N.minFac, fun _ _ => 0, ⟨?_, ⟨0, 0, fun N M _ _ _ _ _ _ => by simp⟩⟩⟩⟩
  · intro N h9 _ hc _
    exact Or.inl ⟨N.minFac, rfl, hmin N (by omega) hc⟩
  · intro N M h4 hc _ _ _ _
    exact hmin N h4 hc

end Cogentic
