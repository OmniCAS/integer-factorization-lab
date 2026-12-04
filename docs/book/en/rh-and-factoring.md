# What Role Does the Riemann Hypothesis Play in Factoring

The Generalized Riemann Hypothesis (GRH) often appears in primality and factoring theorems in the form "Assuming GRH, then …". Yet it **never makes any program run faster; what it changes is only the complexity bounds we can prove**: GRH is almost always deployed in the same narrow slot—guaranteeing the existence of a very small quadratic nonresidue, strong witness, or class-group generator—to turn a randomized algorithm into a deterministic one, or to complete the runtime proof of a class-group method. The heuristics relied upon by practical sieves lie outside its reach, and over the past thirty-plus years most GRH-conditional factoring bounds have already been matched unconditionally.

## Why It Cannot Make Programs Faster

GRH is a proposition that is either true or false. How long a program runs on a given input is determined by mathematical reality, not by whether we assume GRH; assuming it merely lets us prove that the program runs no slower than some bound. Moreover, the output of factoring is directly verifiable: multiplying the discovered factors back together tells us immediately whether the result is right. Thus GRH neither affects the correctness of factoring outputs nor changes actual running times.

There are only three channels through which it can act: proving upper bounds on running times; replacing "pick a random number" with "try a few small numbers in order" to remove randomness; and inspiring new algorithm designs. The sections below fall under the first two.

## One Core Estimate

GRH almost always enters this area in a single form.

**Theorem (Ankeny 1952; constant due to Bach 1990).** Assume the Generalized Riemann Hypothesis for Dirichlet $L$-functions. Then for every $m ≥ 2$, every proper subgroup of $(\mathbb Z/m\mathbb Z)^×$ omits at least one positive integer smaller than $2(\ln m)^2$.

*Proof sketch.* A proper subgroup $H$ is contained in the kernel of some non-principal character $χ$. Suppose every positive integer less than $x$ and coprime to $m$ lies in the kernel, i.e., $χ(n) = 1$. Compare the two sums

$$S(ψ) = \sum_{n<x} Λ(n) ψ(n) (x - n)$$

for $ψ = χ$ and for the principal character $χ_0$. By assumption, the two differ only at terms with $\gcd(n, m) > 1$, by $O(x \ln m)$. By the explicit formula, $S(χ_0) = x^2/2 + O(x \ln m)$, whereas $S(χ)$ equals the sum over zeros $ρ$ of $L(s, χ)$, $−\sum_ρ x^{ρ+1}/(ρ(ρ+1))$, plus $O(x \ln m)$. GRH asserts that every $ρ$ has real part $1/2$, and $\sum_ρ 1/|ρ(ρ+1)| ≪ \ln m$, so $S(χ) = O(x^{3/2} \ln m)$. Hence $x^2 ≪ x^{3/2} \ln m$, giving $x ≪ (\ln m)^2$. Bach computed the explicit constant 2.

Without GRH, the best known results are vastly weaker. For a prime $p$, the least quadratic nonresidue is at most $p^{1/(4\sqrt e) + ε} ≈ p^{0.152}$ (Burgess's character-sum estimate combined with Vinogradov's trick). This is a power of $p$, hence exponential in the bit length. For the least strong witness of an odd composite $N$, Burthe (1997) proved $O_ε(N^{1/(6\sqrt e)+ε})$ unconditionally.

## Three Consequences of This Estimate

