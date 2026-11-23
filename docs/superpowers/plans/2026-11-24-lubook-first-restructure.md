# Lubook 第一版全面重构实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended; use executing-plans if delegation is unavailable). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成 Lubook 第一版三阶段重构，建立统一契约、STM32F4 工程路线、任务证据和可追溯发布。

**Architecture:** Markdown、SVG 和现有 manifest 继续作为内容事实源。新增 AppContract、LearningRoute、PracticeTask、Evidence 和 release artifact 层，主题只消费生成的路线与学习接口，Python 离线工具继续保持标准库实现。

**Tech Stack:** pnpm 12.11.2、Node 22、Python 3.11+、TypeScript、Vue、VitePress、Playwright、STM32F4 Arm GNU Toolchain、CMake。

**Spec:** `docs/superpowers/specs/2026-11-24-lubook-first-restructure-design.md`

## Global Constraints

- Markdown、SVG 和来源是正文事实源，已有 URL 受路由快照保护。
- 不批量回填旧章节，旧章节通过路线数据接入。
- Python 离线构建保持标准库实现。
- 学习数据继续按 `lubook.v1.<appId>.learning` 隔离。
- 架构、构建、部署、数据格式和 URL 改动必须同步 ADR。
- 未经用户明确授权，不 push、部署或合并 `main`。

### 阶段一：契约和交付骨架

#### Task 1：定义并校验 AppContract

**Files:**
- Modify: `apps/registry.json`
- Modify: `packages/tooling/src/paths_util.py`
- Modify: `packages/tooling/test/test_app_registry.py`
- Modify: `packages/tooling/src/verify_all.py`
- Modify: `packages/tooling/src/build_pages_bundle.py`
- Modify: `tests/browser/smoke.mjs`
- Create: `docs/adr/ADR-0018-lubook-contracts.md`

- [ ] 扩展 registry 字段，覆盖代表路由、离线输出、part registry、browser checks、learning policy 和 examples。
- [ ] 为重复字段、缺失目录、缺失 package、非法路由和未知 app 编写失败测试。
- [ ] 让 verify、bundle 和 browser smoke 读取 registry。
- [ ] 运行 registry 单测并检查 `git diff --check`。
- [ ] 提交 `feat: define app contracts for build and learning`。

#### Task 2：建立 LearningRoute、PracticeTask 和 Evidence schema

**Files:**
- Create: `packages/content-core/src/contracts.ts`
- Create: `packages/content-core/test/contracts.test.ts`
- Create: `packages/tooling/src/route_contract.py`
- Create: `packages/tooling/test/test_route_contract.py`
- Create: `docs/adr/ADR-0019-learning-route-and-evidence-contract.md`

- [ ] 定义 JSON schema 与 TypeScript 类型。
- [ ] 校验章节 id、路线节点、任务引用、验证等级和 evidence 字段。
- [ ] 增加空路线 fixture 和错误 fixture。
- [ ] 运行 Node 与 Python 两侧契约测试。
- [ ] 提交 `feat: add learning route and evidence contracts`。

#### Task 3：清理构建副作用与环境契约

**Files:**
- Modify: `packages/tooling/src/sync_summary.py`
- Modify: `apps/embedded/package.json`
- Modify: `apps/embedded-linux/package.json`
- Modify: `packages/tooling/src/verify_all.py`
- Create: `packages/tooling/src/check_environment.py`
- Create: `packages/tooling/test/test_environment.py`
- Modify: `docs/PLAYBOOK.md`

- [ ] 让构建阶段只校验 SUMMARY，显式命令才生成 SUMMARY。
- [ ] 增加 Node、pnpm、Python、lockfile 和平台检查。
- [ ] 增加构建后工作树卫生检查。
- [ ] 运行环境测试、verify 和 diff check。
- [ ] 提交 `fix: make verification reproducible and side-effect free`。

#### Task 4：单一 artifact 与 release.json

**Files:**
- Create: `packages/tooling/src/build_release.py`
- Create: `packages/tooling/test/test_release.py`
- Create: `docs/RELEASE-CHECKLIST.md`
- Modify: `.github/workflows/quality.yml`
- Modify: `.github/workflows/deploy-docs.yml`
- Modify: `.github/workflows/deploy-cloudflare.yml`
- Modify: `docs/adr/ADR-0005.md`

- [ ] 生成 release.json，记录 commit、环境、manifest、路由、离线和浏览器证据。
- [ ] 让 browser smoke 使用已构建 bundle。
- [ ] 让部署消费经过质量门禁的 artifact 或同一 release id。
- [ ] 修正 Cloudflare 项目创建错误吞掉问题。
- [ ] 提交 `feat: add traceable release artifacts`。

### 阶段二：STM32F4 垂直工程路线

