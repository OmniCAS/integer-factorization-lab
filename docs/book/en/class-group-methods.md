# Class-Group Methods: How GRH Entered and How It Was Removed

Factoring integers via the class group of binary quadratic forms is the place where GRH was put to its most concrete use in factorization: several algorithms first had their running times proved only under GRH. This chapter traces this lineage in chronological order, showing where GRH was used at each step and how it was later removed.

## Class Groups and Ambiguous Forms

For a discriminant $Δ < 0$ with $Δ ≡ 0, 1 \pmod 4$, the equivalence classes of primitive positive-definite quadratic forms $ax^2 + bxy + cy^2$ ($b^2 − 4ac = Δ$) under $SL_2(\mathbb Z)$ form a finite abelian group $Cl(Δ)$ under Gauss composition; its order $h(Δ)$ is called the class number. Each class contains a unique reduced form: $|b| ≤ a ≤ c$, with $b ≥ 0$ whenever $|b| = a$ or $a = c$. The class number is roughly $\sqrt{|Δ|}$:

$$h(Δ) = \frac{\sqrt{|Δ|}}{π} L(1, χ_Δ) \quad (Δ < −4),$$

where $χ_Δ(p) = (Δ/p)$.

**Ambiguous forms yield factors.** Classes of order at most 2 are called ambiguous classes, and their reduced forms have the shape $(a, 0, c)$, $(a, a, c)$, or $(a, b, a)$. Taking $Δ = −4N$:

- $(a, 0, c)$ satisfies $4ac = 4N$, i.e., $N = ac$;
- $(a, a, c)$ satisfies $a(4c − a) = 4N$;
- $(a, b, a)$ satisfies $(2a − b)(2a + b) = 4N$.

Apart from the trivial ones (such as the identity $(1, 0, N)$, and $(2, 2, (N+1)/2)$ when $N \equiv 3 \pmod 4$), every ambiguous form gives a nontrivial factorization of $N$. By Gauss's genus theory, when an odd squarefree integer $N$ has $r$ distinct prime factors, the number of ambiguous classes for $Δ = −4N$ is exact: $2^r$ when $N ≡ 1 \pmod 4$, and $2^{r−1}$ when $N ≡ 3 \pmod 4$. Thus as soon as $N$ has at least two distinct prime factors, nontrivial ambiguous classes exist.