**Deterministic primality testing (Miller 1976).** Let $N$ be an odd composite that is not a prime power. The strong liars for $N$—bases that pass the [Miller–Rabin](#/algorithm/primality) test—all lie inside a proper subgroup of $(\mathbb Z/N\mathbb Z)^×$. By the theorem above, GRH guarantees a strong witness $a < 2(\ln N)^2$. Testing every base below $2(\ln N)^2$ therefore yields a deterministic primality test in $\tilde O((\log N)^4)$ bit operations.

In 2002, [AKS](#/algorithm/aks) delivered deterministic polynomial-time primality testing with no assumptions at all, the sharpest version taking $\tilde O((\log N)^6)$. The GRH-conditional exponent is smaller, yet in practice neither is used: picking a random base yields a witness with probability at least $3/4$ on each trial.

**Finding quadratic nonresidues deterministically.** Assuming GRH, the least quadratic nonresidue modulo a prime $q$ is strictly less than $(\ln q)^2$ (Lamzouri, Li, and Soundararajan, 2015). Testing $2, 3, 4, …$ in sequence is therefore a deterministic polynomial-time algorithm. The Tonelli–Shanks algorithm for square roots modulo $p$ requires a nonresidue, so under GRH it becomes deterministic as well. In practice, picking at random finds one in an expected two trials. Unconditional bounds, proofs, and experiments appear in [Chapter 38](#/read/least-nonresidue).

**Deterministic factoring from a multiple of $λ(N)$ (Miller 1976).** Suppose we are given $M$ satisfying $λ(N) \mid M$ (for example, $M = φ(N)$, or RSA's $ed − 1$). [Chapter 27](#/algorithm/totient-reduction) presents the randomized procedure: pick a random base and walk a squaring chain to find a nontrivial square root of 1. GRH turns this deterministic. Taking $N = pq$ as an illustration, write $M = 2^s t$ with $t$ odd, and set $e_p = v_2(p − 1)$, $e_q = v_2(q − 1)$.

- If $e_p > e_q$, choose $a$ with $(a/p) = −1$. Then $a^t$ has order exactly $2^{e_p}$ modulo $p$ and order dividing $2^{e_q}$ modulo $q$. Setting $x = a^{t · 2^{e_p − 1}}$ gives $x ≡ −1 \pmod p$ and $x ≡ 1 \pmod q$, so $\gcd(x − 1, N) = q$.
- If $e_p = e_q = e$, choose $a$ with $(a/p)(a/q) = −1$. Likewise $x = a^{t · 2^{e − 1}}$ is $−1$ modulo one prime and $1$ modulo the other.

In both cases the required $a$ lies outside the kernel of a quadratic character, which is a proper subgroup, so GRH guarantees some $a < 2(\ln N)^2$. The algorithm does not need to know $e_p$ or $e_q$: it simply runs the squaring chain for each such $a$.

Without GRH, when $N$ is squarefree and has a prime factor larger than $\sqrt N$, Morain, Renault, and Smith gave a deterministic polynomial-time algorithm via lattice reduction; for general $N$, the previous best was the Burgess-type $N^{0.152}$.

**Experiment.** The figures below come from synthetic integers and illustrate how far the GRH bounds sit from practice.

| Quantity | Observed | GRH bound |
|---|---|---|
| Least quadratic nonresidue of 64-bit random primes (500 primes) | Maximum 29 | $(\ln p)^2 ≈ 1952$ |
| Least strong witness of $ψ_{12} = 318665857834031151167461$ | 14 | $2(\ln N)^2 ≈ 5858$ |
| Least strong witness of $ψ_{13} = 3317044064679887385961981$ | 22 | $2(\ln N)^2 ≈ 6376$ |
| Factoring 1024-bit $N = pq$ from $φ(N)$, smallest working base (60 instances) | 2 in 50 cases, maximum 7 | $2(\ln N)^2 ≈ 10^6$ |

$ψ_{12}$ is a strong pseudoprime to every prime base up to 37, yet its least strong witness is the composite number 14: the set of strong liars is not closed under multiplication, even though it is properly contained in a proper subgroup $H = \{a : a^{d \cdot 2^k} \equiv ±1 \pmod N\}$ (where $k$ is the maximum step at which some base reaches $-1$), so an element like $2 \times 7 = 14$ that remains inside $H$ while slipping outside the strong-liar set becomes a strong witness. This also illustrates that the GRH bound is merely a theoretical safety net; the smallest witness encountered in practice is far smaller.

## Class-Group Methods: Where GRH First Gave Bounds and Was Later Removed

The detailed version of this section is [Chapter 33](#/read/class-group-methods).

Quadratic-form class-group methods are where GRH truly turned "estimates" into "theorems." Assuming GRH, the class group of discriminant $Δ$ is generated by prime forms of norm less than $12(\ln |Δ|)^2$ (Bach 1990), so algorithms need only search for relations over a tiny generating set.

| Result | Assumption | Subsequent unconditional result |
|---|---|---|
| Shanks 1971: deterministic $N^{1/5 + o(1)}$ | GRH | Harvey 2021: deterministic $N^{1/5 + o(1)}$ ([Chapter 33](#/algorithm/harvey-hittmeir)) |
| Seysen 1987: randomized $L_N[1/2, \sqrt{5/4}]$ | GRH | |
| A. K. Lenstra 1988: randomized $L_N[1/2, 1]$ | GRH | Lenstra and Pomerance 1992: randomized $L_N[1/2, 1 + o(1)]$ ([Chapter 32](#/algorithm/lenstra-pomerance)) |

According to the introduction of Lenstra and Pomerance's paper, GRH was used twice in the analyses of Seysen and A. K. Lenstra: first to guarantee sufficiently many smooth forms in the class group, reducing to sufficiently many primes $p$ with $(Δ/p) = 1$ in two critical intervals; and second to guarantee that prime forms of norm at most $c_0(\ln|Δ|)^2$ generate the class group. Their remedy is to use four discriminants $Δ = −dN$ simultaneously, with $d$ drawn from four fixed multipliers ($3, 4, 7, 8$ when $N ≡ 1 \pmod 4$). Each interval can cause at most one multiplier to fail, so after sacrificing at most two, at least one multiplier works in both. For generators, they switch to sampling $(\ln|Δ|)^{O(1)}$ prime forms at random up to primes as large as $\exp(c_4(\ln|Δ|)^2)$; here the sole obstacle is a possible exceptional zero, and the paper shows that an exceptional zero actually makes random prime forms more likely to generate the whole class group.

The same paper also shows that the $L_N[1/2, 1]$ bound originally conjectured for the Schnorr–Lenstra random class-group method (SPAR) must be retracted: there exists a fairly dense sequence of integers for which the assumption underlying its analysis fails.

## Where GRH Cannot Reach

An item-by-item status summary appears in [Chapter 32](#/read/smooth-numbers).

The cost estimates of practical algorithms depend on a different set of assumptions, discussed in [Chapter 2](#/read/difficulty):

- Quadratic Sieve and Number Field Sieve: values of certain polynomials are as likely to be smooth as random integers;
- Elliptic Curve Method: the short interval from $p + 1 − 2\sqrt p$ to $p + 1 + 2\sqrt p$ contains enough smooth integers;
- Pollard's ρ: the iteration behaves like a random mapping.

None of these is a consequence of GRH, and none can be proved even assuming GRH. GRH does have something to say about the distribution of smooth numbers: let $Ψ(x, y)$ be the number of positive integers up to $x$ with all prime factors at most $y$, $u = \ln x / \ln y$, and $ρ$ the Dickman function. Hildebrand (1984) proved that RH is equivalent to $Ψ(x, y) = x ρ(u) · \exp(O(\log(u+1)/\log y))$ holding across the entire range $y ≥ (\log x)^{2+ε}$. However, the smoothness bounds $y$ used in factoring are at the scale of $L_x[1/2]$ or $L_x[1/3]$, well inside the range already proved unconditionally, so RH adds nothing here. What is hard is not "how many smooth numbers exist," but "whether these specific numbers are smooth."

The closest RH has come to the elliptic curve method is Soundararajan (2010): assuming RH, for every $ε > 0$, the interval $[x, x + C(ε)\sqrt x]$ contains an integer all of whose prime factors are less than $x^ε$. The elliptic curve method requires sufficiently many $\exp(\sqrt{\ln x \ln\ln x})$-smooth integers in an interval of that length, and the author notes in the paper that this result is still not enough. In 2015, Matomäki and Radziwiłł proved the same existence result unconditionally.

## The Two 2026 Claims and GRH

The randomized $L_N[1/3, 105]$ result of [Chapter 34](#/algorithm/cogentic-randomized) did not remove GRH from an existing theorem: prior to it, no rigorous $L[1/3]$ factoring algorithm existed even assuming GRH. According to the paper's introduction, it confronts four obstacles, two of which would most naturally have invoked GRH:

- **Smooth numbers in arithmetic progressions encounter Siegel zeros.** The paper uses a hybrid large sieve to confine the troublesome low-conductor characters to at most $(\ln N)^{83}$, and treats those directly with the Pólya–Vinogradov inequality and a truncated Brun sieve without passing through zeros of $L$-functions (Lemma 3.5 of the paper).
- **Testing whether an algebraic number is a square.** The Number Field Sieve uses a set of quadratic characters to detect squares, a step that is heuristic in the usual analysis and needs only very small primes under GRH. The paper takes these characters at a larger prime scale, uses Stark's lemma and the Landau–Page theorem to show that each number field has at most one exceptional quadratic subfield, and handles the rest via an effective Chebotarev density theorem (Section 5 of the paper).

Both moves follow the same philosophy by which Lenstra–Pomerance (1992) eliminated GRH: acknowledge that one exception may exist, and route around it separately. The third obstacle—smoothness of polynomial values—was never related to GRH in the first place, and the paper resolves it by choosing the polynomial randomly.

The deterministic algorithm of [Chapter 35](#/algorithm/cogentic-deterministic) has an even more direct relationship with GRH. As the paper notes, previously there was no deterministic subexponential factoring algorithm even under GRH. One of its subroutines deterministically finds a quadratic nonresidue modulo $p$ in time $\exp(O(\sqrt{\ln p} \ln\ln p))$, directly replacing the Ankeny–Bach step above: under GRH that step takes polynomial time, while unconditionally the previous bound was $p^{0.152}$.

Neither paper has yet undergone peer review ([Chapter 36](#/read/formalization)).

## Conversely: Can Factoring Say Anything About RH?

No. Everything above uses only weak consequences of GRH, such as the least nonresidue being at most $(\ln q)^2$; even if those consequences were proved unconditionally, they would not imply GRH. In general, there is no known implication from complexity statements of the form "a fast algorithm exists" to the locations of zeros of $ζ$: AKS gave unconditional deterministic primality testing without advancing RH, and even if polynomial-time factoring were discovered tomorrow, the situation would be no different.

There is one computational point of contact between the two. RH is equivalent to Robin's inequality $σ(n) < e^γ n \ln\ln n$ holding for all $n > 5040$, and computing $σ(n)$ is computationally equivalent to factoring $n$ (Bach, Miller, and Shallit 1986). Yet if any counterexample exists, the smallest one must be a superabundant number (Akbary and Friggstad 2009)—numbers constructed out of small primes whose factorizations are already known. Nor can checking any finite range prove RH.

## References

- G. L. Miller, Riemann's hypothesis and tests for primality, *J. Comput. System Sci.* 13 (1976), 300–317. [Author page](https://www.cs.cmu.edu/afs/cs/Web/People/glmiller/Publications/b2hd-Mi76.html)
- E. Bach, Explicit bounds for primality testing and related problems, *Math. Comp.* 55 (1990), 355–380. [AMS](https://www.ams.org/journals/mcom/1990-55-191/S0025-5718-1990-1023756-8)
- Y. Lamzouri, X. Li, K. Soundararajan, Conditional bounds for the least quadratic non-residue and related problems, *Math. Comp.* 84 (2015), 2391–2412. [AMS](https://www.ams.org/journals/mcom/2015-84-295/S0025-5718-2015-02925-1)
- F. Morain, G. Renault, B. Smith, Deterministic factoring with oracles, *AAECC* 34 (2023), 663–690. [arXiv:1802.08444](https://arxiv.org/abs/1802.08444)
- H. W. Lenstra, Jr., C. Pomerance, A rigorous time bound for factoring integers, *J. Amer. Math. Soc.* 5 (1992), 483–516. [AMS](https://www.ams.org/jams/1992-05-03/S0894-0347-1992-1137100-0/)
- D. Harvey, An exponent one-fifth algorithm for deterministic integer factorisation, *Math. Comp.* 90 (2021). [arXiv:2010.05450](https://arxiv.org/abs/2010.05450)
- R. J. Burthe Jr., Upper bounds for least witnesses and generating sets, *Acta Arith.* 80 (1997), 311–326. [PDF](http://matwbn.icm.edu.pl/ksiazki/aa/aa80/aa8042.pdf)
- K. Soundararajan, Smooth numbers in short intervals, 2010. [arXiv:1009.1591](https://arxiv.org/abs/1009.1591)
- K. Matomäki, M. Radziwiłł, Multiplicative functions in short intervals, *Ann. of Math.* 183 (2016). [arXiv:1501.04585](https://arxiv.org/abs/1501.04585)
- A. Hildebrand, Integers free of large prime factors and the Riemann hypothesis, *Mathematika* 31 (1984), 258–271. [doi](https://doi.org/10.1112/s0025579300012481). For the range of the equivalence, we follow Section 1 of the survey by Hildebrand and Tenenbaum, [Integers without large prime factors](https://jtnb.centre-mersenne.org/item/10.5802/jtnb.101.pdf) (*J. Théor. Nombres Bordeaux* 5, 1993): uniform on $y ≥ 2$, $1 ≤ u ≤ y^{1/2−ε}$.
- The two Cogentic papers: [google-research commit 3f540f4](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers)
