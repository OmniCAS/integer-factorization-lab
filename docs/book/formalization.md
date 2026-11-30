# 形式化：机器检查了什么

2026 年 11 月 25 日，Google Research 公布了两篇关于整数分解的论文，各给出一条不依赖任何假设的复杂度上界（[第 34](#/algorithm/cogentic-randomized)、[35 章](#/algorithm/cogentic-deterministic)）。论文由自动证明系统 Cogentic 生成，作者说明除了最初的一句提示之外没有人参与，并称每篇都已有完整的 Lean 4 形式化。这一章说明到 2026 年 11 月 30 日为止，这些形式化里哪些是公开的，公开的部分证明了什么。

结论先说：**作者的形式化还没有公开**；一份与作者无关的形式化已经公开，它在两组写明的假设之下检查了第一条定理。

## 两条定理

**随机算法。** 有一个零错误的 Las Vegas 算法，对每个整数 $N ≥ 2$ 输出完整的素因子分解 $N = p_1^{e_1} ⋯ p_k^{e_k}$，以概率 1 停机，最坏情形的期望时间不超过 $L_N[1/3, 105]$，工作空间不超过 $L_N[1/3, 40]$。这里

$$L_x[α, c] = exp( c · (ln x)^α · (ln ln x)^{1−α} )$$

而“$T(N) ≤ L_N[α, c]$”的意思是 $ln T(N)$ 与 $(ln N)^α (ln ln N)^{1−α}$ 之比的上极限不超过 $c$。输出的每个素因子用 AKS 检验确定地证明，并乘回去与 $N$ 比对。

**确定性算法。** 有一个确定性算法，对每个合数 $N ≥ 4$ 输出一个非平凡因子 $d$，$1 < d < N$，最坏情形的位运算次数为 $O(exp(3 (ln N)^{3/4}))$。同一篇论文还给出两个结论：已知一个被所有 $p − 1$（$p$ 取遍 $N$ 的素因子）整除的偶数 $M$ 时，可以在 $exp(O((ln N)^{1/2} ln ln N)) · (ln M)(ln N)^2$ 次位运算内拆开 $N$；对每个奇素数 $p$，可以在 $exp(O((ln p)^{1/2} ln ln p))$ 次位运算内确定地求出一个模 $p$ 的二次非剩余。

同一批还有一篇关于有限域离散对数的论文：对固定特征 $p$ 的有限域 $F_{p^n}$，期望位运算次数为 $exp((2 + o(1)) (ln n)^2 / ln ln ln n)$。

## 作者的形式化：已宣布，未公开

三篇论文的说明文件用同一句话：证明的完整形式化已经完成，只依赖 Mathlib，将在另一份提交中公布。随机算法与离散对数两篇注明 Lean 4 的版本是 v4.35.0，确定性算法一篇是 v4.33.0。

在固定的提交 [`3f540f4`](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers) 上，这三个目录各自只有一份说明文件和一份论文 PDF，没有 Lean 源码。Google Research 与 Google DeepMind 的公开仓库中也没有找到对应的形式化。

所以目前对这两条定理，外人能读到的是论文本身，不能读到、也不能运行作者所说的机器证明。

## 一份独立的形式化

仓库 [`jhparkerb/integer_factorization`](https://github.com/jhparkerb/integer_factorization/tree/ffa3ee26ed37c86f1a654211eb4306a4bac30747)（提交 `ffa3ee2`，2026 年 11 月 30 日）用 Lean 4 v4.36.0 和 Mathlib 形式化了随机算法那篇论文。它的说明写明自己与论文作者无关，也不是论文所说的那一份。

它证明的定理是

```lean
def Theorem_1_1 : Prop :=
  ∀ (prim : Primitives) (_hC : ClassicalInputs),
    (∀ N ≥ 2, (Factor prim N).Halts) ∧
    (∀ N ≥ 2, ∀ ω r, (Factor prim N).out ω = some r → r = sortedFactorization N) ∧
    (∃ C₁ : ℝ, ∀ N ≥ 2, ∀ ω, ((Factor prim N).time ω : ℝ≥0∞) ≤
      ENNReal.ofReal (C₁ * N * Real.logb 2 N ^ 3)) ∧
    LeL13Paper (fun N => (Factor prim N).expTime) 105 ∧
    LeL13Paper (fun N => ((Factor prim N).worstSpace : ℝ≥0∞)) 40

theorem theorem_1_1_of_classical : Theorem_1_1
```

用文字说：`Factor` 是论文定义 6.1 里的算法，写成一个带计时和随机硬币的计算。对每个 $N ≥ 2$，它在每一列硬币上都停机；只要停机，输出就是 $N$ 的按素数从小到大排列的分解；每一列硬币上的时间不超过 $C_1 · N · (log_2 N)^3$；期望时间不超过 $L_N[1/3, 105]$；最坏工作空间不超过 $L_N[1/3, 40]$。

这个结论有前提，都写在定理的陈述里或仓库的文档里。

- **`Primitives`**：论文 2.1 节列出的基本运算（乘法、带余除法、格约化等）各自的代价，作为假设给出，没有从图灵机推出来。
- **`ClassicalInputs`**：论文引用的 17 条经典结果，作为假设给出，没有在 Lean 里证明。其中有带误差项的素数定理、Brun–Titchmarsh 不等式、Pólya–Vinogradov 不等式、Landau–Page 定理、乘性大筛法不等式、Dedekind zeta 函数的解析延拓、Stark 引理、有效的 Chebotarev 密度定理、Dedekind–Kummer 定理，以及几条关于二次域与判别式的结论。
- **十几个较大的步骤按论文写明的代价直接记账**，例如高斯消元，没有从基本运算搭出来。
- **没有形式化的部分**：常数可以有效计算这一条。

仓库的说明称全库没有 `sorry`，主定理只依赖 Lean 的三条标准公理 `propext`、`Classical.choice`、`Quot.sound`。本书没有在本机构建这个仓库，这两点引自它的说明。

这份形式化检查的是论文的论证：在承认那些经典结果和基本运算代价的前提下，算法是正确的，代价的计算没有漏洞。它没有检查那 17 条经典结果本身，也不是对作者那份形式化的验证。

第二篇论文（确定性算法）没有找到公开的形式化。

## 相关的两项

**量子 Fourier 变换的验证。** Google DeepMind 的 [`formal-quantum-computation`](https://github.com/google-deepmind/formal-quantum-computation/tree/489edc7039aa4cdded53724b39ea90e33d2c88b4)（提交 `489edc7`）是一个用量子 Hoare 逻辑描述并验证量子程序的 Lean 4 库。其中验证了量子 Fourier 变换的程序：定理 `wp_qftProgGen_const` 给出这段程序对任意常值可观测量的最弱前置条件，它等于该可观测量被整个变换的酉矩阵共轭。量子 Fourier 变换是 [Shor 算法](#/algorithm/shor)里求周期的那一步；库中没有 Shor 算法或求阶本身。

**批量数域筛的参数。** [第 37 章](#/algorithm/fan-factories)的论文说明其中参数优化的代数部分经过 Lean 检查，光滑性等假设仍是启发式的。没有找到公开的 Lean 源码。

## 这对分解意味着什么

这些定理不改变任何实际计算。$L_N[1/3, 105]$ 的指数与数域筛相同，常数 105 对 1.923；按领先项计算，它要到 $N$ 有大约 $10^{13}$ 位时才低于 1992 年已经证明的 $L_N[1/2, 1]$。确定性算法的 $exp(3 (ln N)^{3/4})$ 要到 $N$ 超过两万位时才低于此前最好的 $N^{1/5}$。本书的程序没有实现这两种算法，也没有哪一步依赖它们。

它们改变的是能够证明的范围：三十多年里，“一般整数可以在 $L[1/3]$ 时间内分解”一直只有启发式的论证。如果这两篇论文成立，这句话就成了定理。它们是否成立，要等作者的形式化公开、有人独立复核，或者论文通过评议。

## 查过哪些地方

2026 年 11 月 30 日：Google Research 仓库的 `cogentic_research_papers` 目录及其全部提交；GitHub 上 `google-research`、`google-deepmind`、`google` 三个组织中与 Lean、分解有关的仓库；按“integer factorization lean”“factoring lean4”“cogentic”等关键词检索到的仓库。除上面列出的之外，还有几个个人仓库自称给出这两条定理的“证书”，本书没有查阅，不作引用。

## 出处与许可

- Google Research，`cogentic_research_papers`，[提交 3f540f4](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers)：[随机算法](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers/integer_factorization)、[确定性算法](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers/deterministic_factoring_l34)、[离散对数](https://github.com/google-research/google-research/tree/3f540f420bfae7e6ce48365a68d0ae003feb2f87/cogentic_research_papers/discrete_logarithm)。论文按 CC-BY-4.0 发布，目录其余内容按 Apache-2.0。
- Jason Parker 与 Claude，`integer_factorization`，[提交 ffa3ee2](https://github.com/jhparkerb/integer_factorization/tree/ffa3ee26ed37c86f1a654211eb4306a4bac30747)：定理陈述在 `IntegerFactorization/Statement.lean`，证明在 `IntegerFactorization/Main.lean`，假设在 `ClassicalInputs.lean` 与 `CostModel.lean`，记账的步骤在 `docs/costs.md`，与论文的差别在 `docs/DEVIATIONS.md`。Apache-2.0。
- Google DeepMind，`formal-quantum-computation`，[提交 489edc7](https://github.com/google-deepmind/formal-quantum-computation/tree/489edc7039aa4cdded53724b39ea90e33d2c88b4)：`QuantumComputation/Algorithms/QFT/Verification.lean`。Apache-2.0。对应的论文是 [arXiv:2611.09822](https://arxiv.org/abs/2611.09822)。
- Cogentic 系统本身：[arXiv:2609.40324](https://arxiv.org/abs/2609.40324)。
