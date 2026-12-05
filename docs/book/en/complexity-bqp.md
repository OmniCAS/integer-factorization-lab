# BQP: What Quantum Polynomial Time Guarantees

BQP is a class of decision problems. A uniformly generated quantum algorithm of polynomial size answers **each input** correctly with probability at least 2/3. It permits controlled random failure, but not free preprocessing, unspecified precision, or an unaccounted-for low success rate.

Polynomial-time quantum factoring is an important application, not the definition of BQP or a claim that every difficult problem admits a quantum speedup. Definitions, open-status statements, and recent primary sources were checked on **2026-12-05**.

## Start with a Language and One Output Bit

Let $L⊆{0,1}^*$, with input $x∈{0,1}^n$. A polynomial-time uniformly generated family $C_n$ uses polynomially many gates and qubits, starts with x and zero-initialized ancillas, and measures an acceptance bit:

$$x∈L ⇒ Pr[C_n(x)=1]≥2/3,$$

$$x∉L ⇒ Pr[C_n(x)=1]≤1/3.$$

This defines bounded-error quantum polynomial time. The guarantee holds for every x; it is not a claim that roughly two-thirds of randomly selected inputs are answered correctly. A language has no third category of inputs for which the algorithm accepts no responsibility.

The constants are not special physical quantities. Independent repetition and majority vote reduce error to $2^{−s(n)}$ with polynomial overhead for any specified polynomial s. Finite repetition does not automatically turn nonzero error into probability-one correctness. See [Watrous's survey, Section IV](https://cs.uwaterloo.ca/~watrous/Papers/QuantumComputationalComplexity.pdf).

## Uniformity, Gates, and Precision Are Part of the Model

Uniformity requires a deterministic classical algorithm to generate a description of $C_n$ from $1^n$ in polynomial time. An equivalent convention generates an input-fixed circuit from x, charging for that classical generation rather than allowing it to solve a hard problem in advance.

Gates come from a fixed finite standard set of bounded arity, such as the universal Hadamard/T/CNOT set. Reasonable universal gate sets define the same BQP when they efficiently approximate one another to the required precision. When a circuit description is itself the input, its length must be counted too; one cannot count only a numerical parameter while ignoring the rest of the description.

| Convenient-looking assumption | What must be accounted for |
|---|---|
| One small circuit for every length | Can the circuits be generated efficiently and uniformly? Otherwise the model is nonuniform |
| An arbitrary real-angle gate | How is its parameter computed, represented, and synthesized? Infinite precision cannot hide the answer |
| A supplied special quantum state | Does the budget include state preparation and its success probability? |
| Retaining a rare measurement outcome | Is this conditioning or an executable procedure? Waiting for the outcome has a cost |
| Retrying until success | Is the guarantee expected or worst-case time, and what are the stopping and error conventions? |

For polynomially many gates, sufficiently accurate per-gate approximations keep total error well below the decision gap. This explains BQP's robustness to precision; it does not permit arbitrary errors or remove the need for fault tolerance.

## BPP versus BQP: Amplitudes, Not Just Random Sources

BPP is classical randomized polynomial time with the same per-input bounded-error guarantee. Quantum Hadamards followed by measurement generate classical random bits, and classical computations have reversible implementations. Hence $BPP⊆BQP$.

The reverse direction cannot simply replace every quantum gate with a random transition. Quantum probabilities are squared magnitudes of sums of complex amplitudes. Ordinary probability vectors lack negative signs and phases.

For example, two successive Hadamards satisfy

$$H|0⟩=(|0⟩+|1⟩)/√2,   H²|0⟩=|0⟩.$$

The path amplitudes reaching $|1⟩$ sum to $1/2−1/2=0$. If the first gate is replaced by a classical coin-flip mixture, another identical random transition leaves a half-and-half distribution instead.

This one-qubit example refutes that particular incorrect simulation, **not every efficient classical simulation**. The example itself is classically computable in constant time. The general BPP versus BQP question remains open.

## Established Containments and Their Limits

For standard language classes,

$$P⊆BPP⊆BQP⊆PP⊆PSPACE.$$

| Containment | Reason | What it does not establish |
|---|---|---|
| P⊆BPP | A randomized algorithm may ignore its coins | Randomness is proved useless |
| BPP⊆BQP | Reversible classical simulation and random-bit generation | A quantum computer is merely randomized classical hardware |
| BQP⊆PP | Signed counting tools analyze quantum paths | Efficient ordinary classical randomized simulation |
| PP⊆PSPACE | Polynomial space suffices to enumerate and accumulate the relevant counts | Polynomial-space algorithms always finish in polynomial time |

PP uses acceptance probability greater than 1/2 for yes and at most 1/2 for no. The gap can be exponentially small, making ordinary sampling very expensive. BPP and BQP require a constant, amplifiable gap. “Probabilistic” does not make PP the same as BPP.

A sharper known upper bound is BQP⊆AWPP; PP is used here as a simpler coordinate. See the [Fortnow–Rogers counting-complexity results](https://arxiv.org/abs/cs/9811023). No arrow in this chain is asserted to be strict.

There is also $P⊆NP⊆PP⊆PSPACE$, but **neither direction between NP and BQP is known**. If SAT were in BQP, SAT's NP-completeness and BQP's closure under classical polynomial-time reductions would imply NP⊆BQP. This alone would not imply BQP⊆NP.

This review found no established resolution of P=BPP, P=BQP, BPP=BQP, NP⊆BQP, or BQP⊆NP. The [P page](#/read/complexity-p) distinguishes their logical implications.

## An Oracle Separation Keeps Its Superscript

An oracle is an additional black box whose queries are charged as unit operations. Quantum machines ordinarily query the same classical function in superposition; classical machines make ordinary queries. A result $BQP^O⊄BPP^O$ concerns such a world. Deleting O does not prove the unrelativized separation.

The [Raz–Tal result](https://eccc.weizmann.ac.il/report/2018/107/) supplies an oracle with $BQP^O⊄PH^O$. Its query and circuit lower bounds use the black-box access model. In another direction, [Fortnow–Rogers](https://arxiv.org/abs/cs/9811023) construct a relativized world with P=BQP while the polynomial hierarchy remains infinite.

These are substantive results about computational power and proof techniques. An actual machine must still implement the queried function. A specially designed black box does not become a free subroutine on every real input.

## Factoring: Function Outputs and BQP Decision

Producing a complete prime-factor list is a function task, commonly described with a bounded-error quantum function/search class such as FBQP. Strictly phrasing “factoring is in BQP” requires a corresponding yes/no problem.

The [P page's](#/read/complexity-p) FACTOR-BOUND asks whether a nontrivial divisor is at most B. Shor's output can be processed by checking primality, product, and threshold while keeping total failure probability below a constant, yielding a BQP decision algorithm. [Watrous's introduction](https://cs.uwaterloo.ca/~watrous/Papers/IntroductionQuantumCircuits.pdf) explains how classical processing composes with quantum circuits.

Conversely, FACTOR-BOUND in P permits monotone threshold binary search and deterministic classical polynomial-time factorization. Thus P=BQP has that specific factoring consequence; it does not automatically supply classical sampling of every quantum output distribution.

### A 2026 Exact-Factoring Manuscript Changes the Error Guarantee

Theorem 1.1 in OpenAI's [fixed-commit manuscript](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/Exact-quantum-factoring-over-a-fixed-finite-gate-set-September-25-2026/main.pdf) claims a polynomial-time uniform family with polynomial worst-case gates and qubits, taking only binary N and outputting its complete sorted prime list, including multiplicities, with probability one.

The fixed bounded-arity gate set is NOT, CNOT, Toffoli, H, S=diag(1,i), their inverses, and singly controlled versions. Section 5.3 engineers an actual success-flag probability of exactly 1/4, then uses one ordinary reflection-amplification step to reach certainty. It does not freely postselect a rare branch, take a supplied multiple of the unknown order, or use input-dependent continuous-angle gates.

This page checked the statement and key construction boundaries, **not a replay of its Lean formalization or an independent certification of the entire proof**. In the manuscript's exact gate model, the function is an exact quantum polynomial-time factoring task. Corresponding decision versions fit EQP and hence BQP. The function itself should not be called an EQP language without that distinction.

The result targets certainty and worst-case polynomial bounds, not classical dequantization. Its polynomial parameters are large, and it explicitly disclaims practical resource improvements or classical polynomial-time factoring. It does not settle P versus BQP.

## Promise Problems Are Not Omitted Input Checks

A promise problem specifies disjoint sets $Π_{yes},Π_{no}$. Correctness is required only on these sets; other inputs may receive arbitrary behavior. The associated class is PromiseBQP, not automatically the total-language class BQP.

For example, given a quantum circuit, **promise** that its acceptance probability is at least 2/3 or at most 1/3, and decide which. Circuits with probabilities in the intervening interval are outside the promise. This circuit-evaluation task is standard PromiseBQP-complete. Without assigning that interval a comparably easy label, it is not a standard total-language BQP-complete problem.

The definition of BQP has no such escape: the fixed algorithm for a particular language must meet its high/low probability guarantee for every x. This is an algorithmic guarantee, not permission to delete difficult inputs afterward.

Consequently, universally simulating an arbitrary supplied circuit is often a stronger demand than finding a classical algorithm separately for each BQP language.

## Three Different Equalities: Decision, Search, Sampling

| Statement | Required task |
|---|---|
| BPP=BQP | Every quantum decision language has a bounded-error classical randomized algorithm |
| Search equality FBPP=FBQP | Produce an allowed answer under the applicable search-class definition |
| Sampling equality SampP=SampBQP | Sample the output distribution itself under the specified approximation standard |

SampP here denotes **randomized classical** sampling. The search classes are also used in the broad sense of the cited paper. Under its standard approximation and uniformity conventions, [Aaronson's theorem](https://arxiv.org/abs/1009.5104) establishes

$$SampP=SampBQP ⇔ FBPP=FBQP.$$

This search equality implies the corresponding promise-decision equality, which implies BPP=BQP for languages. Starting only with the rightmost language equality does not justify reversing the chain. In particular, P=BQP is not an automatic theorem of classical simulation for all quantum states and sampling tasks.

Factoring's decision-to-search transition works because an explicit threshold reduction is available. General sampling does not come with an automatic binary-search argument.

## Accounting for a Claimed Classical Simulation

Let p be a circuit's acceptance probability. A uniform deterministic polynomial-time procedure estimating p to additive error less than 1/12 for every such circuit would cross the BQP decision gap, giving a sufficient condition for P=BQP. This universally applicable estimator is a stronger premise; it is not an arbitrary-circuit simulator already known to follow from P=BQP.

A bounded-error randomized estimate, or suitable sampling with sufficiently small total-variation error, can instead support amplified classical randomized decision. The result and its premises must still distinguish languages, promises, and sampling tasks.

| Step | Frequently omitted cost |
|---|---|
| Store a dense q-qubit state | $2^q$ complex amplitudes: a cost of this method, not a lower bound for every classical algorithm |
| Randomly sample signed paths | Large weights and cancellation; counting sampled paths alone is insufficient |
| Monte Carlo estimation | A conventional unbiased estimator of variance $σ²$ needs roughly $σ²/ε²$ samples for constant-confidence error control; the variance and precision requirements need bounds |
| Increase precision | Cost polynomial in $1/ε$ becomes exponential when $ε=2^{−n}$ |
| Offline training or tables | Data acquisition, training, weight precision, storage growth, and generation |
| Invoke a subroutine | Oracles, postselection, and special-state preparation are not free by default |

Classical complex arithmetic can preserve phase. The difficulty is controlling the information required, error, and total cost simultaneously. Small-circuit simulations and special low-entanglement methods do not automatically meet that universal requirement. Failure of dense simulation does not prove BPP≠BQP either.

## Reading the 2026 Quantum-Query Simulation Result

[Turturean's AA manuscript](https://arxiv.org/abs/2611.09773) and the [Blanc–Docter–Strassle–Tan exposition](https://arxiv.org/abs/2611.11626) establish an influential-variable result for bounded low-degree polynomials and derive quantum-query simulation consequences.

The exposition's Section 1 states the relevant scope: if a partial Boolean function has a promise domain covering at least a δ fraction of all inputs and a t-query quantum algorithm, then a classical algorithm uses $poly(t,1/δ,1/α)$ queries and is correct on at least a $1−α$ fraction of the promise domain.

Three qualifications are essential:

1. The bound concerns **queries**, not automatically the total classical time for selecting them and processing information.
2. Correctness is on **most inputs** in the stated distributional sense, not every input as required by BQP.
3. Its connection between random-oracle and unrelativized complexity preserves heuristic/promise-class distinctions; it is not an unconditional P=BQP theorem.

Shor's modular-exponentiation function has strong algebraic structure and a short efficient description through N and a. A random truth table and its description have a different size relationship. This theorem does not give classical polynomial-time factorization of random RSA moduli. This page checks statements and model boundaries without replaying Lean, and does not reattribute a PSI/Anthropic result to OpenAI.

Continue with [P](#/read/complexity-p), the [quantum factoring chapter](#/read/quantum-factoring), [classical random simulation](#/read/quantum-simulation), and [one-way functions](#/read/one-way-functions).

## Primary Sources and Evidence

- [Watrous: Quantum Computational Complexity](https://cs.uwaterloo.ca/~watrous/Papers/QuantumComputationalComplexity.pdf): uniform circuits, bounded error, containments, and promises.
- [Fortnow–Rogers: Complexity Limitations on Quantum Computation](https://arxiv.org/abs/cs/9811023): counting bounds and relativized P=BQP worlds.
- [Raz–Tal: Oracle Separation of BQP and PH](https://eccc.weizmann.ac.il/report/2018/107/): separation with an oracle, not an unrelativized classical lower bound.
- [Watrous: An Introduction to Quantum Information and Quantum Circuits](https://cs.uwaterloo.ca/~watrous/Papers/IntroductionQuantumCircuits.pdf): composing sampled outputs and factoring decision.
- [Aaronson: The Equivalence of Sampling and Searching](https://arxiv.org/abs/1009.5104): precise premises for the search/sampling equality.
- [2026 AA exposition](https://arxiv.org/abs/2611.11626): query, distributional, promise, and total-time boundaries; no independent formal-proof replay here.

Further reading: [Recent OpenAI research and the P=BQP claim](#/read/openai-complexity-progress).
