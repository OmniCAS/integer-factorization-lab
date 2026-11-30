# 留言

首页和每一章的末尾有一个留言区，由共用的 ChatComment 服务提供。网页里只有两个公开的值，没有任何管理令牌。

## 构建

```sh
CHATCOMMENT_API=https://comments.example.com \
CHATCOMMENT_SITE=integer-factorization-lab npm run build
```

两个变量都不设时，留言区不出现，也不会加载留言组件（本地开发就是这样）。只设一个，或 API 不是不带路径的 https 地址，构建会报错停止。两个值写进 `dist/data.json` 的 `comments` 字段。

## 讨论串

每章一个讨论串，以这一章的路由路径为键：`/algorithm/rho`、`/read/problem`、`/lab`、`/competitions` 等；首页是 `/`。地址里的查询参数（筛选条件、小节、实验页的输入）不会产生新的讨论串。目录、各部分的导言页、搜索页和单道题目的页面没有留言区。映射见 `web/comments.js` 的 `commentThread`。

每次构建写出 `dist/comment-pages.json`：全部讨论串路径，排好序（现在 68 个；服务最多允许 500 个）。发布新版本之前，把这些路径追加到 ChatComment 里这个站点允许的页面中（`Store.allow_pages`，只增不删）。增删章节后要重新追加；被删掉的章节，旧留言仍留在服务里，只是不再显示。

## 组件

`web/vendor/chatcomment/` 是 ChatComment v0.4.0 的前端（MIT 许可，见同目录的 `LICENSE.txt` 和 `UPSTREAM.md`），原样取自 OmniCAS/riemann-claude-audit。界面固定为中文。组件在第一次需要时才加载；加载失败时显示一句说明和"重新加载留言"按钮，正文照常可读。

测试：`scripts/comments.test.mjs`（`npm run check` 会运行）。
