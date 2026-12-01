# 光滑数：哪些估计是定理

一个整数的素因子都不超过 $y$，就叫 $y$-光滑。几乎所有亚指数分解算法的代价，都归结为“某一类数里有多少是光滑的”。这一章把这类估计分成两种：关于“随便一个数”的，已经是定理；关于“算法实际碰到的那些数”的，大多仍是假设，而且黎曼猜想帮不上忙。

## 记号与基本估计

记 $Ψ(x, y)$ 为不超过 $x$ 的 $y$-光滑正整数个数，$u = \ln x / \ln y$。Dickman 函数 $ρ$ 由 $ρ(u) = 1$（$0 ≤ u ≤ 1$）和 $u ρ'(u) = −ρ(u − 1)$（$u > 1$）确定。

- **Dickman 1930。** 对固定的 $u$，$Ψ(x, x^{1/u}) \sim x ρ(u)$。在 $1 ≤ u ≤ 2$ 上 $ρ(u) = 1 − \ln u$。
- **Hildebrand 1986。** $Ψ(x, y) \sim x ρ(u)$ 在 $y ≥ \exp((\ln\ln x)^{5/3 + ε})$ 上一致成立。这个范围的下端与素数定理误差项的最好结果相连。
- **Canfield、Erdős、Pomerance 1983。** $Ψ(x, x^{1/u}) = x · u^{−u(1 + o(1))}$，在 $u → ∞$、$u < (1 − ε) \ln x / \ln\ln x$ 时一致成立。

分解算法的分析用的是最后一条。设 $y = L_x[1/2, a]$，则 $u = a^{−1}\sqrt{\ln x / \ln\ln x}$，$u \ln u ≈ (2a)^{−1}\sqrt{\ln x \ln\ln x}$，于是

$$Ψ(x, y)/x = L_x[1/2, −1/(2a) + o(1)].$$

一个随机的、不超过 $x$ 的数是 $L_x[1/2, a]$-光滑的概率是 $L_x[1/2, −1/(2a)]$。二次筛、Dixon 法、类群法的 $L[1/2]$ 都从这个等式来；数域筛把被检验的数压小到 $L_N[2/3]$ 的量级，同样的计算给出 $L[1/3]$。

这些都是无条件的定理。

## 黎曼猜想在哪里

**Hildebrand 1984。** RH 成立，当且仅当

$$Ψ(x, y) = x ρ(u) \exp\big(O(\ln(u + 1)/\ln y)\big)$$

在 $y ≥ 2$、$1 ≤ u ≤ y^{1/2 − ε}$ 上一致成立（对每个固定的 $ε > 0$）。条件 $u ≤ y^{1/2−ε}$ 大致就是 $y ≥ (\ln x)^{2 + ε}$。

所以 RH 只把 Dickman 渐近式的有效范围从 $y ≥ \exp((\ln\ln x)^{5/3+ε})$ 推到 $y ≥ (\ln x)^{2+ε}$，即很小的 $y$。分解算法用到的 $y$ 是 $L_x[1/2]$ 或 $L_x[1/3]$ 的量级，远在无条件范围之内。对“随便一个数有多大概率光滑”这个问题，RH 对分解没有任何增益。

## 算法实际碰到的数

难点在于，算法检验的不是随机数，而是一类特定的数。

