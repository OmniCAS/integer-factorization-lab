/-
Trusted definitions for Lemma 3.1(3) of the deterministic paper (§3, pp. 13–15): compatible
modular square roots of `2^K − 1` squarefree radicands.

Indexing: `j : Fin (K+1)` is the index of `q_j` (`q₀ = −1`, `q_j` the `j`-th prime); a nonzero
`ℓ ∈ 𝔽₂^K` is a nonempty `Finset (Fin K)` (its support), `ℓ₁ + ℓ₂` is `symmDiff ℓ₁ ℓ₂`; the
increasing enumeration `i₁ < ⋯ < i_K` of `{0, …, K} \ {j*}` is `Fin.succAbove j*`.
-/
import CogenticLean.Defs.SplitTest

namespace Cogentic

noncomputable section

/-- `q₀ = −1` and `q_j` = the `j`-th prime (`q₁ = 2, q₂ = 3, …`). -/
def baseQ (K : ℕ) (j : Fin (K + 1)) : ℤ :=
  if (j : ℕ) = 0 then -1 else (Nat.nth Nat.Prime ((j : ℕ) - 1) : ℤ)

/-- `P_K = q₁ q₂ ⋯ q_K`. -/
def primorialK (K : ℕ) : ℤ := ∏ j ∈ Finset.range K, (Nat.nth Nat.Prime j : ℤ)

/-- Outcome of the bit-by-bit discrete logarithm. -/
inductive DlogResult where
  | factor (g : ℕ)
  | ok (m : ℕ)
  deriving DecidableEq, Repr

/-- The discrete-logarithm loop of Lemma 3.1(3): `ζinv = ζ^{-1} mod N`, `rs = r*`, `z = z_j`; at
step `ν` with current `m`, `w_ν = (z ζ^{−m})^{2^{r*−1−ν}} mod N`, `g_ν = gcd((w_ν − 1) mod N, N)`;
`FACTOR(g_ν)` if nontrivial, keep `m` if `w_ν = 1`, else `m ← m + 2^ν`. `n` counts the steps left. -/
def dlogLoop (N ζinv rs z : ℕ) : ℕ → ℕ → ℕ → DlogResult
  | _, m, 0 => .ok m
  | ν, m, n + 1 =>
    let w := (z * ζinv ^ m % N) ^ (2 ^ (rs - 1 - ν)) % N
    let g := Nat.gcd ((w + N - 1) % N) N
    if 1 < g ∧ g < N then .factor g
    else if w = 1 then dlogLoop N ζinv rs z (ν + 1) m n
    else dlogLoop N ζinv rs z (ν + 1) (m + 2 ^ ν) n

/-- `m_j` with `z ≡ ζ^{m_j} (mod N)`, or a factor. -/
def dlog (N ζ rs z : ℕ) : DlogResult := dlogLoop N (ζ ^ (2 ^ rs - 1) % N) rs z 0 0 rs

/-- Output of the procedure of Lemma 3.1(3): a factor, or the data `(j*, ζ, r*, (m_j)_j)` from
which `d_ℓ`, `s_ℓ` are computed (`dEll`, `sEll`). `fail` never happens. -/
inductive SqrtResult (K : ℕ) where
  | factor (g : ℕ)
  | roots (jstar : Fin (K + 1)) (ζ rs : ℕ) (m : Fin (K + 1) → ℕ)
  | fail

/-- The `r` of an `ORDER(r, b₀)` answer (`0` otherwise). -/
def SplitResult.ordR : SplitResult → ℕ
  | .order r _ => r
  | _ => 0

/-- The `b₀` of an `ORDER(r, b₀)` answer (`0` otherwise). -/
def SplitResult.ordB : SplitResult → ℕ
  | .order _ b => b
  | _ => 0

