# 单向函数：密码学的地基

密码学里几乎每一条安全性定理都是条件定理：“如果某个函数容易计算、难以求逆，这个方案就是安全的。”这个前提叫做单向函数存在。这一章回答围绕它的几个问题：它和 P ≠ NP 是什么关系，只凭它能造出哪些密码工具、造不出哪些，分解在其中处在什么位置。

结论先说：

- **单向函数是现代密码学的最小假设。** 伪随机数、对称加密、消息认证、数字签名、承诺，每一种都可以由任意一个单向函数造出来；反过来，每一种的存在都推出单向函数存在。
- **它比 P ≠ NP 强。** 单向函数存在推出 P ≠ NP，反方向不知道。P ≠ NP 只说每个算法在某些实例上失败；单向函数要求随机生成的实例几乎都难，而且生成实例的人同时知道答案。
- **公钥加密和密钥交换需要更多。** 只把单向函数当黑盒使用，造不出密钥交换（Impagliazzo–Rudich），也造不出抗碰撞哈希（Simon）。实际的公钥密码靠的是带陷门的具体数学结构：分解（RSA、Rabin）、离散对数（Diffie–Hellman）、格（ML-KEM）。
- **分解提供两样东西。** 两个随机素数之积是单向函数的候选，RSA 与 Rabin 是陷门的候选。但它只是一个平均情形的假设：“随机生成的 $N$ 难分解”没有被归结为“最难的 $N$ 难分解”，格问题则有这样的归约。

## 单向函数是什么

### 定义

函数 $ν(n)$ 叫做可忽略的，如果对每个多项式 $p$，当 $n$ 充分大时 $ν(n) < 1/p(n)$，例如 $2^{−n}$ 和 $n^{−log n}$。

**定义（单向函数）。** 函数 $f: \{0,1\}^* → \{0,1\}^*$ 是单向的，如果

1. 有一个确定性多项式时间算法对所有输入计算 $f$；
2. 对每个概率多项式时间算法 $A$，存在可忽略函数 $ν$，使

$$Pr[ f(A(1^n, f(x))) = f(x) ] ≤ ν(n)$$

概率取在均匀的 $x ∈ \{0,1\}^n$ 与 $A$ 自己的随机性上。

定义里的每一处都有分量。概率取在**随机输入**上：$f$ 可以在许多输入上容易求逆，只要这些输入只占可忽略的比例，这就是“平均情形”。$A$ 只需找到**任何一个**原像，不必是原来的 $x$。$1^n$ 告诉 $A$ 输入的长度，使它的运行时间按 $n$ 计算，即使 $f$ 把输入压得很短。

**弱单向函数**只要求攻击者以不可忽略的概率失败：存在多项式 $q$，使每个概率多项式时间算法求逆失败的概率至少是 $1/q(n)$。

**例。** 乘法 $f_{mult}(x, y) = x y$，$x$、$y$ 是 $n$ 位整数。随机整数大多含小因子，所以 $f_{mult}$ 在许多输入上可能容易求逆；但它至少是弱单向的：

**命题。** 若任何概率多项式时间算法分解两个随机 $n$ 位素数之积的成功概率都可忽略，则 $f_{mult}$ 是弱单向的。

证明。由素数定理，$n$ 位整数中素数的比例约为 $1/(n ln 2) > 1/n$，所以 $x$、$y$ 都是素数的概率大于 $1/n^2$。这时 $N = x y$ 的因子只有 $1, x, y, N$，其中 $1$ 与 $N$ 都不是 $n$ 位数，所以 $N$ 的 $n$ 位因子对只有 $(x, y)$ 与 $(y, x)$。设算法 $A$ 求逆 $f_{mult}$ 失败的概率小于 $1/(2n^2)$。在 $x$、$y$ 都是素数的条件下，它失败的条件概率小于 $(1/(2n^2))/(1/n^2) = 1/2$，也就是以大于 $1/2$ 的概率分解两个随机素数之积，与假设矛盾。所以每个算法失败的概率至少是 $1/(2n^2)$。∎

弱单向性可以放大：

**定理（Yao 1982）。** 若弱单向函数存在，则单向函数存在。具体地，设每个算法求逆 $f$ 失败的概率至少是 $1/q(n)$，取 $t = n q(n)$，则

$$F(x_1, …, x_t) = (f(x_1), …, f(x_t))$$

是单向的。

证明梗概。设 $A$ 以不可忽略的概率 $ε$ 求逆 $F$。构造 $B$ 求逆 $f$：给定 $y$，随机选位置 $i$，其余位置填 $f(x_j)$（$x_j$ 随机），把 $y$ 放在第 $i$ 位，运行 $A$，若它返回的第 $i$ 个分量是 $y$ 的原像就输出。称 $x$ 是“好的”，如果对 $y = f(x)$，这样一次尝试成功的概率至少是 $ε/(2t)$。

- 若好的 $x$ 占比至少 $1 − 1/(2q)$：$B$ 重复 $2tn/ε$ 次，在好的输入上失败的概率至多 $e^{−n}$，总失败概率小于 $1/(2q) + e^{−n} < 1/q$，与 $f$ 的弱单向性矛盾。
- 否则坏的 $x$ 占比大于 $1/(2q)$。$A$ 成功时，要么 $t$ 个分量全是好的，概率至多 $(1 − 1/(2q))^t ≤ e^{−n/2}$；要么某个分量是坏的。对每个坏的 $x$，把它放在各个位置时 $A$ 成功的条件概率之和小于 $t · ε/(2t) = ε/2$，所以后一种情形的概率小于 $ε/2$。于是 $ε < e^{−n/2} + ε/2$，与 $ε$ 不可忽略矛盾。∎

### 置换、函数族与陷门

- **单向置换**：对每个 $n$，$f$ 是 $\{0,1\}^n$ 上的双射。这时 $f(x)$ 本身均匀分布，原像唯一。
- **单向函数族**：数论里的候选天然带参数。一个函数族由三个多项式时间算法给出：$Gen(1^n)$ 生成参数 $i$（例如模数 $N$ 与指数 $e$，或素数 $p$ 与生成元 $g$），$Samp(i)$ 在定义域 $D_i$ 中随机取元素，$f_i$ 计算函数值。单向指对随机的 $i$ 与随机的 $x ∈ D_i$，求逆成功的概率可忽略。把 $Gen$ 与 $Samp$ 用掉的随机串当作输入，函数族就成为一个单向函数，所以两种说法等价。
- **陷门函数族**：$Gen$ 同时输出陷门 $t_i$，有了 $t_i$ 就能高效求逆 $f_i$。RSA：$f_{N,e}(x) = x^e mod N$，陷门是私钥指数 $d$。Rabin：模 Blum 整数 $N = p q$（$p ≡ q ≡ 3 (mod 4)$）的平方映射限制在二次剩余上是置换，陷门是 $p$、$q$。

