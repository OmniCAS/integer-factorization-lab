# AI 发现算法：有哪些证据

AI 系统对算法已经有真实的贡献，但证据的强弱差别很大。最可靠的是可以逐项检验的精确构造，例如 AlphaEvolve 给出的 4×4 复矩阵 48 次乘法分解。其次是复杂度上界，有的附带形式化证明，长证明本身还没有被独立审完。数量最多的是工程加速，几乎都是作者自己报告的数字，没有被独立重复。共同的做法是让 AI 提出程序或构造，再用独立的工具筛掉错误。对整数分解，目前没有 AI 发现的新分解算法；最接近的是把数域筛搬到 GPU 上的工程工作。

## 三类证据

| 工作 | 改进的是什么 | 证据 |
|---|---|---|
| AlphaEvolve 2025 | 精确构造、固定规模的乘法次数 | 公开证书，本书独立精确检查 |
| AlphaEvolve 2026 | 矩阵乘指数 ω 的上界 | 作者的有理数认证，证书尚未公开 |
| Claude 发现的 3SUM/APSP 算法 | 新的渐近上界 | 专家署名论文、Lean 形式化、独立的后续论文 |
| 形式化验证的量子程序 | 逻辑资源、查询轮数 | 冻结的 Lean 规格与公开验证库 |
| KernelEvolve | 特定硬件上的内核与生产吞吐 | 作者报告，含负收益 |
| CUDA Agent | 用强化学习训练写 CUDA 内核 | 统一的多轮评测，作者报告 |
| Google 基础设施中的 AlphaEvolve | 调度、内核、电路、存储 | 作者的生产测量 |
| Cognition GPU 数域筛 | 完整的分解流水线 | 完成了 RSA-260，源码公开 |

这几类数字不能放进同一个“提速榜”。渐近上界说的是规模增长时的阶；乘法次数说的是固定格式下的算术量；内核加速说的是固定设备和形状下的时间；端到端收益还包括其他阶段、重试和人工。

## 可以精确检验的构造

**AlphaEvolve 2025。** 它把 4×4 复矩阵乘法的秩从递归 Strassen 的 49 降到 48，把 11 维相切球的存在性下界从 592 提高到 593。两项结果都有公开数据，本书用自己写的整数程序逐项核对过：张量分解的 4096 个系数全部精确相等，593 个球的 175528 个点对全部通过整数距离检验（[证书核验](ai-certificate-checks.md)）。这证明了构造正确，没有重复发现过程，也不说明它们最优。

AI 没有直接输出矩阵系数。Gemini Flash 和 Pro 修改的是一个梯度搜索器的初始化、损失、优化器和参数；最好的搜索器再生成低秩分解。候选程序保存在数据库里，按多个指标保持多样性，逐级在更大规模和更多随机种子上评估；连续优化得到的系数恢复成整数或半整数，再检验张量恒等式。这是由语言模型引导的进化搜索。问题、初始程序和评估器由人给出，AlphaEvolve 本身的代码没有公开，发现 rank 48 的总计算量也没有给到可以重算的程度。

48 是复数乘法的次数，不能写成 48 次实数乘法，也不对应 GPU 上的某个百分比。Dumas 等人随后用代数变换得到有理系数的版本，2026 年的后续工作又减少了加法。新颖性也有限：Kaporin 在 2024 年已报告同一格式的 rank 48 数值构造，两者是否完全等价没有检查过。

**早期的工作。** AlphaTensor（2022）用树搜索发现矩阵乘分解，在 GF(2) 上 4×4 只需 47 次乘法，算术域不能省略。FunSearch（2023）在固定骨架内进化优先级函数，改进了 cap set 构造和若干装箱分布下的启发式，没有证明新的最坏情形近似比。67 个数学问题的后续研究承认有些问题没有达到文献结果，有些改进用传统方法也能得到。一项 2026 年的人机研究记录了 11 位数学家三个月里 2300 多次实验，问题的定义、评分漏洞的识别和结果的解释仍然是人的工作。非语言模型的方法同样有效：Flip Graphs 用随机游走改进了矩阵乘方案。

## 复杂度结果

