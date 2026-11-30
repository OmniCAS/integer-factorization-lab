/-
The output check of `A_qnr` (Theorem 1.2(b), p. 29): for an odd prime `p` and `1 ≤ z ≤ p − 1`,
`z^{(p−1)/2} mod p = p − 1` exactly when `(z/p) = −1` (Euler's criterion).
-/
import Mathlib

namespace Cogentic

theorem qnr_check {p : ℕ} (hp : p.Prime) (hp2 : p ≠ 2) {z : ℕ} (hz1 : 1 ≤ z) (hzp : z ≤ p - 1) :
    z ^ ((p - 1) / 2) % p = p - 1 ↔ jacobiSym z p = -1 := by
  have := Fact.mk hp
  have hp3 : 3 ≤ p := by have := hp.two_le; omega
  have hodd : p % 2 = 1 := Nat.odd_iff.1 (hp.odd_of_ne_two hp2)
  have hhalf : p / 2 = (p - 1) / 2 := by omega
  -- the residue statement in `ZMod p`
  have hres : z ^ ((p - 1) / 2) % p = p - 1 ↔ ((z : ZMod p) ^ ((p - 1) / 2) = -1) := by
    have hm1 : ((p - 1 : ℕ) : ZMod p) = -1 := by
      rw [Nat.cast_sub (by omega), ZMod.natCast_self, Nat.cast_one, zero_sub]
    rw [← hm1, ← Nat.cast_pow, ZMod.natCast_eq_natCast_iff', Nat.mod_eq_of_lt (by omega : p - 1 < p)]
  rw [hres, ← jacobiSym.legendreSym.to_jacobiSym]
  have hz0 : ((z : ℤ) : ZMod p) ≠ 0 := by
    rw [Int.cast_natCast, Ne, ZMod.natCast_eq_zero_iff]
    intro h; have := Nat.le_of_dvd (by omega) h; omega
  have heq := legendreSym.eq_pow p (z : ℤ)
  rw [Int.cast_natCast, hhalf] at heq
  rw [← heq]
  rcases legendreSym.eq_one_or_neg_one p hz0 with h | h
  · rw [h]
    have hne : (1 : ZMod p) ≠ -1 := by
      have : Fact (2 < p) := ⟨by omega⟩
      exact fun e => ZMod.neg_one_ne_one e.symm
    simp [hne]
  · rw [h]; simp

end Cogentic
