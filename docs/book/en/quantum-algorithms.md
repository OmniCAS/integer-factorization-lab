# Quantum Algorithms for Number Theory: QFT, Hidden Subgroups & Factoring Speedup Limits

The [Quantum Factoring chapter](#/read/quantum-factoring) walks through Shor’s order-finding circuit, non-power-of-two near-peaks and continued fractions, Regev’s multidimensional construction, and Gidney’s 2025 resource ledger. Stepping back one level, integer factoring is not an isolated quantum trick — it sits at the intersection of four core quantum algorithmic paradigms: the **Quantum Fourier Transform (QFT)**, the **Abelian Hidden Subgroup Problem (HSP)**, **amplitude amplification (Grover)**, and **low-qubit quantum sieving**.

This chapter brings all number-theoretic quantum mechanisms relevant to factoring into one unified view: Section 1 breaks down reversible arithmetic, uncomputation, and semiclassical phase estimation (Griffiths–Niu); Section 2 unifies Shor’s factoring, discrete logarithms, Hallgren’s Pell-equation / real-quadratic class-group algorithm, and Regev’s relation lattice under Abelian HSP; Section 3 covers Grover and low-qubit quantum NFS hybrids (Bernstein–Biasse–Mosca 2017) when full-size Shor qubits are unavailable; Section 4 compares fault-tolerant architecture tradeoffs from Beauregard (2003) to 2025–2026; and Section 5 audits NISQ, VQF, and QAOA-Schnorr factoring claims. For symmetric and public-key cryptanalysis across all deployed primitives, see the sister site [Cryptography: Quantum Cryptanalysis](https://crypt.lookeng.cn/#/read/quantum-cryptanalysis). Reviewed on **2026-12-06**.

## 1. Circuit Building Blocks and Semiclassical Phase Estimation

Nearly every number-theoretic quantum speedup is assembled from four elementary ingredients, two of which are routinely omitted in pop explanations yet dominate real fault-tolerant cost:

1. **Hadamard superposition**: Transforms $t$ zero qubits into the uniform superposition $2^{−t/2}∑_{x=0}^{2^t−1}|x⟩$ using $t$ single-qubit gates.
2. **Garbage-free reversible arithmetic (uncomputation)**: Classical multiplication and modular reduction generate carries and temporary registers. Leaving input-dependent garbage $|g(x)⟩$ behind turns the state into $∑_x |x⟩|f(x)⟩|g(x)⟩$, making distinct $x$ branches orthogonal and **completely destroying QFT interference**. Every arithmetic subroutine must therefore run Bennett’s uncomputation trick to reset ancillas to $|0⟩$, substantially multiplying gate counts.
3. **Exact and approximate QFT**: Exact $t$-qubit QFT uses $O(t^2)$ controlled phase rotations; dropping exponentially tiny angles $π/2^k$ beyond $k = O(\log t)$ yields an approximate QFT with $O(t \log t)$ gates and negligible fidelity loss.
4. **Semiclassical QFT (Griffiths–Niu 1996) & Kitaev phase estimation**: Because the control register in Shor’s circuit is only measured at the end, all $2n$ control qubits never need to coexist in quantum memory. Using a **single recycled control qubit**, one applies $U_a^{2^j}$ from MSB $j = t−1$ down to $0$, applies a classically conditioned phase shift based on earlier measurement outcomes, applies Hadamard, measures, and resets. This cuts control-register space from $2n$ qubits to 1 and underpins Beauregard (2003) and modern space-saving designs.

The interactive spectrum below computes exact QFT measurement probabilities live from the finite geometric sum, contrasting exact-divisor peaks ($r ∣ Q$) with truncated non-dividing near-peaks and side lobes ($r ∤ Q$):

```figure qft-interference-spectrum
```

## 2. Abelian Hidden Subgroup Problem (HSP): The Unifying Framework

Placed side by side, Shor’s algorithms, discrete logarithms, and quadratic class-group algorithms all instantiate the **Abelian Hidden Subgroup Problem**: given an Abelian group $G$ and an oracle $f: G → S$ that is constant on cosets of an unknown subgroup $H ≤ G$ and distinct across cosets, find generators for $H$.

| Number-Theoretic / Factoring Problem | Group $G$ & Hidden Subgroup $H$ | Quantum Mechanism | Links in This Knowledge Base |
|---|---|---|---|
| **Integer Factoring (Shor 1994)** | $G = ℤ$, $f(x) = a^x \bmod N$, $H = rℤ$ | 1D QFT sampling $c/Q ≈ s/r$ + continued fractions | [Shor’s Algorithm](#/algorithm/shor), [Quantum Factoring](#/read/quantum-factoring) |
| **Finite-Field / Elliptic-Curve DLP** | $G = ℤ_r × ℤ_r$, $f(u,v) = g^u h^{−v}$, $H = ⟨(x,1)⟩$ | 2D QFT sampling orthogonal line $a x + b ≡ 0 \pmod r$ | Sister site [Shor 2D-QFT Discrete Log](https://crypt.lookeng.cn/#/algorithm/shor-dlog) |
| **Pell’s Equation & Real Quadratic Class Groups (Hallgren 2002/2007)** | Continuous Abelian group $G = ℝ$, irrational period $R = \ln ε$ (regulator) | Discretized QFT over continuous periods + ideal reduction | [Class Group Methods](#/read/class-group-methods) |
| **Multidimensional Relation Lattice (Regev 2023)** | $G = ℤ^d$, lattice $L = \{z ∈ ℤ^d : ∏ b_i^{z_i} ≡ 1 \pmod N\}$ | $d$-dimensional discrete Gaussian state + $d$-D QFT sampling $L^*$ + LLL | [Regev’s Algorithm](#/algorithm/regev) |
| **Output-Register Compression (May–Schlieper 2019)** | Compressed period map $h(f(x))$ | Proves period finding is robust to universal hash compression (constant-factor extra shots) | Supports space-compressed factoring circuits |

**Hallgren’s algorithm (STOC 2002 / JACM 2007)** deserves special notice alongside our [Class Group Methods chapter](#/read/class-group-methods). Classically, computing the regulator of a real quadratic field $ℚ(√d)$ and solving Pell’s equation $x² − d y² = 1$ is at least as hard as factoring $d$ (because ambiguous forms and class-group structure split $N$). Hallgren generalized quantum period finding to **irrational periods**, yielding a polynomial-time quantum algorithm that also breaks Buchmann–Williams key exchange.

**Where does the framework stop?** Once $G$ is non-Abelian (such as the symmetric group $S_n$ for graph isomorphism or the dihedral group $D_N$ linked to unique-SVP on lattices), standard Fourier sampling fails to yield a polynomial algorithm; the best known quantum method for $D_N$ is Kuperberg’s subexponential $2^{O(√(\log N))}$ sieve. That boundary is the mathematical reason post-quantum standards move away from Abelian groups toward lattices and hashes.

## 3. Without Global Periodicity: Grover, Quantum ECM, and Low-Qubit Quantum NFS

What if fault-tolerant hardware has far fewer logical qubits than Shor demands? Quantum subroutines can still speed up classical factoring — **trimming exponential or subexponential constants, but never crossing into polynomial time**:

| Quantum or Hybrid Route | Asymptotic Time Complexity | Logical Qubit Scale | Mechanism & Assessment |
|---|---|---|---|
| **Grover Trial Division** | $Õ(N^{1/4})$ | $O(\log N)$ | Amplitude amplification over candidate divisors up to $√N$; still exponential and far slower than classical QS and GNFS |
| **Quantum ECM / Smoothness Search** | $L_p[1/2, c']$ (smaller leading constant) | $\mathrm{poly}(\log N)$ | Uses Grover to accelerate Stage-1 curve/smoothness testing; helpful only for small-to-medium factors |
| **Bernstein–Biasse–Mosca Low-Qubit Quantum NFS (2017)** | $L_N[1/3, (8/3)^{1/3} ≈ 1.387]$ | $(\log N)^{2/3+o(1)}$ (**sublinear!**) | Uses a sublinear-qubit Grover-assisted ECM smoothness routine inside NFS, cutting GNFS’s $1.923$ constant to $1.387$ |
| **Shor & Ekerå Variants** | $\mathrm{poly}(\log N)$ (practically $Õ(n^2)$ to $O(n^3)$ gates) | $O(n)$ (down to $n/2 + o(n)$ in Chevignard et al.) | Crosses the classical $L[1/3]$ barrier into true polynomial time |
| **Regev / RV / Pilatte / Streaming Regev** | $O(√n)$ runs of $Õ(n^{3/2})$ gates each | $O(n \log n)$ down to $4n + O(√n)$ logical | Shrinks single-run coherent depth; total work stays $Õ(n^2)$ |

**Bernstein–Biasse–Mosca (PQCrypto 2017)** highlights a striking intermediate regime: even a quantum machine too small to store the modulus $N$ in coherent memory — only $(\log N)^{2/3+o(1)}$ logical qubits — asymptotically lowers the NFS exponent from classical $(64/9)^{1/3} ≈ 1.923$ to $(8/3)^{1/3} ≈ 1.387$. Because it remains subexponential $L[1/3]$ with heavy reversible-arithmetic overhead at practical sizes, it does not displace Shor as the primary threat to RSA-2048.

## 4. Fault-Tolerant Architecture Tradeoffs: Logical Space, Depth, and Physical Qubits

Once polynomial gate complexity is established, two decades of fault-tolerant engineering have pushed along two axes:
1. **Compressing logical qubits**: From early $5n$ circuits to Beauregard (2003)’s $2n+3$, to **Chevignard–Fouque–Schrottenloher (ePrint 2024/222, CRYPTO 2025)** combining Residue Number Systems (RNS) with approximate modular arithmetic to reach $n/2 + o(n)$ logical qubits (~1,730 logical qubits for RSA-2048) at the cost of deeper circuits and extra shots.
2. **Compressing physical qubits**: Pairing Ekerå–Håstad short-exponent order finding with approximate residue arithmetic, yoked surface-code memory, and magic-state cultivation, **Gidney (2025)** dropped the 2019 Gidney–Ekerå estimate from 20 million noisy physical qubits (~8 hours) to under 1 million (<1 week). Several 2026 proposals using qLDPC codes, reconfigurable neutral atoms, or biased-noise cat qubits push physical counts lower still under stronger connectivity or hardware-bias assumptions.

```figure quantum-factoring-tradeoffs
```

> Scope reminder: every figure in this chart is an **architecture design estimate under explicit error-rate, QEC-code, and cycle-time assumptions**, not an experimental hardware milestone. Platform estimates cannot be compared by qubit count alone without runtime and noise assumptions. See [Quantum Factoring](#/read/quantum-factoring) for Gidney 2025’s two classical modeling assumptions.

## 5. Strict Boundaries: NISQ, Variational Factoring (VQF), and QAOA-Schnorr Claims

Press releases and preprints periodically announce factoring dozens- or hundred-bit integers on small noisy devices. They mostly fall into two families:

| Approach | Mechanism | Why It Is Not a Replacement for Shor |
|---|---|---|
| **Variational / Annealing Factoring (VQF / QUBO)** | Compiles binary multiplication $p × q = N$ and carry equations into a QUBO / Ising Hamiltonian and searches for its ground state | Classical algebra rules typically eliminate almost all variables beforehand; the remaining QUBO is NP-hard heuristic optimization with **no proved polynomial-time scaling** |
| **QAOA + Schnorr Lattice Sieving (e.g., Yan et al. 2022)** | Reduces factoring classically to CVP on a Schnorr lattice, runs Babai rounding, and feeds small integer perturbations to a low-qubit QAOA circuit | Classical Schnorr sieving and Babai preprocessing do the heavy lifting; smooth-relation hit rates decay rapidly with bit-length, and extrapolations to RSA-2048 lack theoretical support (see [Tensor Networks & Schnorr’s Sieve](#/algorithm/tensor-network-sieve)) |

Three checklist questions separate genuine quantum factoring advances from overstated NISQ demos:
1. **Did classical preprocessing already determine the period or almost all factor bits?**
2. **As bit-length $n$ grows, do circuit depth, shot count, and success probability have proved or defensible polynomial bounds?**
3. **Do small classical simulations (like this repository’s `algorithms/quantum_toy.py`) explicitly account for their exponential classical memory cost?**

Continue reading and experimenting:
- On this site: [Quantum Factoring: From Order Finding to Resources](#/read/quantum-factoring), [BQP: Bounded-Error Quantum Polynomial Time](#/read/complexity-bqp), [Shor’s Algorithm](#/algorithm/shor), [Regev’s Algorithm](#/algorithm/regev), [Classical Simulation Limits](#/read/quantum-simulation).
- On the sister site: [Quantum Cryptanalysis Panorama](https://crypt.lookeng.cn/#/read/quantum-cryptanalysis), [Grover Online Lab](https://crypt.lookeng.cn/#/lab?method=grover), [Shor 2D-QFT Discrete Log Lab](https://crypt.lookeng.cn/#/lab?method=shor-dlog).

## Primary References

- Peter W. Shor, *Polynomial-Time Algorithms for Prime Factorization and Discrete Logarithms on a Quantum Computer*, [quant-ph/9508027](https://arxiv.org/abs/quant-ph/9508027).
- Robert B. Griffiths, Chi-Sheng Niu, *Semiclassical Fourier Transform for Quantum Computation*, Phys. Rev. Lett. 76 (1996), [quant-ph/9511007](https://arxiv.org/abs/quant-ph/9511007).
- Stéphane Beauregard, *Circuit for Shor's algorithm using 2n+3 qubits*, Quantum Inf. Comput. 2003, [quant-ph/0205095](https://arxiv.org/abs/quant-ph/0205095).
- Sean Hallgren, *Polynomial-Time Quantum Algorithms for Pell's Equation and the Principal Ideal Problem*, J. ACM 54 (2007), [DOI 10.1145/1206035.1206036](https://dl.acm.org/doi/10.1145/1206035.1206036).
- Daniel J. Bernstein, Jean-François Biasse, Michele Mosca, *A Low-Resource Quantum Factoring Algorithm*, PQCrypto 2017, [cr.yp.to/papers](https://cr.yp.to/papers.html#geecm).
- Alexander May, Lars Schlieper, *Quantum Period Finding is Compression Robust*, [arXiv:1905.10074](https://arxiv.org/abs/1905.10074).
- Clémence Chevignard, Pierre-Alain Fouque, André Schrottenloher, *Reducing the Number of Qubits in Quantum Factoring*, CRYPTO 2025, [ePrint 2024/222](https://eprint.iacr.org/2024/222).
- Craig Gidney, Martin Ekerå, *How to factor 2048 bit RSA integers in 8 hours using 20 million noisy qubits*, Quantum 2021, [arXiv:1905.09749](https://arxiv.org/abs/1905.09749); Craig Gidney, *How to factor 2048 bit RSA integers with less than a million noisy qubits*, [arXiv:2505.15917](https://arxiv.org/abs/2505.15917).
- Oded Regev, *An Efficient Quantum Factoring Algorithm*, [arXiv:2308.06572](https://arxiv.org/abs/2308.06572); Seyoon Ragavan, Vinod Vaikuntanathan, [arXiv:2310.00899](https://arxiv.org/abs/2310.00899); Cédric Pilatte, [arXiv:2404.16450](https://arxiv.org/abs/2404.16450).