陷门置换族直接给出公钥加密。设 $h$ 是 $f_i$ 的硬核位（后文），加密一位 $b$ 时随机取 $x$，密文是 $(f_i(x), h(x) ⊕ b)$。持有陷门的人求出 $x$ 再算 $h(x)$；其他人分不清 $h(x)$ 与随机位，所以分不清 $b$。

## 单向函数与 P ≠ NP

### 单向函数存在推出 P ≠ NP

**定理。** 若单向函数存在，则 P ≠ NP。更强地，NP 不含于 BPP。

证明。设 $f$ 多项式时间可算。语言 $L_f$ 由三元组 $(y, 1^n, w)$ 组成，条件是存在以 $w$ 为前缀的 $x ∈ \{0,1\}^n$ 使 $f(x) = y$。它在 NP 中，$x$ 本身就是证据。若 P = NP，就有多项式时间算法判定 $L_f$。给定 $y$，从空前缀开始，每次问“前缀后面接 0 是否仍在 $L_f$ 中”，是就接 0，否则接 1，$n$ 步之后得到一个原像。只要 $y$ 在 $f$ 的像里，这个算法就成功，所以 $f$ 不是单向的。若只假设 NP ⊆ BPP，同样逐位扩展，把每一步的出错概率压到 $2^{−2n}$ 即可。∎

求逆是一个 NP 搜索问题：给出原像，谁都能核对。所以 NP 一旦容易，单向函数就不存在。

### 反过来为什么推不出

P ≠ NP 与单向函数之间隔着三层。

1. **最坏情形与平均情形。** P ≠ NP 只说每个多项式时间算法在**某些**实例上出错；密码需要它在随机生成的实例上几乎总是出错。许多 NP 完全问题在自然的随机实例上很容易，例如随机图里的哈密顿圈几乎总能在多项式时间内找到（Angluin–Valiant）。
2. **带答案的实例。** 即使某个 NP 问题在某个分布下平均难，密码还要求能高效生成“实例连同答案”：使用者先选 $x$，再公开 $f(x)$。平均难却造不出带答案的难实例，是可以想象的（下文的 Pessiland）。
3. **已知的障碍。** 由 NP 难度推出单向函数，自然的做法是一个归约：一个调用求逆器的多项式时间算法，用它解 SAT。Bogdanov 与 Trevisan 证明，若这类归约是非自适应的（询问事先确定），多项式谱系就坍塌；Akavia、Goldreich、Goldwasser 与 Moshkovitz 证明，非自适应地把 NP 归约到求逆任何函数，会推出 NP ⊆ coAM。所以这条路即使走得通，也需要自适应的或者非黑盒的新论证。

### 一个失败的例子：Merkle–Hellman 背包

子集和问题是 NP 完全的：给定正整数 $a_1, …, a_n$ 与 $s$，问能否选出若干个 $a_i$ 使和为 $s$。Merkle 与 Hellman 1978 年用它造公钥加密：

- 私钥是一个超递增序列 $w_1, …, w_n$（每项大于前面各项之和）、一个大于 $∑ w_i$ 的模数 $M$ 和一个与 $M$ 互素的乘数 $r$；
- 公钥是 $a_i = r w_i mod M$（再打乱次序）；
- 加密 $n$ 位明文 $m$：$c = ∑ m_i a_i$；
- 解密：$r^{−1} c mod M = ∑ m_i w_i$，超递增序列上的子集和从最大项往下贪心就能解出。

1982 年 Shamir 给出多项式时间的攻击：由公钥找出任意一对 $(r', M')$，使 $r' a_i mod M'$ 也是超递增的，这样的伪陷门同样能解密。次年 Lagarias 与 Odlyzko 用格基约化处理一般的低密度子集和：密度 $n / log_2 max a_i < 0.6463$ 时，有最短向量预言就能解几乎所有实例；Coster 等人后来把界提高到 0.9408。

教训有三条。NP 完全只说最难的实例难，密钥生成产生的却是一个很小的、有结构的实例族。陷门本身就是结构，结构可以被找出来。密度这样的参数决定平均情形的难度，而它在 NP 完全性的证明里根本不出现。

### 分解在 NP ∩ coNP 中

分解的判定形式 FACT：给定 $N$ 与 $k$，问 $N$ 是否有不超过 $k$ 的素因子。对 $k$ 二分查找，就能用它求出因子。

**命题。** FACT ∈ NP ∩ coNP。若 FACT 是 NP 难的，即使只是在多项式时间图灵归约的意义下，也有 NP = coNP。

证明。$N$ 的完整素因子分解 $N = p_1^{e_1} ⋯ p_r^{e_r}$ 至多有 $log_2 N$ 个素因子，乘回去就能核对，每个 $p_j$ 的素性可以用 AKS 在多项式时间内核对。由唯一分解，这张清单既是“是”的证据（某个 $p_j ≤ k$），也是“否”的证据（所有 $p_j > k$）。所以 FACT ∈ NP ∩ coNP。

设 SAT 能由一个调用 FACT 预言的多项式时间算法判定。构造非确定性算法：照常运行它，每次询问预言时，猜出答案连同上面的证据并核对，核对失败的分支拒绝。存活的分支上每个预言答案都是对的，而且至少有一个分支存活，所以所有存活分支给出同一个正确的 SAT 答案。把最后的接受与拒绝对调，就得到判定 SAT 补集的非确定性多项式时间算法。于是 coNP ⊆ NP，取补得 NP = coNP。∎

NP = coNP 会让多项式谱系坍塌到第一层，一般相信它不成立，所以一般不认为分解是 NP 难的。Brassard 1979 年对单向置换做了同样的观察：问“$y$ 的原像的第 $i$ 位是不是 1”，原像本身同时是“是”与“否”的证据。所以若单向置换存在，则 P ≠ NP ∩ coNP；求逆单向置换若是 NP 难的，则 NP = coNP。这个障碍只对答案唯一、可以核对的函数成立；对一般的单向函数，只知道上面那些针对特定归约方式的障碍。

分解、单向置换、格密码所依赖的近似格问题（见后文）都落在 NP ∩ coNP 中。答案唯一、能够核对，使这些问题适合做密码；同样的性质把它们放进了 coNP，使它们不太可能是 NP 难的。

## 由单向函数能造出什么

### 硬核位

单向函数可以泄露输入的一部分，例如 $f(x) = (g(x), x_1)$。所谓**硬核谓词**是一个由 $x$ 容易算出、由 $f(x)$ 却猜不出的位：任何高效算法猜对它的概率不超过 $1/2$ 加一个可忽略量。

**定理（Goldreich–Levin 1989）。** 设 $f$ 是单向函数，令 $g(x, r) = (f(x), r)$，$x$ 与 $r$ 同长。则 $g$ 是单向的，并且内积

$$b(x, r) = ⟨x, r⟩ = ∑ x_i r_i mod 2$$

