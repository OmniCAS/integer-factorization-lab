# 数学理论怎样作用在整数分解上

整数分解的陈述只需要小学算术，但它调动了现代数学里几乎所有核心分支：初等数论、解析数论、代数数论、代数几何、数的几何与格、以及计算复杂性与量子信息。如果不把这些分支放回同一张图里，很容易把各种算法看成彼此孤立的技巧；反过来，一旦看清**每个数学分支究竟把 $N$ 变成了什么对象、又靠哪条定理把因子读出来**，就能判断哪些方向已经撞墙，哪些交叉口还有新算法生长的空间。

```figure factoring-math-map
```

## 一、初等数论与同余环：一切分解的共同出口

对奇无平方因子合数 $N = p q$，中国剩余定理给出环同构

$$\mathbb Z / N \mathbb Z \;≅\; \mathbb Z / p \mathbb Z \times \mathbb Z / q \mathbb Z.$$

所有面向单个整数 $N$ 的经典分解算法，归根结底都在做同一件事：**打破 $p$ 与 $q$ 两个分量之间的对称性**——仅凭 $N$ 的算术运算，造出一个整数 $x$，使其在一个分量上退化（归零、变为群单位元、或落入平凡符号），在另一个分量上保持非退化，于是 $\gcd(x, N)$ 读出非平凡因子。

这条对称性破缺机制分成两大出口：

