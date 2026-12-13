const $ = function (id) { return document.getElementById(id); };

const menu = $('menu');
const hud = $('hud');
const pauseScreen = $('pause');
const resultScreen = $('result');
const canvas = $('game');
const minimap = $('minimap');
const crosshair = $('crosshair');
const ctx = canvas.getContext('2d', { alpha: false });
const mctx = minimap.getContext('2d');

let game = null;
let raf = 0;
let last = 0;
let playing = false;
let selectedDiff = 'easy';
let nextHudAt = 0;
let nextMinimapAt = 0;
let matchLock = false;
const hudCache = {};
const stickPointers = new Map();

const STORAGE_KEY = 'br_lite_v1';
let sessionStore = null;
let lastRecordedGame = null;

function validLevel(level) {
  return level === 'easy' || level === 'normal' || level === 'hard';
}

function statValue(n) {
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}

function recentResults(st) {
  if (!Array.isArray(st.recent)) return [];
  return st.recent.filter(function (r) {
    return r && validLevel(r.difficulty) && statValue(r.rank) >= 1 &&
      r.rank <= DIFFICULTY_PRESETS[r.difficulty].botCount + 1 &&
      statValue(r.kills) === r.kills && statValue(r.seconds) === r.seconds;
  }).slice(0, 5);
}

function loadStore() {
  if (sessionStore) return sessionStore;
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  } catch (e) {
    return {};
  }
}

function saveStore(partial) {
  const cur = loadStore();
  for (const k in partial) cur[k] = partial[k];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
    sessionStore = null;
  } catch (e) {
    sessionStore = cur;
  }
}

const pointer = {
  x: window.innerWidth / 2,
  y: window.innerHeight / 2,
  down: false,
  right: false,
};

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (minimap) {
    const s = window.innerHeight < 500 ? 76 :
      window.innerWidth < 640 ? 84 : window.innerWidth < 920 || isTouchMode() ? 108 : 160;
    minimap.width = s;
    minimap.height = s;
    minimap.style.width = s + 'px';
    minimap.style.height = s + 'px';
  }
}

function show(el) { if (el) el.classList.remove('hidden'); }
function hide(el) { if (el) el.classList.add('hidden'); }

