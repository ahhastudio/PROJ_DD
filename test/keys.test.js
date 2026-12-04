'use strict';
// 타건음(G.Keys): 축 10종 · 조리법이 서로 다름 · 값이 멀쩡한 범위 · 언어 키 · 오디오 없이 조용히 넘어감
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, ORDER } = require('./helpers');
const G = loadAll(), K = G.Keys;
const IDS = ['membrane', 'red', 'black', 'brown', 'blue', 'white', 'silent', 'ec', 'thock', 'typewriter'];

test('축 10종이 열리는 순서대로 있다', () => {
  assert.deepStrictEqual([...K.SWITCHES], IDS);
});

test('조리법 값이 멀쩡한 범위(세기 ≤ 1, 길이 < 0.4초, 주파수 가청)', () => {
  for (const id of IDS) for (const ch of ['a', 'Q', ';', ' ', 'Space', 'Enter', '\n', undefined]) for (const seed of [1, 2, 99, 123456]) {
    const r = K.params(id, seed, ch);
    assert.strictEqual(r.id, id);
    assert.ok(r.parts.length >= 4, id + ' too few parts');
    const ding = r.parts.some(p => p.role === 'ding');
    assert.ok(r.dur > 0.03 && r.dur < (ding ? 1.2 : 0.4), id + ' dur ' + r.dur);
    for (const p of r.parts) {
      assert.ok(p.g > 0 && p.g <= 1, id + ' gain ' + p.g);
      assert.ok(p.t >= 0 && p.t < 0.3, id + ' t ' + p.t);
      assert.ok(p.d > 0 && p.d < (p.role === 'ding' ? 1.0 : 0.4), id + ' decay ' + p.d);
      assert.ok(p.f >= 40 && p.f <= 16000, id + ' freq ' + p.f);
      assert.ok(p.k === 'noise' || p.k === 'osc');
      for (const v of [p.g, p.t, p.d, p.f, p.a]) assert.ok(Number.isFinite(v));
    }
  }
});

test('조리법이 축마다 다르다(울림 높이 · 바닥 세기 · 걸림/클릭)', () => {
  const sig = id => {
    const r = K.params(id, 7, 'a'), body = r.parts.find(p => p.role === 'body'), bot = r.parts.find(p => p.role === 'bottom');
    return [Math.round(body.f / 10), bot.ft, Math.round(bot.f / 10), r.parts.map(p => p.role).join(',')].join('|');
  };
  const seen = new Set(IDS.map(sig));
  assert.strictEqual(seen.size, IDS.length);
  const roles = id => new Set(K.params(id, 7, 'a').parts.map(p => p.role));
  for (const id of ['blue', 'white', 'typewriter']) assert.ok(roles(id).has('click'), id + ' should click');
  for (const id of ['membrane', 'red', 'black', 'silent', 'ec', 'thock']) assert.ok(!roles(id).has('click'), id + ' should not click');
  assert.ok(roles('brown').has('pre'), 'brown has tactile bump');
  for (const id of IDS) assert.ok(roles(id).has('release'), id + ' has upstroke');
});

test('저소음은 다른 축보다 확실히 작다', () => {
  // 에너지 근사: Σ 세기² × 감쇠(여러 씨앗 평균). 실제 렌더 측정은 tools/sound_lab.html 「측정」
  const energy = id => [1, 2, 3, 4, 5, 6].reduce((s, seed) => s + K.params(id, seed, 'a').parts.reduce((e, p) => e + p.g * p.g * p.d, 0), 0) / 6;
  for (const id of IDS) if (id !== 'silent') assert.ok(energy('silent') < energy(id) * 0.7, 'silent vs ' + id);
});

test('누를 때마다 조금씩 다르고, 같은 씨앗이면 같다', () => {
  assert.deepStrictEqual(K.params('red', 5, 'a'), K.params('red', 5, 'a'));
  const a = K.params('red', 5, 'a').parts, b = K.params('red', 6, 'a').parts;
  assert.notDeepStrictEqual(a.map(p => p.f), b.map(p => p.f));
  // 흔들림은 작게: 같은 역할의 주파수 차이 < 15%
  for (let i = 0; i < a.length; i++) if (a[i].role === b[i].role) assert.ok(Math.abs(a[i].f / b[i].f - 1) < 0.15);
});

