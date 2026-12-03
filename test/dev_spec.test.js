'use strict';
// 사양 업그레이드(2026-12-03 템포 설계서 「작업 환경 → 사양 업그레이드로 변경」): 단계 → 화면 효과(DOM 없음, src/desktop/spec.js)
//   CRT · 화면 크기 · 그림 끊김(프레임 · 멈칫) · 창 연출. 보이는 것만 바뀌고 게임 계산은 그대로.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Spec = G.Spec, Dev = G.Dev;
const N = 9, WIDE = [1280, 800], NARROW = [390, 844];

test('spec_stages_are_hardware_alternating_monitor_and_parts', () => {
  assert.deepStrictEqual([...Dev.ENV_STAGES], ['old', 'lcd', 'ram', 'cpu', 'gpu', 'wide', 'ssd', 'ram2', 'top']);
  assert.strictEqual(Spec.LOOKS.length, N);
  // 모니터 단계(1 · 5 · 8)는 화면이 바뀌고, 사양 단계는 화면 그대로 — 첫 업그레이드 = LCD(약 10분에 CRT와 작별)
  assert.deepStrictEqual([...Spec.LOOKS.map(l => l.screen)], ['crt', 'lcd', 'lcd', 'lcd', 'lcd', 'wide', 'wide', 'wide', 'full']);
  assert.deepStrictEqual([...Spec.LOOKS.map(l => !!l.crt)], [true, false, false, false, false, false, false, false, false]);
  assert.deepStrictEqual([...Spec.MONITOR], [false, true, false, false, false, true, false, false, true]);
});

test('spec_parts_table_changes_the_upgraded_part', () => {
  // 내 PC 패널: 단계마다 바뀐 부품이 있다 — 모니터 단계는 모니터, 메모리는 램, 그래픽카드는 그래픽, 저장 장치는 저장
  assert.strictEqual(Spec.PARTS.length, N);
  const want = { lcd: 'mon', ram: 'ram', cpu: 'cpu', gpu: 'gpu', wide: 'mon', ssd: 'disk', ram2: 'ram', top: 'mon' };
  for (let s = 1; s < N; s++) {
    const k = want[Dev.ENV_STAGES[s]];
    assert.notStrictEqual(Spec.PARTS[s][k], Spec.PARTS[s - 1][k], Dev.ENV_STAGES[s] + ' changes ' + k);
  }
  for (const lang of ['ko', 'en', 'zh']) {
    for (const k of Spec.PART_KEYS) assert.ok(G.LANG[lang]['dev.spec.' + k], lang + ' part ' + k);
    for (const p of Spec.PARTS) for (const k of ['gpu', 'cpu']) assert.ok(G.LANG[lang]['dev.spec.' + k + '.' + p[k]], lang + ' ' + k + ' ' + p[k]);
  }
});

test('spec_frame_grows_at_monitor_upgrades_on_wide_screens', () => {
  const area = s => { const f = Spec.frame(s, ...WIDE, false); return f.w * f.h; };
  for (let s = 1; s < N; s++) {
    if (Spec.MONITOR[s]) assert.ok(area(s) > area(s - 1) * 1.15, 'monitor upgrade ' + s + ' grows the screen clearly');
    else assert.strictEqual(area(s), area(s - 1), 'parts upgrade ' + s + ' keeps the size');
  }
  const f0 = Spec.frame(0, ...WIDE, false);
  assert.strictEqual(f0.full, false);
  assert.ok(f0.w <= WIDE[0] * 0.75 && f0.h <= WIDE[1] * 0.85, 'start is clearly small ' + JSON.stringify(P(f0)));
  assert.ok(Math.abs(f0.w / f0.h - 4 / 3) < 0.02, 'CRT is 4:3');
  assert.strictEqual(f0.x, Math.round((WIDE[0] - f0.w) / 2), 'centred');
  assert.strictEqual(f0.y, Math.round((WIDE[1] - f0.h) / 2));
  assert.deepStrictEqual(P(Spec.frame(8, ...WIDE, false)), { x: 0, y: 0, w: WIDE[0], h: WIDE[1], full: true });
  // 더 큰 화면도 같은 비율
  const big = Spec.frame(0, 1920, 1080, false);
  assert.ok(big.w > f0.w && big.w + big.x * 2 === 1920);
});

