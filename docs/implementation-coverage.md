# 31 种方法的实现覆盖与原题适用性

实现盘点日期：2026-11-28。文献结论仍沿用 2026-11-26 的研究快照；本页不声称重新检查了所有外部项目的最新发布。覆盖范围为本仓库的实际源码、外部工具验收和本轮实验记录。

2018 题二仅提供一个 432 位十进制、1434 bit 的无平方因子整数 N，没有给定素因子数量、因子平衡性、公钥 e、密文、私钥位或其他独立模数。下面把“有代码”“外部工具已验收”“缺少攻击输入”“缺少执行资源”分开；缺条件不填成零秒失败。[正式对照](benchmark-2018-comparison.md)已记录 12 个初轮实现、修正种子后的 YAFU SIQS，以及 CADO 默认配置预检，共 14 行。

## 本轮实际新增并验证的代码

- [结构算术](../algorithms/structured.py)：两两 gcd、乘积树／余数树 batch gcd、Wiener、已知 φ／阶倍数／e,d 归约、CRT 签名泄露 gcd。所有返回的分裂只接受非平凡整除因子；不自动认证素性。
- [完全幂](../algorithms/perfect_power.py)：精确整数 k 次根与完全幂检测，没有浮点根。返回的 base 不保证为素数；原题的 squarefree 承诺下它只作预处理核查。
- [新增测试](../tests/test_structured.py)：15 项，全部通过，覆盖合成小例、精确根、失败与预算边界。这些结构接口的检查没有借用原题因子；通用方法的原题实测另见[正式对照](benchmark-2018-comparison.md)。

这些模块已从 `algorithms` 公共 API 导出，可显式调用；尚未自动插入既有 factor 组合器或服务器作业路径。需要额外泄露的结构攻击也没有放进仅给 N 的原题比较。

## 逐项路线