是 $g$ 的硬核谓词。

证明梗概。设 $A$ 由 $(f(x), r)$ 猜 $⟨x, r⟩$ 的成功概率是 $1/2 + ε$。由平均论证，至少 $ε/2$ 比例的 $x$ 满足：对随机的 $r$，$A$ 猜对的概率至少 $1/2 + ε/2$。固定这样一个 $x$，记 $y = f(x)$，下面恢复 $x$。

- 若 $A$ 的成功率超过 $3/4$，事情很简单：由 $⟨x, r⟩ ⊕ ⟨x, r ⊕ e_i⟩ = x_i$，$A(y, r) ⊕ A(y, r ⊕ e_i)$ 以大于 $1/2$ 的概率等于 $x_i$，对许多随机 $r$ 取多数即可。
- 成功率只略高于 $1/2$ 时，两次调用的错误会叠加。办法是只调用一次，另一半自己猜。取 $k = log_2(m + 1)$ 个随机串 $s_1, …, s_k$，对每个非空子集 $J$ 令 $r_J$ 为 $s_j$（$j ∈ J$）的异或；这 $m$ 个串均匀且两两独立。猜出 $k$ 个位 $σ_j = ⟨x, s_j⟩$，共 $2^k = m + 1$ 种猜法，逐一尝试；猜对时 $⟨x, r_J⟩$ 就是对应 $σ_j$ 的异或，已知。用它与 $A(y, r_J ⊕ e_i)$ 的异或作为 $x_i$ 的一票，对 $J$ 取多数。每一票正确的概率至少 $1/2 + ε/2$，各票两两独立，由 Chebyshev 不等式多数出错的概率至多 $1/(m ε^2)$；取 $m = 2n/ε^2$，$n$ 个位同时正确的概率至少 $1/2$。每种猜法给出一个候选 $x$，用 $f$ 核对。

总时间是 $n$ 与 $1/ε$ 的多项式，于是 $f$ 以不可忽略的概率被求逆，矛盾。∎

### 伪随机生成器

**定义。** $G: \{0,1\}^n → \{0,1\}^{ℓ(n)}$，$ℓ(n) > n$，多项式时间可算，并且对每个概率多项式时间区分器 $D$，

$$|Pr[D(G(s)) = 1] − Pr[D(u) = 1]| ≤ ν(n)$$

其中 $s$ 与 $u$ 分别在 $\{0,1\}^n$ 与 $\{0,1\}^{ℓ(n)}$ 上均匀。

**由单向置换构造（Blum–Micali 1984，Yao 1982）。** 设 $f$ 是单向置换，$b$ 是它的硬核位。则对 $n$ 的任意多项式 $ℓ$，

$$G(s) = b(f^{ℓ−1}(s)), …, b(f(s)), b(s)$$

是伪随机生成器。

证明梗概。Yao 证明，一个分布是伪随机的，当且仅当没有高效算法能由前面的位以明显高于 $1/2$ 的概率预测下一位：把输出从一端起逐位换成随机位（混合论证），相邻两步之差就是一次预测。这里前面的位 $b(f^{ℓ−1}(s)), …, b(f^{j+1}(s))$ 都能由 $f^{j+1}(s) = f(f^j(s))$ 算出，而 $f$ 是置换，$z = f^j(s)$ 均匀。所以预测下一位 $b(z)$ 就是由 $f(z)$ 预测 $b(z)$，与硬核性矛盾。∎

**定理（Håstad–Impagliazzo–Levin–Luby 1999）。** 伪随机生成器存在，当且仅当单向函数存在。

容易的一半在本节末。难的是由任意单向函数构造：$f$ 不是置换时，$f(x)$ 的分布未知，给定 $f(x)$ 后 $x$ 还剩多少随机性也未知。HILL 引入“伪熵”，即看上去比实际更多的熵，再用两两独立的哈希把它抽出来。构造是多项式的，但种子长度是 $n$ 的一个很高次的多项式。

### 伪随机函数：GGM 构造

伪随机函数族 $\{F_k\}$：密钥 $k$ 随机，攻击者可以自适应地询问 $F_k$ 在任意点的值，却无法把它与真随机函数（每个输入的值独立均匀）区分开。

**构造（Goldreich–Goldwasser–Micali 1986）。** 设 $G: \{0,1\}^n → \{0,1\}^{2n}$ 是伪随机生成器，把输出分成左右两半 $G(s) = G_0(s) ‖ G_1(s)$。对输入 $x = x_1 x_2 ⋯ x_n$，

$$F_k(x) = G_{x_n}(⋯ G_{x_2}(G_{x_1}(k)) ⋯)$$

在深度为 $n$ 的完全二叉树上，从根 $k$ 出发，按 $x$ 的各位向左或向右走，每一步用 $G$ 把当前结点的串扩成两个子结点的串，取对应的一半；走到的叶子上的串就是函数值。

**为什么安全。** 设攻击者 $A$ 询问 $q$ 次，区分优势为 $δ$。定义混合 $H_j$：深度 $j$ 的结点上放真随机串（用到时才抽取），深度 $j$ 以下按 $G$ 计算。$H_0$ 就是 $F_k$，$H_n$ 是真随机函数。$H_j$ 与 $H_{j+1}$ 只在深度 $j$ 被访问过的结点上不同：在 $H_j$ 中它们的子结点由 $G$ 算出，在 $H_{j+1}$ 中是随机的。$A$ 至多访问 $q$ 个这样的结点，所以区分 $H_j$ 与 $H_{j+1}$ 等于区分 $q$ 个 $G(s)$ 与 $q$ 个随机的 $2n$ 位串；再用一次混合论证，优势至多是单个 $G$ 的区分优势的 $q$ 倍。合起来，$δ$ 至多是 $G$ 的区分优势的 $n q$ 倍，仍然可忽略。∎

### 对称加密与消息认证

有了伪随机函数 $F_k: \{0,1\}^n → \{0,1\}^n$：

- **加密。** $Enc_k(m) = (r, F_k(r) ⊕ m)$，每次随机取 $r$。把 $F_k$ 换成真随机函数后，只要挑战密文的 $r$ 没有在攻击者见过的密文中出现（$q$ 次询问下出现的概率至多 $q/2^n$），$F(r) ⊕ m$ 就是一次一密。所以它在选择明文攻击下安全，代价只多出伪随机函数的区分优势。
- **认证。** 对 $n$ 位消息，$Mac_k(m) = F_k(m)$。真随机函数在没问过的点上的值均匀，伪造成功的概率是 $2^{−n}$；换回 $F_k$ 同样只多出区分优势。长消息分块链接（例如以长度开头的 CBC-MAC）；先加密、再对密文认证，就得到抵抗选择密文攻击的加密。

### 数字签名：从 Lamport 到 Merkle 树

**Lamport 一次性签名（1979）。** 设 $f$ 是单向函数，消息长 $ℓ$ 位。

