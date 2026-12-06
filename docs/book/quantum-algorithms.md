# 量子算法全景：QFT、隐藏子群与分解中的量子加速边界

[量子分解专章](#/read/quantum-factoring) 已经逐步推导了 Shor 求阶电路、非二幂周期的近峰与连分数后处理，以及 Regev 与 Gidney 2025 的最新资源账本。把视野拉宽一层，整数分解并不是量子计算里孤立的“魔术技巧”——它恰好坐落在**量子傅里叶变换（QFT）、交换群隐藏子群（Abelian HSP）、振幅放大（Grover）与低比特量子筛**四条主线的交汇处。

本章把面向数论与整数分解的全部量子算法机制收束在一张地图里：第一部分拆解可逆算术、反计算与半经典相位估计（Griffiths–Niu）；第二部分把 Shor 分解、离散对数、Hallgren 的 Pell 方程/实二次类群算法与 Regev 多维关系格统一进交换群隐藏子群框架；第三部分讨论没有全局周期时的 Grover 与低比特量子数域筛（Bernstein–Biasse–Mosca）；第四部分对比从 Beauregard 到 2025–2026 的容错资源演化；第五部分严格审查 NISQ 时代 QAOA / VQF / Schnorr 量子分解宣称的真实边界。对称与公钥密码分析全景见姊妹站 [量子密码分析全景](https://crypt.lookeng.cn/#/read/quantum-cryptanalysis)。本章核查日期为 **2026-12-06**。

## 一、从量子线路元件到半经典相位估计

几乎所有数论量子算法都由同一套基础模块搭成，其中最容易被科普忽略、却在工程上最关键的是**可逆反计算**与**半经典 QFT**：

1. **Hadamard 叠加**：把 $t$ 个初态 $|0⟩$ 映为均匀叠加 $2^{−t/2}∑_{x=0}^{2^t−1}|x⟩$，仅需 $t$ 个单比特门。
2. **无垃圾位的可逆算术（Uncomputation）**：经典乘法与取模会产生大量中间进位与临时寄存器。如果在量子线路里留下依赖输入 $x$ 的辅助垃圾态 $|g(x)⟩$，状态变成 $∑_x |x⟩|f(x)⟩|g(x)⟩$，不同 $x$ 对应的分支将彼此正交，**后面的 QFT 干涉会彻底消失**。因此每个算术子程序必须按 Bennett 技巧把辅助位完整反计算回 $|0⟩$，这是容错电路门数成倍增加的主要原因之一。
3. **量子傅里叶变换与近似截断**：$t$ 比特精确 QFT 需 $O(t^2)$ 个受控相位门；由于极小旋转角 $π/2^k$ 对总振幅误差贡献指数衰减，截断到 $k = O(\log t)$ 即可得到近似 QFT，仅需 $O(t \log t)$ 门。
4. **半经典 QFT（Griffiths–Niu 1996）与 Kitaev 相位估计**：在 Shor 线路里，控制寄存器只在最后被测量，不参与后续纠缠。因此根本不必把全部 $2n$ 个控制比特同时保持在量子存储器中——只需**单个循环复用的控制量子比特**，从最高位 $j = t−1$ 往下逐位施加 $U_a^{2^j}$、根据此前经典测量结果施加经典受控相位旋转、再做 Hadamard 并测量重置！这直接把控制寄存器从 $2n$ 压缩到 1 个量子比特，是 Beauregard（2003）与现代省空间架构的基石。

下面这幅交互式频谱图按精确几何级数和实时计算 QFT 测量概率分布，可以直观对照“周期 $r$ 整除 $Q$”（无泄漏锐峰）与“$r ∤ Q$”（近峰与旁瓣）的干涉差别：

```figure qft-interference-spectrum
```

## 二、交换群隐藏子群（Abelian HSP）：统一数论量子加速的母框架

把 Shor、离散对数与二次域类群并排放在一起，会发现它们共享同一个代数结构——**交换群上的隐藏子群问题**：已知交换群 $G$ 与函数 $f: G → S$ 在未知子群 $H ≤ G$ 的每个陪集上取常值、不同陪集取不同值，求 $H$ 的生成元。

| 数论/分解问题 | 群 $G$ 与隐藏子群 $H$ | 量子核心机制 | 与本知识库的关联 |
|---|---|---|---|
| **整数分解（Shor 1994）** | $G = ℤ$，$f(x) = a^x \bmod N$，$H = rℤ$ | 1D QFT 采样 $c/Q ≈ s/r$，连分数恢复 $r$ | [Shor 方法页](#/algorithm/shor)、[量子分解专章](#/read/quantum-factoring) |
| **有限域 / 椭圆曲线离散对数** | $G = ℤ_r × ℤ_r$，$f(u,v) = g^u h^{−v}$，$H = ⟨(x,1)⟩$ | 2D QFT 采样正交线 $a x + b ≡ 0 \pmod r$ | 姊妹站 [Shor 2D-QFT 离散对数](https://crypt.lookeng.cn/#/algorithm/shor-dlog) |
| **Pell 方程与实二次类群（Hallgren 2002/2007）** | 连续交换群 $G = ℝ$，隐藏无理周期 $R = \ln ε$（调节子） | 连续周期的离散化 QFT 采样 + 理想约化 | [类群方法：GRH 怎样进来又去掉](#/read/class-group-methods) |
| **多维关系格分解（Regev 2023）** | $G = ℤ^d$，短乘积关系格 $L = \{z ∈ ℤ^d : ∏ b_i^{z_i} ≡ 1 \pmod N\}$ | $d$ 维离散高斯态 + $d$ 维 QFT 采样对偶格 $L^*$ + LLL | [Regev 方法页](#/algorithm/regev) |
| **输出寄存器压缩（May–Schlieper 2019）** | 周期查找的压缩输出 $h(f(x))$ | 证明周期查找对通用哈希压缩稳健，输出寄存器可大幅压缩（代价为常数倍重测） | 与省空间量子分解架构呼应 |

尤其值得注意 **Hallgren（STOC 2002 / JACM 2007）** 的结果：在经典计算中，计算实二次域 $ℚ(√d)$ 的调节子、求解 Pell 方程 $x² − d y² = 1$ 的最小正整数解，至少和分解 $d$ 一样困难（因为一个整数 $N$ 的歧型与类群结构直接关联其素因子分解，见 [类群方法](#/read/class-group-methods)）。Hallgren 把量子周期查找推广到**无理周期**，给出了多项式时间量子算法，同时攻破了基于实二次域类群的 Buchmann–Williams 密码体制。

**边界在哪里？** 一旦群 $G$ 变成非交换群（如对称群 $S_n$ 对应图同构、二面体群 $D_N$ 对应一类格最短向量问题），标准傅里叶采样不再给出多项式时间算法——对二面体群已知最好的是 Kuperberg 亚指数算法 $2^{O(√(\log N))}$。这正是后量子密码把安全底座从交换群迁移到格与哈希的数学根源。

## 三、没有全局周期时：Grover、量子 ECM 与低比特量子数域筛

如果没有足够多逻辑量子比特运行 Shor（需要与位宽 $n$ 成正比的相干存储），能否用更小的量子处理器加速经典分解算法？答案是**可以改变指数常数，但无法跨入多项式时间**：

| 量子或混合路线 | 渐近时间复杂度 | 逻辑量子比特规模 | 核心机制与评价 |
|---|---|---|---|
| **Grover 试除** | $Õ(N^{1/4})$ | $O(\log N)$ | 对 $√N$ 范围的候选因子做振幅放大；仍为指数级，远慢于经典 QS 与 GNFS |
| **量子 ECM / 光滑检测** | $L_p[1/2, c']$（压低主常数） | 多项式于 $\log N$ | 用 Grover 在曲线族与阶段一光滑性检测上做平方根加速，仅影响中小因子 |
| **Bernstein–Biasse–Mosca 低比特量子 NFS（2017）** | $L_N[1/3, (8/3)^{1/3} ≈ 1.387]$ | $(\log N)^{2/3+o(1)}$（**亚线性！**） | 用极小量子电路做 Grover 辅助 ECM 批量检光滑，把经典 GNFS 常数 $1.923$ 压至 $1.387$ |
| **Shor 标准与 Ekerå 变体** | $\mathrm{poly}(\log N)$（实用约 $Õ(n^2)$ 到 $O(n^3)$ 门） | $O(n)$（Chevignard 等压至 $n/2 + o(n)$） | 真正跨过 $L[1/3]$ 亚指数墙，进入多项式时间 |
| **Regev / RV / Pilatte / Streaming Regev** | $O(√n)$ 次调用，每次 $Õ(n^{3/2})$ 门 | $O(n \log n)$ 降至 $4n + O(√n)$（逻辑） | 压缩单次相干电路深度，总量仍为 $Õ(n^2)$ 阶 |

**Bernstein–Biasse–Mosca（PQCrypto 2017）** 展示了一个常被忽略的中间地带：即使容错量子硬件的比特数还不足以存下整个模数 $N$（只有 $(\log N)^{2/3+o(1)}$ 比特），只要用它加速经典数域筛里的光滑关系搜寻子程序，理论上也能把渐近指数常数从经典 GNFS 的 $(64/9)^{1/3} ≈ 1.923$ 压低到 $(8/3)^{1/3} ≈ 1.387$。不过它仍然是亚指数级 $L[1/3]$，在实用位宽下要计入可逆算术开销，并不会替代 Shor 成为 RSA-2048 的首选威胁。

## 四、容错架构取舍：逻辑空间、门深度与物理比特演化

在理论多项式时间成立之后，过去二十年的核心进展全部围绕**把抽象门数变成可核算的容错物理资源**。两条主线并行推进：
1. **压低逻辑量子比特数**：从早期 $5n$ 级到 Beauregard（2003）的 $2n+3$，再到 **Chevignard–Fouque–Schrottenloher（ePrint 2024/222，CRYPTO 2025）** 引入剩余数系（RNS）与近似模算术，把分解 $n$ 位模数的逻辑量子比特压到 $n/2 + o(n)$（对 RSA-2048 约 1,730 逻辑比特），代价是更高的电路深度与多次采样。
2. **压低容错物理量子比特数**：结合 Ekerå–Håstad 短指数求阶、近似剩余算术、yoked 表面码存储与魔态培育（magic state cultivation），**Gidney（2025）** 把 2019 年 Gidney–Ekerå 的 2,000 万物理量子比特方案压低到不到 100 万（运行时间从约 8 小时拉长到不到一周）。2026 年陆续出现的 qLDPC、中性原子与猫态比特架构声称可把物理比特进一步下探，但各自依赖更强的连接度或偏置噪声硬件假设。

```figure quantum-factoring-tradeoffs
```

> 口径提醒：上图中所有数字都是**基于特定错误率、纠错码与周期假设的架构设计估算**，不是已建成的硬件实测；不同物理平台之间不能只比比特数而忽略运行时间与噪声假设。Gidney 2025 的两条经典建模假设与前提清单见 [量子分解专章](#/read/quantum-factoring)。

## 五、审慎边界：NISQ、变分量子分解（VQF）与 QAOA-Schnorr

近年来经常出现“用几十个噪声量子比特分解了几十位甚至上百位整数”的新闻或预印本，核心分为两类：

| 路线 | 做法 | 为什么不能当成 Shor 的替代品 |
|---|---|---|
| **变分量子分解 / 退火（VQF / QUBO）** | 把二进制乘法 $p × q = N$ 的进位约束展开为二次无约束二值优化（QUBO / Ising 哈密顿量），用变分线路或量子退火求基态 | 经典预处理（规则化简方程）往往已经消掉绝大部分变量；剩余优化问题是 NP 难启发式搜索，**没有任何多项式时间收敛证明** |
| **QAOA + Schnorr 格筛（如 Yan 等 2022）** | 先在经典计算机上把分解转为 Schnorr 格的最近向量问题（CVP），用 Babai 算法求初解，再把微小扰动编码成少量量子比特的 QAOA 问题 | 真正承担大数搜索压力的是经典的 Schnorr 筛与 Babai 预处理；小样本里“找到光滑关系”的成功率随位数增长迅速衰减，学术界已多次指出外推到 RSA-2048 缺乏理论依据（详见 [张量网络与 Schnorr 筛](#/algorithm/tensor-network-sieve)） |

判断任何新量子分解宣称时，可以固定用三条标尺核查：
1. **经典预处理是否已暗中求出周期或绝大部分因子比特？**
2. **随输入位宽 $n$ 增长，电路深度、采样次数与成功概率有无可证明或可外推的多项式界？**
3. **小整数经典模拟（如本仓库的 `algorithms/quantum_toy.py`）是否诚实标明指数级经典内存代价？**

继续阅读与动手核对：
- 本站关联章节：[量子分解：从求阶到资源账本](#/read/quantum-factoring)、[BQP：有界错误量子多项式时间](#/read/complexity-bqp)、[Shor 方法页](#/algorithm/shor)、[Regev 方法页](#/algorithm/regev)、[经典模拟的成本与开放边界](#/read/quantum-simulation)。
- 姊妹站延伸：[量子密码分析全景](https://crypt.lookeng.cn/#/read/quantum-cryptanalysis)、[Grover 在线实验](https://crypt.lookeng.cn/#/lab?method=grover)、[Shor 2D-QFT 离散对数实验](https://crypt.lookeng.cn/#/lab?method=shor-dlog)。

## 原始文献

- Peter W. Shor, *Polynomial-Time Algorithms for Prime Factorization and Discrete Logarithms on a Quantum Computer*, [quant-ph/9508027](https://arxiv.org/abs/quant-ph/9508027).
- Robert B. Griffiths, Chi-Sheng Niu, *Semiclassical Fourier Transform for Quantum Computation*, Phys. Rev. Lett. 76 (1996), [quant-ph/9511007](https://arxiv.org/abs/quant-ph/9511007).
- Stéphane Beauregard, *Circuit for Shor's algorithm using 2n+3 qubits*, Quantum Inf. Comput. 2003, [quant-ph/0205095](https://arxiv.org/abs/quant-ph/0205095).
- Sean Hallgren, *Polynomial-Time Quantum Algorithms for Pell's Equation and the Principal Ideal Problem*, J. ACM 54 (2007), [DOI 10.1145/1206035.1206036](https://dl.acm.org/doi/10.1145/1206035.1206036).
- Daniel J. Bernstein, Jean-François Biasse, Michele Mosca, *A Low-Resource Quantum Factoring Algorithm*, PQCrypto 2017, [cr.yp.to/papers](https://cr.yp.to/papers.html#geecm).
- Alexander May, Lars Schlieper, *Quantum Period Finding is Compression Robust*, [arXiv:1905.10074](https://arxiv.org/abs/1905.10074).
- Clémence Chevignard, Pierre-Alain Fouque, André Schrottenloher, *Reducing the Number of Qubits in Quantum Factoring*, CRYPTO 2025, [ePrint 2024/222](https://eprint.iacr.org/2024/222).
- Craig Gidney, Martin Ekerå, *How to factor 2048 bit RSA integers in 8 hours using 20 million noisy qubits*, Quantum 2021, [arXiv:1905.09749](https://arxiv.org/abs/1905.09749); Craig Gidney, *How to factor 2048 bit RSA integers with less than a million noisy qubits*, [arXiv:2505.15917](https://arxiv.org/abs/2505.15917).
- Oded Regev, *An Efficient Quantum Factoring Algorithm*, [arXiv:2308.06572](https://arxiv.org/abs/2308.06572); Seyoon Ragavan, Vinod Vaikuntanathan, [arXiv:2310.00899](https://arxiv.org/abs/2310.00899); Cédric Pilatte, [arXiv:2404.16450](https://arxiv.org/abs/2404.16450).