test('spec_narrow_or_off_keeps_full_size', () => {
  for (let s = 0; s < N; s++) {
    assert.strictEqual(Spec.frame(s, ...NARROW, false).full, true, 'phone stage ' + s);
    assert.strictEqual(Spec.frame(s, 1024, 700, false).full, true, 'small laptop stage ' + s);
    assert.strictEqual(Spec.frame(s, ...WIDE, true).full, true, 'effects off stage ' + s);
  }
  // 휴대폰도 CRT · 끊김은 그대로(크기만 그대로)
  assert.strictEqual(Spec.look(0, false).crt, true);
});

test('spec_lag_drops_each_parts_step', () => {
  const L = Spec.LOOKS;
  // 프레임 제한(fps, 0 = 제한 없음): 오를 뿐 내려가지 않는다. CPU(3)에서 30, 그래픽카드(4)부터 제한 없음
  const eff = f => (f === 0 ? Infinity : f);
  for (let s = 1; s < N; s++) {
    assert.ok(eff(L[s].fps) >= eff(L[s - 1].fps), 'fps ' + s);
    assert.ok(eff(L[s].drag) >= eff(L[s - 1].drag), 'drag ' + s);
    assert.ok(eff(L[s].steps) >= eff(L[s - 1].steps), 'css steps ' + s);
    assert.ok(L[s].label >= L[s - 1].label, 'fps label ' + s);
  }
  assert.ok(L[0].fps > 0 && L[0].fps <= 12, 'start draws at a low frame rate');
  assert.ok(L[2].fps > L[1].fps, 'RAM helps');
  assert.ok(L[3].fps >= 30 && L[3].steps === 0, 'CPU: lag mostly gone');
  assert.strictEqual(L[4].fps, 0, 'graphics card: no frame cap');
  assert.ok(L[4].drag > 0 && L[6].drag === 0, 'windows snap at SSD');
  // 멈칫: 시작(과 LCD만 바꾼 단계)이 가장 잦고 길다 → 램이 절반 → 그래픽카드부터 없음
  assert.ok(L[1].freeze && L[2].freeze);
  assert.deepStrictEqual(L[1].freeze, L[0].freeze, 'LCD alone does not fix lag');
  assert.ok(L[2].freeze.min >= L[1].freeze.min * 2 && L[2].freeze.ms <= L[1].freeze.ms / 2 + 1, 'RAM halves freezes');
  assert.ok(L[0].freeze.ms <= 400, 'freezes stay short');
  for (let s = 3; s < N; s++) assert.strictEqual(L[s].freeze, null, 'no freezes from stage ' + s);
  // 창 연출: 끝 세 단계가 화려하다
  assert.deepStrictEqual([...L.map(l => l.fx)], [0, 0, 0, 0, 1, 1, 2, 2, 3]);
});

test('spec_off_turns_every_effect_off', () => {
  for (let s = 0; s < N; s++) {
    const l = Spec.look(s, true);
    assert.strictEqual(l.crt, false); assert.strictEqual(l.screen, 'full');
    assert.strictEqual(l.fps, 0); assert.strictEqual(l.drag, 0); assert.strictEqual(l.steps, 0);
    assert.strictEqual(l.freeze, null); assert.strictEqual(l.label, 0, 'no fake fps meter');
    assert.strictEqual(l.fx, Spec.LOOKS[s].fx, 'the nice parts stay');
  }
  // 깨진 단계는 0 ~ 8 안으로
  assert.strictEqual(Spec.look(-3, false).screen, 'crt');
  assert.strictEqual(Spec.look(99, false).screen, 'full');
  assert.strictEqual(Spec.look(NaN, false).screen, 'crt');
  // look은 표를 바꾸지 않는다
  Spec.look(0, true);
  assert.strictEqual(Spec.LOOKS[0].crt, true);
});

