# What Determines the Difficulty

Two numbers of the exact same length can differ in factoring difficulty by dozens of orders of magnitude. Two quantities govern the difficulty: the size of $N$, and the size of its smallest prime factor $p$. Each method's cost depends on only one of the two.

## Two Classes of Methods

**Methods whose cost is determined by the factor $p$.** Trial division takes $p$ steps, Pollard ρ takes roughly $√p$ steps, and the elliptic curve method has a cost subexponential in $p$. The length of $N$ affects only the speed of each individual arithmetic operation. If a 1,000-digit number has a 20-digit factor, the elliptic curve method will find it in seconds.

**Methods whose cost is determined by $N$.** Regardless of how large the factors are, the quadratic sieve and the number field sieve take time depending solely on $N$. When $N$ is the product of two primes of comparable size, none of the first-class methods can help, and only these methods apply. RSA moduli are chosen precisely in this way.

Accordingly, one first strips away small factors with methods of the first class, and turns to the second class only after the remaining cofactor has shrunk; the order of steps is given in [Chapter 3](#/read/strategy).

## How to Express Cost

Write

$$L_x[α, c] = exp( (c + o(1)) · (ln x)^α · (ln ln x)^{1−α} )$$

When $α = 0$, this is a power of $ln x$, i.e., polynomial in the input length; when $α = 1$, it is a power of $x$, i.e., exponential time. Anything in between is called subexponential. Practical factoring algorithms all lie in this intermediate regime; lowering $α$ from $1/2$ to $1/3$ was the breakthrough of the number field sieve around 1990, and in the more than three decades since, the exponent has not dropped again.

| Method | Cost | Depends on | Nature of estimate |
|---|---|---|---|
| [Trial division](#/algorithm/trial-division) | $p$ | Factor | Rigorous |
| [Pollard ρ](#/algorithm/pollard-rho) | $√p$ | Factor | Heuristic |
| [p−1](#/algorithm/pollard-p-minus-1), [p+1](#/algorithm/williams-p-plus-1) | About $B$, where $B$ is the largest prime factor of $p−1$ or $p+1$ | Smoothness of $p±1$ | Rigorous |
| [Elliptic curve method](#/algorithm/ecm) | $L_p[1/2, √2]$ | Factor | Heuristic |
| [Fermat](#/algorithm/fermat) | About $(q−p)^2 / (8√N)$ | Difference of two factors | Rigorous |
| [Quadratic sieve](#/algorithm/quadratic-sieve) | $L_N[1/2, 1]$ | $N$ | Heuristic |
| [Number field sieve](#/algorithm/gnfs) | $L_N[1/3, 1.923]$ | $N$ | Heuristic |
| [Special number field sieve](#/algorithm/snfs) | $L_N[1/3, 1.526]$ | $N$, when $N$ has special form | Heuristic |

```figure difficulty-curves
```

The plot omits the $o(1)$ term and all constant factors; the vertical axis is meaningful only up to order of magnitude, while the relative positions of the curves are reliable. The two sieve curves cross just above 100 digits; in real implementations, the crossover between the quadratic sieve and the number field sieve sits around 100 digits.

## How Large Can We Factor Today?

Below are the largest publicly reported instances as of November 2026.

| Category | Instance | Size | Notes |
|---|---|---|---|
| Largest prime factor found by ECM | — | 83 decimal digits | Ranked by factor size, not by $N$ |
| General integer, NFS, CPU | RSA-250 | 250 digits, 829 bits | 2020, roughly 2,700 core-years |
| General integer, NFS, GPU | RSA-260 | 260 digits, 862 bits | September 2026, authors reported ~4,900 GPU-days |
| General integer, NFS, GPU | RSA-896 | 270 digits, 896 bits | September 2026, authors reported ~30 GPU-years |
| Special form, SNFS | $2^{1277} − 1$ | 385 digits, 1,277 bits | September 2026, authors reported ~2,400 GPU-days |

The factors in the last three entries can be multiplied back to verify them; the resource figures come from the authors and have not been independently reproduced. See [Chapter 38](#/algorithm/gpu-nfs) for details.

Widely deployed RSA-2048 has 617 decimal digits. By the leading term of the number field sieve cost formula, it is roughly $3×10^{10}$ times harder than RSA-896, with no feasible method on classical computers. For quantum resource estimates, see [Chapter 29](#/algorithm/shor): under a set of assumptions on error correction and gate speeds, a 2025 estimate calls for fewer than one million physical qubits running for less than a week; no hardware is anywhere near that scale yet.

## Estimates and Proofs

The "heuristic" entries in the table above derive their running times from unproven assumptions: that the ρ iteration behaves like a random map, and that numbers encountered in a sieve are as likely to consist solely of small primes as random integers of the same size. These assumptions have held consistently in experiments, but they are not theorems.

The upper bounds provable without assumptions are much weaker.

- Randomized algorithm, expected time $L_N[1/2, 1]$: Lenstra and Pomerance, 1992 ([Chapter 32](#/algorithm/lenstra-pomerance)).
- Deterministic algorithm, $N^{1/5 + o(1)}$: Harvey and Hittmeir, 2021–2022 ([Chapter 33](#/algorithm/harvey-hittmeir)). This is a power of $N$, still exponential in the input length.
- Two new results announced in November 2026: a randomized algorithm in expected time $L_N[1/3, 105]$, and a deterministic algorithm in $exp(3 (ln N)^{3/4})$ ([Chapter 34](#/algorithm/cogentic-randomized), [Chapter 35](#/algorithm/cogentic-deterministic)). The papers were generated by an automated proving system; the authors state that a complete Lean formalization exists but has not yet been released; an independent formalization has checked the first result under several assumptions ([Chapter 36](#/read/formalization)). Neither result has undergone peer review yet.

These theorems concern worst-case asymptotic upper bounds, which is a different matter from practical speed. Although $L_N[1/3, 105]$ shares the same exponent as the number field sieve's $L_N[1/3, 1.923]$, its constant is more than fifty times larger; judged by leading terms alone, it drops below the 1992 $L_N[1/2, 1]$ bound only when $N$ has roughly $10^{13}$ digits. Their significance lies in turning "factoring can be done in $L[1/3]$ time" from empirical experience into a theorem.

## Same Length, Different Difficulty

The integer in [Chapter 46](#/read/case-2018) has 432 digits. Within one minute, eight prime factors were stripped from it, the largest having 39 digits; the remaining 289-digit cofactor was attacked with the same methods for another half hour with no further progress. The difficulty of the first phase was governed by the sizes of those eight factors, whereas the second phase is governed by the size of the cofactor itself—and 289 digits exceeds the public record for the number field sieve.