/-- The procedure of Lemma 3.1(3): run `SplitTest(N, M̃, q_j)` for `j = 0..K` (any factor is
output), take `j*` with `r_{j*}` maximal, `ζ = z_{j*}`, and compute every `m_j` by `dlog`
(any factor is output). -/
def sqrtRoots (N M K : ℕ) : SqrtResult K :=
  let res : Fin (K + 1) → SplitResult := fun j => splitTest N M (baseQ K j)
  match (List.finRange (K + 1)).findSome? (fun j => match res j with
      | .factor g => some g
      | _ => none) with
  | some g => .factor g
  | none =>
    if (List.finRange (K + 1)).all (fun j => match res j with
        | .order _ _ => true
        | _ => false) then
      let r : Fin (K + 1) → ℕ := fun j => (res j).ordR
      let z : Fin (K + 1) → ℕ := fun j => (res j).ordB
      let jstar : Fin (K + 1) := ((List.finRange (K + 1)).argmax r).getD 0
      let ζ := z jstar
      let rs := r jstar
      match (List.finRange (K + 1)).findSome? (fun j => match dlog N ζ rs (z j) with
          | .factor g => some g
          | .ok _ => none) with
      | some g => .factor g
      | none => .roots jstar ζ rs fun j => match dlog N ζ rs (z j) with
          | .ok m => m
          | .factor _ => 0
    else .fail

section Formulas

variable {K : ℕ} (jstar : Fin (K + 1)) (m : Fin (K + 1) → ℕ)

/-- `δ_r = m_{i_r} mod 2`. -/
def delta (r : Fin K) : ℕ := m (jstar.succAbove r) % 2

/-- `d^{(r)} = q_{j*}^{δ_r} q_{i_r}`. -/
def dBase (r : Fin K) : ℤ := baseQ K jstar ^ delta jstar m r * baseQ K (jstar.succAbove r)

/-- `w(ℓ) = Σ_{ℓ_r = 1} δ_r`. -/
def wt (ℓ : Finset (Fin K)) : ℕ := ∑ r ∈ ℓ, delta jstar m r

/-- `d_ℓ = q_{j*}^{ε(ℓ)} ∏_{ℓ_r = 1} q_{i_r}`, `ε(ℓ) = w(ℓ) mod 2`. -/
def dEll (ℓ : Finset (Fin K)) : ℤ :=
  baseQ K jstar ^ (wt jstar m ℓ % 2) * ∏ r ∈ ℓ, baseQ K (jstar.succAbove r)

variable (N M : ℕ) (ζ rs : ℕ)

/-- `s^{(r)} = (d^{(r)})^{(u_odd+1)/2} (ζ^{−1})^{(m_{i_r} + δ_r)/2} mod N`, `ζ^{−1} = ζ^{2^{r*} − 1}`. -/
def sBase (r : Fin K) : ZMod N :=
  (dBase jstar m r : ZMod N) ^ ((oddPart M + 1) / 2) *
    ((ζ : ZMod N) ^ (2 ^ rs - 1)) ^ ((m (jstar.succAbove r) + delta jstar m r) / 2)

/-- `s_ℓ = q_{j*}^{−k(ℓ)} ∏_{ℓ_r = 1} s^{(r)} mod N`, `k(ℓ) = ⌊w(ℓ)/2⌋`. -/
def sEll (ℓ : Finset (Fin K)) : ZMod N :=
  ((baseQ K jstar : ZMod N)⁻¹) ^ (wt jstar m ℓ / 2) * ∏ r ∈ ℓ, sBase jstar m N M ζ rs r

end Formulas

/-- `η₁₂ = −gcd(|d₁|, |d₂|)` if `d₁, d₂ < 0`, else `+gcd(|d₁|, |d₂|)` (§2.1, p. 8). -/
def eta (d₁ d₂ : ℤ) : ℤ := if d₁ < 0 ∧ d₂ < 0 then -(Int.gcd d₁ d₂ : ℤ) else (Int.gcd d₁ d₂ : ℤ)

end

end Cogentic