| 方法 | 已有实现／来源路线 | 对仅给N的原题 | 条件与边界 |
|---|---|---|---|
| 小素数试除与完美幂/素性预处理 | 教学实现 · 小例已验；algorithms/trial.py:trial_division；algorithms/perfect_power.py:perfect_power | 可对仅给N的原题作受限实验 | 原题仅N即可运行；完全幂只作预处理。原题承诺无平方因子，不能将阴性检测计作分解完成。 |
| Pollard rho | 教学实现与原生接口；algorithms/rho.py:pollard_rho；server/engines.py:rho | 可对仅给N的原题作受限实验 | 无需额外泄露；未知因子大小决定可期待成本。原生多进程入口已存在，单核比较必须固定workers=1。 |
| ECM | 教学与原生接口；外部7.0.6小例已验；algorithms/ecm.py:ecm_stage1；server/engines.py:ecm；benchmarks/worker.py:gmp_backend；external:GMP-ECM7.0.6 (built-and-smoke-tested) | 可对仅给N的原题作受限实验 | 无需提前知道p；按未知因子规模配置预算。教学版只有第一阶段，不能把它的时间当GMP-ECM完整性能。 |
| QS/MPQS/SIQS | 教学QS与外部主SIQS · 小例已验；algorithms/qs.py:quadratic_sieve；external:YAFU v3.1.9 SIQS (built-and-smoke-tested) | 可受限调用；超出SIQS推荐范围 | YAFU3.1.9已在122bit／37位数上完成真正的主SIQS流程，超过115bit的tinyqs路由阈值。原题432位超出上游文档推荐的低于105位范围，只作有资源限制的调用；教学QS和FLINT自动组合不能冒充独立SIQS。 |
| GNFS | CADO-NFS2.3已构建 · 全流程小例通过；external:CADO-NFS2.3.0 (built-and-smoke-tested; configured input limit320digits) | 当前默认配置不支持432位原数 | CADO-NFS2.3已在29位／94bit数完成多项式选择、筛选、过滤、线性代数与平方根。默认参数最大320位，原题432位缺少匹配配置，前置检查返回unsupported_input_size、algorithm_started=false、算法耗时null；不能把准备耗时或拒绝当60秒分解失败。 |
| SNFS | 上游已构建；SNFS缺少特殊结构与适配；external:CADO-NFS2.3.0 SNFS source (binary built; no repository special-polynomial adapter) | 原题未给所需特殊结构 | 原题没有提供有利特殊形。不能把GNFS自动选的一般多项式改名SNFS；若另外发现并证明结构，应新建有条件实验。 |
| Lenstra-Pomerance随机分解 | 已发表理论；无仓库求解器；paper:Lenstra-Pomerance1992 | 当前没有对应执行后端 | 数学上处理一般N；仓库没有该论文算法的可执行实现。不能用SIQS或FLINT替代后标成同一严格算法。 |
| Fermat接近平方差 | 教学实现 · 小例已验；algorithms/fermat.py:fermat | 可对仅给N的原题作受限实验 | 仅需N即可搜索；因子是否接近是效率条件而非必需泄露输入。没有发现因子只能说预算内未找到。 |
| Pollard p−1 | 教学第一阶段与外部7.0.6小例已验；algorithms/pminus1.py:pollard_pminus1；benchmarks/worker.py:gmp_backend (-pm1)；external:GMP-ECM7.0.6 (built-and-smoke-tested) | 可对仅给N的原题作受限实验 | p−1光滑性是未知的有利条件；无需题目额外披露p。教学stage1与完整B1/B2分别计时，素数幂和gcd=N情况保留。 |
| Williams p+1 | 外部GMP-ECM7.0.6 · 小例已验；benchmarks/worker.py:gmp_backend (-pp1)；external:GMP-ECM7.0.6 (built-and-smoke-tested) | 可对仅给N的原题作受限实验 | 只给N也可尝试；Lucas参数与阶条件影响成功。本轮已有GMP-ECM7.0.6小例验收，不把其他输入的成功当成本题完成。 |
| 共享素因子的两两/批量GCD | 结构实现 · 小例已验；algorithms/structured.py:pair_gcd；algorithms/structured.py:batch_gcd；algorithms/structured.py:product_tree | 原题缺少必需的额外输入 | 原题仅一个N。重复N、N²等人为派生的整模共享不能提供新因子；不得把多模数信息混入单N比较。 |
| Coppersmith：已知模N的一元小根 | 公开Sage入口；本站未接入；external:SageMath polynomial_modn.small_roots | 原题缺少必需的额外输入 | 只有N不足以指定有用的小根方程；构造x=0等平凡根不分解N。Sage已有原语入口，但未在本仓库安装或接适配；fpylll只是LLL基础设施。 |
| Coppersmith/Howgrave-Graham/May：未知因子模数 | 公开Sage入口；本站未接入；external:SageMath small_roots(beta=...) | 原题缺少必需的额外输入 | 原题未给构造小根所需的泄露，也未声明半素数或可用β=1/2。模b的N^(β²/δ−epsilon)界不能偷换为模N界。 |
| 已知p或q的一段连续高位/低位 | 需泄露模型与专门适配；external:SageMath small_roots; explicit leak model required | 原题缺少必需的额外输入 | 原题没有给任何因子位段。连续高/低位与随机散布位模型不同，不能凭空配置已知位或把约n/4阈值用于未知因子分布。 |
| 部分私钥d的低位泄露 | 论文方法；无已验适配器；paper:Boneh-Durfee-Frankel; no standalone repository implementation | 原题缺少必需的额外输入 | 原题仅N，不含e或d位。普通LLL库不自动构成此攻击的已验证实现；不能用完整d归约冒充部分d攻击。 |
| 随机私钥比特：分支剪枝恢复 | 论文方法；无已验适配器；paper:Heninger-Shacham branch-and-prune | 原题缺少必需的额外输入 | 无已知比特与字段冗余输入。27%是特定多字段/小e模型的实验或启发式阈值，不能迁移到只给N。 |
| Wiener小私钥连分数 | 结构实现 · 小例已验；algorithms/structured.py:wiener | 原题缺少必需的额外输入 | 原题没有e。不能人为挑选e并把攻击新造的密钥算成原题分解；小d是成功条件。 |
| Boneh–Durfee小私钥格攻击 | 需专门攻击适配器；external:SageMath/fpylll arithmetic primitives only; no vetted attack adapter | 原题缺少必需的额外输入 | 原题无e和相关模型；0.292界不能视为任意参数必成功。只注册LLL原语不能声称攻击实现完成。 |
| ROCA等素数构造漏洞 | 检测入口不等于因子恢复；official:ROCA project entry; no repository recovery solver | 原题未给所需特殊结构 | 指纹可针对N检测，但指纹检测不是分解。原题未给该生成器来源；未取得并核验恢复程序，不能以检测命中或同位长替代因子。 |
| CRT签名分量泄露/故障后的GCD | 结构实现 · 小例已验；algorithms/structured.py:crt_signature_factor | 原题缺少必需的额外输入 | 原题无e、消息或签名泄露。此信息能改变难度模型，不可伪造后混入单N实验。 |
| 无需分解的RSA明文恢复 | 主要恢复消息，非因子输出；paper/standard arithmetic: root, CRT, Bezout; no added adapter | 输出不是因子，不作分解速度比较 | 缺少RSA消息输入；即使恢复明文也不自动得到p/q，不能计作整数分解程度。 |
| 完整d/φ(N)到分解的标准归约 | 结构实现 · 小例已验；algorithms/structured.py:factor_from_phi；algorithms/structured.py:factor_from_multiple；algorithms/structured.py:factor_from_private_exponent | 原题缺少必需的额外输入 | 原题无这些群阶/私钥信息，也不承诺两个不同素数的pq模型。φ的二次方程仅该模型；一般已知φ也可作为阶倍数输入，但需要明确完全幂等预处理。不能从N!隐藏指数长度。 |
| Cogentic随机L[1/3] | 新理论声明；无仓库执行器；official:Cogentic integer_factorization paper/README | 当前没有对应执行后端 | 当前仓库没有声称L[1/3,105]算法的求解器。原研究快照未取得完整公开形式化；不把通用runner参数名当该算法实现。 |
| Cogentic确定性亚指数 | 新理论声明；无仓库执行器；official:Cogentic deterministic_factoring_l34 paper/README | 当前没有对应执行后端 | 当前仓库无O(exp(3(lnN)^(3/4)))的实现；论文声明、严格审查和实际性能不同层级。 |
| Fan Factories | 启发式批量理论；未实现工厂；paper:Fan Factories2026-11-05 | 不属于单目标场景 | 论文未实现fan factory；本题只有一个N，缺共享场景。不能将重复同一N当独立批量，也不能把边际常数替代单实例GNFS。 |
| Shor与容错算术优化 | 量子算法；无本题执行后端；paper:Shor; no configured target quantum implementation | 缺少所需量子执行资源 | 没有相应量子执行资源；经典全态模拟成本不能被省略。已有理论算法不等于Recall上有多项式经典分解器。 |
| Regev及Streaming Regev | 量子算法；无本题执行后端；papers:Regev/Pilatte/Streaming Regev | 缺少所需量子执行资源 | 没有该目标的完整执行后端；单次门数、总采样次数及物理纠错开销不能混作CPU计时。 |
| AI辅助GPU NFS | 上游GPU源码；本站未配环境；external:Cognition cado-nfs-public GPU fork | 缺少对应GPU执行环境 | 公开代码是实质实现，但本轮未配GPU流水线；只在CPU跑CADO不能标AI-GPU算法实测，也不能借历史GPU纪录当此N耗时。 |
| 张量网络Schnorr sieving | 研究实验；未配完整后端；paper:2026 tensor-network Schnorr sieving | 当前没有对应执行后端 | 本文仓库无完整复现后端；文献完整到100bit等数值证据不能外推1434bit，不用普通QS替代此算法。 |
| 直接神经因子候选+小根收尾 | 研究模型未配置；paper:Semiprime Factorization with Discrete Diffusion and Beam Search | 模型未配，且超出已验范围 | 没有配置所述模型/训练产物；68bit有限留出命中不能当1434bit求解保证。不得读公开答案让模型查表。 |
| Harvey/Hittmeir指数五分之一确定性分解 | 已发表理论；无仓库求解器；papers:Harvey2021 / Harvey-Hittmeir2022 | 当前没有对应执行后端 | 对一般N的已知理论上界不表示仓库已有求解器；N^(1/5)仍是输入bit数的指数时间，不能拿普通trial/FLINT冒充。 |

