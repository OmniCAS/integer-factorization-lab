# Finding Quadratic Nonresidues Deterministically

Given an odd prime $p$, find an integer $z$ such that $(z/p) = −1$. Choosing $z$ at random succeeds with probability exactly $1/2$ on each draw, finding one in an expected two trials. Yet if randomness is forbidden, no unconditional polynomial-time algorithm is known to this day. This is the simplest seam between randomized and deterministic algorithms in computational number theory, and most of the role of GRH discussed in [Chapter 37](#/read/rh-and-factoring) lands right here.

## Why Factoring Cares About It

- **Square roots.** The Tonelli–Shanks algorithm for taking square roots modulo $p$ requires a nonresidue as input; once supplied, square-root extraction runs in deterministic polynomial time. Rabin proved that taking square roots modulo $N$ is randomly equivalent to factoring $N$, so modular square roots appear repeatedly as a subroutine in factoring.
- **Factoring from a multiple of $λ(N)$.** Miller's deterministic reduction in [Chapter 37](#/read/rh-and-factoring) needs only one thing: a small integer at which a certain quadratic character evaluates to $−1$.
- **The minimal prototype.** Under GRH, the bounds for strong primality witnesses and for class-group generators all flow from the exact same estimate; quadratic nonresidues are the cleanest special case, where the origin of every result is plainly visible.

## Known Bounds

Let $n(p)$ denote the least positive quadratic nonresidue modulo $p$. It is always prime: if $n(p) = ab$ with $1 < a, b < n(p)$, then both $a$ and $b$ are residues, so their product is too.

| Result | Assumption | Source |
|---|---|---|
| $n(p) ≤ p^{1/(2\sqrt e) + ε}$ | None | Vinogradov 1927, with the Pólya–Vinogradov inequality |
| $n(p) ≤ p^{1/(4\sqrt e) + ε} ≈ p^{0.152}$ | None | Burgess 1957, with Vinogradov's trick |
| $n(p) < (\ln p)^2$ | GRH | Lamzouri, Li, and Soundararajan 2015; constant 2 due to Ankeny and Bach |
| $n(p) > c \ln p$ for infinitely many $p$ | None | Fridlender, Salié 1949 |
| $n(p) > c \ln p \ln\ln\ln p$ for infinitely many $p$ | None | Graham, Ringrose 1990 |
| $n(p) > c \ln p \ln\ln p$ for infinitely many $p$ | GRH | Montgomery 1971 |

Under GRH, the gap between the upper and lower bounds is only a factor of $\ln p / \ln\ln p$; without GRH, the upper bound is a power of $p$.

## Vinogradov's Trick

This is the entire idea behind the unconditional upper bounds, and its proof is very short.

**Proposition.** For every $ε > 0$, $n(p) ≤ p^{1/(2\sqrt e) + ε}$ for all sufficiently large $p$.

*Proof.* Write $χ(n) = (n/p)$ and suppose $χ(n) = 1$ for all $n ≤ y$. Choose $x$ satisfying $y < x ≤ y^2$ and $x < p$, and set $y = x^{1/u}$ with $1 < u ≤ 2$.

For $n ≤ x$: if every prime factor of $n$ is at most $y$, then $χ(n) = 1$. Otherwise $n$ has exactly one prime factor $q > y$ (two would exceed $y^2 ≥ x$), so $n = qm$ with $m < y$, whence $χ(n) = χ(q) ≥ −1$. The number of such integers $n$ is

$$\sum_{y < q ≤ x} \lfloor x/q \rfloor = x \ln u + o(x)$$

by Mertens's theorem. Therefore

$$\sum_{n ≤ x} χ(n) ≥ (x − x\ln u) − x\ln u − o(x) = x(1 − 2\ln u) − o(x).$$

On the other hand, the Pólya–Vinogradov inequality gives $|\sum_{n≤x} χ(n)| ≤ \sqrt p \ln p$. Taking $x = \sqrt p (\ln p)^2$, the right-hand side is $o(x)$, so $1 − 2\ln u ≤ o(1)$, i.e., $u ≥ \sqrt e − o(1)$ and $y ≤ x^{1/\sqrt e + o(1)} = p^{1/(2\sqrt e) + o(1)}$. $\square$

Burgess's estimate pushes "nontrivial cancellation in character sums" down to intervals $x ≥ p^{1/4 + ε}$, and the exact same argument yields $p^{1/(4\sqrt e) + ε}$. That exponent has not been improved in more than sixty years.

The proof under GRH is of a completely different kind: instead of relying on "smooth numbers are all residues," it uses the explicit formula to show directly that character sums over primes must already exhibit cancellation around $x ≈ (\ln p)^2$; a sketch of the proof is given in [Chapter 37](#/read/rh-and-factoring).

## Current Status of Deterministic Algorithms

Test $z = 2, 3, 5, 7, …$ in sequence (only primes need to be checked), evaluating $z^{(p−1)/2} \bmod p$ via Euler's criterion at each step. The number of trials required is the number of primes up to $n(p)$.

| Regime | Running time |
|---|---|
| Assuming GRH | Polynomial, roughly $(\ln p)^2 / \ln\ln p$ modular exponentiations |
| Unconditional, sequential search | $p^{1/(4\sqrt e) + ε}$ trials, exponential time |
| Unconditional, 2026 claim | $\exp(O(\sqrt{\ln p} \ln\ln p))$, subexponential ([Chapter 35](#/algorithm/cogentic-deterministic)) |

For some primes no search is needed: when $p ≡ 3 \pmod 4$, $−1$ is already a nonresidue; when $p ≡ 5 \pmod 8$, $2$ is a nonresidue. The hard case is $p ≡ 1 \pmod 8$, where both $−1$ and $2$ are residues.

The 2026 paper does not improve the upper bound on $n(p)$ itself: the nonresidue it constructs is not necessarily the least one, nor does the algorithm search sequentially. According to its abstract, it pulls the quadratic character back along modular square-root homomorphisms into a family of quadratic fields and their biquadratic composita, leverages units and small principal ideals in those fields, and ultimately derives a contradiction against a Burgess-type moment estimate over quadratic fields. The paper has not been peer-reviewed. If it holds up, the gap between unconditional deterministic nonresidue finding and the GRH result shrinks to "subexponential" versus "polynomial."

## Experiment: Records for the Least Nonresidue

Computing $n(p)$ across all 5761454 odd primes below $10^8$, the table below selects several record-setting milestone primes (starting from $n(3) = 2$ at $p = 3$, omitting intermediate records such as $479 \to 13$, $1559 \to 17$, $5711 \to 19$, $10559 \to 23$, and $31391 \to 31$).

| $p$ | $n(p)$ | $n(p)/\ln p$ | $n(p)/(\ln p \ln\ln p)$ | $n(p)/(\ln p)^2$ |
|---|---|---|---|---|
| 311 | 11 | 1.92 | 1.10 | 0.334 |
| 18191 | 29 | 2.96 | 1.29 | 0.301 |
| 366791 | 43 | 3.36 | 1.32 | 0.262 |
| 3818929 | 47 | 3.10 | 1.14 | 0.205 |
| 22000801 | 59 | 3.49 | 1.23 | 0.206 |
| 48473881 | 67 | 3.79 | 1.32 | 0.214 |

The ratio $n(p)/(\ln p \ln\ln p)$ stays steady between 1 and 1.3, matching Montgomery's lower bound under GRH and the commonly conjectured true growth rate $\ln p \ln\ln p$; $n(p)/(\ln p)^2$ decreases, leaving ample slack beneath the GRH upper bound. Not a single prime below $10^8$ requires testing up to 70.

The statistics above were computed locally by an independent Python sieve script (roughly 3 seconds), verified prime by prime using exact Euler's criterion.

## References

- D. A. Burgess, The distribution of quadratic residues and non-residues, *Mathematika* 4 (1957), 106–112.
- E. Bach, Explicit bounds for primality testing and related problems, *Math. Comp.* 55 (1990), 355–380. [AMS](https://www.ams.org/journals/mcom/1990-55-191/S0025-5718-1990-1023756-8)
- Y. Lamzouri, X. Li, K. Soundararajan, Conditional bounds for the least quadratic non-residue and related problems, *Math. Comp.* 84 (2015), 2391–2412. [AMS](https://www.ams.org/journals/mcom/2015-84-295/S0025-5718-2015-02925-1)
- E. Carneiro, M. Milinovich, K. Soundararajan, Fourier optimization, the least quadratic non-residue, and the least prime in an arithmetic progression. [arXiv:2404.08380](https://arxiv.org/abs/2404.08380): asymptotic constant under GRH is about 0.76.
- S. W. Graham, C. J. Ringrose, Lower bounds for least quadratic non-residues, in *Analytic Number Theory* (Allerton Park, 1989), Progr. Math. 85, Birkhäuser, 1990, 269–309.
- H. L. Montgomery, *Topics in Multiplicative Number Theory*, Lecture Notes in Math. 227, Springer, 1971.
- R. J. Burthe Jr., Upper bounds for least witnesses and generating sets, *Acta Arith.* 80 (1997), 311–326; the introduction surveys the lower bounds above. [PDF](http://matwbn.icm.edu.pl/ksiazki/aa/aa80/aa8042.pdf)
- Cogentic, Unconditional deterministic subexponential integer factoring and quadratic nonresidue construction, [google-research commit 3f540f4](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers/deterministic_factoring_l34).