#### Task 5：实现 STM32F4 样例

**Files:**
- Create: `examples/registry.json`
- Create: `examples/embedded/stm32f4-blinky/README.md`
- Create: `examples/embedded/stm32f4-blinky/CMakeLists.txt`
- Create: `examples/embedded/stm32f4-blinky/src/main.c`
- Create: `examples/embedded/stm32f4-blinky/src/startup_stm32f407xx.s`
- Create: `examples/embedded/stm32f4-blinky/linker/stm32f407.ld`
- Create: `examples/embedded/stm32f4-blinky/ci/build.ps1`
- Create: `examples/embedded/stm32f4-blinky/ci/build.sh`
- Create: `examples/embedded/stm32f4-blinky/ci/static_check.py`
- Create: `docs/adr/ADR-0020-stm32f4-reference-example.md`

- [ ] 先写静态检查失败用例。
- [ ] 实现 startup、linker、GPIO 和构建脚本。
- [ ] 添加工具链缺失时的明确 fallback。
- [ ] 在可用工具链环境生成 ELF、map、bin、size，当前环境则记录真实边界。
- [ ] 提交 `feat: add STM32F4 reference example`。

#### Task 6：定义 STM32F4 LearningRoute

**Files:**
- Create: `apps/embedded/routes/stm32f4-baseline.json`
- Modify: `apps/embedded/content.config.ts`
- Modify: `apps/embedded/docs/index.md`
- Create: `apps/embedded/routes/README.md`

- [ ] 将启动、内存、链接脚本、GPIO 和工具链章节接入路线。
- [ ] 绑定样例、预期产物和验证等级。
- [ ] 运行 TypeScript/Python 路线校验和 manifest 对账。
- [ ] 提交 `feat: add STM32F4 learning route`。

### 阶段三：学习状态与路线体验

#### Task 7：扩展学习领域模型

**Files:**
- Modify: `packages/learning/src/index.ts`
- Modify: `packages/learning/test/learning.test.ts`
- Modify: `packages/theme/src/components/learning/store.ts`
- Modify: `packages/theme/src/components/learning/catalog.ts`
- Create: `packages/learning/src/contracts.ts`

- [ ] 增加阅读状态、任务状态、证据摘要和旧状态迁移。
- [ ] 为 attempt、verifiedAt、evidenceRef 和 reviewDue 编写测试。
- [ ] 保持 appId 隔离和导入导出兼容。
- [ ] 提交 `feat: track learning tasks and evidence`。

#### Task 8：实现路线和任务 UI

**Files:**
- Create: `packages/theme/src/components/learning/RoutePanel.vue`
- Create: `packages/theme/src/components/learning/TaskPanel.vue`
- Modify: `packages/theme/src/components/learning/HomePanel.vue`
- Modify: `packages/theme/src/components/learning/ChapterLearning.vue`
- Modify: `packages/theme/src/learning.css`
- Modify: `apps/embedded/docs/index.md`

- [ ] 在分册首页显示开始学习、工程路线和快速查阅。
- [ ] 在章节页显示目标、任务、预期产物、验证等级和下一步。
- [ ] 支持任务状态和证据摘要的本地保存。
- [ ] 运行在线构建和浏览器 smoke。
- [ ] 提交 `feat: add route and task learning experience`。

#### Task 9：完善浏览器与离线往返验收

**Files:**
- Modify: `tests/browser/smoke.mjs`
- Modify: `tests/browser/README.md`
- Create: `tests/browser/fixtures/learning-roundtrip.mjs`
- Modify: `packages/tooling/src/build_single_html.py`
- Create: `packages/tooling/test/test_offline_route_parity.py`

- [ ] 监听 requestfailed、资源非 2xx 和 KaTeX 错误。
- [ ] 真实点击门户、返回链接和路线节点。
- [ ] 验证在线与离线路线、任务、学习数据 round-trip。
- [ ] 运行完整 `verify:all`、bundle、browser smoke 和离线 fixture。
- [ ] 提交 `test: cover route and learning round trips`。

#### Task 10：阶段三总审查与状态收口

**Files:**
- Modify: `CURRENT-STATE.md`
- Modify: `ARCHITECTURE.md`
- Modify: `README.md`
- Modify: `docs/PLAYBOOK.md`
- Modify: `docs/adr/README.md`

- [ ] 逐条核对三阶段完成定义。
- [ ] 更新当前提交、manifest、路由、release 和验证证据。
- [ ] 运行 `git diff --check`、`corepack pnpm verify:all`、bundle、browser smoke 和所有新增测试。
- [ ] 进行最终代码审查，确认没有生成物、未跟踪临时文件和 URL 变化。
- [ ] 提交 `docs: record first restructure baseline`。