| 算法 | 要光滑的数 | 状态 |
|---|---|---|
| Dixon 随机平方法 | 随机 $x$ 的 $x^2 \bmod N$ | 定理：$x^2 \bmod N$ 在平方剩余上均匀分布，可用上面的估计 |
| Lenstra–Pomerance 类群法（[第 32 章](#/algorithm/lenstra-pomerance)） | 类群里的随机元素 | 定理（1992），用乘子与例外零点的论证，见[第 33 章](#/read/class-group-methods) |
| [二次筛](#/algorithm/quadratic-sieve) | 一个固定多项式 $(m + t)^2 − N$ 的取值 | 假设 |
| [数域筛](#/algorithm/gnfs) | 两个固定多项式的范数 | 假设；2026 年的声明改用随机多项式绕开（[第 34 章](#/algorithm/cogentic-randomized)） |
| [椭圆曲线法](#/algorithm/ecm) | 区间 $[p + 1 − 2\sqrt p, p + 1 + 2\sqrt p]$ 里的数（群的阶） | 假设，假设 RH 也证不出 |
| [p−1 法](#/algorithm/pollard-p-minus-1) | $p − 1$ | 对单个 $p$ 无从谈起；方法的代价本来就按 $p − 1$ 的最大素因子写 |

**固定多项式的取值。** 一个固定的多项式在小整数上的取值是否像随机数一样容易光滑，现有的筛法无法回答。这与 RH 无关：它不是素数分布的问题，而是乘法结构在多项式取值上是否“随机”的问题。

**短区间。** 椭圆曲线法的分析（Lenstra 1987）需要：长度约 $4\sqrt x$ 的区间里，$\exp(\sqrt{\ln x \ln\ln x})$ 量级的光滑数所占比例与整体相当。已知的结果都只到存在性，而且光滑界大得多：

- Harman：$[x, x + \sqrt x]$ 里有 $x^{1/(4\sqrt e)}$-光滑数；
- Soundararajan 2010，**假设 RH**：对每个 $ε > 0$，$[x, x + C(ε)\sqrt x]$ 里有 $x^ε$-光滑数。更精确地，对 $y ≥ \exp(5\sqrt{\ln x \ln\ln x})$，长度 $z = B u \sqrt x / ρ(u/2)$ 的区间里至少有 $z x^{−ε}$ 个 $y$-光滑数。作者在文中说明，这仍不足以用于椭圆曲线法；
- Matomäki 与 Radziwiłł 2015：无条件地证明了 $[x, x + C(ε)\sqrt x]$ 里有 $x^ε$-光滑数。

也就是说，RH 在这个问题上给出的最好结果，后来被无条件地追平了，而椭圆曲线法真正要的那一句仍然开放。

## 实验：假设在实际中成立得多好

取 $B = 3000$，在三类数里数 $B$-光滑数的比例，与 $ρ(u)$ 比较。全部是合成数据。

| 集合 | 规模 | $u$ | 光滑比例 | 同规模的随机区间 | $ρ(u)$ |
|---|---|---|---|---|---|
| 椭圆曲线区间，$p = 1844225246797$ | 5432089 个数 | 3.53 | $1.32 × 10^{−2}$ | $1.29 × 10^{−2}$ | $1.53 × 10^{−2}$ |
| 椭圆曲线区间，$p = 1804402907039$ | 5373121 | 3.52 | $1.33 × 10^{−2}$ | $1.46 × 10^{−2}$ | $1.54 × 10^{−2}$ |
| 椭圆曲线区间，$p = 1504663723919$ | 4906589 | 3.50 | $1.40 × 10^{−2}$ | $1.47 × 10^{−2}$ | $1.62 × 10^{−2}$ |
| 椭圆曲线区间，$p = 1399186334783$ | 4731489 | 3.49 | $1.43 × 10^{−2}$ | $1.50 × 10^{−2}$ | $1.65 × 10^{−2}$ |
| 二次筛取值，$N ≈ 1.4 × 10^{20}$，$t ≤ 4 × 10^5$ | 400000 | 4.51 | $8.4 × 10^{−4}$ | $1.18 × 10^{−3}$ | $1.38 × 10^{−3}$ |

三点观察：

- 椭圆曲线区间里的光滑比例与同样大小的随机区间相差不到一成，启发式假设在这里成立得很好。
- 在这么小的 $y$ 上，$ρ(u)$ 比实际高 10% 到 20%：Hildebrand 的误差因子 $\exp(O(\ln(u+1)/\ln y))$ 在 $y = 3000$ 时并不小。这不影响渐近分析，但实际选参数时要用更精确的鞍点估计。
- 二次筛取值的比例取决于 $N$：只有满足 $(N/q) = 1$ 的素数 $q$ 能整除取值（这里是 3000 以内 430 个素数中的 213 个，加上 2），每个这样的 $q$ 贡献两个根。这个 $N$ 对小素数不利，比例低于随机数；换一个 $N$ 会高于随机数。实际程序用乘子 $k$ 把 $N$ 换成 $kN$，正是为了挑一个对小素数有利的。

脚本与输出：项目目录 `projects/12-01-rh-and-factoring` 下的 `scripts/smooth_short_intervals.py`（约 70 秒）与 `reports/smooth-short-intervals.txt`。

## 小结

| 估计 | 无条件 | 假设 RH |
|---|---|---|
| 随机数在 $L$ 量级的光滑概率 | 定理（CEP 1983） | 不需要 |
| Dickman 渐近式的范围 | $y ≥ \exp((\ln\ln x)^{5/3+ε})$ | $y ≥ (\ln x)^{2+ε}$，且与 RH 等价 |
| 固定多项式取值的光滑性 | 开放 | 开放 |
| $\sqrt x$ 长区间里的光滑数 | 存在 $x^ε$-光滑数（2015） | 同（2010）；椭圆曲线法所需的比例仍开放 |

分解里真正缺的，是最后两行；RH 对它们没有作用。

## 出处

- E. R. Canfield, P. Erdős, C. Pomerance, On a problem of Oppenheim concerning "factorisatio numerorum", *J. Number Theory* 17 (1983), 1–28。
- A. Hildebrand, Integers free of large prime factors and the Riemann hypothesis, *Mathematika* 31 (1984), 258–271。[doi](https://doi.org/10.1112/s0025579300012481)
- A. Hildebrand, On the number of positive integers ≤ x and free of prime factors > y, *J. Number Theory* 22 (1986), 289–307。
- A. Hildebrand, G. Tenenbaum, Integers without large prime factors, *J. Théor. Nombres Bordeaux* 5 (1993), 411–484。[PDF](https://jtnb.centre-mersenne.org/item/10.5802/jtnb.101.pdf)：第 1 节给出上面三条无条件结论与 RH 等价式的表述。
- H. W. Lenstra, Jr., Factoring integers with elliptic curves, *Ann. of Math.* 126 (1987), 649–673。
- K. Soundararajan, Smooth numbers in short intervals, 2010。[arXiv:1009.1591](https://arxiv.org/abs/1009.1591)
- K. Matomäki, M. Radziwiłł, Multiplicative functions in short intervals, *Ann. of Math.* 183 (2016), 1015–1056。[arXiv:1501.04585](https://arxiv.org/abs/1501.04585)
