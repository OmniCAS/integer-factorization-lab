# What to Do First with a Number

No single method is best for every integer. In practice, one runs a fixed pipeline: start with cheap checks, strip off whatever factors each stage can catch, and pass the remaining cofactor to the next stage. Whenever a piece splits off, feed each resulting piece back through the pipeline from the start.

## The Pipeline

**0. Check first for information beyond $N$.** If $N$ is an RSA modulus and you know the public exponent, other moduli, part of the key, or a faulty signature, read [Part VI](#/part/structured) first. When their hypotheses hold, those methods are vastly faster than any general-purpose factorization.

**1. Test primality and check for perfect powers.** Test $N$ with [Miller–Rabin](#/algorithm/primality); if it passes, there is nothing to factor, and if a proof is required, produce a certificate such as [Pocklington](#/algorithm/pocklington). Also check whether $N = a^k$ for some integer $k$: computing an integer $k$-th root for each $k ≤ log_2 N$ suffices ([Chapter 8](#/algorithm/trial-division)).

**2. Trial division.** Divide out all primes up to $10^6$. This takes a few milliseconds.

**3. [Pollard ρ](#/algorithm/pollard-rho).** Finds a factor $p$ in roughly $√p$ steps. Running $10^6$ to $10^7$ steps catches almost every factor up to 12–14 digits.

**4. [p−1](#/algorithm/pollard-p-minus-1) and [p+1](#/algorithm/williams-p-plus-1).** Run each once with a bound around $10^6$. They succeed only when some factor $p$ happens to have $p−1$ or $p+1$ composed exclusively of small primes, yet the cost is tiny and they occasionally pull out a very large factor immediately.

**5. [The elliptic curve method](#/algorithm/ecm), with progressively larger bounds.** This is the workhorse for 15- to 50-digit factors. At each level, run a batch of curves with bound $B_1$, and move up to the next level if nothing is found. Under its default parameters, GMP-ECM 7.0.6 gives the following expected numbers of curves (assuming a factor of that size exists):

| Factor digits | $B_1$ | Expected curves |
|---|---|---|
| 35 | $10^6$ | 1071 |
| 40 | $3 × 10^6$ | 2753 |
| 45 | $1.1 × 10^7$ | 5208 |
| 50 | $1.1 × 10^7$ | 39497 |
| 55 | $1.1 × 10^7$ | 336066 |

The time per curve grows with both the length of $N$ and $B_1$: for a 958-bit integer on a single 2018 CPU core, one curve takes about 6 seconds at $B_1 = 10^6$ and about 56 seconds at $B_1 = 1.1 × 10^7$. Completing a level without finding a factor does not prove that no factor of that size exists: the probability that one is present yet missed is still $1/e$, roughly 37%.

**6. Once no small factors remain, choose a sieve by the size of the cofactor.** Check two quick things first: whether two factors are very close ([Fermat](#/algorithm/fermat), virtually free), and whether $N$ has a special form such as $b^k ± c$ ([special number field sieve](#/algorithm/snfs)). If neither applies:

| Remaining cofactor | Method | Scale |
|---|---|---|
| Up to 100 digits | [Quadratic sieve](#/algorithm/quadratic-sieve) (SIQS) | One machine, seconds to hours |
| 100 to 180 digits | [Number field sieve](#/algorithm/gnfs) | One machine to a cluster, hours to months |
| 180 to 270 digits | Number field sieve | Public-record territory, several to thousands of core-years |
| Above 270 digits | — | No public precedent |

As a rule of thumb for how far to push ECM before switching to a sieve, one first rules out factors up to one-quarter to one-third the digit length of $N$.

**7. Prove primality and multiply back.** Prove that every remaining factor is prime, and multiply all factors together to verify against $N$. If a piece neither splits nor tests prime, report it honestly as "an unfactored composite cofactor of so many digits."

## Choosing a Method by Condition

| Known condition | Try first | When it applies |
|---|---|---|
| Has a small prime factor | ρ, then ECM | Cost grows with the factor, weakly with the length of $N$ |
| Some $p−1$ or $p+1$ has only small prime factors | p−1, p+1 | Does not hold for generic RSA primes |
| Two factors are very close | Fermat | Succeeds immediately when the gap is well below $N^{1/4}$ |
| Medium-sized unstructured composite | Quadratic sieve or NFS | Crossover around 100 digits |
| $N$ has a low-degree, small-coefficient polynomial representation | Special number field sieve | The representation must genuinely lower the norm |
| Multiple moduli may share a prime | [Batch gcd](#/algorithm/batch-gcd) | Information comes from the collection of moduli |
| Private exponent $d$ is small | [Wiener](#/algorithm/wiener), [Boneh–Durfee](#/algorithm/boneh-durfee) | $d < N^{0.25}$, or heuristically up to $N^{0.292}$ |
| Part of $p$ or $d$ is known | [Coppersmith small roots](#/algorithm/coppersmith) | Known bits meet the required threshold |
| One faulty CRT signature | [Single gcd](#/algorithm/crt-signature-gcd) | Fault occurred in only one component |

## Why This Order

Each stage is far cheaper than the next, and any factor it can catch would still cost the next stage effort to uncover. Running the cheap stages first risks only a small amount of time; skipping them can force an expensive stage to do work that could have finished in seconds.

Conversely, failure of the earlier stages is itself information. When ρ and ECM come up empty, they tell you that $N$ has no small factors—only then is it worth committing days or months of computation to a sieve. The example in [Chapter 46](#/read/case-2018) stops right at this boundary: the first five stages strip away eight factors, leaving a 289-digit cofactor that yields no further small factors yet lies beyond the reach of sieves.

## Which Programs to Use

Use GMP-ECM for stages 2 through 5, and YAFU (quadratic sieve) or CADO-NFS (number field sieve) for stage 6; see [Chapter 43](#/read/mature-tools). Numbers of up to a few dozen digits can be tried directly in the [Lab](#/lab).
