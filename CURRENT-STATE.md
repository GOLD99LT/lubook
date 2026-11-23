# 路书 Lubook 当前状态

> 这是项目唯一的“现在到哪了”入口。历史状态保存在 [`docs/history/`](docs/history/)。本文件记录代码基线、可复现验证结果、已知限制和下一步工作。章节数量、字数和 SVG 数量只能作为规模指标，不能单独作为完成判据。

- 最后更新：2026-11-23
- 代码基线：`05536631ae0d81dfa4ba94c1d1feabfc55c23752`（与 `origin/main` 一致）
- 当前工作分支：`codex/lubook-baseline-and-contracts`
- 本次基线验证：`corepack pnpm verify:all` 退出 0
- 验证环境：Node 24、pnpm 12.11.2、Python 3.14；CI 目标为 Node 22、Python 3.11+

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
| Markdown 质量门禁 | 本地验证 | 四个 app 的 manifest、路由、链接、数学和 SVG 检查均为 0 失败 |
| 离线单文件 | 本地验证 | 四个内容 app 均完成 manifest 对账，章节数和图片数一致 |
| 学习数据仓储 | 本地验证 | `130 passed, 0 failed`，覆盖迁移、隔离、导入导出和存储失败 |
| 路由稳定性 | 本地验证 | hardware 141、embedded 43、embedded-linux 36 条快照零差异 |
| app registry | 本地验证 | `apps/registry.json` 严格校验目录、package.json、SUMMARY 和质量策略 |
| 浏览器冒烟 | 待补齐 | 当前主要依赖构建和人工抽验，尚未形成统一多 app 自动化门禁 |
| 真实工程样例 | 待补齐 | 仓库还没有受版本管理的 STM32F4 或 QEMU AArch64 完整示例工程 |
| 发布追溯 | 部分实现 | 双站 workflow 存在，发布制品与线上证据尚未统一写入当前状态 |

## 3. 当前已知限制

1. `embedded` 构建中 `ld` 代码块会退回普通文本高亮，`embedded-linux` 中 `dts` 和 `kconfig` 也会退回普通文本高亮。内容可读，但代码学习体验和语义识别仍不完整。
2. 三个内容 app 的构建仍出现大于 500 kB 的 chunk 警告，需要建立包体预算和回归阈值。
3. 新分册有完整 Markdown 内容和图示，但尚未提供可独立复现的 C、启动文件、链接脚本、DTS、Makefile、QEMU 或 Buildroot 工程。
4. `AGENTS.md`、`ARCHITECTURE.md` 和历史 ADR 中仍残留“embedded 尚未立项”的旧表述，容易让后续协作者误判当前范围。本轮将统一这些事实入口。
5. `verify:all` 证明了结构、构建和离线对账正确，不能替代真实板卡、独立环境和线上站点验证。

## 4. 产品方向

Lubook 采用三条互相链接的学习路径。

- 基础路径解决前置知识和稳定的章节顺序。
- 工程路径围绕一个可运行项目逐步增加复杂度。
- 查阅路径服务已经遇到具体问题的读者，优先提供公式、命令、边界和排障入口。

每章逐步统一为目标、前置知识、核心概念、工程任务、验证记录、故障排查和自测回顾。完成度同时记录“已读”和“已验证”。

MCU 纵向试点固定 STM32F4 主线。嵌入式 Linux 纵向试点固定 QEMU virt AArch64 主线，再单独记录真实板卡差异。每个试点必须包含源码、构建命令、预期日志、实际验证记录和失败排查。

## 5. 下一步工作

1. 增加多 app 浏览器冒烟，覆盖门户、分册首页、代表章节、公式、图片和返回路径。
2. 加入 STM32F4 最小工程纵向样例，先验证启动、链接脚本、GPIO 和调试输出。
3. 加入 QEMU AArch64 最小工程纵向样例，先验证交叉编译、启动链、设备树边界和用户空间程序。
4. 形成批次发布检查表，记录提交、manifest revision、路由、离线、学习数据、浏览器和线上 HTTP 证据。

## 6. 不变约束

- Markdown 是唯一事实源，已有内容迁移只能使用 `git mv`。
- 已发布 URL 受路由快照保护，变更必须先写 ADR。
- Python 离线和质检工具保持标准库实现。
- 不引入 IndexedDB、后端、云同步、PWA、全站仿真平台或复杂题库系统。
- 未经用户明确授权，不 push、不部署、不合并 `main`。