test('스페이스 · 엔터는 스태빌 키: 더 낮고, 윤활 커스텀 · 무접점 말고는 덜걱', () => {
  for (const id of IDS) {
    const n = K.params(id, 11, 'a'), s = K.params(id, 11, 'Space'), e = K.params(id, 11, 'Enter');
    assert.ok(s.stab && e.stab && !n.stab);
    const bf = r => r.parts.find(p => p.role === 'body').f;
    assert.ok(bf(s) < bf(n), id + ' space deeper');
    const rattle = r => r.parts.some(p => p.role === 'rattle');
    if (id === 'thock' || id === 'ec') assert.ok(!rattle(s), id + ' no rattle');
    else assert.ok(rattle(s), id + ' rattles');
  }
  assert.deepStrictEqual(K.params('blue', 4, ' '), K.params('blue', 4, 'Space'));
});

test('타자기만 엔터에 「땡」', () => {
  for (const id of IDS) {
    const has = K.params(id, 2, 'Enter').parts.some(p => p.role === 'ding');
    assert.strictEqual(has, id === 'typewriter', id);
    assert.ok(!K.params(id, 2, 'a').parts.some(p => p.role === 'ding'));
  }
});

test('빽빽한 연타 줄임(duck)은 세기만 낮춘다', () => {
  const a = K.params('black', 9, 'a'), b = K.params('black', 9, 'a', { duck: 0.6 });
  assert.ok(Math.max(...b.parts.map(p => p.g)) < Math.max(...a.parts.map(p => p.g)));
  assert.deepStrictEqual(a.parts.map(p => p.f), b.parts.map(p => p.f));
});

test('setSwitch · current · info, 오디오 없으면 press는 조용히 false', () => {
  assert.strictEqual(K.current(), 'membrane');
  assert.strictEqual(K.setSwitch('nope'), false);
  assert.strictEqual(K.setSwitch('ec'), true);
  assert.strictEqual(K.current(), 'ec');
  G.world = { settings: { sound: true, volume: 0.5, keySwitch: 'thock' } };
  assert.strictEqual(K.current(), 'thock');
  K.setSwitch('blue');
  assert.strictEqual(G.world.settings.keySwitch, 'blue');
  G.world.settings.keySwitch = 'win95';
  assert.strictEqual(K.current(), 'blue');
  delete G.world;
  assert.deepStrictEqual({ ...K.info('ec') }, { nameKey: 'keys.sw.ec', soundKey: 'keys.snd.ec' });
  assert.strictEqual(K.press('a'), false);
  assert.strictEqual(K.unlocked(), false);
  assert.ok(K.rate.maxVoices <= 12 && K.rate.minGap > 0);
});

test('축 이름 · 소리 설명이 세 언어에 있다(zh = en)', () => {
  for (const id of IDS) for (const k of Object.values(K.info(id))) {
    for (const l of ['ko', 'en', 'zh']) assert.ok(G.LANG[l][k], l + ' lacks ' + k);
    assert.strictEqual(G.LANG.zh[k], G.LANG.en[k]);
  }
});

test('index.html · 시험 순서에 keys.js, 효과음은 옛 선협 소리 없이 합성만', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.indexOf('src/core/sfx.js') < html.indexOf('src/core/keys.js'));
  assert.ok(ORDER.includes('src/core/keys.js'));
  const sfx = fs.readFileSync(path.join(root, 'src/core/sfx.js'), 'utf8');
  assert.ok(!/fetch\(|\.mp3|PENTA|gong|pluck/.test(sfx), 'no files / old guqin timbres');
  for (const n of ['click', 'buy', 'coin', 'minor', 'unlock', 'ach', 'event', 'break_ok', 'break_fail', 'thunder', 'glitch', 'slash', 'env', 'big'])
    assert.ok(new RegExp('\\b' + n + ': \\(t, o').test(sfx), 'sfx lacks ' + n);
  assert.ok(fs.existsSync(path.join(root, 'tools/sound_lab.html')));
});