function toast(msg) {
  var t = $('share-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'share-toast';
    t.className = 'share-toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(function () { t.classList.remove('show'); }, 2200);
}

function updateCrosshair() {
  if (!crosshair) return;
  if (game && game.player && game.player.scoping) {
    crosshair.style.display = 'none';
    return;
  }
  crosshair.style.display = '';
  crosshair.style.left = pointer.x + 'px';
  crosshair.style.top = pointer.y + 'px';
  crosshair.classList.toggle('hit', !!(game && game.hitMarker > 0 && game.killMarker <= 0));
  crosshair.classList.toggle('kill', !!(game && game.killMarker > 0));
}

function syncMouseToGame() {
  if (!game) return;
  const zoom = game.viewZoom || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  game.mouse.x = pointer.x;
  game.mouse.y = pointer.y;
  game.mouse.down = pointer.down;
  game.mouse.right = pointer.right;
  game.mouse.worldX = game.camera.x + (pointer.x - w / 2) / zoom;
  game.mouse.worldY = game.camera.y + (pointer.y - h / 2) / zoom;
}

function refreshBestScoreUI() {
  const el = $('best-score');
  if (!el) return;
  const st = loadStore();
  el.textContent = '最佳 ' + statValue(st.bestKills) + ' 淘汰 · 获胜 ' + statValue(st.wins) + ' 次';
  const list = $('recent');
  if (!list) return;
  list.textContent = '';
  const rows = recentResults(st);
  for (const r of rows) {
    const row = document.createElement('li');
    if (r.rank === 1) row.className = 'winner';
    const label = DIFFICULTY_PRESETS[r.difficulty].label;
    for (const text of ['#' + r.rank, label, r.kills + ' 淘汰', formatTime(r.seconds)]) {
      const field = document.createElement('span');
      field.textContent = text;
      row.appendChild(field);
    }
    list.appendChild(row);
  }
  const note = $('history-note');
  if (note) note.textContent = sessionStore ? '浏览器未允许保存，本页关闭后记录将丢失。'
    : rows.length ? '仅在本机保留最近 5 局，最新一局在最上方。' : '完成一局后，这里会显示排名和存活时间。';
}

function recordResult(match, state) {
  if (!match || match === lastRecordedGame || !match.ended) return;
  lastRecordedGame = match;
  const st = loadStore();
  const recent = recentResults(st);
  recent.unshift({
    difficulty: selectedDiff, rank: state.rank, kills: statValue(state.kills),
    seconds: statValue(Math.floor(match.time)),
  });
  saveStore({
    bestKills: Math.max(statValue(st.bestKills), statValue(state.kills)),
    wins: statValue(st.wins) + (state.result === 'win' ? 1 : 0),
    lastRank: state.rank, recent: recent.slice(0, 5),
  });
}

function setDifficulty(level, persist = true) {
  if (!validLevel(level)) level = 'easy';
  selectedDiff = level;
  applyDifficulty(level);
  if (persist) saveStore({ difficulty: level });
  const buttons = document.querySelectorAll('.diff-btn');
  for (let i = 0; i < buttons.length; i++) {
    const diff = buttons[i].getAttribute('data-diff');
    buttons[i].classList.toggle('active', diff === level);
    buttons[i].setAttribute('aria-pressed', String(diff === level));
    const count = buttons[i].querySelector('small');
    if (count) count.textContent = (DIFFICULTY_PRESETS[diff].botCount + 1) + ' 人';
  }
  const tip = $('menu-diff-tip');
  const blurb = { easy: '开局有保护，适合熟悉操作', normal: '标准节奏，留意安全区变化', hard: '人数更多，挑战更密集' };
  if (tip) tip.textContent = WORLD.botCount + ' 名电脑对手 · ' + blurb[level];
  if (persist) refreshBestScoreUI();
}

function requestMatch() {
  if (matchLock) return;
  if (playing && game && !game.ended) return;
  matchLock = true;
  applyDifficulty(selectedDiff);
  const overlay = $('match-overlay');
  const text = $('match-overlay-text');
  const tip = $('match-overlay-tip');
  const preset = DIFFICULTY_PRESETS[selectedDiff] || {};
  if (text) text.textContent = '正在生成地图…';
  if (tip) tip.textContent = (preset.label || selectedDiff) + ' · ' + rosterLabel(WORLD.botCount);
  hide(menu);
  hide(resultScreen);
  hide(pauseScreen);
  if (overlay) overlay.classList.remove('hidden');
  const startBtn = $('btn-start');
  const againBtn = $('btn-again');
  if (startBtn) startBtn.blur();
  if (againBtn) againBtn.blur();
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      startGame();
    });
  });
}

function startGame() {
  try {
    if (typeof SFX !== 'undefined') SFX.unlock();
    applyDifficulty(selectedDiff);
    game = new Game();
    lastRecordedGame = null;
    if (typeof window !== 'undefined') window.game = game;
    hide(menu);
    hide(resultScreen);
    hide(pauseScreen);
    hide($('match-overlay'));
    show(hud);
    if (hud) {
      hud.inert = false;
      hud.classList.add('playing');
    }
    playing = true;
    pointer.x = window.innerWidth / 2;
    pointer.y = window.innerHeight / 2;
    pointer.down = false;
    pointer.right = false;
    nextHudAt = 0;
    nextMinimapAt = 0;
    for (const k in hudCache) delete hudCache[k];
    resetTouchControls();
    updateHud();
    updateCrosshair();
    syncMouseToGame();
    try { window.focus(); } catch (e) {}
    last = performance.now();
    cancelAnimationFrame(raf);
    matchLock = false;
    loop(last);
    if (document.hidden) togglePause();

    var hint = $('move-hint');
    if (hint) {
      hint.textContent = isTouchMode()
        ? '左摇杆移动 · 右摇杆瞄准射击 · 右侧按钮操作'
        : 'WASD 移动 · 右键/C 开镜(狙击) · F 拾枪';
      hint.classList.remove('hidden', 'fade');
      const match = game;
      setTimeout(function () { if (game === match) hint.classList.add('fade'); }, 5500);
      setTimeout(function () { if (game === match) hint.classList.add('hidden'); }, 6200);
    }
  } catch (err) {
    console.error(err);
    playing = false;
    game = null;
    window.game = null;
    matchLock = false;
    hide(hud);
    hide($('match-overlay'));
    show(menu);
    alert('启动失败: ' + (err && err.message ? err.message : err));
  }
}

