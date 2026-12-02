# 今天的密码体制与它们的数学

一次加密的网络连接同时用到四类密码：密钥交换让素不相识的两方商定一个秘密，签名证明对方是谁，对称密码用商定的秘密加密并认证数据，哈希函数把这些步骤粘在一起。公钥部分只建立在少数几个数学问题上：分解（RSA），有限域和椭圆曲线上的离散对数（Diffie–Hellman、DSA、ECDSA、Ed25519），以及后量子标准所用的格上带误差学习、哈希函数和纠错码。量子计算机上的 Shor 算法能解前两类问题，所以正在进行的迁移是把公钥部分换成后三类；对称密码和哈希只受 Grover 算法的平方根加速，加长密钥就够了。

[第 4 章](#/read/cryptography)讲了 RSA 怎样依赖分解、哪里用到它、出过什么事故，以及迁移的时间表。这一章看全部主流体制：每一种怎样生成密钥、怎样加密或签名、为什么算得对、安全依赖什么问题、已知最好的攻击要多少代价，量子计算机来了之后又怎样。最后一节把用途、算法、难题和数学领域画成一张地图，并说明黎曼猜想在其中的位置。

## 一次 HTTPS 连接里的密码

TLS 1.3（RFC 8446，2018 年；2026 年 7 月的 RFC 9846 是同一版本的修订）的一次握手分四步：

1. 客户端列出支持的算法，并附上一个临时的密钥交换公钥。
2. 服务器回一个自己的临时公钥。双方各自算出同一个共享秘密，用 HKDF 从中导出握手密钥和之后的通信密钥。
3. 服务器发来证书链，并用证书对应的私钥对到此为止全部握手消息的哈希签名，证明临时公钥确实来自这台服务器。
4. 双方用 HMAC 认证整个握手记录（Finished 消息）；此后的数据都由对称的认证加密保护。

| 环节 | 做什么 | 常用算法 | 数学基础 |
|---|---|---|---|
| 密钥交换 | 每次连接用新的临时公钥商定共享秘密 | X25519 或 P-256 上的 ECDHE；X25519 与 ML-KEM-768 的混合；少数用有限域 ffdhe 群 | 椭圆曲线离散对数；模格上带误差学习 |
| 证书与签名 | 证书机构签证书，服务器签握手记录 | P-256 上的 ECDSA、RSA-PSS、Ed25519 | 椭圆曲线离散对数；分解 |
| 密钥导出与握手认证 | 从共享秘密导出各方向的密钥；认证握手 | HKDF 与 HMAC，基于 SHA-256 或 SHA-384 | 哈希函数 |
| 数据加密与认证 | 加密每条记录并附 16 字节认证标签 | AES-128-GCM、AES-256-GCM、ChaCha20-Poly1305 | $\mathbb F_{2^8}$、$\mathbb F_{2^{128}}$ 与模 $2^{130} − 5$ 的运算 |

TLS 1.3 删去了此前版本里的静态 RSA 和静态 Diffie–Hellman 密钥交换。所有密钥交换都用临时密钥，因此有前向保密：服务器的长期私钥日后泄露，被录下的旧会话仍然解不开。协议要求必须实现的是 TLS_AES_128_GCM_SHA256、P-256 上的密钥交换、RSA 签名与 P-256 上的 ECDSA 签名；X25519 是“应当”支持。

这样分工是因为速度：公钥运算比对称运算慢几个数量级，一次握手只做几次，之后的大量数据都交给 AES 或 ChaCha20。后果也不同：打破密钥交换能读这一次会话，打破签名能冒充服务器，而对称密码只能逐个密钥去穷举。

## 安全强度：比较不同体制的尺子

说一个体制有 $b$ 位安全强度，意思是已知最好的攻击约需 $2^b$ 次基本运算，与穷举一个 $b$ 位的对称密钥相当。NIST SP 800-57 第一部分（第 5 版，2020）给出的对照：

| 安全强度 | 对称密码 | 有限域 DH、DSA（$p$ / $q$ 的位数） | RSA 模数 | 椭圆曲线群的阶 |
|---|---|---|---|---|
| ≤ 80 | 2TDEA | 1024 / 160 | 1024 | 160–223 |
| 112 | 3TDEA | 2048 / 224 | 2048 | 224–255 |
| 128 | AES-128 | 3072 / 256 | 3072 | 256–383 |
| 192 | AES-192 | 7680 / 384 | 7680 | 384–511 |
| 256 | AES-256 | 15360 / 512 | 15360 | ≥ 512 |

同一份文件规定：低于 112 位的组合不再用于新的加密和签名；112 位可以用到 2030 年，2031 年起新施加的保护至少要 128 位。表下注明，量子计算一旦现实，这些估计会大幅改变。

三列差别这么大，是因为最好攻击的增长方式不同。

- 对称密钥和椭圆曲线的最好攻击都是指数时间：穷举 $k$ 位密钥要 $2^k$ 次，在阶为 $n$ 的曲线群上 Pollard ρ 要约 $\sqrt n$ 次。所以 128 位强度对应 128 位密钥、256 位曲线。
- RSA 和有限域的最好攻击是亚指数的数域筛，代价是

  $$L_N[1/3, 1.923] = exp((1.923 + o(1)) (ln N)^{1/3} (ln ln N)^{2/3}).$$

  NIST 在 FIPS 140-3 实现指南里用的换算式是

$$x = (1.923 · (L ln 2)^{1/3} · (ln(L ln 2))^{2/3} − 4.69) / ln 2,$$

其中 $L$ 是模数位数，$x$ 是等价的对称密钥位数，$−4.69$ 是对略去的 $o(1)$ 的校准。代入 2048、3072、7680、15360，得到 110、132、196、263，归到最近的档位就是上表。强度从 128 位翻倍到 256 位，椭圆曲线只要从 256 位变成 512 位，RSA 却要从 3072 位变成 15360 位。

后量子标准不用位数，而用五个类别：类别 1、3、5 指破解它至少和穷举 AES-128、AES-192、AES-256 的密钥一样难，类别 2、4 指至少和找 SHA-256、SHA-384 的碰撞一样难。比较的是任何现实计算模型下所需的资源，所以不是一个单一的数字。

## 对称密码

### AES：每个字节是有限域的元素

AES（FIPS 197，2001 年发布，2023 年更新文字）把 128 位的分组排成 4×4 的字节方阵，密钥 128、192 或 256 位，分别做 10、12、14 轮。每轮四步：

- SubBytes：每个字节独立地过同一个 S 盒；
- ShiftRows：第 $i$ 行循环左移 $i$ 个字节；
- MixColumns：每一列乘一个固定的 4×4 矩阵；
- AddRoundKey：与由主密钥扩展出的轮密钥逐位异或。

开头多一次 AddRoundKey，最后一轮没有 MixColumns。

有限域在这里是具体的计算工具。字节 $b_7 b_6 … b_0$ 看作 $\mathbb F_2$ 上的多项式 $b_7 x^7 + ⋯ + b_1 x + b_0$，运算取模 $m(x) = x^8 + x^4 + x^3 + x + 1$。$m$ 不可约，所以 256 个字节构成域 $\mathbb F_{2^8}$：加法是异或，乘法是多项式相乘再取模，每个非零字节都有逆。

- **S 盒**先取逆 $b ↦ b^{−1}$（规定 $0 ↦ 0$），再做一个 $\mathbb F_2$ 上的仿射变换。求逆是高度非线性的：对任意非零输入差分 $Δ$ 和输出差分 $Δ'$，方程 $S(x ⊕ Δ) ⊕ S(x) = Δ'$ 至多有 4 个解，差分传播概率不超过 $4/256 = 2^{−6}$；线性逼近的相关度也不超过 $2^{−3}$。仿射变换不改变这些性质，它使 S 盒没有不动点，并打乱纯域运算的简单代数形式。
- **MixColumns** 把一列 4 个字节看作系数在 $\mathbb F_{2^8}$ 中的三次多项式，乘以 $a(x) = \{03\} x^3 + \{01\} x^2 + \{01\} x + \{02\}$ 再模 $x^4 + 1$。$a(x)$ 在这个环里可逆，所以这一步可以撤销。对应的矩阵是一个 MDS 码的生成矩阵：一列的 4 个输入字节和 4 个输出字节中，只要有差分，至少有 5 个字节带差分。

这两步合起来给出 AES 抵抗差分和线性分析的证明。设计者的“宽轨迹策略”证明，任何四轮的差分或线性轨迹至少经过 25 个活跃 S 盒，每个至多贡献 $2^{−6}$，整条轨迹的概率不超过 $2^{−150}$，远小于 $2^{−128}$。

**攻击。** 对完整 AES 最好的单密钥攻击是 2011 年的双簇（biclique）攻击：AES-128 约 $2^{126.1}$，AES-192 约 $2^{189.7}$，AES-256 约 $2^{254.4}$，只比穷举快几倍，没有实际意义。实际的风险在实现：查表的软件实现会通过缓存访问时间泄露密钥，所以现在的处理器都有专门的 AES 指令。

**量子。** Grover 算法把穷举 $2^k$ 个密钥降到约 $2^{k/2}$ 次 AES 运算。但这些运算必须依次在纠错的量子计算机上执行，难以并行，实际代价远高于 $2^{64}$。后量子标准的最低档（类别 1）就是以穷举 AES-128 为基准；要长期保密的数据通常用 AES-256。

### ChaCha20：只用加法、异或与循环移位

ChaCha20（RFC 8439，2018）是流密码：由密钥生成伪随机字节流，与明文异或。状态是 16 个 32 位字：4 个常数、8 个密钥字（256 位密钥）、1 个块计数器和 3 个随机数字（96 位）。核心是作用于四个字 $a, b, c, d$ 的“四分之一轮”：

```text
a += b; d ^= a; d <<<= 16;
c += d; b ^= c; b <<<= 12;
a += b; d ^= a; d <<<= 8;
c += d; b ^= c; b <<<= 7;
```

先对四列、再对四条对角线各做一次，算两轮；共 20 轮。最后把结果与初始状态逐字相加，得到 64 字节的密钥流，计数器加一得到下一块。末尾的相加使整个变换不可逆，否则可以从输出倒推出密钥。

它的非线性来自两种互不相容的结构：模 $2^{32}$ 的加法，与 $\mathbb F_2^{32}$ 上的异或和移位。没有查表，所以在没有 AES 指令的设备上既快又不会通过时间泄露密钥；TLS 1.3 把它作为 AES-GCM 之外的另一选择。公开的攻击最多到 7 轮和 7.5 轮，离 20 轮很远。量子下的处境与 AES-256 相同。

### 认证加密：GCM 与 Poly1305

只加密不够。在计数器模式下，密文翻转哪一位，解密出的明文就翻转哪一位；不知道密钥也能有针对性地改写数据。认证加密给每条消息附一个标签，改动过的密文会被拒绝。

GCM（NIST SP 800-38D，2007）用 AES 的计数器模式加密，认证部分是 $\mathbb F_{2^{128}} = \mathbb F_2[x]/(x^{128} + x^7 + x^2 + x + 1)$ 上的多项式求值。取 $H = E_K(0^{128})$，即全零分组的 AES 加密。把附加数据、密文和长度切成 128 位的分组 $X_1, …, X_m$，令

$$GHASH_H = X_1 H^m + X_2 H^{m−1} + ⋯ + X_m H,$$

标签 $T = GHASH_H ⊕ E_K(J_0)$，$J_0$ 由 96 位的随机数（nonce）得到。

**为什么难伪造。** 两条不同的消息，GHASH 之差是 $H$ 的非零多项式，次数至多 $m$，在域里至多有 $m$ 个根。$H$ 对攻击者是随机的，所以一次伪造成功的概率约为 $m / 2^{128}$。$E_K(J_0)$ 像一次一密那样把 GHASH 值盖住。

**随机数绝不能重复。** 同一密钥下两条消息若用了同一个 $J_0$，两个标签相加就消去 $E_K(J_0)$，得到一个系数全部已知、以 $H$ 为根的多项式；在有限域上求出它的根就得到 $H$，此后可以任意伪造。SP 800-38D 因此要求随机数唯一；随机生成随机数时，同一密钥至多使用 $2^{32}$ 次。

Poly1305（RFC 8439）是同一思路换到素数域：消息分组看作模 $p = 2^{130} − 5$ 的整数，在一个秘密点上求多项式的值，得到 16 字节的标签。它和 ChaCha20 组成 ChaCha20-Poly1305。

### 哈希：SHA-2 与 SHA-3

哈希函数把任意长的输入压成固定长度的摘要，要求抗原像（给定摘要找不到输入）、抗第二原像、抗碰撞（找不到两个摘要相同的输入）。对 $n$ 位的输出，通用攻击找原像要约 $2^n$ 次；找碰撞由于生日悖论只要约 $2^{n/2}$ 次：$2^{n/2}$ 个随机输入共有约 $2^{n−1}$ 对，每对以 $2^{−n}$ 的概率相撞。所以 256 位输出对应 128 位的抗碰撞强度。

**SHA-2：Merkle–Damgård 结构。** SHA-256（FIPS 180-4）把消息补位（一个 1、若干个 0 和 64 位的消息长度）到 512 位的整数倍，切成 $M_1, …, M_t$，从固定初值 $h_0$ 出发迭代压缩函数 $h_i = f(h_{i−1}, M_i)$，输出 $h_t$；$f$ 内部做 64 轮。

这种结构可以证明：若 $f$ 抗碰撞，则整个哈希函数抗碰撞。设 $M ≠ M'$ 而摘要相同，从最后一块往前比较。若某一步 $f$ 的两组输入不同而输出相同，就找到了 $f$ 的碰撞；否则每一步输入都相同，两条消息的分块就完全相同，与 $M ≠ M'$ 矛盾。补位里写入长度，保证了长度不同的消息最后一块一定不同。

它的缺点是长度扩展：摘要就是最后的内部状态，知道 $H(M)$ 和 $M$ 的长度，不知道 $M$ 也能算出 $M$ 接上补位再接上任意 $M'$ 的摘要。所以不能拿 $H(密钥 ‖ 消息)$ 当消息认证码，而要用 HMAC。上一代的 SHA-1（160 位）在 2017 年被找到第一对实际碰撞，用了约 $2^{63.1}$ 次 SHA-1 计算。

**SHA-3：海绵结构。** SHA-3（FIPS 202，2015）来自 Keccak，内部是 1600 位状态上的一个固定置换 $f$（24 轮）。状态分为 $r$ 位的“速率”和 $c$ 位的“容量”，$r + c = 1600$。吸收时，每次把 $r$ 位消息异或进速率部分，再做一次 $f$；挤出时，每次输出速率部分，再做一次 $f$。容量部分从不直接与外界接触，所以没有长度扩展；若 $f$ 像随机置换，通用攻击的代价约为 $2^{c/2}$。SHA3-256 取 $c = 512$、$r = 1088$。同一结构的 SHAKE128 与 SHAKE256 可以输出任意长度，ML-KEM 和 ML-DSA 用它们从短种子展开矩阵和随机数。

SHA-2 与 SHA-3 都没有实际可行的攻击。量子计算机上，Grover 算法把找原像降到 $2^{n/2}$；找碰撞的量子算法理论上要约 $2^{n/3}$ 次运算，但同时需要同样规模的量子存储，按总代价算并不比经典的生日攻击好。

## RSA

RSA 的构造、正确性的推导、它与分解的关系以及使用的场合，见[第 4 章](#/read/cryptography)。放在这张全景图里：

- 标准是 PKCS #1 v2.2（RFC 8017）：加密用 OAEP 填充，签名用 PSS 填充；TLS 1.3 握手里的 RSA 签名必须是 PSS，旧式的 v1.5 签名只留在证书上。
- 安全依赖分解。最好的经典攻击是数域筛（[第 18 章](#/algorithm/gnfs)）；128 位强度要 3072 位模数，公钥和签名都是 384 字节。
- 在 TLS 1.3 里只剩签名这一种用途。
- 量子计算机上用 Shor 算法（[第 32 章](#/algorithm/shor)）。2025 年的估计是不到一百万个含噪的物理量子比特、不到一周分解 RSA-2048。

## 有限域上的离散对数：Diffie–Hellman 与 DSA

### Diffie–Hellman

1976 年 Diffie 和 Hellman 提出：取大素数 $p$ 和乘法群 $\mathbb F_p^×$ 中一个阶为素数 $q$ 的元素 $g$，公开 $(p, q, g)$。

- Alice 随机取 $a$，发出 $A = g^a mod p$；Bob 随机取 $b$，发出 $B = g^b mod p$。
- Alice 算 $B^a$，Bob 算 $A^b$，两者都等于 $g^{ab} mod p$。

正确性只用到指数律 $(g^b)^a = (g^a)^b$。窃听者看到 $g^a$ 和 $g^b$，要算出 $g^{ab}$；已知最好的办法是先解出 $a$，也就是**离散对数问题**：给定 $g$ 和 $h = g^a$，求 $a$。单独的 Diffie–Hellman 挡不住中间人，中间人与两边各做一次交换即可，所以协议里总要配上签名。

**群要选得好。** 若 $g$ 的阶有许多小素因子，Pohlig–Hellman 方法把离散对数拆成各个素因子上的小问题，所以阶 $q$ 必须是大素数；TLS 的 ffdhe 群（RFC 7919）用安全素数 $p = 2q + 1$。在任何阶为 $q$ 的群里，Pollard ρ 都只要约 $\sqrt q$ 步，所以 128 位强度要 $q$ 至少 256 位。真正决定 $p$ 要多大的，是只对 $\mathbb F_p$ 有效的指数演算。

### 指数演算与数域筛

$\mathbb F_p$ 的元素可以看作小于 $p$ 的整数，而整数有大小、能分解成素数，这正是分解算法利用的结构（光滑数见[第 35 章](#/read/smooth-numbers)）。取不超过 $B$ 的素数 $ℓ_1, …, ℓ_k$ 作因子基。

1. **收集关系。** 随机取 $e$，若 $g^e mod p$ 恰好 $B$-光滑，$g^e ≡ ∏ ℓ_i^{c_i} (mod p)$，两边取以 $g$ 为底的对数，得到一个线性方程 $e ≡ ∑ c_i log_g ℓ_i (mod q)$。
2. **线性代数。** 方程比未知数多以后，模 $q$ 解出每个 $log_g ℓ_i$。
3. **下降。** 对要解的 $h$，找 $e$ 使 $h g^e mod p$ 光滑，$h g^e ≡ ∏ ℓ_i^{d_i}$，于是 $log_g h ≡ ∑ d_i log_g ℓ_i − e (mod q)$。

这个基本形式的代价是亚指数的 $L_p[1/2]$。数域筛把关系收集换到数域里做，代价降到与分解相同的 $L_p[1/3, (64/9)^{1/3}] ≈ L_p[1/3, 1.923]$（[第 18 章](#/algorithm/gnfs)）。

关键的一点是：第 1、2 步只与 $p$ 有关，与要解的 $h$ 无关。对一个固定的 $p$ 做一次昂贵的预计算，之后每个对数都很便宜。如果大量服务器共用同一个 $p$，一次预计算就能用在所有服务器上。

### Logjam

2015 年的 Logjam 攻击（Adrian 等）把这一点变成了现实。

- 1990 年代美国的出口限制留下了 512 位的“出口级” Diffie–Hellman 套件。2015 年 Alexa 前一百万个 HTTPS 网站中有 8.4% 仍然支持它，而支持它的服务器有 82% 用同一个 512 位素数。
- 作者用 CADO-NFS 对三个 512 位素数（包括最常用的两个）各做了 7 天预计算，此后求一个离散对数的中位时间是 70 秒。中间人把连接降级到出口级，再在握手超时之前解出临时私钥。
- 对 1024 位素数，他们估计预计算约需 4500 万核年，专用硬件可以大幅降低成本，在国家级的资源之内；攻破最常用的一个 1024 位群，就能被动解密 18% 的热门 HTTPS 网站。

此后浏览器拒绝短的群，TLS 1.3 只允许 RFC 7919 中 2048 位及以上的 ffdhe 群。实际上，密钥交换几乎都已换成椭圆曲线。公开的最大素数域离散对数纪录是 2019 年 12 月的 795 位（240 位十进制）素数；同一团队同期分解了同样大小的 RSA-240，离散对数只难约 3 倍。

### DSA

DSA（1994 年成为 FIPS 186）是有限域上的签名。私钥 $x$，公钥 $y = g^x mod p$。

- **签名。** 每次取新的随机数 $k$，$r = (g^k mod p) mod q$，$s = k^{−1}(H(m) + x r) mod q$，签名是 $(r, s)$。
- **验证。** $w = s^{−1} mod q$，$u_1 = H(m) w$，$u_2 = r w$，检查 $(g^{u_1} y^{u_2} mod p) mod q = r$。

正确性：$u_1 + x u_2 = w (H(m) + x r) ≡ k (mod q)$，所以 $g^{u_1} y^{u_2} = g^{u_1 + x u_2} = g^k$。

$k$ 一旦重复，私钥就暴露：两条消息的签名有同一个 $r$，$s_1 − s_2 ≡ k^{−1}(H(m_1) − H(m_2))$，先解出 $k$，再由 $s_1$ 解出 $x$。下面 ECDSA 的事故就是这样发生的。

FIPS 186-5（2023 年 2 月）不再批准用 DSA 生成签名，只允许验证旧签名；它的位置由 ECDSA 和 EdDSA 取代。量子计算机上，Shor 算法同样解有限域离散对数。

## 椭圆曲线

### 群律

取素数 $p > 3$ 和 $a, b ∈ \mathbb F_p$，满足 $4a^3 + 27b^2 ≠ 0$。曲线 $E: y^2 = x^3 + a x + b$ 上的点再加一个无穷远点 $O$，构成交换群：

- $O$ 是单位元，$P = (x, y)$ 的逆是 $(x, −y)$；
- 过 $P, Q$ 的直线与曲线交于第三点 $R$，规定 $P + Q = −R$。

代数上，$P ≠ ±Q$ 时取割线斜率 $λ = (y_2 − y_1)/(x_2 − x_1)$，$P = Q$ 时取切线斜率 $λ = (3x_1^2 + a)/(2y_1)$，则

$$x_3 = λ^2 − x_1 − x_2, \quad y_3 = λ(x_1 − x_3) − y_1.$$

公式只用到域里的加减乘除。交换律一望而知；结合律可以直接验证（一个繁琐的多项式恒等式），也可以把点对应到曲线的除子类群上得到。Hasse 定理给出点数的范围 $|#E(\mathbb F_p) − (p + 1)| ≤ 2\sqrt p$。

标量乘法 $[k]P = P + ⋯ + P$（$k$ 个）用“倍加”只需约 $2 log_2 k$ 次群运算；反过来，从 $P$ 和 $Q = [k]P$ 求 $k$，是**椭圆曲线离散对数问题**（ECDLP）。

### ECDH 与 X25519

ECDH 把 Diffie–Hellman 搬到曲线上：公开一个基点 $G$，其阶为素数 $n$；Alice 发 $[a]G$，Bob 发 $[b]G$，双方都算出 $[ab]G$。

X25519（RFC 7748，2016）是今天最常用的密钥交换。曲线是 Curve25519，Montgomery 形式 $v^2 = u^3 + 486662 u^2 + u$，定义在 $p = 2^{255} − 19$ 上；基点 $u = 9$，它生成的子群的阶是素数

$$ℓ = 2^{252} + 277 42317 77737 23535 35851 93779 08836 48493,$$

曲线的点数是 $8ℓ$。几处数学上的选择：

- **只用 $u$ 坐标。** $[k]P$ 的 $u$ 坐标可以用 Montgomery 阶梯只由 $u$ 坐标算出；阶梯每一位都做同样的运算，耗时与密钥无关。
- **修剪私钥。** 32 字节的随机私钥把最低 3 位清零，使标量是 8 的倍数，消去阶为 8 的小子群分量；最高位清零、次高位置 1，使阶梯的长度固定。
- **快速取模。** $p = 2^{255} − 19$ 接近 2 的幂，模 $p$ 约化只需移位和乘以 19。

公钥和共享秘密都是 32 字节。

### ECDSA 与 Ed25519

ECDSA 是 DSA 的椭圆曲线版本：私钥 $d$，公钥 $Q = [d]G$；签名取随机数 $k$，$r = x([k]G) mod n$，$s = k^{−1}(H(m) + d r) mod n$；验证检查 $[H(m) s^{−1}]G + [r s^{−1}]Q$ 的 $x$ 坐标模 $n$ 等于 $r$，推导与 DSA 相同。网站证书最常用 P-256 曲线 $y^2 = x^3 − 3x + b$，定义在 $p = 2^{256} − 2^{224} + 2^{192} + 2^{96} − 1$ 上。

随机数的教训：2010 年有人发现索尼 PlayStation 3 的固件签名每次都用同一个 $k$，由两个签名就算出了私钥。

Ed25519（RFC 8032，2017）用 Schnorr 式签名，并把随机数改成确定性的。曲线是与 Curve25519 双有理等价的扭曲 Edwards 曲线 $−x^2 + y^2 = 1 + d x^2 y^2$，$d = −121665/121666$。32 字节的私钥种子经 SHA-512 展开为标量 $s$ 和一段前缀；公钥 $A = [s]B$。

- **签名。** $r = H(前缀 ‖ M)$，$R = [r]B$，$k = H(R ‖ A ‖ M)$，$S = (r + k s) mod ℓ$；签名 $(R, S)$ 共 64 字节。
- **验证。** 检查 $[8][S]B = [8]R + [8][k]A$。
- **正确性。** $[S]B = [r]B + [k s]B = R + [k]A$；两边乘 8 是为了消去小子群的影响。

$r$ 由私钥前缀和消息确定，不依赖随机数生成器，同一条消息总得到同一个签名，PlayStation 3 那样的事故不会发生。公钥 32 字节。

### ECDLP 与 Pollard ρ

对一般的椭圆曲线，已知最好的算法是通用的：只把群当黑箱，只做群运算和比较。Pollard ρ 做一个伪随机游走 $X_{i+1} = F(X_i)$，每个点都记成 $X_i = [a_i]P + [b_i]Q$。群是有限的，游走终会重复；找到 $X_i = X_j$ 且 $b_i ≠ b_j$ 时，$[a_i − a_j]P = [b_j − b_i]Q = [k(b_j − b_i)]P$，于是

$$k ≡ (a_i − a_j)(b_j − b_i)^{−1} (mod n).$$

由生日悖论，期望约 $\sqrt{πn/2}$ 步就出现重复；利用 $P$ 与 $−P$ 的 $x$ 坐标相同，还能再省 $\sqrt 2$ 倍。它几乎只占常数内存，并且可以用“特异点”方法分给许多机器并行（[第 12 章](#/algorithm/pollard-rho)是同一想法用于分解）。Shoup 证明，对黑箱群，任何算法都至少要 $\sqrt n$ 量级的群运算，所以通用算法不可能更快。

$n ≈ 2^{256}$ 时这是约 $2^{128}$ 步。作为对照，2009 年研究者用两百多台 PlayStation 3 解出的是 112 位素数域曲线上的离散对数，而分解纪录已经是 896 位。

### 为什么没有指数演算

$\mathbb F_p$ 上的指数演算依赖整数的大小和素因子分解：一个元素可以是“光滑”的。椭圆曲线上的点没有这样的结构：没有合适的“小点”概念，也没有把一个点有效地写成小点之和的办法。因此对一般的曲线，至今只有 $\sqrt n$ 的通用攻击。

例外是几类特殊曲线，标准曲线都避开了它们：

- **嵌入次数小的曲线**，例如超奇异曲线：MOV 攻击用 Weil 配对把 ECDLP 转成某个 $\mathbb F_{p^k}^×$ 上的离散对数，再用指数演算。
- **反常曲线**，$#E(\mathbb F_p) = p$：离散对数可以在多项式时间内求出。
- **定义在合成次扩域上的曲线**：Weil 下降有时给出更快的算法。

### 256 位曲线为什么等于 3072 位 RSA

两边各代入最好的攻击：256 位曲线用 Pollard ρ 约 $2^{128}$ 步；3072 位 RSA 用数域筛，按上面 NIST 的换算式约 $2^{132}$，归入 128 位档。ρ 的代价是 $2^{位数/2}$，曲线每长 2 位，强度加 1 位；数域筛是亚指数的，强度越高，RSA 需要的模长增长得越快。曲线的公钥（X25519 为 32 字节，P-256 压缩后 33 字节）和签名（64 字节）比 RSA-3072 的 384 字节小得多，运算也快，这是椭圆曲线逐步取代 RSA 的主要原因。

### 量子计算机下的椭圆曲线

Shor 算法同样解 ECDLP，而且因为密钥短，曲线比 RSA 更早进入量子计算机的射程。2026 年 Google 量子 AI 等作者（Babbush 等）的估计：对比特币所用的 secp256k1 曲线，Shor 算法可以用不超过 1200 个逻辑量子比特和 9000 万个 Toffoli 门，或不超过 1450 个逻辑量子比特和 7000 万个 Toffoli 门完成；在物理错误率 $10^{−3}$、平面连接的超导架构上，用不到 50 万个物理量子比特，几分钟就能算完。对 RSA-2048 的 2025 年估计是不到一百万个物理量子比特、不到一周。这些数字是作者报告：他们用零知识证明说明电路存在，没有公开电路本身，尚无独立重复。

## 后量子：格

### 格与带误差学习

格是 $\mathbb R^m$ 中一组基 $b_1, …, b_d$ 的全部整系数组合 $\{∑ z_i b_i : z_i ∈ \mathbb Z\}$。同一个格有无穷多组基：好的基由短而近乎正交的向量组成，坏的基由长而几乎平行的向量组成。维数到几百时，只给一组坏基，找最短非零向量（SVP）或离给定点最近的格点（CVP），已知算法都要指数时间。

**带误差学习**（LWE）是 Regev 在 2005 年提出的：给定随机矩阵 $A ∈ \mathbb Z_q^{m×n}$ 和 $b = A s + e mod q$，其中误差 $e$ 的每个分量都很小，求 $s$。没有 $e$ 时，高斯消元立刻解出 $s$；有了 $e$，消元把误差放大到与 $q$ 同一量级，信息全被淹没。Regev 证明，在平均情形下解 LWE，就能用量子算法解任意格上近似 SVP 一类的最坏情形问题。不过实用参数比这个归约要求的小，实际安全性仍按已知最好的攻击估计。

**模格。** 直接用 LWE，公钥是一个很大的矩阵。ML-KEM 和 ML-DSA 把 $\mathbb Z_q$ 换成多项式环 $R_q = \mathbb Z_q[X]/(X^{256} + 1)$：一个环元素相当于一个有特殊结构的 256×256 矩阵，只需存 256 个系数，乘法可以用数论变换（NTT）快速完成。矩阵 $A$ 由 $k × k$ 个环元素组成，相应的问题叫模带误差学习（MLWE），$k$ 调节安全级别。

### ML-KEM：Regev 式加密

ML-KEM（FIPS 203，2024 年 8 月）的核心是一个公钥加密方案 K-PKE。下面去掉了压缩和编码的细节。“小”的多项式指系数在 $[−η, η]$ 之内。

- **密钥。** $A ∈ R_q^{k×k}$ 均匀随机（由 32 字节的种子展开），取小的 $s, e ∈ R_q^k$，令 $t = A s + e$。公钥 $(A, t)$，私钥 $s$。
- **加密** 256 位的消息 $m$，把它看作系数为 0 或 1 的多项式：取小的 $r, e_1 ∈ R_q^k$ 和小的 $e_2 ∈ R_q$，

$$u = A^T r + e_1, \quad v = t^T r + e_2 + ⌈q/2⌋ m.$$

- **解密。** 计算 $v − s^T u$，把每个系数归到 0 与 $⌈q/2⌋$ 中较近的一个。

**为什么解密正确。** 代入 $t$ 和 $u$：

$$v − s^T u = (A s + e)^T r + e_2 + ⌈q/2⌋ m − s^T (A^T r + e_1) = e^T r − s^T e_1 + e_2 + ⌈q/2⌋ m.$$

$(A s)^T r$ 与 $s^T A^T r$ 相等而相消（环是交换的）。余下的噪声 $w = e^T r − s^T e_1 + e_2$ 由小系数的乘积相加而成：它的每个系数是 $2 · 256k$ 个这样的乘积之和再加一个小数，正负相抵，通常只有几十，而 $q/4 ≈ 832$。只要 $w$ 的每个系数的绝对值小于 $q/4$，归整就恢复出 $m$。实际方案还把 $u, v$ 截去低位来缩短密文，多出的舍入误差同样算进噪声。FIPS 203 给出的解密失败概率是：ML-KEM-512 为 $2^{−138.8}$，ML-KEM-768 为 $2^{−164.8}$，ML-KEM-1024 为 $2^{−174.8}$。

**为什么安全。** 在 MLWE 假设下，$t$ 与均匀随机不可区分；于是 $(u, v)$ 也与均匀随机不可区分，因为把 $t$ 换成随机后，$(A^T r + e_1, t^T r + e_2)$ 又是一组 MLWE 样本，$m$ 被完全盖住。这是被动攻击下的安全。

**从加密到密钥封装。** 实际要防的是攻击者送来精心构造的密文、观察对方的反应。ML-KEM 用 Fujisaki–Okamoto 变换：封装方随机取 $m$，由 $m$ 和公钥的哈希确定性地导出共享密钥 $K$ 与加密用的随机数，再加密 $m$；解封装方解出 $m$ 后用同样的随机数重新加密，与收到的密文一致才输出 $K$，否则输出由私钥中一个秘密值和密文导出的伪随机密钥（隐式拒绝）。共享密钥是 32 字节。

**参数。** $n = 256$，$q = 3329$；大小以字节计。

| 参数集 | $k$ | $η_1$ | $η_2$ | $(d_u, d_v)$ | 类别 | 封装公钥 | 密文 | 解封装私钥 |
|---|---|---|---|---|---|---|---|---|
| ML-KEM-512 | 2 | 3 | 2 | (10, 4) | 1 | 800 | 768 | 1632 |
| ML-KEM-768 | 3 | 2 | 2 | (10, 4) | 3 | 1184 | 1088 | 2400 |
| ML-KEM-1024 | 4 | 2 | 2 | (11, 5) | 5 | 1568 | 1568 | 3168 |

$d_u, d_v$ 是密文两部分每个系数保留的位数。ML-KEM-768 的公钥是 X25519 公钥的 37 倍。

### 格基约化：主要的攻击

攻击 LWE 的标准做法是把它变成格问题。$b − A s = e$ 很短，所以由 $(e, s, 1)$ 适当缩放得到的向量，是某个用 $A$ 和 $b$ 构造的格里一个异常短的向量，找到它就得到 $s$（原始攻击）；也可以在对偶格里找短向量来区分 $b$ 与随机向量（对偶攻击）。两者都靠格基约化。

- **LLL**（Lenstra、Lenstra、Lovász，1982）在多项式时间内把基变好，但找到的向量只保证不超过最短向量的 $2^{O(d)}$ 倍。它在分解里也有用：Coppersmith 方法就是用 LLL 找多项式的小根（[第 23 章](#/algorithm/coppersmith)）。
- **BKZ** 把 LLL 推广到“块”：每次在一个 $β$ 维的投影子格里精确求最短向量。块越大结果越好，代价由 $β$ 维 SVP 决定。最快的 SVP 算法是筛法，经典约 $2^{0.292β}$，量子约 $2^{0.265β}$，各自还有低阶项。

按只计一次 $β$ 维筛法代价的“核心 SVP”方法，Kyber（ML-KEM 的前身，参数相同）的第三轮设计文档给出：

| | ML-KEM-512 | ML-KEM-768 | ML-KEM-1024 |
|---|---|---|---|
| 原始攻击所需的块大小 $β$ | 406 | 626 | 878 |
| 经典核心 SVP | $2^{118}$ | $2^{183}$ | $2^{256}$ |
| 量子核心 SVP | $2^{107}$ | $2^{166}$ | $2^{232}$ |

核心 SVP 是刻意保守的下估计。同一文档更细的门数估计，ML-KEM-512 约为 $2^{151.5}$ 个门，高于穷举 AES-128 所需的约 $2^{143}$ 个门。

已知的量子算法对格问题只把指数里的常数从 0.292 降到 0.265。Shor 算法解的是交换群里的隐藏子群问题，分解、有限域与椭圆曲线离散对数都属于这一类；格问题与之相近的是二面体群（不交换）上的隐藏子群问题，那里已知最好的量子算法（Kuperberg）也是亚指数的。2024 年 4 月有人宣布了解 LWE 的多项式时间量子算法，一周多后发现证明有错，作者撤回了这一结论。格问题的困难性和分解一样，靠的是长期攻击没有成功。

### ML-DSA：带中止的 Fiat–Shamir

先看 Schnorr 签名。证明者知道 $x$，公开 $y = g^x$：先发承诺 $g^r$，收到挑战 $c$，回答 $z = r + c x$；验证者检查 $g^z = g^r y^c$。Fiat–Shamir 方法把挑战换成 $c = H(承诺 ‖ 消息)$，交互证明就成了签名。

ML-DSA（FIPS 204，2024 年 8 月）把这套做法搬到格上。私钥是系数很小的 $s_1 ∈ R_q^{ℓ}$ 和 $s_2 ∈ R_q^k$，公钥 $t = A s_1 + s_2$。

- **签名。** 取 $y$，系数在 $(−γ_1, γ_1]$ 内均匀；令 $w = A y$，取它的高位 $w_1$；挑战 $c = H(μ ‖ w_1)$ 是恰有 $τ$ 个系数为 ±1、其余为 0 的多项式（$μ$ 是消息与公钥的哈希）；回答 $z = y + c s_1$。
- **验证。** 由 $z$ 和公钥算出

$$A z − c t = A y + c A s_1 − c A s_1 − c s_2 = w − c s_2,$$

取高位，检查它与 $μ$ 的哈希等于签名中的 $c$。$c s_2$ 的系数不超过 $β = τη$；只要 $w$ 的低位离进位的边界足够远，$w − c s_2$ 与 $w$ 的高位相同，验证者就重新得到同一个 $w_1$ 和 $c$。

**为什么要中止。** $z = y + c s_1$ 的分布以 $c s_1$ 为中心偏移，收集足够多的签名就能把 $s_1$ 统计出来。办法是拒绝采样：只要 $z$ 有一个系数的绝对值不小于 $γ_1 − β$，就丢掉重来。被接受的 $z$ 与私钥无关：$c s_1$ 的每个系数绝对值至多 $β$，所以对任何 $|v| < γ_1 − β$，

$$Pr[z_i = v] = Pr[y_i = v − (c s_1)_i] = 1/(2γ_1),$$

这与 $s_1$ 无关，被接受的 $z$ 在 $(−(γ_1 − β), γ_1 − β)$ 上均匀分布。第二个条件要求 $w − c s_2$ 的低位离边界至少 $β$，保证上面“高位不变”成立。两个条件都满足才输出签名，三个参数集平均分别循环 4.25、5.1、3.85 次。

实际方案还有几处压缩：公钥只存 $t$ 去掉低 13 位后的部分，签名附一个“提示”，让验证者补回丢掉的进位；签名里只存挑战的哈希。伪造签名要找短的 $z$ 和 $c$，使 $H(μ ‖ A z − c t 的高位) = c$，这是模短整数解问题（MSIS）的一个变体 SelfTargetMSIS；由公钥恢复私钥则要解 MLWE。

参数：$q = 8380417 = 2^{23} − 2^{13} + 1$，$n = 256$；大小以字节计。

| 参数集 | $(k, ℓ)$ | $η$ | $τ$ | $γ_1$ | 类别 | 公钥 | 签名 | 私钥 |
|---|---|---|---|---|---|---|---|---|
| ML-DSA-44 | (4, 4) | 2 | 39 | $2^{17}$ | 2 | 1312 | 2420 | 2560 |
| ML-DSA-65 | (6, 5) | 4 | 49 | $2^{19}$ | 3 | 1952 | 3309 | 4032 |
| ML-DSA-87 | (8, 7) | 2 | 60 | $2^{19}$ | 5 | 2592 | 4627 | 4896 |

## 后量子：哈希与纠错码

### SLH-DSA：只依赖哈希函数

SLH-DSA（FIPS 205，2024 年 8 月，原名 SPHINCS+）的安全性只依赖哈希函数的性质，是假设最少的签名。它由三层积木搭成。

**一次性签名。** Lamport（1979）的方案签一个 $n$ 位摘要 $d_1 … d_n$：私钥是 $2n$ 个随机串 $x_{i,0}, x_{i,1}$，公钥是它们的哈希 $y_{i,0} = F(x_{i,0})$、$y_{i,1} = F(x_{i,1})$。签名对每一位公开 $x_{i, d_i}$，验证者哈希后与公钥比对。对新消息伪造签名，至少要在某一位上给出没公开过的串，也就是求 $F$ 的原像。同一把钥匙签两条消息会公开更多私钥，所以只能用一次。Winternitz 的改进把每 4 位编成 0 到 15 的一个数字 $j$，公开哈希链上的 $F^j(x)$，验证者再哈希 $15 − j$ 次得到公钥；攻击者能沿链往后算，所以再附上各数字的校验和 $∑ (15 − j)$，把某个数字改大会使校验和变小，而改小要求原像。SLH-DSA 用这种链的变体 WOTS+。

**Merkle 树。** 生成 $2^h$ 个一次性密钥，把它们的公钥哈希作为叶子，两两哈希向上，根就是整个方案的公钥。签名是某个叶子的一次性签名加上从这片叶子到根的 $h$ 个兄弟节点（认证路径）；验证者由它们重新算出根并比对。伪造需要哈希碰撞或原像。

**去掉状态。** 一棵 Merkle 树的叶子必须轮流使用、永不重复，签名者要记住用到了哪一片；XMSS 和 LMS 就是这样的有状态方案（NIST SP 800-208）。SLH-DSA 去掉了状态：把多层树叠成总高度 63 到 68 的“超树”，由消息的哈希伪随机地选一片叶子，最底层挂一个能容忍少量重复使用的“少次签名” FORS。叶子极多，同一把钥匙可以签 $2^{64}$ 条消息；每秒签一百亿条，也要五十八年才签得完。

Grover 算法只把找原像降到平方根，所以哈希输出长度 $n$ 取 16、24、32 字节，分别对应类别 1、3、5。

| 参数集（SHA2 或 SHAKE） | 类别 | 公钥 | 签名（s 版 / f 版） |
|---|---|---|---|
| SLH-DSA-128 | 1 | 32 | 7856 / 17088 |
| SLH-DSA-192 | 3 | 48 | 16224 / 35664 |
| SLH-DSA-256 | 5 | 64 | 29792 / 49856 |

大小以字节计；s 版签名较小但签得慢，f 版签得快但签名较大。公钥极小，签名却是 ML-DSA 相应参数集的约 3 到 11 倍，签名速度也慢得多，适合签得少、要求假设最保守的场合。

### HQC：纠错码

基于纠错码的密码与格密码很像，只是把“系数小”换成“汉明重量小”：在一个随机线性码里，从带少量错误的码字中找出错误的位置（一般译码问题）是 NP 难的，已知最好的算法是 1962 年 Prange 开创的信息集译码，代价是指数级的。

HQC 在环 $\mathbb F_2[X]/(X^n − 1)$ 里工作，几乎逐行对应上面的 Regev 式加密：

- **密钥。** $h$ 随机，$x, y$ 是重量为 $ω$ 的稀疏向量；公钥 $(h, s = x + h y)$，私钥 $y$。
- **加密。** 取稀疏的 $r_1, r_2, e$，$u = r_1 + h r_2$，$v = m G + s r_2 + e$，其中 $G$ 是一个公开的纠错码（Reed–Muller 码与 Reed–Solomon 码的级联）。
- **解密。** $v + u y = m G + x r_2 + r_1 y + e$（特征 2 里加减相同，$h r_2 y$ 两项相消），后三项都由稀疏向量相乘得到，重量不大，用 $G$ 的译码算法纠掉，就得到 $m$。

NIST 在 2025 年 3 月选定 HQC 作为 ML-KEM 的后备：万一格出问题，还有一个数学基础不同的标准可用。草案（预计编号 FIPS 207）征求意见后，计划在 2027 年前后定稿。按 2025 年 8 月的规范，HQC-1（类别 1）的公钥 2241 字节、密文 4433 字节，分别约为 ML-KEM-512 的 3 倍和 6 倍。

## 总表

前三类公钥体制按 128 位强度取参数；后量子体制取目前用得最多或最小的参数集。大小以字节计。

| 体制 | 依赖的问题 | 最好的经典攻击 | 量子攻击 | 典型参数 | 公钥 / 签名或密文 |
|---|---|---|---|---|---|
| AES | 无结构，视作伪随机置换 | 双簇攻击，AES-128 约 $2^{126.1}$ | Grover，平方根加速，须串行 | 128 或 256 位密钥 | 密钥 16 或 32 |
| ChaCha20-Poly1305 | 无结构，视作伪随机函数 | 只到 20 轮中的 7.5 轮 | Grover | 256 位密钥 | 密钥 32，标签 16 |
| SHA-256、SHA3-256 | 抗碰撞与抗原像 | 生日攻击，$2^{128}$ | 原像 $2^{128}$；碰撞无实际加速 | 256 位输出 | 摘要 32 |
| RSA | 分解 | 数域筛，$L_N[1/3, 1.923]$ | Shor | 3072 位模数 | 384 / 384 |
| 有限域 DH、DSA | $\mathbb F_p^×$ 中的离散对数 | 数域筛，$L_p[1/3, 1.923]$，可预计算 | Shor | $p$ 3072 位，$q$ 256 位 | 384 / 64 |
| ECDH、ECDSA、X25519、Ed25519 | 椭圆曲线离散对数 | Pollard ρ，约 $2^{128}$ | Shor | 256 位曲线 | 32 或 33 / 64 |
| ML-KEM-768 | 模带误差学习 | BKZ，核心 SVP $2^{183}$ | 核心 SVP $2^{166}$ | 类别 3 | 1184 / 密文 1088 |
| ML-DSA-44 | MLWE 与 SelfTargetMSIS | BKZ | 只有筛法的小幅加速 | 类别 2 | 1312 / 2420 |
| SLH-DSA-128s | 哈希函数 | 通用攻击 | Grover | 类别 1 | 32 / 7856 |
| HQC-1 | 准循环码的译码 | 信息集译码 | Grover 加速的信息集译码 | 类别 1 | 2241 / 密文 4433 |

表里有三条分界。对称密码和哈希只需加长。RSA、有限域与椭圆曲线体制建立在交换群的问题上，Shor 算法一并打破它们；其中只有 RSA 与有限域体制会随分解与数域筛的进展变弱，椭圆曲线不会。后量子体制的密钥和签名大一到两个数量级，安全性靠的是多年攻击没有成功，而不是证明。

## 混合方案：两把锁

在迁移期，密钥交换普遍同时用一个经典算法和一个后量子算法，两者都被打破才会泄密。理由有三条。

1. **后量子方案还年轻。** 2022 年，两个进入 NIST 后期评审的方案被经典计算机攻破：基于同源的 SIKE，Castryck 与 Decru 在单核上约一小时恢复了类别 1 参数的私钥；多变量签名 Rainbow，Beullens 用一台笔记本电脑在一个周末攻破了类别 1 参数。格方案经受了长得多的分析，但没有人能保证。
2. **实现也还年轻。** 新代码中的侧信道和错误需要时间才能被发现和修掉。
3. **经典方案对今天的攻击者是可靠的。** 椭圆曲线怕的只是未来的量子计算机，而“先存下，以后再解”使后量子保护必须现在就加上。

TLS 里最常用的组合是 X25519MLKEM768（IETF 草案 draft-ietf-tls-ecdhe-mlkem，组编号 0x11EC）：

- 客户端发出 ML-KEM-768 的封装公钥（1184 字节）接上 X25519 公钥（32 字节），共 1216 字节；
- 服务器回 ML-KEM 密文（1088 字节）接上自己的 X25519 公钥（32 字节），共 1120 字节；
- 共享秘密是 ML-KEM 的 32 字节共享密钥接上 X25519 的 32 字节共享秘密，作为 TLS 1.3 密钥派生的输入。

HKDF 把两段拼起来再哈希；把它当作理想的哈希函数，只要其中一段对攻击者未知且随机，导出的密钥就不可预测。代价是每个方向多出一千多字节。签名的混合更难，证书链里每个签名都要变大，浏览器为此采用的 Merkle 树证书见[第 4 章](#/read/cryptography)。

## 密码与数学的地图

用途、算法、难题与数学领域可以排成四层，自上而下每条线都表示“依赖”。上两层变化快：用途不断增加，算法大约二三十年换一代，眼下正在加入后量子体制。下两层稳定得多：经典公钥密码依赖数论与代数几何里的问题，后量子公钥密码换到数的几何、编码理论与概率；对称密码与哈希没有可以归约的数学难题，它们的安全靠有限域上的设计，以及对差分、线性等攻击的分析。

```figure crypto-map
```

### 从用途到数学

- **几乎每种用途都同时用到三种颜色。** 对称密码加密数据，公钥密码交换密钥或签名，哈希贯穿其中。差别在公钥部分：网页、SSH 和即时通信的密钥交换已经开始混合后量子算法（Signal 2023 年的 PQXDH 和 Apple 2024 年的 iMessage PQ3 都在椭圆曲线之外加上了 Kyber，Signal 2025 年又把 ML-KEM 用进持续的密钥更新），而证书、代码签名、DNSSEC、银行卡与身份证仍然全靠 RSA 和椭圆曲线。
- **一个难题往往连到几个数学领域。** 分解与有限域离散对数的最好算法是数域筛：它在代数数域里分解理想（代数数论），代价由光滑数的密度决定（解析数论，[第 35 章](#/read/smooth-numbers)）。椭圆曲线离散对数的难度来自代数几何：曲线上的点没有“大小”，指数演算无从下手。格问题属于数的几何：Minkowski 定理给出最短向量长度的上界，LLL 与 BKZ 是求短向量的算法；ML-KEM 与 ML-DSA 的环是分圆环（代数数论），而它们的安全归约要用格上的离散高斯分布与 Fourier 分析。
- **量子计算只连到左边三个难题。** Shor 算法解的是交换群里的隐藏子群问题，分解与两种离散对数都属于这一类，格、编码与哈希问题不属于。
- **计算复杂性是所有方块共同的前提。** 几乎所有密码体制都以单向函数存在为前提，即容易计算而难以求逆的函数；单向函数存在蕴含 P ≠ NP，而这本身没有证明。

### 黎曼猜想在哪里

**经典的黎曼猜想没有用到。** 黎曼猜想说 $ζ(s)$ 的非平凡零点都在直线 $Re s = 1/2$ 上。现行的密码系统，无论生成密钥还是论证安全，都不依赖它：生成 RSA 素数用 Miller–Rabin 这样的概率判素，不需要任何猜想。

**广义黎曼猜想（GRH）出现在一些算法的证明里。** Miller 1976 年在 GRH 下证明了确定性的多项式时间判素；找二次非剩余、由 $φ(N)$ 的倍数确定地分解、类群方法的运行时间，也都有 GRH 下的证明。GRH 在这里的作用是把随机算法变成确定算法、把启发式变成定理，并不让实际计算更快（[第 41 章](#/read/rh-and-factoring)）。

**天天在用的是有限域上的“黎曼猜想”，而那是定理。** 设 $E$ 是 $\mathbb F_p$ 上的椭圆曲线，$a = p + 1 − #E(\mathbb F_p)$。$E$ 的 zeta 函数是

$$Z(E, T) = (1 − a T + p T^2) / ((1 − T)(1 − p T)).$$

分子的两个根的绝对值都等于 $p^{−1/2}$，等价于 $|a| ≤ 2\sqrt p$；令 $T = p^{−s}$，这正是说零点都在 $Re s = 1/2$ 上，与黎曼猜想同形。Hasse 1933 年证明了这一点（1936 年发表），Weil 在 1940 年代推广到任意曲线，Deligne 1974 年推广到任意代数簇，完成了 Weil 猜想的证明。它在密码里有三处用处：

1. **确定曲线群的大小。** $#E(\mathbb F_p)$ 落在 $p + 1 ± 2\sqrt p$ 之内，所以 256 位素数上的曲线群也约有 256 位，Pollard ρ 的 $2^{128}$ 由此而来。挑选标准曲线时，还要用 Schoof 算法（1985）精确算出点数，确认群的阶是一个大素数或它的小倍数。
2. **椭圆曲线分解法。** [第 15 章](#/algorithm/ecm)的方法每换一条曲线，就得到 Hasse 区间里的另一个群的阶；成功率取决于这个短区间里光滑数有多少，这一点至今没有无条件的证明。
3. **超奇异同源图是 Ramanujan 图。** Pizer 1990 年证明：以超奇异椭圆曲线为顶点、$ℓ$ 次同源为边的图，所有非平凡特征值的绝对值不超过 $2\sqrt ℓ$，这是 $ℓ + 1$ 正则图在渐近意义下最好的界；证明依赖 Deligne 对 Ramanujan–Petersson 猜想的证明，后者建立在 Weil 猜想之上。所以图上的随机游走很快变得均匀，Charles、Goren 与 Lauter 2009 年用它构造了哈希函数，基于同源的密码也依赖这一点。

### 深数学进入密码的几个例子

- **配对。** 椭圆曲线上的 Weil 配对（实际更常用 Tate 配对）把两个 $n$ 阶点映到某个有限域 $\mathbb F_{p^k}$ 里的 $n$ 次单位根，并且是双线性的：$e([a]P, [b]Q) = e(P, Q)^{ab}$。它既能攻击也能构造。MOV 攻击（1993）用它把 $Q = [k]P$ 变成 $\mathbb F_{p^k}^×$ 里的 $e(Q, R) = e(P, R)^k$，嵌入次数 $k$ 小时就能用指数演算，所以标准曲线避开了这类曲线。BLS 签名（Boneh、Lynn、Shacham，2001）反过来利用它：私钥 $x$，公钥 $X = [x]G$，签名 $σ = [x]H(m)$，其中 $H$ 把消息映到曲线上的点；验证 $e(σ, G) = e(H(m), X)$，两边都等于 $e(H(m), G)^x$。签名只是一个点，许多签名可以相加成一个；以太坊的权益证明共识用 BLS12-381 曲线上的 BLS 签名聚合大量验证者的签名。配对曲线要同时防曲线上的 ρ 和 $\mathbb F_{p^k}$ 上的数域筛，2016 年 Kim 与 Barbulescu 改进扩域上的数域筛之后，一些配对曲线的安全估计被下调。
- **p 进方法。** 若 $#E(\mathbb F_p) = p$（反常曲线），把曲线和点提升到 p 进数域上，用 p 进椭圆对数把这个群同构到加法群 $\mathbb F_p$，离散对数就变成一次除法。Smart、Satoh 与 Araki、Semaev 在 1998 至 1999 年各自给出这个攻击，代价是多项式时间。
- **阿贝尔曲面。** SIDH 依赖的问题是：已知两条超奇异椭圆曲线之间有一个给定次数的同源，把它找出来；协议还公开了若干挠点在这个同源下的像。Castryck 与 Decru 2022 年利用 Kani 1997 年的一个定理（它刻画由两条椭圆曲线之积出发的某类同源何时分裂成两条曲线之积），在二维的阿贝尔曲面（亏格 2 曲线的 Jacobi 簇）上计算同源，借公开的挠点像逐段恢复秘密同源；SIKE 的类别 1 参数在单核上约一小时被攻破。
- **分圆环与数论变换。** ML-KEM 的环 $R_q = \mathbb Z_q[X]/(X^{256} + 1)$ 里，$X^{256} + 1$ 是第 512 个分圆多项式，$\mathbb Z[X]/(X^{256} + 1)$ 就是分圆域 $\mathbb Q(ζ_{512})$ 的整数环。$q = 3329 = 13 · 256 + 1$，$\mathbb Z_q$ 里有 256 次本原单位根（17 就是一个），没有 512 次的，所以 $X^{256} + 1$ 模 $q$ 分解成 128 个二次因子。由中国剩余定理，$R_q$ 同构于 128 个二次扩张的直和，乘法在那里逐分量进行，换到这个表示的变换就是数论变换，即有限域上的快速 Fourier 变换。用代数数论的话说，$q$ 在这个分圆域里分裂成 128 个剩余次数为 2 的素理想。
- **最坏情形到平均情形。** Ajtai 1996 年证明：随机格上的短整数解问题（SIS）若能平均地解，任意格上的某些近似最短向量问题就都能解。Regev 2005 年对 LWE 证明了量子版本，Lyubashevsky、Peikert 与 Regev 2010 年推广到分圆环上的理想格。证明的工具是格上的离散高斯分布与 Fourier 分析（Micciancio 与 Regev 的光滑参数）。这类归约是格密码特有的理论依据，不过如前所述，实用参数比归约要求的小。

## 出处

- TLS：E. Rescorla, [RFC 8446](https://www.rfc-editor.org/rfc/rfc8446), 2018；[RFC 9846](https://www.rfc-editor.org/rfc/rfc9846), 2026；D. Gillmor, [RFC 7919](https://www.rfc-editor.org/rfc/rfc7919)（ffdhe 群）, 2016；H. Krawczyk, P. Eronen, [RFC 5869](https://www.rfc-editor.org/rfc/rfc5869)（HKDF）, 2010；K. Kwiatkowski 等，[draft-ietf-tls-ecdhe-mlkem-05](https://datatracker.ietf.org/doc/draft-ietf-tls-ecdhe-mlkem/), 2026（草案）。
- 安全强度：NIST [SP 800-57 Part 1 Rev. 5](https://doi.org/10.6028/NIST.SP.800-57pt1r5), 2020，表 2 与表 4；NIST 与加拿大网络安全中心，[Implementation Guidance for FIPS 140-3](https://csrc.nist.gov/projects/cryptographic-module-validation-program/fips-140-3-ig-announcements), D.B 节（2026 年 11 月 20 日版）。后量子类别的定义见 FIPS 203 第 5 节与 NIST 2016 年的征集公告。
- AES：NIST [FIPS 197](https://doi.org/10.6028/NIST.FIPS.197-upd1), 2001（2023 年更新）；J. Daemen, V. Rijmen, *The Design of Rijndael*, Springer, 2002；A. Bogdanov, D. Khovratovich, C. Rechberger, [Biclique cryptanalysis of the full AES](https://eprint.iacr.org/2011/449), ASIACRYPT 2011。
- ChaCha20 与 Poly1305：Y. Nir, A. Langley, [RFC 8439](https://www.rfc-editor.org/rfc/rfc8439), 2018；D. J. Bernstein, ChaCha, a variant of Salsa20, 2008；A. Flórez-Gutiérrez, Y. Todo, [IACR ePrint 2025/437](https://eprint.iacr.org/2025/437), 2025（7 轮与 7.5 轮）。
- GCM：NIST [SP 800-38D](https://doi.org/10.6028/NIST.SP.800-38D), 2007；A. Joux, Authentication failures in NIST version of GCM, 2006（对 GCM 草案的意见）。
- 哈希：NIST [FIPS 180-4](https://doi.org/10.6028/NIST.FIPS.180-4), 2015；[FIPS 202](https://doi.org/10.6028/NIST.FIPS.202), 2015；M. Stevens 等，[The first collision for full SHA-1](https://shattered.io/), CRYPTO 2017；D. J. Bernstein, Cost analysis of hash collisions: will quantum computers make SHARCS obsolete?, SHARCS 2009。
- RSA：K. Moriarty 等，[RFC 8017](https://www.rfc-editor.org/rfc/rfc8017)（PKCS #1 v2.2）, 2016；C. Gidney, [How to factor 2048 bit RSA integers with less than a million noisy qubits](https://arxiv.org/abs/2505.15917), 2025。
- 离散对数：W. Diffie, M. Hellman, New directions in cryptography, *IEEE Trans. Inf. Theory* 22 (1976), 644–654；D. Adrian 等，[Imperfect forward secrecy: how Diffie-Hellman fails in practice](https://weakdh.org/), ACM CCS 2015；F. Boudot 等，[Comparing the difficulty of factorization and discrete logarithm: a 240-digit experiment](https://arxiv.org/abs/2006.06197), CRYPTO 2020；NIST [FIPS 186-5](https://doi.org/10.6028/NIST.FIPS.186-5), 2023。
- 椭圆曲线：A. Langley, M. Hamburg, S. Turner, [RFC 7748](https://www.rfc-editor.org/rfc/rfc7748), 2016；S. Josefsson, I. Liusvaara, [RFC 8032](https://www.rfc-editor.org/rfc/rfc8032), 2017；V. Shoup, Lower bounds for discrete logarithms and related problems, EUROCRYPT 1997；A. Menezes, T. Okamoto, S. Vanstone, Reducing elliptic curve logarithms to logarithms in a finite field, *IEEE Trans. Inf. Theory* 39 (1993)；N. Smart, The discrete logarithm problem on elliptic curves of trace one, *J. Cryptology* 12 (1999)；J. Bos 等，Solving a 112-bit prime elliptic curve discrete logarithm problem on game consoles using sloppy reduction, *Int. J. Applied Cryptography* 2 (2012)；fail0verflow, Console Hacking 2010, 27C3；R. Babbush 等，[Securing elliptic curve cryptocurrencies against quantum vulnerabilities](https://arxiv.org/abs/2603.28846), 2026。
- 格：O. Regev, On lattices, learning with errors, random linear codes, and cryptography, STOC 2005；A. Langlois, D. Stehlé, Worst-case to average-case reductions for module lattices, *Des. Codes Cryptogr.* 75 (2015)；A. K. Lenstra, H. W. Lenstra, L. Lovász, Factoring polynomials with rational coefficients, *Math. Ann.* 261 (1982)；C. P. Schnorr, M. Euchner, Lattice basis reduction, *Math. Program.* 66 (1994)；A. Becker, L. Ducas, N. Gama, T. Laarhoven, New directions in nearest neighbor searching, SODA 2016；T. Laarhoven, Search problems in cryptography, 博士论文, 2015；R. Avanzi 等，[CRYSTALS-Kyber, Algorithm specifications and supporting documentation (version 3.02)](https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf), 2021，表 4；O. Regev, Quantum computation and lattice problems, FOCS 2002；G. Kuperberg, A subexponential-time quantum algorithm for the dihedral hidden subgroup problem, *SIAM J. Comput.* 35 (2005)；Y. Chen, [Quantum algorithms for lattice problems](https://eprint.iacr.org/2024/555), 2024（已撤回结论）。
- 后量子标准：NIST [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final)、[FIPS 204](https://csrc.nist.gov/pubs/fips/204/final)、[FIPS 205](https://csrc.nist.gov/pubs/fips/205/final), 2024；V. Lyubashevsky, Fiat-Shamir with aborts, ASIACRYPT 2009；L. Lamport, Constructing digital signatures from a one way function, SRI CSL-98, 1979；R. Merkle, A certified digital signature, CRYPTO 1989；D. J. Bernstein 等，The SPHINCS+ signature framework, ACM CCS 2019；NIST [SP 800-208](https://doi.org/10.6028/NIST.SP.800-208), 2020。
- 纠错码：E. Prange, The use of information sets in decoding cyclic codes, *IRE Trans. Inf. Theory* 8 (1962)；C. Aguilar Melchor 等，[HQC specifications](https://www.pqc-hqc.org/doc/hqc_specifications_2025_08_22.pdf), 2025 年 8 月 22 日版，表 5 与表 6；NIST [IR 8545](https://doi.org/10.6028/NIST.IR.8545), 2025。
- 被攻破的候选：W. Castryck, T. Decru, [An efficient key recovery attack on SIDH](https://eprint.iacr.org/2022/975), EUROCRYPT 2023；W. Beullens, Breaking Rainbow takes a weekend on a laptop, CRYPTO 2022。
- 地图与黎曼猜想：G. L. Miller, Riemann's hypothesis and tests for primality, *J. Comput. Syst. Sci.* 13 (1976)；H. Hasse, Zur Theorie der abstrakten elliptischen Funktionenkörper I–III, *J. reine angew. Math.* 175 (1936)；A. Weil, *Sur les courbes algébriques et les variétés qui s'en déduisent*, Hermann, 1948；P. Deligne, La conjecture de Weil I, *Publ. Math. IHÉS* 43 (1974)；J. S. Milne, [The Riemann hypothesis over finite fields: from Weil to the present day](https://arxiv.org/abs/1509.00797), 2015；R. Schoof, Elliptic curves over finite fields and the computation of square roots mod p, *Math. Comp.* 44 (1985)；H. W. Lenstra Jr., Factoring integers with elliptic curves, *Ann. of Math.* 126 (1987)；A. Pizer, [Ramanujan graphs and Hecke operators](https://doi.org/10.1090/S0273-0979-1990-15918-X), *Bull. AMS* 23 (1990)；D. Charles, E. Goren, K. Lauter, Cryptographic hash functions from expander graphs, *J. Cryptology* 22 (2009)。
- 配对与 p 进方法：D. Boneh, B. Lynn, H. Shacham, Short signatures from the Weil pairing, ASIACRYPT 2001（*J. Cryptology* 17, 2004）；[Ethereum consensus specifications](https://github.com/ethereum/consensus-specs)（BLS 签名一节）；T. Kim, R. Barbulescu, Extended tower number field sieve: a new complexity for the medium prime case, CRYPTO 2016；T. Satoh, K. Araki, *Comment. Math. Univ. St. Pauli* 47 (1998)；I. Semaev, *Math. Comp.* 67 (1998)。
- 阿贝尔曲面：E. Kani, The number of curves of genus two with elliptic differentials, *J. reine angew. Math.* 485 (1997)；S. Galbraith, [Kani for beginners](https://www.math.auckland.ac.nz/~sgal018/kani.pdf)。
- 格的归约：M. Ajtai, Generating hard instances of lattice problems, STOC 1996；V. Lyubashevsky, C. Peikert, O. Regev, On ideal lattices and learning with errors over rings, EUROCRYPT 2010；D. Micciancio, O. Regev, Worst-case to average-case reductions based on Gaussian measures, *SIAM J. Comput.* 37 (2007)。
- 即时通信：Signal, [The PQXDH key agreement protocol](https://signal.org/docs/specifications/pqxdh/), 2023；Signal, [Signal Protocol and post-quantum ratchets](https://signal.org/blog/spqr/), 2025；Apple, [iMessage with PQ3](https://security.apple.com/blog/imessage-pq3/), 2024。
