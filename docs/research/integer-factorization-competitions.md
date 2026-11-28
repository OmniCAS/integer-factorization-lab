# 整数分解竞赛与历年赛题

> 2026-11-28赛事专题补核已接入[竞赛与实验题库](#/competitions)。该入口分别显示核查时的活动状态、历年覆盖、原题附件及可载入整数；正文原研究快照仍保留，不将目录在线或注册表单当作当前比赛提交开放的证明。

> 研究核查截止 2026-11-26；网站整理于 2026-11-27。文中“已收集／已保存”指独立研究档案，第三方原文、原题、数据和代码不随网站发布；请使用公开出处。运行复现、作者自述与独立核验分别标注。


核查日期为 2026 年 11 月 26 日。Kaggle 的公开竞赛目录暂未找到以大整数分解为核心的赛事；国内最直接的命中是全国高校密码数学挑战赛 **2018 年赛题二《整数分解》**。2016 年 RSA 破译题和 2024 年部分密钥泄露题也值得研究，但它们包含弱参数或泄露条件，不能视为任意 RSA 模数的通用分解挑战。

第三方题源不随网站发布，获取方式见[来源政策](../source-policy.md)；逐题索引见 [中国赛事历年题目 CSV](../../content/data/china-crypto-year-index.csv) 和 [其他竞赛与挑战 CSV](../../content/data/other-factoring-challenges.csv)。下载与校验日志保存在独立研究档案中，不随网站发布；本站保留公开出处与研究状态。题面、信息与运行状态已分别标注在 [来源就绪表](competition-source-readiness.md)。先练国内 2018 年题二，或 NSUCRYPTO 的 2019 年分解题，最贴近本次关注的主题。

后续算法调研见 [整数分解主流算法与前沿进展](integer-factorization-algorithms.md)，包括方法选型、Google 新论文、GPU 工程、量子路线与基于这些题目的推进顺序。

## 全国高校密码数学挑战赛

用户所说的比赛对应正式名称“全国高校密码数学挑战赛”。比赛于 2016 年发起，面向全国在校大学生和研究生；2026 年为第十一届，由中国密码学会密码数学理论专业委员会、天融信联合主办，南开大学承办。2026 年总决赛已于 8 月举行，2027 年承办单位为桂林电子科技大学。[南开大学赛事报道](https://news.nankai.edu.cn/ywsd/system/2026/08/21/030073994.shtml)

### 与整数分解有关的年份

| 年份与题号 | 题目 | 与整数分解的关系 | 原题与数据 |
|---|---|---|---|
| **2018，赛题二** | **整数分解** | 直接给定无平方因子正整数 N，求其素因子；找到的正确素因子越多，得分越高。附件中的 N 有 **432 位十进制数字，1434 bit**。这里没有限定 N 只有两个素因子。 | [原题 PDF](https://raw.githubusercontent.com/ismdeep/cmsecc-problems/main/2018/problem-02/%E8%B5%9B%E9%A2%98%E4%BA%8C%EF%BC%88%E6%95%B4%E6%95%B0%E5%88%86%E8%A7%A3%EF%BC%89.pdf)；[数据文件](https://raw.githubusercontent.com/ismdeep/cmsecc-problems/main/2018/problem-02/%E6%95%B0%E6%8D%AE%E6%96%87%E4%BB%B6.txt)；[公开镜像](https://github.com/ismdeep/cmsecc-problems/tree/main/2018/problem-02) |
| **2016，赛题三** | **RSA 加密体制破译** | 题面设定 1024-bit 模数，要求从截获的加密帧恢复明文和 RSA 参数。弱参数分解是相关攻击方向，也可能用公共模数、低指数等方法；不能将所有小题等同于通用分解。 | [原题 PDF](https://raw.githubusercontent.com/blank-vax/RSA_Breaking/master/RSA%E5%A4%A7%E7%A4%BC%E5%8C%85/%E8%B5%9B%E9%A2%98%E4%B8%89.pdf)；配套示例及 Frame 数据已收集；[公开镜像](https://github.com/blank-vax/RSA_breaking) |
| **2024，赛题一** | **RSA 密码系统的特定密钥泄露攻击** | 公告明确涉及部分私钥泄露、模多项式求小根和 Coppersmith 方法，属于有额外信息的 RSA 密钥恢复。完整题面尚未取得，具体小题条件与数字不能据简介补写。 | [赛事发布简介的转载](https://cipherzone.cn/archives/di-jiu-jie-2024nian-quan-guo-gao-xiao-mi-ma-shu-xue-tiao-zhan-sai-sai-ti-zheng-shi-fa-bu)；[东南大学参赛报道](https://cyber.seu.edu.cn/2024/0826/c18222a500755/page.htm) |

2018 与 2016 的判断依据是已下载原题正文。2024 的题名与方向有发布简介及参赛高校报道相互支持，完整 PDF 和题目参数仍是收集缺口。

### 历年覆盖范围

| 年份 | 届数 | 主赛题数 | 已收集内容 | 整数分解判断 |
|---|---:|---:|---|---|
| 2016 | 1 | 3 | 赛题三原题和配套数据；一、二题题名见 2020 年征题通知的历届清单，完整题面缺失 | 三题中的第三题为 RSA 破译相关 |
| 2017 | 2 | 4 | 全部主赛题 PDF，以及镜像可得附件 | 未见直接整数分解任务 |
| 2018 | 3 | 4 | 全部主赛题 PDF，以及镜像可得附件 | **赛题二为纯整数分解** |
| 2019 | 4 | 3 | 全部主赛题 PDF，以及镜像可得附件 | 未见直接整数分解任务；小整数解属于格问题 |
| 2020 | 5 | 3 | 全部主赛题 PDF，以及镜像可得附件 | 未见直接整数分解任务 |
| 2021 | 6 | 3 | 全部主赛题 PDF、赛题三附加题等镜像可得文件 | 未见直接整数分解任务；LWE 不是分解 |
| 2022 | 7 | 3 | 全部主赛题 PDF、赛题二相关讲解及镜像可得附件 | 隐藏数与椭圆曲线题不等于整数分解 |
| 2023 | 8 | 3 | 全部主赛题 PDF、答疑及镜像可得附件 | 未见直接整数分解任务；量子门分解不是整数分解 |
| 2024 | 9 | 3 | 全部题名、简介和相关高校报道；完整题面 PDF 缺失 | 赛题一为 RSA 泄露攻击相关 |
| 2025 | 10 | **4** | 主办方发布长图，含四题题名和简介；赛题二另有第三方全文转录 | 已公布四题均非直接整数分解 |
| 2026 | 11 | 3 | 全部题名与简介；完整题面 PDF 缺失 | 已公布三题均非直接整数分解 |

2017—2023 的文件来自 [ismdeep 的赛题镜像](https://github.com/ismdeep/cmsecc-problems)，是原题副本，来源等级与官网原始托管不同。2025 年题数以[天融信官方账号的发布长图](https://www.sohu.com/a/880742817_290304)为准，不能沿用近年通常三题的数量。2026 年题名和简介见[赛题发布页](https://www.cmathc.org.cn/mcm/st/434.html)。

中国赛事索引共 **11 年、36 道主赛题**。2017—2023 共 23 道主赛题的题面及镜像附件下载了 **186 个文件，约 241.4 MB**，全部与镜像 Git blob 核对一致；2016 年赛题三另收 **28 个题面和数据文件**。这里的附件范围排除了参考文献目录和第三方软件压缩包，完整性核验表示与镜像相同，不表示已经逐项与官网版本比对。

2017—2023 原题已逐题审读。需特别排除：2019 小整数解 SIS，2021 错误学习 LWE，2022 隐藏数 HNP 与椭圆曲线离散对数 ECDLP，2023 有限域多项式与量子门分解。题面出现“RSA”“整数”“因式分解”字样，本身不足以判为大整数分解赛题。

## Kaggle

对 Kaggle Competitions 的动态站内目录实际检索了 `factorization`、`factorisation`、`factoring`、`RSA`、`integer`、`prime`，并补查 `semiprime` 等搜索引擎索引。目录显示历史和社区赛事，不只当前活跃赛事。

| 检索或候选 | 结果 |
|---|---|
| [factorization](https://www.kaggle.com/competitions?searchQuery=factorization) | 可见五项均为矩阵或 FeMoCo 张量分解 |
| [factorisation](https://www.kaggle.com/competitions?searchQuery=factorisation)、[factoring](https://www.kaggle.com/competitions?searchQuery=factoring)、[RSA](https://www.kaggle.com/competitions?searchQuery=RSA) | 页面均显示无结果 |
| integer 与 prime | 数学命中主要是整数分类、整数序列学习、素数判别和路径优化 |
| [Santa 2026 The Elf Calculator](https://www.kaggle.com/competitions/santa-2026) | 用尽量少的算术步骤构造目标数，非给定整数求素因子 |
| [Google Quantum AI Verifiable Quantum Circuit Compilation](https://www.kaggle.com/competitions/google-verifiable-quantum-circuit-compilation/) | 量子电路优化，包含张量分解，非整数分解 |
| [Math Reasoning Prime Factorization](https://www.kaggle.com/datasets/soniciumquantumlab/math-prime-factorization) | 数据集，非竞赛 |

结论限于本次可见的公开目录与索引，不能排除私有、未索引或已删除赛事。详细站内观测日志仅在独立研究档案中保留，不随网站发布；资料范围见[来源政策](../source-policy.md)。

## 其他整数分解竞赛与挑战

| 名称 | 类型与状态 | 与整数分解的关系 | 可用题源 |
|---|---|---|---|
| [Enigma Breaking RSA](https://www.qbittensorlabs.com/enigma/challenges/breaking-rsa) | 当前公开悬赏；官方实时目录列示未完成的 1024-bit 关卡 | 提交能分解平衡半素数 N=pq 的程序；不是只报一个固定数字的因子 | [公开规则与输入协议](https://github.com/qbittensor-labs/enigma/blob/main/workbench/challenges/breaking_rsa/README.md)、[历次获胜程序](https://github.com/qbittensor-labs/breaking-rsa-solutions) |
| [NSUCRYPTO](https://nsucrypto.nsu.ru/archive/) | 年度密码数学奥赛；2026 两轮已结束 | 已确认 2016、2019、2020、2024 年题目包含整数分解步骤，详见下一表 | 已收 2014—2026 全部两轮题集，39 份 PDF；另收 2014—2024 官方解答 11 份 PDF |
| [MysteryTwister RSA Factoring Challenge](https://mysterytwister.org/challenges/level-3/rsa-factoring-challenge-rsa-2048) | 持续开放的积分挑战 | 直接分解经典 RSA 半素数并提交一个素因子 | 已收 38 份经授权收录的 RSA 原题 PDF，另有 3 份 Factorization Cipher 题 |
| [经典 RSA Factoring Challenge 官方存档](https://web.archive.org/web/20061209135708/http://www.rsasecurity.com/rsalabs/node.asp?id=2093) | 历史悬赏，1991 年启动，2007 年结束 | 给定公开大半素数求因子；固定数字清单，不按年度出卷 | 已收官方旧网页、扩展数字文本和原公告镜像；不宣称原始 54 个数字均已单独收齐 |
| [Google CTF 2020 Chunk Norris](https://github.com/google/google-ctf/tree/main/2020/quals/crypto-chunk-norris) | 已结束 CTF，原题和官方解法公开 | 两个 1024-bit 素数由特殊递推块构成，官方解法利用结构恢复 p、q | 已收 challenge.py、output.txt、solve.py；未执行下载代码 |
| [CryptoHack RSA](https://cryptohack.org/challenges/rsa/) | 长期练习与积分平台 | Factoring 为 150-bit 半素数分解；另有 Manyprime、Square Eyes、Infinite Descent、RSA Backdoor Viability 等结构题 | 官方题目页及四道代表题的六份附件已保存 |
| [Cunningham Project](https://homes.cerias.purdue.edu/~ssw/cun/index.html) | 科研协作项目，不是报名比赛 | 分解小底数的 b^n±1 及其合数余因子 | 已收官方 Wanted 清单、待分解数文本和介绍论文 |

MysteryTwister 的平台积分和 solves 数可能落后于研究进度，不能将“0 solves”直接写成数学上从未分解；经典 RSA 挑战的旧奖金也不再是有效悬赏。MysteryTwister 收录的原题说明第 2 页明确记载 2007 年停办与授权情况。[授权原题说明示例](https://mysterytwister.org/media/challenges/pdf/mtc3-rsa-09-en.pdf)

### Enigma 的当前关卡

截至本次抓取，[官网前端调用的公开 API](https://challenges.qbittensorlabs.com/v1/challenges/a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d)列示：

| 关卡 | 状态 | 列示金额 |
|---|---|---:|
| 560-bit RSA | 2026-10-27 已完成 | 20,000 美元 |
| 580-bit RSA | 2026-11-21 已完成 | 20,000 美元 |
| **1024-bit RSA** | **Incomplete，未列截止日期** | **250,000 美元** |

1024-bit 关卡的详细配置字段为 null，所以这里只确认其目录状态和列示金额。340—580-bit 已完成关卡的配置为四小时，官网验证环境列出 RTX PRO 6000、96 GB 显存、24 vCPU、85 GB RAM 和禁止联网；这些历史配置不能直接代替 1024-bit 的完整规则。[验证环境](https://www.qbittensorlabs.com/enigma/validators)

提交会消耗验证额度；[官方条款](https://www.qbittensorlabs.com/enigma/rules)还涉及提交源码权益转让、获奖代码公开以及支付方式。这里只完成信息收集，未报名、付费或提交。官网获奖仓库目前只列到 560-bit，进度落后于实时 API。2026-11-26 的API摘要快照仅在独立档案保留；公开入口与当时状态见[其他挑战来源表](../../content/data/other-factoring-challenges.csv)。Enigma 的 bit 位数与经典 RSA 数字的名称不是同一套编号，引用时应保留 bit 单位。

### NSUCRYPTO 的相关年份与题号

| 年份 | 轮次与题号 | 题名 | 关系与题源 |
|---|---|---|---|
| **2019** | 第二轮 P3 | **Factoring in 2019** | 给定 n=pq，p、q 各 500 bit，另给代数泄漏信息，要求恢复 p、q。带泄漏的直接分解题。[原题第 3 页](https://nsucrypto.nsu.ru/media/Olympiads/2019/Round_2/Tasks/19-problems-second-round_wJeEiZz.pdf)；[官方解答第 17—18 页](https://nsucrypto.nsu.ru/media/Olympiads/2019/Archive/Solutions/NSUCRYPTO-2019-JAIM.pdf) |
| **2020** | 第二轮 P3 | **Hidden RSA** | 先恢复隐藏公钥，再分解 256-bit 模数。[原题第 3 页](https://nsucrypto.nsu.ru/media/Olympiads/2020/Round_2/Tasks/20-problems-second-round-hgaso.pdf)；[官方解答第 10—11 页](https://nsucrypto.nsu.ru/media/Olympiads/2020/Archive/Solutions/NSUCRYPTO-2020_yfOfHka.pdf)。原题包含在线加密服务，该服务当前可用性未确认；解答中的参数可供离线研究 |
| **2024** | 首轮 A P6、首轮 B P7、第二轮 P1 | **RSA signature** | 给定部分 CRT 签名信息，通过最大公因数恢复素因子，属于特殊泄露攻击。[第二轮原题第 1 页](https://nsucrypto.nsu.ru/media/Olympiads/2024/Round_2/Tasks/nsucrypto_2024-2_ItyywZT.pdf)；[官方解答第 11—12 页](https://nsucrypto.nsu.ru/media/Olympiads/2024/Archive/Solutions/2024_olymp_article.pdf) |
| **2016** | 第二轮 P4 | **Nsucoin** | 官方解法先分解约 63-bit RSA 模数。是区块链题中的分解步骤，规模较小。[原题](https://nsucrypto.nsu.ru/media/Olympiads/2016/Round_2/Tasks/16-second-round.pdf)；[官方解答第 20 页](https://nsucrypto.nsu.ru/media/Olympiads/2016/Archive/Solutions/NSUCRYPTO-2016-PDM.pdf) |
| 2026 | 首轮 B P2、第二轮 P2 | Cryptanalysis of RSA | 已收原题，要求由 e、n 和两个密文恢复消息。本次未取得官方解答，暂列 RSA 相关候选，不认定其预期解法一定是整数分解。[第二轮原题第 2 页](https://nsucrypto.nsu.ru/media/Olympiads/2026/Round_2/Tasks/2026-nsucrypto-2.pdf) |

页码均为 PDF 实际页码，从 1 起计。对应的官方 PDF 下载地址与页码见[NSUCRYPTO 逐题来源表](../../content/data/nsucrypto-factoring-index.csv)，[官网档案](https://nsucrypto.nsu.ru/archive/)提供各年题集与解答入口。2016 年另一题 Big Fermat numbers 要求证明合数费马数存在性，属于相关数论理论，没有要求分解指定整数，未列入直接分解题。

### 算法竞赛与常设练习补充

[Codeforces Good Bye 2018 的 1091G](https://codeforces.com/problemset/problem/1091/G)题为 New Year and the Factorisation Collaboration，涉及 1024-bit 数，但提供额外交互式计算器；应按交互题模型理解。[SPOJ FACT0](https://www.spoj.com/SPOJ/problems/FACT0/)、[FACT1](https://www.spoj.com/SPOJ/problems/FACT1/)、[FACT2](https://www.spoj.com/SPOJ/problems/FACT2/)分别是 15、20、29 位十进制整数分解练习，适合验证实现，属于常设评测题源。

## 本地资料入口

- [国内 11 年 36 题索引](../../content/data/china-crypto-year-index.csv)：题名、分类、PDF 路径、来源和缺口。
- [其他竞赛与挑战索引](../../content/data/other-factoring-challenges.csv)：类型、状态、原题可得性和官方入口。
- [NSUCRYPTO 相关题索引](../../content/data/nsucrypto-factoring-index.csv)：轮次、题号、官方 PDF 下载链接与证据页码。
- 原研究的全量文件归档不随网站发布；本网站保留来源ID、公开链接和核验状态。
- 原研究曾整理核心题源包；该包及第三方附件不随网站发布，本页保留公开获取链接与收集状态。

其他题源共收 **92 份 PDF**：NSUCRYPTO 50 份、MysteryTwister 41 份、Cunningham 介绍 1 份；此外保留网页、文本和代码附件。原研究归档另存全文件校验清单，不随网站发布；公开题源见[NSUCRYPTO 逐题来源表](../../content/data/nsucrypto-factoring-index.csv)与[其他挑战来源表](../../content/data/other-factoring-challenges.csv)，发布范围见[来源政策](../source-policy.md)。

## 原题收集缺口

全国高校密码数学挑战赛尚缺 **2016 年赛题一、二的完整题面**，以及 **2024—2026 年完整原题 PDF 和全部原始数据**；2025 年赛题二目前另存的是第三方转录，不能替代经核对的官方 PDF。赛事官网的下载入口本次无法访问。可得的公告、题名、简介与文件来源均已保留，缺失项未标成已收齐。

该清单覆盖国内指定赛事历年题目，以及整数分解关系明确的代表性国际赛事、公开挑战与练习平台；不声称穷尽全球 CTF 中的每一道 RSA 题。