## 原生组合与独立算法计时

既有原生接口包含 FLINT 自动分解、Brent ρ 和 GMP-ECM。版本基线为 python-flint 0.9.0、FLINT 3.6.0 与既有服务的 GMP-ECM 7.0.4；本轮独立实验使用另建的 GMP-ECM 7.0.6，两个版本不能混为同一环境。YAFU v3.1.9、CADO-NFS2.3 与独立 GMP-ECM7.0.6 均已构建并完成真实小例验收。[正式对照](benchmark-2018-comparison.md)逐行登记实际版本、源码与二进制哈希、参数和结果；工具验收不等于已完成原题分解。

FLINT factor() 是自适应组合，可能采用试除、完全幂、ρ、ECM、SQUFOF 或 SIQS；它不是 GNFS，也不提供与每个内部阶段完全等价的独立计时。Python QS 也不是 SIQS。GMP-ECM 的 -pm1、-pp1 与 ECM 模式需保留各自参数和原始输出，不把一条通用 command 参数注册当作这些算法已经通过执行验证。

## 新接口与失败含义

`wiener`、`factor_from_phi`、`factor_from_multiple`、`factor_from_private_exponent`、`crt_signature_factor` 返回一个已做整除检查的非平凡因子，或 None；另一个因子可由 N//d 得到，两者仍需各自判定素性。None 是本次输入及预算下没有分裂，不自动证明安全或素数。非法参数为 ValueError，共享 Budget 耗尽抛 BudgetExceeded。