**AlphaEvolve 2026 与矩阵乘指数。** 论文给出 ω < 2.371177，比对照的 2.371339 低 0.000162。理论框架仍是已有的 laser method 和 combination-loss。关键的一步是人做的：重写参数化和可微目标，把树状计算张量化，递归层数从 3 增到 4，变量从约 2.5 万增到 700 万。仅用 JAX 自动微分和 Adam 就得到约 0.000097 的改进，余下的部分由 AlphaEvolve 改写优化程序得到，每个候选单 GPU 约 5 小时。作者把解恢复成有理数，用有向的有理界检查约束，浮点评分不当作证明。论文说证书和验证代码正在准备发布，还没有人独立重算。这个指数和 BLAS 的实际速度无关。

**Claude 发现的 3SUM 与 APSP 算法。** Alman 和 Vassilevska Williams 报告：在 word RAM、O(log n) 位字长的模型下，多项式有界整数的 3SUM 可以确定性地在 O(n^1.9992) 内解决，多项式有界整数权的 APSP 在 O(n^2.9995) 内解决。论文和作者的讲座摘要都说明算法最初由内部的 Claude 发现；那次自主会话原本的任务是改进一个密码构造，产生了 1600 万个输出 token。两位作者理解、简化并加强了算法，选择了已有的归约，承担论文的责任。

核心想法是只计算薄矩阵乘积里需要的那些条目：从 Schönhage 的十次乘法恒等式和 Coppersmith 式的递归出发，不为没有请求的输出做整套计算，再通过稀疏三角形等已有归约推广到 3SUM 和 APSP。论文指向一个 Lean 库，列出主定理和依赖；形式化里的 APSP 指数是 2.99942，摘要用的是更松的 2.9995。76 页的证明没有被独立审完，Lean 库也没有被独立重建。Chan 等人随后给出避开矩阵乘法的整数 3SUM 随机算法，这说明同行在发展这个结果。如果成立，它会改变细粒度复杂度里大量条件下界的前提，但没有任何 CPU 或 GPU 上的速度证据。它也不说明整数分解会有同样的突破。