test('spec_frame_skipping', () => {
  assert.strictEqual(Spec.drawOk(0, 5, 0), true, 'no cap → every frame');
  assert.strictEqual(Spec.drawOk(1000, 1050, 10), false, '10 fps: 50 ms is too soon');
  assert.strictEqual(Spec.drawOk(1000, 1100, 10), true, '10 fps: 100 ms is fine');
  assert.strictEqual(Spec.drawOk(1000, 1099.6, 10), true, 'half-ms slack for rAF jitter');
  assert.strictEqual(Spec.drawOk(undefined, 3, 10), true, 'first frame draws');
  // 60프레임을 흉내 내면 10fps에서 약 10번만 그린다
  let last, n = 0;
  for (let t = 0; t < 1000; t += 1000 / 60) if (Spec.drawOk(last, t, 10)) { last = t; n++; }
  assert.ok(n >= 9 && n <= 11, 'drew ' + n);
});

test('spec_freeze_schedule', () => {
  const l0 = Spec.look(0, false);
  const a = Spec.nextFreeze(1000, l0, 0), b = Spec.nextFreeze(1000, l0, 1);
  assert.strictEqual(a.at, 1000 + l0.freeze.min);
  assert.strictEqual(b.at, 1000 + l0.freeze.max);
  assert.strictEqual(a.until - a.at, l0.freeze.ms);
  assert.deepStrictEqual(P(Spec.nextFreeze(1000, l0, 0.5)), P(Spec.nextFreeze(1000, l0, 0.5)), 'same r → same plan');
  assert.strictEqual(Spec.nextFreeze(1000, Spec.look(3, false), 0.5), null);
  assert.strictEqual(Spec.nextFreeze(1000, Spec.look(0, true), 0.5), null, 'effects off');
  assert.strictEqual(Spec.frozen(a, a.at - 1), false);
  assert.strictEqual(Spec.frozen(a, a.at), true);
  assert.strictEqual(Spec.frozen(a, a.until), false);
  assert.strictEqual(Spec.frozen(null, 5), false);
  // 1시간 동안 멈춘 시간은 3% 아래
  let t = 0, frozen = 0;
  for (let i = 0; t < 3600000; i++) { const f = Spec.nextFreeze(t, l0, (i * 0.37) % 1); frozen += f.until - f.at; t = f.until; }
  assert.ok(frozen / 3600000 < 0.03, 'frozen ' + frozen);
});

test('spec_text_names_and_effects', () => {
  const nodeNames = lang => new Set(Object.keys(G.LANG[lang]).filter(k => /^dev\.ns?\./.test(k) && !/\.(d|h)$/.test(k)).map(k => G.LANG[lang][k]));
  for (const lang of ['ko', 'en', 'zh']) {
    const L = G.LANG[lang], nodes = nodeNames(lang);
    for (const s of Dev.ENV_STAGES) assert.ok(L['dev.env.' + s], lang + ' stage ' + s);
    for (const e of Dev.ENV) {
      assert.ok(L['dev.env.' + e.id] && L['dev.env.' + e.id + '.h'], lang + ' ' + e.id);
      if (lang !== 'zh') assert.ok(!nodes.has(L['dev.env.' + e.id]), lang + ' not a workshop node name: ' + L['dev.env.' + e.id]);
    }
    assert.ok(L['set.fxOff'], lang + ' settings toggle');
  }
  // 업그레이드 한 줄: 모니터면 화면, 사양이면 끊김
  for (const e of Dev.ENV.filter(x => x.big)) {
    const s = Dev.ENV_STAGES.indexOf(e.id), h = G.LANG.ko['dev.env.' + e.id + '.h'];
    assert.ok(s > 0, e.id);
    assert.ok(Spec.MONITOR[s] ? /화면/.test(h) : /끊김|멈칫|창/.test(h), e.id + ': ' + h);
  }
  // 옛 방 · 사무실 · 스튜디오 · 바닷가 · 사옥 문구는 버렸다
  const all = Object.keys(G.LANG.ko).filter(k => k.startsWith('dev.env.')).map(k => G.LANG.ko[k]).join(' ');
  for (const w of ['사무실', '스튜디오', '바닷가', '사옥', '워케이션']) assert.ok(!all.includes(w), 'dropped: ' + w);
});

