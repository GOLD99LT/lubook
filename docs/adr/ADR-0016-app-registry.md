# ADR-0016 统一 app registry

- 状态：Accepted
- 日期：2026-11-23
- 决策范围：门户、构建、质量门禁、离线构建和 CI 的分册登记

## 背景

四个 app 已经同时存在。此前门户、Python 工具、workflow 和根脚本分别维护 app 列表、内容判断和接地检查策略。增加分册时，容易出现“门户有卡片、CI 没有矩阵”或“能构建、离线工具不知道”的漂移。

## 决策

1. 新增 `apps/registry.json` 作为 app 登记表，记录 `appId`、`slug`、workspace 包名、类型、标题、文档目录、可用状态、内容门禁和接地检查策略。
2. `packages/tooling/src/paths_util.py` 提供严格加载器。加载时检查唯一 appId、唯一 slug、唯一包名、slug 格式、包名匹配、app 目录、package.json、docs 目录和内容 app 的 SUMMARY。
3. `verify_all.py`、`build_pages_bundle.py`、CI app 枚举和质量门禁均从 registry 读取，不再各自维护完整 app 列表。
4. 门户继续保留卡片描述和图标等展示文案，但卡片可用状态从 registry 派生。
5. registry 只描述 app 装配契约，不承载章节目录、学习数据或内容正文。

## 后果

- 新增 app 必须先登记 registry，再创建对应目录和 package.json。
- 删除或改 slug 会同时影响 URL、包名、学习键和离线文件名，仍需遵守路由和数据迁移 ADR 规则。
- registry 错误会在构建或 CI 枚举阶段直接失败，避免质量门禁悄悄漏检。
- Python 侧继续只使用标准库。

## 验证命令

```powershell
python -m unittest packages/tooling/test/test_app_registry.py -v
corepack pnpm verify:all
```
