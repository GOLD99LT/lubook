# 浏览器冒烟验收

脚本使用 Playwright 打开一个已经组装好的站点目录，验证门户、每个内容分册首页、代表章节和跨 app 导航。

检查项包括：

- 页面 HTTP 状态、控制台错误、应用运行时警告、page error、requestfailed 和所有非 2xx 响应。
- 门户卡片真实点击进入分册，分册真实点击返回门户。
- 代表章节的标题、公式、KaTeX 错误、图片加载、学习控件和移动端横向溢出。
- 可选学习数据 fixture，验证 localStorage 注入后首页进度和章节已学状态可见。

本地运行：

```powershell
corepack pnpm bundle:cloudflare
corepack pnpm exec playwright install chromium
corepack pnpm test:browser --dir .bundle --base /
```

Pages 目录 base：

```powershell
corepack pnpm test:browser --dir .bundle --base /lubook/
```

学习数据 roundtrip fixture：

```powershell
corepack pnpm test:browser --dir .bundle --base / --learning-fixture tests/browser/fixtures/learning-roundtrip.json
```

fixture 只用于浏览器验收，不修改 `@lubook/learning` 的仓储契约。CI 应在上传 release bundle 前执行默认 smoke，并在同一 bundle 上执行 fixture smoke。fixture smoke 会验证阅读状态、任务状态和刷新后的本地恢复。


离线单文件浏览器验收：

```powershell
corepack pnpm offline:embedded
corepack pnpm test:browser:offline --dir dist --app embedded
```

这条检查会打开 `dist/embedded.html`，点击第一条路线任务，确认任务状态写入本地存储并在刷新后恢复。

硬件 RC 实训在同一轮检查网页和离线单文件。先构建与 `--base` 对应的 bundle，再执行下列命令。

```powershell
python packages/tooling/src/freeze_manifest.py --app hardware
python packages/tooling/src/build_single_html.py --app hardware --manifest .generated/hardware-content-manifest.json
corepack pnpm test:browser:hardware-rc --dir .bundle --base /lubook/ --offline dist/hardware.html --screenshots
```

CI 在上传 bundle 前执行这套检查。加 `--screenshots` 可将验收截图写入 `.shots/hardware-rc-flow/`。
