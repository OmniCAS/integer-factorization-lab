# 从判素理论到分解方法

判素理论比分解成熟得多：它既有无条件的确定性多项式算法，也有可以独立核对的短证书。于是很自然地要问：这些判素理论能不能改造成直接找因子的方法？

从历史与代数结构看，**判素理论中依赖“群”的那一半已经被逐一改造成了分解方法，改造手法高度统一：保留同一个群，换掉指数**。判素用的指数由 $N$ 决定，模每个素因子只反映余因子的性质，破不开 $p$ 与 $q$ 的对称性；分解法则把指数换成与未知素因子 $p$ 的群阶相配的光滑数。至于判素理论里依赖“计数”的那一半（如 AKS 的子群大小矛盾），只在所有同余都成立时才生效，合数根本走不进这一支，改造不出因子。

## 同一个群，换一个指数

每个判素证明都在一个群里做事。Fermat 和 [Pocklington](#/algorithm/pocklington) 用 $(\mathbb Z/N\mathbb Z)^×$；Lucas 型检验用二次扩张里范数为 1 的元素；椭圆曲线证书用 $E(\mathbb Z/N\mathbb Z)$。判素验证的是一个“若 $N$ 是素数则必然成立”的指数恒等式，例如 $a^{N−1} = 1$。

对无平方因子的 $N$，中国剩余定理把这个群拆成各素因子处的群之积。若一个元素在 $p$ 处是单位元、在 $q$ 处不是，它的某个坐标就模 $p$ 为零、模 $q$ 不为零，与 $N$ 取 gcd 得到 $p$。椭圆曲线上，这表现为某次加法的分母不可逆。所以分解法要做的只有一件事：造一个在某个 $p$ 处平凡、在别处不平凡的元素。

随机元素 $x$ 的 $x^E$ 在 $p$ 处平凡，只要 $p$ 处群的阶整除 $E$。于是：

| 判素理论 | 群在 $p$ 处的阶 | 判素用的指数 | 分解法 | 换成的指数 |
|---|---|---|---|---|
| Fermat，Pocklington，Pratt 证书 | $p − 1$ | $N − 1$ | [Pollard p−1](#/algorithm/pollard-p-minus-1) | $lcm(1, …, B)$ |
| Lucas 的 $N + 1$ 检验，Frobenius 检验 | $p + 1$ | $N + 1$ | [Williams p+1](#/algorithm/williams-p-plus-1) | $lcm(1, …, B)$ |
| 分圆判素，AKS 的环 | $Φ_k(p)$ | $N$ 像 Frobenius 一样作用 | Bach–Shallit 分圆法 | $lcm(1, …, B)$ |
| 椭圆曲线证书（ECPP） | $p + 1 − t_p$ | 按素数算出的曲线阶 | [椭圆曲线法](#/algorithm/ecm) | $lcm(1, …, B)$，曲线随机 |
| Miller：1 只有两个平方根 | 2-挠元 $\{±1\}^k$ | $N − 1$ 的折半 | [由 φ(N) 分解](#/algorithm/totient-reduction)，[二次筛](#/algorithm/quadratic-sieve)，[数域筛](#/algorithm/gnfs) | $λ(N)$ 的倍数，或拼出 $x^2 ≡ y^2$ |
| 二次型的种论 | 类群的 2-挠元（歧义型） | — | Schnorr–Lenstra，[Lenstra–Pomerance](#/algorithm/lenstra-pomerance) | 杀掉类数奇部分的光滑数 |
| 求阶 | $(\mathbb Z/N\mathbb Z)^×$ | — | [Shor](#/algorithm/shor) | 量子电路求出的阶 |

历史上的方向并不总是从判素到分解。椭圆曲线法比椭圆曲线证书早一年，后者借用了“曲线群的阶可以变化”这一点。

## 不换指数会怎样

设 $p$ 是 $N$ 的一个素因子，$m = N/p$。由 $a^p ≡ a (mod p)$，

$$a^{N−1} = (a^p)^m · a^{−1} ≡ a^{m−1} (mod p)$$

所以 Fermat 检验模 $p$ 问的是余因子 $m$ 的事。Euler、Lucas 和 AKS 的同余同样如此。对两个素因子的乘积 $N = pq$，

$$N − 1 ≡ q − 1 (mod p − 1)$$

指数 $N − 1$ 的核在 $p$ 处和在 $q$ 处一样大，都是 $g = gcd(p − 1, q − 1)$。两边不同的只有 $u = (p−1)/g$ 和 $v = (q−1)/g$：随机底数的 $a^{N−1}$ 模 $p$ 均匀落在 $u$ 个值上，模 $q$ 落在 $v$ 个值上。由此可以精确证明：

- $gcd(a^{N−1} − 1, N)$ 是非平凡因子的概率恰为 $1/u + 1/v − 2/(uv)$；
- 用 $K$ 个残差做任意一个 $D$ 次多项式再取 gcd，成功概率不超过 $D(1/u + 1/v)$；
- [Miller–Rabin](#/algorithm/primality) 的平方链给出非平凡平方根的概率不超过 $1/(uv)$。

对随机取的两个同样大小的素数，$g$ 通常只是个位数，$u$、$v$ 与 $p$ 同量级，这些概率都可以忽略。判素失败时交出的见证也属于这一侧：它可以只从 $N$ 造出来，所以从见证求因子与从 $N$ 求因子一样难。

$u$ 或 $v$ 小的数确实能分开，而它们另有直接的办法：$uv$ 小时解二次方程 $uv·g^2 + (u+v)·g − (N−1) = 0$；$g$ 大时在映射 $x ↦ x^{N−1} + 3$ 上做 ρ 迭代，约 $√u$ 步出现模 $p$ 的碰撞。

## AKS 的两半

AKS 在环 $(\mathbb Z/N\mathbb Z)[X]/(X^r − 1)$ 里检验 $(X+a)^N = X^N + a$。它的证明有两半。

**群的一半已经被改造。** 这个环自带不需要知道 $p$ 的自同构 $τ_j: X ↦ X^j$。模 $p$ 时环分成若干个有限域 $F_{p^o}$；若 $j ≡ p^i (mod r)$，$τ_j$ 在每个域上就是 Frobenius 的 $i$ 次幂。取 $r = 5$，对 $p ≡ 2, 3 (mod 5)$ 有 $o = 4$，$τ_4$ 是 Frobenius 的平方，于是

$$τ_4(x^E) = x^{E·p^2}$$

只要 $p^2 + 1$ 整除 $E$，$τ_4(x^E)$ 与 $x^E$ 就模 $p$ 相等，二者之差的系数与 $N$ 的 gcd 给出 $p$。这正是 Bach 与 Shallit 的分圆分解法，用的就是 AKS 的环。例如取 28 位的 $p$，使 $p^2 + 1$ 只含 4000 以下的素数，而 $p − 1$、$p + 1$ 不是；与一个 30 位素数相乘后，环里的这一比较对底数 $X + 2, …, X + 5$ 每次都给出 $p$，同一个 $E$ 下 p−1 法与 p+1 法都没有找到 $p$。

**计数的一半改造不出因子。** AKS 的矛盾是一个大小上的矛盾：由 $X + a$ 生成的群 $G$ 一方面很大，另一方面指数 $N^i p^j$ 必有两个模 $r$ 重合，使 $|G|$ 又不能太大。这个论证有三点限制：

- 它需要所有同余都成立这个前提，而对不是素数幂的合数，AKS 定理说这个前提必然不成立。所以在合数上，这个论证没有一次可以运行的实例。
- 前提成立时，结论是 $N$ 为 $p$ 的幂，开整数次方根就能取出 $p$，这一支本来就是构造性的。
- 计数用到 $p$ 作为第二个指数；只用 $N$ 的幂，下界与上界对不上，推不出矛盾。

分解需要的是元素事件：某个元素在 $p$ 处平凡、在 $q$ 处不平凡。大小上的矛盾里没有这样一个元素可以读出。

放宽 AKS 的条件（只用一个 $a$，允许 $r$ 整除 $N^2 − 1$），就有通过的合数。对它们，$(X−1)^{N^o − 1} = 1$ 在每个素因子处都成立（$o$ 是 $N$ 模 $r$ 的阶），处境与 Carmichael 数在 Miller–Rabin 里一样：沿这个已知指数按 2 的幂折半，各素因子处变成 1 的时刻一旦错开，就出现因子。$2 × 10^5$ 以下这样的合数共有 55 个，在环里折半全部分开。

## 证书倒过来读

Pocklington 证书说：“已知 $N − 1$ 的足够多的因子，再给一个底数，就能证明 $N$ 是素数。”倒过来，合数也有一张同样短的证书：若 $p$、$q$ 是 $N$ 的两个素因子，$q − 1$ 不整除 $p − 1$，则至少一半的底数 $a$ 满足

$$1 < gcd(a^{p−1} − 1, N) < N$$

所以 $(a, p − 1)$ 是一张 $O(log N)$ 位、可以快速核对的因子证书。证书总是存在，构造它却等于得到 $p − 1$ 的一个倍数。p−1 法只在 $lcm(1, …, B)$ 这一族描述很短的指数里找；椭圆曲线法和类群方法换用别的群，每个群多给一次机会。

椭圆曲线证书的生成倒过来也一样。它要把 $4N$ 写成 $t^2 + |D| s^2$，需要先求 $D$ 模 $N$ 的平方根。$N$ 是合数时平方根不止一对，两个不互为相反数的根之差与 $N$ 的 gcd 就是因子；能对任意平方数开方的算法，以至少一半的概率分解 $N$。

## 判素理论在合数上的一个延伸

找到 Fermat 数 $F_n$ 的一个因子 $P$ 之后，余因子 $C = F_n/P$ 是不是素数？$F_n$ 的 Pépin 余数已经算过，不必对 $C$ 重算：

$$3^{F_n − 1} ≡ 3^{P−1} (mod C)$$

当且仅当 $C$ 对底数 $3^P$ 是 Fermat 可能素数，因为左右之比是 $(3^P)^{C−1}$。这是 Suyama 的检验，用的正是上面的余因子恒等式。对 $F_5$ 到 $F_{11}$ 的最小已知因子，它的判断与直接检验余因子完全一致。它延伸的方向是判定余因子，不是找因子。

## 还没有回答的

- 四种符号 $gcd(p ± 1, q ± 1)$ 同时用于碰撞，对随机的两素数乘积，能否比只用 $gcd(p − 1, q − 1)$ 多覆盖一个可观的比例。
- 通过 AKS 单个同余的合数，是否总能被环里的折半分开。如果 Agrawal 猜想的反例存在（启发式论证认为有无穷多个），这就是 AKS 版的“Carmichael 数被 Miller–Rabin 分解”。
- 已知所有素因子都 $≡ 1 (mod M)$、$M$ 略小于 $N^{1/4}$ 时，分解需要多少时间。这是格方法 $1/4$ 界的一个具体情形，目前没有多项式算法。

## 出处

- M. Agrawal, N. Kayal, N. Saxena, PRIMES is in P, *Ann. of Math.* 160 (2004), 781–793。[期刊页面](https://annals.math.princeton.edu/2004/160-2/p12)
- E. Bach, J. Shallit, Factoring with cyclotomic polynomials, *Math. Comp.* 52 (1989), 201–219。[AMS](https://www.ams.org/mcom/1989-52-185/S0025-5718-1989-0947467-1/)
- J. M. Pollard, Theorems on factorization and primality testing, *Proc. Cambridge Philos. Soc.* 76 (1974)；H. C. Williams, A p+1 method of factoring, *Math. Comp.* 39 (1982)。
- H. W. Lenstra, Jr., Factoring integers with elliptic curves, *Ann. of Math.* 126 (1987)；S. Goldwasser, J. Kilian, Almost all primes can be quickly certified, STOC 1986。
- G. L. Miller, Riemann's hypothesis and tests for primality, *J. Comput. System Sci.* 13 (1976)；M. O. Rabin, Digitalized signatures and public-key functions as intractable as factorization, MIT/LCS/TR-212 (1979)。
- C. P. Schnorr, H. W. Lenstra, Jr., A Monte Carlo factoring algorithm with linear storage, *Math. Comp.* 43 (1984), 289–311；H. W. Lenstra, Jr., C. Pomerance, A rigorous time bound for factoring integers, *J. Amer. Math. Soc.* 5 (1992)。[AMS](https://www.ams.org/jams/1992-05-03/S0894-0347-1992-1137100-0/)
- L. Monier, Evaluation and comparison of two efficient probabilistic primality testing algorithms, *Theoret. Comput. Sci.* 12 (1980), 97–108。
- J. McKee, R. G. E. Pinch, Further attacks on server-aided RSA cryptosystems, 1998（未正式发表）；M. J. Hinek, On the security of some variants of RSA, 博士论文, Waterloo 2007, §6.3。[PDF](https://uwspace.uwaterloo.ca/bitstream/10012/2988/1/mjhinek_PhD_thesis_2007.pdf)
- H. W. Lenstra, Jr., C. Pomerance, Remarks on Agrawal's conjecture。[AIM](https://aimath.org/WWN/primesinp/articles/html/50a)
- R. Crandall, E. Mayer, J. Papadopoulos, The twenty-fourth Fermat number is composite, *Math. Comp.* 72 (2003)（Suyama 检验的使用）。[PDF](https://www.reed.edu/physics/faculty/crandall/papers/F24.pdf)
- D. Coppersmith, N. Howgrave-Graham, S. V. Nagaraj, Divisors in residue classes, constructively, *Math. Comp.* 77 (2008)。[AMS](https://www.ams.org/journals/mcom/2008-77-261/S0025-5718-07-02007-8)
