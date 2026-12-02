# 分解与密码：这个难度保护着什么

今天的网络安全有很大一部分建立在一个假设上：两个大素数的乘积在实际上分解不了。RSA 的私钥就是这两个素数，网站证书、软件更新、电子签名和许多加密邮件都用它。

公开分解过的最大一般整数是 896 bit，而现行的最低标准是 2048 bit。按数域筛代价公式的领先项，两者相差约 $10^{10}$ 倍，经典计算机上看不到威胁。威胁来自两处：分解算法出现实质性的突破，目前没有迹象；以及大规模的量子计算机，它会同时打破 RSA 和椭圆曲线密码。后一种可能性已经足以让全世界开始更换公钥密码：NIST 2026 年 10 月定稿的过渡计划，把 RSA 与椭圆曲线密码在 2030 年后列为不推荐、2035 年后不再允许。

## RSA 怎样依赖分解

取两个大素数 $p, q$，令 $N = p q$，$λ(N) = lcm(p−1, q−1)$。选一个与 $λ(N)$ 互素的 $e$（通常是 65537），求 $d$ 使 $e d ≡ 1 (mod λ(N))$。公钥是 $(N, e)$，私钥是 $d$。

- 加密：$c = m^e mod N$；解密：$m = c^d mod N$。
- 签名：$s = H(m)^d mod N$，其中 $H$ 是带填充的哈希；验证：$s^e ≡ H(m) (mod N)$。

两者成立都因为 $m^{e d} ≡ m (mod N)$：模 $p$ 和模 $q$ 各自成立，再由中国剩余定理合起来。

**知道因子就能求出私钥。** 有了 $p$ 和 $q$，就算出 $λ(N)$，再用扩展欧几里得算法求 $d$，只需几毫秒。所以分解 $N$ 就打破了这个密钥。

