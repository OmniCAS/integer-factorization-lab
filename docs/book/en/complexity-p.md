# P: What Polynomial Time Means

P is not the collection of programs that happen to run quickly today. It is a class of **decision problems**: a single deterministic classical algorithm answers every input correctly, with worst-case running time bounded by a fixed polynomial in the input length.

This page unpacks that definition and connects it to randomized computation, quantum computation, and factoring. Definitions and open-status statements were checked on **2026-12-05**. Recent paper titles are not treated as resolutions of P versus NP or BQP.

## The Quantifiers in the Definition

Represent a decision problem by a language $L⊆{0,1}^*$. An input string x has length $n=|x|$; strings in L require “yes,” and all other strings require “no.”

$$L∈P  ⇔   ∃M,∃p, ∀x: M(x)=1_L(x), T_M(x)≤p(|x|).$$

M is one fixed deterministic classical machine, and p is one fixed polynomial. The familiar notation $P=∪_{k≥1}DTIME(n^k)$ suppresses constant factors and lower-order terms. Standard comparable models include multitape Turing machines and reasonable machines charging for bit operations; polynomial simulation overhead does not change P. See [Cook's official problem description, Section 1](https://www.claymath.org/wp-content/uploads/2022/06/pvsnp.pdf).

| Requirement | What it excludes |
|---|---|
| One fixed algorithm M | A separately supplied answer table for every length, without a generation procedure |
| Correctness on every input x | Good performance only on most samples or a particular distribution |
| A worst-case time bound | Fast average behavior with rare, possibly unbounded retries |
| A polynomial in input length | Counting steps in the integer's value N and calling that polynomial in log N |

The definition does not guarantee a small exponent, reasonable constants, or practical performance at every length. $n^{100}$ is polynomial but rarely an attractive engineering proposition. Complexity classification and concrete performance require separate accounts.

## Why Length Matters More Than Numerical Value

A positive binary integer N has length $n=⌊log₂N⌋+1$. Increasing the length from n to n+1 roughly doubles its numerical range while adding only one input bit.

| Written cost | In terms of bit length n | Polynomial time? |
|---|---|---|
| $O(n³)$ | Cubic in input length | Yes, provided elementary operations are charged appropriately |
| $Θ(N)$ | $2^{Θ(n)}$ | No |
| $Θ(√N)$ | $2^{Θ(n)}$, with a smaller exponent | No |
| $N^{1/5}$ times logarithmic factors | $2^{Θ(n)}$ | No |
| $exp(Θ(n^{1/3}(log n)^{2/3}))$ | Subexponential in n, but larger than every fixed polynomial | This growth template is subexponential, not polynomial |

The final row describes a cost shape, not a new factoring guarantee. If a paper gives only the corresponding O upper bound, that does not prove its actual runtime is nonpolynomial. Heuristics, randomness, and constants remain separate qualifications.

Writing N in unary makes an N-step procedure linear in that much larger input. Cryptography, however, transmits compact binary integers. Changing the encoding changes the input scale. Likewise, multiplying arbitrarily long integers cannot automatically count as one step: operand length, precision, and data movement must be charged.

## Decision Problems, Functions, and Search

The elements of P are languages, not individual integers, programs, or arbitrary output tasks. The corresponding function class FP requires a deterministic polynomial-time algorithm to output a string determined by its input.

| Task | Output | Appropriate formulation |
|---|---|---|
| Determine whether N is prime | Yes/no | A primality decision language in P |
| Compute gcd(a,b) | An integer | An FP function |
| Check whether a supplied d divides N | Yes/no | A P language, without a promise to find d |
| Output N's complete prime factorization | Integers with multiplicities | A function problem, not directly the definition of P |

Primality has a deterministic polynomial-time algorithm, as established by the [AKS paper](https://www.cse.iitk.ac.in/users/manindra/algebra/primality_v6.pdf). This does not automatically output a composite integer's factors. “It has a factor” and “it has a factor below this threshold” provide different information.

Search and decision can sometimes be reduced to one another, but the reduction must be supplied. Not every related-sounding yes/no predicate recovers an answer.

## A Factoring Decision Problem Strong Enough for Search

Define FACTOR-BOUND:

$$FACTOR-BOUND={⟨N,B⟩: N≥2, 0≤B<N, ∃d, 2≤d≤B, d∣ N}.$$

Both N and B are binary. Malformed strings or out-of-range numbers receive “no.” This defines a language with an answer on every input, not a promise silently ignoring invalid inputs.

For a fixed N, the predicate asks whether a nontrivial factor is at most B. Once the answer becomes yes, increasing B cannot make it no. Therefore:

1. Test primality. If N is prime, output it. Otherwise some factor is at most $⌊√N⌋$.
2. Binary-search $[2,⌊√N⌋]$ using FACTOR-BOUND, finding the smallest threshold receiving yes.
3. That threshold d is the least nontrivial divisor and is necessarily prime. Check divisibility and process N/d.

For $N=77$, the initial interval is [2,8]:

| Query B | Answer | Remaining interval |
|---|---|---|
| 5 | No | [6,8] |
| 7 | Yes | [6,7] |
| 6 | No | [7,7] |

This recovers 7 and checks $77=7×11$. The actual reduction does not store 7 or 11 beforehand; the table illustrates how threshold answers locate the factor.

Each split uses $O(n)$ queries, and there are at most n prime factors counted with multiplicity. A conservative total is $O(n²)$ queries, with polynomial-length intermediate values. If FACTOR-BOUND is in P, replacing its queries with its algorithm yields a complete-factorization function in FP. Conversely, an FP factorization algorithm decides FACTOR-BOUND by comparing the least prime factor with B. [Watrous's introductory paper](https://cs.uwaterloo.ca/~watrous/Papers/IntroductionQuantumCircuits.pdf) explains the precise transition from Shor's outputs to a BQP decision problem.

**The query cannot be replaced by “does B divide N?”** Divisibility is not monotone in B, so this binary search fails. Merely asking whether the current N is composite also does not supply the threshold information needed to narrow an interval.

## Why This Does Not Represent All of NP

FACTOR-BOUND is in NP: a suitable divisor d is a short certificate, and its range and divisibility are easy to verify.

It is also in coNP. For a valid no-instance, provide the complete prime factorization of N. Verify primality, exact product, and that every prime factor exceeds B. Finding this certificate may be hard; verifying it is polynomial-time. Prime N is included. Invalid inputs are checked directly.

Thus

$$FACTOR-BOUND∈NP∩coNP.$$

This proves neither membership nor nonmembership in P. If this language were NP-complete under ordinary polynomial-time many-one reductions, NP=coNP would follow; no such classification is established. “Factoring seems difficult” is not “factoring is proved NP-complete.”

NP means that every yes-instance has a polynomial-length classical certificate verifiable in polynomial time. It does not mean that exhaustive exponential search is necessary, or that every NP problem is hard: $P⊆NP$. Whether P=NP remains open; [Clay's current listing](https://www.claymath.org/millennium/p-vs-np/) still marks it unsolved.

## The Randomized and Quantum Context

The established containment chain is

$$P⊆BPP⊆BQP⊆PP⊆PSPACE.$$

Every symbol here denotes containment, not a proved strict separation. BPP is classical randomized polynomial time with bounded error on each input; BQP is the quantum decision counterpart. PP permits acceptance probability only slightly above versus at most 1/2, with potentially tiny gaps. PSPACE bounds space, not polynomial time. See [Watrous's survey](https://cs.uwaterloo.ca/~watrous/Papers/QuantumComputationalComplexity.pdf) and the [Fortnow–Rogers paper](https://arxiv.org/abs/cs/9811023).

**Polynomial circuit size also needs uniformity.** A standard classical requirement is that a deterministic polynomial-time procedure, given $1^n$, generates a circuit accepting n-bit inputs. Such uniform circuit families characterize P. Arbitrarily supplied polynomial-size circuits without efficient generation lead to nonuniform models such as P/poly, not automatically to P.

The relevant open relationships remain as follows. This review found no established resolution of these general questions:

| Question or implication | Status and meaning |
|---|---|
| P=BPP? | Open; universal derandomization is not a theorem |
| P=BQP? | Open; Shor beating current classical algorithms is not a classical lower bound |
| BPP=BQP? | Open; this more directly isolates quantum power from classical randomness |
| NP⊆BQP? Or BQP⊆NP? | Both directions are unknown; NP and BQP do not form a known inclusion chain |
| If BPP≠BQP | P⊆BPP implies P≠BQP |
| If P≠BQP | This alone does not imply BPP≠BQP; classical randomness might account for the difference |

Recent 2026 results about quantum queries, exact quantum factoring, and algebraic complexity require their own models. They do not automatically resolve the unknown entries. See the separate [BQP page](#/read/complexity-bqp).

## What P=BQP Would Actually Give

By definition, **every BQP decision language would have a deterministic classical polynomial-time decision algorithm**. The containment chain would also yield P=BPP=BQP.

Because FACTOR-BOUND has a quantum polynomial-time decision algorithm, the explicit binary-search reduction above would additionally produce deterministic classical polynomial-time complete factorization. This is a task-specific constructive consequence, not an assumption that all quantum tasks have been simulated classically.

The language-class equality alone does not immediately imply:

- Efficiently outputting the full amplitudes of every quantum state.
- Efficiently sampling the complete output distribution of every quantum circuit.
- P=NP, because NP⊆BQP is not already known.
- A practical RSA attack or reasonable concrete constants.

Sampling, search, promise problems, and total decision languages have distinct complexity classes. [Aaronson's sampling/search equivalence](https://arxiv.org/abs/1009.5104) relates particular search-class and sampling-class equalities; its premise cannot be replaced by P=BQP. A decision result needs a suitable reduction before it becomes an answer-producing or physical-simulation result.

## Reviewing a Claim of Membership in P

First specify the input and output. Then ask whether the exponent is fixed, whether the algorithm and circuit generation are uniform, and whether the budget includes preprocessing, training, tables, precision, and verification. Is success worst-case, distributional, or a finite experiment? Are factor information or an oracle supplied? Does the result decide a language, or describe a heuristic for a special family?

A polynomial bound in input length must cover the whole algorithm family. Rapidly factoring a particular structured 1000-bit number, counting an unbounded integer operation as one step, finite lookup tables, and an oracle separation do not individually supply that proof.

Continue with [BQP](#/read/complexity-bqp), the [quantum factoring chapter](#/read/quantum-factoring), the [integer factoring problem](#/read/problem), and [one-way functions](#/read/one-way-functions).

## Primary Sources and Review Scope

- [Stephen Cook: The P versus NP Problem](https://www.claymath.org/wp-content/uploads/2022/06/pvsnp.pdf): definitions of P, NP, input length, and worst-case time.
- [Agrawal–Kayal–Saxena: PRIMES is in P](https://www.cse.iitk.ac.in/users/manindra/algebra/primality_v6.pdf): primality decision is distinct from outputting factors.
- [John Watrous: An Introduction to Quantum Information and Quantum Circuits](https://cs.uwaterloo.ca/~watrous/Papers/IntroductionQuantumCircuits.pdf): factoring outputs, classical processing, and BQP decision.
- [Watrous: Quantum Computational Complexity](https://cs.uwaterloo.ca/~watrous/Papers/QuantumComputationalComplexity.pdf); [Fortnow–Rogers](https://arxiv.org/abs/cs/9811023): models, containments, and relativization.
- [Scott Aaronson: The Equivalence of Sampling and Searching](https://arxiv.org/abs/1009.5104): decision equality is not automatically equality for all sampling tasks.
- [Clay's P versus NP listing](https://www.claymath.org/millennium/p-vs-np/) and the [2026 quantum-query exposition](https://arxiv.org/abs/2611.11626): current status and scope checks, not an independent replay of all proofs.

Further reading: [Recent OpenAI research and the P=BQP claim](#/read/openai-complexity-progress).
