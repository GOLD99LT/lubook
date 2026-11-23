# 浏览器冒烟验收

脚本使用 Playwright 打开一个已经组装好的站点目录。它检查门户、三个分册首页和每册一张代表章。

检查项包括 HTTP 200、页面正文、门户卡片、分册返回门户链接、KaTeX、图片加载、控制台错误和移动视口横向溢出。

```powershell
corepack pnpm bundle:cloudflare
corepack pnpm exec playwright install chromium
corepack pnpm test:browser --dir .bundle --base /
```

GitHub Actions 在浏览器 job 中执行同样的流程。脚本默认读取 `.bundle`，`--base /lubook/` 可用于 Pages 目录部署产物。
