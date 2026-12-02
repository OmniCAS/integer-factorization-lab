# 为什么经典算法卡在 $L[1/3]$：障碍剖析与函数域对照

1990 年前后，数域筛把一般整数分解的启发式复杂度从二次筛的 $L_N[1/2, 1]$ 压到了 $L_N[1/3, 1.923]$。此后三十多年，无论硬件从单核 CPU 换到 GPU 集群、多项式选择和过滤工程怎样精进，甚至 2026 年出现了声称无条件证明 $L_N[1/3]$ 的理论突破，**指数 $1/3$ 始终纹丝未动**。

想研究真正意义上的新分解算法，必须先把两件事算透：第一，$1/3$ 这个指数究竟是怎么被锁死的；第二，它的孪生问题——**小特征有限域上的离散对数**——当年也卡在 $L[1/3]$，却在 2013–2014 年一举跌穿到拟多项式时间 $L[0]$，那边靠什么破墙，整数上又为什么搬不过来？

## 一、$L[1/3]$ 是怎样被三元平衡锁死的

在[一般数域筛](#/algorithm/gnfs)中，我们要为给定整数 $N$ 选一个次数为 $d$、系数大小约 $N^{1/d}$ 的不可约多项式 $f(x)$ 与共同模根 $m \approx N^{1/d}$，然后扫描满足 $|a|, b \le E$ 的互素整数对 $(a, b)$，要求两侧同时 $B$-光滑：

- 有理侧取值 $|a − bm| \approx E \cdot N^{1/d}$；
- 代数侧齐次范数 $|b^d f(a/b)| \approx E^d \cdot N^{1/d}$。

两者乘积的大小约在

$$P(a, b) \approx E^{d+1} \cdot N^{2/d}$$

量级（多项式系数平衡得更好时主项仍同阶）。设 $\ln N = L$，为使范数乘积尽量小，我们把 $E$ 和 $B$ 都设为同一个亚指数尺度 $\exp(c \cdot L^α (\ln L)^{1−α})$，并让多项式次数 $d$ 随 $L$ 增长。

于是出现一道**不可回避的拉锯战**：

1. **想把范数压小，$d$ 要大。** 范数里的 $N^{2/d} = \exp(2 L / d)$ 随 $d$ 增大而减小；但代价是 $E^d = \exp(d \cdot \ln E)$ 随 $d$ 增大而膨胀。要让 $N^{2/d}$ 与 $E^d$ 同量级，必须取

   $$d \sim \sqrt{\frac{2 L}{\ln E}},$$

   此时范数对数 $\ln P \sim \sqrt{L \cdot \ln E}$。
2. **范数大小决定光滑概率，光滑概率又反过来锁死 $E$ 与 $B$。** 令 $B = E$（忽略常数因子，使因子基大小与所需光滑关系数同阶）。按 Canfield–Erdős–Pomerance 估计（[光滑数](#/read/smooth-numbers)），范数 $P$ 为 $B$-光滑的概率近似为 $u^{−u}$，其中

   $$u = \frac{\ln P}{\ln B} \sim \frac{\sqrt{L \cdot \ln B}}{\ln B} = \sqrt{\frac{L}{\ln B}}.$$

   要筛出约 $B$ 条关系，总代价约为 $B \cdot u^u$。让两边指数平衡，即 $\ln B \sim u \ln u \sim \sqrt{L / \ln B} \cdot \ln L$，解出：

   $$(\ln B)^{3/2} \sim L^{1/2} \ln L \quad ⟹ \quad \ln B \sim L^{1/3} (\ln L)^{2/3}.$$

把 $\ln B$ 代回，立刻同时定死了三个量：

- **最优多项式次数：** $d \sim (3 \ln N / \ln\ln N)^{1/3}$；
- **待检验的范数规模：** $P \sim L_N[2/3]$；
- **总运算量：** $T \sim L_N[1/3, (64/9)^{1/3}] \approx L_N[1/3, 1.923]$（特殊数域筛中多项式系数是 $O(1)$ 而非 $N^{1/d}$，消掉了一项 $N^{1/d}$，所以常数从 $(64/9)^{1/3}$ 降到 $(32/9)^{1/3} \approx 1.526$，但 $E^d$ 与 $N^{1/d}$ 的拉锯仍在，指数依然是 $1/3$）。

这个推导把一个残酷的事实摊在桌面上：

- **GPU 加速、缓存优化、多线程过滤、更好的多项式评分（如 Murphy $E$）**，动到的都是常数因子或低阶项，哪怕快 100 倍，也无法改变 $d \sim L^{1/3}$ 这一平衡结构；
- **就连 2026 年的 [Cogentic 无条件随机定理](#/algorithm/cogentic-randomized)**，突破的是把启发式光滑假设变成无条件证明，代数载体仍是数域筛框架，所以指数仍是 $1/3$；
- 要想把指数从 $1/3$ 降到比如 $1/4$ 或 $0$，**算法必须摆脱“靠固定次数 $d$ 压缩范数、再赌一次性 $B$-光滑”这套机制**——也就是要么找到把待检验对象压到远小于 $L_N[2/3]$ 的表示，要么让高次元素能够递归地、低成本地拆解成更小元素，而不靠一次性撞大运。

## 二、镜像参照：小特征有限域离散对数怎样跌穿 $L[1/3]$

在计算数论里，整数分解有一个结构高度平行的“镜像问题”：有限域乘法群 $\mathbb F_{q^n}^×$ 上的离散对数问题（DLP）。

两者长期共享同一部算法史：普通整数对应多项式环 $\mathbb F_q[t]$，素数对应不可约多项式，整数位数 $\ln N$ 对应扩域次数 $n \ln q$。1990 年代以后，函数域筛（FFS）把小特征有限域 DLP 同样带到了 $L_Q[1/3]$（$Q = q^n$），两边看似遇到了同一堵墙。

然而在 2013–2014 年，情况剧变：Joux 先把复杂度压到 $L_Q[1/4 + o(1)]$，紧接着 Barbulescu、Gaudry、Joux 与 Thomé（BGJT 2014）以及 Granger、Kleinjung、Zumbrägel 证明（在启发式下）小特征有限域 DLP 存在**拟多项式时间算法**：

$$Q^{o(1)} = \exp\big(O((\ln Q)^{o(1)})\big) = n^{O(\ln n)},$$

2026 年 11 月 Cogentic 的第三篇论文更声称给出了无条件版本 $\exp((2 + o(1))(\ln n)^2 / \ln\ln\ln n)$（[形式化一章](#/read/formalization)）。

**他们究竟靠什么拆掉了 $L[1/3]$ 这堵墙？** 核心只有一件整数环里没有的武器——**Frobenius 自同态**。

在特征 $p$（或基域 $\mathbb F_q$）的有限域 $\mathbb F_{q^n}$ 中，映射 $x ↦ x^q$ 是域自同构，满足完美的加法线性性：

$$(A + B)^q = A^q + B^q.$$

把 $\mathbb F_{q^n}$ 表示成 $\mathbb F_q[t]/(I(t))$ 时，设法选取满足 $t^q = h_0(t)/h_1(t)$（低次有理函数）的特殊域表示，再考察所有以 $t$ 为线性元的分裂乘积：

$$\prod_{c \in \mathbb F_q} (X + c) = X^q − X.$$

把 $X$ 代换成低次多项式的组合 $a(t) + b(t)$，利用 Frobenius 线性性 $(a + b)^q = a^q + b^q$，右边自动塌缩成低次多项式，而左边天然分裂成 $q$ 个一次式的乘积！这意味着：

1. **关系生成不再靠盲目筛光滑数，而是用代数恒等式直接“造”出成批完全分裂的关系**；
2. **递归降次（Descent）变成多项式级成本：** 给定任意一个较高次数的不可约多项式 $P(t)$（次数 $D$），可以借助双线性/Frobenius 关系把它表成若干次数不超过 $D/2$ 的多项式之积；递归只需 $O(\ln D)$ 层就能把任意元素一路降到一次元因子基上，彻底绕开了 $u^{−u}$ 的亚指数惩罚，复杂度直接跌穿 $L[1/3]$ 进入 $n^{O(\ln n)}$。

## 三、为什么这套机制搬不到整数上

把上面的机制逐行翻译回整数环 $\mathbb Z$，障碍立刻暴露无遗：

| 性质 | 小特征多项式环 $\mathbb F_q[t]$ | 整数环 $\mathbb Z$ | 对算法的影响 |
|---|---|---|---|
| 基本对象 | 次数为 $n$ 的多项式 | $n$ 位二进制/基 $m$ 整数 | 表面上都有“长度 $n$” |
| 加法与乘法 | 系数按次独立运算，**没有进位** | 满基数必产生**进位（carry）** | 整数没有真正的“系数环”与低次子空间 |
| 线性自同态 | Frobenius $(A+B)^q = A^q + B^q$ | **不存在**非平凡的环自同态 | 无法把 $(a+b)^q$ 拆成低位之和 |
| 范数/次数度量 | $\deg(A + B) \le max(\deg A, \deg B)$（非阿基米德） | $|A + B|$ 满足三角不等式（阿基米德） | 整数加法会导致高度膨胀，递归降阶容易失控 |

更直接地说：**数域筛里的基 $m$ 展开 $N = \sum c_i m^i$ 只是把整数强行“伪装”成一个 $d$ 次多项式**。但这个伪装只有一次有效——在 $\mathbb Z/N\mathbb Z$ 里做加法和乘法时，进位会立刻破坏基 $m$ 系数的小高度，既没有 Frobenius 映射可以把高次元素线性压扁，也不能像 BGJT 那样构造出“左边天然全分裂、右边保持小高度”的系统性恒等式。

顺便一提，**大特征素数域 $\mathbb F_p^×$ 上的离散对数**（没有小特征扩域的 Frobenius 杠杆）同样至今卡在 $L_p[1/3, 1.923]$。这进一步印证了：真正的分水岭不是“分解 vs 离散对数”，而是**是否拥有能跨越尺度的非线性降次自同态**。

## 四、历史上撞向 $L[1/3]$ 墙的几种尝试

即使突破 $1/3$ 极难，研究者围绕这道墙的几次逼近依然极具参考价值：

1. **多域共享与批量摊销（Coppersmith 1993；[Fan Factories](#/algorithm/fan-factories)）。** 既然单个 $N$ 的 $d$ 次多项式受制于 $N^{1/d}$，能否预先在**多个数域**上建好庞大的光滑关系库，以后拿到任意同长度新目标 $N_i$ 时只做下降？这确实把边际常数从 $1.923$ 压到了 $1.7929$，但预计算仍需 $L_N[1/3, 1.923]$ 且需要 $2^{75}$（1024 bit）量级的存储，指数仍是 $1/3$。
2. **用格（CVP）替代经典筛法（[Schnorr 格筛与张量网络](#/algorithm/tensor-network-sieve)）。** 试图通过在对数格里找短向量直接命中光滑对，避开二维格筛的枚举开销。但独立复现（Ducas 2021；Google 2023）表明，Schnorr 格给出的短向量在关系密度与秩上不足以在大规模替代筛法——瓶颈在格构造给出的光滑分布本身，而不只是 CVP 求解器。
3. **高维筛与多多项式选择。** 在数域筛中把二维 $(a, b)$ 筛推广到三维或更高维（如多项式 $a + bα + cα^2$），可以略微缩小范数或改善在特殊结构（如中等特征离散对数塔式数域筛 TNFS）上的常数，但对一般整数分解，三维元素的代数范数与光滑边界的平衡依然回到 $L_N[1/3]$。

## 五、对研究新算法的启示

看清 $L[1/3]$ 之墙后，构思新算法时可以迅速做三项自检：

- **如果仍在“筛关系 + GF(2) 消元”的框架内：** 除非能构造出让待检验范数小于 $L_N[2/3]$ 的全新代数表示（或找到不靠一次性撞光滑的递归下降机制），否则工作量仍落在 $L_N[1/3]$；此时有价值的目标是**压低常数、改进多项式选择、缩小无条件定理与启发式常数之间的鸿沟**。
- **如果想绕开光滑数与筛法：** 历史上所有非筛法突破走的都是另一类几何或群结构——例如 [Harvey–Hittmeir](#/algorithm/harvey-hittmeir) 用二维格 + 几何级数多点求值突破 $N^{1/4}$，[Cogentic 确定性论文](#/algorithm/cogentic-deterministic)用二次域单位与 Walsh–Hadamard 正性避开随机搜索，[Shor](#/algorithm/shor) 与 [Regev](#/algorithm/regev) 用量子干涉直接提取周期与对偶格。
- **避免重复踩进“伪突破”陷阱：** 任何声称在 60–130 bit 数值拟合出多项式趋势、却没有交代为何能绕过 $u^{−u}$ 光滑惩罚或无 Frobenius 障碍的方案，都应当先从数学机制上检查它是否把指数开销藏进了预计算、格维数或失败重试率里。

围绕这些真实缝隙，有哪些当下就能着手推进的具体研究路线？见[下一章](#/read/research-frontier-and-roadmap)。

## 出处

- A. K. Lenstra, H. W. Lenstra, Jr. (eds.), *The Development of the Number Field Sieve*, Lecture Notes in Math. 1554, Springer, 1993。
- C. Pomerance, A tale of two sieves, *Notices Amer. Math. Soc.* 43 (1996), 1473–1485（$L[1/2]$ 到 $L[1/3]$ 平衡机制的经典综述）。
- A. Joux, A new index calculus algorithm with complexity $L(1/4 + o(1))$ in small characteristic, SAC 2013。[ePrint 2013/095](https://eprint.iacr.org/2013/095)
- R. Barbulescu, P. Gaudry, A. Joux, E. Thomé, A heuristic quasi-polynomial algorithm for discrete logarithm in finite fields of small characteristic, EUROCRYPT 2014。[arXiv:1306.4244](https://arxiv.org/abs/1306.4244)
- T. Kleinjung, B. Wesolowski, Discrete logarithms in quasi-polynomial time in finite fields of fixed characteristic, *J. Amer. Math. Soc.* 35 (2022), 581–624。[arXiv:1908.05987](https://arxiv.org/abs/1908.05987)
- D. Coppersmith, Modifications to the number field sieve, *J. Cryptology* 6 (1993), 169–180（Factorization Factory 原始构想）。
- L. Ducas, Testing Schnorr's factoring claim, 2021；G. H. Low 等，Schnorr 加 QAOA 复现与分析，2023。[arXiv:2307.09651](https://arxiv.org/abs/2307.09651)
