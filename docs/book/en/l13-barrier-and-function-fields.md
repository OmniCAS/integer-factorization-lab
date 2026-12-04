# Why Classical Algorithms Are Stuck at $L[1/3]$: Barrier Analysis and the Function-Field Contrast

Around 1990, the Number Field Sieve reduced the heuristic complexity of general integer factorization from the Quadratic Sieve's $L_N[1/2, 1]$ to $L_N[1/3, 1.923]$. Over the more than thirty years since—regardless of hardware moving from single-core CPUs to GPU clusters, advances in polynomial selection and filtering engineering, or even the 2026 theoretical breakthrough claiming an unconditional proof of $L_N[1/3]$—**the exponent $1/3$ has not budged at all**.

To investigate genuinely new factoring algorithms, two questions must be worked out completely: first, exactly how the exponent $1/3$ gets locked in; and second, how its twin problem—**discrete logarithms over finite fields of small characteristic**—which was likewise stuck at $L[1/3]$, collapsed in 2013–2014 to quasi-polynomial time $L[0]$: what broke the wall there, and why does that mechanism fail to carry over to the integers?

## I. How $L[1/3]$ Is Locked In by a Three-Way Balance

In [the General Number Field Sieve (GNFS)](#/algorithm/gnfs), for a given integer $N$ we choose an irreducible polynomial $f(x)$ of degree $d$ with coefficients of size roughly $N^{1/d}$ and a common modular root $m \approx N^{1/d}$, then scan coprime integer pairs $(a, b)$ with $|a|, b \le E$, requiring both sides to be simultaneously $B$-smooth:

- The rational side has magnitude $|a − bm| \approx E \cdot N^{1/d}$;
- The algebraic homogeneous norm has magnitude $|b^d f(a/b)| \approx E^d \cdot N^{1/d}$.

The product of the two sides is of order

$$P(a, b) \approx E^{d+1} \cdot N^{2/d}$$

(even with better balanced polynomial coefficients, the leading order remains the same). Writing $\ln N = L$, to keep the norm product as small as possible we place both $E$ and $B$ on the same subexponential scale $\exp(c \cdot L^α (\ln L)^{1−α})$ and let the polynomial degree $d$ grow with $L$.

An **unavoidable tug-of-war** immediately emerges:

1. **Shrinking the norm demands a large $d$.** The factor $N^{2/d} = \exp(2 L / d)$ decreases as $d$ grows, but at the cost of inflating $E^d = \exp(d \cdot \ln E)$. Balancing $N^{2/d}$ against $E^d$ forces

   $$d \sim \sqrt{\frac{2 L}{\ln E}},$$

   at which point the log-norm satisfies $\ln P \sim \sqrt{L \cdot \ln E}$.
2. **Norm size dictates smoothness probability, which in turn locks $E$ and $B$.** Set $B = E$ (ignoring constant factors, so that the factor-base size matches the number of smooth relations required). By the Canfield–Erdős–Pomerance estimate ([smooth numbers](#/read/smooth-numbers)), the probability that a norm $P$ is $B$-smooth is approximately $u^{−u}$, where

   $$u = \frac{\ln P}{\ln B} \sim \frac{\sqrt{L \cdot \ln B}}{\ln B} = \sqrt{\frac{L}{\ln B}}.$$

   Collecting roughly $B$ relations therefore costs about $B \cdot u^u$. Balancing the exponents on both sides—$\ln B \sim u \ln u \sim \sqrt{L / \ln B} \cdot \ln L$—yields

   $$(\ln B)^{3/2} \sim L^{1/2} \ln L \quad ⟹ \quad \ln B \sim L^{1/3} (\ln L)^{2/3}.$$

Substituting $\ln B$ back fixes three quantities simultaneously:

- **Optimal polynomial degree:** $d \sim (3 \ln N / \ln\ln N)^{1/3}$;
- **Size of norms tested for smoothness:** $P \sim L_N[2/3]$;
- **Total work:** $T \sim L_N[1/3, (64/9)^{1/3}] \approx L_N[1/3, 1.923]$ (in the Special Number Field Sieve, polynomial coefficients are $O(1)$ rather than $N^{1/d}$, eliminating one factor of $N^{1/d}$ and lowering the constant from $(64/9)^{1/3}$ to $(32/9)^{1/3} \approx 1.526$, yet the tug-of-war between $E^d$ and $N^{1/d}$ remains, leaving the exponent at $1/3$).

This derivation lays a stark fact on the table:

- **GPU acceleration, cache tuning, multi-threaded filtering, and improved polynomial scoring (such as Murphy's $E$)** only touch constant factors or lower-order terms; even a $100×$ speedup cannot alter the $d \sim L^{1/3}$ balance;
- **Even [Cogentic's unconditional randomized theorem](#/algorithm/cogentic-randomized) of 2026** turns heuristic smoothness assumptions into an unconditional proof while retaining the Number Field Sieve as its algebraic vehicle, so the exponent remains $1/3$;
- To lower the exponent from $1/3$ to, say, $1/4$ or $0$, **an algorithm must escape the paradigm of "compressing norms with a fixed degree $d$ and gambling on one-shot $B$-smoothness"**—that is, it must either find a representation whose tested objects are much smaller than $L_N[2/3]$, or decompose high-degree elements recursively and cheaply into smaller ones instead of hoping for a single lucky smooth hit.

## II. Mirror Comparison: How Small-Characteristic Finite-Field DLP Broke Through $L[1/3]$

In computational number theory, integer factorization has a structurally parallel "mirror problem": the discrete logarithm problem (DLP) in the multiplicative group $\mathbb F_{q^n}^×$ of a finite field.

For decades, the two problems shared a parallel algorithmic history: ordinary integers correspond to the polynomial ring $\mathbb F_q[t]$, primes correspond to irreducible polynomials, and bit length $\ln N$ corresponds to extension degree $n \ln q$. After the 1990s, the Function Field Sieve (FFS) likewise brought small-characteristic finite-field DLP down to $L_Q[1/3]$ (with $Q = q^n$), and both sides appeared to hit the exact same wall.

Then, in 2013–2014, the landscape changed dramatically: Joux first lowered the complexity to $L_Q[1/4 + o(1)]$, followed rapidly by Barbulescu, Gaudry, Joux, and Thomé (BGJT 2014) as well as Granger, Kleinjung, and Zumbrägel, who showed (heuristically) that small-characteristic finite-field DLP admits a **quasi-polynomial-time algorithm**:

$$Q^{o(1)} = \exp\big(O((\ln Q)^{o(1)})\big) = n^{O(\ln n)},$$

and in November 2026 Cogentic's third paper further claimed an unconditional bound of $\exp((2 + o(1))(\ln n)^2 / \ln\ln\ln n)$ ([the formalization chapter](#/read/formalization)).

**What weapon tore down the $L[1/3]$ wall there?** At bottom, a single tool absent from the ring of integers—the **Frobenius endomorphism**.

In a finite field $\mathbb F_{q^n}$ of characteristic $p$ (or over base field $\mathbb F_q$), the map $x ↦ x^q$ is a field automorphism enjoying exact additive linearity:

$$(A + B)^q = A^q + B^q.$$

Representing $\mathbb F_{q^n}$ as $\mathbb F_q[t]/(I(t))$, one chooses a special field representation satisfying $t^q = h_0(t)/h_1(t)$ (a low-degree rational function) and considers the completely split product over all linear shifts:

$$\prod_{c \in \mathbb F_q} (X + c) = X^q − X.$$

Substituting a low-degree polynomial combination $X = a(t) + b(t)$ and invoking Frobenius linearity $(a + b)^q = a^q + b^q$ causes the right-hand side to collapse automatically to a low-degree polynomial, while the left-hand side splits by construction into $q$ linear factors! Consequently:

1. **Relation generation no longer relies on blind smoothness sieving; algebraic identities directly "manufacture" batches of completely split relations**;
2. **Recursive descent becomes polynomial-cost per step:** given any higher-degree irreducible polynomial $P(t)$ of degree $D$, bilinear/Frobenius relations express it as a product of polynomials of degree at most $D/2$. Only $O(\ln D)$ levels of recursion suffice to descend all the way down to the degree-1 factor base, completely bypassing the subexponential $u^{−u}$ penalty and crashing through $L[1/3]$ into $n^{O(\ln n)}$.

## III. Why This Mechanism Cannot Be Ported to the Integers

Translating the mechanism above line by line back to the integer ring $\mathbb Z$ immediately exposes the obstacles:

| Property | Small-characteristic polynomial ring $\mathbb F_q[t]$ | Integer ring $\mathbb Z$ | Algorithmic consequence |
|---|---|---|---|
| Basic object | Polynomial of degree $n$ | $n$-bit binary / base-$m$ integer | Both superficially have "length $n$" |
| Addition & multiplication | Coefficients operate independently by degree, **with no carries** | Overflowing the base inevitably creates **carries** | Integers lack a true "coefficient ring" and low-degree subspaces |
| Linear endomorphism | Frobenius $(A+B)^q = A^q + B^q$ | **No** nontrivial ring endomorphism exists | Cannot split $(a+b)^q$ into sums of low-digit terms |
| Norm / degree metric | $\deg(A + B) \le max(\deg A, \deg B)$ (non-Archimedean) | $|A + B|$ satisfies the triangle inequality (Archimedean) | Integer addition inflates heights, making recursive degree descent hard to control |

Put more bluntly: **the base-$m$ expansion $N = \sum c_i m^i$ in the Number Field Sieve merely "disguises" an integer as a degree-$d$ polynomial**. That disguise holds only once—under addition and multiplication in $\mathbb Z/N\mathbb Z$, carries immediately destroy the small height of base-$m$ digits; there is neither a Frobenius map to flatten high-degree elements linearly nor a systematic BGJT-style identity whose left-hand side splits completely while its right-hand side retains small height.

Notably, **discrete logarithms in large-characteristic prime fields $\mathbb F_p^×$** (which likewise lack small-characteristic extension-field Frobenius leverage) remain stuck at $L_p[1/3, 1.923]$ to this day. This reinforces the conclusion that the true watershed is not "factoring versus discrete logarithms," but **whether a structure provides a scale-crossing, degree-reducing additive endomorphism**.

## IV. Historical Attempts to Push Against the $L[1/3]$ Wall

Even though breaking $1/3$ is extraordinarily hard, several historical approaches to the wall remain instructive:

1. **Multi-field sharing and batch amortization (Coppersmith 1993; [Fan Factories](#/algorithm/fan-factories)).** Since a single degree-$d$ polynomial for $N$ is constrained by $N^{1/d}$, can one precompute a massive library of smooth relations across **multiple number fields** so that each new target $N_i$ of the same bit length requires only descent? This does reduce the marginal constant from $1.923$ to $1.7929$, but precomputation still costs $L_N[1/3, 1.923]$ and demands on the order of $2^{75}$ storage entries at 1024 bits; the exponent remains $1/3$.
2. **Replacing classical sieving with lattices / CVP ([Schnorr's lattice sieve and tensor networks](#/algorithm/tensor-network-sieve)).** This seeks to hit smooth pairs directly by finding short vectors in logarithmic lattices, avoiding the enumeration overhead of 2D lattice sieving. Independent reproductions (Ducas 2021; Google 2023), however, show that short vectors produced by Schnorr's lattice lack sufficient relation density and rank to replace sieving at scale—the bottleneck lies in the smoothness distribution induced by the lattice construction itself, not merely in the CVP solver.
3. **Higher-dimensional sieving and multi-polynomial selection.** Extending 2D $(a, b)$-sieving in the Number Field Sieve to three or more dimensions (such as elements $a + bα + cα^2$) can modestly shrink norms or improve constants for special structures (such as the Tower Number Field Sieve, TNFS, for medium-characteristic discrete logarithms), yet for general integer factorization the balance between algebraic norms of 3D elements and the smoothness bound still returns to $L_N[1/3]$.

## V. Lessons for Researching New Algorithms

Once the $L[1/3]$ wall is clearly understood, any candidate new algorithm can be put through three quick sanity checks:

- **If it stays inside the "sieve relations + GF(2) elimination" framework:** unless it constructs a genuinely new algebraic representation whose tested norms fall below $L_N[2/3]$ (or finds a recursive descent mechanism that avoids one-shot smoothness), the work will remain in $L_N[1/3]$; within this regime, worthwhile goals are **lowering constants, improving polynomial selection, and narrowing the gap between unconditional theorems and heuristic constants**.
- **If it aims to bypass smooth numbers and sieving:** every historical non-sieve breakthrough has exploited a different geometric or group structure—for instance, [Harvey–Hittmeir](#/algorithm/harvey-hittmeir) breaks $N^{1/4}$ via 2D lattices plus geometric-series multipoint evaluation, [Cogentic's deterministic paper](#/algorithm/cogentic-deterministic) avoids random search using quadratic-field units and Walsh–Hadamard positivity, and [Shor](#/algorithm/shor) and [Regev](#/algorithm/regev) use quantum interference to extract periods and dual lattices directly.
- **Avoid falling into "pseudo-breakthrough" traps:** any proposal claiming a polynomial trend fitted on 60–130-bit instances without explaining how it bypasses the $u^{−u}$ smoothness penalty or the absence of Frobenius should first be scrutinized mathematically to see whether exponential cost has simply been hidden in precomputation, lattice dimension, or failure-retry rates.

For concrete research directions that can be pursued today around these real gaps, see [the next chapter](#/read/research-frontier-and-roadmap).

## Sources

- A. K. Lenstra, H. W. Lenstra, Jr. (eds.), *The Development of the Number Field Sieve*, Lecture Notes in Math. 1554, Springer, 1993.
- C. Pomerance, A tale of two sieves, *Notices Amer. Math. Soc.* 43 (1996), 1473–1485 (classic survey of the $L[1/2]$-to-$L[1/3]$ balancing mechanism).
- A. Joux, A new index calculus algorithm with complexity $L(1/4 + o(1))$ in small characteristic, SAC 2013. [ePrint 2013/095](https://eprint.iacr.org/2013/095)
- R. Barbulescu, P. Gaudry, A. Joux, E. Thomé, A heuristic quasi-polynomial algorithm for discrete logarithm in finite fields of small characteristic, EUROCRYPT 2014. [arXiv:1306.4244](https://arxiv.org/abs/1306.4244)
- T. Kleinjung, B. Wesolowski, Discrete logarithms in quasi-polynomial time in finite fields of fixed characteristic, *J. Amer. Math. Soc.* 35 (2022), 581–624. [arXiv:1908.05987](https://arxiv.org/abs/1908.05987)
- D. Coppersmith, Modifications to the number field sieve, *J. Cryptology* 6 (1993), 169–180 (the original Factorization Factory concept).
- L. Ducas, Testing Schnorr's factoring claim, 2021; G. H. Low et al., reproduction and analysis of Schnorr plus QAOA, 2023. [arXiv:2307.09651](https://arxiv.org/abs/2307.09651)
