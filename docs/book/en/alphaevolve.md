# AlphaEvolve: What It Is, How to Use It, and What It Can Do for Factoring

AlphaEvolve is an evolutionary search system announced by Google DeepMind in May 2025: a language model rewrites programs, an evaluator scores them, and high-scoring candidates are retained for further evolution. [The previous chapter](#/read/ai-discovery) compared the evidential strength of several lines of AI-driven algorithmic discovery side by side; this chapter focuses on AlphaEvolve itself, explaining how it operates, where its boundaries lie, and how it can actually be applied to integer factorization research.

Grasping its boundary comes down to a single sentence: **it works only on problems where quality can be judged automatically and accurately by a program**. It searches over programs and finite constructions rather than writing mathematical proofs directly. Because factoring results can be checked instantly by multiplying factors back together, "is the program correct?" is naturally automatable; by contrast, an asymptotic theorem such as "worst-case running time is $L_N[1/3, c]$" cannot be decided by running test cases. Its genuine uses in factoring therefore fall into two categories: searching for better parameters, schedules, shift-polynomial families, and sieving kernels under strict correctness checking; or searching within a fixed proof framework for parameter tuples that satisfy the required inequalities with a tighter constant.

## What It Is

The user supplies four things: a problem representation, a working initial program, the region of the program allowed to change, and an evaluation function. The system then repeats the same loop:

1. Sample a parent program and several reference programs from the program database, along with their scores;
2. Ask a language model to propose an edit to the parent program, typically as a diff;
3. Execute the modified program and score it using the evaluation function;
4. Store the resulting program and its scores back in the database.

The program database is partitioned into several isolated "islands" that exchange candidates only periodically, preventing all candidates from collapsing onto a single idea. Evaluation is cascaded: cheap small instances and short timeouts filter out weak candidates first, and only survivors undergo long, multi-seed evaluation. Because the evaluator can return multiple scores, the database can simultaneously retain programs excelling along different axes.

Three points deserve emphasis:

- **What evolves is a program, not necessarily a final answer.** A candidate may be a constructor, a heuristic, a kernel, or an "optimization program that searches for a construction." The last usage is the most common in mathematics: each run continues searching from the best point discovered in the previous generation.
- **The language model is never retrained.** It merely proposes edits; progress comes from selection, not from the model learning the problem.
- **Correctness rests entirely on the evaluation function.** The system guarantees only that candidates run inside isolated containers within time limits. If the evaluator has a loophole, search will exploit the loophole rather than solve the problem.

Its predecessors each carried tighter restrictions: FunSearch (2023) evolved only a single function and required millions of model calls; AlphaTensor (2022) and AlphaDev (2023) relied on reinforcement learning, demanding bespoke modeling and training for every problem. AlphaEvolve can edit entire files, accept multiple metrics, and typically operates with a few thousand calls.

## Where It Applies

| Setting | Examples | What the Evaluator Checks |
|---|---|---|
| Finite mathematical constructions | Multiplying $4×4$ complex matrices in 48 multiplications (two-level Strassen takes 49); 593 mutually touching unit spheres in 11-dimensional space | An algebraic identity or set of distances checked in exact arithmetic; the result is a certificate anyone can verify |
| Bounds for extremal problems | Circle packing, autocorrelation inequalities, Erdős's minimum overlap problem; a November 2025 paper systematically tested 67 problems, matching best-known results on most and improving several | The candidate construction's objective value and constraint satisfaction |
| Parameters inside a proof framework | Lowering the matrix multiplication exponent upper bound from 2.371339 to 2.371177 in August 2026: the framework is the existing laser method, and what evolved was the optimizer searching for parameters | A system of inequalities, finally re-verified in exact rational arithmetic |
| Heuristics and kernels in engineering systems | Data-center job scheduling, matrix-multiplication kernels for model training, database write policies | Resource usage or latency measured on replayed real workloads |

What all four categories share is that candidate quality can be adjudicated programmatically within minutes to hours. The epistemic status of their conclusions differs markedly: the first yields exact constructions valid for all inputs; the third yields asymptotic bounds whose novelty lies in parameters rather than proof architecture; and the fourth reflects measurements on specific workloads that may not generalize to other workloads.

The kinds of problems it does *not* suit follow immediately: those taking days to evaluate once, those lacking a reliable evaluation function, and those whose answer is itself a proof.

## How to Use It

There are three routes:

- **The official minimal implementation.** Released in November 2026 under the Apache 2.0 license for local execution. Requires Docker (candidates execute inside containers) and a Gemini API key. The user writes an initial program marking editable regions, plus an `evaluate` function returning the scores to maximize. A configuration file sets the total number of model calls and concurrency; the bundled circle-packing example uses 100 calls and 4-way concurrency. By default, each evaluation is capped at 2,000 seconds, 512 MB of memory, a single core, and no network access. The same repository includes initial programs and verification scripts for the published mathematical results.
- **Managed service on Google Cloud.** Comes with public API documentation and client libraries; search runs in the cloud on a usage-based billing model.
- **Community reimplementations.** Projects such as OpenEvolve and ShinkaEvolve follow a similar architecture and can connect to other models.

Whichever route is chosen, the real effort goes into the evaluation function rather than the framework itself. Four rules govern writing an evaluator:

1. **Verify correctness independently.** Never trust what a candidate self-reports. The official circle-packing evaluator independently re-checks that every radius is nonnegative, every circle lies within the boundary, and no two circles overlap before summing the radii.
2. **Prevent score hacking.** Candidates must have no access to ground-truth answers and must not memorize development cases; runtime and memory accounting must cover every subprocess a candidate spawns.
3. **Separate development and held-out suites.** Search sees only the development set; once the final program is selected, evaluate it once on the held-out set.
4. **Account for everything.** Record total model calls, failed evaluations, and total compute time; otherwise a fair comparison against "random search under the same budget" is impossible.

## What It Can Do for Factoring Algorithms

Factoring enjoys a convenient property: multiplying candidate divisors back together immediately reveals whether they are valid, so correctness checking is both cheap and completely reliable. The harder half is defining what "better" means. That splits into two distinct regimes.

### Searching Over Programs: Parameters, Schedules, and Kernels

Here "better" means finding factors in less time across a batch of composites. Ordered from highest to lowest tractability:

1. **Budget scheduling for [ECM](#/algorithm/ecm).** Fix GMP-ECM as the backend and evolve only a short function: given the bit length of the composite and time spent so far, choose the next $B_1$, $B_2$, and curve count. The evaluator runs it on a suite of composites with known factor-size distributions, measuring the fraction factored within a fixed budget and average runtime. Baselines to beat are the manual's recommended parameter tables and random search under the same budget. Candidates see only the composite itself, never the size of its factors.
2. **Allocation across methods.** Use a small decision tree to decide how to divide time among [ρ](#/algorithm/pollard-rho), [p−1](#/algorithm/pollard-p-minus-1), [p+1](#/algorithm/williams-p-plus-1), and ECM, and when to switch to sieving. Grant no "almost there" partial credit when no factor is found; score strictly on final success and elapsed time.
3. **Localized components of [the Number Field Sieve](#/algorithm/gnfs).** Polynomial selection is the best fit: what evolves is a "search program for good polynomials," scored by polynomial quality metrics and validated by a short real sieving run measuring relation yield. Sieving kernels can also be targeted, provided every emitted relation is checked individually and downstream linear algebra is verified not to slow down.

None of these three alters the asymptotic complexity of any algorithm. They tune constants and policies, and their conclusions apply only to the class of composites tested.

### Finding Parameters for Proofs

Rigorous factoring theorems frequently contain an optimization segment in their proofs: choosing smoothness bounds, polynomial degrees, and trial counts to balance costs, thereby yielding the constant $c$ in $L_N[1/3, c]$. The unconditional theorem of [Chapter 34](#/algorithm/cogentic-randomized) gives constant 105, far above the Number Field Sieve's heuristic 1.923; the theorem in [Chapter 32](#/algorithm/lenstra-pomerance) contains constants of a similar nature.

Whenever such a proof segment can be cast as "if a tuple of parameters satisfies a system of inequalities, then the theorem holds with constant $c$," an evaluation function follows directly: check the inequalities and return $c$. That is precisely how the matrix multiplication exponent result worked—humans supplied the framework, the system searched only for parameters, and exact arithmetic verified the final bound. This can tighten constants inside already-proved theorems, though it cannot invent new proof ideas.

Beyond that, its assistance to theorem proving is indirect:

- **Test before proving.** Before investing effort in proving a lemma, let search hunt for counterexamples. Failing to find one does not prove the lemma, but finding one saves substantial time.
- **Division of labor with proof-writing systems.** The 2025 mathematics paper already demonstrated such a pipeline: AlphaEvolve discovers a construction, another model drafts a proof, and a proof assistant formalizes it. The two November 2026 factoring theorems came from a different class of system in which multiple agents divide up proposing lemmas, checking them, and searching for counterexamples—not AlphaEvolve. Their formalization status is covered in [Chapter 36](#/read/formalization).

### What It Cannot Do

- Timing measurements at finite bit lengths, no matter how clean the curve fit, cannot establish asymptotic complexity.
- There is no evidence that this kind of search can discover a classical polynomial-time factoring algorithm. Every known success improves within a representation and evaluator supplied by humans.
- It cannot replace proof. A complexity theorem must hold for all inputs, whereas an evaluation function can inspect only finitely many.

## How to Start Within the Scope of This Book

The first experiment should be ECM budget scheduling, for three reasons: the backend is mature and correctness verification cannot err; candidates are short functions that are easy to constrain; and each evaluation takes only a few minutes. Prepare three disjoint batches of composites (development, selection, and held-out), stratified by factor bit length; pin the GMP-ECM version and random seeds; measure both the recommended parameter table and random search as baselines before starting evolution. The 289-digit cofactor from [Chapter 47](#/read/case-2018) should be inspected only at the very end, never included in search.

## Sources

- A. Novikov et al., AlphaEvolve: A coding agent for scientific and algorithmic discovery, 2025. [arXiv:2506.13131](https://arxiv.org/abs/2506.13131)
- B. Georgiev, J. Gómez-Serrano, T. Tao, A. Z. Wagner, Mathematical exploration and discovery at scale, 2025. [arXiv:2511.02864](https://arxiv.org/abs/2511.02864)
- New upper bound on the matrix multiplication exponent, August 2026. [arXiv:2608.16884](https://arxiv.org/abs/2608.16884)
- Official minimal implementation and verification code for mathematical results: [google-deepmind/alphaevolve](https://github.com/google-deepmind/alphaevolve); earlier results-only repository: [alphaevolve_results](https://github.com/google-deepmind/alphaevolve_results)
- Client library for the managed service: [Google-Cloud-AI/alphaevolve-on-googlecloud](https://github.com/Google-Cloud-AI/alphaevolve-on-googlecloud)
- B. Romera-Paredes et al., Mathematical discoveries from program search with large language models (FunSearch), *Nature* 625 (2024). [Full text](https://pmc.ncbi.nlm.nih.gov/articles/PMC10794145/)
- P. Zimmermann, B. Dodson, 20 years of ECM, ANTS VII (2006), and the GMP-ECM documentation (recommended $B_1$ and curve counts).
- The two November 2026 factoring theorem papers: [google-research commit 3f540f4](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers)