function backToMenu() {
  playing = false;
  matchLock = false;
  cancelAnimationFrame(raf);
  raf = 0;
  hide(hud);
  hide(pauseScreen);
  hide(resultScreen);
  hide($('match-overlay'));
  show(menu);
  if (hud) hud.classList.remove('playing');
  pointer.down = false;
  pointer.right = false;
  resetTouchControls();
  game = null;
  lastRecordedGame = null;
  if (typeof window !== 'undefined') window.game = null;
  refreshBestScoreUI();
  const start = $('btn-start');
  if (start) start.focus({ preventScroll: true });
}

function togglePause() {
  if (!game || game.ended || !playing) return;
  game.paused = !game.paused;
  if (hud) hud.inert = game.paused;
  if (game.paused) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    resetTouchControls();
    const status = $('pause-status');
    if (status) status.textContent = DIFFICULTY_PRESETS[selectedDiff].label + ' · 已存活 ' + formatTime(game.time);
    show(pauseScreen);
    const resume = $('btn-resume');
    if (resume) resume.focus();
  } else {
    last = performance.now();
    nextMinimapAt = nextHudAt = 0;
    hide(pauseScreen);
    if (!raf) raf = requestAnimationFrame(loop);
  }
}

function showResult() {
  if (!game) return;
  const s = game.getHudState();
  const win = s.result === 'win';
  const badge = $('result-badge');
  badge.textContent = win ? '胜利' : '被淘汰';
  badge.classList.toggle('lose', !win);
  $('result-title').textContent = win ? '最后的幸存者' : '本局结束';
  $('stat-rank').textContent = '#' + s.rank;
  $('stat-kills').textContent = String(s.kills);
  $('stat-time').textContent = s.time;
  show(resultScreen);

  $('btn-again').focus();
}

function updateHud() {
  if (!game) return;
  const s = game.getHudState();
  setHudText('alive', 'alive-count', '存活 ' + s.alive + '/' + (WORLD.botCount + 1));
  setHudText('zone', 'zone-info', s.zone);
  setHudText('kills', 'kill-count', '击杀 ' + s.kills);
  setHudText('hpText', 'hp-text', s.hp + (s.maxHp ? '/' + s.maxHp : ''));
  setHudText('armorText', 'armor-text', String(s.armor));
  const hpPct = s.maxHp ? Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100)) : s.hp;
  setHudWidth('hpWidth', 'hp-bar', hpPct);
  setHudWidth('armorWidth', 'armor-bar', Math.max(0, Math.min(100, s.armor)));
  setHudText('weapon', 'weapon-name', s.weaponName);
  setHudText('ammo', 'ammo-text', s.ammo);
  setHudText('medkits', 'medkit-text', '医疗包 ×' + s.medkits + (isTouchMode() ? '' : ' (Q/E)'));

  const slots = $('weapon-slots');
  const slotsKey = s.weapons.map(function (w) {
    return w.key + ':' + w.name + ':' + (w.active ? 1 : 0) + ':' + (w.empty ? 1 : 0);
  }).join('|');
  if (hudCache.slots !== slotsKey) {
    hudCache.slots = slotsKey;
    slots.innerHTML = s.weapons.map(function (w, i) {
      return (
        '<div class="slot ' +
        (w.active ? 'active' : '') +
        (w.empty ? ' empty' : '') +
        '" data-slot="' + i + '"><div class="key">' +
        w.key +
        '</div><div>' +
        w.name +
        '</div></div>'
      );
    }).join('');
  }

  const hint = $('pickup-hint');
  if (s.nearLoot) {
    const auto = s.nearLoot.kind !== 'weapon';
    hint.textContent = auto
      ? '靠近自动拾取：' + s.nearLoot.label
      : '按 F 拾取：' + s.nearLoot.label;
    hint.classList.remove('hidden');
  } else {
    hint.classList.add('hidden');
  }

  const warn = $('zone-warn');
  if (s.inZoneDamage) warn.classList.remove('hidden');
  else warn.classList.add('hidden');

  const feedKey = game.killFeed.map(function (k) { return k.text; }).join('|');
  if (hudCache.feed !== feedKey) {
    hudCache.feed = feedKey;
    $('kill-feed').innerHTML = game.killFeed
      .map(function (k) {
        return '<div class="kill-item">' + k.text + '</div>';
      })
      .join('');
  }

  const scopeBtn = $('touch-scope');
  if (scopeBtn) {
    scopeBtn.classList.toggle('unavailable', !s.canScope);
    if (!s.canScope && pointer.right) {
      pointer.right = false;
      scopeBtn.classList.remove('active');
    }
  }
}

