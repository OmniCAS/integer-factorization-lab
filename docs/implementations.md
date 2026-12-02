# 本书的实现

本书的代码分三部分。Python 包 `algorithms/` 只用标准库，实现了试除、Fermat、ρ、p−1、两种椭圆曲线法和简单二次筛，用来看清机制、复算小例子。[实验页](#/lab)的浏览器实现在本机的 Web Worker 里运行素性检验和分解，输入不限长度。服务器上的原生引擎调用 FLINT 和 GMP-ECM，算得快得多。三者都用精确整数运算，都检查因子乘积，都把“已证明的素数”“可能的素数”和“没有分解完的余数”分开。Python 和浏览器的实现是教学用的；需要真正分解较大的数时，用[第 43 章](#/read/mature-tools)的成熟工具。

## Python 包

需要 Python 3.10 或更高版本，没有第三方依赖。所有运算都用 Python 的任意精度整数、整数平方根、模幂和 gcd，不用浮点近似。

### 命令行

在仓库根目录执行。系统的 `python3` 低于 3.10 时，改用 `python3.12` 等新版本。

```sh
python3 -m algorithms factor 8051 --method rho --seed 0 --budget 200000 --json
python3 -m algorithms split 10403 --method fermat --fermat-steps 1 --json
python3 -m algorithms split 10807 --method pminus1 --b1 25 --json
python3 -m algorithms split 10403 --method ecm --b1 30 --curves 20 --seed 0 --json
python3 -m algorithms split 1006223672365801289348809393852345993667 --method ecm2 --b1 2000 --curves 40 --seed 0 --budget 10000000 --json
python3 -m algorithms split 91 --method qs --qs-bound 5 --qs-candidates 64 --json
python3 -m algorithms prime 170141183460469231731687303715884105727 --seed 0 --json
```

三个子命令：

- `factor` 先检查素性，再递归拆分合数。`--method auto` 依次尝试试除、Fermat、Brent ρ、p−1、ECM、QS；这个次序不保证最优。指定方法只限制拆分步骤，素性检查照常执行，所以一个素数输入可能根本不调用指定的方法。
- `split` 找一个满足 `1 < d < N` 且 `d | N` 的因子，不检查两个输出是否为素数。要观察某个算法本身，用它。
- `prime` 只检查素性。

输入可以是十进制，也可以是 `0x`、`0b`、`0o` 字面量。`factor` 接受 `N ≥ 1`（1 返回空分解），`split` 要求 `N ≥ 2`，`prime` 接受正整数。默认上限 4096 bit，用 `--max-bits` 调整。JSON 输出里的整数、因子和余数都是十进制字符串，以免 JavaScript 丢失精度；步数、指数等计数是 JSON 数字。

| 结果 | 含义 |
| --- | --- |
| `factor: status=complete` | 乘积完整，每个因子都在确定性素性检验的范围内通过 |
| `factor: status=probable` | 乘积完整，至少一个因子只通过了概率检验 |
| `factor: status=partial` | 还有 `remaining`，可能没分解，也可能因预算用完没来得及检查 |
| `verified_product=true` | 因子的幂与所有 `remaining` 相乘等于输入；不证明概率素数是素数 |
| `split: status=found` | 找到一个经过整除和非平凡检查的因子 |
| `split: status=not_found` | 这次搜索没找到，不说明 N 是素数 |
| `status=budget_exhausted` | `split` 或 `prime` 的预算用完，`stop_reason` 为 `steps` 或 `time` |

`factor` 遇到预算用完时返回 `partial`、`budget_exhausted=true`，并在 `remaining` 里保留所有没处理完的数；预算恰好用完而工作已经完成时，这个字段是 false。正常结束、没找到、预算用完都返回退出码 0，输入或参数无效返回 2。参数语法错误由 argparse 输出普通错误；解析后才发现的无效值，在 `--json` 下返回 `invalid_input`。

### API 与预算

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

各拆分函数返回一个非平凡因子或 `None`。`None` 表示这次有限的搜索失败；预算用完抛出 `BudgetExceeded`；无效输入抛出 `ValueError`。同一个 `Budget` 可以传给多次调用，`used` 和结果里的 `steps` 是累计值。`factor_integer` 不会把被预算打断的合数当成素因子，最后总会检查完整的乘积。

预算计的是代码里显式记下的粗粒度步骤，如一次模运算、一次筛选、一次 gcd 或一步消元。它不是位运算次数，不是 CPU 指令数，也不能跨算法比较：一次大整数模幂的代价随输入增长，但只记一步。默认预算 200,000，预算为 0 时不做任何实际工作。时间限制只在操作之间检查，打断不了正在进行的一次大整数运算。

输入、参数、种子和预算相同，随机选择和步数就相同；时间限制受机器影响。种子是非负整数，随机数来自 `random.Random(seed)`，不能用于生成密钥。

### 各方法实现了什么

| 方法 | 实现了什么 | 没有什么、限制在哪 |
| --- | --- | --- |
| [试除](../algorithms/trial.py) `trial_division` | 试 2 和奇数，到整数平方根为止 | API 的 `max_divisor=None` 试到平方根；CLI 的 `--trial-limit` 默认 1000 |
| [Fermat](../algorithms/fermat.py) `fermat` | 从 `ceil(sqrt(N))` 起找 `a²−N=b²`，用 `(a−b)(a+b)` 拆分 | 只适合两个因子接近的情形；`max_steps` / `--fermat-steps` 限制候选数 |
| [Brent / Pollard ρ](../algorithms/rho.py) `pollard_rho` | 多项式迭代、倍增周期、批量 gcd；批 gcd 等于 N 时逐步回退 | `attempts`、`batch_size` 可调；`max_steps` / `--rho-steps` 限制各次重试合计的迭代数 |
| [Pollard p−1](../algorithms/pminus1.py) `pollard_pminus1` | 第一阶段：对每个不超过 B1 的素数取最高幂做模幂，再取 gcd | 没有第二阶段；默认底数 2、3、5，gcd 为 N 时换底。成功的条件是底数模 p 的阶整除 `lcm(1,…,B1)`，素数幂也要算上 |
| [Lenstra ECM](../algorithms/ecm.py) `ecm_stage1` | 仿射短 Weierstrass 曲线，随机点，按素数幂做标量乘法，分母不可逆时 gcd 给出因子 | 只有第一阶段，没有 Montgomery 或射影坐标。分母 gcd 为 N、曲线奇异或点提前到无穷远时放弃这条曲线 |
| [Montgomery ECM](../algorithms/ecm_montgomery.py) `ecm_montgomery`（方法名 `ecm2`） | Suyama 参数化的 Montgomery 曲线，只用 (X:Z) 坐标做差分加法和倍点，不求逆；第一阶段每 32 个素数幂取一次 gcd；第二阶段用步长 210 的小步大步覆盖 (B1, B2]，默认 B2 = 50·B1；B1 ≥ 10000 时先用 B1/100、B1/10 各跑少量曲线 | 没有 Montgomery 约化、PRAC 链或 FFT 第二阶段。曲线由 (seed, n) 决定，拆出因子后不在余数上重放已失败的曲线 |
| [简单二次筛](../algorithms/qs.py) `quadratic_sieve` | 单个多项式 `Q(x)=x²−N`，因子基含 −1，用模根定位、精确除法收集完整关系，GF(2) 消元，平方根重建，两侧取 gcd | 不是 SIQS、MPQS 或 GNFS：没有大素数变体、对数评分、多项式切换和大规模稀疏线性代数。只搜索有限区间，逐个尝试消元给出的相关基 |
| [独立素性套件](../algorithms/primality_suite.py) | 完整试除判素、Pocklington 证书生成与核验、AKS 商环多项式同余检验 | 纯 Python 教学实现，用于小例核验与对照，不替代原生引擎 |
| [Williams p+1](../algorithms/pplus1.py) | 二进制倍增 Lucas 序列 `V_k(P) mod N` 第一阶段实现 | 未实现第二阶段，依赖判别式 `P² − 4` 模 `p` 为二次非剩余 |
| [二元二次型类群](../algorithms/class_group.py) | Gauss 复合、Gauss 约化、歧型因子提取与 Shanks SQUFOF 核心 | 演示类群运算与歧型拆分机制，不构成完整亚指数关系筛 |
| [GNFS 教学核心](../algorithms/gnfs_toy.py) | 双侧范数、同态映射与小规模关系组合核验 | 教学机制原型，不替代 CADO-NFS |
| [前沿机制核验](../algorithms/frontier_mechanisms.py) | 平方同余出口、Schnorr 格二元能量与乘积区间剪枝核心 | 仅演示对应机制的算术核验步骤，不含大规模求解器 |
| [Cogentic 参数审计](../algorithms/cogentic_param_audit.py) | 2026 随机 `L[1/3, 105]` 渐近参数系统核验、保余量优化与递归尺度敏感度分析 | 仅核算 Definition 2.7 / Lemma 2.8 / Section 6 渐近主项，不替代 §§3–5 显式常数审计 |
| [Coppersmith 子格探索](../algorithms/coppersmith_explorer.py) | 用精确有理数 `Fraction` 计算 Herrmann–May 移位多项式族的有限阶与自动剪枝子格上界 | 针对 $(u, x, y)$ 展开线性化单项式族的体积分析，不替代实际 LLL 独立性验证 |

**两种椭圆曲线法的差别。** `ecm`（`algorithms/ecm.py`）用仿射坐标，只有第一阶段；`ecm2`（`algorithms/ecm_montgomery.py`）用 Suyama 参数化的 Montgomery 曲线和只用 x 坐标的运算，有第二阶段，并且对界做了一段短的递增。对[第 46 章](#/read/case-2018)的 432 位数，单核 60 秒，种子 0、1、2 下 `ecm` 分别找到 3、2、3 个素因子，`ecm2` 找到 4、5、4 个；没分解的余数从 1344、1385、1344 bit 降到 1295、1235、1295 bit。两者都是 Python 整数运算，替代不了 GMP-ECM。

API 函数的默认值和 CLI 的默认值可能不同，以函数签名和 `python3 -m algorithms --help` 为准。`--b1` 同时控制 CLI 里 p−1 和 ECM 第一阶段的界；素数筛的上限是 1,000,000。QS 的因子基上限 10,000，块长上限 4096，默认 `max_relations` 为因子基大小加 64，`max_candidates` 为 4096；`stats` 记录候选数、完整关系数、相关数、负关系数和因子基。

局部的步数、曲线数、候选数用完时函数返回 `None`，共享预算用完时抛出异常，这是两种不同的结果。这些上限防止搜索失控，但这个包没有分解工业规模 RSA 的能力。

### 素性

[素性模块](../algorithms/primality.py)先试小素数，再做 Miller–Rabin。`N < 2**64` 时用底数 `2, 325, 9375, 28178, 450775, 9780504, 1795265022`，这组底数在该范围内是确定性的（[底数表](https://miller-rabin.appspot.com/)），返回 `prime` 或 `composite`，但不生成可交给其他证明器的证书。`N ≥ 2**64` 时，从带种子的伪随机数中选底数，默认 16 轮，通过只返回 `probable`。固定种子是为了复现，不能据此给出独立随机试验的误差上界。找到一个 Miller–Rabin 见证就确定是合数。

### 测试

```sh
python3 -m unittest discover -s tests -v
```

测试覆盖：素性结果与独立试除对照、强伪素数、64 bit 边界、概率素数标记、重复因子、固定种子的复现、局部失败、预算中断后乘积不变、ECM 的不可逆分母与 gcd 为 N、QS 的负号与完整指数、GF(2) 相关、平方根提取因子，以及 CLI 的大整数字符串。服务器引擎的测试在 `server/tests/`。

## 浏览器里的实现

[实验页](#/lab)在一个下拉列表里提供四种素性检验和各种分解方法，切换方法时保留输入和设置。计算在独立的 Web Worker 里进行，停止按钮直接终止这个线程。

**输入不限长度。** 整数放在会自动换行的文本框里，不截断，不转成浮点数。只接受连续的十进制数字，首尾可以有空白；中间的空格、换行和科学计数法会报错。输入大到无法放进分享地址时，计算照常进行，只是地址不更新。素性检验接受非负整数，0 和 1 返回“不是素数”，不称为合数；分解要求 N 至少为 2。

**默认不设上限。** 默认 `mode=continuous`，步数、秒数和 AKS 的 r 上限都是 0，即不限，一直算到完成、手动停止或关闭页面。也可以自己设 `budget`、`seconds`、`maxR`，各项为 0 表示该项不限。不设上限不等于内存无限：内存或数组分配失败时报告资源不足，不会假装完成。进度显示算法阶段、r 的候选或选定值、多项式同余的完成数和计划数、操作计数和墙钟时间。操作计数不是位复杂度，不能跨算法比较。

**找到因子时显示完整乘积。** 任何算法返回非平凡因子 d 时，界面完整显示 `d × (N/d) = N`，并用 BigInt 重新检查整除和乘积，长余因子换行完整显示。乘积成立只说明这一次拆分正确，不说明两个因子都是素数。Miller–Rabin 的见证或多项式同余的失败只说明 N 是合数，它们不是因子。

四种素性检验：

- **[AKS](#/algorithm/aks)**，按 Agrawal、Kayal、Saxena 论文第 4 节实现。先用整数根排除完全幂；找与 N 互素且 `ord_r(N) > L²` 的 r，其中 `L = ceil(log₂ N)`；检查到 r 的 gcd，N 不超过 r 时直接得出结论；否则在 `(Z/NZ)[X]/(X^r−1)` 中逐个检验 `(X+a)^N = X^N+a`，取 `ceil(sqrt(phi(r))) × L` 个 a，比论文要求的范围更大，全部通过才判为素数。多项式用朴素的循环卷积和二进制幂，没有用 Miller–Rabin 代替任何一步。输入 31 会实际走到多项式分支。AKS 对位数是多项式时间，但这个朴素实现不适合大数；没算完时只报告未完成，也不生成证书。
- **[完整试除](#/algorithm/trial-prime)**：试 2 和不超过平方根的奇数。找到因子即为合数，全部试完即为素数，工作量随位数指数增长。例子 91214411111 要试到 302017。
- **[Miller–Rabin](#/algorithm/primality)**：先试小素数，再做强伪素数检验。小于 2⁶⁴ 时用上面那 7 个底数，结论是确定的；更大的数用固定种子生成的 16 个底数，通过只返回 `probable`。浏览器和 Python 的种子算法不同，两边的底数不一定相同。
- **[Pocklington](#/algorithm/pocklington)**，依据 HAC 的 Fact 4.40。先用试除完整分解 N−1 并证明每个素因子，再在 2 到 64 中找一个共同的底数 a，验证 `a^(N−1) ≡ 1 (mod N)`，且对 N−1 的每个素因子 q 有 `gcd(a^((N−1)/q)−1, N)=1`。已证明的部分 F = N−1 大于 √N，条件全部成立就严格证明 N 是素数，不受 2⁶⁴ 的限制。例子 2497142311551545653175809 的 N−1 = `2^9 × 3 × 241 × 479 × 12781 × 1101880980667`，底数 11 满足全部条件；它超出了 Miller–Rabin 的确定范围，但由这个证书确定为素数。N−1 分解不完或找不到底数时只报未完成，不判为合数。

## 服务器上的引擎

在实验页把执行位置切换为服务器端原生计算，再选引擎，计算就交给服务器。未登录访客可做短时单核试算；登录网站账号后可创建持续任务并支持暂停续算，任务与结果仅对本人可见。

| 引擎 | 做什么 | 并行方式 |
| --- | --- | --- |
| FLINT 完整分解（`flint`） | 调用 `fmpz.factor()`，再独立检查乘积，用 `fmpz.is_prime()` 严格确认每个因子。试除、完全幂、ρ、ECM、SQUFOF、二次筛等路径由 FLINT 自己选择，其中的 SIQS 不是 GNFS | FLINT 的线程池，是否加速取决于所处阶段 |
| Brent ρ（`rho`） | 多次独立的 Brent 循环，用 `fmpz` 精确运算，只接受经过整除检查的非平凡因子，再递归处理余数 | 多进程，各用不同的可复现种子，一个找到就停止其余 |
| GMP-ECM（`ecm`） | 真正的 GMP-ECM 曲线搜索。返回整个 N、没有因子或 CLI 打出的 PRP 标签都不算分解完成，因子和余数另行检查 | 多进程，各用不同的 sigma；B1 可调，曲线数 0 表示持续尝试，正数用完则返回未完成 |
| AKS（`aks`） | 精确排除完全幂，验证阶和 gcd 条件，多项式步骤用 FLINT 的模多项式环逐个计算全部同余 | 不同的 a 分给不同进程，每个进程一个 FLINT 线程 |
| Miller–Rabin（`primality`） | 原生精确模幂；小于 2⁶⁴ 时七个底数给出确定结论，更大的数标为 `probable` | 单进程，请求多核不会加速 |
| Pocklington（`pocklington`） | 原生分解 N−1 并严格证明其因子，共同底数的全部条件成立后才确认 N 为素数 | N−1 的分解可用 FLINT 线程 |

请求的核数不等于实际同时使用的核数，也不保证线性加速；结果里记录引擎和库的版本、请求和实际的进程或线程数、种子、CPU 时间、墙钟时间和平均核利用率。并行 ρ 用不同的随机游走，一般只能期望平方根级的加速，不是核数倍。

**持续运行与续算。** 原生任务默认没有步数或时间上限，一直算到完成、停止或出错；也可以设每轮秒数，ρ、Miller–Rabin、AKS 还可以设操作计数。停止会结束整个进程组。每次保存的结果都检查 `因子幂乘积 × 全部 remaining = 原 N`。续算保留已验证的因子，对余数重新开始搜索，ρ 和 ECM 用由尝试编号派生的新种子，可以在 ρ、ECM、FLINT 之间切换。FLINT 的一次调用没有可恢复的中间进度，没返回的内部筛选、曲线或矩阵进度不能续上；AKS 只做完部分同余也不算证明完成。运行中修改设置不影响当前这一轮。

**逐因子计时。** ρ 和 ECM 找到因子后，先保存完整的乘积分解，再优先证明小因子；每个因子分别记下发现时刻、搜索耗时和素性证明耗时。FLINT 的 `factor` 没有逐因子的回调，它的耗时标为共享。每轮的配置、起止时间、各阶段耗时和终止原因可以下载。

**结论的分级。** `prime` 必须有严格的依据：FLINT 的严格 `is_prime` 与概率检验分开使用，GMP-ECM 的 PRP 描述不当作证明。`probable` 表示通过了有限次检验；`unknown` 和 `remaining` 还需要更多工作。只有乘积成立、每个因子都严格确认、没有余数时，分解才标为完整。“已确定为合数”可以来自因子或见证，不表示已经分解。FLINT 的严格判定也不是一份可以交给其他证明器的证书；Pocklington 的条件则可以逐项复核。

在 2018 年题二那个 432 位数上，用服务器上较早的一个版本短时间运行 ρ，得到 439883、1234567891、1732792378957，余下一个 405 位的合数。

源码只包含引擎适配和作业协议，不含账号密码、服务密钥、会话或运行数据。原生依赖列在 `server/requirements.txt`。

## 出处

- 方法的原始文献：[Pollard 1975](https://pages.cs.wisc.edu/~cs812-1/pollardrho.pdf)、[Brent 1980](https://maths-people.anu.edu.au/~brent/pub/pub051.html)、[Lenstra 1987](https://pages.cs.wisc.edu/~cs812-1/Lenstra1987.pdf)、[HAC 第 3 章](https://cacr.uwaterloo.ca/hac/about/chap3.pdf)。
- 素性：[AKS 论文](https://www.cse.iitk.ac.in/users/manindra/algebra/primality_v6.pdf)、[HAC 第 4 章](https://cacr.uwaterloo.ca/hac/about/chap4.pdf)、[Miller–Rabin 确定性底数](https://miller-rabin.appspot.com/)。
- 原生库：[python-flint 整数 API](https://python-flint.readthedocs.io/en/latest/fmpz.html)、[FLINT 严格素性接口](https://flintlib.org/doc/fmpz/fmpz_is_prime.html)、[GMP-ECM 的参数与曲线说明](https://members.loria.fr/pzimmermann/records/ecm/params.html)。
- 教学代码按算法机制独立编写；FLINT 和 GMP-ECM 属于各自的项目，它们的性能和算法不是本书的贡献。复杂度和特殊输入的背景见[算法调研](research/integer-factorization-algorithms.md)和[机制说明](research/mainstream-algorithm-mechanisms.md)。