`batch_gcd` 先算 P=∏N_i，再用余数树计算 P mod N_i² 和 gcd(N_i,(P mod N_i²)//N_i)。默认只对 gcd=N_i 的歧义行按不同同伴做两两回退，并缓存相同模数的判定；因此这个教学版的最坏退化仍可为二次 gcd 次数。重复模数与多个同伴分别共享不同因子都显式处理。结果状态为 factor-found、no-shared-factor 或 whole-modulus-shared，后者没有被误当作因子。

集合默认最多 10000 项、总位长 1000000；Budget 在树节点、gcd 和模幂步骤之间检查。这里的工作计数不是位复杂度或跨算法可比的CPU指令数，也不能中断单个正在进行的大整数运算。固定 seed 用于复算，不构成对恶意选取输入的独立随机误差保证。

已知 φ 的二次方程使用 N=pq 且 p、q 为不同素数的模型；提供的候选值若给出正确因子，也不等于验证了其确为欧拉函数。已知 e,d 使用 ed−1 作为 λ(N) 的候选倍数，不把 φ(N) 错写成 ed−1。多素因子 N 的阶倍数归约与半素数 φ 公式是不同入口。

## 正式比较的状态与账本

每种可运行方法对原 N 重新开始；已有解例或另一个算法发现的因子不得作为首次独立输入。因子转移给其他方法、预处理后对余数再跑以及多目标共享预计算另设组合实验，记录继承来源。

[正式对照](benchmark-2018-comparison.md)分别记录部分分解、预算耗尽、实现自行返回和配置预检拒绝；本页另列后端不可用、缺少必要输入、不属本题输出／执行模型的原因。算法未启动时，算法耗时保持空值；预检本身的进程和观察成本单独记录。所有完成或部分结果都验证因子幂乘积乘所有余数等于原 N。

SageMath 的 small_roots 是具体可登记入口；fpylll 提供 LLL 等原语，本身不是所有 Coppersmith、Boneh–Durfee 或部分私钥恢复的完整适配器。ROCA 指纹也不是因子恢复器。量子资源估计、Cogentic 论文声明、Fan Factories 摊销理论和历史 GPU 纪录不能用作这一个输入的实测时间。

可复算教学检查：

```sh
PYTHONDONTWRITEBYTECODE=1 python3.12 -m unittest discover -s tests -p test_algorithms.py -v
PYTHONDONTWRITEBYTECODE=1 python3.12 -m unittest discover -s tests -p test_structured.py -v
```

CADO2.3的默认参数最大320位，432位原题在前置检查中为unsupported_input_size，algorithm_started=false、算法耗时为空；不能当成算法运行后的失败。YAFU主SIQS已用122bit／37位数验收，原题仍超出其文档推荐低于105位的范围。

数学背景与来源见[算法研究报告](research/integer-factorization-algorithms.md)、[成熟工具](mature-tools.md)与[实验约定](experiment-protocol.md)。31 行公开登记见[实现覆盖 JSON](../content/implementation-coverage.json)。[执行协议](../benchmarks/protocol.py)、[统一 runner](../benchmarks/runner.py)、[执行 worker](../benchmarks/worker.py)与[外部适配源码](../integrations/adapter.py)可站内查看；[正式对照 JSON](../content/data/cmsecc-2018-02-comparison.json)与[CSV](../content/data/cmsecc-2018-02-comparison.csv)保留本轮精确结果和审计字段。
