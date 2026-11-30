# 算法实现：浏览器、Python与原生执行

`algorithms/` 使用 Python **3.10 及以上版本**的标准库，无第三方依赖。代码用于检查机制、复算小例子和比较受限搜索；成熟工具的选择见[工具说明](mature-tools.md)。运算使用 Python 任意精度整数、整数平方根、模幂和 gcd，分解过程不使用浮点近似。

本文分别说明标准库教学包、浏览器实验与 Recall 原生作业。前两者用于机制教学；原生执行调用真实的 FLINT / GMP-ECM 工程实现，并保留严格判定、可能素数、已验证拆分和未完成余数的区别。研究快照日期不随运行环境更新而改变。

## 从命令行运行

在仓库根目录执行；先用 `python3 --version` 确认解释器至少为 3.10。若系统的 `python3` 较旧，改用已安装的 `python3.12` 等新版本。

```sh
python3 -m algorithms factor 8051 --method rho --seed 0 --budget 200000 --json
python3 -m algorithms split 10403 --method fermat --fermat-steps 1 --json
python3 -m algorithms split 10807 --method pminus1 --b1 25 --json
python3 -m algorithms split 10403 --method ecm --b1 30 --curves 20 --seed 0 --json
python3 -m algorithms split 1006223672365801289348809393852345993667 --method ecm2 --b1 2000 --curves 40 --seed 0 --budget 10000000 --json
python3 -m algorithms split 91 --method qs --qs-bound 5 --qs-candidates 64 --json
python3 -m algorithms prime 170141183460469231731687303715884105727 --seed 0 --json
```

`factor` 先做素性检查，再递归拆分合数。`--method auto` 按试除、Fermat、Brent ρ、p−1、ECM、QS 的顺序尝试；指定一种方法只限制拆分步骤，素性检查仍执行。局部限额与共享预算会影响尝试顺序及结果，`auto` 没有最优性保证。

`split` 寻找一个满足 `1 < d < N` 且 `d | N` 的因子，不递归检查两个输出因子的素性。它适合直接观察某个算法；`factor` 可能在素性检查后直接结束，未调用指定的拆分算法。`prime` 单独检查素性。

输入接受十进制及 `0x`、`0b`、`0o` 整数字面量。`factor` 接受 `N ≥ 1`，其中 1 返回空分解；`split` 要求 `N ≥ 2`，`prime` 接受正整数。CLI 默认限制为 4096 bit，可用 `--max-bits` 显式调整。JSON 中原整数、因子和余数均为十进制字符串，避免 JavaScript 数值精度损失；步数、指数等计数仍为 JSON 数字。

| 结果字段 | 含义 |
| --- | --- |
| `factor: status=complete` | 所有终结因子均在确定性素性检查的适用范围内通过，乘积完整 |
| `factor: status=probable` | 乘积完整，但至少一个终结因子仅通过概率素性检查 |
| `factor: status=partial` | 尚有 `remaining`；它们可能未分解或因预算耗尽而尚未检查 |
| `verified_product=true` | 因子幂与所有 `remaining` 的乘积等于原输入；不证明概率素数的素性 |
| `split: status=found` | 找到一个经过整除与非平凡性检查的因子 |
| `split: status=not_found` | 本次局部搜索未找到因子，不能据此判定素数 |
| `status=budget_exhausted` | `split` 或 `prime` 的共享预算触发中止，`stop_reason` 为 `steps` 或 `time` |

`factor` 会在自身内部处理预算异常，返回 `partial`、`budget_exhausted=true` 和保留全部待处理值的 `remaining`。仅当预算确实中止工作时，此字段才为 true；恰好用完预算但已经完成时仍为 false。完成、局部未找到、预算耗尽均返回退出码 0；输入或参数无效返回 2。参数语法错误由 argparse 输出普通错误信息，未承诺 JSON；解析后发现的无效值在 `--json` 下返回 `invalid_input`。不带 `--json` 时输出便于阅读的缩进 JSON。

