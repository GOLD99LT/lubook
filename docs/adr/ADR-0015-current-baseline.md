# ADR-0015 当前多分册基线与状态入口

- 状态：Accepted
- 日期：2026-11-23
- 决策范围：项目状态文档、四个 app 的基线、验证证据

## 背景

远程 `origin/main` 已经包含门户、硬件、嵌入式软件和嵌入式 Linux 四个 app。旧版 `CURRENT-STATE.md` 仍把后两个 app 写成规划状态，`AGENTS.md` 和 `ARCHITECTURE.md` 也保留了与代码不一致的旧限制。继续沿用这些文档会让协作者误判项目范围和完成度。

本次核对得到以下基线。

- `HEAD` 与 `origin/main` 均为 `05536631ae0d81dfa4ba94c1d1feabfc55c23752`
- `embedded` 为 42 章，revision `sha256-a9bf9a4e39758088`
- `embedded-linux` 为 35 章，revision `sha256-00eab610f267c54e`
- `hardware` 为 140 章，revision `sha256-4fb67d571370933b`
- `corepack pnpm verify:all` 退出 0
- learning 测试为 130 passed、0 failed

## 决策

1. `CURRENT-STATE.md` 是项目唯一的当前状态入口。旧状态只作为带日期的历史记录保存在 `docs/history/`。
2. 四个 app 都以“本地验证”记录，只有完成独立线上 HTTP、浏览器和发布证据后才能记录为“线上验证”。
3. 当前基线把嵌入式软件和嵌入式 Linux 视为已实现的内容分册，后续重点转为工程样例、浏览器验收和发布追溯。
4. 内容规模不再作为唯一完成条件。工程样例必须具备源码、命令、预期结果、实际结果和排障记录。
5. 本 ADR 不改变 URL、Markdown 内容、学习数据协议或部署拓扑。

## 后果

- 后续架构和贡献文档必须使用四 app 的同一事实口径。
- 新增内容仍需经过现有 manifest、路由、质量和离线门禁。
- `ld`、`dts`、`kconfig` 的语法高亮退化、大 chunk 警告、缺少完整工程样例和浏览器自动化验收被列为当前已知限制。
- 每次发布需要在 `CURRENT-STATE.md` 更新提交号、manifest revision 和验证证据。

## 验证命令

```powershell
corepack pnpm verify:all
git diff --check
```
