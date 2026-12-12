# 部署

推到 `main` 后，GitHub Actions 会跑测试、构建，并把 `dist/` 强制推到 `gh-pages` 分支，GitHub Pages 从 `gh-pages` 发布：

https://hc-ui.github.io/battle-royale-lite/

不需要手动部署。要放到别的静态托管（Netlify、Cloudflare Pages 等），发布目录选 `dist`，构建命令 `node _build_single.js`。

本地预览：直接双击 `index.html`，或在 `dist` 目录运行 `npx --yes serve -p 8080`。
