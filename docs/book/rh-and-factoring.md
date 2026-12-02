# 黎曼猜想在分解里起什么作用

广义黎曼猜想（GRH）常以“假设 GRH，则……”的形式出现在判素与分解定理里。但它**不会让任何程序跑得更快，改变的只是我们能证明的复杂度范围**：GRH 几乎总被用在同一个窄缝里——保证存在很小的二次非剩余、强见证或类群生成元——从而把随机算法改写成确定性算法，或把类群法的运行时间补成定理。实用筛法所依赖的启发式都不在它的射程之内；而且过去三十多年里，GRH 条件下的分解上界大多已被无条件地追平。

## 为什么不能变快

GRH 是一个或真或假的命题。一个程序在某个输入上跑多久，由数学事实决定，不由我们是否假设 GRH 决定；假设它，只是让我们能证明程序跑得不比某个界慢。分解的结果又是可以核对的：找到的因子乘回去就知道对不对。所以 GRH 不影响分解结果的正确性，也不改变实际的运行时间。

它能起作用的渠道只有三条：证明运行时间的上界；把“随机取一个数”换成“依次试几个很小的数”，从而去掉随机性；以及启发新的算法设计。下面各节都属于前两条。

## 一处核心估计

GRH 在这一领域里几乎总是以同一个形式出现。

**定理（Ankeny 1952；常数由 Bach 1990 给出）。** 假设 Dirichlet $L$ 函数的广义黎曼猜想成立。则对每个 $m ≥ 2$，$(\mathbb Z/m\mathbb Z)^×$ 的每个真子群都至少漏掉一个小于 $2(\ln m)^2$ 的正整数。

*证明梗概。* 真子群 $H$ 包含在某个非主特征 $χ$ 的核里。设所有小于 $x$、与 $m$ 互素的正整数都在核里，即 $χ(n) = 1$。比较两个和

$$S(ψ) = \sum_{n<x} Λ(n) ψ(n) (x - n)$$

其中 $ψ$ 取 $χ$ 与主特征 $χ_0$。按假设，两者只在 $\gcd(n, m) > 1$ 的项上不同，相差 $O(x \ln m)$。由显式公式，$S(χ_0) = x^2/2 + O(x \ln m)$；而 $S(χ)$ 等于对 $L(s, χ)$ 的零点 $ρ$ 求和 $−\sum_ρ x^{ρ+1}/(ρ(ρ+1))$ 加上 $O(x \ln m)$。GRH 说每个 $ρ$ 的实部是 $1/2$，又 $\sum_ρ 1/|ρ(ρ+1)| ≪ \ln m$，所以 $S(χ) = O(x^{3/2} \ln m)$。于是 $x^2 ≪ x^{3/2} \ln m$，即 $x ≪ (\ln m)^2$。Bach 把常数算到 2。

不假设 GRH，最好的结论要弱得多。对素数 $p$，最小的二次非剩余不超过 $p^{1/(4\sqrt e) + ε} ≈ p^{0.152}$（Burgess 的特征和估计加上 Vinogradov 的技巧）。这是 $p$ 的幂，关于位长是指数的。对奇合数 $N$ 的最小强见证，Burthe 1997 无条件地证明了 $O_ε(N^{1/(6\sqrt e)+ε})$。

## 由它得到的三条结论

