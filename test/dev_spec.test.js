'use strict';
// 사양 업그레이드(2026-12-03 템포 설계서 「작업 환경 → 사양 업그레이드로 변경」): 단계 → 화면 연출(DOM 없음, src/desktop/spec.js)
//   화면 크기 · 창 연출 · 가짜 FPS 표시. 보이는 것만 바뀌고 게임 계산은 그대로.
//   2026-12-04: CRT · 프레임 제한 · 멈칫은 모든 단계에서 뺐다(PC가 핸드폰보다 나쁘면 안 된다). 핸드폰은 처음부터 최상(Spec.phoneFx).
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Spec = G.Spec, Dev = G.Dev;
const N = 9, WIDE = [1280, 800], NARROW = [390, 844];

test('spec_stages_are_hardware_alternating_monitor_and_parts', () => {
  assert.deepStrictEqual([...Dev.ENV_STAGES], ['old', 'lcd', 'ram', 'cpu', 'gpu', 'wide', 'ssd', 'ram2', 'top']);
  assert.strictEqual(Spec.LOOKS.length, N);
  // 모니터 단계(1 · 5 · 8)는 화면이 바뀌고, 사양 단계는 화면 그대로 — 첫 업그레이드 = 와이드 LCD(작은 4:3 모니터와 작별)
  assert.deepStrictEqual([...Spec.LOOKS.map(l => l.screen)], ['small', 'lcd', 'lcd', 'lcd', 'lcd', 'wide', 'wide', 'wide', 'full']);
  assert.deepStrictEqual([...Spec.MONITOR], [false, true, false, false, false, true, false, false, true]);
});

test('spec_no_stage_degrades_the_pc', () => {
  // CRT · 프레임 제한 · 멈칫 · CSS 계단 칸은 표에 아예 없다(실제 그림은 늘 requestAnimationFrame 그대로)
  for (let s = 0; s < N; s++) {
    const l = Spec.look(s, false);
    for (const k of ['crt', 'fps', 'drag', 'steps', 'freeze']) assert.ok(!(k in l), 'stage ' + s + ' has no ' + k);
  }
  for (const k of ['drawOk', 'nextFreeze', 'frozen']) assert.strictEqual(Spec[k], undefined, 'no ' + k);
  assert.strictEqual(G.Lag, undefined, 'lag.js is gone');
});

test('spec_parts_table_changes_the_upgraded_part', () => {
  // 내 PC 패널: 단계마다 바뀐 부품이 있다 — 모니터 단계는 모니터, 메모리는 램, 그래픽카드는 그래픽, 저장 장치는 저장
  assert.strictEqual(Spec.PARTS.length, N);
  const want = { lcd: 'mon', ram: 'ram', cpu: 'cpu', gpu: 'gpu', wide: 'mon', ssd: 'disk', ram2: 'ram', top: 'mon' };
  for (let s = 1; s < N; s++) {
    const k = want[Dev.ENV_STAGES[s]];
    assert.notStrictEqual(Spec.PARTS[s][k], Spec.PARTS[s - 1][k], Dev.ENV_STAGES[s] + ' changes ' + k);
  }
  assert.ok(!Spec.PARTS.some(p => /CRT/.test(p.mon)), 'no CRT part');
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
  assert.ok(Math.abs(f0.w / f0.h - 4 / 3) < 0.02, 'small old monitor is 4:3');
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
});

test('spec_fps_label_and_fx_only_get_nicer', () => {
  const L = Spec.LOOKS;
  // 가짜 FPS 표시(주사율 맛): 처음부터 60, 오를 뿐 내려가지 않는다 — 60 → 75 → 144 → 240
  assert.strictEqual(L[0].label, 60, 'starts at a normal refresh rate');
  for (let s = 1; s < N; s++) assert.ok(L[s].label >= L[s - 1].label, 'fps label ' + s);
  for (const v of [60, 75, 144, 240]) assert.ok(L.some(l => l.label === v), 'label ' + v);
  assert.strictEqual(L[N - 1].label, 240);
  for (let s = 0; s < N; s++) assert.notStrictEqual(Spec.chip(s, false).cls, 'lo', 'chip never looks laggy at ' + s);
  // 창 연출: 끝 세 단계가 화려하다
  assert.deepStrictEqual([...L.map(l => l.fx)], [0, 0, 0, 0, 1, 1, 2, 2, 3]);
});

test('spec_off_turns_every_effect_off', () => {
  for (let s = 0; s < N; s++) {
    const l = Spec.look(s, true);
    assert.strictEqual(l.screen, 'full');
    assert.strictEqual(l.label, 0, 'no fake fps meter');
    assert.strictEqual(l.fx, Spec.LOOKS[s].fx, 'the nice parts stay');
  }
  // 깨진 단계는 0 ~ 8 안으로
  assert.strictEqual(Spec.look(-3, false).screen, 'small');
  assert.strictEqual(Spec.look(99, false).screen, 'full');
  assert.strictEqual(Spec.look(NaN, false).screen, 'small');
  // look은 표를 바꾸지 않는다
  Spec.look(0, true);
  assert.strictEqual(Spec.LOOKS[0].screen, 'small');
});

test('spec_phone_fx_is_full_in_desk_mode_regardless_of_stage', () => {
  // 책상 장면: 핸드폰은 PC와 다른 기기 → PC 단계와 상관없이 최상
  for (let s = 0; s < N; s++) assert.strictEqual(Spec.phoneFx(true, Spec.look(s).fx, false), Spec.FX_MAX, 'desk stage ' + s);
  assert.strictEqual(Spec.phoneFx(true, undefined, false), Spec.FX_MAX);
});