function setHudText(cacheKey, id, value) {
  if (hudCache[cacheKey] === value) return;
  hudCache[cacheKey] = value;
  const el = $(id);
  if (el) el.textContent = value;
}

function setHudWidth(cacheKey, id, value) {
  const rounded = Math.round(value * 10) / 10;
  if (hudCache[cacheKey] === rounded) return;
  hudCache[cacheKey] = rounded;
  const el = $(id);
  if (el) el.style.width = rounded + '%';
}

function loop(ts) {
  if (!game || !playing) {
    raf = 0;
    return;
  }
  if (game.paused) {
    last = ts;
    raf = 0;
    return;
  }
  raf = requestAnimationFrame(loop);

  const dt = Math.min(0.05, (ts - last) / 1000);
  last = ts;

  syncMouseToGame();
  game.update(dt);

  game.draw(ctx, { width: window.innerWidth, height: window.innerHeight });
  if (ts >= nextMinimapAt) {
    const ms = minimap ? minimap.width : 160;
    game.drawMinimap(mctx, ms);
    nextMinimapAt = ts + 100;
  }
  if (ts >= nextHudAt) {
    updateHud();
    nextHudAt = ts + 50;
  }
  updateCrosshair();

  if (game.ended) {
    playing = false;
    cancelAnimationFrame(raf);
    raf = 0;
    pointer.down = false;
    pointer.right = false;
    resetTouchControls();
    const finished = game;
    recordResult(finished, finished.getHudState());
    if (hud) hud.inert = true;
    setTimeout(function () {
      if (game === finished && finished.ended) showResult();
    }, 700);
  }
}

function bind(id, evt, fn) {
  const el = $(id);
  if (!el) return;
  el.addEventListener(evt, fn);
}

function copyShareLink() {
  const url = location.protocol === 'file:' ? 'https://hc-ui.github.io/battle-royale-lite/' :
    location.origin + location.pathname;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(function () {
      toast('链接已复制，发给朋友即可玩');
    }).catch(function () {
      prompt('复制此链接分享：', url);
    });
  } else {
    prompt('复制此链接分享：', url);
  }
}

function syncFullscreen() {
  const label = $('fullscreen-text');
  if (label) label.textContent = document.fullscreenElement || document.webkitFullscreenElement ? '退出全屏' : '全屏';
}

async function toggleFullscreen() {
  const root = document.documentElement;
  const exit = document.fullscreenElement || document.webkitFullscreenElement;
  const method = exit ? document.exitFullscreen || document.webkitExitFullscreen :
    root.requestFullscreen || root.webkitRequestFullscreen;
  if (!method) return toast('此浏览器不支持网页全屏，可尝试横屏游玩');
  try {
    await method.call(exit ? document : root);
    syncFullscreen();
  } catch (err) {
    toast('未能切换全屏，请检查浏览器设置');
  }
}

document.addEventListener('fullscreenchange', syncFullscreen);
document.addEventListener('webkitfullscreenchange', syncFullscreen);

bind('btn-start', 'click', requestMatch);
bind('btn-again', 'click', requestMatch);
bind('btn-menu', 'click', backToMenu);
bind('btn-pause', 'click', function () { if (game && !game.paused) togglePause(); });
bind('btn-resume', 'click', function () { if (game && game.paused) togglePause(); });
bind('btn-quit', 'click', backToMenu);
bind('btn-share', 'click', copyShareLink);
bind('btn-fullscreen', 'click', toggleFullscreen);

const muteBtn = $('btn-mute');
function syncMuteButton(muted) {
  if (!muteBtn) return;
  muteBtn.textContent = muted ? '音效：关' : '音效：开';
  muteBtn.setAttribute('aria-pressed', String(!muted));
}
function toggleMute() {
  if (typeof SFX === 'undefined') return;
  const muted = SFX.toggleMute();
  syncMuteButton(muted);
  saveStore({ muted: muted });
}
bind('btn-mute', 'click', toggleMute);

var diffBtns = document.querySelectorAll('.diff-btn');
for (let i = 0; i < diffBtns.length; i++) {
  diffBtns[i].addEventListener('click', function () {
    setDifficulty(this.getAttribute('data-diff'));
  });
}

