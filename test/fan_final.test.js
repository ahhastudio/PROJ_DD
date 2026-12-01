'use strict';
// 최종 검수 수정: 보급 소수점 이월 · 빈 팀 · 전부 돌파 표시
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan;
const H = 3600 * 1000, T0 = Date.UTC(2026, 11, 1, 3, 0, 0);

const mk = best => { const f = Fan.newGame(3, T0); f.best = best; return f; };

test('supply_frac: 1시간씩 12번 = 12시간 한 번 (±1)', () => {
  for (const best of ['1-1', '1-21', '3-10']) {
    const a = mk(best), b = mk(best);
    const tot = { gold: 0, xp: 0, dust: 0, gear: 0 };
    for (let i = 1; i <= 12; i++) { const p = Fan.claimSupply(a, T0 + i * H); for (const k in tot) tot[k] += p[k]; }
    const one = Fan.claimSupply(b, T0 + 12 * H);
    for (const k in tot) assert.ok(Math.abs(tot[k] - one[k]) <= 1, best + ' ' + k + ' ' + tot[k] + ' vs ' + one[k]);
  }
});

test('supply_frac: 초반에도 자주 받으면 장비가 나온다(12시간 상자 0개 → 이월로 누적)', () => {
  const a = mk('1-1');
  let g = 0;
  for (let i = 1; i <= 48; i++) g += Fan.claimSupply(a, T0 + i * H).gear;
  assert.ok(g >= 1, 'gear ' + g);
});

test('supply_frac: 긴급 보급도 소수점을 이월한다', () => {
  const f = mk('1-1'); f.unlocked.rush = true; f.cur.dia = 1e6;
  let g = 0;
  for (let i = 0; i < 4; i++) { Fan.rollDay(f, T0 + i * 24 * H); const r = Fan.rush(f, T0 + i * 24 * H); g += r.gain.gear; }
  assert.ok(f.stats.supplyFrac && Object.values(f.stats.supplyFrac).every(v => v >= 0 && v < 1));
});

test('supply_frac: 저장 검증은 새 칸과 옛 저장(칸 없음)을 받는다', () => {
  const f = mk('1-1'); Fan.claimSupply(f, T0 + H);
  assert.ok(G.Save.validFan(P(JSON.parse(JSON.stringify(f)))));
  const old = JSON.parse(JSON.stringify(f)); delete old.stats.supplyFrac;
  assert.ok(G.Save.validFan(old));
  const bad = JSON.parse(JSON.stringify(f)); bad.stats.supplyFrac = { gear: 'x' };
  assert.equal(G.Save.validFan(bad), false);
});

test('empty_team: 저장의 팀이 전부 null이면 불러올 때 채운다', () => {
  const w = G.Save.newWorld(9, T0); w.fan.team = [null, null, null, null, null];
  const g = G.Save.deserialize(G.Save.serialize(w), T0);
  assert.ok(g.fan.team.some(Boolean));
  const ev = Fan.tick(g.fan, 0.25, Fan.NO_MODS, T0);
  assert.notEqual(g.fan.stats.stopped, true);
});

test('empty_team: 빈 팀이면 tick은 멈춤으로 끝난다', () => {
  const f = Fan.newState(3); f.team = [null, null, null, null, null];
  const ev = Fan.tick(f, 0.25, Fan.NO_MODS, T0);
  assert.deepEqual(P(ev), []);
  assert.equal(f.stats.stopped, true);
});

test('all_cleared: 마지막 스테이지 뒤의 멈춤은 엔딩이지 패배가 아니다', () => {
  const f = Fan.newGame(3, T0), L = G.FD.stageList(), last = L[L.length - 1].id;
  assert.equal(typeof Fan.allCleared, 'function');
  assert.equal(Fan.allCleared(f), false);
  f.stage = last; f.best = last; f.stats.stopped = true;
  assert.equal(Fan.allCleared(f), true);
  f.best = L[L.length - 2].id;   // 마지막에서 졌다
  assert.equal(Fan.allCleared(f), false);
});
