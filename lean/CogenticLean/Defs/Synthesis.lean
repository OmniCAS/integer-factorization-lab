/-
Trusted definitions for §11.3 of the deterministic paper ("Synthesis: Proof of Theorem 1.1",
pp. 56–57): the specifications of Theorems 1.2(a) and 1.3 as properties of abstract algorithms with
abstract costs, and the algorithm `A_factor` built from them.

Costs are real numbers attached to each run; the theorem only uses the cost bounds that the two
specifications state, plus the paper's `O((ln N)^5)` for Steps 1–2.
-/
import Mathlib

namespace Cogentic

/-- `N` is a perfect power: `N = x^k` with `x ≥ 2`, `k ≥ 2`. -/
def IsPerfectPower (N : ℕ) : Prop := ∃ x k, 2 ≤ x ∧ 2 ≤ k ∧ x ^ k = N

/-- Step 2 of `A_factor`: the least `x ≥ 2` with `x^k = N` for some `2 ≤ k ≤ ⌊log₂ N⌋`, if any.
(The paper finds such an `x` by binary search for each `k ≤ b_N`; only the answer matters here.) -/
def ppRoot (N : ℕ) : Option ℕ :=
  (List.range (N + 1)).find? fun x =>
    decide (2 ≤ x) && (List.range (Nat.log 2 N + 1)).any fun k => decide (2 ≤ k) && x ^ k == N

/-- The two possible outputs of `A_exp` (Theorem 1.3): a divisor `d'`, or an exponent `M̃`. -/
inductive ExpOutput where
  | divisor (d : ℕ)
  | multiple (M : ℕ)

/-- **Theorem 1.3** as a specification of an algorithm `Aexp` with cost `cost`: on every odd
composite non-perfect-power `N ≥ 9` it outputs a nontrivial divisor of `N`, or an even `M̃ ≥ 2`
with `(p − 1) ∣ M̃` for every prime `p ∣ N` and `ln M̃ ≤ exp((ln N)^{0.65})`; its cost is at most
`C_exp · exp(3 (ln N)^{3/4})`. -/
structure Thm13Spec (Aexp : ℕ → ExpOutput) (cost : ℕ → ℝ) : Prop where
  correct : ∀ N, 9 ≤ N → Odd N → ¬ N.Prime → ¬ IsPerfectPower N →
    (∃ d, Aexp N = .divisor d ∧ 1 < d ∧ d < N ∧ d ∣ N) ∨
    (∃ M, Aexp N = .multiple M ∧ Even M ∧ 2 ≤ M ∧ (∀ p, p.Prime → p ∣ N → p - 1 ∣ M) ∧
      Real.log M ≤ Real.exp (Real.log N ^ (0.65 : ℝ)))
  cost_le : ∃ Cexp : ℝ, ∀ N, 9 ≤ N → Odd N → ¬ N.Prime → ¬ IsPerfectPower N →
    cost N ≤ Cexp * Real.exp (3 * Real.log N ^ (3 / 4 : ℝ))

/-- **Theorem 1.2(a)** as a specification of an algorithm `Asplit` with cost `cost`: on every
composite non-perfect-power `N ≥ 4` and every even `M̃ ≥ 2` with `(p − 1) ∣ M̃` for each prime
`p ∣ N`, it outputs a nontrivial divisor of `N`, at cost at most
`C₁ exp(C_split (ln N)^{1/2} ln ln(N + 16)) · (ln M̃)(ln N)²`. -/
structure Thm12aSpec (Asplit : ℕ → ℕ → ℕ) (cost : ℕ → ℕ → ℝ) : Prop where
  correct : ∀ N M, 4 ≤ N → ¬ N.Prime → ¬ IsPerfectPower N → Even M → 2 ≤ M →
    (∀ p, p.Prime → p ∣ N → p - 1 ∣ M) →
    1 < Asplit N M ∧ Asplit N M < N ∧ Asplit N M ∣ N
  cost_le : ∃ C₁ Csplit : ℝ, ∀ N M, 4 ≤ N → ¬ N.Prime → ¬ IsPerfectPower N → Even M → 2 ≤ M →
    (∀ p, p.Prime → p ∣ N → p - 1 ∣ M) →
    cost N M ≤ C₁ * Real.exp (Csplit * Real.log N ^ (1 / 2 : ℝ) * Real.log (Real.log (N + 16))) *
      Real.log M * Real.log N ^ 2

/-- `A_factor` (§11.3): 1. output `2` if `2 ∣ N`; 2. output `x` if `N = x^k`; 3. run `A_exp`, output
its divisor after checking it; 4. otherwise output `A_split(N, M̃)`. (`1` marks a failed check,
which the proof shows never happens.) -/
def Afactor (Aexp : ℕ → ExpOutput) (Asplit : ℕ → ℕ → ℕ) (N : ℕ) : ℕ :=
  if N % 2 = 0 then 2
  else match ppRoot N with
    | some x => x
    | none => match Aexp N with
      | .divisor d => if 1 < d ∧ d < N ∧ N % d = 0 then d else 1
      | .multiple M => Asplit N M

/-- The cost of `A_factor`: `c₁₂ N` for Steps 1–2, plus the costs of `A_exp` and `A_split` when
they run. -/
def factorCost (c12 : ℕ → ℝ) (Aexp : ℕ → ExpOutput) (costExp : ℕ → ℝ)
    (costSplit : ℕ → ℕ → ℝ) (N : ℕ) : ℝ :=
  if N % 2 = 0 then c12 N
  else match ppRoot N with
    | some _ => c12 N
    | none => c12 N + costExp N + match Aexp N with
      | .divisor _ => 0
      | .multiple M => costSplit N M

end Cogentic