## Python API 与共同预算

```python
from algorithms import Budget, BudgetExceeded, factor_integer, pollard_rho

work = Budget(limit=200_000)  # 可加 seconds=2.0
result = factor_integer(2**8 * 3**5 * 101**2, seed=0, budget=work)
assert result.verified_product
print(result.to_dict())

try:
    divisor = pollard_rho(10007 * 10009, seed=23, budget=Budget(10_000))
except BudgetExceeded as error:
    print(error.reason)  # steps / time
```

各拆分函数返回一个非平凡因子或 `None`。`None` 表示本次受限搜索失败；共享预算耗尽抛出 `BudgetExceeded`，无效输入抛出 `ValueError`。可以向多次调用传入同一个 `Budget`，`used` 和结果的 `steps` 是该预算对象的累计使用量。`factor_integer` 不会把预算中断的合数当作素因子；最终始终检查完整乘积。

预算计数是明确插入的粗粒度工作量，包括模运算、筛选、gcd 或消元步骤，**不是位运算复杂度、CPU 指令数或跨算法可比的计时指标**。一次大整数乘法、模幂或求逆的成本会随输入增长；计数一个步骤不表示它耗时固定。默认工作预算为 200,000，预算为 0 会阻止实际检查或分解工作。可选时间限制在操作之间协作检查，无法中断正在进行的一次 Python 大整数运算。

相同输入、算法参数、种子和工作预算可复现随机选择及工作计数；时间限制受设备和调度影响。随机种子为非负整数，教学随机性使用 `random.Random(seed)`，不用于密钥生成。

## 六种实现的实际范围

| 方法与入口 | 已实现机制 | 参数与边界 |
| --- | --- | --- |
| [试除](../algorithms/trial.py)：`trial_division` | 检查 2 和奇数除数，整数平方根限定搜索终点 | API 的 `max_divisor=None` 可试到平方根；组合 CLI 的 `--trial-limit` 默认 1000 |
| [Fermat](../algorithms/fermat.py)：`fermat` | 从 `ceil(sqrt(N))` 搜索 `a²−N=b²`，用 `(a−b)(a+b)` 拆分 | 适合接近的奇因子；局部 `max_steps` / `--fermat-steps` 约束候选数，非接近因子会很慢 |
| [Brent / Pollard ρ](../algorithms/rho.py)：`pollard_rho` | 模多项式迭代、倍增周期长度、批量 gcd；批次 gcd 为 N 时逐步回退 | API 支持 `attempts`、`batch_size`；`max_steps` / `--rho-steps` 限制各次重试合计的多项式求值数，共享预算另计其他工作 |
| [Pollard p−1](../algorithms/pminus1.py)：`pollard_pminus1` | 第一阶段，以每个素数不超过 B1 的最高幂依次做模幂，并检查 gcd | 只实现 stage 1；默认尝试底数 2、3、5。充分条件涉及所选底数在模 p 下的阶整除 `lcm(1,…,B1)`，素数幂必须计入；仅说 p−1 的素因子小还不足以保证成功。gcd=N 时换底数 |
| [Lenstra ECM](../algorithms/ecm.py)：`ecm_stage1` | 仿射短 Weierstrass 曲线，构造曲线上随机点，按素数幂做标量乘法；不可逆分母的 gcd 提取因子 | 只实现 stage 1；没有 Montgomery/projective 优化或 stage 2。判别式非互素时检查 gcd；分母 gcd=N、奇异曲线或点提前到无穷远时放弃该曲线。成败依赖点的阶及曲线选择 |
| [Montgomery ECM](../algorithms/ecm_montgomery.py)：`ecm_montgomery`（方法名 `ecm2`） | Suyama 参数化的 Montgomery 曲线，只用 (X:Z) 坐标的差分加法与倍点，群运算不求逆；第一阶段每 32 个素数幂取一次 gcd，第二阶段以步长 210 的小步大步覆盖 (B1, B2]（默认 B2 = 50·B1）；B1 ≥ 10000 时先用 B1/100、B1/10 各跑少量曲线 | 仍是 Python 整数运算：没有 Montgomery 约化、PRAC 链或 FFT 第二阶段，不替代 GMP-ECM。曲线由 (seed, n) 决定，余因子不重放失败过的曲线。2018 题二原 N、60 秒单核本机对照（种子 0/1/2）：`ecm` 得 3/2/3 个素因子，`ecm2` 得 4/5/4 个，未解余数 1344/1385/1344 bit 降到 1295/1235/1295 bit；这是同机两个教学实现的对照，不并入 Recall 冻结对照表 |
| [简单二次筛](../algorithms/qs.py)：`quadratic_sieve` | 单多项式 `Q(x)=x²−N`，含 −1 的因子基，模根定位与精确除法收集完整关系，GF(2) 消元、平方根重建和两侧 gcd | **不是 SIQS、MPQS 或 GNFS**。没有大素数变体、对数评分、多项式切换或稀疏大规模线性代数。搜索有限区间，逐个尝试消元产生的依赖基，不穷举其指数数量的组合 |

