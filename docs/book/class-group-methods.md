# 类群方法：GRH 怎样进来，又怎样被去掉

用二元二次型的类群分解整数，是 GRH 在分解里用得最实在的地方：好几个算法的运行时间，最先都只在 GRH 下得到证明。这一章按时间顺序讲这条线，说明每一步 GRH 用在哪里，以及后来怎样被去掉。

## 类群与歧型

判别式 $Δ < 0$、$Δ ≡ 0, 1 \pmod 4$ 的本原正定二次型 $ax^2 + bxy + cy^2$（$b^2 − 4ac = Δ$）在 $SL_2(\mathbb Z)$ 下的等价类，在 Gauss 复合下构成有限交换群 $Cl(Δ)$，阶 $h(Δ)$ 叫类数。每个类里恰有一个约化型：$|b| ≤ a ≤ c$，且 $|b| = a$ 或 $a = c$ 时 $b ≥ 0$。类数大约是 $\sqrt{|Δ|}$：

$$h(Δ) = \frac{\sqrt{|Δ|}}{π} L(1, χ_Δ) \quad (Δ < −4),$$

其中 $χ_Δ(p) = (Δ/p)$。

**歧型给出因子。** 阶不超过 2 的类叫歧类，其中的约化型形如 $(a, 0, c)$、$(a, a, c)$ 或 $(a, b, a)$。取 $Δ = −4N$：

- $(a, 0, c)$ 满足 $4ac = 4N$，即 $N = ac$；
- $(a, a, c)$ 满足 $a(4c − a) = 4N$；
- $(a, b, a)$ 满足 $(2a − b)(2a + b) = 4N$。

除去显然的几个（如单位元 $(1, 0, N)$，以及 $N \equiv 3 \pmod 4$ 时的 $(2, 2, (N+1)/2)$），每个歧型都给出 $N$ 的一个非平凡分解。由 Gauss 的种论，当奇无平方因子数 $N$ 有 $r$ 个不同素因子时，$Δ = −4N$ 的歧类个数是精确的：$N ≡ 1 \pmod 4$ 时为 $2^r$，$N ≡ 3 \pmod 4$ 时为 $2^{r−1}$。因此只要 $N$ 至少有两个不同素因子，就有非平凡歧类可用。