1. **群阶与局部归零（代价取决于因子 $p$）。** 在某个依赖 $N$ 定义、按 CRT 拆成直积的群 $G(\mathbb Z/N\mathbb Z) ≅ G(\mathbb F_p) \times G(\mathbb F_q)$ 中，若能使某元素的幂在 $G(\mathbb F_p)$ 中提前变成单位元而在 $G(\mathbb F_q)$ 中不是，对应的坐标差就被 $p$ 整除而不被 $q$ 整除。[Pollard ρ](#/algorithm/pollard-rho) 利用生日碰撞在模 $p$ 投影上提前重合；[p−1](#/algorithm/pollard-p-minus-1)、[p+1](#/algorithm/williams-p-plus-1) 与[椭圆曲线法](#/algorithm/ecm)则押注 $G(\mathbb F_p)$ 的群阶光滑。
2. **2-挠元与平方同余（代价取决于 $N$）。** 环 $(\mathbb Z/N\mathbb Z)^×$ 中 $1$ 至少有四个平方根，对应 CRT 下的 $(±1, ±1)$。找到满足 $x^2 \equiv y^2 \pmod N$ 而 $x ≢ ±y \pmod N$ 的一对数，等价于在 2-挠子群里拿到 $(1, −1)$ 或 $(−1, 1)$，于是 $\gcd(x − y, N)$ 拆开 $N$。[Fermat](#/algorithm/fermat)、[二次筛](#/algorithm/quadratic-sieve)、[数域筛](#/algorithm/gnfs)、[类群法](#/algorithm/lenstra-pomerance)与[Shor 算法](#/algorithm/shor)最终都汇入这一出口。

这一层解释了为什么**判素比分解容易得多**（[第 11 章](#/read/primality-to-factoring)）：证明 $N$ 是合数只需找到一个破坏素数恒等式的反例（例如 $a^{N−1} ≢ 1 \pmod N$），它不需要区分 $p$ 和 $q$；而分解必须同时让两个分量表现不同。

## 二、解析数论：光滑数密度、$L$-函数与去随机化

解析数论在分解里承担两项完全不同的工作：**算清亚指数代价的来源**，以及**在没有随机性或没有猜想时给出严格证明**。

### 光滑数如何生成 $L[α, c]$

设算法在某个集合中收集不超过 $x$ 的数，只保留 $y$-光滑（素因子均不超过 $y$）的样本。令 $u = \ln x / \ln y$。Canfield–Erdős–Pomerance 定理（[第 33 章](#/read/smooth-numbers)）给出光滑比例的主项

$$\frac{Ψ(x, y)}{x} = u^{−u(1 + o(1))}.$$

几乎所有亚指数算法都在做同一个权衡：**因子基大小约 $y$，要凑出线性相关需要约 $y$ 条光滑关系，而单次命中的概率约为 $u^{−u}$**，因此总工作量大致是

$$T \approx y \cdot u^{u} = \exp\Big(\ln y + \frac{\ln x}{\ln y} \ln\frac{\ln x}{\ln y}\Big).$$

当被检验的数 $x$ 的对数 $\ln x$ 落在 $(\ln N)^γ$ 量级时（例如 Dixon 法与二次筛中 $x \approx N^{1/2}$ 即 $γ = 1$；数域筛中借助高次多项式把 $x$ 压到 $L_N[2/3]$ 即 $γ = 2/3$），对 $\ln y$ 求极小值立刻给出：

- $γ = 1 ⇒ \ln y \sim \sqrt{\ln N \ln\ln N}$，总代价 $L_N[1/2, c]$；
- $γ = 2/3 ⇒ \ln y \sim (\ln N)^{1/3}(\ln\ln N)^{2/3}$，总代价 $L_N[1/3, c]$。

换言之，**解析数论中的 Dickman 函数与 CEP 估计像一台转换器**：只要代数构造能把“待检验的数”从 $N^β$ 压到 $L_N[γ]$，光滑数理论就自动把总复杂度转译为 $L_N[γ/2]$。反过来，实用算法最致命的理论缺口也落在这里——CEP 定理针对的是均匀随机数，而二次筛、数域筛检验的是固定多项式的取值，ECM 检验的是短区间 $[p+1−2\sqrt p, p+1+2\sqrt p]$ 里的整数；把光滑数估计推广到这两类集合，连广义黎曼猜想（GRH）都做不到（[第 37 章](#/read/rh-and-factoring)）。

### $L$-函数、特征和与去随机化

当研究从“启发式实用算法”转向“无条件严格定理”时，解析数论的另一套工具才真正登场：

- **绕开 GRH 与 Siegel 零点。** Dirichlet $L$-函数可能存在贴近 $s = 1$ 的实例外零点（Siegel 零点），它会破坏素数与特征值的均匀分布。Lenstra–Pomerance (1992) 通过同时跑四个固定判别式乘子，利用“例外零点至多影响极少数特征”的 Landau–Page 现象牺牲至多两个乘子，无条件得到了 $L_N[1/2, 1]$（[第 34 章](#/read/class-group-methods)）。2026 年的 [Cogentic 随机算法](#/algorithm/cogentic-randomized)延续了同一思路：用混合大筛法把低导子例外特征压到多项式个数，再用 Pólya–Vinogradov、截断 Brun 筛、Stark 引理与有效 Chebotarev 密度定理绕开零点假设。
- **确定性寻找非剩余与见证。** 判素（Miller 1976）、由 $λ(N)$ 倍数确定地分解、以及模素数开方，底层共享同一个瓶颈——不许投硬币时，怎么保证快速找到不在某个真子群里的元素（[第 38 章](#/read/least-nonresidue)）。GRH 下的显式公式直接给出 $O((\ln p)^2)$；无条件时，Burgess 特征和估计配合 Vinogradov 技巧卡在 $p^{1/(4\sqrt e)+ε}$ 超过六十年，直到 2026 年的[确定性亚指数论文](#/algorithm/cogentic-deterministic)声称借二次域上的 Burgess 型估计推进到 $\exp(O(\sqrt{\ln p}\ln\ln p))$。

## 三、代数数论：类群、数域同态与二次特征

代数数论为整数分解提供了两座把“整数乘法问题”搬进更丰富结构的桥梁。

### 二元二次型类群与 Gauss 种论

对负判别式 $Δ = −4N$（奇无平方因子 $N$），本原正定二元二次型在 $SL_2(\mathbb Z)$ 下的等价类构成有限交换群 $Cl(Δ)$。Gauss 种论精确刻画了其中的 2-挠子群（阶不超过 2 的歧类）：若 $N$ 有 $r$ 个不同奇素因子，歧类恰有 $2^r$（$N \equiv 1 \pmod 4$）或 $2^{r−1}$ 个（$N \equiv 3 \pmod 4$），且每一个非平凡约化歧型 $(a, 0, c)$、$(a, a, c)$ 或 $(a, b, a)$ 都直接给出 $N$ 的拆分。

类群法的意义在于**把“寻找 $x^2 \equiv y^2 \pmod N$”换成“在已知大小约 $\sqrt{|Δ|}$ 的有限交换群里找 2-挠元”**。因为类群元素可以随机抽取而不必依赖固定多项式，它成了历史上第一个获得无条件严格亚指数证明 $L_N[1/2, 1]$ 的载体（[第 35 章](#/algorithm/lenstra-pomerance)）。

### 数域筛的代数引擎

[一般数域筛](#/algorithm/gnfs)把整数环 $\mathbb Z$ 提升到次数为 $d$ 的代数数域 $K = \mathbb Q(α)$（$f(α) = 0$，且 $f(m) \equiv 0 \pmod N$）。它的核心是一张交换图：

$$\mathbb Z \;←(a − bm)—\; \{(a, b)\} \;—(a − bα)→\; \mathbb Z[α] \;—(φ: α ↦ m)→\; \mathbb Z / N \mathbb Z.$$

这套代数结构同时带来一个巨大收益和三道精细障碍：

- **收益：** $a − bα$ 的齐次代数范数 $F(a, b) = b^d f(a/b)$ 在 $d \sim (\ln N / \ln\ln N)^{1/3}$ 时只有 $L_N[2/3]$ 量级，远小于二次筛的 $N^{1/2}$，直接把复杂度指数从 $1/2$ 压到 $1/3$。
- **障碍一（理想而非元素分解）：** $\mathbb Z[α]$ 未必是唯一分解整环，光滑性必须定义在整数环 $O_K$ 的**一阶素理想**分解上，由 Dedekind–Kummer 定理通过 $(p, r)$ 对（$f(r) \equiv 0 \pmod p$）编码。
- **障碍二（单位与理想类障碍）：** 即使所有素理想的指数全为偶数，代数乘积 $\prod (a − bα)$ 也未必是某个元素的平方——它可能差一个单位（由 Dirichlet 单位定理知实嵌入多时单位群秩很高）或非平凡理想类平方。Adleman 引入的**二次特征列**把“是否是平方”编码进若干惰性/分裂素理想上的 Legendre 符号，纳入 $\mathbb F_2$ 线性代数一并消元。
- **障碍三（开方落回 $\mathbb Z[α]$）：** 平方根 $γ$ 一般落在 $O_K$ 而非 $\mathbb Z[α]$，但 $f'(α) O_K ⊆ \mathbb Z[α]$，因此两边同乘 $f'(α)^2$ 后算出 $β = f'(α)γ \in \mathbb Z[α]$，再经同态 $φ$ 映到 $\mathbb Z/N\mathbb Z$ 得到 $φ(β)^2 \equiv (f'(m) Y)^2 \pmod N$。

## 四、代数几何：用曲线族把固定群阶变成随机变量

[Pollard p−1](#/algorithm/pollard-p-minus-1) 与 [Williams p+1](#/algorithm/williams-p-plus-1) 的致命弱点在于：给定一个素因子 $p$，乘法群阶 $p − 1$ 与二次扩域群阶 $p + 1$ 都是**写死的**。如果两者恰好都含大素因子，换再多底数也无济于事。

Lenstra 在 1987 年引入的[椭圆曲线法（ECM）](#/algorithm/ecm)用代数几何改写了这一局面。对任意模 $N$ 的椭圆曲线 $E$，它在未知素因子 $p$ 处的约化 $E(\mathbb F_p)$ 是一个有限交换群，Hasse 定理保证其阶落在区间

$$[p + 1 − 2\sqrt p,\; p + 1 + 2\sqrt p]$$

内；更重要的是，Deuring 与 Lenstra 的计数结果表明，当曲线参数随机变化时，群阶在这个宽约 $4\sqrt p$ 的区间里近似均匀分布。每换一条曲线，相当于**独立重抽一次群阶**。在模 $N$ 上用 Montgomery 射影坐标 $(X : Z)$ 计算 $[M]P$ 时，一旦某条曲线的阶整除光滑指数 $M$，$[M]P$ 在 $E(\mathbb F_p)$ 上率先落到无穷远点（$Z \equiv 0 \pmod p$），而在 $E(\mathbb F_q)$ 上不然，于是 $\gcd(Z, N)$ 立刻拆出 $p$。

顺着这条代数几何阶梯自然会问：**把亏格 $g = 1$ 的椭圆曲线推广到亏格 $g \ge 2$ 的超椭圆曲线雅可比簇（或一般阿贝尔簇）会怎样？** 亏格 $g$ 的雅可比簇群阶在 $p^g$ 附近宽度约 $p^{g − 1/2}$ 的区间内波动，虽然可选群阶空间更大，但光滑目标从 $p$ 升到 $p^g$、群律算术代价也随 $g$ 上升，目前尚未在一般小因子搜索上击败 $g = 1$ 的椭圆曲线（加上 Suyama 参数化与第二阶段）。如何利用特殊阿贝尔簇或同源结构寻找更好的算术–光滑比，仍是代数几何与计算数论交叉口的一条探索线。

## 五、数的几何与格理论：从泄露攻击走向通用确定性分解

格理论（Minkowski 定理、LLL 与 BKZ 约化、二维 Gauss 约化）在整数分解里扮演着越来越核心的角色，它的作用早已超出“攻击写坏的 RSA”。

1. **把模方程升级成整数方程（Coppersmith 框架）。** 模 $N$ 或模未知大因子 $b \ge N^β$ 的多项式方程 $f(r) \equiv 0 \pmod b$ 本身很难求解，因为模运算抹掉了大小次序。Coppersmith 与 Howgrave-Graham 的核心洞察是：把 $f(x)$ 与 $N$ 的各种幂次移位拼成一个格，用 LLL 找到系数极短的组合多项式 $H(x)$，使它在小根 $r$ 处既被 $b^m$ 整除、整数绝对值又严格小于 $b^m$——于是 $H(r)$ **在整数环 $\mathbb Z$ 上精确等于 $0$**。随后用普通实根/有理根求解器就能算出 $r$（[第 22 章](#/algorithm/coppersmith)、[第 23 章](#/algorithm/coppersmith-unknown-factor)）。这一套机制统一了[小私钥格攻击](#/algorithm/boneh-durfee)、[部分比特泄露](#/algorithm/partial-prime-bits)、[ROCA](#/algorithm/roca)以及剩余类约束（已知 $p \equiv r \pmod M$ 且 $M > N^{1/4}$）。
2. **无额外信息的确定性分解突破（Harvey–Hittmeir）。** 经典确定性分解长期卡在 $N^{1/4}$（Pollard–Strassen）。Hittmeir (2018) 与 Harvey (2021) 利用**二维格的 Gauss 约化**，把未知素因子 $p$ 所在的区间与模 $m$ 剩余类打包成短向量线性组合 $b \equiv Nσ^{−2} a \pmod m$，再配合乘积树与 Bluestein 几何级数多点求值做批量碰撞，在**不假设任何泄露、也不用随机数**的前提下把确定性复杂度压到 $\tilde O(N^{1/5})$（[第 36 章](#/algorithm/harvey-hittmeir)）。
3. **与量子算法及关系筛的交叉。** [Regev 量子算法](#/algorithm/regev)用 $O(\sqrt n)$ 次浅层量子电路采样对偶格向量，再交给**经典 LLL** 恢复乘法关系格；[Schnorr 格筛](#/algorithm/tensor-network-sieve)则尝试把光滑关系搜索本身编码成最近向量问题（CVP），尽管在现有构造下还远未击败数域筛。

## 六、判素理论、量子计算与计算复杂性的共同坐标

最后把两块横向坐标拼回地图：

- **判素与分解的真实缝隙。** 正如[第 11 章](#/read/primality-to-factoring)所述，“保留群、换掉指数”几乎已经把经典判素工具转化完毕；真正还连着两者的理论前沿是**去随机化**（二次非剩余与见证的确定性寻找）以及**剩余类约束的临界界**（$M$ 略小于 $N^{1/4}$ 时如何加速）。
- **量子计算与复杂性定位。** 在交换群的隐藏子群问题框架下，[Shor](#/algorithm/shor) 与 [Regev](#/algorithm/regev) 借量子傅里叶变换把周期直接干涉出来，给出量子多项式时间算法；而在经典计算复杂性中，分解位于 $\mathrm{NP} ∩ \mathrm{coNP}$（甚至 $\mathrm{UP} ∩ \mathrm{coUP}$），既不太可能是 NP 完全的，又缺乏像格问题（Ajtai / Regev）那样从最坏情形到平均情形的归约（[第 6 章](#/read/one-way-functions)）。

看清这六大数学板块各自怎样卡住位置，接下来最自然的问题就是：**为什么三十年来所有经典通用算法最终都撞在 $L[1/3]$ 这同一道墙上？** 这一问题见[下一章](#/read/l13-barrier-and-function-fields)；而围绕这些数学缝隙可以怎样设计具体的研究切入路线，见[前沿追踪与新算法研究路线](#/read/research-frontier-and-roadmap)。

## 出处

- R. Crandall, C. Pomerance, *Prime Numbers: A Computational Perspective*, 2nd ed., Springer, 2005（初等、类群、ECM、QS 与 NFS 的统一数学框架）。
- A. K. Lenstra, H. W. Lenstra, Jr. (eds.), *The Development of the Number Field Sieve*, Lecture Notes in Math. 1554, Springer, 1993（数域筛的同态、单位、二次特征与 $f'(α)$ 平方根）。
- H. W. Lenstra, Jr., Factoring integers with elliptic curves, *Ann. of Math.* 126 (1987), 649–673。
- D. Coppersmith, Small solutions to polynomial equations, and low exponent RSA vulnerabilities, *J. Cryptology* 10 (1997)；A. May, Using LLL-reduction for solving RSA and factorization problems, in *The LLL Algorithm*, Springer, 2010。
- D. Harvey, An exponent one-fifth algorithm for deterministic integer factorisation, *Math. Comp.* 90 (2021), 2937–2950。[arXiv:2010.05450](https://arxiv.org/abs/2010.05450)
- O. Regev, An efficient quantum factoring algorithm, 2023。[arXiv:2308.06572](https://arxiv.org/abs/2308.06572)