window.addEventListener('resize', function () {
  syncInputModeClass();
  resize();
  if (game && (game.paused || game.ended)) {
    game.draw(ctx, { width: window.innerWidth, height: window.innerHeight });
    game.drawMinimap(mctx, minimap.width);
  }
});

window.addEventListener('mousemove', function (e) {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  updateCrosshair();
  if (game) syncMouseToGame();
});

window.addEventListener('mousedown', function (e) {
  if (typeof SFX !== 'undefined') SFX.unlock();
  if (e.target && e.target.closest && e.target.closest('button, summary')) return;
  if (!game || game.paused || game.ended || !playing) return;
  if (!menu.classList.contains('hidden')) return;
  if (!resultScreen.classList.contains('hidden')) return;
  if (!pauseScreen.classList.contains('hidden')) return;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  if (e.button === 0) pointer.down = true;
  if (e.button === 2) {
    e.preventDefault();
    pointer.right = true;
    if (game) game.mouse.right = true;
  }
  syncMouseToGame();
});

function releasePointerButton(button) {
  if (button === 0) {
    pointer.down = false;
    if (game) game.mouse.down = false;
  }
  if (button === 2) {
    pointer.right = false;
    if (game) game.mouse.right = false;
  }
}

window.addEventListener('mouseup', function (e) {
  releasePointerButton(e.button);
});

window.addEventListener('pointerup', function (e) {
  releasePointerButton(e.button);
});

window.addEventListener('pointercancel', function () {
  pointer.down = false;
  pointer.right = false;
  if (game) {
    game.mouse.down = false;
    game.mouse.right = false;
  }
});

function releaseInputs() {
  // Keyup and pointerup can go to a different tab or window.
  if (game) game.keys.clear();
  resetTouchControls();
}

window.addEventListener('blur', releaseInputs);

function isTouchMode() {
  const coarse = !!(window.matchMedia &&
    window.matchMedia('(hover: none) and (pointer: coarse)').matches);
  const compactTouch = (navigator.maxTouchPoints || 0) > 0 && window.innerWidth <= 900;
  return coarse || compactTouch;
}

function syncInputModeClass() {
  document.documentElement.classList.toggle('touch-ui', isTouchMode());
}

function resetTouchControls() {
  stickPointers.clear();
  pointer.down = false;
  pointer.right = false;
  if (game) {
    game.mouse.down = false;
    game.mouse.right = false;
    game.mobileMove.x = 0;
    game.mobileMove.y = 0;
    game.mobileMove.sprint = false;
  }
  const knobs = document.querySelectorAll('.stick-knob');
  for (let i = 0; i < knobs.length; i++) knobs[i].style.transform = 'translate(0, 0)';
  const scopeBtn = $('touch-scope');
  if (scopeBtn) scopeBtn.classList.remove('active');
}

function getStickVector(el, e) {
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const radius = Math.max(24, rect.width * 0.31);
  let x = (e.clientX - cx) / radius;
  let y = (e.clientY - cy) / radius;
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  const knob = el.querySelector('.stick-knob');
  if (knob) knob.style.transform = 'translate(' + (x * radius) + 'px,' + (y * radius) + 'px)';
  return { x: x, y: y, strength: Math.min(1, len) };
}

function bindTouchStick(id, onChange, onEnd) {
  const el = $(id);
  if (!el) return;

  function move(e) {
    if (e.pointerId !== stickPointers.get(el)) return;
    e.preventDefault();
    e.stopPropagation();
    onChange(getStickVector(el, e), e);
  }

  function end(e) {
    if (e.pointerId !== stickPointers.get(el)) return;
    e.preventDefault();
    e.stopPropagation();
    stickPointers.delete(el);
    const knob = el.querySelector('.stick-knob');
    if (knob) knob.style.transform = 'translate(0, 0)';
    onEnd(e);
  }

  el.addEventListener('pointerdown', function (e) {
    if (!playing || !game || game.paused || game.ended) return;
    e.preventDefault();
    e.stopPropagation();
    stickPointers.set(el, e.pointerId);
    if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
    if (typeof SFX !== 'undefined') SFX.unlock();
    onChange(getStickVector(el, e), e);
  });
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
}

