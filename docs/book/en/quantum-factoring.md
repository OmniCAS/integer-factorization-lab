# Quantum Factoring: From a Period to a Factor

> Added 2026-12-05: see the separate definitions of [P](#/read/complexity-p) and [BQP](#/read/complexity-bqp), and the [recent research review](#/read/openai-complexity-progress) for OpenAI’s new fixed-gate exact quantum factoring manuscript and formalization scope. The Shor exposition and small examples below retain their original verification scope.

Shor's algorithm replaces a hard-to-find integer factor with a period that a quantum computer can extract efficiently. Continued fractions, modular exponentiation, and gcd computations must still turn the measurement into a factor. One measurement does not reveal every function value, and the circuit does not write the factors directly into individual qubits.

This chapter develops that mathematical chain, its circuit, two complete examples, failure conditions, and resource accounting, before examining Regev's algorithm and subsequent work. Input size always means $n=⌊log₂N⌋+1$, not the numerical value of $N$. The primary sources listed here were rechecked on **2026-12-04**; earlier surveys elsewhere retain their own research snapshots.

## How the Problem Changes

First handle even numbers, primes, and perfect powers classically. For the remaining odd composite, choose $1<a<N$ and compute $gcd(a,N)$. If it exceeds 1, a classical factor has already been found. If it is 1, proceed to order finding.

The multiplicative order of $a$ is the smallest positive integer satisfying

$$r=ord_N(a),\qquad a^r≡1\pmod N.$$

It is also the least positive period of $f(x)=a^x mod  N$. If the recovered $r$ is even, set $w=a^{r/2} mod  N$. Then

$$w²≡1\pmod N,\qquad N\mid(w−1)(w+1).$$

When $w≢±1\pmod N$, both $gcd(w−1,N)$ and $gcd(w+1,N)$ are proper factors. For $N=pq$, they are $p,q$: modulo each odd prime, the square roots of 1 are just the two signs. A nontrivial square root chooses different signs at the two primes, combined by the Chinese remainder theorem.

The full procedure therefore has three parts:

| Stage | Input and operation | Information actually obtained |
|---|---|---|
| Classical preparation | Preprocess, choose a random base, take a gcd, prepare multiplication constants | A valid unit $a$, or an already discovered factor |
| Quantum sampling for order finding | Reversible modular exponentiation, phase estimation, inverse QFT, measurement | An integer $c$ for which $c/Q$ may be close to some $s/r$ |
| Classical post-processing | Continued fractions, candidate checks, bounded supplementary searches, gcds | An exactly checked factor; an unsuccessful attempt remains unsuccessful |

The reduction and polynomial-time quantum period-finding construction appear in the factoring portion of [Shor's original paper](https://arxiv.org/abs/quant-ph/9508027v2). Complete factorization additionally requires recursively processing the remaining blocks and establishing primality of terminal factors. A single split is not a complete answer.

## How the Period Enters the Quantum State

### Registers and Reversible Multiplication

Choose $Q=2^t$. A convenient textbook configuration takes $N²≤Q<2N²$, using about $2n$ control qubits and $n$ target qubits, plus arithmetic workspace. This is an explanatory configuration, not the smallest-width circuit.

Start with $|0⟩^{⊗t}|1⟩$ and apply Hadamard gates to the control register:

$$|ψ_0⟩=Q^{−1/2}∑_{x=0}^{Q−1}|x⟩|1⟩.$$

Use a modular-multiplication unitary $U_a$ on the target. For $0≤y<N$,

$$U_a|y⟩=|ay mod  N⟩.$$

The condition $gcd(a,N)=1$ makes this a permutation and allows a reversible implementation. Unused encodings $y≥N$ also need a reversible extension, such as leaving them fixed. Physical arithmetic must clean up its auxiliary registers. Overwriting or discarding old values is not generally a valid quantum operation.

Write the control value as $x=∑_j x_j2^j$. Classically precompute $a^{2^j} mod  N$; control bit $j$ determines whether that constant is multiplied into the target. The resulting state is

$$|ψ_1⟩=Q^{−1/2}∑_{x=0}^{Q−1}|x⟩|a^x mod  N⟩.$$

These constants require only efficient modular exponentiation, not the unknown order. This distinction matters when inspecting small Shor implementations: constructing the public $N,a$ multipliers is legitimate; first finding the order classically and then manufacturing a measurement distribution is a different experiment.

### A Period Is a Relationship Between Amplitudes

If the target is measured and yields $a^k mod  N$, the control state becomes

$$L_k^{−1/2}∑_{j=0}^{L_k−1}|k+jr⟩,\qquad
L_k=⌊(Q−1−k)/r⌋+1.$$

Its exponents differ by $r$. Measuring the target is optional: ignoring it while reading only the control register gives the same marginal distribution. This conditional state is an analytical explanation, not a preparation procedure that needs to know $k$ or $r$.

**When $r$ does not divide $Q$, this is a truncated arithmetic progression, not an exactly periodic state on a finite $Q$-dimensional space.** Different branches can have lengths differing by one. Their spectra consequently have nearby peaks and sidelobes; their probabilities cannot simply be placed at integer multiples of $Q/r$.

## What Phase Estimation and the QFT Do

The same process can be understood through eigenphases. On the modular-multiplication orbit, define

$$|u_s⟩=r^{−1/2}∑_{j=0}^{r−1}e^{−2πisj/r}|a^j mod  N⟩.$$

Then $U_a|u_s⟩=e^{2πis/r}|u_s⟩$, and the initial target $|1⟩$ is an equal superposition of these eigenstates. Controlled powers $U_a^{2^j}$ kick phases onto the control register. Phase estimation attempts to read $s/r$, not a factor.

This is a mathematical decomposition of the same initial state. The circuit neither computes $r$ first nor separately prepares eigenstates whose definitions depend on it.

The interactive spectrum below compares exact-divisor interference ($r ∣ Q$, e.g. $N=15, a=2, r=4$) against non-dividing near-peaks and side lobes ($r ∤ Q$, e.g. $N=21, a=2, r=6$), together with the continued-fraction denominators recovered from top peaks:

```figure qft-interference-spectrum
```

Apply the inverse quantum Fourier transform to the controls:

$$F_Q^{−1}|x⟩=Q^{−1/2}∑_{c=0}^{Q−1}e^{−2πixc/Q}|c⟩.$$

For a conditional branch, an output amplitude contains the geometric sum

$$∑_{j=0}^{L_k−1}e^{−2πijrc/Q}.$$

When $rc/Q$ is near an integer, the complex arrows point in nearly the same direction and add. Away from those positions, their rotating directions cancel. Ignoring the target gives the exact measurement probability

$$P(c)=Q^{−2}∑_{k=0}^{r−1}\left|∑_{j=0}^{L_k−1}e^{−2πijrc/Q}\right|².$$

If $r\mid Q$, the peaks occur exactly at $c=sQ/r$, each with probability $1/r$. Otherwise probability concentrates near these positions, and the measured integer is an approximation. A measurement returns one $c$, not the complete array of complex amplitudes.

A standard exact QFT decomposition uses $O(t²)$ Hadamard, controlled-phase, and swap gates. Dropping sufficiently small rotations gives an approximate QFT; for a fault-tolerant gate set, rotation synthesis and its required accuracy also incur costs. Many factoring circuits recycle qubits with measurement feedback, implementing phase estimation incrementally rather than retaining the whole control register.

### Why Coin Flips Cannot Replace Interference

One Hadamard on $|0⟩$ yields measurement probabilities $1/2,1/2$. Applying another Hadamard without an intervening measurement returns $|0⟩$ with certainty. The two path amplitudes reaching $|1⟩$ add to

$$1/2+(−1/2)=0.$$

Replacing the first gate with a coin flip and then sampling a second stochastic transition has already discarded the sign. It cannot reproduce that cancellation. The QFT uses the same phase mechanism across many more paths. A statevector simulator can preserve the phases, but its cost must be counted separately.

## Recovering an Order Candidate from a Measurement

In a favorable ideal phase-estimation outcome, $c/Q$ is close to $s/r$. If the latter fraction is reduced and

$$|c/Q−s/r|<1/(2r²),$$

continued-fraction theory guarantees that it is a convergent of $c/Q$. Choosing $Q≥N²$ and obtaining a sufficiently close measurement is one general way to provide the required resolution; it does not guarantee that every measurement succeeds.

Two checks remain:

1. **A denominator need not be the order.** If $gcd(s,r)>1$, reduction leaves denominator $r/gcd(s,r)$. An outcome $c=0$ may provide no useful information.
2. **Passing modular exponentiation does not establish minimality.** Testing $a^R≡1\pmod N$ proves only $r\mid R$. The candidate is a period multiple, not necessarily the least period. If the prime factors of $R$ are available, they can help reduce it; another potentially difficult factoring task must not silently become free.

A basic implementation can collect several measurements, combine candidates by a bounded policy, check powers, and attempt gcd extraction. It samples again or chooses another base after failure. Ekerå's work below systematically improves the efficiency and success probability of this classical stage.

## Example One: Four Exact Peaks for 15

Take $N=15,a=2,Q=256$. Public modular powers are

| $x$ | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| $2^x mod 15$ | 1 | 2 | 4 | 8 | 1 |

The order is 4, and $4\mid256$. After the inverse QFT, nonzero control probabilities occur exactly at 0, 64, 128, and 192, each equal to $1/4$.

If $c=64$ is measured, $c/Q=1/4$. Continued fractions supply candidate 4, and $2^4 mod 15=1$ verifies it. The small power table independently establishes its minimality in this example. Therefore

$$w=2² mod 15=4,\qquad gcd(4−1,15)=3,\quad gcd(4+1,15)=5.$$

Check $3×5=15$ and primality of both outputs. If instead $c=128$, the fraction reduces to $1/2$. Denominator 2 fails the order-candidate test because $2² mod 15≠1$. Better post-processing may still exploit it; an elementary explanation must retain this failure branch.

## Example Two: Order Six Does Not Divide 512

For $N=21,a=2$, public modular powers are

| $x$ | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| $2^x mod 21$ | 1 | 2 | 4 | 8 | 16 | 11 | 1 |

Choose $Q=512$, satisfying the general resolution configuration $N²=441≤Q<2N²$. The site's simulator defaults to the wider $Q=1024$. Since 6 does not divide 512, the peaks cannot all coincide exactly with integer measurement positions.

Suppose the measured integer near $512/6$ is $c=85$:

$$85/512=[0;6,42,2],\qquad |85/512−1/6|=1/1536<1/72.$$

The convergents include $1/6$. Candidate 6 passes $2^6 mod 21=1$, and the power table independently establishes minimality for this example. Then

$$w=2³ mod 21=8,\qquad gcd(8−1,21)=7,\quad gcd(8+1,21)=3.$$

The exact check is $7×3=21$. The measured fraction $85/512$ is not $1/6$: an error-bounded rational approximation is doing the work.

The chapter's independent test runs the public $N=21,a=2$ circuit with nine control and five target qubits, evolving Hadamards, controlled modular multiplications, and inverse QFT. Its distribution has $P(85)>0.1$ and nonzero neighboring sidelobes. An independent finite Fourier sum, grouping by the public function values, checks the distribution. **This verifies that the outcome is possible in a classical simulation. It does not claim that quantum hardware measured 85, and no known order is supplied to the circuit.**

## Failures That Must Remain Visible

| Situation | Example or cause | Basic response |
|---|---|---|
| Nonunit base | $gcd(3,15)=3$ | Record a classical factor, not a quantum order-finding success |
| Insufficient measurement information | $c=0$, or a reduced denominator missing part of the order | Bounded post-processing or more samples; never accept every denominator as an order |
| Odd true order | Base 4 modulo 21 has order 3 | This square-root exit does not apply; change the base or use fuller post-processing |
| Midpoint is $−1$ | Base 5 modulo 21 has order 6, but $5³≡−1$ | Gcds give only 1 and N; change the base |
| Midpoint is $+1$ | Base 2 modulo 21: candidate multiple $R=12$ passes, but $2^6≡1$ | The accepted multiple is not the least even order; reduce candidates or retry |
| Noise or simulation error | Unhelpful outcome or a failed power check | Preserve the failure; expected success does not replace exact divisibility |

The $+1$ midpoint cannot occur for a genuinely minimal even order, because the order could then be halved. Confusing a true order $r$ with an accepted multiple $R$ hides this distinction.

After excluding easy cases such as prime powers, random units of an odd composite have a useful probability of producing a nontrivial square root. The standard reduction permits probability amplification. Base selection, measurement, and post-processing all contribute to success; one selected successful example does not measure a general success rate.

## Ekerå: Use More of Each Expensive Sample

When quantum sampling is expensive, additional polynomial-time classical work is valuable. Ekerå's [2022 preprint, published in 2024](https://arxiv.org/abs/2201.07791v2) analyzes two limited searches: offsets near the measured frequency and recovery of missing small prime powers from reduced candidate denominators. The resulting one-run probability bounds include measurement failure, rather than relying only on the weaker event that the phase numerator is coprime to the order.

The completion idea can be illustrated as follows. If $r̃=r/d$ is available and every maximal prime-power divisor of $d$ is at most a bound $B$, then

$$D_B=∏_{q≤B,\ q\ prime}q^{⌊log_q B⌋},\qquad r\mid r̃D_B.$$

The condition concerns prime powers, not merely small prime factors with unrestricted multiplicities. The resulting multiple must still be checked, filtered, and possibly reduced. An arbitrarily large multiple does not guarantee gcd success or remove the need to account for classical work.

Ekerå's [complete-factorization post-processing](https://arxiv.org/abs/2007.10044v2) starts from the order of one uniformly random unit, appends controlled small prime powers, and uses gcd chains for additional random bases to separate prime factors. Its high-probability result does not mean that every base and every measurement succeeds. One quantum run, several randomized classical attempts, and a complete factorization are distinct counts.

The author's [Quaspy library](https://github.com/ekera/quaspy/tree/8040affdf08814ef7d451d9797d28f7645856151) provides related sampling simulators and post-processing code. This chapter inspected the author's documentation and implementation entry point. It does not count a known-parameter distribution sampler, or reading the source, as a reproduced quantum circuit.

## Regev: From One Period to a Multidimensional Relation Lattice

Shor studies the one-dimensional period of $a^x$. Regev chooses $d≈√n$ small bases $b_i$ coprime to N, sets $a_i=b_i²$, and studies the relation lattice

$$Λ=\{z∈ℤ^d:∏_i a_i^{z_i}≡1\pmod N\}.$$

A relation gives $w=∏_i b_i^{z_i} mod  N$ with $w²≡1$. When $w≢±1$, the same gcd exit produces a factor. Negative exponents require modular inverses, so the bases must still be units.

The quantum procedure prepares a multidimensional Gaussian-type superposition, computes multibase modular exponentiation, and Fourier-samples noisy vectors near the dual lattice. Classical lattice algorithms recover relations from several samples. LLL is post-processing; the quantum process supplying informative samples must also be counted. It is not equivalent to searching an ordinary list of random numbers classically.

For example, the site's existing researcher-Qiskit practice uses $N=15$ with valid bases $b=(2,7)$, both coprime to 15. Relation $z=(1,−1)$ gives

$$w=2·7^{−1} mod 15=11,\qquad 11²≡1,\qquad gcd(10,15)=5.$$

This explains an archived small-parameter practice, not an official implementation released by the original paper's author or a new large-number attack performed for this chapter. Its source, initial cold-start timeout, and successful warm attempt are recorded in [algorithm practices](#/read/algorithm-practices).

### Compare Different Improvements Separately

| Work | Change and explicit metric | Conditions and scope |
|---|---|---|
| [Regev 2023, v3](https://arxiv.org/abs/2308.06572v3) | $O(n^{3/2}log n)$ gates per circuit, about $√n+4$ calls; original space $O(n^{3/2})$ | Original number-theoretic heuristic about short nontrivial relations; smaller per-run circuits do not imply the same exponent reduction in total gates |
| [Ragavan–Vaikuntanathan, CRYPTO 2024, v5](https://arxiv.org/abs/2310.00899v5) | Fibonacci-based reversible arithmetic reduces space to $O(nlog n)$ while keeping $O(n^{3/2}log n)$ gates per run | Regev's number-theoretic assumption remains; improved tolerance of corrupt samples does not remove the need for physical error correction |
| [Pilatte, 2026 journal version and v3](https://arxiv.org/abs/2404.16450v3) | Theorem 1.1: $O(n^{3/2}log³n)$ gates and $O(nlog³n)$ qubits per circuit, $O(√n)$ calls, constant success probability | An unconditional result for a modified construction, including changed base selection; not a blanket validation of the original fixed-small-prime parameters |
| [Van Kirk–Gidney, Streaming Regev, October 2026](https://arxiv.org/abs/2610.06733v1) | Superposition masking, Fibonacci-power phase estimation, and recycled controls; space $n+M(n)+O(√n)$ | Here $M(n)$ is the space of an in-place multiplier. The analyzed $3n+O(log n)$ multiplier yields $4n+O(√n)$ qubits, not physical qubits |

Multiplying Regev's $Õ(n^{3/2})$ per-run gates by $O(√n)$ calls leaves $Õ(n²)$ total gates. The improvement changes the coherent circuit required for each run, parallel sampling opportunities, and space tradeoffs. It is not directly a square-root improvement in total work.

The Streaming paper's analytical phase-estimation bound must also be separated from numerical parameter optimization. It guarantees $O(√nlog n)$ in-place modular multiplications per Regev run and separately reports finite experiments with Bayesian parameters. It does not report a completed RSA-2048 hardware factorization. This chapter checked its Sections 5.3–5.4 construction and space accounting, not the full pipeline. Its AI acknowledgment attributes the core ideas to humans, with AI assistance for some numerical code and manuscript writing; it does not support a claim that AI independently discovered the factoring algorithm.

Replacing the exact unit mask with an easily prepared approximate multiplicative mask also incurs the paper's joint-distribution error bound $δ_{mask}≤(d+4)√(1−φ(N)/N)$. For balanced semiprimes this is exponentially small. This condition in the success analysis cannot be discarded merely because the leading space term is $4n$.

## Why an Abstract Gate Count Is Not an RSA-Breaking Clock

One schoolbook modular multiplier uses $O(n²)$ elementary operations. Composing $O(n)$ controlled multipliers gives a familiar $O(n³)$ gate-count convention. Faster arithmetic can reduce abstract costs to $Õ(n²)$. These describe different implementations and are compatible statements; the QFT is usually not the dominant cost of factoring.

A fault-tolerant estimate must answer additional questions:

| Accounting layer | What must be specified |
|---|---|
| Algorithm registers | Exponent length, target, arithmetic workspace, qubit recycling |
| Logical circuit | Gate set, Toffoli/T count and depth, rotation accuracy, parallelism, per-run and total calls |
| Error correction and magic states | Code distance, logical-error budget, factories, routing, storage |
| Physical machine | Noise model, connectivity, error-correction cycle, control-feedback latency |
| Complete computation | Classical precomputation, success probability, retries, post-processing, product and primality checks |

[Gidney 2025](https://arxiv.org/abs/2505.15917v1) estimates RSA-2048 factoring in under a week with fewer than one million noisy physical qubits. It combines approximate residue arithmetic, Ekerå–Håstad-style period finding, storage codes, and magic-state preparation improvements. Its numbers cannot be assigned directly to the textbook circuit developed above.

| Explicit premise of that estimate | Paper's model |
|---|---|
| Layout and connectivity | Square grid with nearest-neighbor connections; physical qubits include error correction, routing, and factories |
| Physical noise | Uniform gate error rate of 0.1%, with the corresponding depolarizing model in the physical analysis |
| Timing | $1μs$ surface-code cycles and $10μs$ control reaction time |
| Classical precomputation, Assumption 1 | Randomly choose small primes P with $L=∏P≥N^m$ and $Δ_N(L)<2^{−f}$; conjectured expected search cost $O(2^fpoly(mn))$ |
| Measurement-cost model, Assumption 2 | A superposition mask covering output fraction S is roughly modeled by multiplying expected shots by $1/(1−S)$ |

Here $Δ_N(L)=min(L mod  N,−L mod  N)/N$, m is the input exponent's bit length, and f controls truncation precision. With the paper's $f=O(log n)$, the first assumption supports expected polynomial-time precomputation; the second affects the retry estimate. Both accompany the hardware assumptions. A supplied prime set for a fixed instance can be checked without proving an efficient construction for every input.

The author's [code and resource data](https://zenodo.org/records/15347487) are downloadable. This chapter checked the archive and its code/cost-table entry points. It did not execute the complete estimator, independently recompute every fault-tolerant cost, or construct quantum hardware. A smaller resource estimate is an algorithm-and-architecture result, not an operational machine record or a prediction of its completion date.

## What Classical Simulation Pays

A dense statevector for q qubits contains $2^q$ complex amplitudes. At 16 bytes per complex128, q=30 already requires 16 GiB for the amplitude payload alone; Python objects and temporary arrays add more. Gate updates typically traverse a substantial part of that vector.

The site's [teaching simulator](#/code?path=algorithms/quantum_toy.py) defaults to about $3n$ qubits, storing $2^{3n}$ amplitudes. It accepts only small inputs and checks limits before allocation. Its controlled modular multiplication is an explicit permutation gate, not a decomposition into a fault-tolerant arithmetic gate set. Consequently:

- It preserves complex amplitudes and evolves phase, allowing interference, non-power-of-two-order peaks, and post-processing to be checked.
- Its gate counter is not a physical-resource estimate. Success on tiny inputs does not establish scalable classical simulation.
- Exponential cost for generic dense simulation does not prove that every classical method must take exponential time. Special circuits, tensor networks, or selected observables may permit better methods, but these must still produce the information needed for order finding faithfully and account for preprocessing.

The chapter's [seven independent checks](#/code?path=tests/test_quantum_postprocessing.py) run only a small classical simulation and exact post-processing. They check the factors of 15, the 85/512 near-peak and finite Fourier sum for 21, odd orders, both trivial square roots, nonunit bases, and misleading candidate denominators. The quantum algorithm's polynomial-time guarantee and this computer's classical simulation costs are different resource accounts.

Continue with the [Shor method page](#/algorithm/shor), [Regev method page](#/algorithm/regev), [classical random simulation versus quantum computation](#/read/quantum-simulation), and [factoring and cryptography](#/read/cryptography).

## Primary Sources and Verification Scope

| Primary material | What this chapter checked | What it does not establish |
|---|---|---|
| [Shor, quant-ph/9508027v2](https://arxiv.org/abs/quant-ph/9508027v2) | Factoring reduction, quantum period sampling, classical rational approximation | A large-number hardware execution |
| [Ekerå, 2201.07791v2](https://arxiv.org/abs/2201.07791v2); [2007.10044v2](https://arxiv.org/abs/2007.10044v2); [author's Quaspy](https://github.com/ekera/quaspy/tree/8040affdf08814ef7d451d9797d28f7645856151) | One-run probability analysis, limited searches, complete-factorization post-processing, public implementation entry point | Every measurement succeeds; the full author library was executed here |
| [Regev, 2308.06572v3](https://arxiv.org/abs/2308.06572v3); [RV, 2310.00899v5](https://arxiv.org/abs/2310.00899v5) | Multidimensional relation lattice, original hypothesis, space improvement | Unconditional validity of every original parameter choice |
| [Pilatte, 2404.16450v3](https://arxiv.org/abs/2404.16450v3) | Theorem 1.1 and the modified unconditional construction in Section 4.3 | Removal of every assumption from every engineering implementation |
| [Streaming Regev, 2610.06733v1](https://arxiv.org/abs/2610.06733v1) | Streaming construction, multiplier conditions, logical space, distinction between analytical and numerical bounds | A reproduced fault-tolerant full-stack benchmark |
| [Gidney, 2505.15917v1](https://arxiv.org/abs/2505.15917v1); [author's data](https://zenodo.org/records/15347487) | Approximate arithmetic, two modeling assumptions, physical premises, public code status | An independently completed full resource audit or RSA-2048 factorization |
