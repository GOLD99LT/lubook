# 路书 Lubook 当前状态

> 这是项目唯一的“现在到哪了”入口。历史状态保存在 [`docs/history/`](docs/history/)。本文件记录代码基线、可复现验证结果、已知限制和下一步工作。章节数量、字数和 SVG 数量只能作为规模指标，不能单独作为完成判据。

- 最后更新：2026-12-01
- 代码基线：`dab4e4ca0ebf72ccef3107b0d676c32f07792583`。本文件还记录该工作树中的硬件 RC 实训首版。
- 当前工作分支：`codex/lubook-baseline-and-contracts`
- 本次本地验证使用 `/lubook/` 作为构建 base。`verify:all`、bundle 组装、`release:verify`、带学习 fixture 的整站浏览器冒烟，以及嵌入式离线冒烟均通过。
- 验证环境：Node 24.19.0、Corepack pnpm 12.11.2、Python 3.14.7。CI 使用仓库固定的 Node 22 与 Python 3.11。

## 1. 四个 app 的交付状态

| app | 内容规模 | 当前状态 | 证据 |
|---|---:|---|---|
| `portal` | 门户首页 | 本地验证 | `build:portal` 通过，卡片指向三个分册 |
| `hardware` | 140 章、491 SVG、375 处图片引用 | 本地验证 | revision `sha256-4fb67d571370933b`，141 条路由快照通过 |
| `embedded` | 42 章、42 SVG | 本地验证 | revision `sha256-a9bf9a4e39758088`，43 条路由快照通过 |
| `embedded-linux` | 35 章、35 SVG | 本地验证 | revision `sha256-00eab610f267c54e`，36 条路由快照通过 |

四个 app 当前均已进入门户，内容构建、质量门禁和离线单文件均已接入统一验证。线上发布状态需要在发布站点执行独立 HTTP 和浏览器体检后再记录为“线上验证”。

## 2. 平台能力

| 能力 | 状态 | 本次证据 |
|---|---|---|
| 在线 VitePress 构建 | 本地验证 | `verify:all` 完成 portal、embedded、embedded-linux、hardware 构建 |
| Markdown 质量门禁 | 本地验证 | 三个内容分册的 manifest、路由、链接、数学和 SVG 检查均为 0 失败 |
| 离线单文件 | 本地验证 | 三个内容分册均完成 manifest 对账，原文章节数和图片引用数一致 |
| 学习数据仓储 | 本地验证 | `130 passed, 0 failed`，覆盖迁移、隔离、导入导出和存储失败 |
| 路由稳定性 | 本地验证 | hardware 141、embedded 43、embedded-linux 36 条快照零差异 |
| app registry | 本地验证 | `apps/registry.json` 严格校验目录、package.json、SUMMARY 和质量策略 |
| 浏览器冒烟 | 本地验证 | 整站 smoke、学习 fixture、嵌入式离线 smoke 均通过。`test:browser:hardware-rc` 的 9 个场景通过，覆盖实训入口、键盘、断网、图表生命周期和学习数据恢复。 |
| 硬件 RC 低通实训 | 本地验证 | 网页及离线共用接线图、互动数据和网表。ngspice 47 的八项读数已核对，台架和读者试读待记录。见 [复核报告](docs/reviews/hardware-rc-pilot.md)。 |
| 真实工程样例 | STM32F4 第一版已接入 | `examples/embedded/stm32f4-blinky` 有源码、startup、linker、构建脚本和 static fallback；当前环境缺少 Arm 工具链与 CMake，暂无真实 ELF/硬件证据 |
| 发布追溯 | 本地验证 | `.bundle/release.json` 记录 commit、manifest、路由快照和离线摘要，`release:verify` 与 bundle smoke 已接入 |

## 3. 当前已知限制

1. `embedded` 构建中 `ld` 代码块会退回普通文本高亮，`embedded-linux` 中 `dts` 和 `kconfig` 也会退回普通文本高亮。内容可读，但代码学习体验和语义识别仍不完整。
2. 三个内容 app 的构建仍出现大于 500 kB 的 chunk 警告，需要建立包体预算和回归阈值。
3. 新分册有完整 Markdown 内容和图示，但尚未提供可独立复现的 C、启动文件、链接脚本、DTS、Makefile、QEMU 或 Buildroot 工程。
4. `AGENTS.md`、`ARCHITECTURE.md` 和历史 ADR 中仍保留部分历史阶段描述，当前事实以本文件、ADR-0021 和本批 release.json 为准。
5. `verify:all` 证明了结构、构建和离线对账正确，不能替代真实板卡、独立环境和线上站点验证。

## 4. 产品方向

Lubook 采用三条互相链接的学习路径。

- 基础路径解决前置知识和稳定的章节顺序。
- 工程路径围绕一个可运行项目逐步增加复杂度。
- 查阅路径服务已经遇到具体问题的读者，优先提供公式、命令、边界和排障入口。

每章逐步统一为目标、前置知识、核心概念、工程任务、验证记录、故障排查和自测回顾。完成度同时记录“已读”和“已验证”。

MCU 纵向试点固定 STM32F4 主线。嵌入式 Linux 纵向试点固定 QEMU virt AArch64 主线，再单独记录真实板卡差异。每个试点必须包含源码、构建命令、预期日志、实际验证记录和失败排查。

## 5. 下一步工作

1. 在具备 Arm GNU Toolchain、CMake 和开发板的环境补充 STM32F4 的 build 与 hardware 证据。
2. 以同一契约评估 QEMU AArch64 纵向样例，先补需求证据和 ADR。
3. 发布前按 [`docs/RELEASE-CHECKLIST.md`](docs/RELEASE-CHECKLIST.md) 记录线上 HTTP 证据。
4. 请未读过硬件册的读者试做 RC 实训，收集入口、带载推理和证据辨识的卡点。用低压台架填写实训测量表，依据试读记录决定是否优先补 Buck 或电源去耦。

## 6. 不变约束

- Markdown 是唯一事实源，已有内容迁移只能使用 `git mv`。
- 已发布 URL 受路由快照保护，变更必须先写 ADR。
- Python 离线和质检工具保持标准库实现。
- 不引入 IndexedDB、后端、云同步、PWA、全站仿真平台或复杂题库系统。
- 未经用户明确授权，不 push、不部署、不合并 `main`。


## 7. 第一版三阶段重构出口

阶段一的 AppContract、学习路线/证据契约、环境检查、release.json 和多 app browser smoke 已落地。阶段二的 STM32F4 路线、工程样例和工具链边界已落地。阶段三的阅读状态、任务状态、证据摘要、在线路线面板、章节任务面板、离线路线面板和学习数据 round-trip 已落地。

2026-12-01 本地验证命令包括 `corepack pnpm verify:all`、`corepack pnpm bundle:pages --skip-build`（复用以 `/lubook/` 为 base 的构建产物）、`corepack pnpm release:verify`、带学习 fixture 的 `test:browser`、`test:browser:offline` 与 `test:browser:hardware-rc`。Python 工具测试 36 项通过。
