# Cogentic factoring papers: Lean 4 formalization of the elementary layer

Lean 4 (v4.36.0) and Mathlib (v4.36.0) proofs about the two integer-factoring papers that Google
Research published on 2026-11-25 (`google-research/google-research@3f540f420bfae7e6ce48365a68d0ae003feb2f87`,
`cogentic_research_papers/`):

1. **The deterministic paper** (*Unconditional Deterministic Subexponential Integer Factoring and
   Quadratic Nonresidue Construction*, `deterministic_factoring_l34/paper.pdf`). It has no public
   formalization. Formalized here: the part of the argument that uses no classical analytic input —
   Lemma 3.1 (Miller's order test, the active character, compatible square roots), Lemma 11.1
   (subgroup-index saturation), §11.3 (Theorem 1.1 from Theorems 1.2(a) and 1.3), and the output
   check of Theorem 1.2(b). Theorems 1.2(a) and 1.3 themselves (§4–§10: Burgess bounds in quadratic
   fields, Walsh–Hadamard positivity, base-m relations, zero-density estimates) are **not** formalized;
   §11.3 takes them as hypotheses.
2. **The randomized paper** (*Unconditional Integer Factorization in Time L_N[1/3, O(1)]*). Its
   Theorem 1.1 has an independent formalization, `jhparkerb/integer_factorization@ffa3ee2`, under two
   hypotheses (`Primitives`, `ClassicalInputs`). Two of the seventeen `ClassicalInputs` are proved here
   from Mathlib (C12, C17), so that Theorem 1.1 holds under the remaining fifteen.

Not affiliated with the papers' authors or with the independent formalization.

The natural-language proofs that the Lean proofs follow are in `docs/proofs.md` (Chinese).

## Statements checked by comparator

| Configuration | Targets |
|---|---|
| `comparator/deterministic.json` (`Challenge/Deterministic.lean`), 12 targets | `Cogentic.Det.v2_spec`, `lemma_3_1_1`, `lemma_3_1_2_general`, `lemma_3_1_2`, `activeModulus_spec`, `lemma_3_1_3`, `lemma_11_1`, `theorem_1_1_correct`, `theorem_1_1_cost`, `theorem_1_1_littleO`, `specs_satisfiable`, `theorem_1_2b_check` |
| `comparator/classical-inputs.json` (`Challenge/ClassicalInputs.lean`), 3 targets | `Cogentic.CI.discIndexFormula` (C17), `absDiscrPowLe` (C12), `theorem_1_1_of_fifteen` |

The trusted definitions are in `CogenticLean/Defs/` (algorithms `splitTest`, `sqrtRoots`, `dlog`,
`Afactor`; the formulas `dEll`, `sEll`, `eta`; `Lidx`; the specifications `Thm12aSpec`, `Thm13Spec`)
and, for the second configuration, in the independent formalization's `ClassicalInputs.lean` and
`Statement.lean`. Permitted axioms: `propext`, `Quot.sound`, `Classical.choice`.

## How the statements relate to the paper

- Algorithms are Lean functions; only their correctness is proved, not bit-operation counts.
  Bit-operation costs appear only in §11.3, as real-valued cost functions with the bounds the two
  specifications state: the theorem checks the arithmetic of combining them
  (`exp(C (ln N)^{1/2} ln ln(N+16)) · (ln M̃)(ln N)² ≤ C' exp(3 (ln N)^{3/4})` when `ln M̃ ≤ exp((ln N)^{0.65})`),
  not that any algorithm runs within them.
- Lemma 3.1(1): `z` is any integer (the paper's `|z| ≤ N²` only bounds the cost); the `TRIVIAL` outcome
  (`N | z`), which the paper's text omits, is listed.
- Lemma 3.1(2): proved through a more general two-prime criterion (`lemma_3_1_2_general`); for the
  case of unequal `v₂(p − 1)` the active prime is the least one with maximal `v₂(p − 1)`.
- Lemma 3.1(3): `ℓ ∈ 𝔽₂^K` is a `Finset (Fin K)`, `ℓ₁ + ℓ₂` is `symmDiff`; the procedure returns
  `(j*, ζ, r*, (m_j))` and `d_ℓ`, `s_ℓ` are the paper's formulas in terms of them.
- Lemma 11.1: the proof counts products of `k` primes among the roots of `X^d − 1`,
  `d = gcd(M*, p − 1)`, in place of the paper's subgroup `G`; the paper's hypothesis `s ≥ 2` is not
  needed; the asymptotic `ln M̃ = ln M* + (1 + o(1)) K_idx` (which needs the prime number theorem) is
  not formalized.
- §11.3: Step 2 (perfect powers) is a specification-level search, not the paper's binary search.

## Build

```
lake exe cache get        # Mathlib .olean files
lake build                # also builds the needed part of jhparkerb/integer_factorization
scripts/comparator/setup.sh
scripts/comparator/run-all.sh
```

`scripts/comparator/setup.sh` builds comparator (tag v4.35.0) and lean4export (tag v4.36.0-rc1)
with the toolchain set to v4.36.0, since neither had a v4.36.0 tag on 2026-11-30. Without
`landrun` (macOS) the run scripts use a pass-through shim, so there is no sandbox.

This directory is a separate Lake project inside the `integer-factorization-lab` repository (its own
`lean-toolchain` and `lakefile.toml`); the website build does not read it. Chapter 36 of the book
(`docs/book/formalization.md`) describes the results.

## Licence

MIT, as the rest of the repository. The papers are CC-BY-4.0 and are not included.
