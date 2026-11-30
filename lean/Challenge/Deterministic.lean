/-
Challenge file for `comparator`: the statements formalized from the deterministic paper
*Unconditional Deterministic Subexponential Integer Factoring and Quadratic Nonresidue
Construction* (google-research@3f540f4, `cogentic_research_papers/deterministic_factoring_l34`).

The statements depend only on Mathlib and the trusted definitions in `CogenticLean/Defs/`
(`SplitTest.lean`: `v2`, `oddPart`, `splitTest`, `e2`, `activeModulus`, `activeChar`;
`SqrtRoots.lean`: `baseQ`, `primorialK`, `dlog`, `sqrtRoots`, `dBase`, `dEll`, `sEll`, `eta`;
`Saturation.lean`: `Lidx`; `Synthesis.lean`: `IsPerfectPower`, `ppRoot`, `ExpOutput`,
`Thm13Spec`, `Thm12aSpec`, `Afactor`, `factorCost`). `Solution/Deterministic.lean` must prove
the very same statements.
-/
import CogenticLean.Defs.SplitTest
import CogenticLean.Defs.SqrtRoots
import CogenticLean.Defs.Saturation
import CogenticLean.Defs.Synthesis

/-- `M̃ = 2^{v₂(M̃)} · u_odd` with `u_odd` odd (the decomposition `SplitTest` uses). -/
theorem Cogentic.Det.v2_spec (M : ℕ) (hM : M ≠ 0) :
    M = 2 ^ Cogentic.v2 M * Cogentic.oddPart M ∧ Odd (Cogentic.oddPart M) := by
  sorry