- 私钥：$2ℓ$ 个随机 $n$ 位串 $x_{i,b}$，$i = 1, …, ℓ$，$b ∈ \{0, 1\}$；
- 公钥：$y_{i,b} = f(x_{i,b})$；
- 签名消息 $m = m_1 ⋯ m_{ℓ}$：公开 $σ = (x_{1,m_1}, …, x_{ℓ,m_{ℓ}})$；
- 验证：对每个 $i$ 检查 $f(σ_i) = y_{i,m_i}$。

**定理。** 若 $f$ 是单向函数，Lamport 签名在一次选择消息攻击下不可伪造：攻击者看到公钥，请求一条自选消息 $m$ 的签名，然后给出另一条消息 $m' ≠ m$ 的有效签名，成功概率可忽略。

证明。设攻击者 $A$ 的成功概率为 $ε$。构造求逆算法 $I$，输入 $y = f(x)$，$x$ 随机且 $I$ 不知道。

1. 随机选位置 $i^* ∈ \{1, …, ℓ\}$ 与位 $b^* ∈ \{0, 1\}$。对其余 $2ℓ − 1$ 个位置自己生成 $x_{i,b}$ 与 $y_{i,b}$，令 $y_{i^*,b^*} = y$。
2. 把公钥交给 $A$。$A$ 请求 $m$ 的签名：若 $m_{i^*} = b^*$，$I$ 放弃；否则 $I$ 知道所需的全部原像，给出签名。
3. $A$ 输出 $(m', σ')$。若签名有效且 $m'_{i^*} = b^*$，则 $f(σ'_{i^*}) = y$，$I$ 输出 $σ'_{i^*}$。

所有 $y_{i,b}$ 都是 $f$ 在随机输入上的值，分布相同，所以 $A$ 看到的公钥与真实情形同分布，并且 $(i^*, b^*)$ 与 $A$ 看到的一切独立。设想 $I$ 知道全部原像、从不放弃，这正是真实的攻击实验，$A$ 以概率 $ε$ 伪造。伪造成功时 $m' ≠ m$，取第一个使 $m'_i ≠ m_i$ 的位置 $i$；$(i^*, b^*)$ 恰为 $(i, m'_i)$ 的概率是 $1/(2ℓ)$。这时 $m_{i^*} = m_i ≠ b^*$，$I$ 并不需要 $x_{i^*,b^*}$，设想的实验与 $I$ 的实际运行完全一致，$I$ 得到 $y$ 的原像。所以 $I$ 的成功概率至少是 $ε/(2ℓ)$，$f$ 单向，$ε$ 可忽略。∎

一次性是本质的：签过两条在第 $i$ 位不同的消息，这一位的两个原像就都公开了。

**Merkle 树。** 要签许多条消息，Merkle 把 $2^d$ 个一次性公钥挂在一棵二叉哈希树的叶子上：叶子是 $h(pk_j)$，内部结点是两个子结点拼接后的哈希，公钥只是根。第 $j$ 条消息用第 $j$ 个一次性密钥签，签名附上 $pk_j$ 和从这片叶子到根的 $d$ 个兄弟结点；验证者核对一次性签名，再沿路径算到根。伪造者要么在某个一次性公钥下伪造，打破了 Lamport；要么拿出不同的叶子与路径算出同一个根，那么路径上某一层有 $h$ 的一对碰撞。长消息先哈希再签，用的也是抗碰撞性。

**只用单向函数。** 抗碰撞哈希比单向函数强（后文）。Naor 与 Yung 1989 年注意到，如果每次哈希的钥匙都在被哈希的内容确定之后才随机选取，需要的只是**目标抗碰撞**：给定事先固定的 $x$ 和随机钥匙 $k$，找不到 $x' ≠ x$ 使 $h_k(x') = h_k(x)$。他们由单向置换造出这种哈希，并把树改造成每一处只用到目标抗碰撞；Rompel 1990 年由任意单向函数造出这种哈希。签名者记录用到第几片叶子的状态也可以去掉：每个结点的一次性密钥由伪随机函数从结点的位置算出（Goldreich 1986）。

**定理（Naor–Yung 1989，Rompel 1990）。** 若单向函数存在，则存在在适应性选择消息攻击下不可伪造的数字签名。

NIST 2024 年的 SLH-DSA（FIPS 205）是这条路线的实用形式：一次性与少次签名挂在多层 Merkle 树上，密钥由伪随机函数导出，不需要状态。它的安全性论证依赖所用哈希函数的若干具体性质，不只是单向性。

### 承诺

承诺像一个上锁的盒子：发送者现在把一位 $b$ 锁进去，对方看不见（隐藏）；以后打开时不能换成另一位（绑定）。

**构造（Naor 1991）。** 设 $G: \{0,1\}^n → \{0,1\}^{3n}$ 是伪随机生成器。接收者先发一个随机串 $r ∈ \{0,1\}^{3n}$。发送者随机取种子 $s$，承诺 0 时发 $c = G(s)$，承诺 1 时发 $c = G(s) ⊕ r$；打开时公开 $b$ 与 $s$。

- **隐藏（计算意义）。** $G(s)$ 与 $G(s) ⊕ r$ 都与均匀串不可区分，所以 $c$ 不泄露 $b$。
- **绑定（统计意义）。** 发送者能作弊，当且仅当存在 $s_0$、$s_1$ 使 $G(s_0) = G(s_1) ⊕ r$，即 $r = G(s_0) ⊕ G(s_1)$。这样的 $r$ 至多 $2^{2n}$ 个，在 $\{0,1\}^{3n}$ 中的比例至多 $2^{−n}$。所以对随机的 $r$，即使发送者的计算能力无限，能作弊的概率也至多 $2^{−n}$。∎

### 反方向：这些工具都推出单向函数

Impagliazzo 与 Luby 1989 年证明，伪随机生成器、能加密比密钥更长的消息的对称加密、签名、承诺，每一种的存在都推出单向函数存在。两个最简单的情形：

- **伪随机生成器推出单向函数。** 先用上面的迭代把输出拉长到 $2n$ 位，$G$ 本身就是单向的。若 $A$ 以概率 $ε$ 由 $G(s)$ 找出原像，区分器“检查 $G(A(y)) = y$”在 $y = G(s)$ 上以概率 $ε$ 输出 1；而对随机的 $2n$ 位串，$y$ 落在 $G$ 的像里的概率至多 $2^n/2^{2n} = 2^{−n}$。
- **签名推出单向函数。** 把密钥生成算法用的随机串映到它输出的公钥。若能求逆，就得到一个生成同一公钥的随机串，由它算出的私钥同样签得出能通过验证的签名，这就是伪造。

