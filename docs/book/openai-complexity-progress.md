# OpenAI 近期复杂性研究：公开定理与 P=BQP 传闻

核查于 **2026-12-05**。本页依据 OpenAI 官方公告、原始数学稿件、固定版本的 Lean 范围说明，以及当事人的原帖核查近期成果。阅读了下列主要定理与构造，但没有重放完整 Lean 工程，也不声称独立证明所有论文。数学仓库固定于 `231fff3d84657fd4e36282e32c099d048bbe6b68`。

截至这个时点，不能把“OpenAI 已证明 P=BQP”写成事实：当事人已明确否认。但这也不意味着 OpenAI 没有相关成果。其公开稿件确实提出了固定宽度 SAT 的次指数精确计数、VP 与 VNP 的分离，以及固定有限门集下概率一的量子分解。它们分别涉及**时间指数、代数电路下界、精确量子计算**，逻辑关系需要逐项解释。

## P=BQP 传闻已有直接否认

12 月 4 日流传的消息声称 OpenAI 向情报界披露了 P=BQP，并使用“galactic”描述算法。核查这件事不能只看是否搜到论文：

- Dan Roberts 的[本人原帖](https://x.com/danintheory/status/2128996152158904401)，UTC 2026-12-04 23:33:32，明确表示没有这个结果。
- Mark Chen 的[本人原帖](https://x.com/markchen90/status/2129032404861907422)，UTC 2026-12-05 01:57:35，即美国东部 12 月 4 日晚，明确写出 OpenAI 没有证明 P=BQP，并强调仍应推进后量子密码迁移。

本轮直接取得 X 官方 oEmbed 与 syndication 接口的原帖内容、账号和时间，未仅依赖媒体转述。它们给出的是“该项传闻已被明确否认”的证据，不是一个证明 P≠BQP 的数学定理，也不应进一步猜测尚未公开的内部研究。

OpenAI 12 月 2 日的[后量子迁移联合声明](https://openai.com/index/joint-statement-post-quantum-cryptography/)支持采用 NIST PQC 标准；它本身没有公布 P=BQP、P=NP 或一般经典多项式分解算法。迁移倡议与一个具体复杂性等式的证明是两类信息。

## ETH：从指数时间改进到次指数精确计数

### 真正的输入与主定理

《The Exponential Time Hypothesis is False》的输入是有 n 个变量、m 个子句的 k-CNF，**k 固定而 n 增大**；输出是满足赋值的精确数量。2026 年 10 月 25 日修订稿的 Theorem 1.1 给出确定性算法：

时间：(n+m)^{O_k(1)} · 2^{O_k(n log log n / √log n)}。

空间：(n+m)^{O_k(1)}。

若 m≤Dn，D 也固定，则指数进一步为 O_{k,D}(n/√log n)。取 k=3，并检查计数是否大于零，就得到次指数 3-SAT 判定，反驳 ETH 的 2^{Ω(n)} 最坏情形下界假设。[原稿 pp.1–5、Theorem 1.1](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/The-Exponential-Time-Hypothesis-is-False-October-25-2026/paper.pdf)。

这里不能省略固定 k、输入规模因子或空间口径。这里给出的具体时间上界仍是超多项式形状；单有 2^{o(n)} 这一上界，不能推出 n^{O(1)}。指数比 n 小，并不说明已降到 O(log n)。因此该结果没有证明 P=NP。

### 它怎样避免直接枚举全部赋值

先把子句写成在布尔点上为 0/1 的多项式。例如 x_a∨¬x_b∨x_c 对应

Φ_e(X)=1−(1−X_a)X_b(1−X_c)，#F=Σ_{x∈{0,1}^n} Π_e Φ_e(x)。

这个表达式本身仍有 2^n 项。新构造为各子句中的变量出现位置设置随 T 变化的线性替换，在 T=0 恢复原问题，在其他选定点让变量组之间仅通过少量**共享线性测量**相互作用。固定这些测量后，各组可独立求和，再把组和相乘；随后利用低次数及 Taylor 系数插值恢复 T=0 的精确计数。

关键不是假定原公式可拆成互不相连的小块，而是构造具有所需次数、系数和共享测量界的替换，并把测量枚举、局部分组枚举、插值、精确算术及存储一并计价。论文 §§2–6 与 Appendix D 承担这些工作；只重写一个指数长的求和式，不会自动产生加速。

### Lean 与论文目前不是完全相同的指数

固定版本的[形式化范围说明](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/lean/docs/378.md)给出：对规范编码长度 L，Lean 中的机器精确计数，时间为

(L+1)^{O_k(1)} · 2^{O_k(n(log log n)²/√log n)}，

访问过的总磁带单元为 (L+1)^{O_k(1)}。这是足以反驳 ETH 的次指数界，但比修订稿的锐化界弱一项 log log n。不能把“有 Lean”理解为论文每个更强定量结论都已形式化。

10 月 26 日[官方公告](https://openai.com/index/building-scientific-understanding-with-academic-communities/)还说明，由 Impagliazzo、Paturi、Williams 牵头的独立团队将理解、审查和解释该结果。公告中安排审查，不等于本轮已核实所有独立审查完成；本页依据公开稿与范围声明描述结果。

### 对整数分解和其他问题意味着什么

有满足赋值时，可以反复固定变量、检查条件计数来找一个赋值；这解释了计数到搜索的归约。可是把一般问题归约成 SAT 后，变量数可能从输入位长 b 变成 b^c。代入 2^{o(n)} 后未必还是 2^{o(b)}，更不会自动变成 b^{O(1)}。

所以 ETH 失效会改变很多条件下界的依据，但不会逐项自动给出所有目标问题的实用算法。对分解也不能只说“分解验证可编码为 SAT，所以现在经典多项式可解”。必须展示具体编码大小和端到端成本。一般 BQP 电路的经典模拟还涉及振幅、精确/近似计数、门数与误差，不能只凭 SAT 标题推出 P=BQP。

## 精确计数怎样影响经典量子模拟

11 月 30 日，Meichanetzidis 等人的[独立技术分析](https://arxiv.org/html/2611.41566v1)专门考察了这条联系。它将上述计数结果作为输入，不是 OpenAI 自己的新论文，也不替代对计数定理的独立核验。

设电路有 q 个量子比特、G 个门。对 Clifford+T 等固定门集，作者把振幅改写成有限个计数的加权组合；每个稀疏 #3-SAT 实例的变量数 v=O(q+G)。代入所使用的计数界 exp(O(v/√log v))，当 G=o(q√log q) 时才获得关于 q 的亚指数模拟保证（Theorem 4、Corollary 7）。一般固定门集还须跟踪精确算术条件或门近似成本。

因此“电路门数是 q 的多项式”不够：若 G=q²，代入所得界就不能给出关于 q 的亚指数保证，更谈不上多项式。论文比较的常规 Shor/Regev 实现不在这个门数范围内。这只描述这一条模拟路线的保证，不是证明其他经典模拟都无法改进。

计数与判定也不能互换。振幅的加权项可能强烈抵消；每项相对准确，不保证相消后的和有足够小的加法误差。仅有更快的 SAT 是/否算法，不能直接替代这里的精确 #SAT 计数器。对分解还应比较直接将因子验证编码为 SAT 的成本，而非默认先模拟完整量子电路。

## VP≠VNP：重要的代数分离，不是布尔 P≠NP

11 月 23 日的《VP and VNP are different》讨论**形式多项式**。VP 是多项式变量数、次数的多项式族，具有多项式大小算术电路；VNP 允许将 VP 可计算的式子对多项式个布尔辅助变量的所有取值求和。电路非均匀，允许域常数，计价是域加减乘运算，不能直接当成统一布尔图灵机的位运算。

Theorem 1.1 为一个显式 VNP 多项式族给出 exp(Ω((log n)^{5/4})) 的超多项式下界，甚至允许按次数分量作 border 逼近；Corollary 1.2 转到有向 Hamiltonian cycle 多项式，以及特征不为 2 的 permanent。论文 p.3 明确说这不是布尔判定问题的分离。[原稿 pp.1–4](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/VP-and-VNP-are-different-November-23-2026/paper.pdf)。

证明的入口是将张量网络的二进制线放进欧氏空间，按长度给通信定价：若不能严格缩短，几何直接给下界；若可以缩短，则尝试压缩计算、在预算内重放并对角化。它不是用一个已经困难的预言无条件“证明难”。正式论证还需要处理任意域常数、退化电路、边界值和迭代缩短，不能把这个直觉段当成完整证明。

11 月 24 日的后续工作扩展到 VF⊊VBP⊊VP⊊VNP，相关 [Lean 范围说明](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/lean/docs/379.md)列出已形式化的精确类分离，同时明确一些更强的 border 定量下界尚未形式化。旧稿与后续稿都应保留版本差异。

VP/VNP 的类比有助理解，但**不能删去字母 V，就当成 P 与 NP 的结论**。它也没有直接分离 P/BQP，或给出经典多项式分解算法。

## 精确量子分解：概率一与固定有限门集

这项更直接关系到量子计算和整数分解。署期 9 月 25 日的《Exact quantum factoring over a fixed finite gate set》，Theorem 1.1 声明：有多项式时间均匀生成的量子电路族，对每个二进制整数 N≥2，**以概率一输出完整、带重数且排序的素因子列表**；门数和 qubit 数都有输入位长的最坏情形多项式界。

门集固定且有限：NOT、CNOT、Toffoli、H、S=diag(1,i)、它们的逆及单控制版本。输入只有 N，不要求事先提供未知阶的倍数，也没有把依赖输入的连续精确旋转当作免费门。[原稿 pp.1–4、Theorem 1.1](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/Exact-quantum-factoring-over-a-fixed-finite-gate-set-September-25-2026/main.pdf)。

### 为什么反复运行 Shor 不等于这个结论

验证因子并重复失败的量子过程，可提高成功率，却不自动保证多项式**最坏运行时间**下恰好零失败概率。将某个任意角旋转近似得越来越准，也不自动变成固定有限门集上的精确算法。

该稿先构造成功概率是可精确计算 dyadic rational，即分母为 2 的幂的有理数，的求阶试验。运行还递归生成素因子 p 的 p−1 分解等辅助记录；这些记录在生成后验证，用来计算和均衡先前转移的实际概率。分析中引用“真实辅助数据”不表示算法先拿到了它们：论文 §5.2 证明延迟检验与分析事件是同一批记录。

再用两次 dyadic 修正，使完整准备过程的成功概率**恰好为 1/4**。若 ψ 是准备态，Π 投影到成功标志，g=Πψ，则 ‖g‖²=1/4。先对成功子空间翻相位，再关于 ψ 反射，有

(2|ψ⟩⟨ψ|−I)(ψ−2g)=2g。

右边长度为 1，完全落在成功子空间，所以一次标准幅度放大后输出正确的概率为 1。反射由准备电路及其逆、零标志的相位测试实现，全部工作和历史寄存器都包含在内。[原稿 pp.15–19，Lemmas 5.1/5.3、Proposition 5.2](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/Exact-quantum-factoring-over-a-fixed-finite-gate-set-September-25-2026/main.pdf)。

这里保留事件的实际未归一化概率，再做反射；不能把它描述成免费后选择。程序也有很大的多项式参数，例如 n=max(128,输入位长)、K=n⁵、L=n¹⁰。论文明确不以实用资源改善为目标，也不主张经典确定性或随机多项式分解。

[对应 Lean 范围](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/lean/docs/279.md)公开了相同精确性、均匀性与固定门集要求。本轮读取其声明，没有重放工程。完整分解是函数/搜索任务；相应输出位或“是否存在某个阈值以下因子”等判定版本，在该文指定的固定有限门模型下可放进精确量子多项式时间类 EQP。这个结果加强的是量子一侧的精确保证，**不把量子计算变成经典计算**。

## 其他相关成果应放在各自模型里

| 工作 | 核到的内容 | 与 P/BQP 的边界 |
|---|---|---|
| [Boolean-oracle unitary synthesis](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/Polynomial-Time-Unitary-Synthesis-from-a-Boolean-Oracle-October-5-2026/paper.pdf)，Theorem 1.1 | 对每个 n，一个只依赖 n 的多项式规模量子 oracle 电路；对每个 n-qubit unitary U，可选择一个依赖 U 的 Boolean oracle，使输出 channel 的 full diamond-norm 误差≤1/2 | 量词是“先有统一电路，再为每个 U 选 oracle”；oracle 真值表/电路复杂度不受限，也未给高效经典构造。不是免费得到任意 unitary，更不是经典模拟 |
| [近四次查询分离](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/preprints/A-Nearly-Quartic-Separation-Between-Randomized-and-Quantum-Query-Complexity-October-5-2026/quartic-query-separation.pdf)，Theorem 1.1 | 总布尔函数的随机/量子查询复杂度关系 R=O((1+Q)⁴) 的指数 4 最优；每输入错误≤1/3 | 查询间计算不计价，不能推出一般统一时间类的分离或相等 |
| [超导 qubit 标定案例](https://cdn.openai.com/pdf/case-study-agentic-calibration-of-superconducting-qubits.pdf)，9 月 4 日报告、9 月 8 日公告 | GPT-5.6 Sol 经 Codex 与既有实验软件控制真实硬件，进行谱学、脉冲与相干时间测量；高信噪比效果较好，弱信号仍需研究者指导 | 是量子实验工程工作流；没有证明 P/BQP 关系，没有运行密码规模分解 |

此外，11 月 24 日仓库还公开矩阵乘法、整数乘法和强多项式线性规划等算法稿件。本页不把它们全部审完，也不把算术模型的指数改进、以弱 ETH 为条件的下界或多项式优化算法当成 P=NP/P=BQP 的直接答案。

## 怎样读这些公开材料

官方 [math 仓库说明](https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/README.md)称稿件由未公开内部模型产生，验证阶段不同，部分没有形式化，并将其定位为原始研究资料。公开论文、有形式化源码、已审读形式化陈述、本轮执行过验证、独立学界审查完成，是不同的证据层级。

本轮检查的是主要定理的输入、量词、模型、复杂度和公开范围。结论既不应停在“没有新闻所以没有成果”，也不能从真实的新定理跳到更大的等式：**ETH 反驳不是 P=NP；VP≠VNP 不是布尔 P≠NP；概率一的量子分解不是经典分解；P=BQP 的具体传闻已有当事人否认。**

[概念基础：P](#/read/complexity-p) · [概念基础：BQP](#/read/complexity-bqp)
