/-
Trusted definitions for Lemma 3.1(1)–(2) of the deterministic paper
(google-research@3f540f4, `cogentic_research_papers/deterministic_factoring_l34/paper.pdf`, §3, pp. 13–14).

* `Cogentic.v2`, `Cogentic.oddPart`: `M̃ = 2^t · u_odd` ("stripping trailing zero bits").
* `Cogentic.splitTest`: the procedure `SplitTest(N, M̃, z)` of Lemma 3.1(1).
* `Cogentic.activeModulus`: the modulus `q` of the active splitting character of Lemma 3.1(2);
  the character is `χ(z) = J(z | q)` (Jacobi symbol).
-/
import Mathlib

namespace Cogentic

/-- The 2-adic valuation of `M` (`0` for `M = 0`), by stripping trailing zero bits. -/
def v2 (M : ℕ) : ℕ :=
  if h : M ≠ 0 ∧ M % 2 = 0 then v2 (M / 2) + 1 else 0
termination_by M
decreasing_by omega

/-- The odd part `u_odd = M / 2^{v₂(M)}`. -/
def oddPart (M : ℕ) : ℕ := M / 2 ^ v2 M

/-- The possible outputs of `SplitTest`: `TRIVIAL`, `FACTOR(g)`, `ORDER(r, b₀)`; `fail` is the
end of the loop without an answer, which Lemma 3.1(1) shows never happens. -/
inductive SplitResult where
  | trivial
  | factor (g : ℕ)
  | order (r b₀ : ℕ)
  | fail
  deriving DecidableEq, Repr

/-- The loop of `SplitTest`: at step `k` with current value `b = b_k`, and `n` further squarings
allowed (`k + n = t`). It computes `g_k = gcd((b_k − 1) mod N, N)`, returns `FACTOR(g_k)` if
`1 < g_k < N`, returns `ORDER(k, b₀)` if `b_k = 1`, and otherwise squares. -/
def splitLoop (N b₀ : ℕ) : ℕ → ℕ → ℕ → SplitResult
  | k, b, n =>
    let g := Nat.gcd ((b + N - 1) % N) N
    if 1 < g ∧ g < N then .factor g
    else if b = 1 then .order k b₀
    else match n with
      | 0 => .fail
      | n + 1 => splitLoop N b₀ (k + 1) (b ^ 2 % N) n

/-- `SplitTest(N, M̃, z)` (Lemma 3.1(1), p. 13): `z₀ = z mod N`; `TRIVIAL` if `z₀ = 0`;
`FACTOR(gcd(z₀, N))` if that gcd is nontrivial; otherwise the loop from `b₀ = z₀^{u_odd} mod N`
for `k = 0, …, t`, `t = v₂(M̃)`. -/
def splitTest (N M : ℕ) (z : ℤ) : SplitResult :=
  let z₀ := (z % (N : ℤ)).toNat
  if z₀ = 0 then .trivial
  else
    let g := Nat.gcd z₀ N
    if 1 < g ∧ g < N then .factor g
    else
      let b₀ := z₀ ^ oddPart M % N
      splitLoop N b₀ 0 b₀ (v2 M)

/-- The 2-adic valuation `e = v₂(p − 1)` attached to an odd prime `p` in Lemma 3.1. -/
def e2 (p : ℕ) : ℕ := v2 (p - 1)

/-- The modulus `q` of the active splitting character of Lemma 3.1(2) (p. 13), for odd `N` with
at least two distinct prime factors `p₁ < p₂ < ⋯`: if the `e_i = v₂(p_i − 1)` are all equal,
`q = p₁ p₂`; otherwise `q = p_{i*}` for the least prime factor `p_{i*}` with `e_{i*}` maximal
(the paper fixes any maximizing `i*`). -/
def activeModulus (N : ℕ) : ℕ :=
  let ps := N.primeFactorsList.dedup
  let es := ps.map e2
  if es.all (· == es.headD 0) then ps.getD 0 0 * ps.getD 1 0
  else (ps.find? fun p => e2 p == es.foldr max 0).getD 0

/-- The active splitting character `χ(z) = J(z | q)` of Lemma 3.1(2). -/
def activeChar (N : ℕ) (z : ℤ) : ℤ := jacobiSym z (activeModulus N)

end Cogentic