| 工具 | 由单向函数造出 | 推出单向函数 |
|---|---|---|
| 伪随机生成器 | HILL 1999 | 是 |
| 伪随机函数 | GGM 1986，经由伪随机生成器 | 是 |
| 对称加密、消息认证 | 由伪随机函数 | 是（Impagliazzo–Luby 1989） |
| 数字签名 | Lamport 1979，Naor–Yung 1989，Rompel 1990 | 是 |
| 承诺 | Naor 1991，经由伪随机生成器 | 是（Impagliazzo–Luby 1989） |
| 公钥加密、密钥交换 | 黑盒地不行（Impagliazzo–Rudich 1989） | 是 |
| 抗碰撞哈希 | 黑盒地不行（Simon 1998） | 是 |

前五行的存在彼此等价，都等价于单向函数存在。后两行严格地更强，至少对黑盒构造是如此。

## 单向函数推不出什么

### 密钥交换与公钥加密

公钥密码能做对称密码做不到的事：两个从未见过面的人，在被窃听的信道上商定一个共同的秘密。Diffie 与 Hellman 1976 年提出这个问题，同时提出了陷门单向函数的概念。

**定理（Impagliazzo–Rudich 1989）。** 设各方只能通过询问一个随机函数（随机预言）来使用“单向函数”。若 P = NP，任何这样的密钥交换协议都能被一个只做多项式次询问的窃听者攻破。随机预言以压倒性的概率是单向的，所以，一个只把单向置换当黑盒使用、安全性证明也只用到黑盒求逆的密钥交换构造，会同时证明 P ≠ NP。

直观是这样的：双方唯一的共同资源是那个随机函数，他们之间能形成的秘密只可能来自两人都询问过的点；有求解 NP 能力的窃听者，能根据通信记录推测出这些共同的点并亲自去问。Barak 与 Mahmoody 2009 年把代价算准了：双方一共询问 $n$ 次时，窃听者询问 $O(n^2)$ 次就够。这个平方是能达到的，例子是 Merkle 1978 年发表的“谜题”：Alice 在 $n^2$ 个点中随机询问 $n$ 个并公开函数值；Bob 随机询问，大约 $n$ 次后碰上其中一个值，告诉 Alice 是哪一个，这个值的原像就是共同的密钥；窃听者要找到这个原像，平均要问约 $n^2/2$ 个点。所以只有单向函数的世界里，密钥交换的优势至多是平方级的，而密码需要超多项式级的优势。

### 抗碰撞哈希

抗碰撞哈希族：对随机选取的压缩函数 $h_k$，找不到 $x ≠ x'$ 使 $h_k(x) = h_k(x')$。它推出单向函数：若 $h$ 把 $2n$ 位压到 $n$ 位，能由 $h(x)$ 找原像的算法所找到的原像，大约以至少一半的概率不等于 $x$，这就是一对碰撞。反方向不行：

**定理（Simon 1998）。** 存在一个预言，相对于它单向置换存在，而抗碰撞哈希不存在。

这个预言由一个随机置换和一个找碰撞器组成：找碰撞器接受任何一个可以调用该置换的电路，返回它的一对随机碰撞。可以证明找碰撞器对求逆这个置换没有帮助，却直接打破一切哈希。所以只把单向置换当黑盒的构造造不出抗碰撞哈希。

具体的数论结构却可以。Damgård 1987 年与 Goldwasser–Micali–Rivest 1988 年用**无爪置换对**造抗碰撞哈希。取 Blum 整数 $N = p q$，$p ≡ 3 (mod 8)$，$q ≡ 7 (mod 8)$，在模 $N$ 的二次剩余上定义 $f_0(x) = x^2 mod N$ 与 $f_1(y) = 4 y^2 mod N$。一个“爪”$f_0(x) = f_1(y)$ 意味着 $x^2 ≡ (2y)^2$，于是 $x ≡ ±2y$ 分别模 $p$ 与模 $q$ 成立。$x$ 的 Jacobi 符号是 1，而 $2y$ 与 $−2y$ 的都是 $−1$，所以两处的符号不能一致，$gcd(x − 2y, N)$ 是 $N$ 的真因子：找爪等于分解。离散对数给出 $H(a, b) = g^a u^b$（碰撞给出 $u$ 的离散对数），格上 Ajtai 的函数 $A x mod q$ 也是抗碰撞的（后文）。

### 陷门从哪里来

公钥密码实际上建立在几个具体结构上：

