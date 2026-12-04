# From Primality Theory to Factoring Methods

Primality theory is far more mature than factorization: it has both an unconditional deterministic polynomial-time algorithm and short certificates that anyone can verify independently. It is therefore natural to ask: can these primality theories be adapted into methods that directly find factors?

Looking at both history and algebraic structure, **the half of primality theory that rests on "groups" has been systematically converted into factoring methods, and the conversion follows a remarkably uniform recipe: keep the same group, replace the exponent**. Primality tests use an exponent determined by $N$, which modulo each prime factor reflects only the cofactor and cannot break the symmetry between $p$ and $q$; factoring methods replace that exponent with a smooth number matched to the unknown group order at $p$. By contrast, the half of primality theory that rests on "counting" (such as the subgroup-size contradiction in AKS) takes effect only when every congruence holds; a composite number never enters that branch, so no factor can be extracted from it.

## Same Group, Different Exponent

Every primality proof operates inside a group. Fermat and [Pocklington](#/algorithm/pocklington) work in $(\mathbb Z/N\mathbb Z)^×$; Lucas-type tests use norm-1 elements in a quadratic extension; elliptic curve certificates work in $E(\mathbb Z/N\mathbb Z)$. Primality testing checks an exponential identity that must hold if $N$ is prime, such as $a^{N−1} = 1$.

For squarefree $N$, the Chinese remainder theorem splits this group into the product of the groups at each prime factor. If an element is the identity at $p$ and non-identity at $q$, then one of its coordinates is zero modulo $p$ and nonzero modulo $q$, so taking the gcd with $N$ recovers $p$. On an elliptic curve, this manifests as a non-invertible denominator during point addition. A factoring method therefore needs to do just one thing: construct an element that is trivial at some $p$ and nontrivial elsewhere.

For a random element $x$, $x^E$ is trivial at $p$ whenever the group order at $p$ divides $E$. Hence:

| Primality theory | Group order at $p$ | Exponent for primality | Factoring method | Replacement exponent |
|---|---|---|---|---|
| Fermat, Pocklington, Pratt certificates | $p − 1$ | $N − 1$ | [Pollard p−1](#/algorithm/pollard-p-minus-1) | $lcm(1, …, B)$ |
| Lucas $N + 1$ test, Frobenius tests | $p + 1$ | $N + 1$ | [Williams p+1](#/algorithm/williams-p-plus-1) | $lcm(1, …, B)$ |
| Cyclotomic primality, the AKS ring | $Φ_k(p)$ | $N$ acting as Frobenius | Bach–Shallit cyclotomic method | $lcm(1, …, B)$ |
| Elliptic curve certificates (ECPP) | $p + 1 − t_p$ | Curve order computed assuming primality | [Elliptic curve method](#/algorithm/ecm) | $lcm(1, …, B)$, random curves |
| Miller: 1 has only two square roots | 2-torsion $\{±1\}^k$ | Halving of $N − 1$ | [Factoring from φ(N)](#/algorithm/totient-reduction), [Quadratic sieve](#/algorithm/quadratic-sieve), [Number field sieve](#/algorithm/gnfs) | Multiple of $λ(N)$, or assembling $x^2 ≡ y^2$ |
| Genus theory of quadratic forms | 2-torsion of the class group (ambiguous forms) | — | Schnorr–Lenstra, [Lenstra–Pomerance](#/algorithm/lenstra-pomerance) | Smooth number killing the odd part of the class number |
| Order finding | $(\mathbb Z/N\mathbb Z)^×$ | — | [Shor](#/algorithm/shor) | Order computed by a quantum circuit |

Historically, the arrow did not always point from primality to factoring. The elliptic curve factoring method came a year before elliptic curve certificates, which borrowed the insight that the group order of a curve can be varied.

## What Happens Without Changing the Exponent

Let $p$ be a prime factor of $N$, and set $m = N/p$. Since $a^p ≡ a (mod p)$,

$$a^{N−1} = (a^p)^m · a^{−1} ≡ a^{m−1} (mod p)$$

Thus the Fermat test modulo $p$ probes only the cofactor $m$. The same holds for the Euler, Lucas, and AKS congruences. For a product of two primes $N = pq$,

$$N − 1 ≡ q − 1 (mod p − 1)$$

The kernel of the exponent $N − 1$ has the exact same size at $p$ and at $q$, namely $g = gcd(p − 1, q − 1)$. The only quantities that differ on the two sides are $u = (p−1)/g$ and $v = (q−1)/g$: for a random base $a$, the value $a^{N−1}$ is uniformly distributed over $u$ values modulo $p$ and over $v$ values modulo $q$. From this one can prove exactly:

- The probability that $gcd(a^{N−1} − 1, N)$ is a nontrivial factor is exactly $1/u + 1/v − 2/(uv)$;
- Forming any degree-$D$ polynomial from $K$ residues and taking the gcd succeeds with probability at most $D(1/u + 1/v)$;
- The squaring chain of [Miller–Rabin](#/algorithm/primality) produces a nontrivial square root with probability at most $1/(uv)$.

For two randomly chosen primes of the same size, $g$ is typically a single-digit integer and $u, v$ are of the same order as $p$, making all these probabilities negligible. The witness emitted when a primality test fails belongs to this same side: it can be constructed from $N$ alone, so extracting a factor from the witness is just as hard as factoring $N$ from scratch.

Numbers with small $u$ or $v$ can indeed be split, though they admit direct methods of their own: when $uv$ is small, one solves the quadratic equation $uv·g^2 + (u+v)·g − (N−1) = 0$; when $g$ is large, running ρ iteration on the map $x ↦ x^{N−1} + 3$ finds a collision modulo $p$ in roughly $√u$ steps.

## The Two Halves of AKS

AKS checks $(X+a)^N = X^N + a$ inside the ring $(\mathbb Z/N\mathbb Z)[X]/(X^r − 1)$. Its proof has two halves.

**The group half has already been converted.** This ring comes equipped with automorphisms $τ_j: X ↦ X^j$ that require no knowledge of $p$. Modulo $p$, the ring splits into a product of finite fields $F_{p^o}$; whenever $j ≡ p^i (mod r)$, $τ_j$ acts on each field as the $i$-th power of Frobenius. Taking $r = 5$, for $p ≡ 2, 3 (mod 5)$ we have $o = 4$, and $τ_4$ is the square of Frobenius, so

$$τ_4(x^E) = x^{E·p^2}$$

Whenever $p^2 + 1$ divides $E$, $τ_4(x^E)$ and $x^E$ agree modulo $p$, and taking the gcd of the coefficients of their difference with $N$ yields $p$. This is precisely the cyclotomic factoring method of Bach and Shallit, operating in the very same ring as AKS. For instance, take a 28-digit prime $p$ such that $p^2 + 1$ contains only primes below 4000 while $p − 1$ and $p + 1$ do not; after multiplying $p$ by a 30-digit prime, this ring comparison recovers $p$ on every base $X + 2, …, X + 5$, whereas with the same $E$ neither the p−1 nor the p+1 method finds $p$.

**The counting half cannot yield a factor.** The AKS contradiction is a cardinality contradiction: the group $G$ generated by the $X + a$ is on the one hand large, while on the other hand two exponents $N^i p^j$ must coincide modulo $r$, forcing $|G|$ not to be too large. This argument has three limitations:

- It requires the premise that all congruences hold—yet for any composite number that is not a prime power, the AKS theorem guarantees that this premise must fail. Thus on a composite number, the argument has not a single instance on which it can run.
- When the premise does hold, the conclusion is that $N$ is a power of $p$, and taking an integer root already extracts $p$; that branch is constructive from the outset.
- The counting argument uses $p$ as the second exponent; with powers of $N$ alone, the lower and upper bounds do not meet and no contradiction follows.

Factoring requires an element-level event: a specific element that is trivial at $p$ and nontrivial at $q$. A cardinality contradiction offers no such element to read off.

If one relaxes the AKS conditions (testing only a single $a$, and allowing $r$ to divide $N^2 − 1$), composite numbers can pass. For those numbers, $(X−1)^{N^o − 1} = 1$ holds at every prime factor (where $o$ is the order of $N$ modulo $r$), placing them in the exact same position as Carmichael numbers in Miller–Rabin: halving this known exponent repeatedly by powers of 2 produces a factor as soon as the moments at which the element becomes 1 fall out of sync across different prime factors. Below $2 × 10^5$ there are 55 such composite numbers, and halving in the ring splits every one of them.

## Reading Certificates in Reverse

A Pocklington certificate says: "given enough factors of $N − 1$, together with a base, one can prove that $N$ is prime." Read in reverse, a composite number also has an equally short certificate: if $p$ and $q$ are two prime factors of $N$ such that $q − 1$ does not divide $p − 1$, then at least half of all bases $a$ satisfy

$$1 < gcd(a^{p−1} − 1, N) < N$$

Thus $(a, p − 1)$ is an $O(log N)$-bit, rapidly verifiable certificate of a factor. The certificate always exists, yet constructing it is equivalent to obtaining a multiple of $p − 1$. The p−1 method searches only inside the family of concisely described exponents $lcm(1, …, B)$; elliptic curve and class-group methods switch to other groups, giving a fresh chance with each group.

Generating an elliptic curve certificate behaves the same way in reverse. Writing $4N = t^2 + |D| s^2$ first requires computing a square root of $D$ modulo $N$. When $N$ is composite, there is more than one pair of square roots, and the gcd of $N$ with the difference of two non-opposite roots is a factor; an algorithm that extracts square roots modulo $N$ for arbitrary squares factors $N$ with probability at least one half.

## One Extension of Primality Theory to Composites

After finding a factor $P$ of a Fermat number $F_n$, is the cofactor $C = F_n/P$ prime? The Pépin residue of $F_n$ has already been computed, so there is no need to recompute from scratch for $C$:

$$3^{F_n − 1} ≡ 3^{P−1} (mod C)$$

holds if and only if $C$ is a Fermat probable prime to base $3^P$, because the ratio of the two sides is $(3^P)^{C−1}$. This is Suyama's test, which uses the exact cofactor identity derived above. On the smallest known factors of $F_5$ through $F_{11}$, its verdict agrees completely with testing the cofactor directly. Its direction of extension is testing the cofactor, not finding factors.

## Open Questions

- Using all four signs $gcd(p ± 1, q ± 1)$ simultaneously for collisions: for a random product of two primes, can this cover a substantially larger fraction than using $gcd(p − 1, q − 1)$ alone?
- Can every composite number passing a single AKS congruence always be split by halving in the ring? If counterexamples to Agrawal's conjecture exist (heuristic arguments suggest infinitely many), this would be the AKS counterpart of "Carmichael numbers are factored by Miller–Rabin."
- Given that every prime factor satisfies $≡ 1 (mod M)$ with $M$ slightly smaller than $N^{1/4}$, how much time does factoring require? This is a concrete instance of the $1/4$ barrier for lattice methods, for which no polynomial-time algorithm is currently known.

## References

- M. Agrawal, N. Kayal, N. Saxena, PRIMES is in P, *Ann. of Math.* 160 (2004), 781–793. [Journal page](https://annals.math.princeton.edu/2004/160-2/p12)
- E. Bach, J. Shallit, Factoring with cyclotomic polynomials, *Math. Comp.* 52 (1989), 201–219. [AMS](https://www.ams.org/mcom/1989-52-185/S0025-5718-1989-0947467-1/)
- J. M. Pollard, Theorems on factorization and primality testing, *Proc. Cambridge Philos. Soc.* 76 (1974); H. C. Williams, A p+1 method of factoring, *Math. Comp.* 39 (1982).
- H. W. Lenstra, Jr., Factoring integers with elliptic curves, *Ann. of Math.* 126 (1987); S. Goldwasser, J. Kilian, Almost all primes can be quickly certified, STOC 1986.
- G. L. Miller, Riemann's hypothesis and tests for primality, *J. Comput. System Sci.* 13 (1976); M. O. Rabin, Digitalized signatures and public-key functions as intractable as factorization, MIT/LCS/TR-212 (1979).
- C. P. Schnorr, H. W. Lenstra, Jr., A Monte Carlo factoring algorithm with linear storage, *Math. Comp.* 43 (1984), 289–311; H. W. Lenstra, Jr., C. Pomerance, A rigorous time bound for factoring integers, *J. Amer. Math. Soc.* 5 (1992). [AMS](https://www.ams.org/jams/1992-05-03/S0894-0347-1992-1137100-0/)
- L. Monier, Evaluation and comparison of two efficient probabilistic primality testing algorithms, *Theoret. Comput. Sci.* 12 (1980), 97–108.
- J. McKee, R. G. E. Pinch, Further attacks on server-aided RSA cryptosystems, 1998 (unpublished); M. J. Hinek, On the security of some variants of RSA, Ph.D. thesis, University of Waterloo, 2007, §6.3. [PDF](https://uwspace.uwaterloo.ca/bitstream/10012/2988/1/mjhinek_PhD_thesis_2007.pdf)
- H. W. Lenstra, Jr., C. Pomerance, Remarks on Agrawal's conjecture. [AIM](https://aimath.org/WWN/primesinp/articles/html/50a)
- R. Crandall, E. Mayer, J. Papadopoulos, The twenty-fourth Fermat number is composite, *Math. Comp.* 72 (2003) (use of Suyama's test). [PDF](https://www.reed.edu/physics/faculty/crandall/papers/F24.pdf)
- D. Coppersmith, N. Howgrave-Graham, S. V. Nagaraj, Divisors in residue classes, constructively, *Math. Comp.* 77 (2008). [AMS](https://www.ams.org/journals/mcom/2008-77-261/S0025-5718-07-02007-8)
