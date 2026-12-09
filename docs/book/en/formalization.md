# Formalization: What Machines Have Checked

On November 25, 2026, Google Research released two papers on integer factorization, each presenting a complexity upper bound independent of any unproved hypothesis ([Chapter 34](#/algorithm/cogentic-randomized) and [Chapter 35](#/algorithm/cogentic-deterministic)). The papers were produced by the automated theorem-proving system Cogentic; the authors stated that no humans participated beyond an initial one-sentence prompt and claimed that each paper already had a complete Lean 4 formalization.

As of November 30, 2026, **the formalizations announced by the authors remain unpublished**. What can currently be verified independently falls into two parts: an unrelated public repository checks the first theorem under two explicitly stated sets of assumptions (it builds cleanly with no `sorry`, and 2 of its 17 classical assumptions have now been proved in Mathlib); no complete public formalization exists for the second paper, but its elementary assembly layer that does not depend on analytic number theory—Miller's order test, compatible modular square roots, subgroup exponent saturation, and assembling Theorem 1.1 from the two main theorems—has been formalized in Lean, as detailed in the second half of this chapter.

## Two Theorems

**Randomized algorithm.** There exists a zero-error Las Vegas algorithm that, for every integer $N ≥ 2$, outputs the complete prime factorization $N = p_1^{e_1} ⋯ p_k^{e_k}$, halts with probability 1, and has worst-case expected running time at most $L_N[1/3, 105]$ and workspace at most $L_N[1/3, 40]$. Here

$$L_x[α, c] = exp( c · (ln x)^α · (ln ln x)^{1−α} )$$

and "$T(N) ≤ L_N[α, c]$" means that the limit superior of the ratio of $ln T(N)$ to $(ln N)^α (ln ln N)^{1−α}$ is at most $c$. Each output prime factor is deterministically certified with AKS primality testing and multiplied back to check against $N$.

**Deterministic algorithm.** There exists a deterministic algorithm that, for every composite $N ≥ 4$, outputs a nontrivial divisor $d$ with $1 < d < N$ in $O(exp(3 (ln N)^{3/4}))$ worst-case bit operations. The same paper also establishes two additional results: given an even integer $M$ divisible by $p − 1$ for every prime factor $p$ of $N$, one can split $N$ in $exp(O((ln N)^{1/2} ln ln N)) · (ln M)(ln N)^2$ bit operations; and for every odd prime $p$, one can deterministically find a quadratic nonresidue modulo $p$ in $exp(O((ln p)^{1/2} ln ln p))$ bit operations.

The same release included a third paper on finite-field discrete logarithms: for finite fields $F_{p^n}$ of fixed characteristic $p$, expected bit complexity is $exp((2 + o(1)) (ln n)^2 / ln ln ln n)$.

## The Authors' Formalizations: Announced, Not Public

The README files of all three papers carry the same sentence: a complete formalization of the proof has been finished, depending only on Mathlib, and will be released in a separate commit. The randomized factoring and discrete logarithm papers cite Lean 4 v4.35.0, while the deterministic factoring paper cites v4.33.0.

At pinned commit [`3f540f4`](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers), each of the three directories contains only a README file and a PDF of the paper, with no Lean source code. No corresponding formalizations were found in the public repositories of Google Research or Google DeepMind either.

Consequently, for both theorems, outside readers currently have access only to the papers themselves—they can neither inspect nor execute the machine-checked proofs claimed by the authors.

## An Independent Formalization

The repository [`jhparkerb/integer_factorization`](https://github.com/jhparkerb/integer_factorization/tree/ffa3ee26ed37c86f1a654211eb4306a4bac30747) (commit `ffa3ee2`, November 30, 2026) formalizes the randomized factoring paper using Lean 4 v4.36.0 and Mathlib. Its README explicitly states that it is unaffiliated with the paper's authors and is not the formalization announced in the paper.

The theorem it proves is

```lean
def Theorem_1_1 : Prop :=
  ∀ (prim : Primitives) (_hC : ClassicalInputs),
    (∀ N ≥ 2, (Factor prim N).Halts) ∧
    (∀ N ≥ 2, ∀ ω r, (Factor prim N).out ω = some r → r = sortedFactorization N) ∧
    (∃ C₁ : ℝ, ∀ N ≥ 2, ∀ ω, ((Factor prim N).time ω : ℝ≥0∞) ≤
      ENNReal.ofReal (C₁ * N * Real.logb 2 N ^ 3)) ∧
    LeL13Paper (fun N => (Factor prim N).expTime) 105 ∧
    LeL13Paper (fun N => ((Factor prim N).worstSpace : ℝ≥0∞)) 40

theorem theorem_1_1_of_classical : Theorem_1_1
```

In prose: `Factor` is the algorithm of Definition 6.1 in the paper, modeled as a computation equipped with timing and random coin flips. For every $N ≥ 2$, it halts on every coin tape; whenever it halts, its output is the prime factorization of $N$ sorted in nondecreasing order; its running time on every coin tape is at most $C_1 · N · (log_2 N)^3$; its expected running time is at most $L_N[1/3, 105]$; and its worst-case workspace is at most $L_N[1/3, 40]$.

This result carries premises that are stated explicitly in the theorem statement or in the repository documentation:

- **`Primitives`**: The costs of the primitive operations listed in Section 2.1 of the paper (multiplication, Euclidean division, lattice reduction, AKS primality testing, sampling, etc.) are supplied as hypotheses rather than derived from a Turing machine model. The repository does not construct an instance satisfying these hypotheses; inspected item by item, they are all satisfiable.
- **`ClassicalInputs`**: 17 classical results are supplied as hypotheses. Seven of them are cited in Proposition 2.6 of the paper: the Prime Number Theorem with error term, the Brun–Titchmarsh inequality, the Pólya–Vinogradov inequality, the Landau–Page theorem, the multiplicative large sieve inequality, Stark's lemma, and the effective Chebotarev density theorem. The other ten are standard facts used implicitly in the paper's proof: analytic continuation of the Dedekind zeta function (Mathlib has only its series), factorization of the zeta function of a quadratic field, the Dedekind–Kummer theorem, $ζ(β) ≠ 0$ for $0 < β < 1$, isomorphism of quadratic fields sharing the same zeta function, and five facts concerning discriminants and prime ideal decomposition.
- **Roughly a dozen larger subroutines are charged directly at the cost stated in the paper**, such as Gaussian elimination, rather than assembled from elementary operations.
- **Not formalized**: the claim that the implicit constants are effectively computable.

At commit `ffa3ee2`, the repository builds cleanly (Mathlib v4.36.0, 9,464 build jobs). Its bundled audit script checks all 9,118 declarations one by one: none depends on `sorry`, none depends on axioms beyond the standard ones, and the main theorem depends only on `propext`, `Classical.choice`, and `Quot.sound`. The source also contains no `axiom`, `native_decide`, or similar escape hatches. Correctness and the per-coin-tape time bound do not use `ClassicalInputs`; the expected-time and space bounds do.

What this formalization verifies is the paper's reasoning: granting those classical results and primitive-operation costs, the algorithm is correct and the cost derivation has no gaps. It does not check the classical results themselves, nor does it verify the authors' own formalization.

### Proofs of Two Assumptions

Two of the 17 assumptions can be proved directly from Mathlib, stated against the repository's original definitions and relying only on the three standard axioms:

- **C17, lattice discriminant index formula.** For full-rank lattices $H ⊆ G$ spanned by two $ℚ$-bases in a number field $K$, $disc(H) = [G : H]^2 · disc(G)$. Proof: the change-of-basis matrix $P$ expressing the basis of $H$ in terms of that of $G$ satisfies $disc(H) = (det P)^2 · disc(G)$, while $[G : H] = |det P|$.
- **C12, tower inequality for discriminants.** For a subfield $F ⊆ L$, $|Δ_F|^{[L:F]} ≤ |Δ_L|$. Proof: Mathlib already contains $|Δ_L| = N(𝔇_{L/F}) · |Δ_F|^{[L:F]}$ (where $𝔇_{L/F}$ is the relative different), and the norm is a positive integer.

```lean
theorem Cogentic.CI.discIndexFormula : IntegerFactorization.DiscIndexFormula
theorem Cogentic.CI.absDiscrPowLe : IntegerFactorization.AbsDiscrPowLe
```

Hence this formalization's Theorem 1.1 holds under the remaining 15 assumptions (`Cogentic.CI.theorem_1_1_of_fifteen`, with the exact same statement as `Theorem_1_1` above). Among those remaining 15 items, the 8 analytic number theory results (Prime Number Theorem, Brun–Titchmarsh, Pólya–Vinogradov, Landau–Page, large sieve, analytic continuation of Dedekind zeta functions, Stark's lemma, and Chebotarev) are all far beyond what is currently in Mathlib.

## Elementary Parts of the Deterministic Paper

The proof of the deterministic paper splits into two halves. The first part (§2–§6) proves Theorem 1.2: given an even integer $M̃$ divisible by every $p − 1$, one can deterministically split $N$. Its core is analytic: enumerating units and short principal-ideal generators across $2^K − 1$ quadratic fields and their pairwise composita, then using Walsh–Hadamard positivity and Burgess-type estimates over quadratic fields to guarantee an element on which the "active character" $χ$ takes the value $−1$. The second part (§7–§11) proves Theorem 1.3: deterministically constructing such an $M̃$, whose core relies on base-$m$ polynomial pairs, zero-density estimates, and positive definiteness of Gram matrices.

The layer that wires these two cores into an algorithm is elementary and uses no classical analytic results. This layer has been written as Lean 4 proofs (Lean v4.36.0, Mathlib; in the [`lean/`](https://github.com/OmniCAS/integer-factorization-lab/tree/main/lean) directory of this book's repository), with 12 statements checked by a comparator: statements and proofs are stored separately, and proofs depend only on `propext`, `Classical.choice`, and `Quot.sound`. The algorithms are written as Lean functions, and what is proved is their correctness.

### Miller's Order Test

Let $N ≥ 3$ be odd, $M̃ = 2^t u$ ($t ≥ 1$, $u$ odd), and suppose $(p − 1) | M̃$ for every prime factor $p$ of $N$. The paper's SplitTest$(N, M̃, z)$ computes $b_0 = z^u mod N$ and repeatedly squares it, checking $\gcd(b_k − 1, N)$ at each step.

**Lemma 3.1(1)** (`lemma_3_1_1`): returns "trivial" when $N | z$; otherwise returns either a nontrivial divisor of $N$, or an exponent $r ≤ t$ together with $b_0 ≡ z^u$ such that the multiplicative order of $b_0$ modulo every prime factor $p$ and every prime-power divisor $p^a$ of $N$ is exactly $2^r$, and when $r ≥ 1$, $b_0^{2^{r−1}} ≡ −1 \pmod N$.

**Lemma 3.1(2)**: Assume $N$ has at least two distinct prime factors. The "active character" is defined as follows: if the 2-adic valuations $v_2(p − 1)$ are not all equal, pick a prime factor $p$ maximizing $v_2(p−1)$ and set $χ(z) = (z/p)$; if they are all equal, pick the two smallest prime factors $p_1, p_2$ and set $χ(z) = (z/p_1)(z/p_2)$. Whenever $χ(z) = −1$, the test is guaranteed to return a factor.

```lean
theorem Cogentic.Det.lemma_3_1_2 {N M : ℕ} (hNodd : Odd N) (hN3 : 3 ≤ N)
    (h2 : 2 ≤ N.primeFactors.card) (hMeven : Even M) (hM0 : 0 < M)
    (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (z : ℤ) (hz : Cogentic.activeChar N z = -1) :
    ∃ g, Cogentic.splitTest N M z = .factor g ∧ 1 < g ∧ g < N ∧ g ∣ N
```

The proof passes through a more general criterion (`lemma_3_1_2_general`): as soon as there exist prime factors $p, p'$ with $(z/p) = −1$ and either $v_2(p'−1) < v_2(p−1)$, or $v_2(p'−1) ≤ v_2(p−1)$ together with $(z/p') = 1$, the test returns a factor. The reason is that if the test returns $r$, then $(z/p) = −1$ forces $r ≥ v_2(p−1)$, whereas $2^r$ must divide $p' − 1$, and even $(p'−1)/2$ when $(z/p') = 1$.

### Compatible Modular Square Roots

**Lemma 3.1(3)** (`lemma_3_1_3`): Assume further that every prime factor of $N$ exceeds the $K$-th prime $q_K$. Running the test on $q_0 = −1, q_1 = 2, …, q_K$ and computing discrete logarithms bit by bit yields either a factor of $N$, or for every nonzero vector $ℓ ∈ 𝔽_2^K$ a squarefree integer $d_{ℓ} ≠ 1$ and $s_{ℓ} ∈ (ℤ/Nℤ)^×$ such that $d_{ℓ}$ divides $q_1 ⋯ q_K$, the values $d_{ℓ}$ are pairwise distinct, $s_{ℓ}^2 ≡ d_{ℓ} \pmod N$, and for $ℓ_1 ≠ ℓ_2$,

$$d_{ℓ_1+ℓ_2} = d_{ℓ_1} d_{ℓ_2} / \gcd(|d_{ℓ_1}|, |d_{ℓ_2}|)^2,   s_{ℓ_1} s_{ℓ_2} ≡ η_{12} s_{ℓ_1+ℓ_2} \pmod{N}$$

where $η_{12} = \gcd(|d_{ℓ_1}|, |d_{ℓ_2}|)$, negated when both $d_{ℓ_1}$ and $d_{ℓ_2}$ are negative. These square roots define ring homomorphisms from the $2^K − 1$ quadratic fields $ℚ(√d_{ℓ})$ into $ℤ/Nℤ$ that are pairwise compatible on biquadratic composita; Sections 4 and 5 of the paper search inside these fields for a witness with $χ = −1$.

### Subgroup Exponent Saturation

**Lemma 11.1** is the final step of Theorem 1.3: once sufficiently many primes $ℓ ∈ (B_0/2, B_0]$ satisfy $ℓ^{M^*} ≡ 1 \pmod N$, multiplying $M^*$ by all prime powers up to $K_{idx}$, namely $L_{idx} = ∏_{p ≤ K_{idx}} p^{e_p}$ ($p^{e_p} ≤ K_{idx} < p^{e_p+1}$), produces an integer divisible by every $p − 1$.

```lean
theorem Cogentic.Det.lemma_11_1 {N B₀ Kidx Mstar : ℕ} (hN9 : 9 ≤ N) (hB₀ : 20 ≤ B₀)
    (hK : (B₀ : ℝ) * Real.exp (Real.log N / Real.log B₀ * Real.log (6 * Real.log N)) ≤ Kidx)
    (hPmin : ∀ p, p.Prime → p ∣ N → Kidx < p)
    (Pok : Finset ℕ) (hPok : ∀ ℓ ∈ Pok, ℓ.Prime ∧ (B₀ : ℝ) / 2 < ℓ ∧ ℓ ≤ B₀)
    (hcard : (B₀ : ℝ) / (6 * Real.log B₀) ≤ Pok.card)
    (hM : ∀ ℓ ∈ Pok, (ℓ : ZMod N) ^ Mstar = 1) :
    (∀ p, p.Prime → p ∣ N → p - 1 ∣ Mstar * Cogentic.Lidx Kidx) ∧
    Real.log (Cogentic.Lidx Kidx) ≤ 2 * Kidx * Real.log 4
```

Key idea of the proof: take $k = ⌊\ln(p−1)/\ln B_0⌋$. Products of $k$ primes from $P_{ok}$ (with repetition) are all strictly less than $p$, pairwise distinct, and roots of $X^d − 1$ (where $d = \gcd(M^*, p−1)$). Hence $d$ is at least the number of such multisets, $C(|P_{ok}| + k − 1, k) ≥ (B_0/(6 \ln N))^k$, which implies $(p−1)/d < K_{idx}$, so $(p−1)/d$ divides $L_{idx}$. The paper argues via the subgroup generated by these products, reaching the same conclusion. The paper's line $\ln M̃ = \ln M^* + (1 + o(1)) K_{idx}$ requires the Prime Number Theorem and is not included here.

### Deriving Theorem 1.1 from the Two Main Theorems

Section 11.3 first strips out even numbers and perfect powers, then runs the algorithm of Theorem 1.3 on the remaining $N$ (odd composite, non-perfect-power, hence $N ≥ 9$) to obtain either a factor or $M̃$, and finally splits $N$ using Theorem 1.2(a). The formalization expresses the two main theorems as specifications `Thm13Spec` and `Thm12aSpec` for abstract algorithms and abstract cost functions, proving:

```lean
theorem Cogentic.Det.theorem_1_1_correct {Aexp : ℕ → Cogentic.ExpOutput} {costExp : ℕ → ℝ}
    {Asplit : ℕ → ℕ → ℕ} {costSplit : ℕ → ℕ → ℝ} (h13 : Cogentic.Thm13Spec Aexp costExp)
    (h12 : Cogentic.Thm12aSpec Asplit costSplit) {N : ℕ} (h4 : 4 ≤ N) (hc : ¬ N.Prime) :
    1 < Cogentic.Afactor Aexp Asplit N ∧ Cogentic.Afactor Aexp Asplit N < N ∧
      Cogentic.Afactor Aexp Asplit N ∣ N

theorem Cogentic.Det.theorem_1_1_cost {Aexp : ℕ → Cogentic.ExpOutput} {costExp : ℕ → ℝ}
    {Asplit : ℕ → ℕ → ℕ} {costSplit : ℕ → ℕ → ℝ} (h13 : Cogentic.Thm13Spec Aexp costExp)
    (h12 : Cogentic.Thm12aSpec Asplit costSplit) (c12 : ℕ → ℝ)
    (hc12 : ∃ C₀ : ℝ, ∀ N, 4 ≤ N → c12 N ≤ C₀ * Real.log N ^ 5) :
    ∃ Cfac : ℝ, ∀ N, 4 ≤ N → ¬ N.Prime →
      Cogentic.factorCost c12 Aexp costExp costSplit N ≤
        Cfac * Real.exp (3 * Real.log N ^ (3 / 4 : ℝ))
```

Also formalized are the paper's alternative formulation $T(N) ≤ \exp(c(N) (\ln N)^{3/4} (\ln \ln N)^{1/4})$ with $c(N) → 0$ (`theorem_1_1_littleO`), and the joint satisfiability of the two specifications (`specs_satisfiable`), ensuring the theorems above are not vacuous. Costs here are merely real numbers: the theorem checks cost composition—when $\ln M̃ ≤ \exp((\ln N)^{0.65})$, the term $e^{C (\ln N)^{1/2} \ln \ln(N+16)} (\ln M̃)(\ln N)^2$ is absorbed by $e^{3(\ln N)^{3/4}}$—without checking whether any concrete algorithm achieves those costs. The constant 3 in the exponent comes solely from Theorem 1.3.

Output verification for Theorem 1.2(b) is also included (`theorem_1_2b_check`): for an odd prime $p$ and $1 ≤ z ≤ p − 1$, $z^{(p−1)/2} mod p = p − 1$ if and only if $(z/p) = −1$.

### Parts Not Formalized

Theorem 1.2(a) and Theorem 1.3 themselves: the first part, §4–§6 (enumeration of units and principal ideals, extension of ideal characters and Walsh–Hadamard positivity, Burgess-type estimates over quadratic fields), and the second part, §7–§10 (order extraction `TryPair`, polynomial pairs and parameter tables, zero density and smooth-number distributions, positive definiteness of Gram matrices). Bit-operation counts are not formalized either. Thus the main theorem of the deterministic algorithm still rests solely on the paper's proof; what has been machine-checked is the assembly layer gluing it together.

## Two Related Formalizations

**Verification of the Quantum Fourier Transform.** Google DeepMind's [`formal-quantum-computation`](https://github.com/google-deepmind/formal-quantum-computation/tree/489edc7039aa4cdded53724b39ea90e33d2c88b4) (commit `489edc7`) is a Lean 4 library that specifies and verifies quantum programs using quantum Hoare logic. It verifies a Quantum Fourier Transform program: theorem `wp_qftProgGen_const` establishes the weakest precondition of this program for any constant observable, showing it equals that observable conjugated by the unitary matrix of the full transform. The Quantum Fourier Transform is the period-finding step inside [Shor's algorithm](#/algorithm/shor); the library does not formalize Shor's algorithm or order finding itself.

**Parameters of the Batch Number Field Sieve.** The paper in [Chapter 37](#/algorithm/fan-factories) states that the algebraic portion of its parameter optimization was checked in Lean, while smoothness and related assumptions remain heuristic. No public Lean source code has been found.

## What This Means for Factoring

These theorems do not change any practical computation. $L_N[1/3, 105]$ shares the same exponent as the Number Field Sieve, with constant 105 versus 1.923; comparing leading terms alone, it does not beat the $L_N[1/2, 1]$ bound proved in 1992 until $N$ reaches roughly $10^{13}$ digits. The deterministic bound $exp(3 (ln N)^{3/4})$ does not beat the previous best $N^{1/5}$ until $N$ exceeds twenty thousand digits. None of the programs in this book implement either algorithm, nor does any step rely on them.

What they change is the boundary of what can be *proved*: for more than thirty years, the claim that "general integers can be factored in $L[1/3]$ time" rested strictly on heuristic arguments. If the randomized paper holds up, that claim becomes a theorem. Whether the two papers hold up awaits the release of the authors' formalizations, independent verification, or peer review.

## Sources Checked

As of November 30, 2026: the `cogentic_research_papers` directory of the Google Research repository and all of its commits; repositories related to Lean or factoring under the `google-research`, `google-deepmind`, and `google` GitHub organizations; and repositories surfaced by searches such as "integer factorization lean", "factoring lean4", and "cogentic". Beyond those listed above, several personal repositories claimed to offer "certificates" for these two theorems; this book did not inspect them and does not cite them.

## Sources and Licenses

- Google Research, `cogentic_research_papers`, [commit 3f540f4](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers): [randomized algorithm](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers/integer_factorization), [deterministic algorithm](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers/deterministic_factoring_l34), [discrete logarithm](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers/discrete_logarithm). Papers released under CC-BY-4.0; remaining repository contents under Apache-2.0.
- Jason Parker and Claude, `integer_factorization`, [commit ffa3ee2](https://github.com/jhparkerb/integer_factorization/tree/ffa3ee26ed37c86f1a654211eb4306a4bac30747): theorem statement in `IntegerFactorization/Statement.lean`, proof in `IntegerFactorization/Main.lean`, assumptions in `ClassicalInputs.lean` and `CostModel.lean`, directly accounted steps in `docs/costs.md`, and deviations from the paper in `docs/DEVIATIONS.md`. Apache-2.0.
- Lean proofs of the elementary parts of the deterministic paper, together with proofs of C12 and C17: the [`lean/`](https://github.com/OmniCAS/integer-factorization-lab/tree/main/lean) directory of this book's repository, Lean 4 v4.36.0 and Mathlib v4.36.0. Statements in `lean/Challenge/Deterministic.lean` and `lean/Challenge/ClassicalInputs.lean`, proofs in `lean/CogenticLean/`, comparator configuration in `lean/comparator/` (15 statements across two suites), and corresponding natural-language proofs in `lean/docs/proofs.md`.
- Google DeepMind, `formal-quantum-computation`, [commit 489edc7](https://github.com/google-deepmind/formal-quantum-computation/tree/489edc7039aa4cdded53724b39ea90e33d2c88b4): `QuantumComputation/Algorithms/QFT/Verification.lean`. Apache-2.0. Companion paper: [arXiv:2611.09822](https://arxiv.org/abs/2611.09822).
- The Cogentic system itself: [arXiv:2609.40324](https://arxiv.org/abs/2609.40324).
