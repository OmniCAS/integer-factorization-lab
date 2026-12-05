# Recent OpenAI complexity research: public results and the P=BQP rumor

Reviewed **2026-12-05** against official announcements, original manuscripts, pinned Lean scope documents, and the people’s own posts. We read the main statements and constructions below without rebuilding the complete Lean projects or independently proving every paper. The mathematics repository is pinned to `231fff3d84657fd4e36282e32c099d048bbe6b68`.

At this date, “OpenAI has proved P=BQP” cannot be presented as established: people directly involved have explicitly denied it. There are nevertheless substantial relevant public results. OpenAI manuscripts give subexponential exact counting for fixed-width SAT, an algebraic VP/VNP separation, and probability-one quantum factoring over a fixed finite gate set. These concern **time exponents, arithmetic circuit lower bounds, and exact quantum computation**, respectively.

## The P=BQP rumor has a direct denial

A December 4 rumor claimed that OpenAI had disclosed P=BQP to intelligence agencies and described the algorithm as “galactic.” Checking it requires more than searching for a paper:

- [Dan Roberts’s own post](https://x.com/danintheory/status/2128996152158904401), timestamped 2026-12-04 23:33:32 UTC, explicitly says they do not have the result.
- [Mark Chen’s own post](https://x.com/markchen90/status/2129032404861907422), timestamped 2026-12-05 01:57:35 UTC, or December 4 evening in the eastern United States, explicitly says OpenAI has not proved P=BQP while emphasizing post-quantum migration.

We retrieved the posts, account information, and timestamps through X’s first-party oEmbed and syndication endpoints, rather than relying solely on press reports. This establishes an explicit denial of this claim. It is not a mathematical proof that P≠BQP and does not license speculation about unpublished internal work.

The December 2 [joint statement on post-quantum migration](https://openai.com/index/joint-statement-post-quantum-cryptography/) supports adoption of NIST PQC standards. It does not itself publish P=BQP, P=NP, or a general classical polynomial-time factoring algorithm. Migration guidance and a complexity equality are different kinds of information.

## ETH: subexponential exact counting

### Input and theorem

The input to *The Exponential Time Hypothesis is False* is a k-CNF with n variables and m clauses, with **k fixed as n grows**. The output is its exact number of satisfying assignments. Theorem 1.1 of the October 25 revision gives a deterministic algorithm using

time (n+m)^{O_k(1)} · 2^{O_k(n log log n / √log n)},

and space (n+m)^{O_k(1)}.

If m≤Dn for fixed D, the exponent improves to O_{k,D}(n/√log n). Taking k=3 and testing whether the count is positive gives subexponential 3-SAT decision, refuting ETH’s claimed 2^{Ω(n)} worst-case lower bound. [Paper, pp.1–5 and Theorem 1.1](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/The-Exponential-Time-Hypothesis-is-False-October-25-2026/paper.pdf).

Fixed k, input-size factors, and the space bound matter. A 2^{o(n)} guarantee is not a polynomial n^{O(1)} guarantee: the exponent being smaller than n does not make it O(log n). This therefore does not prove P=NP.

### How it avoids enumerating every assignment

A clause is represented by a polynomial that equals its indicator on Boolean inputs. For example, x_a∨¬x_b∨x_c becomes

Φ_e(X)=1−(1−X_a)X_b(1−X_c), and #F=Σ_{x∈{0,1}^n} Π_e Φ_e(x).

This expression alone still has 2^n terms. The construction introduces T-dependent linear replacements for variable occurrences. At T=0 they restore the original count. At selected other points, variable groups interact only through a small collection of **shared linear measurements**. Fixing those measurements permits separate sums within groups, followed by multiplication of group sums. Low-degree interpolation, including Taylor coefficients, then recovers the count at T=0.

The paper does not assume the original formula splits into disconnected small blocks. It constructs replacements with the necessary degree, coefficient, and shared-measurement bounds and accounts for measurement enumeration, local enumeration, interpolation, exact arithmetic, and storage. Sections 2–6 and Appendix D supply that work. Merely rewriting an exponential sum does not accelerate it.

### The Lean scope has a weaker exponent than the revised paper

The pinned [formalization scope](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/lean/docs/378.md) gives an exact-counting machine, for canonical encoding length L, with time

(L+1)^{O_k(1)} · 2^{O_k(n(log log n)²/√log n)},

and at most (L+1)^{O_k(1)} total visited tape cells. This already suffices to refute ETH, but is weaker by a log log n factor in the exponent than the sharpened manuscript bound. The presence of Lean artifacts does not mean every stronger quantitative conclusion has been formalized.

The October 26 [official announcement](https://openai.com/index/building-scientific-understanding-with-academic-communities/) also describes an independent group led by Impagliazzo, Paturi, and Williams that will understand, examine, and explain the result. An announced review process is not evidence that every independent review is complete. We describe the public manuscript and scope rather than claiming to have verified that status.

### Implications for factoring and other problems

When the count is nonzero, repeatedly fixing variables and testing conditional counts finds a satisfying assignment. This explains the counting-to-search reduction. But a general reduction to SAT may turn input bit length b into b^c variables. Substituting that into 2^{o(n)} need not give 2^{o(b)}, much less b^{O(1)}.

Refuting ETH removes the premise of many conditional lower bounds without automatically providing practical algorithms for every target problem. “Factoring verification can be encoded as SAT” is not a proof of classical polynomial-time factoring: the encoding size and total cost must be controlled. General classical simulation of BQP circuits additionally involves amplitudes, exact or approximate counting, gate counts, and error. A SAT headline alone does not establish P=BQP.

## How exact counting affects classical quantum simulation

An [independent analysis by Meichanetzidis et al., November 30](https://arxiv.org/html/2611.41566v1) studies this connection. It takes the reported counting results as input; it is not another OpenAI paper or a substitute for independently checking those results.

For a circuit with q qubits and G gates over fixed sets such as Clifford+T, amplitudes become weighted combinations of counts. Each sparse #3-SAT instance has v=O(q+G) variables. Inserting the counting bound exp(O(v/√log v)) gives a guarantee subexponential in q when G=o(q√log q) (Theorem 4 and Corollary 7). More general fixed gate sets require tracking exact-arithmetic assumptions or gate-approximation costs.

Merely having polynomially many gates is insufficient: at G=q² this bound does not guarantee subexponential time in q, much less polynomial time. The conventional Shor/Regev implementations compared in the paper fall outside that gate-count regime. This limits this particular simulation bound; it is not a lower bound against all future classical simulation methods.

Counting and decision cannot simply be exchanged either. Weighted amplitude terms may strongly cancel: relative accuracy in every term need not produce sufficient additive accuracy in their sum. A faster SAT yes/no algorithm does not directly replace exact #SAT counting here. For factoring, direct SAT encodings of factor verification must also be compared against the cost of simulating an entire quantum circuit.

## VP≠VNP: an algebraic separation, not Boolean P≠NP

The November 23 manuscript *VP and VNP are different* concerns **formal polynomials**. VP consists of polynomially bounded variable/degree families with polynomial-size arithmetic circuits. VNP additionally sums a VP-computable expression over Boolean settings of polynomially many auxiliary variables. The circuits are nonuniform, may use field constants, and count field operations. This is not the same model as a uniform Boolean Turing machine counting bit operations.

Theorem 1.1 gives an exp(Ω((log n)^{5/4})) superpolynomial lower bound for an explicit VNP family, even allowing degree-component border approximation. Corollary 1.2 transfers it to the directed Hamiltonian-cycle polynomial and to the permanent outside characteristic two. Page 3 explicitly states that this is not a separation for Boolean decision problems. [Paper, pp.1–4](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/VP-and-VNP-are-different-November-23-2026/paper.pdf).

The proof’s entry point places binary wires of tensor networks in Euclidean space and prices communication by length. If a certain strict shortening is impossible, geometry yields hardness directly. If shortening is possible, it is used to compress computations, replay them within a budget, and diagonalize. Making this work requires handling arbitrary constants, degenerating circuits, boundary evaluation, and iteration. The intuition is not a substitute for those arguments.

November 24 companion work extends this to VF⊊VBP⊊VP⊊VNP. Its [Lean scope](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/lean/docs/379.md) lists formalized exact-class separations and explicitly distinguishes stronger quantitative border bounds that remain unformalized. The original and companion versions should not be conflated.

The analogy is useful, but **dropping the V does not turn this into P versus NP**. Nor does it directly settle P/BQP or give classical polynomial-time factoring.

## Exact quantum factoring over a fixed finite gate set

This result directly concerns quantum computation and factoring. Theorem 1.1 of *Exact quantum factoring over a fixed finite gate set*, dated September 25, states that a polynomial-time uniform quantum circuit family outputs the **complete ordered prime-factor list, with multiplicities, with probability one** for every binary integer N≥2. Both gate and qubit counts have worst-case polynomial bounds in the input bit length.

The gate set is fixed and finite: NOT, CNOT, Toffoli, H, S=diag(1,i), their inverses, and singly controlled versions. Only N is supplied; no multiple of an unknown order is given, and input-dependent continuous exact rotations are not treated as free gates. [Paper, pp.1–4 and Theorem 1.1](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/Exact-quantum-factoring-over-a-fixed-finite-gate-set-September-25-2026/main.pdf).

### Why repeating Shor does not already prove this

Checking proposed factors and repeating failed trials can increase success probability. It does not automatically produce zero failure probability with polynomial **worst-case** running time. Approximating arbitrary-angle rotations more accurately is likewise not an exact finite-gate construction.

The paper builds order trials with prescribed dyadic probabilities, whose denominators are powers of two. The run also recursively generates auxiliary records, including factorizations of p−1 for its prime factors p. After those records are generated and verified, they determine filters that equalize earlier transitions’ probabilities. Section 5.2 proves that the delayed checks and an analytical event using the true data identify the same recorded runs; the true data are not supplied as advice to the algorithm.

Two dyadic corrections make the full preparation succeed with probability **exactly 1/4**. Let ψ be its state, Π the successful-flag projection, and g=Πψ. Then ‖g‖²=1/4, and a success-phase flip followed by reflection about ψ gives

(2|ψ⟩⟨ψ|−I)(ψ−2g)=2g.

The right side has norm one and is entirely successful. One ordinary amplitude-amplification step therefore yields certainty. The reflections use the preparation and its inverse plus a zero-register phase test, including all work and history registers. [Paper, pp.15–19, Lemmas 5.1/5.3 and Proposition 5.2](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/Exact-quantum-factoring-over-a-fixed-finite-gate-set-September-25-2026/main.pdf).

The construction retains actual unnormalized event probabilities before reflection; it is not free postselection. Its polynomial parameters are also very large, including n=max(128,input bit length), K=n⁵, and L=n¹⁰. The paper explicitly does not claim practical resource improvements or a classical deterministic/randomized polynomial-time factoring algorithm.

The [Lean scope](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/lean/docs/279.md) states the same exactness, uniformity, and fixed-gate requirements. We read it without rebuilding the project. Full factorization is a function/search task; corresponding output-bit or bounded-factor decision problems can be put in exact quantum polynomial time, EQP, for the paper’s specified finite gate model. The result strengthens an exact quantum guarantee; **it does not turn quantum computation into classical computation**.

## Adjacent results belong to their stated models

| Work | Checked claim | Boundary for P/BQP |
|---|---|---|
| [Boolean-oracle unitary synthesis](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/Polynomial-Time-Unitary-Synthesis-from-a-Boolean-Oracle-October-5-2026/paper.pdf), Theorem 1.1 | One polynomial-size quantum oracle circuit depending only on n; for each n-qubit unitary U, a suitable U-dependent Boolean oracle gives full diamond-norm channel error≤1/2 | The oracle’s truth table and circuit complexity are unrestricted; no efficient classical construction is given. This is not free implementation of every unitary or a classical simulation. |
| [Nearly quartic query separation](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/A-Nearly-Quartic-Separation-Between-Randomized-and-Quantum-Query-Complexity-October-5-2026/quartic-query-separation.pdf), Theorem 1.1 | Exponent four in R=O((1+Q)⁴) is optimal for total Boolean functions, with per-input error≤1/3 | Computation between queries is free; this does not settle general uniform time classes. |
| [Superconducting-qubit calibration case study](https://cdn.openai.com/pdf/case-study-agentic-calibration-of-superconducting-qubits.pdf), September 4 report and September 8 announcement | GPT-5.6 Sol through Codex and existing laboratory software controls hardware for spectroscopy, pulse calibration, and coherence measurements; weak signals still need expert guidance | This is experimental workflow engineering, not a P/BQP theorem or cryptographic-scale factoring run. |

The November 24 collection also contains matrix-multiplication, integer-multiplication, and strongly polynomial linear-programming manuscripts. This page does not audit all of them or treat arithmetic-model exponents, Weak-ETH-conditional lower bounds, or polynomial optimization as direct answers to P=NP/P=BQP.

## How to read the evidence

The official [repository README](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/README.md) says an unreleased internal model produced the manuscripts, that their verification stages vary, and that some lack formalizations. It describes them as raw research data. A public paper, public formalization source, a reviewed theorem statement, a locally rerun check, and completed independent community review are separate evidence levels.

Our review checks principal inputs, quantifiers, models, complexity bounds, and public scope. It should neither dismiss actual new results because they differ from older knowledge nor inflate them into larger equalities: **refuting ETH is not P=NP; VP≠VNP is not Boolean P≠NP; probability-one quantum factoring is not classical factoring; and the specific P=BQP rumor has direct denials.**

[Foundations: P](#/read/complexity-p) · [Foundations: BQP](#/read/complexity-bqp)
