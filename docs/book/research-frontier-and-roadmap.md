# 前沿追踪与新算法研究路线

## 六条分解实验方向（2026-12-03）

```figure factorization-experiment-map
```

| 方向与阅读入口 | 已经得到的结果 | 下一项可核查的问题 |
|---|---|---|
| [竞赛余数 R289](#/read/case-2018) | 2018 题二的 8 个已知素因子有 74 节点的共享 Lucas–Pratt 素性证书。余下的 289 位十进制、958 位二进制合数与 $(2^{32})!$ 的最大公因子为 1，故其所有素因子均大于 $2^{32}$。独立试除亦逐一排除了 10 亿以内的全部 50,847,534 个素数。 | 确定性检查覆盖到哪一界？新增区间须说明是否与已知区间无缝衔接。 |
| [有结构的整数数列](#/read/case-2018) | 对同一余数，分别取 Fibonacci 和 Lucas 数列下标 1 到 200,000 的每一项。40 万次最大公因子计算均得 1。两列之间有代数关系，部分检验覆盖重合。 | 哪些下标和数列项已被排除？区间以外仍须另证。 |
| [ECM 算法基准](#/read/benchmark-protocol) | 新对照有 24 个教学合数，每数 3 个种子，阶段一界限 64，每法最多 2 条曲线。仿射阶段一、Montgomery 阶段一、Montgomery 加阶段二（界限 640）分别在 72 次中命中 16、26、58 次，命中因子均已验算整除。 | 同一曲线数下的收益能否在等时预算下重现？原竞赛整数的独立单核 60 秒对照中，种子 0、1、2 下原 ECM 命中数为 3、2、3，ecm2 为 4、5、4。两批试验的输入与计量方式不同。 |
| [多目标总成本](#/algorithm/fan-factories) | 以一次 GNFS 为成本单位，论文的 1024 位主项模型给出共享总成本约为 $1+k/58.5$。独立 GNFS 的基线为 $k$，首次省在 2 个目标；独立 MNFS 为 $k/1.94$，首次省在 3 个。 | 计入建表、存储及读取开销后，实际机器上的交叉批量是多少？ |
| [严格上界与参数](#/read/research-explorations-2026) | Cogentic 预印本给出的无条件期望时间上界为 $L[1/3,105]$；本站复算选定的参数约束，得到候选主项常数约 76.5。 | 降常数后能否满足论文后续引理的全部约束？[形式化章节](#/read/formalization)列出已经核验的部分。 |
| [量子分解](#/algorithm/shor) | 论文在给定纠错码、物理误差率和门时长的模型内估算量子资源。本站算例属于[经典模拟](#/read/quantum-simulation)。 | 在相同成功率假设下，物理比特、逻辑比特、演算时间各是多少？对照论文的架构与计量单位。 |

学术论文的日期和证据等级见下表。四条数学研究路线及开放问题排在时间表之后。

## 一、近期前沿进展追踪（2023–2026）

下表按“推进了哪一条边界”而非新闻热度排列，严格区分**已发表定理**、**作者声称尚待核验**、**独立形式化推进**与**工程纪录**。

| 日期 | 工作与出处 | 推进的边界 | 核心数学 / 工程机制 | 核验状态与遗留问题 |
|---|---|---|---|---|
| 2023-08 | **Regev 多维量子分解**（[arXiv:2308.06572](https://arxiv.org/abs/2308.06572)） | 量子单次电路门数从 Shor 的 $O(n^2)$ 降至 $O(n^{3/2})$ | 用 $d = O(\sqrt n)$ 个小底数做多维离散高斯量子采样，再交经典 LLL 恢复乘法关系格（[第 32 章](#/algorithm/regev)） | 原文依赖数论猜想；需 $O(\sqrt n)$ 次独立采样 |
| 2024-04 / 后续版本 | **Pilatte与Ragavan–Vaikuntanathan**（[无条件算法](https://arxiv.org/abs/2404.16450)、[空间与噪声](https://arxiv.org/abs/2310.00899v5)） | 修改后的Regev型算法可去掉原数论猜想；空间优化另有代价 | Pilatte每次调用的门数为 $O(n^{3/2}\log^3 n)$、量子比特 $O(n\log^3n)$，共 $O(\sqrt n)$ 次；RV的界和假设须分别读 | 不能把多篇工作的最好门数/空间界无条件拼成同一实现，见[量子专章](#/read/quantum-factoring) |
| 2025-05 | **Gidney RSA-2048 量子资源估计**（[arXiv:2505.15917](https://arxiv.org/abs/2505.15917)） | RSA-2048 估计压至百万物理量子比特以内、一周以内 | 近似模幂、窗口化算术、更高效率的表面码与魔态工厂布局（[第 31 章](#/algorithm/shor)） | 依赖 $10^{−3}$ 物理错误率与 $1\ μ\text{s}$ 纠错周期假设；距当前硬件仍远 |
| 2026-08 | **AlphaEvolve 矩阵乘法指数**（[arXiv:2608.16884](https://arxiv.org/abs/2608.16884)） | 方法论参照：$ω < 2.371177$ | 证明框架（laser method）由人给出，演化搜索优化 700 万参数并做有理数认证（[第 47 章](#/read/alphaevolve)） | 示范了“AI 在既定证明框架内压低理论常数”的可行范式，可直接迁移到分解常数优化 |
| 2026-09 | **GPU 数域筛刷新 RSA-260 / RSA-896 纪录**（[第 42 章](#/algorithm/gpu-nfs)） | 一般整数分解公开纪录从 829 bit 推至 896 bit（270 位） | 将 CADO-NFS 的格筛、余因子分解与 Block Wiedemann 稀疏线性代数迁至高端 GPU | 因子乘积已可独立核验；算力账单（4900 GPU 日 / 约 30 GPU 年）出自完成者；不改变 $L[1/3]$ 复杂度 |
| 2026-10 | **Streaming Regev**（[arXiv:2610.06733](https://arxiv.org/abs/2610.06733)） | Regev 路线的空间进一步压至 $4n + O(\sqrt n)$ 逻辑比特 | 流式处理多维指数与原地乘法器复用，降低电路宽度 | 理论电路构造（不含纠错开销），尚无容错级全栈对比 |
| 2026-11-05 | **Fan Factories 批量数域筛**（[本书讲解](#/algorithm/fan-factories)、[原论文 §4.1](https://storage.googleapis.com/deepmind-media/papers/Fan_Factories_Multiple_Number_Fields_in_Factorization_Factories_and_Batch_NFS.pdf#page=11)） | 预计算预算约为一次 GNFS 时，每目标指数常数约为 $1.7929$（原有 MNFS 基线约 $1.9019$） | 在多个数域间共享预计算关系工厂；代数参数优化部分据称经 Lean 核验 | 启发式分析，未实现；1024 bit 需约 $2^{75}$ 条记录存储，现实交叉点未知 |
| 2026-11-25 | **Cogentic 两篇无条件分解论文**（[随机](#/algorithm/cogentic-randomized)、[确定性](#/algorithm/cogentic-deterministic)） | 声称无条件随机 $L_N[1/3, 105]$ 与确定性 $O(\exp(3(\ln N)^{3/4}))$、确定性非剩余 $\exp(O(\sqrt{\ln p}\ln\ln p))$ | 随机多项式 + 混合大筛法/有效 Chebotarev；基 $m$ 多项式对/Gram 矩阵造 $M̃$ + 二次域/双二次域确定性分裂 | **尚待同行评议，作者 Lean 形式化未公开**；实用中不快于 GNFS |
| 2026-11-30 | **Cogentic 独立 Lean 4 形式化推进**（[第 40 章](#/read/formalization)） | 检查主论证边界并逐项消解前提 | 独立仓库 `jhparkerb/integer_factorization` 在 17 条经典假设下证出随机版主定理；本仓库 `lean/` 已用 Mathlib 证出其中 2 条（C12、C17），并形式化确定性论文初等组装层 12 条引理 | 随机版尚余 15 条分析/代数经典假设未入 Mathlib；确定性版 §4–§10 解析核心尚无公开形式化 |
| 2026-12-01 | **本仓库专题探索（常数拆解与子格搜索）**（[下一章](#/read/research-explorations-2026)） | 定位 Cogentic $c=105$ 的 $4.847×$ 自递归瓶颈并验证保余量调参下探至 $76.5$；用精确有理剪枝复现 Boneh–Durfee 最优子格与闭式极限 $α − \sqrt{α γ}$ | 独立建模 Definition 2.7 / Lemma 2.8 / Section 6 与 Herrmann–May 对角元剪枝，配套纯 Python 可复跑代码与单元测试 | 常数优化属渐近参数系统分析，转化为完整定理尚需逐条复核 §§3–5 显式常数；单项式移位极限解释了为何越过 $0.2929$ 须跳出现有代数族 |

> **如何维护这张日志：** 以后每跟进一篇新论文、一次独立复核或一项本地实验结论，只需按相同字段追加一行，同时把具体数学拆解写入对应专题章，不修改历史条目的核验口径。

## 二、探索新算法的四条现实研究路线

空泛地追求“发现经典多项式分解算法”很难形成研究反馈。把问题拆开之后，按数学门槛、可验证性与结合程序/证明助手的杠杆高低，有四条当前就能实质推进的路线。

### 路线一：格方法与多元 Coppersmith 移位多项式族的自动发现

**研究对象：** 多元小根问题（如 [Boneh–Durfee](#/algorithm/boneh-durfee) 的 $d < N^{0.292}$、多素数 RSA 小私钥、CRT 私钥 $d_p, d_q$ 部分泄露、已知素因子落在剩余类 $p \equiv r \pmod M$ 且 $M$ 接近 $N^{1/4}$ 的变体）。

**背后的数学杠杆：** 过去二十多年里，该方向大量发表在 CRYPTO / EUROCRYPT 的边界推进（Boneh–Durfee 1999、Herrmann–May 2010、Takayasu–Kunihiro 2014、May 2021），核心突破往往不是换掉 LLL，而是**构造了更优的移位多项式集合（shift polynomial sets）与子格截断策略**——通过精准剔除拉大行列式的冗余项，把格体积压低，从而在 Howgrave-Graham 条件下挤出更大的未知根上界。

**为什么适合作为第一条实战路线：**

- **评价函数完全精确：** 给定目标模方程、变量权重与一组候选移位多项式，只需做符号行列式（或三角阵对角元乘积）计算，就能在几秒内算出对应的渐近根界公式；不需要靠大样本猜测。
- **天然适配演化搜索（[AlphaEvolve 思路](#/read/alphaevolve)）：** 可以把“选择移位集 + 展开线性化关系 + 优化子格截断参数”写成搜索空间，让程序自动发现优于既有文献边界的移位组合，再用 LLL 在合成实例上验证多项式代数独立性，最后人工整理成严格定理。
- **阶段产出清晰：** 第一步复现 Boneh–Durfee ($0.284 \to 0.292$) 与 Herrmann–May 线性化的符号体积推导；第二步在多素数 RSA 或非对称泄露模型上搜索新移位族并检验是否刷新已有上界。

### 路线二：2026 无条件定理的压常数、关键引理审计与 Lean 形式化

**研究对象：** [Cogentic 随机 $L[1/3, 105]$](#/algorithm/cogentic-randomized)、[确定性 $\exp(3(\ln N)^{3/4})$](#/algorithm/cogentic-deterministic) 及其附带的确定性寻找二次非剩余子程序。

**三条具体攻关点：**

1. **压缩无条件常数（参数不等式优化）。** 随机版的常数 $105$ 极其宽松（启发式 GNFS 仅 $1.923$），确定性版的指数 $3/4$ 与常数 $3$ 同样留有大量松弛。把论文中串联各个引理的参数平衡不等式完整抽出来，写成独立的**有理数严格校验证书脚本**，看清究竟哪一条引理（例如混合大筛法的导子指数、二次特征尺度或光滑界平衡）把常数撑到了 $105$，再通过凸优化或演化搜索把常数压紧——这与 2026 年矩阵乘法指数 $ω$ 的改进走的是同一条路。
2. **核心分析模块的人工与机器审计。** 既然作者的 Lean 形式化尚未公开，对论文最核心的解析环节做独立精读本身就极具科研价值：
   - 确定性论文 §4–§6：二次域与双二次合成域上的单位枚举、Walsh–Hadamard 正性与 Burgess 型矩估计；
   - 确定性论文 §7–§10：基 $m$ 多项式对、零点密度与 Gram 矩阵正定性；
   - 随机论文的 15 条剩余 `ClassicalInputs`：排查其中哪些代数数论条目（如 Dedekind–Kummer、二次域 zeta 分解、判别式界）已可借当前 Mathlib 继续消解。
3. **独立子问题：确定性找二次非剩余。** 在 GRH 下的 $(\ln p)^2$ 与无条件新声明的 $\exp(O(\sqrt{\ln p}\ln\ln p))$ 之间，能否把确定性算法里的二次域构造简化，或检验它在中等素数上的实际行为？

### 路线三：经典计算数论机制深化与实证边界

**研究对象：** 经典确定性分解、数域筛核心组件与多目标批量分解。

1. **Harvey–Hittmeir 完整算法与三维格障碍。** 本仓库已有有限核心实现（`algorithms/harvey_hittmeir_core.py`）。把完整 Algorithm 4.6（含高阶元素构造与区间调度）补齐并实测真实常数，能彻底吃透“二维格 Gauss 约化 + 乘积树 + Bluestein 几何级数求值”如何把 $N^{1/4}$ 降到 $N^{1/5}$；进一步值得研究的理论问题是：**把二维格推广到三维格（同时打包更多同余约束）时，究竟哪一项开销阻止指数继续降到 $N^{1/6}$？**
2. **Fan Factories 的有限规模交叉点。** [Fan Factories](#/algorithm/fan-factories) 只给出了渐近常数 $1.7929$ 而没有代码实现。建立包含真实预计算时间、存储表体积、随机访问带宽和单目标下降成本的精细模型（并在小位数上做原型验证），回答“在现实硬件预算下，批量多大才真正跑赢独立 GNFS”，是一份非常干净的计算数论研究工作。
3. **GNFS 多项式选择与 ECM 预算调度。** 在严格固定外部引擎（GMP-ECM、CADO-NFS）和独立校验器的前提下，测试演化搜索能否在特定因子分布或位数区间上发现可解释且泛化的参数调度与多项式搜寻启发式（实验协议见[第 47 章](#/read/alphaevolve)与[附录实验路线](#/read/ai-roadmap)）。

### 路线四：长期开放问题池

下表把全站各章留下的核心开放问题按研究周期汇总，作为长期攻关清单：

| 层次 | 问题 | 所属数学板块 | 已有最好边界 | 下一步突破口 |
|---|---|---|---|---|
| 短期可验证（周级） | 抽离 Cogentic $L[1/3, 105]$ 的参数不等式并有理数认证压低常数 | 解析数论 + 优化 | 常数 $105$ | 识别瓶颈引理，重平衡光滑界与特征尺度 |
| 短期可验证（周级） | 在多素数 RSA / 部分泄露 / 剩余类变体上搜索更优 Coppersmith 移位多项式族 | 数的几何与格 | Boneh–Durfee $0.292$ 等 | 符号体积自动搜索 + LLL 独立性检验 |
| 中期研究（月级） | 审计并补全确定性亚指数论文 §4–§10 或随机论文剩余 15 条经典假设的 Lean 证明 | 代数/解析数论 + 形式化 | 初等层 12 条与 C12/C17 已证 | 逐段拆解 Walsh–Hadamard 与大筛法引理 |
| 中期研究（月级） | 已知所有素因子满足 $p \equiv 1 \pmod M$、$M$ 略小于 $N^{1/4}$ 时的复杂度 | 格方法 + 数论 | $M > N^{1/4}$ 为多项式时间 | 结合格约化与碰撞搜索压低 $N^{1/4−ε}$ 的指数 |
| 长期开放（年/学科级） | 压缩无条件确定性找二次非剩余的复杂度 | 解析数论 | $\exp(O(\sqrt{\ln p}\ln\ln p))$（待审）/ GRH 下 $(\ln p)^2$ | 改进二次域/多特征上的无条件特征和估计 |
| 长期开放（年/学科级） | 证明 ECM 所需的短区间 $[x, x+\sqrt x]$ 内 $L_x[1/2]$-光滑数密度 | 解析数论 | Matomäki–Radziwiłł 2015 仅得 $x^ε$-光滑存在性 | 突破短区间乘性函数与光滑界下探 |
| 长期开放（年/学科级） | 建立分解从最坏情形到平均情形的归约，或突破经典通用 $L[1/3]$ 指数墙 | 复杂性 + 代数结构 | 35 年无突破 | 寻找绕开进位/无 Frobenius 障碍的新代数表示 |

## 出处

- O. Regev, An efficient quantum factoring algorithm, 2023。[arXiv:2308.06572](https://arxiv.org/abs/2308.06572)
- C. Pilatte, An unconditional quantum factoring algorithm with subquadratic gate complexity, 2024。[arXiv:2404.16450](https://arxiv.org/abs/2404.16450)
- S. Ragavan, V. Vaikuntanathan, Space-Efficient and Noise-Robust Quantum Factoring, CRYPTO 2024。[arXiv:2310.00899v5](https://arxiv.org/abs/2310.00899v5)
- Streaming Regev, 2026。[arXiv:2610.06733](https://arxiv.org/abs/2610.06733)
- C. Gidney, How to factor 2048 bit RSA integers with less than a million noisy qubits, 2025。[arXiv:2505.15917](https://arxiv.org/abs/2505.15917)
- A. May, New RSA vulnerabilities using lattice reduction methods (博士论文) 与 M. Herrmann, A. May, Maximizing small root bounds by linearization and applications to small secret exponent RSA, PKC 2010；A. Takayasu, N. Kunihiro, Better lattice constructions for solving multivariate linear equations modulo unknown divisors, ACISP 2014。
- D. Coppersmith, N. Howgrave-Graham, S. V. Nagaraj, Divisors in residue classes, constructively, *Math. Comp.* 77 (2008)。
- Google Research, `cogentic_research_papers`, [提交 3f540f4](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers)。
- AlphaEvolve 矩阵乘法指数，2026。[arXiv:2608.16884](https://arxiv.org/abs/2608.16884)

## 2026-12-04核查补充

新[量子专章](#/read/quantum-factoring)逐项记录求阶后处理、调用次数及资源口径。Gidney资源估计除物理误差率、码周期等硬件假设，还须保留预处理小素数集合的Assumption 1及superposition mask重试估算的Assumption 2。格移位搜索的[审查记录](#/read/research-explorations-2026)修正固定区间漏搜，并明确候选行列式阈值不等于已证根恢复能力。
