# Smooth Numbers: Which Estimates Are Theorems

An integer whose prime factors are all at most $y$ is called $y$-smooth. The running time of nearly every subexponential factoring algorithm reduces to the question "how many numbers in a given family are smooth?" This chapter divides such estimates into two kinds: those concerning "an arbitrary integer," which are already theorems, and those concerning "the numbers an algorithm actually encounters," most of which remain hypotheses—and the Riemann Hypothesis cannot help with them.

## Notation and Basic Estimates

Let $Ψ(x, y)$ denote the number of $y$-smooth positive integers up to $x$, and set $u = \ln x / \ln y$. The Dickman function $ρ$ is defined by $ρ(u) = 1$ ($0 ≤ u ≤ 1$) and $u ρ'(u) = −ρ(u − 1)$ ($u > 1$).

- **Dickman 1930.** For fixed $u$, $Ψ(x, x^{1/u}) \sim x ρ(u)$. On $1 ≤ u ≤ 2$, $ρ(u) = 1 − \ln u$.
- **Hildebrand 1986.** $Ψ(x, y) \sim x ρ(u)$ holds uniformly for $y ≥ \exp((\ln\ln x)^{5/3 + ε})$. The lower end of this range is linked to the sharpest known error term in the Prime Number Theorem.
- **Canfield, Erdős, and Pomerance 1983.** $Ψ(x, x^{1/u}) = x · u^{−u(1 + o(1))}$, uniformly as $u → ∞$ with $u < (1 − ε) \ln x / \ln\ln x$.

The analysis of factoring algorithms uses the last result. Setting $y = L_x[1/2, a]$, we have $u = a^{−1}\sqrt{\ln x / \ln\ln x}$ and $u \ln u ≈ (2a)^{−1}\sqrt{\ln x \ln\ln x}$, whence

$$Ψ(x, y)/x = L_x[1/2, −1/(2a) + o(1)].$$

The probability that a random positive integer up to $x$ is $L_x[1/2, a]$-smooth is $L_x[1/2, −1/(2a)]$. The $L[1/2]$ complexity of the Quadratic Sieve, Dixon's method, and class-group methods all come from this identity; the Number Field Sieve compresses the tested integers down to scale $L_N[2/3]$, and the exact same calculation gives $L[1/3]$.

All of these are unconditional theorems.

## Where the Riemann Hypothesis Enters

**Hildebrand 1984.** RH holds if and only if

$$Ψ(x, y) = x ρ(u) \exp\big(O(\ln(u + 1)/\ln y)\big)$$

holds uniformly for $y ≥ 2$ and $1 ≤ u ≤ y^{1/2 − ε}$ (for every fixed $ε > 0$). The condition $u ≤ y^{1/2−ε}$ is roughly $y ≥ (\ln x)^{2 + ε}$.

Thus RH extends the valid range of Dickman's asymptotic formula only from $y ≥ \exp((\ln\ln x)^{5/3+ε})$ down to $y ≥ (\ln x)^{2+ε}$—that is, to very small $y$. The smoothness bounds $y$ used in factoring algorithms are at the scale of $L_x[1/2]$ or $L_x[1/3]$, well inside the unconditional range. For the question "with what probability is an arbitrary number smooth?", RH adds nothing whatsoever to factoring.

## The Numbers Algorithms Actually Encounter

The difficulty is that algorithms do not test random integers, but rather integers from specific structured sets.

