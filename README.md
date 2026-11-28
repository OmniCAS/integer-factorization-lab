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

网站生成到 `dist/`，可放在静态主机的根目录或子路径。前端实验使用浏览器 BigInt 与 Web Worker，预算耗尽只表示本次搜索停止。Python 代码是解释算法的教学实现；实际较大输入应对照 [成熟工具](docs/mature-tools.md) 使用 GMP-ECM、YAFU 或 CADO-NFS。

## 仓库地图

| 路径 | 内容 |
| --- | --- |
| `content/algorithms.json` | 算法机制、条件、复杂度、实现与原始来源 |
| `content/competitions.json` | 竞赛及题目、整数分解相关程度、题源缺口 |
| `content/sources.json`、`content/data/` | 可检索来源登记与原始整理表 |
| `content/manifest.json`、`docs/research/` | 连续阅读目录、完整调研与后续思想 |
| `algorithms/`、`tests/` | 纯 Python 教学实现与正确性检查 |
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

部署由仓库维护者自行执行；本次交付没有创建线上服务。构建环境与静态发布说明见 [部署交接](docs/deployment.md)。

自有代码和文字使用 [MIT](LICENSE) 许可；引用资料、第三方软件和 OmniCAS 标志分别保留其原有权利。本仓库不转授第三方资料的版权。