test('spec_phone_fx_follows_the_pc_stage_in_nodesk_mode', () => {
  // ?nodesk: 방치 용사단이 PC 창이라 PC 단계 fx를 따른다(옛 동작)
  for (let s = 0; s < N; s++) assert.strictEqual(Spec.phoneFx(false, Spec.look(s).fx, false), Spec.LOOKS[s].fx, 'nodesk stage ' + s);
  assert.strictEqual(Spec.phoneFx(false, 9, false), Spec.FX_MAX, 'clamped');
  assert.strictEqual(Spec.phoneFx(false, -2, false), 0, 'clamped');
  assert.strictEqual(Spec.phoneFx(false, NaN, false), Spec.FX_MAX, 'unknown → full');
});

test('spec_phone_fx_respects_reduced_motion_and_fx_off', () => {
  // 움직임 줄이기 · 「화면 효과 끄기」는 사용자 선택 → 책상 장면 · ?nodesk 어디서든 0
  for (const desk of [true, false]) for (let s = 0; s < N; s++) assert.strictEqual(Spec.phoneFx(desk, Spec.look(s).fx, true), 0, desk + ' ' + s);
});

test('desk_phone_fx_helper_routes_through_spec', () => {
  // G.Desk.phoneFx: 책상이 안 떠 있고 바탕화면도 없으면(봇 · 시험) 최상, 움직임 줄이기 없음
  const D = G.Desk;
  assert.strictEqual(typeof D.phoneFx, 'function');
  assert.strictEqual(D.isPhone(), false);
  assert.strictEqual(D.phoneFx(), Spec.FX_MAX);
  // 책상 장면처럼 켜면 PC 단계 0이어도 최상, 끄고 바탕화면 단계 0이면 PC를 따른다
  const hadDesktop = 'Desktop' in G;
  if (!hadDesktop) G.Desktop = {};
  const was = { on: D.on, el: G.Desktop.el, shown: G.Desktop.specShown, fxOff: G.Desktop.fxOff };
  try {
    G.Desktop.el = {}; G.Desktop.specShown = 0; G.Desktop.fxOff = () => false;
    D.on = true; assert.strictEqual(D.phoneFx(), Spec.FX_MAX, 'desk at stage 0');
    D.on = false; assert.strictEqual(D.phoneFx(), 0, 'nodesk at stage 0');
    G.Desktop.specShown = 6; assert.strictEqual(D.phoneFx(), 2, 'nodesk at stage 6');
    G.Desktop.fxOff = () => true;
    D.on = true; assert.strictEqual(D.phoneFx(), 0, 'fx off still reduces in desk mode');
    assert.strictEqual(G.FanBattleBg.level(), 0, 'battle background follows');
    G.Desktop.fxOff = () => false; assert.strictEqual(G.FanBattleBg.level(), 2, 'battle background full on the phone');
  } finally {
    D.on = was.on; G.Desktop.el = was.el; G.Desktop.specShown = was.shown; G.Desktop.fxOff = was.fxOff;
    if (!hadDesktop) delete G.Desktop;
  }
});

test('fantasy_code_reads_no_pc_stage_directly', () => {
  // 방치 용사단 화면 코드는 사양 단계 · fx를 직접 읽지 않는다 — G.Desk.phoneFx만
  const dir = path.join(__dirname, '..', 'src', 'fantasy');
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.ok(!/G\.Lag|G\.Spec|specShown/.test(src), f + ' reads the PC stage');
  }
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'fantasy_skin.css'), 'utf8');
  assert.ok(!/#desktop\.fx-/.test(css), 'skin shine does not hang off the PC fx class');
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
    // CRT · 끊김 · 멈칫은 없다
    const env = Object.keys(L).filter(k => k.startsWith('dev.env.') || k === 'set.fxOff' || k === 'ach.r.partFirst.d').map(k => L[k]).join(' ');
    for (const w of ['CRT', '브라운관', '끊김', '멈칫', 'stutter', 'Stutter', 'freeze', 'Freeze']) assert.ok(!env.includes(w), lang + ' dropped: ' + w);
  }
  // 업그레이드 한 줄: 모니터면 화면
  for (const e of Dev.ENV.filter(x => x.big)) {
    const s = Dev.ENV_STAGES.indexOf(e.id), h = G.LANG.ko['dev.env.' + e.id + '.h'];
    assert.ok(s > 0, e.id);
    if (Spec.MONITOR[s]) assert.ok(/화면/.test(h), e.id + ': ' + h);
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
    assert.ok(!/G\.Spec|G\.Lag|fxOff|phoneFx/.test(src), f + ' reads visual effects');
  }
});

test('spec_css_effects_exist', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'desktop.css'), 'utf8');
  for (const sel of ['body.framed', '.win.win-in', '#desktop[data-screen="small"]'])
    assert.ok(css.includes(sel), sel);
  // CRT 겹 · 끊김 계단 · 멈칫은 지웠다
  for (const sel of ['.crt', 'crt-on', 'crt-off', 'lag-steps', 'lag-freeze']) assert.ok(!css.includes(sel), 'dropped ' + sel);
  for (let i = 0; i < N; i++) assert.ok(css.includes('#desktop.env-' + i), 'env-' + i);
  for (const th of ['tile', 'dock']) assert.ok(new RegExp('#desktop\\.theme-' + th + '\\.env-0 \\.(taskbar|menubar)').test(css), th + ' old-PC bars');
  // 옛 방 단계 그림(바닷가 · 밤 도시)은 지웠다
  assert.ok(!/바닷가|사옥|스튜디오/.test(css));
  const desk = fs.readFileSync(path.join(__dirname, '..', 'css', 'desk.css'), 'utf8');
  assert.ok(!/data-look="crt"/.test(desk), 'desk has no CRT look');
  assert.ok(/data-look="old"\] \.dk-monitor/.test(desk), 'small old LCD look');
});