bindTouchStick('move-stick', function (v) {
  if (!game) return;
  game.mobileMove.x = v.x;
  game.mobileMove.y = v.y;
  game.mobileMove.sprint = v.strength > 0.88;
}, function () {
  if (!game) return;
  game.mobileMove.x = 0;
  game.mobileMove.y = 0;
  game.mobileMove.sprint = false;
});

bindTouchStick('aim-stick', function (v) {
  if (!game) return;
  if (v.strength > 0.12) {
    const reach = Math.min(390, Math.max(190, Math.min(window.innerWidth, window.innerHeight) * 0.48));
    pointer.x = window.innerWidth / 2 + v.x * reach;
    pointer.y = window.innerHeight / 2 + v.y * reach;
  }
  pointer.down = true;
  syncMouseToGame();
  updateCrosshair();
}, function () {
  pointer.down = false;
  if (game) game.mouse.down = false;
});

function bindTouchAction(id, action) {
  const el = $(id);
  if (!el) return;
  el.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    e.stopPropagation();
    if (!playing || !game || game.paused || game.ended) return;
    if (typeof SFX !== 'undefined') SFX.unlock();
    action(el);
  });
}

bindTouchAction('touch-scope', function (el) {
  const w = game && game.player ? getActiveWeapon(game.player) : null;
  if (!canWeaponScope(w)) {
    toast('当前武器不支持开镜');
    return;
  }
  pointer.right = !pointer.right;
  el.classList.toggle('active', pointer.right);
  syncMouseToGame();
});
bindTouchAction('touch-reload', function () {
  game.onKeyDown('KeyR');
  game.onKeyUp('KeyR');
});
bindTouchAction('touch-medkit', function () {
  game.onKeyDown('KeyQ');
  game.onKeyUp('KeyQ');
});
bindTouchAction('touch-pickup', function () {
  game.onKeyDown('KeyF');
  game.onKeyUp('KeyF');
});

const weaponSlots = $('weapon-slots');
if (weaponSlots) {
  weaponSlots.addEventListener('mousedown', function (e) { e.stopPropagation(); });
  weaponSlots.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  weaponSlots.addEventListener('click', function (e) {
    const slot = e.target.closest ? e.target.closest('[data-slot]') : null;
    if (!slot || !game || game.paused || game.ended) return;
    const index = Number(slot.getAttribute('data-slot'));
    if (!Number.isFinite(index)) return;
    game.onKeyDown('Digit' + (index + 1));
    game.onKeyUp('Digit' + (index + 1));
    pointer.right = false;
    const scopeBtn = $('touch-scope');
    if (scopeBtn) scopeBtn.classList.remove('active');
    updateHud();
  });
}

document.addEventListener('visibilitychange', function () {
  if (!document.hidden) return;
  releaseInputs();
  if (playing && game && !game.paused && !game.ended) togglePause();
});

window.addEventListener('keydown', function (e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (e.repeat && (e.code === 'KeyM' || e.code === 'F11' || e.code === 'Escape')) {
    if (e.code === 'F11') e.preventDefault();
    return;
  }
  if (e.code === 'KeyM' && typeof SFX !== 'undefined') {
    toggleMute();
    return;
  }
  if (e.code === 'F11') {
    const root = document.documentElement;
    if (root.requestFullscreen || root.webkitRequestFullscreen) {
      e.preventDefault();
      toggleFullscreen();
    }
    return;
  }
  if (e.code === 'Escape') {
    if (resultScreen && !resultScreen.classList.contains('hidden')) return;
    if (menu && !menu.classList.contains('hidden')) return;
    togglePause();
    return;
  }
  if (!game) return;
  if (e.target && e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
  if (game.paused) {
    game.keys.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) {
      e.preventDefault();
    }
    return;
  }
  if (game.ended || !playing) return;
  game.onKeyDown(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) {
    e.preventDefault();
  }
});

window.addEventListener('keyup', function (e) {
  if (!game) return;
  game.onKeyUp(e.code);
});

window.addEventListener('contextmenu', function (e) {
  if (playing) e.preventDefault();
});

window.addEventListener('dragstart', function (e) {
  if (playing) e.preventDefault();
});

syncInputModeClass();
resize();
updateCrosshair();

const stored = loadStore();
if (stored.muted === true && typeof SFX !== 'undefined') {
  if (!SFX.isMuted()) SFX.toggleMute();
  syncMuteButton(true);
}
setDifficulty(stored.difficulty, false);
refreshBestScoreUI();
