# 形式化：机器检查了什么

2026 年 11 月 25 日，Google Research 公布了两篇关于整数分解的论文，各给出一条不依赖任何假设的复杂度上界（[第 34](#/algorithm/cogentic-randomized)、[35 章](#/algorithm/cogentic-deterministic)）。论文由自动证明系统 Cogentic 生成，作者说明除了最初的一句提示之外没有人参与，并称每篇都已有完整的 Lean 4 形式化。这一章说明到 2026 年 11 月 30 日为止，这些形式化里哪些是公开的，公开的部分证明了什么。

结论先说：**作者的形式化还没有公开**。一份与作者无关的形式化已经公开，它在两组写明的假设之下检查了第一条定理；它能够构建，没有 `sorry`，它的 17 条经典假设中有两条现在已经证出。第二篇论文没有公开的形式化；它不依赖解析数论的那一层——Miller 的阶测试、相容的模平方根、子群指数饱和，以及由两条主定理合成 Theorem 1.1 的一步——已经写成 Lean 证明，见本章后半。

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

- **`Primitives`**：论文 2.1 节列出的基本运算（乘法、带余除法、格约化、AKS 素性检验、抽样等）各自的代价，作为假设给出，没有从图灵机推出来。仓库没有构造满足这组假设的实例；逐条看它们都能满足。
- **`ClassicalInputs`**：17 条经典结果，作为假设给出。其中 7 条是论文命题 2.6 引用的：带误差项的素数定理、Brun–Titchmarsh 不等式、Pólya–Vinogradov 不等式、Landau–Page 定理、乘性大筛法不等式、Stark 引理、有效的 Chebotarev 密度定理。另外 10 条是论文证明里默认使用的标准事实：Dedekind zeta 函数的解析延拓（Mathlib 只有它的级数）、二次域 zeta 函数的分解、Dedekind–Kummer 定理、$ζ(β) ≠ 0$（$0 < β < 1$）、zeta 函数相同的二次域同构，以及五条关于判别式和素理想分解的结论。
- **十几个较大的步骤按论文写明的代价直接记账**，例如高斯消元，没有从基本运算搭出来。
- **没有形式化的部分**：常数可以有效计算这一条。

在提交 `ffa3ee2` 上，仓库可以构建（Mathlib v4.36.0，9464 个构建任务）。仓库自带的审计脚本逐个检查了 9118 个声明：没有依赖 `sorry` 的，没有依赖标准公理之外的公理的，主定理只依赖 `propext`、`Classical.choice`、`Quot.sound`。源码里也没有 `axiom`、`native_decide` 一类的写法。正确性和每列硬币上的时间界不用 `ClassicalInputs`；期望时间和空间的界用到它。

这份形式化检查的是论文的论证：在承认那些经典结果和基本运算代价的前提下，算法是正确的，代价的计算没有漏洞。它没有检查那些经典结果本身，也不是对作者那份形式化的验证。

### 两条假设的证明

17 条假设中的两条可以直接由 Mathlib 证出，证明对仓库原来的定义陈述，只依赖三条标准公理。

- **C17，格的判别式指数公式。** 数域 $K$ 中由两组 $ℚ$-基张成的满秩格 $H ⊆ G$，有 $disc(H) = [G : H]^2 · disc(G)$。证明：$H$ 的基用 $G$ 的基表出的矩阵 $P$ 满足 $disc(H) = (det P)^2 · disc(G)$，而 $[G : H] = |det P|$。
- **C12，判别式的塔不等式。** 子域 $F ⊆ L$ 有 $|Δ_F|^{[L:F]} ≤ |Δ_L|$。证明：Mathlib 已有 $|Δ_L| = N(𝔇_{L/F}) · |Δ_F|^{[L:F]}$（$𝔇_{L/F}$ 为相对差积），范数是正整数。

```lean
theorem Cogentic.CI.discIndexFormula : IntegerFactorization.DiscIndexFormula
theorem Cogentic.CI.absDiscrPowLe : IntegerFactorization.AbsDiscrPowLe
```

于是这份形式化的 Theorem 1.1 在其余 15 条假设之下成立（`Cogentic.CI.theorem_1_1_of_fifteen`，结论与上面的 `Theorem_1_1` 逐字相同）。剩下的 15 条里，分析数论的 8 条（素数定理、Brun–Titchmarsh、Pólya–Vinogradov、Landau–Page、大筛法、Dedekind zeta 函数的延拓、Stark 引理、Chebotarev）都远超 Mathlib 现有的内容。

## 确定性论文的初等部分

确定性论文的证明分两半。第一部分（§2–§6）证明 Theorem 1.2：已知一个被所有 $p − 1$ 整除的偶数 $M̃$，就能确定地拆开 $N$。它的核心是分析的：在 $2^K − 1$ 个二次域和它们两两的复合域里枚举单位与短的主理想生成元，用 Walsh–Hadamard 正性和二次域上的 Burgess 型估计，证明其中一定有让“活跃特征” $χ$ 取 $−1$ 的元素。第二部分（§7–§11）证明 Theorem 1.3：确定地造出这样的 $M̃$，核心是基 $m$ 多项式对、零点密度估计和 Gram 矩阵的正定性。

把这两个核心接成算法的那一层是初等的，不用任何经典解析结果。这一层写成了 Lean 4 证明（Lean v4.36.0，Mathlib；本书仓库的 [`lean/`](https://github.com/OmniCAS/integer-factorization-lab/tree/main/lean) 目录），12 条陈述由 comparator 检查：陈述与证明分开存放，证明只依赖 `propext`、`Classical.choice`、`Quot.sound`。算法写成 Lean 函数，证明的是它们的正确性。

### Miller 的阶测试

设 $N ≥ 3$ 为奇数，$M̃ = 2^t u$（$t ≥ 1$，$u$ 奇），$N$ 的每个素因子 $p$ 都满足 $(p − 1) | M̃$。论文的 SplitTest$(N, M̃, z)$ 计算 $b_0 = z^u mod N$，然后依次平方，每一步检查 $\gcd(b_k − 1, N)$。

**Lemma 3.1(1)**（`lemma_3_1_1`）：$N | z$ 时返回“平凡”；否则返回 $N$ 的一个非平凡因子，或返回 $r ≤ t$ 和 $b_0 ≡ z^u$，使 $b_0$ 模 $N$ 的每个素因子 $p$、每个素数幂因子 $p^a$ 的乘法阶都恰为 $2^r$，且 $r ≥ 1$ 时 $b_0^{2^{r−1}} ≡ −1 \pmod N$。

**Lemma 3.1(2)**：设 $N$ 至少有两个不同的素因子。“活跃特征”是：若各 $v_2(p − 1)$ 不全相等，取 $v_2(p−1)$ 最大的素因子 $p$，$χ(z) = (z/p)$；若全相等，取最小的两个素因子 $p_1, p_2$，$χ(z) = (z/p_1)(z/p_2)$。凡 $χ(z) = −1$，测试一定给出因子。

```lean
theorem Cogentic.Det.lemma_3_1_2 {N M : ℕ} (hNodd : Odd N) (hN3 : 3 ≤ N)
    (h2 : 2 ≤ N.primeFactors.card) (hMeven : Even M) (hM0 : 0 < M)
    (hP : ∀ p, p.Prime → p ∣ N → p - 1 ∣ M) (z : ℤ) (hz : Cogentic.activeChar N z = -1) :
    ∃ g, Cogentic.splitTest N M z = .factor g ∧ 1 < g ∧ g < N ∧ g ∣ N
```

证明经过一个更一般的判据（`lemma_3_1_2_general`）：只要有素因子 $p, p'$，$(z/p) = −1$，并且 $v_2(p'−1) < v_2(p−1)$，或 $v_2(p'−1) ≤ v_2(p−1)$ 且 $(z/p') = 1$，测试就给出因子。理由是：若测试返回 $r$，则 $(z/p) = −1$ 迫使 $r ≥ v_2(p−1)$，而 $2^r$ 整除 $p' − 1$，$(z/p') = 1$ 时还整除 $(p'−1)/2$。

### 相容的模平方根

**Lemma 3.1(3)**（`lemma_3_1_3`）：再设 $N$ 的素因子都大于第 $K$ 个素数 $q_K$。对 $q_0 = −1, q_1 = 2, …, q_K$ 运行测试，再逐位求离散对数，结果要么是 $N$ 的因子，要么对 $𝔽_2^K$ 的每个非零向量 $ℓ$ 给出无平方因子的整数 $d_{ℓ} ≠ 1$ 和 $s_{ℓ} ∈ (ℤ/Nℤ)^×$：$d_{ℓ}$ 整除 $q_1 ⋯ q_K$，各 $d_{ℓ}$ 互不相同，$s_{ℓ}^2 ≡ d_{ℓ} \pmod N$；对 $ℓ_1 ≠ ℓ_2$，

$$d_{ℓ_1+ℓ_2} = d_{ℓ_1} d_{ℓ_2} / \gcd(|d_{ℓ_1}|, |d_{ℓ_2}|)^2,   s_{ℓ_1} s_{ℓ_2} ≡ η_{12} s_{ℓ_1+ℓ_2} \pmod{N}$$

其中 $η_{12} = \gcd(|d_{ℓ_1}|, |d_{ℓ_2}|)$，两数都为负时取其相反数。这些平方根给出 $2^K − 1$ 个二次域 $ℚ(\sqrt{d_{ℓ}})$ 到 $ℤ/Nℤ$ 的环同态，并且两两在双二次域上相容；论文的第 4、5 节就在这些域里寻找 $χ = −1$ 的见证。

### 子群指数饱和

**Lemma 11.1** 是 Theorem 1.3 的最后一步：一旦对足够多的素数 $ℓ ∈ (B_0/2, B_0]$ 有 $ℓ^{M^*} ≡ 1 \pmod N$，把 $M^*$ 乘上所有不超过 $K_{idx}$ 的素数幂 $L_{idx} = ∏_{p ≤ K_{idx}} p^{e_p}$（$p^{e_p} ≤ K_{idx} < p^{e_p+1}$），就得到被每个 $p − 1$ 整除的数。

```lean
theorem Cogentic.Det.lemma_11_1 {N B₀ Kidx Mstar : ℕ} (hN9 : 9 ≤ N) (hB₀ : 20 ≤ B₀)
    (hK : (B₀ : ℝ) * Real.exp (Real.log N / Real.log B₀ * Real.log (6 * Real.log N)) ≤ Kidx)
    (hPmin : ∀ p, p.Prime → p ∣ N → Kidx < p)
    (Pok : Finset ℕ) (hPok : ∀ ℓ ∈ Pok, ℓ.Prime ∧ (B₀ : ℝ) / 2 < ℓ ∧ ℓ ≤ B₀)
    (hcard : (B₀ : ℝ) / (6 * Real.log B₀) ≤ Pok.card)
    (hM : ∀ ℓ ∈ Pok, (ℓ : ZMod N) ^ Mstar = 1) :
    (∀ p, p.Prime → p ∣ N → p - 1 ∣ Mstar * Cogentic.Lidx Kidx) ∧
    Real.log (Cogentic.Lidx Kidx) ≤ 2 * Kidx * Real.log 4
```

证明的要点：取 $k = ⌊\ln(p−1)/\ln B_0⌋$，$P_{ok}$ 中 $k$ 个素数（可重复）的乘积都小于 $p$，互不相同，又都是 $X^d − 1$（$d = \gcd(M^*, p−1)$）的根，所以 $d$ 不小于这样的重集个数 $C(|P_{ok}| + k − 1, k) ≥ (B_0/(6 \ln N))^k$；于是 $(p−1)/d < K_{idx}$，它整除 $L_{idx}$。论文用的是这些乘积生成的子群，结论相同。论文里 $\ln M̃ = \ln M^* + (1 + o(1)) K_{idx}$ 这一句要用素数定理，没有包括在内。

### 由两条主定理得到 Theorem 1.1

§11.3 先去掉偶数和完全幂，再对剩下的 $N$（奇合数、非完全幂，所以 $N ≥ 9$）运行 Theorem 1.3 的算法，得到因子或 $M̃$，最后用 Theorem 1.2(a) 的算法拆开。形式化把两条主定理写成对抽象算法与抽象代价的规格 `Thm13Spec`、`Thm12aSpec`，证明：

```lean
theorem Cogentic.Det.theorem_1_1_correct {Aexp : ℕ → Cogentic.ExpOutput} {costExp : ℕ → ℝ}
    {Asplit : ℕ → ℕ → ℕ} {costSplit : ℕ → ℕ → ℝ} (h13 : Cogentic.Thm13Spec Aexp costExp)
    (h12 : Cogentic.Thm12aSpec Asplit costSplit) {N : ℕ} (h4 : 4 ≤ N) (hc : ¬ N.Prime) :
    1 < Cogentic.Afactor Aexp Asplit N ∧ Cogentic.Afactor Aexp Asplit N < N ∧
      Cogentic.Afactor Aexp Asplit N ∣ N

theorem Cogentic.Det.theorem_1_1_cost {Aexp : ℕ → Cogentic.ExpOutput} {costExp : ℕ → ℝ}
    {Asplit : ℕ → ℕ → ℕ} {costSplit : ℕ → ℕ → ℝ} (h13 : Cogentic.Thm13Spec Aexp costExp)
    (h12 : Cogentic.Thm12aSpec Asplit costSplit) (c12 : ℕ → ℝ)
    (hc12 : ∃ C₀ : ℝ, ∀ N, 4 ≤ N → c12 N ≤ C₀ * Real.log N ^ 5) :
    ∃ Cfac : ℝ, ∀ N, 4 ≤ N → ¬ N.Prime →
      Cogentic.factorCost c12 Aexp costExp costSplit N ≤
        Cfac * Real.exp (3 * Real.log N ^ (3 / 4 : ℝ))
```

另有论文的第二种写法 $T(N) ≤ \exp(c(N) (\ln N)^{3/4} (\ln \ln N)^{1/4})$、$c(N) → 0$（`theorem_1_1_littleO`），以及两条规格可以同时满足（`specs_satisfiable`，所以上面的定理不是空话）。这里的代价只是实数：定理检查的是代价的合成——$\ln M̃ ≤ \exp((\ln N)^{0.65})$ 时，$e^{C (\ln N)^{1/2} \ln \ln(N+16)} (\ln M̃)(\ln N)^2$ 被 $e^{3(\ln N)^{3/4}}$ 吸收——不检查哪个算法真能在这些代价内完成。指数里的 3 只来自 Theorem 1.3。

Theorem 1.2(b) 的输出检验也在其中（`theorem_1_2b_check`）：对奇素数 $p$ 和 $1 ≤ z ≤ p − 1$，$z^{(p−1)/2} mod p = p − 1$ 当且仅当 $(z/p) = −1$。

### 没有形式化的部分

Theorem 1.2(a) 与 Theorem 1.3 本身：第一部分 §4–§6（单位与主理想的枚举、理想特征的扩张与 Walsh–Hadamard 正性、二次域上的 Burgess 型估计），第二部分 §7–§10（阶提取 TryPair、多项式对与参数表、零点密度与光滑数分布、Gram 矩阵正定）。位运算次数也没有形式化。所以确定性算法的主定理仍然只有论文里的证明；已经机器检查的是把它组装起来的部分。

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
- 确定性论文初等部分的 Lean 证明，以及 C12、C17 的证明：本书仓库的 [`lean/`](https://github.com/OmniCAS/integer-factorization-lab/tree/main/lean) 目录，Lean 4 v4.36.0 与 Mathlib v4.36.0。陈述在 `lean/Challenge/Deterministic.lean`、`lean/Challenge/ClassicalInputs.lean`，证明在 `lean/CogenticLean/`，comparator 配置在 `lean/comparator/`（两组共 15 条陈述），对应的自然语言证明在 `lean/docs/proofs.md`。
- Google DeepMind，`formal-quantum-computation`，[提交 489edc7](https://github.com/google-deepmind/formal-quantum-computation/tree/489edc7039aa4cdded53724b39ea90e33d2c88b4)：`QuantumComputation/Algorithms/QFT/Verification.lean`。Apache-2.0。对应的论文是 [arXiv:2611.09822](https://arxiv.org/abs/2611.09822)。
- Cogentic 系统本身：[arXiv:2609.40324](https://arxiv.org/abs/2609.40324)。