**待审的重大声明。** OpenAI 在 11 月 24 日发布了矩阵乘指数恰为 9/4、线性规划有强多项式算法等新稿，附带 Lean 目标规格。ω = 9/4 的范围说明要求形式多项式恒等式，并写明对每个 n ≥ 2 的特定门数下界没有形式化。强多项式 LP 的范围限于有理数 RAM 上的可行性与优化。这些证明、依赖和语义映射都没有被独立审查，官方说明也承认部分未形式化的结果可能有问题。规格文件里的 `sorry` 是待证的目标，不是失败的证明。分解方面，Cogentic 的两篇论文声称严格的复杂度结果（[第 34 章](#/algorithm/cogentic-randomized)、[第 35 章](#/algorithm/cogentic-deterministic)），关键的采样、光滑性和平方认证证明还没有被独立审查。

## 形式化验证的量子程序

大规模量子程序无法用经典模拟逐例测试（[第 31 章](#/read/quantum-simulation)），所以候选必须附带正确性和资源的证明。研究者先冻结 Lean 规格；Gemini 4 Carbon 团队提出算法，根据验证错误修改；外部验证器检查定理、依赖和公理，防止改题、添公理或虚报成本。

例子是 25 位定点 arcsin，误差不超过 1.25e−7，最终用 100 个逻辑比特、3698 个 T 门，Q×T = 369800。AI 先在可以模拟的门集里搜索，再借 Lean 扩大门集，改了查表组件，整体又降约 11%。宣传中的“290 倍”是相对一个特定分段多项式旧基线而言，作者指出用近期的子程序，旧基线还能再降至多约 3 倍。Grover 方面的改进是特定并行多目标模型下的期望 oracle 轮数，find-any 峰值 1.22 倍、find-all 峰值 2.57 倍，没有突破平方根下界。Q×T 是容错假设下的逻辑资源，不是硬件上的时间。

## 作者报告的工程加速

以下数字都来自作者，没有被独立重复。

**KernelEvolve（Meta）。** 搜索 Triton 等内核，语言模型根据编译错误、数值比较和性能剖析改写，收益来自算子融合、减少显存读写、布局和分块，不改变运算的阶。在 H100、FP16、形状 2048×96×96×200 上，卷积对 conv1d 快 2.30 倍，对优化过的 conv2d 快 1.62 倍，数值容差 atol=1e−4、rtol=5e−4，搜索 300 步。分布外的形状只有基线的 0.49 到 0.63 倍，MI350 上对 conv2d 只有 1.06 倍。论文 v4 表 8 有一行 0.148ms 对 0.313ms 却标为 1.0 倍，相除约 0.47 倍，需要作者澄清。公司博客报告的生产收益是 NVIDIA 推理吞吐提高 60% 以上、某广告模型 MTIA 训练吞吐提高 25% 以上。

**CUDA Agent。** 不是单次提示，而是用强化学习训练模型写 CUDA：从库算子组合生成约 6000 个任务，基于 Seed1.6，先单轮 RL，再多轮 PPO。奖励先看数值正确，再看是否明显快于 eager 和 compile；评测器受文件权限保护。在 KernelBench 的 250 个任务上，正确率 98.8%，快于 torch.compile 的比例 96.8%，正确解的几何平均加速 2.11 倍。这是每个任务在最多 200 轮交互里取最好的正确解，不含错误任务，也不含生成和训练成本。摘要写的更快比例是 100/100/92，表 1 是 97/100/90。模型 230B 总参数、23B 激活参数，训练 150 步。数值检查的容差是 atol=rtol=1e−2，对要求精确输出的整数运算没有意义。

**Google 基础设施中的 AlphaEvolve。** Borg 调度里，AI 改写候选机器的排序启发式，减少资源碎片，作者报告平均回收全 fleet 计算资源的 0.7%。Gemini 的 Pallas 分块启发式局部平均快 23%，对应训练总时间降 1%。一个 GPU 注意力内核在特定配置下快约 32%。TPU 电路中去掉了多余的位，下游综合工具也独立发现了同样的优化。Spanner 的 LSM 合并启发式使写放大降低 20%，这是写入量的比例，不是延迟。回放数据、工作负载和代码都没有公开。ArchAgent 研究缓存替换时发现代理会利用模拟器的漏洞，Magellan 进化编译器的决策逻辑；评估器和系统模型要和候选一起接受审查。

**AlphaDev（2023）** 搜索汇编序列，改进了小规模排序部件并进入 libc++，不改变 n log n 的阶。Neri 给出了反例，推翻了 Sort3 “没有更短程序”的说法。

## 对整数分解意味着什么

**Cognition 的 GPU 数域筛**是与分解最直接相关的工作（[第 38 章](#/algorithm/gpu-nfs)）。多个 Devin 代理把成熟的 GNFS 流水线移到 GPU，改动覆盖多项式选择、格筛、过滤、GF(2) 上的 block Wiedemann 和平方根，以 CPU 参考输出和阶段基准为依据迭代。它完成了 RSA-260（260 位十进制，862 bit），给出的因子乘积已经核对过。按作者的附录，计算量 643+3813+467=4923 GPU 天，墙钟约 15.6 天；开发约 3 周、233 个会话、14450 ACU，人发了 3328 条消息搭建基准、拆分任务和纠错。“成本低约 10 倍”是作者相对 CPU 历史记录的估计，没有同硬件的独立对比。作者没有声称发现了新的渐近算法。一次成功也不说明同样位数的数都同样容易。

从这些例子能得到几条做法：先把问题变成能可靠裁判的对象，如精确恒等式、证书、程序等价或冻结的证明规格，性能另测；选对表示的层级，搜索构造器、优化器或启发式，往往比直接搜索对象有效；廉价的反馈引导搜索，强验证决定结果；保留多样的候选和失败；与随机搜索、调参和专家规则在同样的预算下比较；单独检查新颖性和泛化。这是从上述案例归纳的，不是任何论文证明过的规律。

用到分解上，比较稳妥的起点有三条：按因子大小自适应地组合算法，局部优化数域筛的某一个阶段，用精确证书搜索构造或辅助引理（[实验路线](number-theory-experiment-roadmap.md)）。分解的输出容易验证，但这只保证结果正确；证明一个方法在一般输入上更快要难得多。Cogentic 要先审关键引理；[Fan Factories](#/algorithm/fan-factories) 要把预计算、空间和目标数量的摊销分开；GPU 的收益要把筛选、过滤和线性代数一起算。可能的数学目标见[第 41 章](#/read/polynomial-entrypoints)。

## 出处

- AlphaEvolve 2025：[原报告](https://arxiv.org/abs/2506.13131v1)、[官方结果与核验数据](https://github.com/google-deepmind/alphaevolve_results)；后续：[Dumas 等](https://arxiv.org/abs/2506.13242v7)、[2026 后续](https://arxiv.org/abs/2609.12027v2)；先前的数值构造：[Kaporin 2024](https://journals.rcsi.science/2686-9543/article/view/269374)。
- AlphaEvolve 2026 矩阵乘指数：[原论文](https://arxiv.org/abs/2608.16884)。
- 3SUM/APSP：[Alman–Vassilevska Williams](https://arxiv.org/abs/2610.06783)、[作者讲座摘要](https://fds.yale.edu/events/theory-colloquium-talk-josh-alman-columbia-truly-subquadratic-3sum-and-truly-subcubic-apsp-via-triangles-in-sparse-lopsided-graphs/)、[Lean 库](https://github.com/anthropics/formal-math/tree/main/3sum-apsp)、[Chan 等的后续](https://arxiv.org/abs/2610.42012v2)。
- 量子程序：[原论文](https://arxiv.org/abs/2611.09822v3)、[官方说明](https://deepmind.google/blog/finding-faster-quantum-algorithms-with-agents-and-formal-verification/)、[验证库](https://github.com/google-deepmind/formal-quantum-computation)。
- KernelEvolve：[论文](https://arxiv.org/abs/2512.23236v4)、[Meta 工程博客](https://engineering.fb.com/2026/04/02/developer-tools/kernelevolve-how-metas-ranking-engineer-agent-optimizes-ai-infrastructure/)。
- CUDA Agent：[论文](https://cuda-agent.github.io/static/pdf/CUDA_Agent_Arxiv_Version.pdf)、[项目页](https://cuda-agent.github.io/)。
- Google 基础设施：[2025 论文 §3.3](https://arxiv.org/abs/2506.13131v1)、[2026 更新](https://deepmind.google/blog/alphaevolve-impact/)、[ArchAgent](https://arxiv.org/abs/2602.22425)、[Magellan](https://arxiv.org/abs/2601.21096)。
- Cognition：[Eric Lu 的文章](https://cognition.com/blog/factoring-rsa-260)、[公开的 CADO-NFS 分支](https://github.com/cognition-research/cado-nfs-public)。
- 早期工作：[AlphaTensor](https://www.nature.com/articles/s41586-022-05172-4)、[AlphaDev](https://www.nature.com/articles/s41586-023-06004-9)、[FunSearch](https://www.nature.com/articles/s41586-023-06924-6)、[Neri 的反例](https://arxiv.org/abs/2307.14503)、[Flip Graphs](https://arxiv.org/abs/2212.01175)、[67 个数学问题](https://arxiv.org/abs/2511.02864v3)、[2026 人机研究](https://arxiv.org/abs/2605.05921v2)。
- 待审声明：[OpenAI 发布记录](https://github.com/openai/math/blob/main/history.md)、[ω = 9/4 原稿](https://github.com/openai/math/blob/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/paper.pdf)与[范围说明](https://github.com/openai/math/blob/main/lean/docs/379.md)、[强多项式 LP 原稿](https://github.com/openai/math/blob/main/preprints/Strongly-polynomial-linear-programming-November-24-2026/paper.pdf)与[范围说明](https://github.com/openai/math/blob/main/lean/docs/380.md)、[官方 README](https://github.com/openai/math)、[Cogentic 论文](https://github.com/google-research/google-research/tree/master/cogentic_research_papers)。
- 逐项比较的数据：[代表工作比较表](../../content/data/representative-work-comparison.csv)、[来源清单](../../content/data/ai-source-register.csv)。
