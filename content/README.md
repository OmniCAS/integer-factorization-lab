# 内容数据接口

研究核查截止2026-11-26，网站整理于2026-11-27。JSON使用UTF-8，未捆绑第三方原文。

- `algorithms.json`：对象数组；每项有稳定`id`、`title`、`summary`、`family`、`mechanism`、`inputConditions`、`complexity`、`caveat`、`maturity`、`implementation`（仓库相对路径或null）、`implementationScope`、`sources`（URL数组）、`sourceIds`、`checkedAt`。
- `competitions.json`：53项对象数组；`year`可为null。`problemStatus`、`informationStatus`、`runStatus`、`answerStatus`与`missing`各自保留，`readiness`不等于已运行。
- `sources.json`：对象数组；统一字段`id/title/url/status/category/checkedAt/archiveIncluded/recordType`，另保留原CSV字段。来源ID不因同URL而去重；原算法登记88项均保留。
- `manifest.json`：`reports`含`id/title/path/summary`，`path`为仓库相对路径；另有核查时间、整理日期和数量。
- `data/`：自有CSV、证书核验与乘积核验摘要。

`archiveIncluded:false`表示第三方原文不在仓库，不表示该来源无公开链接。所有“已保存”仅指原研究的独立归档；详见[来源政策](../docs/source-policy.md)。