| Algorithm | Numbers required to be smooth | Status |
|---|---|---|
| Dixon's random-squares method | $x^2 \bmod N$ for random $x$ | Theorem: $x^2 \bmod N$ is uniformly distributed over quadratic residues; combined with Dixon's counting lemma, one proves that the proportion of smooth integers among quadratic residues is at least on the order of $Ψ(N, B)/(2^{ω(N)} N)$ |
| Lenstra–Pomerance class-group method ([Chapter 32](#/algorithm/lenstra-pomerance)) | Random elements of the class group | Theorem (1992), using multipliers and an exceptional-zero argument; see [Chapter 33](#/read/class-group-methods) |
| [Quadratic Sieve](#/algorithm/quadratic-sieve) | Values of a fixed polynomial $(m + t)^2 − N$ | Hypothesis |
| [Number Field Sieve](#/algorithm/gnfs) | Norms of two fixed polynomials | Hypothesis; the 2026 claim bypasses this by using random polynomials ([Chapter 34](#/algorithm/cogentic-randomized)) |
| [Elliptic Curve Method](#/algorithm/ecm) | Integers in the interval $[p + 1 − 2\sqrt p, p + 1 + 2\sqrt p]$ (group orders) | Hypothesis; unprovable even assuming RH |
| [p−1 method](#/algorithm/pollard-p-minus-1) | $p − 1$ | Not meaningful for a single $p$; the method's cost is stated directly in terms of the largest prime factor of $p − 1$ |

**Values of fixed polynomials.** Whether the values of a fixed polynomial at small integers are as likely to be smooth as random integers is a question that existing sieve methods cannot answer. This has nothing to do with RH: it is not a problem about the distribution of primes, but about whether multiplicative structure behaves "randomly" on polynomial values.

**Short intervals.** The analysis of the elliptic curve method (Lenstra 1987) requires that an interval of length roughly $4\sqrt x$ contain integers smooth at the $\exp(\sqrt{\ln x \ln\ln x})$ scale in roughly the same proportion as globally. Known results reach only existence, and with far larger smoothness bounds:

- Harman: $[x, x + \sqrt x]$ contains an $x^{1/(4\sqrt e)}$-smooth integer;
- Soundararajan 2010, **assuming RH**: for every $ε > 0$, $[x, x + C(ε)\sqrt x]$ contains an $x^ε$-smooth integer. More precisely, for $y ≥ \exp(5\sqrt{\ln x \ln\ln x})$, an interval of length $z = B u \sqrt x / ρ(u/2)$ contains at least $z x^{−ε}$ integers that are $y$-smooth. As the author notes in the paper, this is still insufficient for the elliptic curve method;
- Matomäki and Radziwiłł 2015: proved unconditionally that $[x, x + C(ε)\sqrt x]$ contains an $x^ε$-smooth integer.

In other words, the sharpest result RH yielded on this problem was later matched unconditionally, while the exact statement needed by the elliptic curve method remains open.

## Experiment: How Well Do the Heuristics Hold in Practice

Taking $B = 3000$, we count the proportion of $B$-smooth integers across three kinds of sets and compare with $ρ(u)$. All figures come from synthetic data.

| Set | Size | $u$ | Smooth proportion | Random interval of same size | $ρ(u)$ |
|---|---|---|---|---|---|
| Elliptic-curve interval, $p = 1844225246797$ | 5432089 integers | 3.53 | $1.32 × 10^{−2}$ | $1.29 × 10^{−2}$ | $1.53 × 10^{−2}$ |
| Elliptic-curve interval, $p = 1804402907039$ | 5373121 | 3.52 | $1.33 × 10^{−2}$ | $1.46 × 10^{−2}$ | $1.54 × 10^{−2}$ |
| Elliptic-curve interval, $p = 1504663723919$ | 4906589 | 3.50 | $1.40 × 10^{−2}$ | $1.47 × 10^{−2}$ | $1.62 × 10^{−2}$ |
| Elliptic-curve interval, $p = 1399186334783$ | 4731489 | 3.49 | $1.43 × 10^{−2}$ | $1.50 × 10^{−2}$ | $1.65 × 10^{−2}$ |
| Quadratic Sieve values, $N ≈ 1.4 × 10^{20}$, $t ≤ 4 × 10^5$ | 400000 | 4.51 | $8.4 × 10^{−4}$ | $1.18 × 10^{−3}$ | $1.38 × 10^{−3}$ |

Three observations:

- The smooth proportion in elliptic-curve intervals differs by less than ten percent from that in random intervals of the same size; the heuristic holds very well here.
- At a $y$ this small, $ρ(u)$ exceeds the actual proportion by 10% to 20%: Hildebrand's error factor $\exp(O(\ln(u+1)/\ln y))$ is not small when $y = 3000$. This does not affect asymptotic analysis, but practical parameter selection relies on more accurate saddle-point estimates.
- The proportion for Quadratic Sieve values depends on $N$: only primes $q$ with $(N/q) = 1$ can divide the values (here 213 of the 430 primes up to 3000, plus 2), and each such $q$ contributes two roots. This particular $N$ is unfavorable for small primes, pulling the proportion below that of random integers; another $N$ would sit above random integers. Practical implementations replace $N$ by $kN$ with a multiplier $k$ precisely to select a composite favorable to small primes.

The figures above come from an independent Python synthetic experiment (roughly 70 seconds on a single core), verifying smoothness by exact integer trial division; the reproduction script and raw output are not bundled into the static release directory.

## Summary

| Estimate | Unconditional | Assuming RH |
|---|---|---|
| Smoothness probability of random numbers at the $L$ scale | Theorem (CEP 1983) | Not needed |
| Range of Dickman's asymptotic formula | $y ≥ \exp((\ln\ln x)^{5/3+ε})$ | $y ≥ (\ln x)^{2+ε}$, and equivalent to RH |
| Smoothness of values of fixed polynomials | Open | Open |
| Smooth numbers in intervals of length $\sqrt x$ | Existence of $x^ε$-smooth numbers (2015) | Same (2010); the proportion needed by ECM remains open |

What factoring truly lacks is the last two rows, and RH has no bearing on either of them.

## References

- E. R. Canfield, P. Erdős, C. Pomerance, On a problem of Oppenheim concerning "factorisatio numerorum", *J. Number Theory* 17 (1983), 1–28.
- A. Hildebrand, Integers free of large prime factors and the Riemann hypothesis, *Mathematika* 31 (1984), 258–271. [doi](https://doi.org/10.1112/s0025579300012481)
- A. Hildebrand, On the number of positive integers ≤ x and free of prime factors > y, *J. Number Theory* 22 (1986), 289–307.
- A. Hildebrand, G. Tenenbaum, Integers without large prime factors, *J. Théor. Nombres Bordeaux* 5 (1993), 411–484. [PDF](https://jtnb.centre-mersenne.org/item/10.5802/jtnb.101.pdf): Section 1 states the three unconditional theorems and the RH equivalence above.
- H. W. Lenstra, Jr., Factoring integers with elliptic curves, *Ann. of Math.* 126 (1987), 649–673.
- K. Soundararajan, Smooth numbers in short intervals, 2010. [arXiv:1009.1591](https://arxiv.org/abs/1009.1591)
- K. Matomäki, M. Radziwiłł, Multiplicative functions in short intervals, *Ann. of Math.* 183 (2016), 1015–1056. [arXiv:1501.04585](https://arxiv.org/abs/1501.04585)
