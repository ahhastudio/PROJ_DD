'use strict';
// 전투 장면 배경 · 진형(battle_bg.js): 장 → 테마 표 · 칸 자리(땅 위 · 겹치지 않음 · 좌우 대칭). 그리기 자체는 DOM이 필요해 화면 찍기로 본다.
const test = require('node:test');
const assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const Bg = G.FanBattleBg, FD = G.FD;

test('every_chapter_has_a_theme', () => {
  for (let ch = 1; ch <= FD.CHAPTERS; ch++) {
    const id = Bg.themeId(ch), th = Bg.THEMES[id];
    assert.ok(th, '장 ' + ch + ' 테마 없음');
    for (const k of ['sky', 'far', 'mid', 'ground', 'fg', 'gC', 'midC', 'fgC']) assert.ok(th[k], id + '.' + k);
  }
  // 곁 전투가 넘기는 값: 작은 장 번호 · 테마 이름(첨탑) · 엉뚱한 값은 첫 장
  assert.equal(Bg.themeId('spire'), 'spire');
  assert.equal(Bg.themeId(4), 'cave');
  assert.equal(Bg.themeId(0), Bg.themeId(1));
  assert.equal(Bg.themeId(21), Bg.themeId(1));
  assert.ok(new Set(Bg.CH.slice(1)).size >= 12, '테마가 너무 적다');
});

test('slots_stand_on_ground_without_overlap', () => {
  for (const [W, H] of [[390 * 2, 490 * 2], [396, 420], [396 * 2, 300 * 2], [1200, 500]]) {
    const size = Bg.unitSize(W, H), hz = H * Bg.HZ;
    const pts = [];
    for (const side of ['a', 'b']) for (let pos = 0; pos < 5; pos++) pts.push(Object.assign({ side, pos }, Bg.slot(pos, side, W, H)));
    for (const p of pts) {
      assert.ok(p.y > hz + size * 0.3 && p.y <= H * 0.95, `발이 땅 위: ${W}x${H} ${p.side}${p.pos}`);
      assert.ok(p.x > size * 0.4 && p.x < W - size * 0.4, `화면 안: ${W}x${H} ${p.side}${p.pos}`);
      assert.ok(p.d > 0.8 && p.d <= 1.001);
    }
    // 같은 편끼리: 가로로 충분히 떨어지거나(앞 · 뒷줄) 세로로 떨어진다(같은 줄)
    for (const a of pts) for (const b of pts) {
      if (a === b || a.side !== b.side) continue;
      const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
      assert.ok(dx >= size * 0.9 || dy >= size * 0.9, `겹침: ${W}x${H} ${a.side}${a.pos}-${b.pos}`);
    }
    // 좌우 대칭 · 아군은 왼쪽
    for (let pos = 0; pos < 5; pos++) {
      const a = Bg.slot(pos, 'a', W, H), b = Bg.slot(pos, 'b', W, H);
      assert.ok(Math.abs(a.x + b.x - W) < 1e-6 && a.y === b.y && a.x < W / 2);
    }
  }
});

test('no_dom_needed_to_load', () => {
  assert.equal(typeof Bg.paintBack, 'function');
  assert.equal(typeof Bg.level, 'function');
  assert.equal(Bg.level(), 2);   // 시험 환경: 사양 정보 없음 → 전부
});
