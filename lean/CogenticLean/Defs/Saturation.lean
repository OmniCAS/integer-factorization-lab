/-
Trusted definition for Lemma 11.1 of the deterministic paper (§11.1, p. 55).

`Cogentic.Lidx K = ∏_{p' ≤ K prime} p'^{e_{p'}}` with `e_{p'} = max{a ≥ 1 : p'^a ≤ K}`
(`Nat.log p' K` is the largest `a` with `p'^a ≤ K`).
-/
import Mathlib

namespace Cogentic

/-- `L_idx := ∏_{p' ≤ K_idx prime} (p')^{e_{p'}}`, `e_{p'} := max{a ∈ ℤ≥1 : (p')^a ≤ K_idx}`. -/
def Lidx (K : ℕ) : ℕ := ∏ p ∈ (Finset.range (K + 1)).filter Nat.Prime, p ^ Nat.log p K

end Cogentic
