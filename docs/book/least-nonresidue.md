# 确定地找二次非剩余

给定一个奇素数 $p$，找一个整数 $z$ 使 $(z/p) = −1$。随机取 $z$，每次成功的概率恰为 $1/2$，期望两次就找到。可是如果不许用随机数，至今没有无条件的多项式时间算法。这是数论算法里随机与确定之间最简单的一道缝，[第 37 章](#/read/rh-and-factoring)讲的 GRH 的作用，大半落在这里。

## 分解为什么关心它

- **开方。** 模 $p$ 开平方的 Tonelli–Shanks 算法需要一个非剩余作为输入；有了它，开方是确定性多项式时间。Rabin 证明了模 $N$ 开方与分解 $N$ 随机等价，所以开方是分解里反复出现的子程序。
- **由 $λ(N)$ 的倍数分解。** [第 37 章](#/read/rh-and-factoring)里 Miller 的确定性归约，唯一要的就是一个使某个二次特征取 $−1$ 的小整数。
- **它是最小的一例。** 判素的强见证、类群的生成元，在 GRH 下的界都由同一个估计给出；非剩余是其中最干净的情形，能看清每个结论的来源。

## 已知的界

记 $n(p)$ 为模 $p$ 的最小正二次非剩余。它总是素数：若 $n(p) = ab$，$1 < a, b < n(p)$，则 $a, b$ 都是剩余，乘积也是。

| 结论 | 假设 | 出处 |
|---|---|---|
| $n(p) ≤ p^{1/(2\sqrt e) + ε}$ | 无 | Vinogradov 1927，加 Pólya–Vinogradov 不等式 |
| $n(p) ≤ p^{1/(4\sqrt e) + ε} ≈ p^{0.152}$ | 无 | Burgess 1957，加 Vinogradov 的技巧 |
| $n(p) < (\ln p)^2$ | GRH | Lamzouri、Li、Soundararajan 2015；常数 2 的版本是 Ankeny 与 Bach |
| $n(p) > c \ln p$ 对无穷多个 $p$ | 无 | Fridlender、Salié 1949 |
| $n(p) > c \ln p \ln\ln\ln p$ 对无穷多个 $p$ | 无 | Graham、Ringrose 1990 |
| $n(p) > c \ln p \ln\ln p$ 对无穷多个 $p$ | GRH | Montgomery 1971 |

上下界之间的空隙，在 GRH 下只差 $\ln p / \ln\ln p$ 倍；不假设 GRH，上界是 $p$ 的幂。

## Vinogradov 的技巧

这是无条件上界的全部想法，证明很短。

**命题。** 对每个 $ε > 0$，当 $p$ 足够大时 $n(p) ≤ p^{1/(2\sqrt e) + ε}$。

*证明。* 记 $χ(n) = (n/p)$，设 $χ(n) = 1$ 对所有 $n ≤ y$ 成立。取 $x$ 满足 $y < x ≤ y^2$ 且 $x < p$，写 $y = x^{1/u}$，$1 < u ≤ 2$。

对 $n ≤ x$：若 $n$ 的素因子都不超过 $y$，则 $χ(n) = 1$。否则 $n$ 恰有一个素因子 $q > y$（两个就超过 $y^2 ≥ x$），$n = qm$，$m < y$，于是 $χ(n) = χ(q)$，至少不小于 $−1$。这样的 $n$ 共有

$$\sum_{y < q ≤ x} \lfloor x/q \rfloor = x \ln u + o(x)$$

个（Mertens 定理）。所以

$$\sum_{n ≤ x} χ(n) ≥ (x − x\ln u) − x\ln u − o(x) = x(1 − 2\ln u) − o(x).$$

另一方面，Pólya–Vinogradov 不等式给出 $|\sum_{n≤x} χ(n)| ≤ \sqrt p \ln p$。取 $x = \sqrt p (\ln p)^2$，右边是 $o(x)$，于是 $1 − 2\ln u ≤ o(1)$，即 $u ≥ \sqrt e − o(1)$，$y ≤ x^{1/\sqrt e + o(1)} = p^{1/(2\sqrt e) + o(1)}$。$\square$

Burgess 的估计把“特征和有非平凡的消去”推进到 $x ≥ p^{1/4 + ε}$ 的区间，同样的论证给出 $p^{1/(4\sqrt e) + ε}$。六十多年里这个指数没有改进。

GRH 的证明完全是另一种：它不靠“光滑数都是剩余”，而是用显式公式直接说明素数上的特征和在 $x ≈ (\ln p)^2$ 时就必须有消去，证明梗概在[第 37 章](#/read/rh-and-factoring)。

## 确定性算法的现状

依次试 $z = 2, 3, 5, 7, …$（只需试素数），每次用 Euler 判别法计算 $z^{(p−1)/2} \bmod p$。所需次数就是 $n(p)$ 以内的素数个数。

| 情形 | 时间 |
|---|---|
| 假设 GRH | 多项式，约 $(\ln p)^2 / \ln\ln p$ 次模幂 |
| 无条件，依次试 | $p^{1/(4\sqrt e) + ε}$ 次，指数时间 |
| 无条件，2026 年的声明 | $\exp(O(\sqrt{\ln p} \ln\ln p))$，亚指数（[第 35 章](#/algorithm/cogentic-deterministic)） |

对一部分素数不必搜索：$p ≡ 3 \pmod 4$ 时 $−1$ 就是非剩余；$p ≡ 5 \pmod 8$ 时 $2$ 是非剩余。难的是 $p ≡ 1 \pmod 8$，此时 $−1$ 与 $2$ 都是剩余。

2026 年的论文没有改进 $n(p)$ 本身的上界：它构造的非剩余不一定是最小的，算法也不是依次搜索。按它的摘要，它把二次特征沿模平方根同态拉回到一组二次域及其双二次合成域里，借助这些域的单位和小主理想，最后与一个二次域上的 Burgess 型矩估计矛盾。论文没有经过评议。如果成立，确定性找非剩余与 GRH 下的结论之间就只差“亚指数”与“多项式”。

## 实验：最小非剩余的纪录

对 $10^8$ 以内全部 5761454 个奇素数计算 $n(p)$，下表节选了若干刷新纪录的里程碑素数（从 $p = 3$ 的 $n(3) = 2$ 起，中间如 $479 \to 13$、$1559 \to 17$、$5711 \to 19$、$10559 \to 23$、$31391 \to 31$ 等记录略去未逐行展开）。

| $p$ | $n(p)$ | $n(p)/\ln p$ | $n(p)/(\ln p \ln\ln p)$ | $n(p)/(\ln p)^2$ |
|---|---|---|---|---|
| 311 | 11 | 1.92 | 1.10 | 0.334 |
| 18191 | 29 | 2.96 | 1.29 | 0.301 |
| 366791 | 43 | 3.36 | 1.32 | 0.262 |
| 3818929 | 47 | 3.10 | 1.14 | 0.205 |
| 22000801 | 59 | 3.49 | 1.23 | 0.206 |
| 48473881 | 67 | 3.79 | 1.32 | 0.214 |

$n(p)/(\ln p \ln\ln p)$ 稳定在 1 到 1.3 之间，与 GRH 下 Montgomery 的下界和通常猜测的真实增长 $\ln p \ln\ln p$ 一致；$n(p)/(\ln p)^2$ 在下降，GRH 的上界留有余量。$10^8$ 以内没有一个素数需要试到 70。

以上统计由本机独立 Python 筛法脚本计算（约 3 秒），采用精确欧拉判别法逐素数复核。

## 出处

- D. A. Burgess, The distribution of quadratic residues and non-residues, *Mathematika* 4 (1957), 106–112。
- E. Bach, Explicit bounds for primality testing and related problems, *Math. Comp.* 55 (1990), 355–380。[AMS](https://www.ams.org/journals/mcom/1990-55-191/S0025-5718-1990-1023756-8)
- Y. Lamzouri, X. Li, K. Soundararajan, Conditional bounds for the least quadratic non-residue and related problems, *Math. Comp.* 84 (2015), 2391–2412。[AMS](https://www.ams.org/journals/mcom/2015-84-295/S0025-5718-2015-02925-1)
- E. Carneiro, M. Milinovich, K. Soundararajan, Fourier optimization, the least quadratic non-residue, and the least prime in an arithmetic progression。[arXiv:2404.08380](https://arxiv.org/abs/2404.08380)：GRH 下渐近常数约 0.76。
- S. W. Graham, C. J. Ringrose, Lower bounds for least quadratic non-residues, in *Analytic Number Theory* (Allerton Park, 1989), Progr. Math. 85, Birkhäuser, 1990, 269–309。
- H. L. Montgomery, *Topics in Multiplicative Number Theory*, Lecture Notes in Math. 227, Springer, 1971。
- R. J. Burthe Jr., Upper bounds for least witnesses and generating sets, *Acta Arith.* 80 (1997), 311–326，引言综述了上面的下界。[PDF](http://matwbn.icm.edu.pl/ksiazki/aa/aa80/aa8042.pdf)
- Cogentic，Unconditional deterministic subexponential integer factoring and quadratic nonresidue construction，[google-research 提交 3f540f4](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers/deterministic_factoring_l34)。
