const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');

function inputHarness() {
  const handlers = new Map();
  const stick = new Map();
  const viewport = {
    getContext: () => ({ setTransform() {} }),
    style: {},
  };
  const document = {
    hidden: false,
    documentElement: { classList: { toggle() {} } },
    getElementById(id) {
      if (id === 'game' || id === 'minimap') return viewport;
      if (id === 'move-stick') return {
        addEventListener: (type, fn) => stick.set(type, fn),
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
        querySelector: () => null,
      };
      return null;
    },
    querySelectorAll: () => [],
    addEventListener: (type, fn) => handlers.set(type, fn),
  };
  const game = {
    keys: new Set(['KeyW', 'ShiftLeft']), mouse: { down: true, right: true },
    mobileMove: { x: 0, y: 0, sprint: false }, paused: false, ended: false,
  };
  const sandbox = vm.createContext({
    window: { innerWidth: 800, innerHeight: 600, addEventListener: document.addEventListener },
    document, navigator: {}, applyDifficulty() {}, DIFFICULTY_PRESETS: {}, fixture: game,
  });
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'main.js'), 'utf8'), sandbox);
  vm.runInContext('game = fixture; playing = true;', sandbox);
  return { handlers, stick, document, game };
}

test('losing focus resets keyboard, pointer and active touch drags', () => {
  const { handlers, stick, game } = inputHarness();
  const event = { pointerId: 42, clientX: 90, clientY: 50, preventDefault() {}, stopPropagation() {} };
  stick.get('pointerdown')(event);
  assert.equal(game.mobileMove.x, 1);
  handlers.get('blur')();
  assert.equal(game.keys.size, 0);
  assert.equal(game.mouse.down || game.mouse.right, false);
  stick.get('pointermove')(event);
  assert.deepEqual(game.mobileMove, { x: 0, y: 0, sprint: false });
});

test('hiding the tab releases held keys even if manually paused', () => {
  const { document, handlers, game } = inputHarness();
  document.hidden = true;
  handlers.get('visibilitychange')();
  assert.equal(game.paused, true);
  assert.equal(game.keys.size, 0);
  game.keys.add('KeyA');
  handlers.get('visibilitychange')();
  assert.equal(game.paused, true);
  assert.equal(game.keys.size, 0);
});

test('paused matches still record held movement keys', () => {
  const src = fs.readFileSync(path.join(root, 'js', 'main.js'), 'utf8');
  assert.match(src, /if \(game\.paused\) \{/);
  assert.match(src, /game\.keys\.add\(e\.code\)/);
  assert.doesNotMatch(
    src,
    /if \(!game \|\| game\.paused\) return;\s*game\.onKeyDown/
  );
});

test('match request paints overlay before constructing Game', () => {
  const src = fs.readFileSync(path.join(root, 'js', 'main.js'), 'utf8');
  assert.match(src, /function requestMatch\(/);
  assert.match(src, /match-overlay/);
  assert.match(src, /matchLock/);
  assert.ok(src.indexOf('function requestMatch') < src.indexOf("bind('btn-start'"));
  assert.match(src, /bind\('btn-start', 'click', requestMatch\)/);
  assert.match(src, /updateHud\(\);/);
});

test('pointer release is handled on pointerup as well as mouseup', () => {
  const src = fs.readFileSync(path.join(root, 'js', 'main.js'), 'utf8');
  assert.match(src, /function releasePointerButton/);
  assert.match(src, /addEventListener\('pointerup'/);
  assert.match(src, /pointer\.right = false/);
});

test('html template includes the matchmaking overlay', () => {
  const src = fs.readFileSync(path.join(root, '_build_single.js'), 'utf8');
  assert.match(src, /id="match-overlay"/);
  assert.match(src, /正在生成地图/);
});

test('game loop stops when the match is not playing', () => {
  const src = fs.readFileSync(path.join(root, 'js', 'main.js'), 'utf8');
  assert.match(src, /if \(!game \|\| !playing\) \{\s*raf = 0;/);
  assert.match(src, /if \(game\.paused\) \{\s*last = ts;/);
});

test('weapon slots receive clicks through the bottom HUD', () => {
  const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
  assert.match(css, /#bottom-hud\s*\{[^}]*pointer-events:\s*none/);
  assert.match(css, /#weapon-slots\s*\{[^}]*pointer-events:\s*auto/);
  assert.match(css, /\.slot\[data-slot\]\s*\{[^}]*pointer-events:\s*auto/);
});
