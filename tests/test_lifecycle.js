const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const code = ['config.js', 'main.js'].map(file =>
  fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8')).join('\n');

function setup(initial = '{}', unavailable = false) {
  const handlers = new Map();
  const frames = new Map();
  let serial = 0;
  let raw = initial;
  const on = (event, fn) => handlers.set(event, fn);
  const viewport = { style: {}, getContext: () => ({ setTransform() {} }) };
  const control = id => ({ addEventListener(event, fn) { on(id + ':' + event, fn); }, focus() {} });
  const elements = {
    game: viewport, minimap: viewport, 'btn-pause': control('pause'), 'btn-resume': control('resume'),
  };
  const document = {
    hidden: false, documentElement: { classList: { toggle() {} } },
    getElementById: id => elements[id] || null, querySelectorAll: () => [], addEventListener: on,
  };
  const storage = {
    getItem() { if (unavailable) throw new Error('disabled'); return raw; },
    setItem(key, value) {
      assert.equal(key, 'br_lite_v1');
      if (unavailable) throw new Error('disabled');
      raw = value;
    },
  };
  const sandbox = vm.createContext({
    document, navigator: {}, localStorage: storage, performance: { now: () => 100 },
    window: { innerWidth: 1100, innerHeight: 700, addEventListener: on },
    requestAnimationFrame(fn) { frames.set(++serial, fn); return serial; },
    cancelAnimationFrame(id) { frames.delete(id); },
  });
  const run = src => vm.runInContext(src, sandbox);
  run(code);
  run('game = {keys:new Set(), mouse:{}, mobileMove:{}, ended:false, paused:false}; playing = true; raf = requestAnimationFrame(loop);');
  return { run, frames, document, emit: (event, data) => handlers.get(event)(data), stored: () => JSON.parse(raw) };
}

test('touch pause stops the frame loop; repeated resumes schedule only one frame', () => {
  const { frames, run, emit } = setup();
  for (let i = 0; i < 20; i++) {
    emit('pause:click');
    emit('pause:click');
    assert.equal(run('game.paused'), true);
    assert.equal(frames.size, 0);
    emit('resume:click');
    emit('resume:click');
    assert.equal(frames.size, 1);
    assert.equal(run('last'), 100);
  }
  run('backToMenu()');
  assert.equal(frames.size, 0);
  emit('resume:click');
  assert.equal(frames.size, 0);
});

test('holding Escape, tab switches, and in-flight callbacks cannot unpause the game', () => {
  const { frames, run, document, emit } = setup();
  const callback = [...frames.values()][0];
  emit('keydown', { code: 'Escape' });
  emit('keydown', { code: 'Escape', repeat: true });
  callback(250);
  assert.equal(frames.size, 0);
  document.hidden = true;
  emit('visibilitychange');
  assert.equal(run('game.paused'), true);
  document.hidden = false;
  emit('visibilitychange');
  assert.equal(frames.size, 0);
  emit('keydown', { code: 'Escape' });
  assert.equal(frames.size, 1);
});

test('a finished match is recorded once, retaining high scores and the last five results', () => {
  const { run, stored } = setup('{"bestKills":12,"wins":2,"muted":true,"difficulty":"hard"}');
  assert.equal(run('selectedDiff'), 'hard');
  run("recordResult(game, {rank: 1, result: 'win'})");
  assert.equal(stored().wins, 2);
  for (let i = 1; i <= 7; i++) {
    run('game = {ended:true, time:' + i + '.75}');
    run("recordResult(game, {rank:1, kills:3, result:'win'})");
    run("recordResult(game, {rank:1, kills:3, result:'win'})");
  }
  const data = stored();
  assert.equal(data.wins, 9);
  assert.equal(data.bestKills, 12);
  assert.equal(data.muted, true);
  assert.deepEqual(data.recent.map(r => r.seconds), [7, 6, 5, 4, 3]);
  assert.equal(data.recent[0].difficulty, 'hard');
});

test('invalid values in older storage are ignored and never used as DOM content', () => {
  for (const value of ['{', 'null', 'true', '[]', '0', '"x"', '{"difficulty":"__proto__"}',
    '{"difficulty":"constructor","recent":[null,{"difficulty":"bad"},{"difficulty":"easy","rank":99}]}']) {
    const { run } = setup(value);
    assert.equal(run('selectedDiff'), 'easy');
    assert.equal(run('recentResults(loadStore()).length'), 0);
  }
});

test('local stats continue for this session when storage is blocked', () => {
  const { run } = setup('{}', true);
  run("setDifficulty('easy'); game.ended = true; recordResult(game, {rank:3,kills:1,result:'loss'})");
  assert.equal(run('loadStore().bestKills'), 1);
  assert.equal(run('loadStore().recent[0].difficulty'), 'easy');
  assert.equal(run('loadStore().wins'), 0);
});

test('first run uses casual mode, but previously selected difficulty is respected', () => {
  assert.equal(setup().run('selectedDiff'), 'easy');
  for (const difficulty of ['easy', 'normal', 'hard']) {
    const { run, stored } = setup(JSON.stringify({ difficulty, wins: 5 }));
    assert.equal(run('selectedDiff'), difficulty);
    assert.deepEqual(stored(), { difficulty, wins: 5 });
  }
});