- **RSA。** $x ↦ x^e mod N$，陷门是 $d$。求逆（RSA 问题）不比分解难，是否与分解一样难不知道。
- **Rabin。** 模 Blum 整数的平方，陷门是 $p$、$q$。求逆与分解等价：能对随机的 $r^2$ 开方的人，以 $1/2$ 的概率得到 $s ≠ ±r$，$gcd(r − s, N)$ 就是因子（[第 4 章](#/read/cryptography)）。
- **Diffie–Hellman。** 公开 $g^a$、$g^b$ 后双方都能算出 $g^{ab}$。它给出密钥交换与 ElGamal 加密，本身不是陷门函数。
- **格。** Ajtai 的函数 $f_A(x) = A x mod q$（$x$ 是短向量）在知道格 $\{z: A z ≡ 0 (mod q)\}$ 的一组短基时可以求逆，并能按正确的分布抽取原像（Gentry–Peikert–Vaikuntanathan 2008）；NIST 2022 年选定的 Falcon 签名用的就是这种陷门。ML-KEM 走另一条路：Regev 的带误差学习加密，私钥直接解出明文，不经过陷门函数。

所以公钥加密并不需要陷门**函数**：Diffie–Hellman 与带误差学习的加密都是例子。Gertner、Malkin 与 Reingold 2001 年证明，黑盒地从公钥加密造不出陷门函数。陷门置换是公钥加密的充分条件，不是必要条件。

### Impagliazzo 的五个世界

Impagliazzo 1995 年把“我们活在哪个世界里”分成五种，分界正是这一章的几个问题：

| 世界 | 什么成立 | 有哪些密码 | 分解 |
|---|---|---|---|
| Algorithmica | P = NP，或者 NP 在实际意义上同样容易 | 没有 | 容易 |
| Heuristica | NP 在最坏情形难，但在任何可高效抽样的分布上平均容易 | 没有 | 随机生成的模数平均容易 |
| Pessiland | 有平均难的 NP 问题，但没有单向函数 | 没有 | 随机生成的模数平均容易 |
| Minicrypt | 单向函数存在，公钥加密不存在 | 对称密码、签名、承诺 | 随机 Blum 模数平均容易，否则 Rabin 给出公钥加密 |
| Cryptomania | 公钥加密存在 | 全部 | 可以是难的 |

在 Heuristica 与 Pessiland 里分解随机模数必须容易，是因为随机素数之积难分解会给出单向函数（下一节）。在 Minicrypt 里它也必须容易，是因为 Rabin 的平方映射会给出公钥加密。所以只要随机的 Blum 模数确实难以分解，我们就在 Cryptomania；格上的带误差学习确实难，也是如此。离散对数确实难只给出单向函数，Diffie–Hellman 需要的是更强的计算或判定 Diffie–Hellman 假设。

量子计算机改变的是候选名单：[Shor 算法](#/algorithm/shor)使分解与离散对数落入量子多项式时间，量子世界里 Cryptomania 的主要候选是格，Minicrypt 的候选是哈希函数一类的对称构造。

## 候选单向函数

### 两个随机素数之积

$f(p, q) = p q$ 要成为单向函数，先要说清输入的分布。单向函数的定义要求输入是均匀的串，“随机素数”不是；标准的办法是把取素数用的随机串当作输入。

设 $GenMod(1^n)$ 用随机串 $ρ$ 依次取 $n$ 位奇数，用一个总把素数判为素数的判素算法检验，取前两个通过的数 $p$、$q$，输出 $N = p q$；试了 $n^2$ 次仍未取到两个就输出 0。令 $f(ρ)$ 为这个输出。

**命题。** $f$ 是单向函数，当且仅当每个概率多项式时间算法由 $GenMod$ 产生的 $N$ 求出 $p$、$q$ 的概率都可忽略。

证明。若能分解 $N$，就能直接写出一个原像：取一个随机串，其第一段是 $p$，第二段是 $q$，判素算法需要的随机位照常补上；$GenMod$ 在这个串上恰好输出 $p q$。反过来，若能求出某个原像 $ρ'$，在 $ρ'$ 上重新运行 $GenMod$，取出的两个 $n$ 位数之积就是 $N$；由唯一分解，它们只能是 $p$ 与 $q$。输出 0 的情形概率可忽略。∎

所以“分解是单向函数”是一个**依赖分布**的假设，分布选错了，假设就是假的：

| $p$、$q$ 怎样取 | 后果 |
|---|---|
| 两者很接近 | Fermat 平方差立刻分开（[第 15 章](#/algorithm/fermat)） |
| $p − 1$ 只含小素因子 | Pollard p−1（[第 12 章](#/algorithm/pollard-p-minus-1)） |
| 一个远小于另一个 | 椭圆曲线法的代价只取决于较小的因子（[第 14 章](#/algorithm/ecm)） |
| 随机源有缺陷，不同模数共用素数 | 批量 gcd（[第 19 章](#/algorithm/batch-gcd)） |
| 素数有代数结构 | ROCA（[第 27 章](#/algorithm/roca)） |
| 两个独立均匀的同长素数 | 已知最好的是数域筛，$L_N[1/3, 1.923]$（[第 17 章](#/algorithm/gnfs)） |

均匀随机的素数以压倒性的概率避开前五行。例如 $B$ 是 $n$ 的多项式时，$p − 1$ 为 $B$-光滑数的概率比 $n$ 的任何多项式的倒数都小。这是现代标准不再要求“强素数”的原因（Rivest–Silverman）。美国的数字签名标准 FIPS 186 要求两个素数同长，并要求 $|p − q| > 2^{n/2 − 100}$，$n$ 是 $N$ 的位数，对均匀随机的素数这条检查几乎从不失败。

### 模幂与离散对数

$f_{p,g}(x) = g^x mod p$ 是一个单向函数族的候选，参数是素数 $p$ 与生成元 $g$；椭圆曲线上对应的是 $x ↦ x P$。

离散对数有一个分解没有的性质：**在同一个群内随机自归约**。设 $A$ 能对阶为 $m$ 的群 $⟨g⟩$ 中比例为 $ε$ 的元素求离散对数。给定任意 $y$，取随机 $r$，$y' = y g^r$ 在群中均匀；若 $A$ 给出 $y'$ 的对数 $x'$，则 $x = x' − r mod m$ 就是 $y$ 的对数，用 $g^x = y$ 核对，重复约 $1/ε$ 次即可。所以在一个固定的群里，平均难与最坏难是一回事。RSA 在固定的 $N$ 与 $e$ 下也有这个性质：把 $y$ 换成 $y r^e$。

分解没有这样的归约：给定一个 $N$，不知道怎样把它变成一个随机的模数，同时保留对原来因子的掌握。所以“随机生成的 $N$ 难分解”与“最难的 $N$ 难分解”是两个假设，密码需要的是前者，它也更强。

### 格：SIS 与 LWE

**SIS。** 参数 $n$、模数 $q$（$n$ 的多项式）与 $m > n log_2 q$。随机取 $A ∈ ℤ_q^{n × m}$，令 $f_A(x) = A x mod q$，$x ∈ \{0,1\}^m$。因为 $2^m > q^n$，$f_A$ 压缩，碰撞必然存在；一对碰撞 $x ≠ x'$ 给出非零的短向量 $z = x − x'$，各分量在 $\{−1, 0, 1\}$ 中，满足 $A z ≡ 0 (mod q)$。

**定理（Ajtai 1996）。** 若能以不可忽略的概率对随机的 $A$ 求出这样的短向量，就能在多项式时间内对**任意** $n$ 维格把最短独立向量问题近似到 $n$ 的某个多项式因子之内。

所以只要这个近似格问题在最坏情形难，$f_A$ 就是抗碰撞的，从而是单向的。这是密码学里第一个从最坏情形到平均情形的归约。

**LWE。** 随机取 $A ∈ ℤ_q^{m × n}$、秘密 $s ∈ ℤ_q^n$ 与小的误差 $e$，给出 $(A, A s + e mod q)$，要求求出 $s$，或者把它与均匀分布区分开。

**定理（Regev 2005）。** 设误差服从宽度约 $α q$ 的离散高斯分布，$α q > 2√n$。若平均情形的 LWE 能高效求解，就有**量子**算法在最坏情形下把 GapSVP 与 SIVP 近似到 $Õ(n/α)$ 之内。

Peikert 2009 年与 Brakerski、Langlois、Peikert、Regev、Stehlé 2013 年给出了经典的归约，参数有所不同。LWE 直接给出公钥加密（Regev 的同一篇论文），ML-KEM 用的是它在模格上的变体。

归约用的近似因子 $Õ(n/α)$ 至少是 $n$ 的量级，而 Aharonov 与 Regev 证明，近似因子为 $c√n$ 及更大的 GapSVP 在 NP ∩ coNP 中。所以格密码同样没有建立在 NP 难度上；它的长处在于平均情形可以归结为最坏情形，矩阵怎样随机取不再是额外的假设。分解没有任何这类结论。

### 哈希函数

SHA-256、SHA-3 一类的哈希函数是按经验设计的：迭代一个压缩函数或一个固定的置换，一轮一轮地混合比特。它们的单向性与抗碰撞性没有归结为任何数学问题，信心来自公开的密码分析。历史上先倒下的是抗碰撞性：MD5 的碰撞 2004 年被找到（Wang 等），SHA-1 的第一个碰撞 2017 年公开（Stevens 等），而两者至今都没有实际可行的原像攻击，MD5 已知最好的原像攻击约需 $2^{123.4}$ 次运算。这与 Simon 的分离方向一致：抗碰撞是比单向更强、也更脆弱的性质。

### 量子攻击者

| 候选 | 经典最好的攻击 | 量子攻击 | 在量子攻击者面前 |
|---|---|---|---|
| 随机素数之积，RSA，Rabin | 数域筛，亚指数时间 | Shor，多项式时间 | 不再单向 |
| 有限域与椭圆曲线上的离散对数 | 数域筛的变体；Pollard ρ | Shor，多项式时间 | 不再单向 |
| SIS，LWE | 格基约化，指数时间 | 没有已知的实质加速 | 单向函数与陷门的主要候选 |
| $n$ 位输出的哈希函数 | 原像 $2^n$，碰撞 $2^{n/2}$ | Grover 原像约 $2^{n/2}$，碰撞约 $2^{n/3}$ 次询问 | 输出足够长时仍被认为单向 |

面对量子攻击者，定义要改成“任何多项式时间量子算法求逆的成功概率可忽略”。为什么经典的随机模拟替代不了 Shor 算法，见[第 33 章](#/read/quantum-simulation)。量子密码里单向函数可能不再是最小假设：Kretschmer 2021 年构造了一个量子预言，相对于它 BQP = QMA，于是任何经典单向函数都能被量子算法求逆，而伪随机量子态仍然存在。

## 前沿

### 单向函数与元复杂性

串 $x$ 的限时 Kolmogorov 复杂度 $K^t(x)$ 是在 $t(|x|)$ 步内输出 $x$ 的最短程序的长度。随机串的 $K^t$ 接近它的长度；有短描述的串，例如伪随机生成器的输出，$K^t$ 小。研究“计算复杂度本身有多难计算”的问题叫做元复杂性。

**定理（Liu–Pass 2020）。** 设 $t$ 是多项式，$t(n) ≥ (1 + ε) n$，$ε > 0$ 是常数。下面两件事等价：

1. 单向函数存在；
2. $K^t$ 在平均情形下“稍难”：存在多项式 $p$，使每个概率多项式时间算法在 $n$ 充分大时，对至少 $1/p(n)$ 比例的 $n$ 位串算错 $K^t$。

证明思路。由 1 推 2：伪随机生成器的输出有短描述，$K^t$ 不超过种子长度加一个常数；随机串的 $K^t$ 几乎都接近 $n$。一个在几乎所有串上算对 $K^t$ 的算法就能区分二者；难处在于它可能恰好在伪随机串上出错，而这些串只占极小的比例，证明用一个输出足够长的生成器处理这一点。由 2 推 1：考虑函数“随机取长度 $ℓ$ 与一段程序，输出 $ℓ$ 和这段程序截到 $ℓ$ 位后在 $t$ 步内的输出”。如果它连弱单向都不是，就能对大多数 $x$ 找出产生它的最短程序，从而算出 $K^t(x)$。

这个结果的意义有三点。

- 这是第一次用一个不是为密码设计的自然问题刻画单向函数：“单向函数是否存在”变成“一个具体问题是否平均难”。
- $K^t$ 的判定形式在 NP 中，证据就是那段短程序。Liu 与 Pass 2022 年给出它的一个 NP 完全的条件版本，其稍难性同样等价于单向函数存在。于是“由 NP ⊄ BPP 推出单向函数”这个老问题，等价于为这一个 NP 完全问题建立从最坏情形到平均情形的归约。
- Hirahara 2023 年证明：单向函数存在，当且仅当 NP 在最坏情形难，并且一个“分布 Kolmogorov 复杂度”问题在随机归约下是 NP 难的。

对分解来说，这些结果给出的是一条单向的蕴含链：随机模数难分解，推出单向函数存在，推出 $K^t$ 平均稍难。它们不提供分解算法，也不把分解的难度归结到别处。

### 分解在平均情形下有多难

目前知道的可以归成三条。

1. **已知算法对同样大小的平衡半素数一视同仁。** 数域筛的启发式代价 $L_N[1/3, 1.923]$ 只依赖 $N$ 的大小；严格的 $L_N[1/2, 1 + o(1)]$（[第 36 章](#/algorithm/lenstra-pomerance)）对所有 $N$ 成立；椭圆曲线法依赖较小的素因子。所以在已知算法下，同样位数中最难的数是两个同样大小的随机素数之积，而且在这一族里看不出平均与最坏的差别。这是对已知算法的观察，不是定理。
2. **没有随机自归约，也没有最坏到平均的归约。** 离散对数在固定群内、RSA 在固定模数内，都能把任意实例变成随机实例；格有 Ajtai 与 Regev 的归约。分解两样都没有：不知道怎样把任意的 $N$ 变成随机的 $N'$，使 $N'$ 的因子告诉我们 $N$ 的因子。
3. **受限算法类上的平均情形下界。** [第 9 章](#/read/primality-to-factoring)算出的正是平均情形的数字：对随机的平衡半素数 $N = p q$，记 $g = gcd(p − 1, q − 1)$，$u = (p − 1)/g$，$v = (q − 1)/g$；Fermat 余数 $a^{N−1}$ 给出因子的概率恰为 $1/u + 1/v − 2/(uv)$，而 $u$、$v$ 通常与 $p$ 同量级，所以可以忽略；用 $K$ 个余数构成的任何 $D$ 次多项式，成功概率也不超过 $D(1/u + 1/v)$。那一章还指出，判素失败时交出的见证只用 $N$ 就能造出来，所以从见证求因子与从 $N$ 求因子一样难。这正是密码学里“模拟”论证的形状：攻击者自己就能算出的东西，帮不上忙。

所以说分解“是”单向函数，准确的意思是：对均匀随机取的两个同长素数，没有已知的经典多项式时间算法能以不可忽略的概率分解它们的积。这是一个经过近五十年检验的平均情形假设，它既没有归结到最坏情形，也没有归结到 P ≠ NP。

## 还没有回答的

- 单向函数是否存在。这至少和 P ≠ NP 一样难。
- 能否由 NP ⊄ BPP 推出单向函数。按 Liu–Pass 与 Hirahara 的结果，这等价于一个 Kolmogorov 复杂度问题的最坏情形到平均情形归约；已知的障碍只排除了非自适应的黑盒归约。
- 分解有没有从最坏情形到平均情形的归约：能否由“能分解比例为 $1/n^c$ 的随机平衡半素数”推出“能分解每个平衡半素数”。
- 量子安全的公钥加密能否建立在比格更一般的假设上。

## 出处

教材：

- O. Goldreich, *Foundations of Cryptography*, Vol. 1: Basic Tools (2001), Vol. 2: Basic Applications (2004), Cambridge University Press。单向函数、Yao 放大、硬核位、HILL、GGM、签名与承诺的标准证明。
- J. Katz, Y. Lindell, *Introduction to Modern Cryptography*, 3rd ed., CRC Press, 2020。由分解构造单向函数的 GenMod 写法、Lamport 签名的证明。

论文：

- W. Diffie, M. E. Hellman, New directions in cryptography, *IEEE Trans. Inform. Theory* 22 (1976), 644–654。
- R. C. Merkle, Secure communications over insecure channels, *Comm. ACM* 21 (1978), 294–299。
- R. C. Merkle, M. E. Hellman, Hiding information and signatures in trapdoor knapsacks, *IEEE Trans. Inform. Theory* 24 (1978), 525–530。
- G. Brassard, A note on the complexity of cryptography, *IEEE Trans. Inform. Theory* 25 (1979), 232–233。
- L. Lamport, Constructing digital signatures from a one-way function, SRI International, CSL-98, 1979。[Microsoft Research](https://www.microsoft.com/en-us/research/publication/constructing-digital-signatures-one-way-function/)
- D. Angluin, L. G. Valiant, Fast probabilistic algorithms for Hamiltonian circuits and matchings, *J. Comput. System Sci.* 18 (1979), 155–193。
- A. C. Yao, Theory and applications of trapdoor functions, FOCS 1982, 80–91。
- A. Shamir, A polynomial time algorithm for breaking the basic Merkle–Hellman cryptosystem, FOCS 1982, 145–152。
- J. C. Lagarias, A. M. Odlyzko, Solving low-density subset sum problems, FOCS 1983；*J. ACM* 32 (1985), 229–246。M. J. Coster, A. Joux, B. A. LaMacchia, A. M. Odlyzko, C. P. Schnorr, J. Stern, Improved low-density subset sum algorithms, *Comput. Complexity* 2 (1992), 111–128。
- M. Blum, S. Micali, How to generate cryptographically strong sequences of pseudo-random bits, *SIAM J. Comput.* 13 (1984), 850–864。
- O. Goldreich, S. Goldwasser, S. Micali, How to construct random functions, *J. ACM* 33 (1986), 792–807。
- O. Goldreich, Two remarks concerning the Goldwasser–Micali–Rivest signature scheme, CRYPTO '86, LNCS 263 (1987)。
- I. Damgård, Collision free hash functions and public key signature schemes, EUROCRYPT '87, LNCS 304 (1988)；S. Goldwasser, S. Micali, R. L. Rivest, A digital signature scheme secure against adaptive chosen-message attacks, *SIAM J. Comput.* 17 (1988), 281–308。
- O. Goldreich, L. A. Levin, A hard-core predicate for all one-way functions, STOC 1989, 25–32。
- M. Naor, M. Yung, Universal one-way hash functions and their cryptographic applications, STOC 1989, 33–43。
- R. Impagliazzo, S. Rudich, Limits on the provable consequences of one-way permutations, STOC 1989, 44–61。
- R. Impagliazzo, M. Luby, One-way functions are essential for complexity based cryptography, FOCS 1989, 230–235。
- R. C. Merkle, A certified digital signature, CRYPTO '89, LNCS 435 (1990), 218–238。
- J. Rompel, One-way functions are necessary and sufficient for secure signatures, STOC 1990, 387–394。
- M. Naor, Bit commitment using pseudorandomness, *J. Cryptology* 4 (1991), 151–158。
- R. Impagliazzo, A personal view of average-case complexity, 10th IEEE Structure in Complexity Theory Conference, 1995, 134–147。[PDF](https://www.cs.columbia.edu/~tal/3261/Impagliazzo5worlds.pdf)
- M. Ajtai, Generating hard instances of lattice problems, STOC 1996, 99–108。
- D. R. Simon, Finding collisions on a one-way street: can secure hash functions be based on general assumptions?, EUROCRYPT '98, LNCS 1403, 334–345。
- J. Håstad, R. Impagliazzo, L. A. Levin, M. Luby, A pseudorandom generator from any one-way function, *SIAM J. Comput.* 28 (1999), 1364–1396。
- R. L. Rivest, R. D. Silverman, Are 'strong' primes needed for RSA?, IACR ePrint 2001/007。
- Y. Gertner, T. Malkin, O. Reingold, On the impossibility of basing trapdoor functions on trapdoor predicates, FOCS 2001, 126–135。
- A. Bogdanov, L. Trevisan, On worst-case to average-case reductions for NP problems, FOCS 2003；*SIAM J. Comput.* 36 (2006)。[ECCC](https://eccc.weizmann.ac.il/report/2005/015/)
- D. Aharonov, O. Regev, Lattice problems in NP ∩ coNP, *J. ACM* 52 (2005), 749–765。[PDF](https://cims.nyu.edu/~regev/papers/cvpconp.pdf)
- O. Regev, On lattices, learning with errors, random linear codes, and cryptography, STOC 2005；*J. ACM* 56 (2009), 第 34 篇。[PDF](https://cims.nyu.edu/~regev/papers/qcrypto.pdf)
- X. Wang, H. Yu, How to break MD5 and other hash functions, EUROCRYPT 2005；Y. Sasaki, K. Aoki, Finding preimages in full MD5 faster than exhaustive search, EUROCRYPT 2009；M. Stevens, E. Bursztein, P. Karpman, A. Albertini, Y. Markov, The first collision for full SHA-1, CRYPTO 2017。
- A. Akavia, O. Goldreich, S. Goldwasser, D. Moshkovitz, On basing one-way functions on NP-hardness, STOC 2006, 701–710。[作者页面](https://www.wisdom.weizmann.ac.il/~oded/p_aggm.html)
- C. Gentry, C. Peikert, V. Vaikuntanathan, Trapdoors for hard lattices and new cryptographic constructions, STOC 2008, 197–206。
- C. Peikert, Public-key cryptosystems from the worst-case shortest vector problem, STOC 2009；Z. Brakerski, A. Langlois, C. Peikert, O. Regev, D. Stehlé, Classical hardness of learning with errors, STOC 2013。
- B. Barak, M. Mahmoody, Merkle puzzles are optimal: an $O(n^2)$-query attack on any key exchange from a random oracle, CRYPTO 2009。[arXiv](https://arxiv.org/abs/0801.3669)
- Y. Liu, R. Pass, On one-way functions and Kolmogorov complexity, FOCS 2020。[arXiv](https://arxiv.org/abs/2009.11514)；On one-way functions from NP-complete problems, CCC 2022。
- W. Kretschmer, Quantum pseudorandomness and classical complexity, TQC 2021。[arXiv](https://arxiv.org/abs/2103.09320)
- S. Hirahara, Capturing one-way functions via NP-hardness of meta-complexity, STOC 2023。[ECCC](https://eccc.weizmann.ac.il/report/2023/037/)

标准：

- NIST FIPS 186-5, Digital Signature Standard, 2023（RSA 素数的生成条件）；NIST FIPS 205, Stateless Hash-Based Digital Signature Standard (SLH-DSA), 2024。