**确定性判素（Miller 1976）。** 设 $N$ 是奇合数，不是素数幂。$N$ 的强说谎者——通过 [Miller–Rabin](#/algorithm/primality) 检验的底数——都落在 $(\mathbb Z/N\mathbb Z)^×$ 的一个真子群里。由上面的定理，假设 GRH 时必有一个强见证 $a < 2(\ln N)^2$。所以只要把小于 $2(\ln N)^2$ 的底数都试一遍，就得到确定性的判素算法，位运算 $\tilde O((\log N)^4)$。

2002 年的 [AKS](#/algorithm/aks) 不需要任何假设就给出确定性多项式时间判素，最好的版本是 $\tilde O((\log N)^6)$。GRH 版本的指数更小，但实际上两者都不用：随机取底数，每次至少有四分之三的概率是见证。

**确定地找二次非剩余。** 假设 GRH，模素数 $q$ 的最小二次非剩余小于 $(\ln q)^2$（Lamzouri、Li 与 Soundararajan，2015）。依次试 $2, 3, 4, …$ 就是确定性多项式时间算法。开方模 $p$ 的 Tonelli–Shanks 算法需要一个非剩余，所以它在 GRH 下也是确定性的。实际中随机取数，期望两次就找到。无条件的界、证明和实验见[第 38 章](#/read/least-nonresidue)。

**由 $λ(N)$ 的倍数确定地分解（Miller 1976）。** 设已知 $M$ 满足 $λ(N) \mid M$（例如 $M = φ(N)$，或 RSA 的 $ed − 1$）。[第 27 章](#/algorithm/totient-reduction)讲的是随机做法：随机取底数，沿平方链找 1 的非平凡平方根。GRH 让它变成确定性的。以 $N = pq$ 为例，写 $M = 2^s t$，$t$ 为奇数，$e_p = v_2(p − 1)$，$e_q = v_2(q − 1)$。

- 若 $e_p > e_q$，取 $a$ 使 $(a/p) = −1$。则 $a^t$ 模 $p$ 的阶恰为 $2^{e_p}$，模 $q$ 的阶整除 $2^{e_q}$。令 $x = a^{t · 2^{e_p − 1}}$，有 $x ≡ −1 \pmod p$，$x ≡ 1 \pmod q$，所以 $\gcd(x − 1, N) = q$。
- 若 $e_p = e_q = e$，取 $a$ 使 $(a/p)(a/q) = −1$。同理 $x = a^{t · 2^{e − 1}}$ 模一个素数是 $−1$、模另一个是 $1$。

两种情形需要的 $a$ 都不在某个二次特征的核里，而这个核是真子群，所以 GRH 保证存在 $a < 2(\ln N)^2$。算法不需要知道 $e_p$ 和 $e_q$：对每个这样的 $a$ 走一遍平方链即可。

不假设 GRH 时，若 $N$ 无平方因子且有一个大于 $\sqrt N$ 的素因子，Morain、Renault 与 Smith 用格约化给出了确定性多项式时间的做法；对一般的 $N$，此前最好的是 Burgess 型的 $N^{0.152}$。

**实验。** 下面的数字来自合成整数，说明 GRH 的界离实际有多远。

| 量 | 实测 | GRH 给的界 |
|---|---|---|
| 64 位随机素数的最小二次非剩余（500 个） | 最大 29 | $(\ln p)^2 ≈ 1952$ |
| $ψ_{12} = 318665857834031151167461$ 的最小强见证 | 14 | $2(\ln N)^2 ≈ 5858$ |
| $ψ_{13} = 3317044064679887385961981$ 的最小强见证 | 22 | $2(\ln N)^2 ≈ 6376$ |
| 由 $φ(N)$ 分解 1024 位 $N = pq$，最小可用底数（60 个） | 50 个是 2，最大 7 | $2(\ln N)^2 ≈ 10^6$ |

$ψ_{12}$ 对 37 以内的全部素数底数都是强伪素数，最小强见证却是合数 14：强说谎者集合本身并不对乘法封闭，但它整体真包含在某个真子群 $H = \{a : a^{d \cdot 2^k} \equiv ±1 \pmod N\}$ 中（其中 $k$ 取使某底数达到 $-1$ 的最大步数），因此像 $2 \times 7 = 14$ 这样仍落在 $H$ 内、却从强说谎者集合里漏出去的元素就成了强见证。这也说明 GRH 的界只是理论保险，实际遇到的最小见证小得多。

## 类群方法：GRH 先给出界，后来被去掉

这一节的详细版本是[第 33 章](#/read/class-group-methods)。

二次型类群方法是 GRH 真正把“估计”变成“定理”的地方。假设 GRH，判别式 $Δ$ 的类群由范数小于 $12(\ln |Δ|)^2$ 的素型生成（Bach 1990），这样算法只需要在很小的一组生成元上找关系。

| 结论 | 假设 | 后来的无条件结果 |
|---|---|---|
| Shanks 1971：确定性 $N^{1/5 + o(1)}$ | GRH | Harvey 2021：确定性 $N^{1/5 + o(1)}$（[第 33 章](#/algorithm/harvey-hittmeir)） |
| Seysen 1987：随机 $L_N[1/2, \sqrt{5/4}]$ | GRH | |
| A. K. Lenstra 1988：随机 $L_N[1/2, 1]$ | GRH | Lenstra 与 Pomerance 1992：随机 $L_N[1/2, 1 + o(1)]$（[第 32 章](#/algorithm/lenstra-pomerance)） |

按 Lenstra 与 Pomerance 论文引言的说法，GRH 在 Seysen 与 A. K. Lenstra 的分析里用了两次。一是保证类群里有足够多的光滑型，归结为两个关键区间里有足够多满足 $(Δ/p) = 1$ 的素数 $p$；二是保证范数不超过 $c_0(\ln|Δ|)^2$ 的素型生成类群。他们的办法是同时用四个判别式 $Δ = −dN$，$d$ 取四个固定的乘子（$N ≡ 1 \pmod 4$ 时取 $3, 4, 7, 8$）。每个区间至多让一个乘子失败，牺牲至多两个之后，至少还剩一个乘子两处都好。生成元则改为随机取 $(\ln|Δ|)^{O(1)}$ 个素型，素数取到 $\exp(c_4(\ln|Δ|)^2)$ 这样大的范围；这时唯一的障碍是可能存在的例外零点，而论文指出，例外零点反而让随机素型更容易生成整个类群。

同一篇论文还说明，Schnorr 与 Lenstra 的随机类群法（SPAR）原先猜测的 $L_N[1/2, 1]$ 必须撤回：有一个相当稠密的整数序列，使它的分析所依赖的假设不成立。

## GRH 管不到的地方

逐条的状态见[第 32 章](#/read/smooth-numbers)。

实用算法的代价估计依赖的是另外几种假设，见[第 2 章](#/read/difficulty)：

- 二次筛与数域筛：某些多项式的取值像随机数一样容易光滑；
- 椭圆曲线法：$p + 1 − 2\sqrt p$ 到 $p + 1 + 2\sqrt p$ 这个短区间里有足够多光滑数；
- Pollard ρ：迭代像随机映射。

这些都不是 GRH 的推论，假设 GRH 也证不出来。GRH 对光滑数的分布确实有话说：记 $Ψ(x, y)$ 为不超过 $x$、素因子都不超过 $y$ 的整数个数，$u = \ln x / \ln y$，$ρ$ 为 Dickman 函数。Hildebrand 1984 证明，RH 等价于在 $y ≥ (\log x)^{2+ε}$ 的整个范围内 $Ψ(x, y) = x ρ(u) · exp(O(\log(u+1)/\log y))$。但分解用到的光滑界 $y$ 是 $L_x[1/2]$ 或 $L_x[1/3]$ 的量级，远在已经无条件证明的范围之内，RH 在这里加不了任何东西。难的不是“光滑数有多少”，而是“这些特定的数是不是光滑”。

RH 离椭圆曲线法最近的一步是 Soundararajan 2010：假设 RH，对每个 $ε > 0$，区间 $[x, x + C(ε)\sqrt x]$ 里有一个素因子都小于 $x^ε$ 的整数。椭圆曲线法要的是这样长的区间里有足够多 $\exp(\sqrt{\ln x \ln\ln x})$-光滑数，作者在文中说明这一结果还不够用。2015 年 Matomäki 与 Radziwiłł 无条件地证明了同样的存在性。

## 2026 年的两条新结论与 GRH

[第 34 章](#/algorithm/cogentic-randomized)的随机 $L_N[1/3, 105]$ 并不是去掉了某个已有结论里的 GRH：在它之前，即使假设 GRH，也没有严格的 $L[1/3]$ 分解算法。按论文引言，它面对四个障碍，其中两个本来最自然地要用 GRH：

- **算术级数里的光滑数会碰到 Siegel 零点。** 论文用混合大筛法把有问题的低导子特征限制在 $(\ln N)^{83}$ 个以内，对这些特征直接用 Pólya–Vinogradov 不等式和截断的 Brun 筛，不经过 $L$ 函数的零点（论文引理 3.5）。
- **判断代数数是平方。** 数域筛用一组二次特征来检测平方，这一步在通常的分析里是启发式的；假设 GRH 时用很小的素数就够。论文把这些特征取在更大的素数尺度上，用 Stark 引理和 Landau–Page 定理证明每个数域至多有一个例外的二次子域，其余由有效的 Chebotarev 密度定理处理（论文第 5 节）。

这两处的做法与 Lenstra–Pomerance 1992 去掉 GRH 的思路是同一类：承认可能有一个例外，把它单独绕开。第三个障碍——多项式取值的光滑性——本来就与 GRH 无关，论文靠随机选择多项式解决。

[第 35 章](#/algorithm/cogentic-deterministic)的确定性算法与 GRH 的关系更直接。论文指出，此前即使假设 GRH，也没有确定性的亚指数分解算法。它的一个子程序在 $\exp(O(\sqrt{\ln p} \ln\ln p))$ 时间内确定地找出模 $p$ 的二次非剩余，替代的正是上面 Ankeny–Bach 那一步：GRH 下这一步是多项式时间，无条件时此前是 $p^{0.152}$。

两篇论文都还没有经过同行评议（[第 36 章](#/read/formalization)）。

## 反过来：分解能说明 RH 吗

不能。上面用到的只是 GRH 的弱推论，例如最小非剩余不超过 $(\ln q)^2$；即使这些推论被无条件证明了，也推不回 GRH。一般地，“存在某种快速算法”这类复杂度命题与 $ζ$ 零点的位置之间没有已知的蕴含：AKS 给出无条件的确定性判素，并没有推进 RH；即使将来有多项式时间分解，情形也一样。

两者在计算上有一个接触点。RH 等价于 Robin 不等式 $σ(n) < e^γ n \ln\ln n$ 对所有 $n > 5040$ 成立，而计算 $σ(n)$ 与分解 $n$ 难度相当（Bach、Miller 与 Shallit 1986）。但若有反例，最小的一个必是超丰数（Akbary 与 Friggstad 2009），这类数由小素数构造，分解本来就已知。有限范围内的检验也证不了 RH。

## 出处

- G. L. Miller, Riemann's hypothesis and tests for primality, *J. Comput. System Sci.* 13 (1976), 300–317。[作者页面](https://www.cs.cmu.edu/afs/cs/Web/People/glmiller/Publications/b2hd-Mi76.html)
- E. Bach, Explicit bounds for primality testing and related problems, *Math. Comp.* 55 (1990), 355–380。[AMS](https://www.ams.org/journals/mcom/1990-55-191/S0025-5718-1990-1023756-8)
- Y. Lamzouri, X. Li, K. Soundararajan, Conditional bounds for the least quadratic non-residue and related problems, *Math. Comp.* 84 (2015), 2391–2412。[AMS](https://www.ams.org/journals/mcom/2015-84-295/S0025-5718-2015-02925-1)
- F. Morain, G. Renault, B. Smith, Deterministic factoring with oracles, *AAECC* 34 (2023), 663–690。[arXiv:1802.08444](https://arxiv.org/abs/1802.08444)
- H. W. Lenstra, Jr., C. Pomerance, A rigorous time bound for factoring integers, *J. Amer. Math. Soc.* 5 (1992), 483–516。[AMS](https://www.ams.org/jams/1992-05-03/S0894-0347-1992-1137100-0/)
- D. Harvey, An exponent one-fifth algorithm for deterministic integer factorisation, *Math. Comp.* 90 (2021)。[arXiv:2010.05450](https://arxiv.org/abs/2010.05450)
- R. J. Burthe Jr., Upper bounds for least witnesses and generating sets, *Acta Arith.* 80 (1997), 311–326。[PDF](http://matwbn.icm.edu.pl/ksiazki/aa/aa80/aa8042.pdf)
- K. Soundararajan, Smooth numbers in short intervals, 2010。[arXiv:1009.1591](https://arxiv.org/abs/1009.1591)
- K. Matomäki, M. Radziwiłł, Multiplicative functions in short intervals, *Ann. of Math.* 183 (2016)。[arXiv:1501.04585](https://arxiv.org/abs/1501.04585)
- A. Hildebrand, Integers free of large prime factors and the Riemann hypothesis, *Mathematika* 31 (1984), 258–271。[doi](https://doi.org/10.1112/s0025579300012481)。等价式的范围以 Hildebrand 与 Tenenbaum 的综述 [Integers without large prime factors](https://jtnb.centre-mersenne.org/item/10.5802/jtnb.101.pdf)（*J. Théor. Nombres Bordeaux* 5, 1993）第 1 节的表述为准：在 $y ≥ 2$，$1 ≤ u ≤ y^{1/2−ε}$ 上一致成立。
- Cogentic 的两篇论文：[google-research 提交 3f540f4](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers)
