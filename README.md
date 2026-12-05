# Integer Factorization Lab · 整数分解研究室

OmniCAS 的整数分解研究入口：算法机制与实现、竞赛题源、文献证据、量子与经典复杂度，以及 AI 辅助算法研究的实验路线。

完整源码：[OmniCAS/integer-factorization-lab](https://github.com/OmniCAS/integer-factorization-lab)（私有仓库，需要访问权限）。

研究快照核查至 **2026-11-26**，网站整合于 **2026-11-27**。来源状态不等于解题进度；作者的理论或性能声明不等于本项目已经独立验证。

## 阅读与运行

网站是一本书：首页给出问题的陈述、现在能做到哪里、从哪里读起；正文各章分成若干部分，章连续编号，左侧是全书目录。

| 模块 | 内容 |
|---|---|
| 问题、策略与实战 | 问题、难度、方法选择、432位实战和密码关系 |
| 素性判定与通用分解 | 判素、试除、ρ、p±1、ECM、Fermat、QS/NFS及工具 |
| RSA额外信息与格攻击 | 批量gcd、连分数、小根、部分泄露及故障信息 |
| 数学理论与严格上界 | 数学地图、光滑数、类群、严格界、GRH和非剩余 |
| 量子计算与前沿研究 | 独立量子长章、Shor/Regev、资源与模拟、研究日志及参数探索 |

附录是方法索引、出处、源码、实验的原始记录和 2026-11-26 的调研笔记。

书的结构在 `content/book.json`（部分与章），首页文字在 `content/home.json`；新写的章在 `docs/book/`，章号只以链接 `[第 N 章](#/…)` 的形式出现，显示时自动换成当前编号；公式写成 `$…$`，图写成 ```` ```figure <名字>``` ````，由 `web/book.js` 用站内数据画出。35 个算法章的文字在 `content/algorithm-guides.json` 与 `content/primality-guides.json`，同一份数据也导出为 Excel（附录 A 可下载）。`web/book.js` 负责目录、首页与章页，`web/app.js` 负责路由和实验、题库、出处、源码等交互页；样式的设计变量在 `web/style.css` 开头。

```sh
# 网站：Node.js >= 22，npm lockfile 固定依赖
npm ci
npm run check
npm run build
npm run dev

# 算法：Python >= 3.10，无第三方依赖
python3 -m algorithms factor 8051 --method rho --seed 0 --budget 200000 --json
python3 -m algorithms split 10403 --method fermat --budget 1000 --json
python3 -m unittest discover -s tests -v
```

网站生成到 `dist/`，可放在静态主机的根目录或子路径。同一实验页提供浏览器计算与服务器端原生计算：浏览器 BigInt / Web Worker 和 `algorithms/` Python 包用于教学与机制复算；选择服务器端原生模式后，未登录访客可做有界短时试算，登录账号后可执行持续任务并支持暂停续算。

原生模式提供 FLINT 完整分解、多进程 Brent ρ、GMP-ECM、AKS、Miller–Rabin、Pocklington 六个引擎。`auto` 根据当前实例实际可用逻辑核选择核数；并行是否有效取决于算法和所处阶段，请结合实际进程/线程数、CPU 时间与墙钟时间判断。任务不设自动墙钟或步数上限；ECM 曲线数0表示持续尝试。停止后可保留已验证因子并对余数续算，但不会假装恢复 FLINT 内部筛选或其他未保存的计算状态。

完整分解必须检查精确乘积，并严格确认每个终结因子的素性。大数 Miller–Rabin 通过仍只是可能素数，不能据此标为已证明。FLINT 的二次筛路径不是 GNFS；当前原生模式未接入 YAFU 或 CADO-NFS，较大输入的算法选择和边界仍见 [成熟工具](docs/mature-tools.md) 与 [实现说明](docs/implementations.md)。

## 2026-12-05：P、BQP 与 OpenAI 复杂性研究

[P：经典多项式时间](docs/book/complexity-p.md)与[BQP：有界错误量子多项式时间](docs/book/complexity-bqp.md)分别解释计算模型、输入位长、已知包含和未知关系，以及判定到因子构造的区别。[OpenAI 近期研究核查](docs/book/openai-complexity-progress.md)记录原文与公开状态，区分亚指数计数、精确量子分解、代数复杂性与 P=BQP 消息；均有对应英文页。

## 2026-12-04：量子独立章与研究审查

[量子整数分解](docs/book/quantum-factoring.md)展开Shor的态链、QFT、连分数与gcd，含N=21/Q=512例子、失败条件、Regev后续工作和容错资源假设；中英版本同步。参数探索器修正了矩形搜索截断和未收敛状态，并明确模型分数不等于已证攻击界，见[专题审查](docs/book/research-explorations-2026.md)。Anthropic四格论文及密码分析精读在姊妹[密码学仓库](https://github.com/OmniCAS/cryptography-lab)维护。

## 实现扩展与统一对照

2026-11-28 的[31 种方法覆盖表](docs/implementation-coverage.md)逐项区分可执行代码、成熟外部后端、必需输入与尚缺条件。新增 Python API 包括精确整数根与 `perfect_power`，以及 `pair_gcd`、`batch_gcd`、`wiener`、`factor_from_phi`、`factor_from_multiple`、`factor_from_private_exponent` 和 `crt_signature_factor`。它们从 `algorithms` 导入，共用 `Budget`；结构攻击需要相应的多模数、密钥或签名信息，不会自动变成只给 N 的分解方法，也尚未自动插入网站作业路径。

```python
from algorithms import Budget, perfect_power, factor_from_phi

power = perfect_power(81, budget=Budget(10_000))
divisor = factor_from_phi(3233, 3120, budget=Budget(10_000))
assert divisor is not None and 3233 % divisor == 0
```

离线基准现可调用六个 Python 教学方法、原生 FLINT／Brent ρ／ECM，以及 GMP-ECM 的 ECM、p−1、p+1 模式。另有 [YAFU SIQS 与 CADO-NFS 适配器](integrations/adapter.py)，经统一 runner 的 `command` 后端调用；可执行程序由显式路径或环境配置提供，不随仓库安装。GMP-ECM 7.0.6、YAFU 3.1.9 主 SIQS、CADO-NFS 2.3.0 完整 GNFS 已通过各自小例。工具可运行不表示适合任何规模：当前 CADO 默认参数不覆盖原题的432位输入，前检拒绝与算法实际运行分开记录。这些离线接入没有为生产网站服务新增 SIQS／GNFS 引擎。

统一 runner 的小例命令如下；先把 `EXPERIMENT_DIR` 设为本次实验项目的 `playground` 目录、`ECM_BIN` 设为实际 GMP-ECM 可执行路径，原生方法还需当前 Python 环境安装相应依赖。

```sh
python3 -m benchmarks --case 8051 --method python:rho --method native:rho \
  --seconds 2 --proof-seconds 2 --cpu auto --seed 0 \
  --output "$EXPERIMENT_DIR/control.json" --csv "$EXPERIMENT_DIR/control.csv"

python3 -m benchmarks --case 8051 --method gmp:ecm --ecm-binary "$ECM_BIN" \
  --parameters '{"b1":100,"curves":10}' --seconds 2 --proof-seconds 2 \
  --output "$EXPERIMENT_DIR/ecm-control.json"
```

[2018 原题统一对照](docs/benchmark-2018-comparison.md)按同一原 N 独立起跑，展示实际分区、严格素因子、未解块、参数与时间。默认搜索硬墙钟60秒，独立素性分类另限5秒；真实连续总墙钟、后端 CPU、观察器 CPU 和分类成本分别保留。计算 worker 固定一个逻辑 CPU，机器共享，观察器也消耗资源；未完成分解不计算完整分解速度比。可复算命令、资源限制、进程组回收与精确 checkpoint 见[统一实验协议](docs/benchmark-protocol.md)，输出 JSON／CSV 保留十进制大整数。

## 逐方法实践库

[逐算法实践目录](docs/algorithm-practices.md)把31种方法逐项对应到源码、可复跑命令、实际输入/输出与独立校验；[机器可读结果](content/algorithm-practices.json)保留每例计时范围、依赖版本和源码SHA。覆盖数量由该JSON生成；尚未复现的理论、模型或资源条目明确列出缺口，不计为已实现。

标准库实践含试除、ρ、Fermat、p−1、ECM stage1、QS、乘积/余数树GCD、Wiener、阶/私钥归约、CRT签名和三种消息恢复。可选格实践包括真正的Coppersmith构格、连续因子位/小e部分d恢复、Boneh–Durfee/Herrmann–May有限格及ROCA风格小primorial模型。另有Harvey–Hittmeir的格/乘积树/Bluestein批量gcd有限核心实践，完整Algo4.6与N^(1/5)复杂度求解器仍未实现。Shor实践实际演化经典statevector；Regev研究者实现也在CPU上保留Gaussian电路/实际测量/LLL跑通N15，冷启动超时与暖例成功同时保留，二者均不省略指数模拟成本；HS09按作者五字段算法重建合成泄露密钥；SNFS导入显式特殊多项式完成真实流水线。这些实践的精确范围不同，不能把小例成功写成原题已完成或完整论文性能已复现。

```sh
python3.12 -m practices --all --seconds 5 --output "$EXPERIMENT_DIR/standard.json"
# 可选依赖建议安装到独立venv，版本固定
python3.12 -m pip install -r algorithms/coppersmith-requirements.txt
python3.12 -m practices --plugin algorithms.coppersmith_practices \
  --case coppersmith-modn --case boneh-durfee-hm --seconds 5 --json
python3.12 -m practices --plugin algorithms.roca_practices --case roca-small-primorial --seconds 5 --json
```

HS09与SNFS的构建和独立命令见[成熟后端接口](integrations/README.md)及各方法实践。所有例子使用合成输入；泄露、特殊多项式、消息或量子寄存器条件不会被偷偷传给2018原N实验。不同平台和计时范围的小例不用于算法速度排名。

## 仓库地图

| 路径 | 内容 |
| --- | --- |
| `content/algorithms.json` | 算法机制、条件、复杂度、实现与原始来源 |
| `content/competitions.json` | 竞赛及题目、整数分解相关程度、题源缺口 |
| `content/sources.json`、`content/data/` | 可检索来源登记与原始整理表 |
| `content/book.json`、`content/home.json`、`docs/book/` | 书的结构（部分与章）、首页文字、新写的章 |
| `content/manifest.json`、`docs/research/` | 文章清单；2026-11-26 的调研笔记与由它改写的几章 |
| `algorithms/`、`tests/` | 纯 Python 教学实现与正确性检查 |
| `practices/`、`docs/algorithm-practices.md` | 独立子进程的小例、精确校验、逐方法实践与未复现缺口 |
| `benchmarks/` | 独立进程基准 runner、精确分区协议、资源控制与分时素性分类 |
| `integrations/` | 成熟 CLI 后端登记、YAFU／CADO 适配与验证；不包含第三方二进制 |
| `server/` | 服务器端原生引擎、认证作业、进程控制及集成测试；依赖在 `server/requirements.txt` |
| `web/book.js`、`web/app.js`、`web/style.css` | 书的目录、首页与章页；路由与交互页；设计变量与版式 |
| `scripts/` | 构建、内容检查与页面测试 |
| `docs/implementations.md` | API、CLI、预算与素性状态说明 |
| `docs/experiment-protocol.md` | 可复算实验、计时和 AI 优化的验收约定 |
| `docs/implementation-coverage.md`、`docs/benchmark-2018-comparison.md` | 31 方法输入条件与本轮原题统一实测对照 |

## 研究边界

- 没有附加信息的一般大整数，成熟经典主力是 GNFS；小因子、特殊代数形式、密钥泄露和多模数信息需要分别选择方法。
- GNFS 的常用亚指数复杂度是启发式分析。量子 Shor 算法在量子模型中为多项式时间；一般整数分解的经典多项式算法仍是开放问题。
- Google Cogentic 的 2026-11-25 分解论文在本快照中标为新理论声明、待独立核验。本站不把公开 README 的形式化声明写成已经回放的 Lean 证明。
- 教学二次筛不实现 SIQS/GNFS 全流程；教学 ECM 不替代 GMP-ECM。概率素数、已认证素数、未分解余数分开记录。
- 来源原文、竞赛题包和第三方下载代码不进入静态发布目录。研究档案与可发布内容的边界见 [来源政策](docs/source-policy.md)。

## 维护与部署交接

网站数据与长文为维护源，生成文件不手工修改。新增内容时同时补出处、核查日期、适用条件和证据等级，随后运行 `npm run check` 和涉及算法的测试。

部署由用户负责；静态站点与原生作业服务分别部署，浏览器和原生执行使用同一实验页。原生任务归属登录账号；账号口令、服务密钥与运行状态由部署环境持有，不进入源码仓库或 `dist/`。离线基准和外部工具构建不自动修改生产服务。构建与静态发布说明见 [部署交接](docs/deployment.md)。

自有代码和文字使用 [MIT](LICENSE) 许可；引用资料、第三方软件和 OmniCAS 标志分别保留其原有权利。本仓库不转授第三方资料的版权。

原生实验现在支持逐因子发现后分别证明、搜索/证明分时记录及同任务切算法续算；用户可设置本轮秒数和受支持算法的操作预算，默认0不限。实验页的2018题目按钮可完整载入432位样例。

[432 位整数的分解](docs/book/case-2018.md)是书的第 47 章：已找到 8 个素因子，余下 289 位的合数没有分解。[逐步记录](docs/cmsecc-2018-02-example.md)（附录）保留 2026-11-28 那一轮的完整操作，当时的状态是 7 个素因子与 327 位余数。

该案例的网页过程记录还可逐步展开实际操作、输入与前处理、运行参数、起止与耗时、结束及清理，并分页查看全部225条ECM曲线。各组计时单独核对；未记录完整连续总时钟时明确保留缺口。

竞赛与实验题库支持赛事状态、年份、输入条件和实测进度筛选；已核整数可从题目页或实验页下拉选择，载入后保留当前算法和预算，点击运行才计算。来源与题面附件保持原始外链，官方参考答案不会传给算法。题库专题核查日期独立于文献研究快照。
