/-
Solution file for `comparator`: proofs in `CogenticLean/ClassicalInputs.lean`, and
`IntegerFactorization.theorem_1_1_of_classical`.
-/
import CogenticLean.ClassicalInputs

/-- C17 of `ClassicalInputs`: `disc(H) = [G : H]² disc(G)` for full lattices `H ⊆ G`. -/
theorem Cogentic.CI.discIndexFormula : IntegerFactorization.DiscIndexFormula := Cogentic.discIndexFormula

/-- C12 of `ClassicalInputs`: `|Δ_F|^{[L:F]} ≤ |Δ_L|`. -/
theorem Cogentic.CI.absDiscrPowLe : IntegerFactorization.AbsDiscrPowLe := Cogentic.absDiscrPowLe

/-- Theorem 1.1 of the randomized paper, as stated in `IntegerFactorization/Statement.lean`, with the
fifteen remaining classical inputs as hypotheses (C12 and C17 proved). -/
theorem Cogentic.CI.theorem_1_1_of_fifteen (prim : IntegerFactorization.Primitives)
    (pnt : IntegerFactorization.PNTWithError) (bt : IntegerFactorization.BrunTitchmarsh)
    (pv : IntegerFactorization.PolyaVinogradov) (lp : IntegerFactorization.LandauPage)
    (ls : IntegerFactorization.LargeSieve) (zc : IntegerFactorization.DedekindZetaContinuation)
    (st : IntegerFactorization.StarkLemma) (ch : IntegerFactorization.EffectiveChebotarev)
    (qz : IntegerFactorization.QuadraticZetaFactorization)
    (dk : IntegerFactorization.DedekindKummer) (rz : IntegerFactorization.RiemannZetaNeZeroIoo)
    (qi : IntegerFactorization.QuadIsoOfDzetaEq) (ins : IntegerFactorization.InertIffNonsquare)
    (noi : IntegerFactorization.NotInertOfOddOrd) (ads : IntegerFactorization.AbsDiscrLeOfSq) :
    (∀ N ≥ 2, (IntegerFactorization.Factor prim N).Halts) ∧
    (∀ N ≥ 2, ∀ ω r, (IntegerFactorization.Factor prim N).out ω = some r →
      r = IntegerFactorization.sortedFactorization N) ∧
    (∃ C₁ : ℝ, ∀ N ≥ 2, ∀ ω, ((IntegerFactorization.Factor prim N).time ω : ENNReal) ≤
      ENNReal.ofReal (C₁ * N * Real.logb 2 N ^ 3)) ∧
    IntegerFactorization.LeL13Paper (fun N => (IntegerFactorization.Factor prim N).expTime) 105 ∧
    IntegerFactorization.LeL13Paper
      (fun N => ((IntegerFactorization.Factor prim N).worstSpace : ENNReal)) 40 := IntegerFactorization.theorem_1_1_of_classical prim
    ⟨pnt, bt, pv, lp, ls, zc, st, ch, qz, dk, rz, Cogentic.absDiscrPowLe, qi, ins, noi, ads,
      Cogentic.discIndexFormula⟩