/-- **Lemma 3.1(1)** (Miller's order test, p. 13). -/
theorem Cogentic.Det.lemma_3_1_1 {N M : ℕ} (hNodd : Odd N) (hN3 : 3 ≤ N) (hMeven : Even M)
    (hM0 : 0 < M) (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (z : ℤ) :
    (Cogentic.splitTest N M z = .trivial ↔ (N : ℤ) ∣ z) ∧
    Cogentic.splitTest N M z ≠ .fail ∧
    (∀ g, Cogentic.splitTest N M z = .factor g → 1 < g ∧ g < N ∧ g ∣ N) ∧
    (∀ r b₀, Cogentic.splitTest N M z = .order r b₀ →
      b₀ < N ∧ r ≤ Cogentic.v2 M ∧ (b₀ : ZMod N) = (z : ZMod N) ^ Cogentic.oddPart M ∧
      (b₀ : ZMod N) ^ 2 ^ r = 1 ∧ (1 ≤ r → (b₀ : ZMod N) ^ 2 ^ (r - 1) = -1) ∧
      (∀ p, p.Prime → p ∣ N → 2 ^ r ∣ p - 1) ∧
      ∀ p a, p.Prime → 1 ≤ a → p ^ a ∣ N → orderOf (b₀ : ZMod (p ^ a)) = 2 ^ r) := by
  sorry

/-- **Lemma 3.1(2′)** (two-prime criterion; Lemma 3.1(2) is a special case). -/
theorem Cogentic.Det.lemma_3_1_2_general {N M : ℕ} (hNodd : Odd N) (hN3 : 3 ≤ N)
    (hMeven : Even M) (hM0 : 0 < M) (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (z : ℤ)
    {p p' : ℕ} (hp : p.Prime) (hp' : p'.Prime) (hpN : p ∣ N) (hp'N : p' ∣ N)
    (hz : jacobiSym z p = -1)
    (h : Cogentic.e2 p' < Cogentic.e2 p ∨ (Cogentic.e2 p' ≤ Cogentic.e2 p ∧ jacobiSym z p' = 1)) :
    ∃ g, Cogentic.splitTest N M z = .factor g ∧ 1 < g ∧ g < N ∧ g ∣ N := by
  sorry

/-- **Lemma 3.1(2)** (active character, p. 13). -/
theorem Cogentic.Det.lemma_3_1_2 {N M : ℕ} (hNodd : Odd N) (hN3 : 3 ≤ N)
    (h2 : 2 ≤ N.primeFactors.card) (hMeven : Even M) (hM0 : 0 < M)
    (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (z : ℤ) (hz : Cogentic.activeChar N z = -1) :
    ∃ g, Cogentic.splitTest N M z = .factor g ∧ 1 < g ∧ g < N ∧ g ∣ N := by
  sorry

/-- The active modulus `q` divides `N`, `P⁻(N) ≤ q`, and `q` is a prime or a product of two
distinct primes (p. 13). -/
theorem Cogentic.Det.activeModulus_spec {N : ℕ} (hN : N ≠ 0) (h2 : 2 ≤ N.primeFactors.card) :
    Cogentic.activeModulus N ∣ N ∧ N.minFac ≤ Cogentic.activeModulus N ∧
    ((Cogentic.activeModulus N).Prime ∨
      ∃ p₁ p₂, p₁.Prime ∧ p₂.Prime ∧ p₁ ≠ p₂ ∧ Cogentic.activeModulus N = p₁ * p₂) := by
  sorry

/-- **Lemma 3.1(3)** (compatible multiquadratic square roots, pp. 13–15). -/
theorem Cogentic.Det.lemma_3_1_3 {N M K : ℕ} (hNodd : Odd N) (hN3 : 3 ≤ N) (hMeven : Even M)
    (hM0 : 0 < M) (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (hK : 1 ≤ K)
    (hmin : ∀ p, p.Prime → p ∣ N → Nat.nth Nat.Prime (K - 1) < p) :
    (∀ g, Cogentic.sqrtRoots N M K = .factor g → 1 < g ∧ g < N ∧ g ∣ N) ∧
    Cogentic.sqrtRoots N M K ≠ .fail ∧
    ∀ jstar ζ rs m, Cogentic.sqrtRoots N M K = .roots jstar ζ rs m →
      (∀ ℓ : Finset (Fin K), ℓ.Nonempty →
        Cogentic.dEll jstar m ℓ ≠ 1 ∧ Squarefree (Cogentic.dEll jstar m ℓ) ∧
        Cogentic.dEll jstar m ℓ ∣ Cogentic.primorialK K ∧
        (∃ mℓ : ℕ, 1 ≤ mℓ ∧ (mℓ : ℤ) ∣ Cogentic.primorialK K ^ K ∧
          ∏ r ∈ ℓ, Cogentic.dBase jstar m r = Cogentic.dEll jstar m ℓ * (mℓ : ℤ) ^ 2) ∧
        IsUnit (Cogentic.sEll jstar m N M ζ rs ℓ) ∧
        Cogentic.sEll jstar m N M ζ rs ℓ ^ 2 = (Cogentic.dEll jstar m ℓ : ZMod N)) ∧
      (∀ ℓ₁ ℓ₂ : Finset (Fin K), Cogentic.dEll jstar m ℓ₁ = Cogentic.dEll jstar m ℓ₂ → ℓ₁ = ℓ₂) ∧
      (∀ ℓ₁ ℓ₂ : Finset (Fin K),
        Cogentic.dEll jstar m (symmDiff ℓ₁ ℓ₂) =
          Cogentic.dEll jstar m ℓ₁ * Cogentic.dEll jstar m ℓ₂ /
            (Int.gcd (Cogentic.dEll jstar m ℓ₁) (Cogentic.dEll jstar m ℓ₂) : ℤ) ^ 2 ∧
        Cogentic.sEll jstar m N M ζ rs ℓ₁ * Cogentic.sEll jstar m N M ζ rs ℓ₂ =
          (Cogentic.eta (Cogentic.dEll jstar m ℓ₁) (Cogentic.dEll jstar m ℓ₂) : ZMod N) *
            Cogentic.sEll jstar m N M ζ rs (symmDiff ℓ₁ ℓ₂)) := by
  sorry

/-- **Lemma 11.1** (subgroup-index saturation, p. 55). -/
theorem Cogentic.Det.lemma_11_1 {N B₀ Kidx Mstar : ℕ} (hN9 : 9 ≤ N) (hB₀ : 20 ≤ B₀)
    (hK : (B₀ : ℝ) * Real.exp (Real.log N / Real.log B₀ * Real.log (6 * Real.log N)) ≤ Kidx)
    (hPmin : ∀ p, p.Prime → p ∣ N → Kidx < p)
    (Pok : Finset ℕ) (hPok : ∀ ℓ ∈ Pok, ℓ.Prime ∧ (B₀ : ℝ) / 2 < ℓ ∧ ℓ ≤ B₀)
    (hcard : (B₀ : ℝ) / (6 * Real.log B₀) ≤ Pok.card)
    (hM : ∀ ℓ ∈ Pok, (ℓ : ZMod N) ^ Mstar = 1) :
    (∀ p, p.Prime → p ∣ N → p - 1 ∣ Mstar * Cogentic.Lidx Kidx) ∧
    Real.log (Cogentic.Lidx Kidx) ≤ 2 * Kidx * Real.log 4 := by
  sorry

/-- **Theorem 1.1, correctness** (§11.3), from the specifications of Theorems 1.2(a) and 1.3. -/
theorem Cogentic.Det.theorem_1_1_correct {Aexp : ℕ → Cogentic.ExpOutput} {costExp : ℕ → ℝ}
    {Asplit : ℕ → ℕ → ℕ} {costSplit : ℕ → ℕ → ℝ} (h13 : Cogentic.Thm13Spec Aexp costExp)
    (h12 : Cogentic.Thm12aSpec Asplit costSplit) {N : ℕ} (h4 : 4 ≤ N) (hc : ¬ N.Prime) :
    1 < Cogentic.Afactor Aexp Asplit N ∧ Cogentic.Afactor Aexp Asplit N < N ∧
      Cogentic.Afactor Aexp Asplit N ∣ N := by
  sorry

/-- **Theorem 1.1, cost** (§11.3): `T(N) ≤ C_fac exp(3 (ln N)^{3/4})`. -/
theorem Cogentic.Det.theorem_1_1_cost {Aexp : ℕ → Cogentic.ExpOutput} {costExp : ℕ → ℝ}
    {Asplit : ℕ → ℕ → ℕ} {costSplit : ℕ → ℕ → ℝ} (h13 : Cogentic.Thm13Spec Aexp costExp)
    (h12 : Cogentic.Thm12aSpec Asplit costSplit) (c12 : ℕ → ℝ)
    (hc12 : ∃ C₀ : ℝ, ∀ N, 4 ≤ N → c12 N ≤ C₀ * Real.log N ^ 5) :
    ∃ Cfac : ℝ, ∀ N, 4 ≤ N → ¬ N.Prime →
      Cogentic.factorCost c12 Aexp costExp costSplit N ≤
        Cfac * Real.exp (3 * Real.log N ^ (3 / 4 : ℝ)) := by
  sorry

/-- **Theorem 1.1, `L_N[3/4, o(1)]` form** (§11.3). -/
theorem Cogentic.Det.theorem_1_1_littleO {Aexp : ℕ → Cogentic.ExpOutput} {costExp : ℕ → ℝ}
    {Asplit : ℕ → ℕ → ℕ} {costSplit : ℕ → ℕ → ℝ} (h13 : Cogentic.Thm13Spec Aexp costExp)
    (h12 : Cogentic.Thm12aSpec Asplit costSplit) (c12 : ℕ → ℝ)
    (hc12 : ∃ C₀ : ℝ, ∀ N, 4 ≤ N → c12 N ≤ C₀ * Real.log N ^ 5) :
    ∃ c : ℕ → ℝ, Filter.Tendsto c Filter.atTop (nhds 0) ∧ ∀ N, 4 ≤ N → ¬ N.Prime →
      Cogentic.factorCost c12 Aexp costExp costSplit N ≤
        Real.exp (c N * Real.log N ^ (3 / 4 : ℝ) * Real.log (Real.log N) ^ (1 / 4 : ℝ)) := by
  sorry

/-- The two specifications can be met (so the statements about `A_factor` are not vacuous). -/
theorem Cogentic.Det.specs_satisfiable :
    (∃ Aexp : ℕ → Cogentic.ExpOutput, ∃ cost : ℕ → ℝ, Cogentic.Thm13Spec Aexp cost) ∧
    (∃ Asplit : ℕ → ℕ → ℕ, ∃ cost : ℕ → ℕ → ℝ, Cogentic.Thm12aSpec Asplit cost) := by
  sorry

/-- **Theorem 1.2(b), output check** (p. 29): `z^{(p−1)/2} mod p = p − 1 ⇔ (z/p) = −1`. -/
theorem Cogentic.Det.theorem_1_2b_check {p : ℕ} (hp : p.Prime) (hp2 : p ≠ 2) {z : ℕ}
    (hz1 : 1 ≤ z) (hzp : z ≤ p - 1) :
    z ^ ((p - 1) / 2) % p = p - 1 ↔ jacobiSym z p = -1 := by
  sorry