**Obtaining an ambiguous form from the class number.** If one knows $h$ (or the exponent of $Cl(Δ)$), write $h = 2^k h'$ with $h'$ odd. Take a form $f$, compute $g = f^{h'}$, and square repeatedly until reaching the identity; the last $g$ before the identity has order 2 and is therefore an ambiguous form. Factoring thus reduces to computing the class number, or at least a multiple of the order of one element. The methods below differ in how they obtain it.

## A Lineage of Algorithms

| Year | Method | Running time | Assumption |
|---|---|---|---|
| 1971 | Shanks's class-group method | Deterministic $N^{1/5 + o(1)}$ | GRH |
| 1984 | Schnorr–Lenstra random class-group method (SPAR) | Conjectured $L_N[1/2, 1]$ | Conjecture on smoothness of class numbers; disproved in 1992 |
| 1987 | Seysen's class-group relation method | Randomized $L_N[1/2, \sqrt{5/4}]$ | GRH |
| 1988 | A. K. Lenstra's improvement | Randomized $L_N[1/2, 1]$ | GRH |
| 1992 | Lenstra–Pomerance | Randomized $L_N[1/2, 1 + o(1)]$ | None |
| 2021 | Harvey | Deterministic $N^{1/5 + o(1)}$ | None (does not use class groups) |

**Shanks (sketch).** Approximate $L(1, χ_Δ)$ by the truncated Euler product $\prod_{p ≤ X}(1 − χ_Δ(p)/p)^{−1}$ to obtain an estimate of $h$, then use baby-step giant-step near that estimate to find the order of a form. GRH guarantees that the truncation error is small: taking $X = |Δ|^{1/5}$, the uncertainty window for $h$ has width about $|Δ|^{2/5}$, so baby-step giant-step takes $|Δ|^{1/5}$ steps and evaluating the product likewise takes $|Δ|^{1/5}$ steps. Without GRH, the Euler product may converge much more slowly and this balance breaks down.

**Schnorr–Lenstra.** Pick a form at random, gamble that its order is smooth (just as the [p−1 method](#/algorithm/pollard-p-minus-1) gambles on $p − 1$ being smooth), and raise it to a product of smooth numbers to kill its order. The runtime estimate relies on the assumption that class numbers are as likely to be smooth as random integers. Lenstra and Pomerance (1992) proved that there is a fairly dense sequence of integers for which this assumption fails, forcing the conjectured $L_N[1/2, 1]$ bound to be retracted.

**Seysen and A. K. Lenstra.** Take the prime forms $f_p$ of norm up to $B$ as a factor base and collect relations of the form $\prod f_p^{e_p} = 1$. When only the factorization of $N$ is needed, one does not need to compute the full class number $h$: one simply performs linear algebra over $\mathbb F_2$ on the exponent vectors modulo 2 to find a combination $\prod f_p^{2 m_p} = 1$ in which every prime-form exponent is even; then $g = \prod f_p^{m_p}$ satisfies $g^2 = 1$ and is an ambiguous form (solving for the full relation lattice over $\mathbb Z$ to compute $h$ itself is the method of Hafner–McCurley 1989). GRH was used twice in the analyses of Seysen and A. K. Lenstra:

1. That the class group contains enough "smooth" forms, which reduces to having enough primes $p$ with $(Δ/p) = 1$ in two critical intervals.
2. That the prime forms of norm at most $c_0 (\ln|Δ|)^2$ already generate the entire class group, allowing a very small factor base. Bach (1990) made this explicit (derived from the same estimate as the nonresidue bound in [Chapter 38](#/read/least-nonresidue)): assuming GRH, $Cl(Δ)$ is generated by prime ideals of norm less than $12(\ln|Δ|)^2$.

## How Lenstra and Pomerance Removed GRH

The following follows the account in the introduction of their paper.

**Multipliers.** Instead of a single discriminant, use four simultaneously: $Δ = −dN$, with $d ∈ \{3, 4, 7, 8\}$ when $N ≡ 1 \pmod 4$, and $d ∈ \{1, 5, 8, 12\}$ when $N ≡ 3 \pmod 4$. The only requirements are that $−dN ≡ 0, 1 \pmod 4$, no product of two distinct multipliers is a square, and the multipliers are bounded independently of $N$.

**The first use of GRH.** For each critical interval, at most one of the four multipliers can fail to have enough primes $p$ in that interval with $(−dN/p) = 1$; however, which multiplier fails depends on the interval. Sacrificing at most one multiplier for each of the two intervals leaves at least two multipliers that succeed in both.

**The second use of GRH.** Rather than taking all prime forms of norm up to $c_0(\ln|Δ|)^2$, pick $(\ln|Δ|)^{O(1)}$ prime forms $f_p$ at random, with $p$ ranging over primes satisfying $(Δ/p) = 1$ up to $\exp(c_4 (\ln|Δ|)^2)$. Proving that these generate the class group requires (a) sufficiently many such primes, and (b) approximate equidistribution of the corresponding prime forms in the class group. Condition (a) is handled by sacrificing one more multiplier. The sole obstacle to (b) is the possible existence of an exceptional zero of certain Dirichlet $L$-functions, which multipliers cannot evade; the paper shows that the presence of an exceptional zero actually makes random prime forms *more* likely to generate the entire class group.

Combining both steps leaves at least one multiplier for which the analysis holds unconditionally, yielding an expected running time of $L_N[1/2, 1 + o(1)]$.

The paper also notes that this trick does not appear to carry over to the Hafner–McCurley algorithm for computing the class group itself ($L_{|Δ|}[1/2, \sqrt 2 + o(1)]$ under GRH): there one wants the class group of one specified $Δ$, and replacing $Δ$ by $−dΔ$ produces a different group. Factoring does not care which discriminant is used as long as it splits $N$; that is precisely why multipliers work.

**The deterministic branch.** Shanks's GRH-conditional $N^{1/5}$ bound was matched unconditionally by Harvey in 2021 ([Chapter 33](#/algorithm/harvey-hittmeir)), but Harvey's algorithm builds on Hittmeir's baby-step giant-step method and does not use class groups. The $N^{1/5}$ analysis of Shanks's class-group method itself still relies on GRH.

## Experiment: How Small Do Generators Actually Need to Be

For synthetic composites $N = pq$, we take $Δ = −4N$, enumerate all reduced forms to compute $h$, and then add the prime forms for odd primes $p$ in increasing order (omitting the form above $2$) until the subgroup they generate has size equal to $h$. The final columns show the ambiguous form obtained by repeatedly squaring $f^{h'}$ and the factor it extracts.

| $N$ | $h(−4N)$ | Largest prime needed to generate | $12(\ln 4N)^2$ | Ambiguous form | Factor |
|---|---|---|---|---|---|
| 550727 = 691 · 797 | 412 | 3 | 2560 | (691, 0, 797) | 691 |
| 68707 = 127 · 541 | 78 | 29 | 1882 | (127, 0, 541) | 127 |
| 214777 = 397 · 541 | 224 | 11 | 2240 | (397, 0, 541) | 397 |
| 2017937 = 751 · 2687 | 1320 | 29 | 3035 | (751, 0, 2687) | 751 |
| 2195027 = 367 · 5981 | 1374 | 11 | 3067 | (367, 0, 5981) | 367 |
| 904831 = 479 · 1889 | 426 | 23 | 2737 | (479, 0, 1889) | 479 |
| 22111721 = 2467 · 8963 | 4348 | 5 | 4018 | (4934, 4934, 5715) | 2467 |
| 28756643 = 4271 · 6733 | 4710 | 7 | 4134 | (4271, 0, 6733) | 4271 |
| 11130641 = 1861 · 5981 | 3136 | 23 | 3722 | (3722, 3722, 3921) | 1861 |

In all nine examples, prime forms up to 29 already generate the entire class group, whereas Bach's bound exceeds 1800 in every case. $(4934, 4934, 5715)$ is of type $(a, a, c)$: $4934 · (4 · 5715 − 4934) = 4N$, and $\gcd(4934, N) = 2467$.

Computing $h$ here by enumerating all reduced forms costs roughly $|Δ|$ and is suitable only for demonstration; practical algorithms use baby-step giant-step or relation methods.

The figures above were measured with an independent quadratic-form composition script (implementing composition via Algorithm 5.4.7 of Cohen's *A Course in Computational Algebraic Number Theory*, and verified for identity, inverses, associativity, and closure across several discriminants with $N ≤ 3127$).

## References

- D. Shanks, Class number, a theory of factorization, and genera, *Proc. Sympos. Pure Math.* 20 (1971), 415–440.
- C. P. Schnorr, H. W. Lenstra, Jr., A Monte Carlo factoring algorithm with linear storage, *Math. Comp.* 43 (1984), 289–311.
- M. Seysen, A probabilistic factorization algorithm with quadratic forms of negative discriminant, *Math. Comp.* 48 (1987), 757–780.
- A. K. Lenstra, Fast and rigorous factorization under the generalized Riemann hypothesis, *Indag. Math.* 50 (1988), 443–454.
- J. L. Hafner, K. S. McCurley, A rigorous subexponential algorithm for computation of class groups, *J. Amer. Math. Soc.* 2 (1989), 837–850.
- E. Bach, Explicit bounds for primality testing and related problems, *Math. Comp.* 55 (1990), 355–380. [AMS](https://www.ams.org/journals/mcom/1990-55-191/S0025-5718-1990-1023756-8)
- H. W. Lenstra, Jr., C. Pomerance, A rigorous time bound for factoring integers, *J. Amer. Math. Soc.* 5 (1992), 483–516. [Author's archived PDF](https://pub.math.leidenuniv.nl/~lenstrahw/PUBLICATIONS/1992c/art.pdf): Section 1 (pp. 483–485) gives the account above of the two uses of GRH, the multipliers, and exceptional zeros.
- D. Harvey, An exponent one-fifth algorithm for deterministic integer factorisation, *Math. Comp.* 90 (2021), 2937–2950. [arXiv:2010.05450](https://arxiv.org/abs/2010.05450)
- L. Grenié, G. Molteni, Explicit bounds for generators of the class group, *Math. Comp.* 87 (2018). [AMS](https://www.ams.org/journals/mcom/2018-87-313/S0025-5718-2017-03281-6): improvements to Bach's constant.
