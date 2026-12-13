# Battle Royale Lite · 大逃杀轻量版

[![CI](https://github.com/hc-ui/battle-royale-lite/actions/workflows/ci.yml/badge.svg)](https://github.com/hc-ui/battle-royale-lite/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

浏览器俯视角吃鸡：缩圈、搜打装、人机、狙击开镜。电脑和手机都能玩，点开即玩，不用装。

**[在线玩 →](https://hc-ui.github.io/battle-royale-lite/)**

Browser top-down battle royale with a shrinking zone, loot, bots and sniper scope. Plain JavaScript and Canvas, no framework, no build dependencies.

## 功能

- 难度：休闲 / 标准 / 困难
- 武器：手枪、冲锋枪、步枪、霰弹枪、**狙击枪（右键 / C 开镜）**
- 补给自动拾取，休闲难度开局送装备并有开局保护
- 手机双摇杆：移动、瞄准射击，另有开镜、换弹、医疗、拾取按钮
- 命中 / 淘汰准星反馈，HUD 和小地图按需刷新以省电
- 音效、全屏、复制分享链接，历史击杀和吃鸡次数存在本地

## 代码结构

| 文件 | 作用 |
| --- | --- |
| `js/config.js` | 难度、武器、平衡参数 |
| `js/audio.js` | 音效（Web Audio 现场合成，无音频文件） |
| `js/world.js` | 地图、建筑、碰撞 |
| `js/zone.js` | 缩圈 |
| `js/entities.js` | 玩家、人机 AI、射击、拾取 |
| `js/game.js` | 主循环和对局状态 |
| `js/spatial.js` | 建筑空间网格，加速碰撞和视线检测（结果与全量扫描一致，有测试锁定） |
| `js/opening_grace.js` | 休闲难度开局保护 |
| `js/main.js` | 输入（键鼠 / 触屏）、HUD、菜单 |
| `_build_single.js` | 把以上打成单文件 `index.html` 和 `dist/` |

## 本地运行与开发

双击 `index.html`（或 `open.bat`）就能玩。

```bash
npm test                # 单元测试：碰撞、空间网格、输入、构建
node _build_single.js   # 改完源码后重新生成 index.html 和 dist/
```

CI 会检查提交的 `index.html` 和 `dist/` 是否与源码一致。测试通过后，主分支的构建结果会以普通提交更新到 `gh-pages`，保留各次发布记录。

## 历史

这款游戏原来有两个仓库：中文页 `xiaoyouxi-shishou` 和英文页 `battle-royale-lite`，后来各自加了不同的功能。2026-12 合并到这里：保留了这边的空间网格和切枪修复，也合入了那边的手机双摇杆和命中反馈。

## License

[MIT](LICENSE)