**由类数得到歧型。** 若知道 $h$（或 $Cl(Δ)$ 的方次数），写 $h = 2^k h'$，$h'$ 为奇数。取一个型 $f$，算 $g = f^{h'}$，再反复平方直到得到单位元；平方之前的最后一个 $g$ 阶为 2，是歧型。所以分解归结为求类数，或者至少求出一个元素的阶的倍数。下面几种方法的差别，在于怎样求它。

## 一条线

| 年份 | 方法 | 时间 | 假设 |
|---|---|---|---|
| 1971 | Shanks 类群法 | 确定性 $N^{1/5 + o(1)}$ | GRH |
| 1984 | Schnorr–Lenstra 随机类群法（SPAR） | 猜测 $L_N[1/2, 1]$ | 关于类数光滑性的猜想；1992 年被证明不成立 |
| 1987 | Seysen 类群关系法 | 随机 $L_N[1/2, \sqrt{5/4}]$ | GRH |
| 1988 | A. K. Lenstra 改进 | 随机 $L_N[1/2, 1]$ | GRH |
| 1992 | Lenstra–Pomerance | 随机 $L_N[1/2, 1 + o(1)]$ | 无 |
| 2021 | Harvey | 确定性 $N^{1/5 + o(1)}$ | 无（不用类群） |

**Shanks（梗概）。** 用 Euler 乘积 $\prod_{p ≤ X}(1 − χ_Δ(p)/p)^{−1}$ 近似 $L(1, χ_Δ)$，得到 $h$ 的近似值，再用小步大步法在近似值附近找出一个型的阶。GRH 保证截断误差小：取 $X = |Δ|^{1/5}$，$h$ 的不确定范围约为 $|Δ|^{2/5}$，小步大步法要 $|Δ|^{1/5}$ 步，计算乘积也要 $|Δ|^{1/5}$ 步。不假设 GRH，Euler 乘积收敛得可能慢得多，这个平衡就不成立。

**Schnorr–Lenstra。** 随机取型，赌它的阶是光滑的（类似 [p−1 法](#/algorithm/pollard-p-minus-1)赌 $p − 1$ 光滑），用一个光滑数的乘积作指数去消掉它。运行时间的估计依赖“类数像随机数一样容易光滑”。Lenstra 与 Pomerance 1992 证明，有一个相当稠密的整数序列使这个假设不成立，所以 $L_N[1/2, 1]$ 的猜测必须撤回。

**Seysen 与 A. K. Lenstra。** 取范数不超过 $B$ 的素型 $f_p$ 作因子基，收集形如 $\prod f_p^{e_p} = 1$ 的关系。只需要分解 $N$ 时，不必计算完整的类数 $h$：直接把指数向量模 2 在 $\mathbb F_2$ 上做线性代数，挑出各素型指数全为偶数的关系组合 $\prod f_p^{2 m_p} = 1$，则 $g = \prod f_p^{m_p}$ 满足 $g^2 = 1$，即歧型（在 $\mathbb Z$ 上求完整关系格并算出 $h$ 是 Hafner–McCurley 1989 的做法）。GRH 在 Seysen 与 A. K. Lenstra 的分析里用了两次：

1. 类群里有足够多“光滑”的型。这归结为在两个关键区间里，有足够多满足 $(Δ/p) = 1$ 的素数 $p$。
2. 范数不超过 $c_0 (\ln|Δ|)^2$ 的素型已经生成整个类群，所以因子基可以很小。Bach 1990 把这一条写成显式的（它与[第 38 章](#/read/least-nonresidue)的非剩余界出自同一个估计）：假设 GRH，$Cl(Δ)$ 由范数小于 $12(\ln|Δ|)^2$ 的素理想生成。

## Lenstra 与 Pomerance 怎样去掉 GRH

下面按他们论文引言的叙述。

**乘子。** 不只用一个判别式，而是同时用四个：$Δ = −dN$，$N ≡ 1 \pmod 4$ 时 $d ∈ \{3, 4, 7, 8\}$，$N ≡ 3 \pmod 4$ 时 $d ∈ \{1, 5, 8, 12\}$。条件只是 $−dN ≡ 0, 1 \pmod 4$，任意两个乘子之积不是平方数，且乘子有与 $N$ 无关的上界。

**第一处 GRH。** 对每个关键区间，四个乘子里至多有一个使区间中满足 $(−dN/p) = 1$ 的素数不够多；但哪个乘子失败依赖区间。两个区间各牺牲至多一个乘子，至少还剩两个乘子两处都好。

**第二处 GRH。** 不再用范数不超过 $c_0(\ln|Δ|)^2$ 的全部素型，而是随机取 $(\ln|Δ|)^{O(1)}$ 个素型 $f_p$，$p$ 取遍满足 $(Δ/p) = 1$、不超过 $\exp(c_4 (\ln|Δ|)^2)$ 的素数。要证明这样能生成类群，需要 (a) 这样的素数足够多，(b) 对应的素型在类群里近似均匀分布。(a) 再牺牲一个乘子解决。(b) 唯一的障碍是某些 Dirichlet $L$ 函数可能有例外零点，而乘子避不开它；论文指出，例外零点的存在反而使随机素型更容易生成整个类群。

两处合起来，至少剩一个乘子，对它的分析无条件成立，得到期望时间 $L_N[1/2, 1 + o(1)]$。

论文同时说明，这个办法看来不适用于 Hafner 与 McCurley 计算类群本身的算法（GRH 下 $L_{|Δ|}[1/2, \sqrt 2 + o(1)]$）：那里要的是某一个给定 $Δ$ 的类群，换成 $−dΔ$ 就是另一个群了。分解不在乎用哪个判别式，只要能分出 $N$；这正是乘子能用的原因。

**确定性那一支。** Shanks 的 GRH 条件 $N^{1/5}$ 在 2021 年由 Harvey 无条件地追平（[第 33 章](#/algorithm/harvey-hittmeir)），但 Harvey 的方法建立在 Hittmeir 的小步大步法上，不用类群。Shanks 类群法本身的 $N^{1/5}$ 分析仍依赖 GRH。

## 实验：生成元实际要多小

对合成的 $N = pq$，取 $Δ = −4N$，枚举约化型得到 $h$，再按素数从小到大加入奇素数 $p$ 的素型（$2$ 处的型略去），直到它们生成的子群大小等于 $h$。最后一列是用 $f^{h'}$ 反复平方得到的歧型和它给出的因子。

| $N$ | $h(−4N)$ | 生成所需的最大素数 | $12(\ln 4N)^2$ | 歧型 | 因子 |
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

九个例子里，29 以内的素型就生成了整个类群，Bach 的界都在 1800 以上。$(4934, 4934, 5715)$ 是 $(a, a, c)$ 型：$4934 · (4 · 5715 − 4934) = 4N$，$\gcd(4934, N) = 2467$。

这里求 $h$ 用的是枚举全部约化型，代价约 $|Δ|$，只适合演示；实际算法用小步大步法或关系法求它。

以上数字由独立编写的二次型复合脚本测得（复合按 Cohen《A Course in Computational Algebraic Number Theory》算法 5.4.7 实现，并对 $N ≤ 3127$ 的若干判别式核对了单位元、逆元、结合律与封闭性）。

## 出处

- D. Shanks, Class number, a theory of factorization, and genera, *Proc. Sympos. Pure Math.* 20 (1971), 415–440。
- C. P. Schnorr, H. W. Lenstra, Jr., A Monte Carlo factoring algorithm with linear storage, *Math. Comp.* 43 (1984), 289–311。
- M. Seysen, A probabilistic factorization algorithm with quadratic forms of negative discriminant, *Math. Comp.* 48 (1987), 757–780。
- A. K. Lenstra, Fast and rigorous factorization under the generalized Riemann hypothesis, *Indag. Math.* 50 (1988), 443–454。
- J. L. Hafner, K. S. McCurley, A rigorous subexponential algorithm for computation of class groups, *J. Amer. Math. Soc.* 2 (1989), 837–850。
- E. Bach, Explicit bounds for primality testing and related problems, *Math. Comp.* 55 (1990), 355–380。[AMS](https://www.ams.org/journals/mcom/1990-55-191/S0025-5718-1990-1023756-8)
- H. W. Lenstra, Jr., C. Pomerance, A rigorous time bound for factoring integers, *J. Amer. Math. Soc.* 5 (1992), 483–516。[作者存档 PDF](https://pub.math.leidenuniv.nl/~lenstrahw/PUBLICATIONS/1992c/art.pdf)：第 1 节（第 483–485 页）是上面关于 GRH 两处用法、乘子与例外零点的叙述。
- D. Harvey, An exponent one-fifth algorithm for deterministic integer factorisation, *Math. Comp.* 90 (2021), 2937–2950。[arXiv:2010.05450](https://arxiv.org/abs/2010.05450)
- L. Grenié, G. Molteni, Explicit bounds for generators of the class group, *Math. Comp.* 87 (2018)。[AMS](https://www.ams.org/journals/mcom/2018-87-313/S0025-5718-2017-03281-6)：Bach 常数的改进。
