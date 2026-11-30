/-
Proofs of Lemma 3.1(1) (Miller's order test) and Lemma 3.1(2) (active character) of the
deterministic paper (§3, pp. 13–14). Natural-language proofs: `reports/proofs.md` §1–§2.
-/
import CogenticLean.Defs.SplitTest

namespace Cogentic

/-! ### `v₂` and the odd part -/

theorem v2_spec : ∀ M : ℕ, M ≠ 0 → M = 2 ^ v2 M * oddPart M ∧ Odd (oddPart M) := by
  intro M
  induction M using Nat.strong_induction_on with
  | _ M ih =>
    intro hM
    by_cases h2 : M % 2 = 0
    · have hlt : M / 2 < M := Nat.div_lt_self (Nat.pos_of_ne_zero hM) (by norm_num)
      have hM2 : M / 2 ≠ 0 := by omega
      obtain ⟨h1, h2'⟩ := ih (M / 2) hlt hM2
      have hv : v2 M = v2 (M / 2) + 1 := by
        rw [v2]; simp [hM, h2]
      have hdvd : 2 ^ v2 (M / 2) ∣ M / 2 := ⟨oddPart (M / 2), h1⟩
      have ho : oddPart M = oddPart (M / 2) := by
        unfold oddPart
        rw [hv, pow_succ, ← Nat.div_div_eq_div_mul, Nat.div_div_eq_div_mul,
          mul_comm, ← Nat.div_div_eq_div_mul]
      refine ⟨?_, ho ▸ h2'⟩
      rw [ho, hv, pow_succ, mul_comm (2 ^ v2 (M / 2)) 2, mul_assoc, ← h1]
      omega
    · have hv : v2 M = 0 := by rw [v2]; simp [h2]
      have ho : oddPart M = M := by simp [oddPart, hv]
      refine ⟨by simp [hv, ho], ?_⟩
      rw [ho, Nat.odd_iff]; omega

theorem oddPart_odd {M : ℕ} (hM : M ≠ 0) : Odd (oddPart M) := (v2_spec M hM).2

theorem two_pow_v2_mul_oddPart {M : ℕ} (hM : M ≠ 0) : 2 ^ v2 M * oddPart M = M :=
  (v2_spec M hM).1.symm

/-! ### Residues modulo `N` -/

section Residue

variable {N : ℕ}

theorem cast_pred_mod (hN : 1 < N) (b : ℕ) :
    (((b + N - 1) % N : ℕ) : ZMod N) = (b : ZMod N) - 1 := by
  rw [ZMod.natCast_mod]
  have : b + N - 1 = b + (N - 1) := by omega
  rw [this]
  push_cast [Nat.cast_sub (by omega : 1 ≤ N)]
  simp only [ZMod.natCast_self]
  ring

/-- `gcd(c, N) = N` for `c < N` exactly when `c = 0`. -/
theorem gcd_eq_self_iff {c : ℕ} (_hN : 0 < N) (hc : c < N) : Nat.gcd c N = N ↔ c = 0 := by
  constructor
  · intro h
    have : N ∣ c := h ▸ Nat.gcd_dvd_left c N
    rcases Nat.eq_zero_or_pos c with h0 | hpos
    · exact h0
    · exact absurd (Nat.le_of_dvd hpos this) (by omega)
  · rintro rfl; simp

theorem natCast_eq_zero_of_lt {c : ℕ} (hc : c < N) : (c : ZMod N) = 0 ↔ c = 0 := by
  rw [ZMod.natCast_eq_zero_iff]
  constructor
  · intro h
    rcases Nat.eq_zero_or_pos c with h0 | hpos
    · exact h0
    · exact absurd (Nat.le_of_dvd hpos h) (by omega)
  · rintro rfl; exact dvd_zero _

theorem natCast_eq_one_of_lt (hN : 1 < N) {b : ℕ} (hb : b < N) : (b : ZMod N) = 1 ↔ b = 1 := by
  have h1 : ((1 : ℕ) : ZMod N) = 1 := Nat.cast_one
  rw [← h1, ZMod.natCast_eq_natCast_iff', Nat.mod_eq_of_lt hb, Nat.mod_eq_of_lt hN]

/-- The three cases of `g = gcd((b − 1) mod N, N)` for `0 ≤ b < N`: `g` is a nontrivial divisor,
or `b = 1` (`g = N`), or `b − 1` is a unit modulo `N` (`g = 1`). -/
theorem gcd_pred_cases (hN : 1 < N) {b : ℕ} (hb : b < N)
    (hg : ¬ (1 < Nat.gcd ((b + N - 1) % N) N ∧ Nat.gcd ((b + N - 1) % N) N < N)) :
    b = 1 ∨ IsUnit ((b : ZMod N) - 1) := by
  set c := (b + N - 1) % N with hc
  have hcN : c < N := Nat.mod_lt _ (by omega)
  have hpos : 0 < Nat.gcd c N := Nat.gcd_pos_of_pos_right _ (by omega)
  have hle : Nat.gcd c N ≤ N := Nat.le_of_dvd (by omega) (Nat.gcd_dvd_right _ _)
  rcases Nat.lt_or_ge 1 (Nat.gcd c N) with h1 | h1
  · -- `g = N`
    have hgN : Nat.gcd c N = N := by
      by_contra h; exact hg ⟨h1, lt_of_le_of_ne hle h⟩
    have hc0 : c = 0 := (gcd_eq_self_iff (by omega) hcN).1 hgN
    left
    have : (b : ZMod N) - 1 = 0 := by
      rw [← cast_pred_mod hN b, ← hc, hc0, Nat.cast_zero]
    exact (natCast_eq_one_of_lt hN hb).1 (sub_eq_zero.1 this)
  · -- `g = 1`
    right
    have hg1 : Nat.gcd c N = 1 := by omega
    rw [← cast_pred_mod hN b, ← hc, ZMod.isUnit_iff_coprime]
    exact hg1

end Residue

/-! ### The loop -/

theorem splitLoop_spec {N : ℕ} (hN : 1 < N) (b₀ : ℕ) (x : ZMod N) :
    ∀ n k b, b < N → (b : ZMod N) = x ^ 2 ^ k → (1 ≤ k → IsUnit (x ^ 2 ^ (k - 1) - 1)) →
      (∀ g, splitLoop N b₀ k b n = .factor g → 1 < g ∧ g < N ∧ g ∣ N) ∧
      (∀ r b', splitLoop N b₀ k b n = .order r b' →
        b' = b₀ ∧ k ≤ r ∧ r ≤ k + n ∧ x ^ 2 ^ r = 1 ∧ (1 ≤ r → IsUnit (x ^ 2 ^ (r - 1) - 1))) ∧
      splitLoop N b₀ k b n ≠ .trivial ∧
      (splitLoop N b₀ k b n = .fail → IsUnit (x ^ 2 ^ (k + n) - 1)) := by
  intro n
  induction n with
  | zero =>
    intro k b hb hbx hprev
    rw [splitLoop]
    split_ifs with hg h1
    · refine ⟨?_, ?_, ?_, ?_⟩
      · rintro g ⟨⟩; exact ⟨hg.1, hg.2, Nat.gcd_dvd_right _ _⟩
      · rintro r b' ⟨⟩
      · simp
      · simp
    · refine ⟨?_, ?_, ?_, ?_⟩
      · rintro g ⟨⟩
      · rintro r b' ⟨⟩
        refine ⟨rfl, le_rfl, by omega, ?_, hprev⟩
        rw [← hbx, h1, Nat.cast_one]
      · simp
      · simp
    · rcases gcd_pred_cases hN hb hg with h | h
      · exact absurd h h1
      · refine ⟨?_, ?_, ?_, ?_⟩
        · rintro g ⟨⟩
        · rintro r b' ⟨⟩
        · simp
        · intro _; simpa [hbx] using h
  | succ n ih =>
    intro k b hb hbx hprev
    rw [splitLoop]
    split_ifs with hg h1
    · refine ⟨?_, ?_, ?_, ?_⟩
      · rintro g ⟨⟩; exact ⟨hg.1, hg.2, Nat.gcd_dvd_right _ _⟩
      · rintro r b' ⟨⟩
      · simp
      · simp
    · refine ⟨?_, ?_, ?_, ?_⟩
      · rintro g ⟨⟩
      · rintro r b' ⟨⟩
        refine ⟨rfl, le_rfl, by omega, ?_, hprev⟩
        rw [← hbx, h1, Nat.cast_one]
      · simp
      · simp
    · rcases gcd_pred_cases hN hb hg with h | h
      · exact absurd h h1
      · have hb' : b ^ 2 % N < N := Nat.mod_lt _ (by omega)
        have hbx' : ((b ^ 2 % N : ℕ) : ZMod N) = x ^ 2 ^ (k + 1) := by
          rw [ZMod.natCast_mod, Nat.cast_pow, hbx, ← pow_mul, ← pow_succ]
        have hprev' : 1 ≤ k + 1 → IsUnit (x ^ 2 ^ (k + 1 - 1) - 1) := by
          intro _; simpa [hbx] using h
        obtain ⟨i1, i2, i3, i4⟩ := ih (k + 1) (b ^ 2 % N) hb' hbx' hprev'
        refine ⟨i1, ?_, i3, ?_⟩
        · intro r b' hr
          obtain ⟨a1, a2, a3, a4, a5⟩ := i2 r b' hr
          exact ⟨a1, by omega, by omega, a4, a5⟩
        · intro hf
          have := i4 hf
          rwa [show k + 1 + n = k + (n + 1) by omega] at this

/-! ### Lemma 3.1(1) -/

section Lemma311

variable {N M : ℕ}

/-- `z mod N` as a natural number. -/
theorem toNat_emod_spec (hN : 0 < N) (z : ℤ) :
    (z % (N : ℤ)).toNat < N ∧ (((z % (N : ℤ)).toNat : ℕ) : ZMod N) = (z : ZMod N) := by
  have h0 : 0 ≤ z % (N : ℤ) := Int.emod_nonneg _ (by exact_mod_cast hN.ne')
  have h1 : z % (N : ℤ) < N := Int.emod_lt_of_pos _ (by exact_mod_cast hN)
  refine ⟨by omega, ?_⟩
  have : (((z % (N : ℤ)).toNat : ℕ) : ℤ) = z % (N : ℤ) := Int.toNat_of_nonneg h0
  rw [← Int.cast_natCast, this, ZMod.intCast_mod]

/-- `y² = 1` and `y − 1` a unit force `y = −1`. -/
theorem eq_neg_one_of_sq {R : Type*} [CommRing R] {y : R} (hy : y ^ 2 = 1) (hu : IsUnit (y - 1)) :
    y = -1 := by
  have : (y - 1) * (y + 1) = 0 := by ring_nf; rw [hy]; ring
  have := hu.mul_right_eq_zero.1 this
  linear_combination this

/-- The order of `x` in any quotient where `x^{2^r} = 1` and (for `r ≥ 1`) `x^{2^{r−1}} = −1 ≠ 1`. -/
theorem orderOf_eq_two_pow {R : Type*} [CommRing R] {y : R} {r : ℕ} (hr : y ^ 2 ^ r = 1)
    (hneg : 1 ≤ r → y ^ 2 ^ (r - 1) = -1) (hne : (-1 : R) ≠ 1) : orderOf y = 2 ^ r := by
  rcases Nat.eq_zero_or_pos r with rfl | hpos
  · simpa using hr
  · obtain ⟨s, rfl⟩ : ∃ s, r = s + 1 := ⟨r - 1, by omega⟩
    apply orderOf_eq_prime_pow
    · rw [show s + 1 - 1 = s by omega] at hneg
      rw [hneg (by omega)]; exact hne
    · exact hr

theorem neg_one_ne_one_of_odd {n : ℕ} (hn : 3 ≤ n) : (-1 : ZMod n) ≠ 1 := by
  have : Fact (2 < n) := ⟨by omega⟩
  exact ZMod.neg_one_ne_one

/-- Lemma 3.1(1) of the deterministic paper. -/
theorem lemma_3_1_1 (hNodd : Odd N) (hN3 : 3 ≤ N) (_hMeven : Even M) (hM0 : 0 < M)
    (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (z : ℤ) :
    (splitTest N M z = .trivial ↔ (N : ℤ) ∣ z) ∧
    splitTest N M z ≠ .fail ∧
    (∀ g, splitTest N M z = .factor g → 1 < g ∧ g < N ∧ g ∣ N) ∧
    (∀ r b₀, splitTest N M z = .order r b₀ →
      b₀ < N ∧ r ≤ v2 M ∧ (b₀ : ZMod N) = (z : ZMod N) ^ oddPart M ∧
      (b₀ : ZMod N) ^ 2 ^ r = 1 ∧ (1 ≤ r → (b₀ : ZMod N) ^ 2 ^ (r - 1) = -1) ∧
      (∀ p, p.Prime → p ∣ N → 2 ^ r ∣ p - 1) ∧
      ∀ p a, p.Prime → 1 ≤ a → p ^ a ∣ N → orderOf (b₀ : ZMod (p ^ a)) = 2 ^ r) := by
  have hN1 : 1 < N := by omega
  have hNpos : 0 < N := by omega
  obtain ⟨hz₀N, hz₀cast⟩ := toNat_emod_spec hNpos z
  set z₀ := (z % (N : ℤ)).toNat with hz₀
  have hz₀zero : z₀ = 0 ↔ (N : ℤ) ∣ z := by
    rw [← natCast_eq_zero_of_lt hz₀N, hz₀cast, ZMod.intCast_zmod_eq_zero_iff_dvd]
  -- the core facts when `z₀ ≠ 0` and `gcd(z₀, N)` is trivial
  have core : z₀ ≠ 0 → ¬ (1 < Nat.gcd z₀ N ∧ Nat.gcd z₀ N < N) →
      let b₀ := z₀ ^ oddPart M % N
      (∀ g, splitLoop N b₀ 0 b₀ (v2 M) = .factor g → 1 < g ∧ g < N ∧ g ∣ N) ∧
      (∀ r b', splitLoop N b₀ 0 b₀ (v2 M) = .order r b' →
        b' < N ∧ r ≤ v2 M ∧ (b' : ZMod N) = (z : ZMod N) ^ oddPart M ∧
        (b' : ZMod N) ^ 2 ^ r = 1 ∧ (1 ≤ r → (b' : ZMod N) ^ 2 ^ (r - 1) = -1) ∧
        (∀ p, p.Prime → p ∣ N → 2 ^ r ∣ p - 1) ∧
        ∀ p a, p.Prime → 1 ≤ a → p ^ a ∣ N → orderOf (b' : ZMod (p ^ a)) = 2 ^ r) ∧
      splitLoop N b₀ 0 b₀ (v2 M) ≠ .trivial ∧
      splitLoop N b₀ 0 b₀ (v2 M) ≠ .fail := by
    intro hz0 hg
    -- `gcd(z₀, N) = 1`
    have hcop : Nat.Coprime z₀ N := by
      have hpos : 0 < Nat.gcd z₀ N := Nat.gcd_pos_of_pos_right _ hNpos
      have hle : Nat.gcd z₀ N ≤ N := Nat.le_of_dvd hNpos (Nat.gcd_dvd_right _ _)
      rcases Nat.lt_or_ge 1 (Nat.gcd z₀ N) with h1 | h1
      · have hgN : Nat.gcd z₀ N = N := by
          by_contra h; exact hg ⟨h1, lt_of_le_of_ne hle h⟩
        exact absurd ((gcd_eq_self_iff hNpos hz₀N).1 hgN) hz0
      · show Nat.gcd z₀ N = 1
        omega
    intro b₀
    have hb₀N : b₀ < N := Nat.mod_lt _ hNpos
    set x : ZMod N := (b₀ : ZMod N) with hx
    have hxz : x = (z : ZMod N) ^ oddPart M := by
      rw [hx, ZMod.natCast_mod, Nat.cast_pow, hz₀cast]
    obtain ⟨l1, l2, l3, l4⟩ :=
      splitLoop_spec hN1 b₀ x (v2 M) 0 b₀ hb₀N (by simp [hx]) (by intro h; omega)
    -- every prime `p ∣ N` kills `x^{2^t} − 1`
    have hkill : ∀ p (hp : p.Prime) (hpN : p ∣ N),
        ZMod.castHom hpN (ZMod p) (x ^ 2 ^ v2 M) = 1 := by
      intro p hp hpN
      have := Fact.mk hp
      have hz0p : ((z₀ : ℕ) : ZMod p) ≠ 0 := by
        rw [Ne, ZMod.natCast_eq_zero_iff]
        intro hpz
        exact hp.one_lt.ne' (Nat.dvd_one.1 (hcop ▸ Nat.dvd_gcd hpz hpN))
      have hzp : ((z : ℤ) : ZMod p) = ((z₀ : ℕ) : ZMod p) := by
        have := congrArg (ZMod.castHom hpN (ZMod p)) hz₀cast
        simpa using this.symm
      rw [map_pow, hxz, map_pow, map_intCast, hzp, ← pow_mul, mul_comm,
        two_pow_v2_mul_oddPart hM0.ne']
      obtain ⟨c, hc⟩ := hP p hp hpN
      rw [hc, pow_mul, ZMod.pow_card_sub_one_eq_one hz0p, one_pow]
    refine ⟨l1, ?_, l3, ?_⟩
    · intro r b' hr
      obtain ⟨rfl, -, hrt, hpow, hunit⟩ := l2 r b' hr
      have hneg : 1 ≤ r → x ^ 2 ^ (r - 1) = -1 := by
        intro h1
        apply eq_neg_one_of_sq _ (hunit h1)
        rw [← pow_mul, ← pow_succ, show r - 1 + 1 = r by omega, hpow]
      have hord : ∀ p a, p.Prime → 1 ≤ a → p ^ a ∣ N → orderOf (b₀ : ZMod (p ^ a)) = 2 ^ r := by
        intro p a hp ha hpa
        have hp2 : p ≠ 2 := by
          rintro rfl
          have : 2 ∣ N := (dvd_pow_self 2 (by omega)).trans hpa
          exact (Nat.not_even_iff_odd.2 hNodd) (even_iff_two_dvd.2 this)
        have hpa3 : 3 ≤ p ^ a := by
          have := hp.two_le
          have : p ≤ p ^ a := Nat.le_self_pow (by omega) p
          omega
        set φ := ZMod.castHom hpa (ZMod (p ^ a))
        have hφ : φ x = (b₀ : ZMod (p ^ a)) := by rw [hx, map_natCast]
        rw [← hφ]
        apply orderOf_eq_two_pow
        · rw [← map_pow, hpow, map_one]
        · intro h1; rw [← map_pow, hneg h1, map_neg, map_one]
        · exact neg_one_ne_one_of_odd hpa3
      refine ⟨hb₀N, by omega, hxz, hpow, hneg, ?_, hord⟩
      intro p hp hpN
      have := Fact.mk hp
      have ho := hord p 1 hp le_rfl (by simpa using hpN)
      rw [pow_one] at ho
      have hne : (b₀ : ZMod p) ≠ 0 := by
        intro h0
        rw [h0, orderOf_eq_zero_iff'.2] at ho
        · exact (pow_ne_zero r two_ne_zero) ho.symm
        · intro n hn; rw [zero_pow hn.ne']; exact zero_ne_one
      exact ho ▸ ZMod.orderOf_dvd_card_sub_one hne
    · intro hf
      have hu := l4 hf
      obtain ⟨p, hp, hpN⟩ := Nat.exists_prime_and_dvd (show N ≠ 1 by omega)
      have := Fact.mk hp
      have hu' := hu.map (ZMod.castHom hpN (ZMod p))
      rw [map_sub, map_one, zero_add, hkill p hp hpN, sub_self] at hu'
      exact not_isUnit_zero hu'
  -- now unfold `splitTest`
  unfold splitTest
  simp only []
  split_ifs with h0 hg
  · refine ⟨⟨fun _ => hz₀zero.1 h0, fun _ => rfl⟩, by simp, by simp, by simp⟩
  · refine ⟨⟨by simp, fun h => absurd (hz₀zero.2 h) h0⟩, by simp, ?_, by simp⟩
    rintro g ⟨⟩; exact ⟨hg.1, hg.2, Nat.gcd_dvd_right _ _⟩
  · obtain ⟨c1, c2, c3, c4⟩ := core h0 hg
    exact ⟨⟨fun h => absurd h c3, fun h => absurd (hz₀zero.2 h) h0⟩, c4, c1, c2⟩

end Lemma311

/-! ### Lemma 3.1(2) -/

section Lemma312

variable {N M : ℕ}

/-- `2^r ∣ n ↔ r ≤ v₂(n)` for `n ≠ 0`. -/
theorem two_pow_dvd_iff_le_v2 {n r : ℕ} (hn : n ≠ 0) : 2 ^ r ∣ n ↔ r ≤ v2 n := by
  obtain ⟨h1, h2⟩ := v2_spec n hn
  constructor
  · intro h
    by_contra hlt
    rw [not_le] at hlt
    have h' : 2 ^ (v2 n + 1) ∣ n := (pow_dvd_pow 2 hlt).trans h
    have h'' : 2 ^ v2 n * 2 ∣ 2 ^ v2 n * oddPart n := by rw [← pow_succ, ← h1]; exact h'
    have h2u : 2 ∣ oddPart n :=
      (Nat.mul_dvd_mul_iff_left (by positivity : 0 < 2 ^ v2 n)).1 h''
    exact (Nat.not_even_iff_odd.2 h2) (even_iff_two_dvd.2 h2u)
  · intro h
    exact (pow_dvd_pow 2 h).trans ⟨oddPart n, h1⟩

/-- Euler's criterion for `b₀ = z^u` with `u` odd: `b₀^{(q−1)/2} ≡ (z/q)`. -/
theorem pow_half_eq_legendre {q : ℕ} [Fact q.Prime] {u : ℕ} (hu : Odd u) (z : ℤ)
    (hz : legendreSym q z ≠ 0) :
    (((z : ZMod q) ^ u) ^ (q / 2)) = (legendreSym q z : ZMod q) := by
  rw [← pow_mul, mul_comm, pow_mul, ← legendreSym.eq_pow]
  rcases legendreSym.eq_one_or_neg_one q (a := z) (by rwa [Ne, legendreSym.eq_zero_iff] at hz)
    with h | h
  · rw [h]; simp
  · rw [h]; push_cast; exact hu.neg_one_pow

/-- The 2-adic bounds on `r` in `ORDER(r, b₀)` from one prime factor `q`: `r ≤ v₂(q − 1)`
always, `r ≥ v₂(q − 1)` if `(z/q) = −1`, `r < v₂(q − 1)` if `(z/q) = 1`. -/
theorem order_bounds (hNodd : Odd N) (hN3 : 3 ≤ N) (hMeven : Even M) (hM0 : 0 < M)
    (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (z : ℤ) {r b₀ : ℕ}
    (hr : splitTest N M z = .order r b₀) {q : ℕ} (hq : q.Prime) (hqN : q ∣ N) :
    r ≤ e2 q ∧ (jacobiSym z q = -1 → e2 q ≤ r) ∧ (jacobiSym z q = 1 → r + 1 ≤ e2 q) := by
  have hfact := Fact.mk hq
  obtain ⟨-, -, -, h4⟩ := lemma_3_1_1 hNodd hN3 hMeven hM0 hP z
  obtain ⟨-, -, hb, -, -, hdvd, hord⟩ := h4 r b₀ hr
  have hq2 : q ≠ 2 := by
    rintro rfl
    exact (Nat.not_even_iff_odd.2 hNodd) (even_iff_two_dvd.2 hqN)
  have hq3 : 3 ≤ q := by have := hq.two_le; omega
  have hqodd : q % 2 = 1 := Nat.odd_iff.1 (hq.odd_of_ne_two hq2)
  have hq1 : q - 1 ≠ 0 := by omega
  have hsplit : q - 1 = 2 * (q / 2) := by omega
  have ho := hord q 1 hq le_rfl (by simpa using hqN)
  rw [pow_one] at ho
  have hbq : (b₀ : ZMod q) = (z : ZMod q) ^ oddPart M := by
    have := congrArg (ZMod.castHom hqN (ZMod q)) hb
    rwa [map_natCast, map_pow, map_intCast] at this
  have hu : Odd (oddPart M) := oddPart_odd hM0.ne'
  refine ⟨(two_pow_dvd_iff_le_v2 hq1).1 (hdvd q hq hqN), ?_, ?_⟩
  · intro hJ
    have hL : legendreSym q z = -1 := by rw [jacobiSym.legendreSym.to_jacobiSym]; exact hJ
    have hpow := pow_half_eq_legendre hu z (by rw [hL]; norm_num)
    rw [hL, ← hbq] at hpow
    by_contra hlt
    rw [not_le] at hlt
    have h1 : 2 ^ (r + 1) ∣ q - 1 := (two_pow_dvd_iff_le_v2 hq1).2 (by unfold e2 at hlt; omega)
    have h2 : 2 ^ r ∣ q / 2 := by
      rw [hsplit, pow_succ, mul_comm] at h1
      exact (Nat.mul_dvd_mul_iff_left (by norm_num : 0 < 2)).1 h1
    rw [← ho] at h2
    have := orderOf_dvd_iff_pow_eq_one.1 h2
    rw [this] at hpow
    push_cast at hpow
    exact neg_one_ne_one_of_odd hq3 hpow.symm
  · intro hJ
    have hL : legendreSym q z = 1 := by rw [jacobiSym.legendreSym.to_jacobiSym]; exact hJ
    have hpow := pow_half_eq_legendre hu z (by rw [hL]; norm_num)
    rw [hL, ← hbq] at hpow
    push_cast at hpow
    have h2 : 2 ^ r ∣ q / 2 := ho ▸ orderOf_dvd_of_pow_eq_one hpow
    have h1 : 2 ^ (r + 1) ∣ q - 1 := by
      rw [hsplit, pow_succ, mul_comm]; exact Nat.mul_dvd_mul_left 2 h2
    exact (two_pow_dvd_iff_le_v2 hq1).1 h1

/-- **Lemma 3.1(2′)** (two-prime criterion): if `(z/p) = −1` for a prime `p ∣ N`, and another
prime `p' ∣ N` has `v₂(p' − 1) < v₂(p − 1)`, or `v₂(p' − 1) ≤ v₂(p − 1)` and `(z/p') = 1`, then
`SplitTest(N, M̃, z)` returns a nontrivial divisor of `N`. -/
theorem lemma_3_1_2_general (hNodd : Odd N) (hN3 : 3 ≤ N) (hMeven : Even M) (hM0 : 0 < M)
    (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (z : ℤ) {p p' : ℕ} (hp : p.Prime) (hp' : p'.Prime)
    (hpN : p ∣ N) (hp'N : p' ∣ N) (hz : jacobiSym z p = -1)
    (h : e2 p' < e2 p ∨ (e2 p' ≤ e2 p ∧ jacobiSym z p' = 1)) :
    ∃ g, splitTest N M z = .factor g ∧ 1 < g ∧ g < N ∧ g ∣ N := by
  obtain ⟨h1, h2, h3, -⟩ := lemma_3_1_1 hNodd hN3 hMeven hM0 hP z
  match hs : splitTest N M z with
  | .factor g => exact ⟨g, rfl, h3 g hs⟩
  | .fail => exact absurd hs h2
  | .trivial =>
    exfalso
    have hdz : (N : ℤ) ∣ z := h1.1 hs
    have := Fact.mk hp
    have hpz : (z : ZMod p) = 0 := by
      rw [ZMod.intCast_zmod_eq_zero_iff_dvd]
      exact (Int.natCast_dvd_natCast.2 hpN).trans hdz
    rw [← jacobiSym.legendreSym.to_jacobiSym, (legendreSym.eq_zero_iff p z).2 hpz] at hz
    norm_num at hz
  | .order r b₀ =>
    exfalso
    obtain ⟨-, hlow, -⟩ := order_bounds hNodd hN3 hMeven hM0 hP z hs hp hpN
    obtain ⟨hup', -, hpos'⟩ := order_bounds hNodd hN3 hMeven hM0 hP z hs hp' hp'N
    have := hlow hz
    rcases h with h | ⟨h, h'⟩
    · omega
    · have := hpos' h'; omega

/-! #### The active modulus -/

theorem foldr_max_ge : ∀ (l : List ℕ), ∀ x ∈ l, x ≤ l.foldr max 0
  | [], x, hx => by simp at hx
  | a :: l, x, hx => by
    simp only [List.foldr_cons]
    rcases List.mem_cons.1 hx with rfl | hx
    · exact le_max_left _ _
    · exact (foldr_max_ge l x hx).trans (le_max_right _ _)

theorem foldr_max_mem : ∀ (l : List ℕ), l ≠ [] → l.foldr max 0 ∈ l
  | [], h => absurd rfl h
  | a :: l, _ => by
    simp only [List.foldr_cons]
    rcases l with _ | ⟨b, l'⟩
    · simp
    · have ih := foldr_max_mem (b :: l') (by simp)
      rcases le_total a ((b :: l').foldr max 0) with h | h
      · rw [max_eq_right h]; exact List.mem_cons_of_mem _ ih
      · rw [max_eq_left h]; exact List.mem_cons_self

/-- The active modulus is `p₁p₂` (two distinct primes dividing `N`) when all `v₂(pᵢ − 1)` agree,
and otherwise a prime `pz ∣ N` with `v₂(pz − 1)` maximal and some prime `p' ∣ N` with smaller
`v₂(p' − 1)`. -/
theorem activeModulus_cases {N : ℕ} (hN : N ≠ 0) (h2 : 2 ≤ N.primeFactors.card) :
    (∃ p₁ p₂, p₁.Prime ∧ p₂.Prime ∧ p₁ ∣ N ∧ p₂ ∣ N ∧ p₁ ≠ p₂ ∧ e2 p₁ = e2 p₂ ∧
      activeModulus N = p₁ * p₂) ∨
    (∃ p p', p.Prime ∧ p'.Prime ∧ p ∣ N ∧ p' ∣ N ∧ e2 p' < e2 p ∧ activeModulus N = p) := by
  set ps := N.primeFactorsList.dedup with hps
  have hmem : ∀ p, p ∈ ps ↔ p.Prime ∧ p ∣ N := by
    intro p; rw [hps, List.mem_dedup, Nat.mem_primeFactorsList hN]
  have hnd : ps.Nodup := List.nodup_dedup _
  have hlen : 2 ≤ ps.length := by
    have : N.primeFactors = ps.toFinset := by
      ext p; simp [hmem, Nat.mem_primeFactors, hN]
    rw [this, List.toFinset_card_of_nodup hnd] at h2
    exact h2
  set es := ps.map e2 with hes
  unfold activeModulus
  simp only []
  rw [← hps, ← hes]
  split_ifs with hall
  · -- all equal
    left
    obtain ⟨a, b, rest, hab⟩ : ∃ a b rest, ps = a :: b :: rest := by
      match ps, hlen with
      | a :: b :: rest, _ => exact ⟨a, b, rest, rfl⟩
    have ha : a ∈ ps := by rw [hab]; simp
    have hb : b ∈ ps := by rw [hab]; simp
    have hne : a ≠ b := by
      have := hnd; rw [hab] at this
      intro h; subst h; simp at this
    have heq : e2 a = e2 b := by
      have hall' := List.all_eq_true.1 hall
      have hea := hall' (e2 a) (List.mem_map_of_mem ha)
      have heb := hall' (e2 b) (List.mem_map_of_mem hb)
      have hhead : es.headD 0 = e2 a := by rw [hes, hab]; rfl
      rw [hhead] at hea heb
      simp at heb
      exact heb.symm
    refine ⟨a, b, ((hmem a).1 ha).1, ((hmem b).1 hb).1, ((hmem a).1 ha).2, ((hmem b).1 hb).2,
      hne, heq, ?_⟩
    rw [hab]; rfl
  · right
    have hes_ne : es ≠ [] := by
      rw [hes]; intro h; rw [List.map_eq_nil_iff] at h; rw [h] at hlen; simp at hlen
    set m := es.foldr max 0 with hm
    obtain ⟨p, hpmem, hpm⟩ : ∃ p ∈ ps, e2 p = m := by
      have := foldr_max_mem es hes_ne
      rw [hes, List.mem_map] at this
      obtain ⟨p, hp, hpe⟩ := this
      exact ⟨p, hp, by rw [hpe, ← hes]⟩
    obtain ⟨p', hp'mem, hp'lt⟩ : ∃ p' ∈ ps, e2 p' < m := by
      by_contra hcon
      simp only [not_exists, not_and, not_lt] at hcon
      apply hall
      rw [List.all_eq_true]
      intro x hx
      have hxm : x = m := by
        obtain ⟨q, hq, rfl⟩ := List.mem_map.1 (hes ▸ hx)
        exact le_antisymm (foldr_max_ge es _ (hes ▸ List.mem_map_of_mem hq)) (hcon q hq)
      have hhm : es.headD 0 = m := by
        obtain ⟨a, l, hal⟩ : ∃ a l, es = a :: l := by
          match es, hes_ne with
          | a :: l, _ => exact ⟨a, l, rfl⟩
        rw [hal]
        simp only [List.headD_cons]
        obtain ⟨q, hq, hqa⟩ := List.mem_map.1 (hes ▸ (hal ▸ List.mem_cons_self : a ∈ es))
        rw [← hqa]
        exact le_antisymm (foldr_max_ge es _ (hes ▸ List.mem_map_of_mem hq)) (hcon q hq)
      simp only [hxm, hhm, beq_self_eq_true]
    have hfind : ∃ pz, ps.find? (fun q => e2 q == m) = some pz := by
      cases hf : ps.find? (fun q => e2 q == m) with
      | none =>
        rw [List.find?_eq_none] at hf
        exact absurd (by simpa using hpm) (hf p hpmem)
      | some x => exact ⟨x, rfl⟩
    obtain ⟨q, hq⟩ := hfind
    have hqmem : q ∈ ps := List.mem_of_find?_eq_some hq
    have hqm : e2 q = m := by simpa using List.find?_some hq
    refine ⟨q, p', ((hmem q).1 hqmem).1, ((hmem p').1 hp'mem).1, ((hmem q).1 hqmem).2,
      ((hmem p').1 hp'mem).2, by omega, ?_⟩
    rw [hq]; rfl

/-- **Lemma 3.1(2)**: for odd `N` with at least two distinct prime factors, if the active
character `χ(z) = J(z | q)` takes the value `−1`, `SplitTest(N, M̃, z)` returns a nontrivial
divisor of `N`. -/
theorem lemma_3_1_2 (hNodd : Odd N) (hN3 : 3 ≤ N) (h2 : 2 ≤ N.primeFactors.card)
    (hMeven : Even M) (hM0 : 0 < M) (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (z : ℤ)
    (hz : activeChar N z = -1) :
    ∃ g, splitTest N M z = .factor g ∧ 1 < g ∧ g < N ∧ g ∣ N := by
  unfold activeChar at hz
  rcases activeModulus_cases (by omega) h2 with
    ⟨p₁, p₂, hp₁, hp₂, hp₁N, hp₂N, -, he, hq⟩ | ⟨p, p', hp, hp', hpN, hp'N, hlt, hq⟩
  · rw [hq] at hz
    have : NeZero p₁ := ⟨hp₁.ne_zero⟩
    have : NeZero p₂ := ⟨hp₂.ne_zero⟩
    rw [jacobiSym.mul_right] at hz
    rcases jacobiSym.trichotomy z p₁ with h1 | h1 | h1 <;>
      rcases jacobiSym.trichotomy z p₂ with h2 | h2 | h2 <;>
      rw [h1, h2] at hz <;> norm_num at hz
    · exact lemma_3_1_2_general hNodd hN3 hMeven hM0 hP z hp₂ hp₁ hp₂N hp₁N h2
        (Or.inr ⟨he.le, h1⟩)
    · exact lemma_3_1_2_general hNodd hN3 hMeven hM0 hP z hp₁ hp₂ hp₁N hp₂N h1
        (Or.inr ⟨he.ge, h2⟩)
  · rw [hq] at hz
    exact lemma_3_1_2_general hNodd hN3 hMeven hM0 hP z hp hp' hpN hp'N hz (Or.inl hlt)

/-- The facts on `q` used later in the paper: `q ∣ N`, `P⁻(N) ≤ q`, and `q` is a prime or a
product of two distinct primes. -/
theorem activeModulus_spec {N : ℕ} (hN : N ≠ 0) (h2 : 2 ≤ N.primeFactors.card) :
    activeModulus N ∣ N ∧ N.minFac ≤ activeModulus N ∧
    ((activeModulus N).Prime ∨
      ∃ p₁ p₂, p₁.Prime ∧ p₂.Prime ∧ p₁ ≠ p₂ ∧ activeModulus N = p₁ * p₂) := by
  rcases activeModulus_cases hN h2 with
    ⟨p₁, p₂, hp₁, hp₂, hp₁N, hp₂N, hne, -, hq⟩ | ⟨p, p', hp, -, hpN, -, -, hq⟩
  · rw [hq]
    refine ⟨Nat.Coprime.mul_dvd_of_dvd_of_dvd ((Nat.coprime_primes hp₁ hp₂).2 hne) hp₁N hp₂N,
      ?_, Or.inr ⟨p₁, p₂, hp₁, hp₂, hne, rfl⟩⟩
    exact (Nat.minFac_le_of_dvd hp₁.two_le hp₁N).trans (Nat.le_mul_of_pos_right _ hp₂.pos)
  · rw [hq]
    exact ⟨hpN, Nat.minFac_le_of_dvd hp.two_le hpN, Or.inl hp⟩

end Lemma312

end Cogentic