API 单函数默认值与 CLI 组合默认值可能不同，请通过函数签名或 `python3 -m algorithms --help` 查阅。`--b1` 同时控制 CLI 的 p−1 与 ECM 第一阶段；素数筛的界限不超过 1,000,000。QS 的因子基界限不超过 10,000，块长不超过 4096；默认 `max_relations` 为因子基大小加 64，`max_candidates` 为 4096。QS 的 `stats` 可记录候选数、完整关系数、依赖数、负关系数和因子基。

局部步骤数、曲线数、候选数等参数可以使搜索提前返回 `None`，它与共享预算触发异常是两种不同结果。共享预算、局部上限和教学规模上限一起防止失控搜索，但没有提供工业规模 RSA 的实用分解能力。

## 浏览器实验：素性检验算法列表

实验页用同一个算法下拉列表提供 **AKS、完整试除、Miller–Rabin、Pocklington**，按素性检验与整数分解分组。切换算法保留输入全文与设置。四种素性模式均接受完整的十进制非负整数，不设人为位数截断；0与1返回“不是素数”，不将它们称为合数。分解仍要求N至少为2。

### AKS：确定性的一般素性判定

依据[Agrawal、Kayal、Saxena作者版论文第4节](https://www.cse.iitk.ac.in/users/manindra/algebra/primality_v6.pdf)实现：

1. 使用整数幂与整数根排除完全幂，不以浮点近似判等。
2. 找到与N互素且`ord_r(N) > L²`的r，其中`L = ceil(log₂ N)`。
3. 检查到r的非平凡gcd；若N不超过r，可按此确定素数。
4. 否则在`(Z/NZ)[X]/(X^r−1)`中逐项检验`(X+a)^N = X^N+a`。本实现取`ceil(sqrt(phi(r))) × L`个a，是论文所需范围的保守超集；全部通过才确定为素数。

精确整数上界只增加检查，不缩减AKS要求。多项式采用朴素循环卷积与二进制幂；实现没有用Miller–Rabin结果冒充AKS。31的示例会实际进入多项式分支；输出r、已完成和计划的同余数，方便区分严格捷径与完整多项式检查。

AKS理论上对输入位数是多项式时间，但不等于朴素浏览器实现适合大数。默认不设步数、时间或r的人为上限；可自设停止条件。真实平台资源不足或用户停止时只能返回未完成，不将已通过部分条件当作素数结论。没有生成独立可移交的素数证书。

### 完整试除：确定性的基础方法

检查2及不超过整数平方根的奇候选因子；找到因子即确定合数，排除全部候选因子即确定素数。对输入位数的最坏工作量为指数增长。示例91214411111需要检查至302017，适合在预算内与Miller–Rabin交叉核对；预算不足只返回未完成。

### Miller–Rabin：常用检验与有限范围的确定性

先试小素数，再执行强伪素数检验。小于2⁶⁴使用下节的7个固定底数，完成时给出确定结论，不是对该输入的概率推测。更大整数使用固定种子生成、覆盖输入位宽的16个底数，通过时仅返回`probable`。固定种子只用于复现，不承诺独立均匀随机误差界；与Python使用不同种子算法，不保证两端底数相同。

发现Miller–Rabin见证即确定合数；见证是底数，不要求它是非平凡因子，也不表示已完成分解。

### Pocklington：可复核的确定性证明

依据作者公开[《Handbook of Applied Cryptography》第4章Fact 4.40](https://cacr.uwaterloo.ca/hac/about/chap4.pdf)。本实现先通过完整试除分解N−1，证明每个素因子的素性，再按序寻找共同底数a（2至64，且不超过有效范围），验证：

- `a^(N−1) ≡ 1 (mod N)`；
- 对N−1的每个素因子q，`gcd(a^((N−1)/q)−1, N)=1`。

已证明的分解部分F=N−1大于√N，全部条件成立即可严格证明N为素数。这不依赖N小于2⁶⁴，也不拿概率素数充当证明前提。结果展示分解、共同底数和验证条件；完整试除无法完成或没有找到证明见证时仅报未完成，不因此判为合数。

示例2497142311551545653175809的N−1分解为`2^9 × 3 × 241 × 479 × 12781 × 1101880980667`，共同底数11可验证全部条件。它超出本页Miller–Rabin的确定范围，但可由该证书确定为素数。证书搜索过程中若取得有效Fermat反例或非平凡gcd，仍可确定为合数。

### 找到因子时展示完整乘积

任何素性算法只要返回已验证非平凡因子d，界面都会完整展示`d × (N/d) = N`，并使用BigInt重新检查严格整除和乘积等式。超长余因子完整换行显示，不经过浮点数、不省略尾数。整数分解实验复用同一校验与展示。

Miller–Rabin或多项式同余的失败见证不一定是因子，不把这些底数或系数伪装成分解。乘积等式成立只说明一次拆分正确，不意味着两因子均为素数。

### 完整输入、持续计算和可选停止条件

整数使用可自动换行增高的文本框，保留完整输入，不设40位上限、不转换为浮点数、不静默截断。只接受连续十进制数字（允许首尾空白）；内部空格、换行、科学计数法会明确报输入错误。视觉换行不会改变原文。大到浏览器无法生成分享地址时，仍保留全文并继续计算，提示分享地址未更新。

默认`mode=continuous`，有效步数预算、秒数与AKS r上限均为0（不设人为上限），直到完成、手动停止或关闭页面。工作在独立Web Worker中，停止按钮直接终止线程。用户若自行选择停止条件，可设置`budget`、`seconds`、`maxR`；各项0表示不设该项上限，缺失项不暗藏其他自动上限。持续模式忽略旧分享地址残留的正上限。

进度报告算法阶段、r候选或已选r、已完成/计划的多项式同余数、操作计数和墙钟时间，进行节流以保持主界面响应。操作计数不是位复杂度，不能跨算法直接比较。默认不设人为限制不代表浏览器拥有无限内存或整数/数组表示能力；真实语言或分配失败会报告资源不足，而不会假装完成检验。


## Recall原生执行：实际计算与能力边界

在同一实验页把执行位置选为Recall（`execution=recall`），再从原算法下拉列表选择引擎。原生模式使用现有网站账号登录；任务、结果、停止和续算仅对该账号本人开放。浏览器实验仍在本机Web Worker中运行，切换执行位置不改变整数全文。

| 原生引擎 | 实际执行与判定保证 | 并行方式 |
| --- | --- | --- |
| FLINT完整分解（`flint`） | 调用`fmpz.factor()`，独立检查精确乘积，并以`fmpz.is_prime()`严格复核终结因子。试除、完全幂、ρ/ECM、SQUFOF与二次筛等路径由FLINT选择；其中SIQS不是GNFS | 可使用FLINT原生线程池，具体是否加速取决于所处算法阶段 |
| Brent ρ（`rho`） | 多次独立的Brent循环搜索，以原生`fmpz`精确运算；只接受经过整除检查的非平凡因子，再递归处理剩余数 | 多进程使用不同可复现种子；找到因子后停止同轮其他搜索 |
| GMP-ECM（`ecm`） | 执行真实GMP-ECM曲线搜索。整N、无因子或CLI的PRP标签不构成完成分解；有效因子及余数另行检查 | 多进程分配不同sigma曲线；B1可调，曲线数0表示对当前余数持续尝试，正数耗尽只返回未完成 |
| AKS（`aks`） | 精确排除完全幂、验证阶与gcd条件；需要多项式步骤时，使用FLINT的任意整数模多项式环逐项计算全部要求的同余。没有用其他素性测试替代AKS | 不同a的同余分给独立进程，每个进程用一个FLINT算术线程 |
| Miller–Rabin（`primality`） | 使用原生精确模幂。小于2⁶⁴的七基检验完成后可确定；更大整数有限轮通过仍标为`probable` | 该检验保持单个算术进程，不把请求多核当作实际并行加速 |
| Pocklington（`pocklington`） | 使用原生分解完整处理N−1，并严格证明其因子素性；共同底数的全部模幂与gcd条件成立后才确认N为素数 | N−1分解可使用FLINT线程，证书条件仍逐项精确检查 |

原生接口与保证可对照[python-flint整数API](https://python-flint.readthedocs.io/en/latest/fmpz.html)、[FLINT严格素性接口](https://flintlib.org/doc/fmpz/fmpz_is_prime.html)及[GMP-ECM作者的参数与曲线说明](https://members.loria.fr/pzimmermann/records/ecm/params.html)。

`auto`按当前实例实际可用的逻辑核选择请求核数。操作系统调度、其他任务负载、原生库线程能力和算法阶段都会影响实际占用；请求核数不等于同时使用了同样数量的核心，也不保证线性加速。结果保留引擎/库版本、请求与实际工作进程或线程数、种子与尝试编号、CPU时间、墙钟时间及平均核心利用情况。单个小样本的耗时不构成某一位数都能分解的保证；输入长度也不能替代未知因子规模、特殊结构和整个流水线成本。

### 持续运行、停止与余数续算

原生作业没有自动步数或墙钟截止，直到完成、用户停止或真实运行失败。ECM若显式设置正曲线数，该轮曲线耗尽会保留未完成余数；0表示持续尝试，不保证有限时间内找到因子。停止作用于该作业的独立进程组，覆盖原生算术进程及其子进程。

每次持久化的因子快照都检查`因子幂乘积 × 全部remaining = 原N`。续算保留这些已验证因子，对剩余整数重新开始引擎搜索；ρ/ECM使用由尝试编号派生的新种子，并记录复现信息。FLINT的单次C调用没有可恢复的内部进度回调，所以尚未返回的内部筛选、曲线或矩阵进度不能靠网页续算还原。AKS只完成部分同余也不能宣称素性证明完成。

### 严格结论与完整分解

原生结果中的`prime`需要真实的证明依据；FLINT的严格`is_prime`与概率筛查接口区分使用，不把库返回项或GMP-ECM的PRP描述自动当作已证明素数。`probable`表示有限筛查通过；`unknown`及`remaining`仍需进一步工作。只有精确乘积成立、所有终结因子均严格确认且没有余数时，分解才标为完整。

“已确定为合数”可以来自有效因子或失败见证；它不表示该合数已完全分解。严格素性决定与可导出证书也分开：Pocklington条件可逐项复核，FLINT严格判定本身并不等同本站已导出可交给其他证明器的完整证书。

源码保存引擎适配与作业协议，不包含账号密码、服务密钥、会话或运行数据库；这些由服务部署环境管理。原生依赖和集成检查位于`server/requirements.txt`、`server/tests/`，不要求浏览器下载或执行服务器凭据。

## 素性状态

[素性模块](../algorithms/primality.py) 先试小素数，再做 Miller–Rabin。对 `N < 2**64` 使用底数 `2, 325, 9375, 28178, 450775, 9780504, 1795265022`，返回 `prime` 或 `composite`；[确定性底数记录](https://miller-rabin.appspot.com/) 列出该范围。这里的 `prime` 是在明确范围内的确定性判定，没有生成可交给其他证明器的素数证书。

对 `N ≥ 2**64`，从带种子的伪随机发生器中选择底数，默认 16 轮，通过时只返回 `probable`。固定种子提供复现性，不能据此宣称针对任意输入的独立均匀随机试验误差上界。发现一个 Miller–Rabin 见证即可返回确定的 `composite`；未发现见证不等于素性认证。

## 验证与来源

```sh
python3 -m unittest discover -s tests -v
```

测试覆盖独立试除对照的素性结果、强伪素数、64 bit 边界、概率素数标记、重复因子、确定种子的重现、局部失败、预算中断后乘积守恒、ECM 非可逆分母与 gcd=N、QS 负号与完整指数、GF(2) 依赖、平方根因子提取和 CLI 的大整数字符串。上述`tests/`验证教学包；原生引擎与作业集成另在`server/tests/`验证，包括严格因子分类、完整乘积、进程取消和余数恢复。正确性回归与规模性能测量分开记录。

自有教学实现根据算法机制独立编写，没有复制论文正文。原生模式明确调用FLINT与GMP-ECM；这些工程实现属于各自项目，不把它们的性能或算法贡献归为本站原创。原始机制与后续说明可查：

- [Pollard，A Monte Carlo method for factorization（1975）](https://pages.cs.wisc.edu/~cs812-1/pollardrho.pdf)。
- [Brent，An improved Monte Carlo factorization algorithm（1980），作者页面](https://maths-people.anu.edu.au/~brent/pub/pub051.html)。
- [Lenstra，Factoring integers with elliptic curves（1987）](https://pages.cs.wisc.edu/~cs812-1/Lenstra1987.pdf)。
- [Menezes、van Oorschot、Vanstone，Handbook of Applied Cryptography，第 3 章](https://cacr.uwaterloo.ca/hac/about/chap3.pdf)：整数分解与素性检验的作者公开说明。

复杂度、成熟工程实现和特殊输入的完整背景见[算法调研](research/integer-factorization-algorithms.md)及[机制说明](research/mainstream-algorithm-mechanisms.md)。

## 逐因子计时与可控续算

ρ与ECM发现严格可整除的因子后，先保存完整乘积分区并显示待验证，再优先证明小因子；每个因子分别记录发现时点、该次搜索耗时和严格素性验证耗时。FLINT.factor没有内部逐因子回调，批量耗时会明确标为共享，不伪造发现时点。

默认持续计算不设自动预算。选择自行设置停止条件后，可指定每轮秒数；ρ/MR/AKS还支持各自明确定义的操作计数，其他原生引擎只能用时间预算。到达预算返回部分完成，保留最后精确分区。运行中修改设置不会悄悄改变当前计算；点击停止并按当前设置继续，才会先回收旧进程组，再以同一原N和已发现因子启动下一轮。每轮配置、起止、阶段耗时与终止原因可下载。

分解续算可切换ρ、ECM、FLINT。已有分区时，whole-N素性算法不能替换这份分区；可将待验证的单个因子填入N创建独立素性任务，原分解记录仍保留。

2018题二示例来源为用户指定的公开数据文件，432位/1434bit。在Recall对冻结旧版进行的短基准中，ρ实际得到439883、1234567891、1732792378957，余数仍为405位合数；没有完整分解保证。不同函数独立walk的并行ρ通常只预期平方根级加速，不是核数倍加速，秒数还受未知因子大小、种子和启动开销影响。