**反过来也成立：知道私钥就能分解。** $e d − 1$ 是 $λ(N)$ 的倍数，由它可以随机地找到 1 的一个非平凡平方根，从而得到因子（[第 27 章](#/algorithm/totient-reduction)）。因此“求私钥”与“分解 $N$”一样难。

**但“解密一条消息”是否与分解一样难，没有证明。** 攻击者要做的是对给定的 $c$ 求 $e$ 次方根，这叫 RSA 问题；它可能比分解容易，没有人知道。$e = 2$ 的 Rabin 体制则可以证明与分解等价：模 $N$ 的平方根有四个，能求平方根的人就能找到两个满足 $x^2 ≡ y^2$、$x ≢ ±y$ 的数，再取 $gcd(x − y, N)$。这正是[第 1 章](#/read/problem)里“两个平方相等”的出口。

## 哪些地方用到 RSA

| 用途 | RSA 做什么 | 分解之后会怎样 |
|---|---|---|
| 网站证书（HTTPS） | 证书机构的签名；许多服务器证书的密钥 | 伪造证书，冒充任何网站 |
| TLS 1.2 及以前的 RSA 密钥传输 | 用服务器公钥加密会话密钥 | 被录下的旧通信可以事后解密 |
| 软件更新与代码签名 | 厂商对程序签名 | 把恶意程序签成正版更新 |
| 安全启动、可信平台模块 | 固件里的公钥、芯片的背书密钥 | 伪造启动程序；这些公钥烧在设备里，难以更换 |
| 域名系统安全扩展（DNSSEC） | 根区的密钥签名密钥是 RSA-2048 | 伪造域名解析结果 |
| 电子邮件（S/MIME、OpenPGP、DKIM） | 加密、签名、发件域认证 | 读取存档的加密邮件，伪造发件人 |
| SSH | 主机密钥与用户密钥 | 冒充服务器或用户 |
| 银行卡（EMV）、电子身份证 | 卡片的离线认证与签名 | 伪造卡片的认证数据与电子签名 |
| 网页登录令牌（JWT 的 RS256） | 服务器对令牌签名 | 伪造登录凭证 |

这张表里有两种不同的后果。

**签名被打破，影响的是以后。** 攻击者能伪造新的签名，但旧的签名不会因此变成假的。补救的办法是换密钥、吊销旧证书，而吊销本身也要靠签名。难换的是嵌在设备和软件里的信任根：启动固件、硬件里的公钥、有效期长达二十多年的根证书。具有法律效力的长期电子签名也会失去证明力。

**加密被打破，影响的是过去。** 任何只靠 RSA 保护会话密钥的通信或文件，只要曾被人录下或保存，都可以在以后解开。这叫“先存下，以后再解”。所以要长期保密的信息，今天就要面对明天的分解能力。TLS 1.3 已经去掉 RSA 密钥传输，改用每次连接临时生成的椭圆曲线 Diffie–Hellman 密钥（前向保密），这类会话不会因为分解变容易而暴露。

## 不受分解影响的部分

- **对称密码和哈希函数**，例如 AES、ChaCha20、SHA-2、SHA-3，与分解无关。量子计算机上的 Grover 算法至多把穷举搜索开一次平方根，用 256 位密钥就够了。
- **椭圆曲线密码**，例如 ECDSA、Ed25519、X25519，以及比特币用的 secp256k1，依赖的是椭圆曲线上的离散对数。对一般的曲线，已知最好的经典算法只有 $√n$ 量级的 Pollard ρ，与分解没有已知的联系。一个只对分解有效的经典突破，不会自动打破它们。
- **有限域上的离散对数**（经典的 Diffie–Hellman、DSA）不一样：数域筛同样适用于它，分解的进展通常会带动它。2015 年的 Logjam 攻击就是用数域筛的预计算打破了 512 位的 Diffie–Hellman。

量子计算机没有这种区别：[Shor 算法](#/algorithm/shor)把分解、有限域离散对数和椭圆曲线离散对数都化为同一类求周期的问题，一并打破。

## 纪录与密钥长度

```figure rsa-records
```

纪录 35 年里从 330 bit 涨到 896 bit，平均每年十几个 bit，但不均匀：2009 年的 RSA-768 之后停了十年，2026 年借 GPU 又跳了两次。推动纪录的有三样东西：算法（1990 年代从二次筛换到数域筛）、硬件、以及多年积累的工程改进。

| 密钥长度 | NIST 给的安全强度 | 现状 | 按领先项，比 RSA-896 难 |
|---|---|---|---|
| 512 | — | 1999 年分解；2015 年在云服务器上约 4 小时、75 美元 | 容易约 $10^{5}$ 倍 |
| 1024 | 80 | 不再允许用于新的签名，仍见于老设备和邮件签名 | 约 30 倍 |
| 2048 | 112 | 现行的最低标准 | 约 $10^{10}$ 倍 |
| 3072 | 128 | 与 128 位对称密钥同等 | 约 $10^{17}$ 倍 |

最后一列只取数域筛代价 $L_N[1/3, 1.923]$ 的领先项，略去了 $o(1)$ 和所有常数，只说明量级。它说明两件事：1024 位密钥已经没有安全余量，2048 位在经典计算机上仍然遥远。

历史也说明估计会落空。1977 年 RSA 发明者在《科学美国人》上公开一个 129 位的数，按当时的方法估计要 4 亿亿年才能分解；1994 年，靠二次筛的改进和几百名志愿者的计算机，用 8 个月分解了它。落空的原因不是计算机变快，而是算法变了。

RSA 实验室 1991 年起设立分解悬赏，2001 年的新一轮从 576 bit 到 2048 bit，RSA-2048 悬赏 20 万美元；这个竞赛 2007 年结束，奖金不再有效，但这些数字仍是公认的纪录标尺。现在还在进行的公开挑战和历年题目，见[题库](#/competitions)。

## 实际发生过的 RSA 事故

至今被真正攻破的 RSA 密钥，几乎都不是靠分解算法的进步，而是因为密钥本身生成得不好，或者用得不对。

- **共用素数。** 2012 年对全网的扫描发现，许多嵌入式设备在开机时熵不足，不同设备生成了共用一个素数的模数。对几百万个公钥两两求最大公因数，就能分解它们：0.50% 的 TLS 主机和 0.03% 的 SSH 主机的私钥因此暴露（[第 17 章](#/algorithm/batch-gcd)）。
- **有结构的素数。** 2017 年发现 Infineon 芯片库生成的素数落在一个很小的集合里（ROCA）。利用这个结构，一个 2048 位密钥在云服务器上的分解成本最坏约 4 万美元，后来的改进降到一两千美元，爱沙尼亚因此更新了约 75 万张身份证的证书（[第 25 章](#/algorithm/roca)）。
- **被迫用短密钥。** 1990 年代美国出口限制要求 512 位的“出口级”RSA，二十年后 2015 年的 FREAK 攻击仍能把一些连接降级到这种密钥，再在几小时内分解它。
- **用法不当。** 不加随机填充、同一消息发给多个接收方等误用，不必分解就能还原明文（[第 28 章](#/algorithm/rsa-message-recovery)）。

## 如果分解被解决

“分解被解决”可以有三种含义，后果不同。

1. **经典算法继续一点点改进。** 这是最可能的情形。纪录按现在的速度增长，几十年内到不了 2048 位；1024 位应当被看作已经可破。应对办法就是现在的做法：淘汰短密钥。
2. **经典算法出现实质性突破**，例如多项式时间，或者指数明显低于 $1/3$ 的亚指数算法。目前没有任何迹象：$L[1/3]$ 从 1990 年前后保持到现在，2026 年两篇论文声称的进展只是把 $L[1/3]$ 变成严格的定理，并不更快（[第 34 章](#/algorithm/cogentic-randomized)）。若真发生，RSA 和有限域 Diffie–Hellman 会一起失效，椭圆曲线密码不一定受影响。经典多项式时间分解需要找到什么，见[第 42 章](#/read/polynomial-entrypoints)。
3. **大规模量子计算机建成。** RSA、有限域和椭圆曲线密码同时失效。2025 年的估计是：在门错误率 0.1%、纠错周期 1 微秒等假设下，不到一百万个物理量子比特运行不到一周就能分解 RSA-2048（[第 29 章](#/algorithm/shor)）。现在没有硬件接近这个规模，但“先存下，以后再解”使它在今天就成为问题。

无论哪一种，代价最大的都不是算法本身，而是迁移：找出所有用到 RSA 的地方，换掉密钥和协议，还要换掉烧在硬件里、写进法规和标准里的那部分。

## 迁移已经开始

- **新标准。** NIST 2024 年 8 月发布三个后量子标准：密钥封装 ML-KEM（FIPS 203）、签名 ML-DSA（FIPS 204）与 SLH-DSA（FIPS 205）。前两个基于格上的“带误差学习”问题，第三个只依赖哈希函数。它们不依赖分解或离散对数，Shor 算法对它们无效；它们的困难性同样没有证明。
- **时间表。** NIST 2026 年 10 月 27 日定稿的过渡指南（IR 8547）把 RSA、ECDSA、EdDSA 和基于离散对数的密钥交换，不论密钥多长，在 2030 年后列为不推荐，2035 年后不再允许。
- **密钥交换先行。** 因为“先存下，以后再解”，先换的是加密。浏览器和大型网站已经普遍使用 X25519 与 ML-KEM 的混合密钥交换，两者都被打破才会泄密；到 2025 年底，经过 Cloudflare 的人类 HTTPS 流量约一半已经这样加密。OpenSSH 从 2025 年 4 月的 10.0 版起默认使用同样的混合方案。
- **签名和证书更难。** 后量子签名大得多：ML-DSA-44 的公钥 1312 字节、签名 2420 字节，而 RSA-2048 的签名只有 256 字节，一次 HTTPS 握手要传好几个签名。Chrome 2026 年 2 月表示暂不把后量子 X.509 证书加入根证书库，转而开发更紧凑的 Merkle 树证书；Cloudflare 正在建签发这种证书的机构，目标是 2027 年初进入 Chrome 新的抗量子根证书库。在那之前，网站证书仍然是 RSA 或椭圆曲线。

## 背后的数学

RSA、有限域上的 Diffie–Hellman 与 DSA、椭圆曲线密码依赖的都是交换群里的问题（分解与离散对数），Shor 算法一并打破它们；后量子标准换到格、哈希函数和纠错码上，它们的安全性和 RSA 一样，靠的是多年攻击没有成功，而不是证明。各体制怎样生成密钥、为什么算得对、最好的攻击与参数，以及安全强度怎样对齐，见《密码学》一书的[今天的密码体制与它们的数学](https://cryptography-book.public.wzhecnu.cn/#/read/public-key-landscape)；这些体制共同的前提——单向函数存在——见同书的[单向函数](https://cryptography-book.public.wzhecnu.cn/#/read/one-way-functions)。

## 出处

- R. L. Rivest, A. Shamir, L. Adleman, A method for obtaining digital signatures and public-key cryptosystems, *Comm. ACM* 21 (1978), 120–126。
- M. O. Rabin, Digitalized signatures and public-key functions as intractable as factorization, MIT/LCS/TR-212 (1979)。
- 分解纪录：[P. Zimmermann, Integer factoring records](https://members.loria.fr/PZimmermann/records/factor.html)；RSA-260 与 RSA-896 见[第 2 章](#/read/difficulty)的出处。
- [RSA Factoring Challenge](https://en.wikipedia.org/wiki/RSA_Factoring_Challenge)。
- N. Heninger, Z. Durumeric, E. Wustrow, J. A. Halderman, [Mining your Ps and Qs](https://factorable.net/paper.html), USENIX Security 2012。
- M. Nemec 等，The return of Coppersmith's attack (ROCA), ACM CCS 2017；[CERT-EU 通告 2017-023](https://www.cert.europa.eu/publications/security-advisories/2017-023/)。
- L. Valenta 等，[Factoring as a Service](https://doi.org/10.1007/978-3-662-54970-4_19), Financial Cryptography 2016。
- C. Gidney, [How to factor 2048 bit RSA integers with less than a million noisy qubits](https://arxiv.org/abs/2505.15917), 2025。
- NIST, [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final)、[FIPS 204](https://csrc.nist.gov/pubs/fips/204/final)、[FIPS 205](https://csrc.nist.gov/pubs/fips/205/final), 2024；[IR 8547, Transition to Post-Quantum Cryptography Standards](https://csrc.nist.gov/news/2026/transition-to-pqc-standards-nist-ir-8547), 2026。
- NIST SP 800-57 Part 1 Rev. 5, Recommendation for Key Management（安全强度对照）。
- [Chrome 安全团队，Cultivating a robust and efficient quantum-safe HTTPS](https://security.googleblog.com/2026/02/cultivating-robust-and-efficient.html), 2026；[OpenSSH 后量子密码](https://www.openssh.org/pq.html)；[Cloudflare Radar 后量子加密](https://radar.cloudflare.com/post-quantum)。