test('spec_settings_toggle_saved_and_sanitized', () => {
  assert.strictEqual(G.Save.defaultSettings().fxOff, false);
  const w = G.Save.newWorld(1, Date.now());
  w.settings.fxOff = true;
  assert.strictEqual(G.Save.deserialize(G.Save.serialize(w)).settings.fxOff, true);
  for (const bad of ['yes', 1, null, {}]) {
    const o = JSON.parse(G.Save.serialize(w)); o.settings.fxOff = bad;
    assert.strictEqual(G.Save.deserialize(JSON.stringify(o)).settings.fxOff, false, 'bad ' + JSON.stringify(bad));
  }
  const o = JSON.parse(G.Save.serialize(w)); delete o.settings.fxOff;
  assert.strictEqual(G.Save.deserialize(JSON.stringify(o)).settings.fxOff, false, 'old save');
});

test('spec_sim_is_independent_of_the_visual_stage', () => {
  // 같은 시드 두 세계: 하나는 사양 끝(화면 효과 끔), 하나는 시작 단계. 같은 시간을 돌리면 게임 상태가 똑같다(env 걸음 · 본 것 빼고)
  const NOW = new Date(2026, 11, 3, 12).getTime();
  const mk = () => { const w = G.Save.newWorld(5, NOW); w.dev = Dev.newState(); w.dev.money = 5000; w.dev.users = 800; return w; };
  const a = mk(), b = mk();
  b.dev.env = Dev.ENV.length; b.settings.fxOff = true;
  let now = NOW;
  for (let i = 0; i < 240; i++) {
    G.Clock.step(a, 1000, now); G.Clock.step(b, 1000, now);
    G.Dev.tick(a, 1, now, true); G.Dev.tick(b, 1, now, true);
    // 화면 쪽 계산을 아무리 불러도 세계는 그대로
    Spec.look(Dev.envStage(a.dev), a.settings.fxOff); Spec.frame(Dev.envStage(b.dev), 1280, 800, true);
    now += 1000;
  }
  const strip = w => { const o = JSON.parse(G.Save.serialize(w)); delete o.savedAt; delete o.settings; delete o.dev.env; delete o.dev.nov; return o; };
  assert.deepStrictEqual(strip(a), strip(b));
  // 계산 파일은 화면 효과를 읽지 않는다
  for (const f of ['src/core/clock.js', 'src/dev/dev.js', 'src/dev/econ.js', 'src/dev/story.js', 'src/dev/patch.js', 'src/dev/env.js', 'src/fantasy/battle.js', 'src/fantasy/sim.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(!/G\.Spec|G\.Lag|fxOff/.test(src), f + ' reads visual effects');
  }
});

test('spec_css_effects_exist', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'desktop.css'), 'utf8');
  for (const sel of ['#desktop.crt-on .crt', '#desktop.lag-freeze', '#desktop.lag-steps', 'body.framed', '.win.win-in', '#desktop.crt-off .crt'])
    assert.ok(css.includes(sel), sel);
  for (let i = 0; i < N; i++) assert.ok(css.includes('#desktop.env-' + i), 'env-' + i);
  for (const th of ['tile', 'dock']) assert.ok(new RegExp('#desktop\\.theme-' + th + '\\.env-0 \\.(taskbar|menubar)').test(css), th + ' old-PC bars');
  // 옛 방 단계 그림(바닷가 · 밤 도시)은 지웠다
  assert.ok(!/바닷가|사옥|스튜디오/.test(css));
});
