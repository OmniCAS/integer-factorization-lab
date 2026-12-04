# The Integer Factorization Problem

Given an integer $N ≥ 2$, find primes $p_1 < p_2 < … < p_k$ and positive integers $e_1, …, e_k$ such that

$$N = p_1^{e_1} · p_2^{e_2} ⋯ p_k^{e_k}$$

By the fundamental theorem of arithmetic, this representation exists and is unique. Multiplication is easy; reversing it is hard: multiplying two 125-digit primes takes less than a millisecond, whereas recovering them from their product in 2020 required roughly 2,700 core-years. This book explains how factorization is done, how large it can reach, and why larger numbers remain out of reach.

## Three Distinct Questions

About a number $N$, one can ask three questions whose difficulties differ enormously.

1. **Is $N$ prime?** Only a yes-or-no answer is needed. There is a deterministic polynomial-time algorithm ([Chapter 7](#/algorithm/aks)), probabilistic tests used in practice are much faster ([Chapter 5](#/algorithm/primality)), and one can also produce a certificate that anyone can verify independently ([Chapter 6](#/algorithm/pocklington)). Saying "$N$ is composite" requires no factor: a single witness suffices.
2. **Split once.** Find a divisor $d$ with $1 < d < N$ such that $d$ divides $N$. Both $d$ and $N/d$ may still be composite.
3. **Complete factorization.** Write out all prime factors and their exponents, and prove that each factor is indeed prime.

Every factoring algorithm in this book solves the second problem. Complete factorization applies it repeatedly to the two pieces obtained, testing each piece for primality first and stopping when it is prime. Primality testing is therefore the stopping condition of factorization, not a form of factorization itself.

A factor that has passed only a probabilistic test is called a "probable prime." Writing it into the answer as a prime leaves the answer unproven.

## Answers Are Easy to Verify

Given a purported factorization, multiplying the factors back together and testing each for primality both take polynomial time. Even if a factor-finding algorithm relies on unproven assumptions—or sheer luck—the factors it returns can be verified with complete certainty. Throughout this book, the word "heuristic" refers to the running-time estimate, never to the reliability of the result.

This also locates the problem in complexity theory: the decision version of factorization lies in both NP and co-NP, and is generally not believed to be NP-complete; nobody knows whether a classical polynomial-time algorithm exists. On a quantum computer, one does ([Chapter 29](#/algorithm/shor)).

## How Long Is the Input?

The input length is the bit length $n = log_2 N$, not $N$ itself. "Polynomial time" means polynomial in $n$. Trial division up to $√N$ takes $2^{n/2}$ steps, which is exponential in the input length: already at $n = 200$, that is $10^{30}$.

## Every Factor Emerges from a gcd

Almost every method ends with the same final step: constructing an integer $x$ such that $gcd(x, N)$ is neither 1 nor $N$. Let $p$ be a prime factor of $N$. There are three families of ways to construct $x$.

**First: make a quantity vanish modulo $p$ while remaining nonzero modulo the other factors.** We can only compute modulo $N$, yet every equation modulo $N$ holds simultaneously modulo $p$. If a sequence repeats earlier modulo $p$ ([Pollard ρ](#/algorithm/pollard-rho)), or a group element becomes the identity earlier modulo $p$ ([p−1](#/algorithm/pollard-p-minus-1), [p+1](#/algorithm/williams-p-plus-1), [the elliptic curve method](#/algorithm/ecm)), the corresponding difference is divisible by $p$, and taking the gcd yields $p$. The cost of methods in this family is governed by $p$.

**Second: find two numbers with congruent squares.** If $x^2 ≡ y^2 (mod N)$ while $x ≢ ±y (mod N)$, then $N$ divides $(x−y)(x+y)$ without dividing either factor alone, so $gcd(x−y, N)$ is a nontrivial divisor. [Fermat's method](#/algorithm/fermat) searches for such a pair directly; the [quadratic sieve](#/algorithm/quadratic-sieve) and [number field sieve](#/algorithm/gnfs) assemble one out of many small relations; [Shor's quantum algorithm](#/algorithm/shor) obtains one by order finding. The cost of methods in this family is governed by $N$.

**Third: exploit information beyond $N$.** When two RSA moduli share a prime, $gcd(N_1, N_2)$ exposes it immediately. A private exponent that is too small, partially leaked, or corrupted by a faulty signature each has its own dedicated attack ([Part VI](#/part/structured)).

## An Example

Take $N = 1649$. Since $√N ≈ 40.6$, examine 41 and 43:

$$41^2 − 1649 = 32 = 2^5,\quad 43^2 − 1649 = 200 = 2^3 · 5^2$$

Neither right-hand side is a square on its own, yet both contain only small primes, and their product is a square: $32 · 200 = 6400 = 80^2$. Hence

$$(41 · 43)^2 ≡ 80^2 (mod 1649)$$

Since $41 · 43 = 1763 ≡ 114$, we have $114^2 ≡ 80^2$ with $114 ≢ ±80$. Computing $gcd(114 − 80, 1649) = gcd(34, 1649) = 17$ yields $1649 = 17 · 97$.

The quadratic sieve and the number field sieve do precisely this, only on a far larger scale: they collect millions of relations whose right-hand sides factor over small primes, view each relation's exponent vector modulo 2 as a row, use linear algebra to select a subset of rows whose exponents sum to even integers, and multiply them together to produce a congruence of squares.

## How to Read This Book

[Chapter 2](#/read/difficulty) explains what governs the difficulty, and [Chapter 3](#/read/strategy) gives the order of operations once you are handed a number; after reading these two chapters, you will see where every subsequent chapter fits in the pipeline. Immediately following is the part on [Cryptography](#/part/crypto), which explains what this difficulty protects, beginning with [Factoring and Cryptography](#/read/cryptography). The next four parts—[Primality](#/part/primality), [Small Factors and Special Forms](#/part/small-factor), [Sieve Methods](#/part/sieve), and [RSA and Side Information](#/part/structured)—devote one chapter to each method; each chapter can be read independently and follows a uniform structure: core idea, mathematical derivation, pseudocode and steps, numerical walkthrough, correctness and cost, and common pitfalls. Next come [Quantum Algorithms](#/part/quantum), [Mathematical Theory and Rigorous Bounds](#/part/theory-bounds), and the research-oriented [Research Frontier and New Algorithms](#/part/research-frontier). Finally come the software tools for [Practical Computation](#/part/practice), the interactive [Lab](#/lab) where you can enter integers directly, and [Chapter 46](#/read/case-2018), a complete case study dissecting a 432-digit integer.
