# Lubook Reliability and Vertical Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox syntax for tracking.

**Goal:** 把远程多分册基线整理成可信的学习产品，并用可复现的 MCU 与嵌入式 Linux 小样证明从章节、工程样例到发布的完整链路。

**Architecture:** 保留 Markdown、VitePress、Python 离线构建和 appId 隔离学习仓储。先修正文档与工程契约，再建立 app registry 和浏览器验收，最后加入两个最小可复现工程。

**Tech Stack:** pnpm 12.11.2、Node 22、Python 3.11+、VitePress、TypeScript、Vue、Python 标准库、Playwright、STM32F4 工具链、QEMU virt AArch64。

**Spec:** docs/superpowers/specs/2026-11-23-lubook-product-design.md

## Global Constraints

- Markdown 是唯一事实源。
- 已发布 URL 受 tests/<app>.routes.snapshot.json 保护。
- Python 离线构建保持零第三方依赖。
- 新章节遵守 id/status/sources frontmatter，已有章节不为重构批量回填。
- 学习数据继续使用 lubook.v1.<appId>.learning。
- 架构、构建、部署、数据格式和 URL 改动必须同步 ADR 或文档。
- 未经用户明确授权，不 push、部署或合并 main。

---

### Task 1: 固定远程基线并整理状态

**Files:** CURRENT-STATE.md, AGENTS.md, ARCHITECTURE.md, README.md, docs/adr/README.md, docs/adr/ADR-0015-current-baseline.md

- [ ] 记录 git fetch、HEAD、origin/main、左右提交数和未跟踪文件。
- [ ] 创建 ADR-0015，写明远程基线、验证环境和唯一状态入口。
- [ ] 更新 CURRENT-STATE.md 的四个 app 状态，旧内容移入带日期的历史。
- [ ] 对齐 AGENTS.md、ARCHITECTURE.md、README.md 和 ADR 索引。
- [ ] 运行 git diff --check 和 corepack pnpm verify:all。
- [ ] 提交 docs: align current project baseline。

### Task 2: 建立 app registry

**Files:** apps/registry.json, apps/portal/content.config.ts, packages/tooling/src/paths_util.py, packages/tooling/src/verify_all.py, packages/tooling/src/build_pages_bundle.py, .github/workflows/quality.yml, packages/tooling/test/test_app_registry.py, docs/adr/ADR-0016-app-registry.md

- [ ] 先写测试，覆盖唯一 appId、唯一 slug、包名匹配、SUMMARY 存在和布尔字段。
- [ ] 运行 python -m unittest packages/tooling/test/test_app_registry.py -v，确认测试先失败。
- [ ] 加入 portal、hardware、embedded、embedded-linux 四个条目和严格加载器。
- [ ] 用 registry 替换 Python 工具和 CI 的硬编码 app 列表。
- [ ] 增加重复 slug、缺失目录、缺失 package、缺失 SUMMARY 的失败测试。
- [ ] 运行 registry 测试和 corepack pnpm verify:all。
- [ ] 提交 feat: drive multi-app tooling from registry。

### Task 3: 建立浏览器冒烟验收

**Files:** tests/browser/smoke.mjs, tests/browser/README.md, package.json, .github/workflows/quality.yml, docs/adr/ADR-0017-browser-acceptance.md

- [ ] 覆盖 portal、四个 app 首页、每册代表章、公式、图片和返回门户路径。
- [ ] 收集 console error，失败时打印 URL、选择器和错误文本。
- [ ] 对 bundle:pages 本地服务执行桌面和移动视口冒烟。
- [ ] 将冒烟 job 接入部署前置门禁。
- [ ] 提交 test: add multi-app browser smoke checks。

### Task 4: MCU 纵向样例

**Files:** examples/embedded/stm32f4-blinky/README.md, CMakeLists.txt, src/main.c, linker/stm32f407.ld, ci/build.ps1, ci/build.sh, apps/embedded/docs/basics/startup-boot.md, apps/embedded/docs/mcu/gpio.md, apps/embedded/docs/basics/toolchain-debug.md, docs/adr/ADR-0018-mcu-reference-platform.md

- [ ] 冻结 STM32F4、板卡、工具链、CMake、调试器和预期结果。
- [ ] 加入 startup、linker、main、构建脚本和无板卡 fallback。
- [ ] 在 Windows 和 Linux-compatible shell 执行构建，确认 ELF、map 和 size。
- [ ] 在三个章节链接完整样例，区分硬件实测和静态检查。
- [ ] 提交 feat: add reproducible STM32F4 learning slice。

### Task 5: Linux 纵向样例

**Files:** examples/embedded-linux/qemu-aarch64-hello/README.md, Makefile, src/main.c, rootfs/etc/inittab, scripts/run-qemu.sh, scripts/run-qemu.ps1, apps/embedded-linux/docs/basics/toolchain-cross.md, apps/embedded-linux/docs/basics/boot-flow.md, apps/embedded-linux/docs/basics/device-tree.md, docs/adr/ADR-0019-linux-reference-platform.md

- [ ] 冻结 QEMU machine、CPU、内存、镜像格式、rootfs、启动命令、预期标记和虚拟平台边界。
- [ ] 加入用户程序、rootfs、Makefile 和 PowerShell/bash 启动脚本。
- [ ] 执行交叉编译和 QEMU 启动，保存启动、PID 1、用户程序和退出结果。
- [ ] 在三个章节链接样例，明确 QEMU 与真实板卡差异。
- [ ] 提交 feat: add reproducible QEMU Linux learning slice。

### Task 6: 批次发布验收

**Files:** docs/RELEASE-CHECKLIST.md, docs/PLAYBOOK.md, CURRENT-STATE.md, .github/workflows/deploy-docs.yml, .github/workflows/deploy-cloudflare.yml

- [ ] 定义提交、app、路由、manifest、离线、learning、浏览器、样例和线上 HTTP 证据表。
- [ ] 质量门禁、浏览器冒烟、manifest、离线对账或必需样例失败时停止部署。
- [ ] 记录 Node、pnpm、Python、编译器、QEMU 和浏览器版本。
- [ ] 从干净 checkout 执行完整验收并更新 CURRENT-STATE.md。


