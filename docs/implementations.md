# 教学实现：运行、预算和结果

`algorithms/` 使用 Python **3.10 及以上版本**的标准库，无第三方依赖。代码用于检查机制、复算小例子和比较受限搜索；成熟工具的选择见[工具说明](mature-tools.md)。运算使用 Python 任意精度整数、整数平方根、模幂和 gcd，分解过程不使用浮点近似。

## 从命令行运行

在仓库根目录执行；先用 `python3 --version` 确认解释器至少为 3.10。若系统的 `python3` 较旧，改用已安装的 `python3.12` 等新版本。

```sh
python3 -m algorithms factor 8051 --method rho --seed 0 --budget 200000 --json
python3 -m algorithms split 10403 --method fermat --fermat-steps 1 --json
python3 -m algorithms split 10807 --method pminus1 --b1 25 --json
python3 -m algorithms split 10403 --method ecm --b1 30 --curves 20 --seed 0 --json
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
| [简单二次筛](../algorithms/qs.py)：`quadratic_sieve` | 单多项式 `Q(x)=x²−N`，含 −1 的因子基，模根定位与精确除法收集完整关系，GF(2) 消元、平方根重建和两侧 gcd | **不是 SIQS、MPQS 或 GNFS**。没有大素数变体、对数评分、多项式切换或稀疏大规模线性代数。搜索有限区间，逐个尝试消元产生的依赖基，不穷举其指数数量的组合 |

API 单函数默认值与 CLI 组合默认值可能不同，请通过函数签名或 `python3 -m algorithms --help` 查阅。`--b1` 同时控制 CLI 的 p−1 与 ECM 第一阶段；素数筛的界限不超过 1,000,000。QS 的因子基界限不超过 10,000，块长不超过 4096；默认 `max_relations` 为因子基大小加 64，`max_candidates` 为 4096。QS 的 `stats` 可记录候选数、完整关系数、依赖数、负关系数和因子基。

局部步骤数、曲线数、候选数等参数可以使搜索提前返回 `None`，它与共享预算触发异常是两种不同结果。共享预算、局部上限和教学规模上限一起防止失控搜索，但没有提供工业规模 RSA 的实用分解能力。

## 浏览器实验：素性判断

实验页的“方法”新增 **Miller–Rabin · 素性判断**，与原有分解方法共用整数、预算、种子、停止和分享地址。素性模式接受0及以上、最多40位的十进制非负整数；0与1返回“不是素数”，不将它们称为合数。分解方法仍要求N至少为2。

实现使用BigInt与Web Worker，先检查小素数，再执行Miller–Rabin。结果包括原整数、完成的底数检验轮数、工作量和范围标记；发现合数时可返回小素因子或Miller–Rabin见证。见证是证明合数的底数，不要求它整除N，也不代表已经得到分解。

小于2⁶⁴使用下节的7个固定底数；更大整数使用由固定种子生成、覆盖全部输入位宽的16个底数，通过时仅返回`probable`。教学伪随机性只用于复现，不用于密钥生成或对抗性输入的安全认证，不承诺独立均匀随机误差界。种子算法与Python实现不同，不保证两端选取相同底数。

每次仍受1至1,000,000工作量、约6秒运行时间及手动停止限制。模幂按二进制迭代计入预算；预算或时间耗尽时，即使已经通过部分底数，也只能返回“检验未完成”。结果中的“确定素数”只在有限输入范围内成立，不生成可供其他证明器验证的证书。

## 素性状态

[素性模块](../algorithms/primality.py) 先试小素数，再做 Miller–Rabin。对 `N < 2**64` 使用底数 `2, 325, 9375, 28178, 450775, 9780504, 1795265022`，返回 `prime` 或 `composite`；[确定性底数记录](https://miller-rabin.appspot.com/) 列出该范围。这里的 `prime` 是在明确范围内的确定性判定，没有生成可交给其他证明器的素数证书。

对 `N ≥ 2**64`，从带种子的伪随机发生器中选择底数，默认 16 轮，通过时只返回 `probable`。固定种子提供复现性，不能据此宣称针对任意输入的独立均匀随机试验误差上界。发现一个 Miller–Rabin 见证即可返回确定的 `composite`；未发现见证不等于素性认证。

## 验证与来源

```sh
python3 -m unittest discover -s tests -v
```

测试覆盖独立试除对照的素性结果、强伪素数、64 bit 边界、概率素数标记、重复因子、确定种子的重现、局部失败、预算中断后乘积守恒、ECM 非可逆分母与 gcd=N、QS 负号与完整指数、GF(2) 依赖、平方根因子提取和 CLI 的大整数字符串。测试用于验证教学代码，不是规模性能测量。

实现根据算法机制独立编写，没有下载或执行第三方实现，也未复制论文正文。原始机制与后续说明可查：

- [Pollard，A Monte Carlo method for factorization（1975）](https://pages.cs.wisc.edu/~cs812-1/pollardrho.pdf)。
- [Brent，An improved Monte Carlo factorization algorithm（1980），作者页面](https://maths-people.anu.edu.au/~brent/pub/pub051.html)。
- [Lenstra，Factoring integers with elliptic curves（1987）](https://pages.cs.wisc.edu/~cs812-1/Lenstra1987.pdf)。
- [Menezes、van Oorschot、Vanstone，Handbook of Applied Cryptography，第 3 章](https://cacr.uwaterloo.ca/hac/about/chap3.pdf)：整数分解与素性检验的作者公开说明。

复杂度、成熟工程实现和特殊输入的完整背景见[算法调研](research/integer-factorization-algorithms.md)及[机制说明](research/mainstream-algorithm-mechanisms.md)。
