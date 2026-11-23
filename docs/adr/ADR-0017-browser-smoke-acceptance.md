# ADR-0017 浏览器冒烟验收作为发布前质量门禁

- 状态：Accepted
- 日期：2026-11-23

## 背景

构建、内容质检和离线单文件对账可以证明文件产物结构正确，但不能覆盖浏览器实际加载时的路由、客户端数学渲染、图片资源、返回门户链接、控制台异常和移动端布局问题。多分册合并部署后，这些问题可能只在真实站点入口出现。

## 决策

新增基于 Playwright 的浏览器冒烟验收。验收脚本读取 `apps/registry.json`，访问门户桌面和移动视口、每个内容分册首页以及一条代表章节，并检查：

- HTTP 200 和页面标题元素
- 分册返回门户链接
- KaTeX 运行期渲染
- 至少一张图片成功加载
- `console.error` 与 `pageerror`
- 移动视口横向溢出

GitHub Actions 在构建、内容门禁和脚手架检查通过后，使用 Cloudflare 根路径构建 bundle，安装 Chromium 并执行该脚本。本地可以通过 `pnpm bundle:cloudflare` 和 `pnpm test:browser --dir .bundle --base /` 复现。

## 后果

每次质量门禁会增加一次完整 bundle 构建和 Chromium 下载，CI 时间上升，但多 app 发布入口获得了真实浏览器级别的回归保护。脚本只依赖 Playwright，内容事实源、Python 离线工具和现有 URL 规则保持不变。
