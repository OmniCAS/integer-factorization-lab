# Integer Factorization Lab · 整数分解研究室

OmniCAS 的整数分解研究入口：算法机制与实现、竞赛题源、文献证据、量子与经典复杂度，以及 AI 辅助算法研究的实验路线。

完整源码：[OmniCAS/integer-factorization-lab](https://github.com/OmniCAS/integer-factorization-lab)（私有仓库，需要访问权限）。

研究快照核查至 **2026-11-26**，网站整合于 **2026-11-27**。来源状态不等于解题进度；作者的理论或性能声明不等于本项目已经独立验证。

## 阅读与运行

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

网站生成到 `dist/`，可放在静态主机的根目录或子路径。同一实验页提供浏览器计算与 Recall 原生计算：浏览器 BigInt / Web Worker 和 `algorithms/` Python 包用于教学与机制复算；选择 `execution=recall` 后，由原生服务在 Recall 执行实际计算，需登录现有网站账号。

原生模式提供 FLINT 完整分解、多进程 Brent ρ、GMP-ECM、AKS、Miller–Rabin、Pocklington 六个引擎。`auto` 根据当前实例实际可用逻辑核选择核数；并行是否有效取决于算法和所处阶段，请结合实际进程/线程数、CPU 时间与墙钟时间判断。任务不设自动墙钟或步数上限；ECM 曲线数0表示持续尝试。停止后可保留已验证因子并对余数续算，但不会假装恢复 FLINT 内部筛选或其他未保存的计算状态。

完整分解必须检查精确乘积，并严格确认每个终结因子的素性。大数 Miller–Rabin 通过仍只是可能素数，不能据此标为已证明。FLINT 的二次筛路径不是 GNFS；当前原生模式未接入 YAFU 或 CADO-NFS，较大输入的算法选择和边界仍见 [成熟工具](docs/mature-tools.md) 与 [实现说明](docs/implementations.md)。

## 仓库地图

| 路径 | 内容 |
| --- | --- |
| `content/algorithms.json` | 算法机制、条件、复杂度、实现与原始来源 |
| `content/competitions.json` | 竞赛及题目、整数分解相关程度、题源缺口 |
| `content/sources.json`、`content/data/` | 可检索来源登记与原始整理表 |
| `content/manifest.json`、`docs/research/` | 连续阅读目录、完整调研与后续思想 |
| `algorithms/`、`tests/` | 纯 Python 教学实现与正确性检查 |
| `server/` | Recall 原生引擎、认证作业、进程控制及集成测试；依赖在 `server/requirements.txt` |
| `web/`、`scripts/` | 网站界面、构建与内容验证 |
| `docs/implementations.md` | API、CLI、预算与素性状态说明 |
| `docs/experiment-protocol.md` | 可复算实验、计时和 AI 优化的验收约定 |

## 研究边界

- 没有附加信息的一般大整数，成熟经典主力是 GNFS；小因子、特殊代数形式、密钥泄露和多模数信息需要分别选择方法。
- GNFS 的常用亚指数复杂度是启发式分析。量子 Shor 算法在量子模型中为多项式时间；一般整数分解的经典多项式算法仍是开放问题。
- Google Cogentic 的 2026-11-25 分解论文在本快照中标为新理论声明、待独立核验。本站不把公开 README 的形式化声明写成已经回放的 Lean 证明。
- 教学二次筛不实现 SIQS/GNFS 全流程；教学 ECM 不替代 GMP-ECM。概率素数、已认证素数、未分解余数分开记录。
- 来源原文、竞赛题包和第三方下载代码不进入静态发布目录。研究档案与可发布内容的边界见 [来源政策](docs/source-policy.md)。

## 维护与部署交接

网站数据与长文为维护源，生成文件不手工修改。新增内容时同时补出处、核查日期、适用条件和证据等级，随后运行 `npm run check` 和涉及算法的测试。

静态站点与原生作业服务由维护者分别部署，浏览器和原生执行使用同一实验页。原生任务归属登录账号；账号口令、服务密钥与运行状态由部署环境持有，不进入源码仓库或 `dist/`。构建与静态发布说明见 [部署交接](docs/deployment.md)。

自有代码和文字使用 [MIT](LICENSE) 许可；引用资料、第三方软件和 OmniCAS 标志分别保留其原有权利。本仓库不转授第三方资料的版权。

原生实验现在支持逐因子发现后分别证明、搜索/证明分时记录及同任务切算法续算；用户可设置本轮秒数和受支持算法的操作预算，默认0不限。实验页的2018题目按钮可完整载入432位样例。

[432位整数的实测案例](docs/cmsecc-2018-02-example.md)公开逐因子搜索、素性验证、ρ并发与ECM/SIQS对照时间。该案例目前得到7个已证素因子及327位合数余数，尚未完成全部分解；完整数值与经审阅的测量数据可在站内读取。

该案例的网页过程记录还可逐步展开实际操作、输入与前处理、运行参数、起止与耗时、结束及清理，并分页查看全部225条ECM曲线。各组计时单独核对；未记录完整连续总时钟时明确保留缺口。

竞赛与实验题库支持赛事状态、年份、输入条件和实测进度筛选；已核整数可从题目页或实验页下拉选择，载入后保留当前算法和预算，点击运行才计算。来源与题面附件保持原始外链，官方参考答案不会传给算法。题库专题核查日期独立于文献研究快照。
