# Focused Explorations: Cogentic Constant Breakdown and Lattice-Shift Sublattice Search

[The previous chapter](#/read/research-frontier-and-roadmap) lists research directions. Here we examine two reproducible models: a floating-point search under selected Cogentic parameter constraints, and an exact rational row-weight model for Coppersmith/Herrmann–May shifts. They locate candidate bottlenecks; neither replaces a full proof or actual root recovery. The audit on 2026-12-04 corrects search coverage and overstrong claims.

All computations for both explorations are implemented as dependency-free Python modules ([cogentic_param_audit.py](../../algorithms/cogentic_param_audit.py) and [coppersmith_explorer.py](../../algorithms/coppersmith_explorer.py)) and included in the repository unit test suite ([test_research_explorations.py](../../tests/test_research_explorations.py)), allowing readers to re-run and verify every number directly.

---

## Exploration 1: Dissecting the Origin of Cogentic's $L_N[1/3, 105]$ Constant and Tightening the Bound

The [unconditional randomized $L[1/3]$ paper](#/algorithm/cogentic-randomized) released in November 2026 claims a worst-case expected running time of $L_N[1/3, 105]$ and deterministic workspace $L_N[1/3, 40]$. Compared with the practical General Number Field Sieve's heuristic constant of $1.923$, the gap is more than fiftyfold. A natural theoretical question arises: **which exact step inflates this constant to $105$? Is it merely casual rounding of parameters, or an intrinsic cost of the proof architecture?**

### 1. The Three-Stage Amplification Chain Behind $105$

Inspecting Definition 2.7, Lemma 2.8, and Section 6 (Step 4, strong induction) of the paper directly shows that the entire paper's leading asymptotic term is governed by seven explicit rational parameters:

$$δ = \frac{1}{2},\quad g = 3,\quad τ = \frac{1}{3},\quad μ = 8,\quad β = 18,\quad η_0 = 2,\quad ρ = \frac{3}{4}.$$

Here the polynomial degree is $d \sim δ Υ$, the root-prime scale is $Q_0 = L_N(2/3, τ)$, the number of root primes on one side is $r_0 \sim \frac{1}{2τ} Υ$, the smoothness factor base is $B = L_N(1/3, β)$, the coefficient-box scale is $M = 3 L_N(2/3, μ)$, and the descent-ladder ratio is $ρ = 3/4$. Tracing every constraint from these parameters to the final constant $105$ reveals a crisp **three-stage amplification chain**:

1. **Stage 1: The descent ladder and box scale push the factor-base exponent $β$ up to $18$.**
   Lemma 2.8(4) requires the algebraic smoothness parameter at each node of the descent tree to satisfy $4 u_0 \le Υ(N)$, whose exact leading condition is

   $$\frac{μ + δ η_0}{β} + \frac{δ}{2 ρ^2} < 1.$$

   Substituting the paper's parameters: $δ/(2ρ^2) = \frac{1}{4} \cdot \frac{16}{9} = \frac{4}{9}$ consumes nearly half of the budget; the numerator $μ + δ η_0 = 8 + 1 = 9$ then forces

   $$β > \frac{9}{1 − 4/9} = \frac{81}{5} = 16.2.$$

   The authors round up to $β = 18$ (making the left-hand side equal to $17/18 \approx 0.9444 < 1$).
2. **Stage 2: The $1/τ$ penalty for Level-0 smooth-ratio hits drives the trial count to $c_{\mathrm{cap}} = 21.15$.**
   In each outer-loop iteration, the algorithm randomly picks $w_m = z_m^2 \bmod N$ and performs rational reconstruction $w_m \equiv ± u_m / v_m \pmod N$ (with $u_m, v_m \le \frac{1}{2}\sqrt N$), requiring $u_m$ and $v_m$ to **simultaneously** split into $r_0$ good primes lying in $(\frac{1}{2} Q_0, Q_0]$. The leading hit probability for one number is $L_N(1/3, −\frac{1}{2τ})$, so hitting both simultaneously has probability $L_N(1/3, −\frac{1}{τ})$. For $τ = 1/3$, $1/τ = 3.0$. Adding the roughly $R_{\mathrm{tot}} \sim L_N(1/3, β)$ relations needed plus finite-threshold slack gives an outer-loop trial bound of

   $$c_{\mathrm{cap}} = β + \frac{1}{τ} = 18 + 3 = 21 \quad (\text{the paper includes margin and takes } 21.15).$$
3. **Stage 3 (the true culprit): The $4.847×$ self-recursion tax from strong induction.**
   To verify unconditionally whether $u_m, v_m \le \frac{1}{2}\sqrt N$ are $Q_0$-smooth, the algorithm cannot invoke heuristic ECM; it must **recursively call `Factor` on itself to completely factor $u_m$ and $v_m$**. If the overall running-time bound is $L_N[1/3, C]$, then factoring a cofactor of size $\frac{1}{2}\sqrt N = N^{1/2}$ shrinks in cost to $L_{N^{1/2}}[1/3, C] = L_N[1/3, 2^{−1/3} C]$. Closing the strong induction requires

   $$c_{\mathrm{cap}} + 2^{−1/3} C \le C \quad ⇔ \quad C \ge c_{\mathrm{cap}} / (1 − 2^{−1/3}) \approx 4.8473 \cdot c_{\mathrm{cap}}.$$

   Plugging in $c_{\mathrm{cap}} = 21.0$ yields a leading term of $101.79$; plugging in $21.15$ with margin gives $102.52$, which the authors round to $104$ in Section 6 and pad to **$105$** for safety. By comparison, dense $\mathbb F_2$ Gaussian elimination takes only $3β = 54$ (written as $55$ in the paper), descent-tree recursion takes about $40.8$, and deterministic workspace takes about $2β = 36$ (written as $38 \to 40$). **The true bottleneck of the entire algorithm is neither linear algebra nor the descent tree, but this nearly fivefold Level-0 self-recursion multiplier.**

```figure cogentic-constant-breakdown
```

### 2. How Low Can the Constant Go While Preserving All Safety Margins?

We encoded six selected leading asymptotic constraints relied upon in Definition 2.7, Lemma 2.8(2)–(4), and Lemma 4.6 into [cogentic_param_audit.py](../../algorithms/cogentic_param_audit.py):

- Ladder coverage: $δ g \ge 1.05 > 1$ (original value $1.50$);
- Discrete Laplace box margin: $μ − 1 − g \ge 3.90$ (original value $4.00$);
- Path telescoping sum: $τ / (2(1 − ρ^2)) \le 0.40$ (original value $0.381$);
- Node smoothness parameter: $u_{0,\mathrm{alg}} = (μ + δ η_0)/β + δ/(2ρ^2) \le 0.96$ (original value $0.944$);
- Descent-tree cofactor bound: $δ τ / 2 \le 0.10$ (original value $0.083$);
- Bad-conductor separation: $β/2 − η_0 \ge 4.20 = \ln H_0 / Λ_{1/3}$ (ensuring $E_q \le q / H_0$).

Jointly optimizing $(δ, g, μ, ρ, τ, β)$ over a grid while maintaining all six margins immediately exposes a counterintuitive lever: **lowering the polynomial degree coefficient $δ$**. The original paper sets $δ = 0.50$, pushing $δ g = 1.50$ far above $1$ while letting $δ/(2ρ^2)$ swallow 44.4% of the smoothness budget and nearly doubling $β$. Reducing $δ$ to $0.29$ and nudging $g$ modestly up to $3.62$ collapses $β$ directly from $18$ down to $12.72$:

| Configuration | $δ$ | $g$ | $μ$ | $ρ$ | $τ$ | $β$ | $c_{\mathrm{cap}}$ | Self-recursion leading term $C$ | Dense elimination $3β$ | Space leading term $2β$ |
|---|---|---|---|---|---|---|---|---|---|---|
| Paper's original parameters (Definition 2.7) | 0.50 | 3.00 | 8.00 | 0.75 | 0.333 | 18.00 | 21.00 | **101.79** (rounded to 105) | 54.00 | 36.00 (rounded to 40) |
| Tuning only $β, τ$ (others fixed) | 0.50 | 3.00 | 8.00 | 0.75 | 0.350 | 16.25 | 19.11 | **92.62** | 48.75 | 32.50 |
| Margin-preserving joint retuning | **0.29** | 3.62 | 8.52 | 0.77 | 0.326 | **12.72** | **15.79** | **76.54** | 38.16 | **25.44** |

Asking about the structural limit goes even further: suppose a future method reduces the Level-0 recursive cofactor scale from $N^{1/2}$ to $N^{1/k}$. Then the recursion amplification factor $1/(1 − k^{−1/3})$ drops rapidly with $k$:

| Level-0 recursion scale $N^{1/k}$ | Amplification factor $(1 − k^{−1/3})^{−1}$ | Self-recursion with original $c_{\mathrm{cap}} = 21.0$ | Self-recursion with retuned $c_{\mathrm{cap}} = 15.79$ | Dominant bottleneck at this scale |
|---|---|---|---|---|
| $k = 2$ (current rational reconstruction) | 4.847 | 101.79 | 76.54 | Level-0 self-recursion |
| $k = 3$ | 3.261 | 68.49 | 51.50 | Level-0 self-recursion |
| $k = 4$ | 2.702 | 56.75 | 42.67 | Approaches dense elimination (orig. $54$ / tuned $38.2$) |
| $k = 8$ | 2.000 | 42.00 | 31.58 | **Dense Gaussian elimination overtakes as #1 bottleneck** |

**Evidence boundary caveat:** The reduction $101.8 \to 76.5$ above is a floating-point model calculation under six selected parameter constraints; it identifies both the direct "lower $δ$ to drop $β$" lever and the structural source of the $4.847×$ recursion tax. Turning it into a new theorem, however, still requires re-checking every hard-coded explicit constant across §§3–5 (such as $3.80$ in Lemma 4.3, $6.9$ in Lemma 3.6, and the explicit upper bound on $(8 u_0 \ln y^*)^{u_0}$ at the end of Lemma 2.8(4)) to confirm that all remain satisfied.

---

## Exploration 2: A Determinant Model for Coppersmith / Boneh–Durfee Shift Selection

In [the small private-exponent lattice attack](#/algorithm/boneh-durfee), the key equation $e d − k φ(N) = 1$ is rewritten as the bivariate congruence $f(x, y) = x(A + y) + 1 \equiv 0 \pmod e$. Applying Herrmann–May unfolding linearization ($u = x y + 1$, setting $f = u + A x$), let $e = N^α$, $|x| < N^δ$, $|y| < N^γ$, and $U = X Y = N^{δ+γ}$.

Two classical bounds mark the history of this problem: Boneh and Durfee's basic rectangular lattice reaches only $δ < (7 − 2\sqrt 7)/6 \approx 0.2847$, whereas switching to geometrically progressive matrices that discard a subset of $y$-shifts leaps to $δ < 1 − 1/\sqrt 2 \approx 0.2929$. We set out to test two things with the cleanest possible exact program: **first, using only a minimal automated pruning rule, can a program discover this optimal sublattice by itself and reproduce the finite-dimensional transitions? Second, how far can this shift family reach for general $(α, γ)$, and why can it go no further?**

### 1. Exact Diagonal Formula and Fixed-Point Automated Pruning

Under unfolding linearization, the model assumes that the selected rows and columns have a triangular representation; the script does not construct or verify that coefficient matrix. The base-$N$ logarithm of the diagonal entry of each row $r$ is an exact linear function $A_r + B_r δ$ of $δ$:

- **$x$-shifts** $g_{k,i} = x^i f^k e^{m−k}$ ($0 \le k \le m,\; 0 \le i \le m−k$): $A_r = (m − k) α + k γ$, $B_r = k + i$;
- **$y$-shifts** $h_{k,j} = y^j f^k e^{m−k}$ ($1 \le k \le m,\; j \ge 1$): $A_r = (m − k) α + (k + j) γ$, $B_r = k$.

The determinant model drops finite LLL norm factors and compares the product of diagonal weights with the threshold below. This does not check all conditions of the Howgrave-Graham theorem. The modeled product is less than $e^{m \cdot dim}$, which is equivalent to

$$\sum_r (A_r + B_r δ) < m α \cdot dim \quad ⇔ \quad δ < \frac{m α \cdot dim − \sum_r A_r}{\sum_r B_r}.$$

This immediately yields a **necessary and sufficient criterion for single-row usefulness**: adding a $y$-shift row $r$ to the lattice raises the upper bound on $δ$ **if and only if its own diagonal entry is strictly smaller than the threshold $e^m$**, that is,

$$(m − k) α + (k + j) γ + k δ < m α \quad ⇔ \quad j < k \cdot \frac{α − δ − γ}{γ}.$$

Starting with the pure $x$-rows and repeating the score selection gives a fixed point in this diagonal-weight model. The program does not construct an integer polynomial lattice, certify that a projected submatrix preserves that lattice, or establish sufficient independent polynomial equations for elimination.

### 2. Exact Rational Transitions at Finite Degree $m$ (Standard RSA, $α = 1, γ = 1/2$)

Every entry in the table below was computed exactly in Python's `fractions.Fraction` by [coppersmith_explorer.py](../../algorithms/coppersmith_explorer.py):

| Degree $m$ | $x$-shifts only | Full rectangular $y$-shifts (dim, optimal $t$) | Auto-pruned sublattice (dim, $y$-rows) | Exact fraction (pruned) |
|---|---|---|---|---|
| 1 | 0.250000 | 0.250000 (dim 3, $t=0$) | 0.250000 (dim 3, 0 rows) | $1/4$ |
| 2 | 0.250000 | 0.250000 (dim 6, $t=0$) | 0.250000 (dim 6, 0 rows) | $1/4$ |
| **3** | 0.250000 | 0.250000 (dim 10, $t=0$) | **0.260870 (dim 11, 1 row)** | **$6/23$** |
| 4 | 0.250000 | 0.250000 (dim 15, $t=0$) | 0.265957 (dim 17, 2 rows) | $25/94$ |
| **5** | 0.250000 | 0.258824 (dim 27, $t=1$) | **0.270115 (dim 25, 4 rows)** | **$47/174$** |
| 8 | 0.250000 | 0.266304 (dim 54, $t=1$) | 0.277070 (dim 57, 12 rows) | $87/314$ |
| 12 | 0.250000 | 0.272059 (dim 117, $t=2$) | 0.281603 (dim 119, 28 rows) | $265/941$ |
| 20 | 0.250000 | 0.276786 (dim 315, $t=4$) | 0.285748 (dim 310, 79 rows) | $2594/9078$ |
| 40 | 0.250000 | 0.280556 (dim 1189, $t=8$) | **0.289170** (dim 1187, 326 rows) | approaches $1 − 1/\sqrt 2$ |

```figure coppersmith-sublattice-curve
```

Two striking finite-dimensional phenomena stand out:
- At $m = 3$, the auto-pruner retains solely the single $y$-shift row $(k=3, j=1)$, forming an **11-dimensional lattice** (matching the 11-dimensional numerical example in [the Boneh–Durfee chapter](#/algorithm/boneh-durfee) verbatim) and pushing the bound to $6/23 \approx 0.2609$; meanwhile, full rectangular $y$-shifts inflate the determinant when adding an entire column and are forced back to $t = 0$.
- At $m = 5$, the pruned sublattice achieves a **significantly higher bound ($0.2701$ vs. $0.2588$)** in a **smaller dimension (25 vs. 27)**.

### 3. Unified Closed-Form Limit and Why Monomial Shifts Cannot Cross $1 − 1/\sqrt 2$

Taking the continuum limit $m \to \infty$ of the pruning condition $0 < j \le s k$ (where $s = (α − δ − γ)/γ$) and integrating the diagonal excess $(A_r + B_r δ − m α)$ separately over the $x$-shift region and the pruned $y$-shift region gives:

- $x$-shift region integral: $\frac{m^3}{6}(γ + 2δ − α)$;
- $y$-shift region integral: $-\frac{m^3}{6}\frac{(α − δ − γ)^2}{γ}$.

Setting their sum to $0$ and simplifying cancels all extraneous terms, yielding the continuum model formula in the domain $0<γ≤α$:

$$(α − δ)^2 = α γ \quad ⟹ \quad δ^*(α, γ) = α − \sqrt{α γ}.$$

Evaluating standard, small-public-exponent, unbalanced, and multi-prime RSA (for $r$ balanced primes, $|N + 1 − φ(N)| \approx N^{1 − 1/r}$, so $γ = 1 − 1/r$), the finite-degree $m = 40$ auto-pruned output closely tracks the closed-form limit:

| Scenario | $(α, γ)$ | Rectangular shifts ($m=40$) | Auto-pruned ($m=40$) | Closed-form limit $α − \sqrt{α γ}$ |
|---|---|---|---|---|
| Standard 2-prime RSA ($e \approx N, p \approx q$) | $(1,\; 1/2)$ | 0.28056 | 0.28917 | $1 − 1/\sqrt 2 \approx$ **0.29289** |
| Smaller public exponent ($e \approx N^{0.75}, p \approx q$) | $(3/4,\; 1/2)$ | 0.13281 | 0.13564 | $3/4 − \sqrt{3/8} \approx$ **0.13763** |
| Unbalanced 2-prime RSA ($q \approx N^{0.6}$) | $(1,\; 3/5)$ | 0.21676 | 0.22229 | $1 − \sqrt{3/5} \approx$ **0.22540** |
| Balanced 3-prime RSA ($N = p_1 p_2 p_3$) | $(1,\; 2/3)$ | 0.17708 | 0.18086 | $1 − \sqrt{2/3} \approx$ **0.18350** |
| Balanced 4-prime RSA ($N = p_1 p_2 p_3 p_4$) | $(1,\; 3/4)$ | 0.12984 | 0.13196 | $1 − \sqrt{3}/2 \approx$ **0.13397** |

The calculation describes the continuum limit of the selected row-weight model. It is not an optimality theorem for all Herrmann–May sublattices or an impossibility result for attacks beyond $0.2929$. Column closure, integer-lattice preservation, LLL norm factors, and successful elimination are not checked by this script. More general shifts and root-recovery procedures require separate analysis.

---

## Audit on 2026-12-04: Search Coverage and Evidence

The old `rectangular_y_bound` claimed to search every integer $t≥0$ but stopped at $2m+2$. For $m=1,α=10,γ=1/100$, it chose $t=4$ with score $199/24$, whereas $t=30$ has the strictly larger score $30039/3200$. The corrected code exploits the unimodality of a concave quadratic numerator over a positive linear denominator: exact doubling brackets the peak and exact binary search locates it. Independent explicit-row enumeration checks the result and first-maximum tie handling.

These are determinant-model scores, not measured attack speeds or certified root bounds. Nonpositive parameters are rejected, and an exhausted fixed-point iteration budget raises instead of returning an alleged fixed point.

Linear independence of coefficient vectors also does not ensure useful algebraic relations: $h_1=x-4$ and $h_2=(x-4)^2$ have linearly independent coefficient vectors but satisfy $h_2=h_1^2$ and leave $y$ undetermined. A determinant score or a count of short LLL vectors does not close this gap. The Cogentic parameter script uses floating-point numbers, not a certified rational or interval calculation. Likewise, $101.8→76.5$ remains a candidate under six selected parameter constraints, not a new unconditional factoring theorem.

## Reproduction Commands

Both exploration scripts and the full verification test suite can be run directly from the repository root:

```sh
python3 -m algorithms.cogentic_param_audit
python3 -m algorithms.coppersmith_explorer
python3 -m unittest tests/test_research_explorations.py -v
```

## Sources

- Cogentic randomized $L_N[1/3, 105]$ paper: Definition 2.7, Lemma 2.8, Lemma 4.2, Lemma 4.6, and Section 6 Step 4, [google-research commit 3f540f4](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers/integer_factorization).
- D. Boneh, G. Durfee, Cryptanalysis of RSA with private key $d$ less than $N^{0.292}$, *IEEE Trans. Inform. Theory* 46 (2000), 1339–1349.
- M. Herrmann, A. May, Maximizing small root bounds by linearization and applications to small secret exponent RSA, PKC 2010, LNCS 6056, 53–69.
- A. Takayasu, N. Kunihiro, Better lattice constructions for solving multivariate linear equations modulo unknown divisors, ACISP 2014.
