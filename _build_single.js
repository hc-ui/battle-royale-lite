const fs = require('fs');
const path = require('path');
const dir = __dirname;

function stripBom(s) {
  return s.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

const css = stripBom(fs.readFileSync(path.join(dir, 'css/style.css'), 'utf8'));
const island = stripBom(fs.readFileSync(path.join(dir, 'css/island.svg'), 'utf8'));
const jsOrder = [
  'config.js',
  'audio.js',
  'world.js',
  'zone.js',
  'entities.js',
  'game.js',
  'spatial.js',
  'opening_grace.js',
  'main.js',
];
const jsFiles = jsOrder
  .map((f) => stripBom(fs.readFileSync(path.join(dir, 'js', f), 'utf8')))
  .join('\n\n');

let js = jsFiles
  .replace(/result\?\.killed/g, 'result && result.killed')
  .replace(/p\.mag\[w\.id\] \?\? 0/g, '(p.mag[w.id] != null ? p.mag[w.id] : 0)');

const errorBootstrap = `
window.onerror = function(msg, src, line, col, err) {
  var box = document.getElementById('boot-error');
  if (!box) {
    box = document.createElement('div');
    box.id = 'boot-error';
    box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;background:#3a1010;color:#ffd0d0;padding:14px 16px;border:1px solid #ff5c5c;border-radius:10px;font:13px/1.5 Consolas,monospace;white-space:pre-wrap;';
    document.body.appendChild(box);
  }
  box.textContent = '游戏脚本错误:\\n' + msg + '\\n' + (src || '') + ':' + line + ':' + col;
};
`;

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="description" content="免费网页大逃杀：缩圈、搜打装、狙击开镜、人机对战。点开即玩，无需下载。" />
  <meta name="theme-color" content="#0b0f14" />
  <meta property="og:title" content="大逃杀轻量版 · Battle Royale Lite" />
  <meta property="og:description" content="浏览器里玩的吃鸡小游戏：缩圈、搜打装、狙击开镜。免费在线。" />
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="summary" />
  <title>大逃杀轻量版 · Battle Royale Lite</title>
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect fill='%230b0f14' width='64' height='64' rx='12'/%3E%3Ccircle cx='32' cy='32' r='14' fill='none' stroke='%233ddc97' stroke-width='4'/%3E%3Ccircle cx='32' cy='32' r='4' fill='%23c084fc'/%3E%3C/svg%3E" />
  <style>
${css}
  </style>
</head>
<body>
  <div id="app">
    <div id="menu" class="screen">
      <main class="lobby">
        <section class="scene" aria-labelledby="game-title">
          ${island}
          <div class="scene-title">
            <p class="wordmark"><span class="emblem"></span> BATTLE ROYALE LITE</p>
            <h1 id="game-title">大逃杀<span>轻量版</span></h1>
            <p class="tag">在不断缩小的安全区内，坚持到最后。</p>
          </div>
          <div class="map-caption"><span>地图示意</span><span>2000 × 2000</span></div>
        </section>
        <section class="setup" aria-label="对局设置">
          <div class="lobby-row">
            <h2>选择难度</h2>
            <span class="mode"><i></i> 单人对局</span>
          </div>
          <div class="diff-row" id="diff-row" role="group" aria-label="难度">
            <button type="button" class="diff-btn active" data-diff="easy">休闲<small>13 人</small></button>
            <button type="button" class="diff-btn" data-diff="normal">标准<small>17 人</small></button>
            <button type="button" class="diff-btn" data-diff="hard">困难<small>23 人</small></button>
          </div>
          <p id="menu-diff-tip" role="status">12 名电脑对手 · 开局有保护，适合熟悉操作</p>
          <button id="btn-start" class="btn primary" type="button"><span class="play-mark" aria-hidden="true"></span>开始对局</button>
          <div class="menu-actions">
            <button id="btn-share" class="btn ghost" type="button">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 7l2-2a4.2 4.2 0 0 1 6 6l-4 4a4 4 0 0 1-6 0M11 17l-2 2a4.2 4.2 0 0 1-6-6l4-4a4 4 0 0 1 6 0M9 15l6-6"/></svg>复制链接
            </button>
            <button id="btn-fullscreen" class="btn ghost" type="button">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></svg><span id="fullscreen-text">全屏</span>
            </button>
          </div>
          <div class="controls-hint desktop-only">
            <h3>操作提示</h3>
            <ul>
              <li><kbd>W A S D</kbd> 移动　<kbd>Shift</kbd> 冲刺　<kbd>Esc</kbd> 暂停</li>
              <li><kbd>F</kbd> 拾取　<kbd>Q / E</kbd> 恢复　<kbd>M</kbd> 音效</li>
            </ul>
          </div>
          <div class="controls-hint touch-only">
            <h3>触屏操作</h3>
            <p>左摇杆移动，右摇杆控制方向。横屏视野更宽，点左上角可暂停。</p>
          </div>
          <details class="records">
            <summary><b>最近对局</b><span id="best-score"></span></summary>
            <ol id="recent"></ol>
            <p id="history-note"></p>
          </details>
        </section>
      </main>
    </div>

    <div id="match-overlay" class="screen hidden" aria-live="polite">
      <div class="menu-card small">
        <p class="badge">MATCHMAKING</p>
        <h2 id="match-overlay-text">正在生成地图…</h2>
        <p class="menu-tips" id="match-overlay-tip">准备部署</p>
      </div>
    </div>

    <button id="btn-mute" type="button" aria-label="切换音效" aria-pressed="true">音效：开</button>

    <div id="hud" class="hidden">
      <canvas id="game"></canvas>
      <button type="button" id="btn-pause" title="暂停 (Esc)" aria-label="暂停游戏">
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="currentColor"><rect x="4" y="3" width="4" height="14" rx="1"/><rect x="12" y="3" width="4" height="14" rx="1"/></svg>
      </button>
      <canvas id="minimap" width="160" height="160"></canvas>
      <div id="top-bar">
        <div class="pill" id="alive-count">存活 17/17</div>
        <div class="pill" id="zone-info">安全区 稳定</div>
        <div class="pill" id="kill-count">击杀 0</div>
      </div>
      <div id="kill-feed"></div>
      <div id="crosshair">+</div>
      <div id="bottom-hud">
        <div class="hp-block">
          <div class="bar-label">生命 <span id="hp-text">125</span></div>
          <div class="bar"><div id="hp-bar" class="fill hp"></div></div>
          <div class="bar-label armor">护甲 <span id="armor-text">45</span></div>
          <div class="bar"><div id="armor-bar" class="fill armor"></div></div>
        </div>
        <div class="weapon-block">
          <div id="weapon-name">手枪</div>
          <div id="ammo-text">12 / 90</div>
          <div id="medkit-text">医疗包 ×2 (Q/E)</div>
        </div>
        <div class="slots" id="weapon-slots"></div>
      </div>
      <div id="pickup-hint" class="hidden"></div>
      <div id="zone-warn" class="hidden">毒圈伤害中！跟随紫色箭头进圈</div>
      <div id="move-hint" class="hidden">WASD 移动 · 右键/C 开镜(狙击) · F 拾枪</div>
      <div id="mobile-controls" aria-label="触屏操作">
        <div id="move-stick" class="touch-stick" aria-label="移动摇杆">
          <div class="stick-knob"></div>
        </div>
        <div id="aim-stick" class="touch-stick" aria-label="瞄准与射击摇杆">
          <div class="stick-knob"></div>
        </div>
        <div class="touch-actions">
          <button id="touch-scope" class="touch-btn" type="button" aria-label="切换开镜">镜</button>
          <button id="touch-reload" class="touch-btn" type="button" aria-label="换弹">换</button>
          <button id="touch-medkit" class="touch-btn" type="button" aria-label="使用医疗包">医</button>
          <button id="touch-pickup" class="touch-btn" type="button" aria-label="拾取物资">拾</button>
        </div>
      </div>
    </div>

    <div id="pause" class="screen hidden" role="dialog" aria-labelledby="pause-title">
      <div class="menu-card small">
        <h2 id="pause-title">已暂停</h2>
        <p id="pause-status"></p>
        <button id="btn-resume" class="btn primary" type="button">继续</button>
        <button id="btn-quit" class="btn ghost" type="button">返回菜单</button>
      </div>
    </div>

    <div id="result" class="screen hidden">
      <div class="menu-card">
        <p class="badge" id="result-badge">胜利</p>
        <h1 id="result-title">本局结束</h1>
        <div class="result-stats">
          <div><span>排名</span><strong id="stat-rank">#1</strong></div>
          <div><span>击杀</span><strong id="stat-kills">0</strong></div>
          <div><span>存活</span><strong id="stat-time">0:00</strong></div>
        </div>
        <button id="btn-again" class="btn primary" type="button">再来一局</button>
        <button id="btn-menu" class="btn ghost" type="button">主菜单</button>
      </div>
    </div>
  </div>
  <div id="share-toast" class="share-toast" role="status"></div>
  <script>
${errorBootstrap}
try {
${js}
} catch (e) {
  window.onerror(String(e && e.message || e), 'inline', 0, 0, e);
}
  </script>
</body>
</html>
`;

fs.writeFileSync(path.join(dir, 'index.html'), html, { encoding: 'utf8' });

const dist = path.join(dir, 'dist');
if (!fs.existsSync(dist)) fs.mkdirSync(dist);
fs.writeFileSync(path.join(dist, 'index.html'), html, { encoding: 'utf8' });
fs.writeFileSync(path.join(dist, '404.html'), html, { encoding: 'utf8' });
fs.writeFileSync(path.join(dist, 'CNAME.example'), '# 若有自定义域名，改名为 CNAME 并填入域名\n');
fs.writeFileSync(
  path.join(dist, 'README.md'),
  `# Battle Royale Lite\n\n打开 index.html 或访问 GitHub Pages 链接即可游玩。\n`,
  'utf8'
);

console.log('built index.html + dist/ bytes=', Buffer.byteLength(html, 'utf8'));
