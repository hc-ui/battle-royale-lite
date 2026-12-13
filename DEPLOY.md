# 部署

推到 `main` 后，GitHub Actions 会先运行测试和构建，再把 `dist/index.html` 和 `dist/404.html` 提交到已有的 `gh-pages` 分支。发布保留历史和自定义域名文件。内容相同或主分支已有更新时跳过本次发布。

[打开在线版](https://hc-ui.github.io/battle-royale-lite/)

不需要手动部署。要放到别的静态托管（Netlify、Cloudflare Pages 等），发布目录选 `dist`，构建命令 `node _build_single.js`。

本地预览：直接双击 `index.html`，或在 `dist` 目录运行 `npx --yes serve -p 8080`。
