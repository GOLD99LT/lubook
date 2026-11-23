# Lubook 第一版全面重构设计

日期：2026-11-24

## 目标

把 Lubook 从高质量静态知识库与构建门禁推进为可以沿路线学习、完成工程任务、记录验证证据并追溯发布版本的硬件与嵌入式学习系统。第一版覆盖三阶段，完成一个可交付的 STM32F4 垂直学习路线，并让在线、离线、浏览器验收和发布记录共享同一份契约。

## 当前基线

仓库已经具备 portal、hardware、embedded、embedded-linux 四个 app，Markdown、SVG、manifest、路由快照、Python 离线构建、学习仓储和浏览器 smoke。现有结构门禁可证明站点管线运行，不能证明学习任务和嵌入式工程可复现。

主要缺口如下。

- 章节没有统一的学习目标、前置关系、任务和验证元数据。
- 仓库没有受版本控制的工程样例和工具链证据。
- 学习仓储只表达章节级阅读状态，不能表达任务尝试和验证证据。
- app registry 还不能驱动代表路由、样例、离线输出和发布检查。
- 浏览器 smoke 没有覆盖真实点击链路、资源失败、离线页面和学习数据往返。
- 在线 VitePress 和 Python 离线构建仍有两套 Markdown 语义实现。
- release.json 尚未实施，质量验证和部署没有共享单一制品。

## 设计原则

1. Markdown、SVG 和来源继续作为正文事实源，已有 URL 继续由路由快照保护。
2. 学习路线、练习任务、工程样例和证据作为独立关系数据，避免批量改写旧章节。
3. 第一版先采用纯 TypeScript 领域模型加 localStorage adapter，保留 appId 隔离，推迟后端、云同步和 IndexedDB。
4. 每个结果都标注证据等级。static、build、emulation、hardware 不互相冒充。
5. 在线、离线和浏览器使用同一份路线与样例契约。Python 离线工具继续保留标准库约束。
6. 先用 STM32F4 路线验证架构，再扩展 QEMU AArch64，不同时铺开多个大型专项。
7. 每个阶段都要有独立测试、文档、ADR 和可回滚提交。

## 领域模型

### AppContract

apps/registry.json 扩展为所有 app 的统一契约，至少包含 appId、slug、packageName、kind、docsDir、base、partRegistry、representativeRoutes、offlineOutput、browserChecks、learningPolicy、examples、releaseStatus。

构建、质量门禁、浏览器 smoke、离线输出和发布证据都从该契约读取。根 package.json 只保留通用入口，不再为每个新 app 手工增加行为脚本。

### LearningRoute

路线文件放在 apps/<app>/routes/。路线节点类型包括 concept、reading、quick-check、guided-lab、problem-set、project、reference。

每个节点包含稳定 id、章节引用、学习目标、前置节点、预计时间、任务引用、预期产物、验证等级、下一节点、内容 revision 和样例版本。路线引用必须经过 manifest 校验。

### PracticeTask

任务文件放在 examples/ 或路线目录中，包含输入条件、步骤、预期结果、预期产物、失败现象、排查步骤、验证命令、工具链版本和证据等级。任务状态与章节阅读状态分离。

### Evidence

证据记录包含 task id、level、command、environment、expected、observed、artifacts、createdAt 和 source revision。第一版允许用户在本地记录证据摘要和产物文件名，不上传任何数据。

### LearningState

章节状态保留 unstarted、read、attempted、verified、needs-review。任务状态单独记录 attempts、verifiedAt、evidenceRef、expectedArtifacts 和 reviewDue。旧的 done、learning 数据通过迁移映射到新状态。

## 三阶段范围

### 阶段一，契约和交付骨架

- 建立 AppContract、LearningRoute、PracticeTask、Evidence 的 schema 和校验器。
- 扩展 registry，移除 browser smoke 和工具链中的关键硬编码。
- 修正 SUMMARY 构建副作用，构建阶段只读校验。
- 完善 browser smoke，覆盖真实点击、请求失败、移动端章节、离线页面和学习数据往返。
- 生成 release.json，让 quality、browser 和部署共享 artifact。
- 更新 CURRENT-STATE.md、PLAYBOOK、ADR 和 CI 文档。

阶段出口是四个 app 的现有行为保持不变，新增契约可以被空路线和空样例验证，完整 verify:all 和 browser smoke 通过。

### 阶段二，STM32F4 垂直工程路线

建立 examples/embedded/stm32f4-blinky/ 和 apps/embedded/routes/stm32f4-baseline.json。路线覆盖复位向量、startup、linker script、内存初始化、GPIO、定时器或中断、UART 调试和故障注入中的至少四个节点。

样例包含源码、链接脚本、构建脚本、静态检查、工具链版本、预期 ELF/map/bin/size、缺少工具链时的明确 fallback，以及 static/build/emulation/hardware 证据边界。章节只通过路线引用样例，不批量改写旧正文。

阶段出口是至少一条路线能从 embedded 首页进入，路线节点能引用现有章节和样例，工具链可用时生成真实产物，工具链缺失时报告静态边界，在线和离线均保留路线关系。

### 阶段三，学习状态和路线体验

- @lubook/learning 增加任务状态、证据摘要和旧状态迁移。
- @lubook/theme 增加路线卡片、任务面板、验证状态和下一步入口。
- embedded 首页提供开始学习、工程路线和快速查阅三个入口。
- 章节页显示目标、前置条件、任务、预期产物、验证等级和下一步。
- 浏览器 smoke 增加任务状态刷新、导出和导入 round-trip。
- 离线页面消费同一份路线数据。

阶段出口是读者可以从首页进入路线，完成一个任务，记录证据，刷新后仍能看到状态，并在离线页面完成同样的数据往返。

## 明确不做

第一版不引入后端、云同步、IndexedDB、PWA、全站题库、通用仿真平台、英文版、复杂门户交互或远程代码执行。真实硬件测试需要外部工具链和设备，仓库必须清楚记录缺失条件。

## 完成定义

第一版全面重构完成时，必须同时满足以下条件。

- AppContract、LearningRoute、PracticeTask、Evidence 都有 schema、校验和测试。
- verify:all、browser smoke、离线构建和学习测试全部通过。
- 至少一条 STM32F4 路线可以从分册首页进入并引用真实样例。
- 样例有源码、构建命令、预期产物和证据等级。
- 在线和离线页面都能展示路线、任务和下一步。
- 学习状态区分阅读和验证，旧数据迁移通过测试。
- 质量验证、浏览器验收和部署使用同一 release artifact 或同一 release id。
- release.json 能追溯 commit、manifest、路由、离线产物和浏览器结果。
- CURRENT-STATE.md、ADR、PLAYBOOK 和代码状态一致。
