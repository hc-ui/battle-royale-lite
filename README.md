# Battle Royale Lite · 大逃杀轻量版

[![CI](https://github.com/hc-ui/battle-royale-lite/actions/workflows/ci.yml/badge.svg)](https://github.com/hc-ui/battle-royale-lite/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

俯视角单人对局，和电脑对手一起在逐渐缩小的安全区里生存。电脑和手机都能玩，也可以下载单个 HTML 文件离线打开。

**[在线玩 →](https://hc-ui.github.io/battle-royale-lite/)**

![地图示意和难度选择界面](assets/lobby.png)

Single-file browser game with keyboard and touch controls. Built with JavaScript, Canvas and an inline SVG illustration. No external assets or build dependencies.

## 开始对局

| 难度 | 总人数（含玩家） | 说明 |
| --- | ---: | --- |
| 休闲 | 13 | 首次进入的默认模式，有开局保护 |
| 标准 | 17 | 常规节奏 |
| 困难 | 23 | 对手更多 |

菜单配图是地图示意。实际地图在开局时生成。浏览器会记住你主动选择的难度和音效设置。

- 键盘使用 `WASD` 移动、`Shift` 冲刺、`Esc` 暂停或继续、`M` 切换音效。
- 手机支持双摇杆。点左上角的暂停键可休息或返回菜单，切到后台也会暂停。返回游戏后需要主动继续。
- 主菜单展开「最近对局」查看最近五局的排名、难度、淘汰数和存活时间。中途退出不计成绩。记录只保存在当前浏览器，禁用存储时仅在当前页面有效。

## 功能

- 武器：手枪、冲锋枪、步枪、霰弹枪、**狙击枪（右键 / C 开镜）**
- 补给自动拾取，休闲难度开局送装备并有开局保护
- 手机双摇杆：移动、瞄准射击，另有开镜、换弹、医疗、拾取按钮
- 命中 / 淘汰准星反馈，HUD 和小地图按需刷新以省电
- 暂停时停止请求动画帧，继续时重新开始计时。单文件离线版的「复制链接」默认复制公开网页地址。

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
| `css/island.svg` | 主菜单原创地图示意图，打包时内嵌到 HTML |
| `_build_single.js` | 把以上打成单文件 `index.html` 和 `dist/` |

## 本地运行与开发

双击 `index.html`（或 `open.bat`）就能玩。

```bash
npm test                # 单元测试覆盖碰撞、空间网格、输入、暂停、存档、构建
node _build_single.js   # 改完源码后重新生成 index.html 和 dist/
```

CI 会检查提交的 `index.html` 和 `dist/` 是否与源码一致。测试通过后，主分支的构建结果会以普通提交更新到 `gh-pages`，保留各次发布记录。

## 历史

这款游戏原来有两个仓库：中文页 `xiaoyouxi-shishou` 和英文页 `battle-royale-lite`，后来各自加了不同的功能。2026-12 合并到这里：保留了这边的空间网格和切枪修复，也合入了那边的手机双摇杆和命中反馈。

## License

[MIT](LICENSE)
