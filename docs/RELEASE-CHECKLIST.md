# Lubook 发布检查表

每次准备发布时，从同一份 `.bundle` 目录完成以下检查。`release.json` 是本批次的追溯入口，发布动作不得绕过质量门禁直接重新构建。

## 构建前

- [ ] 工作树没有未预期的修改，`git diff --check` 通过。
- [ ] `corepack pnpm check:environment` 通过，记录 Node、pnpm、Python 和 Playwright 版本。
- [ ] `corepack pnpm verify:all` 通过。
- [ ] 新增路线、样例和架构变更已有对应 ADR，章节正文和已发布 URL 未被批量改写。

## 制品

- [ ] `corepack pnpm bundle:pages` 或 `corepack pnpm bundle:cloudflare` 成功。
- [ ] `.bundle/release.json` 的 `gitSha`、`base`、app manifest revision、路由快照和离线摘要与本批次一致。
- [ ] `corepack pnpm release:verify` 通过。
- [ ] `dist/<app>.html` 的章节数、图片数和 manifest revision 对账通过。

## 浏览器验收

- [ ] `corepack pnpm test:browser --dir .bundle --base /lubook/` 通过。
- [ ] 使用 `tests/browser/fixtures/learning-roundtrip.json` 在同一 bundle 上执行 fixture smoke。
- [ ] 对 `dist/embedded.html` 执行离线浏览器 smoke，确认路线任务状态刷新恢复。
- [ ] 门户卡片进入分册，返回门户，代表章公式、图片、移动端布局和请求失败检查通过。
- [ ] 对维护学习路线的分册验证路线卡片、任务状态点击、刷新恢复和证据摘要入口。

## 发布记录

- [ ] 把 `release.json`、验证命令和结果写入发布记录。
- [ ] 记录工具链缺失造成的证据边界。`static`、`build`、`emulation`、`hardware` 不得互相冒充。
- [ ] 发布站点完成独立 HTTP 检查后，才把线上状态写入 `CURRENT-STATE.md`。
