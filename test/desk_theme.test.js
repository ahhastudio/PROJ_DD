'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');

test('설정 기본 테마는 타일', () => {
  const G = loadAll();
  assert.strictEqual(G.Save.defaultSettings().theme, 'tile');
});
test('저장 왕복: 도크 테마가 남는다', () => {
  const G = loadAll(), S = G.Save;
  const w = S.newWorld(1, Date.now());
  const o = JSON.parse(S.serialize(w)); o.settings.theme = 'dock';
  assert.strictEqual(S.deserialize(JSON.stringify(o)).settings.theme, 'dock');
});
test('옛 저장(테마 없음)과 엉뚱한 값은 타일로', () => {
  const G = loadAll(), S = G.Save;
  const o = JSON.parse(S.serialize(S.newWorld(1, Date.now())));
  delete o.settings.theme;
  assert.strictEqual(S.deserialize(JSON.stringify(o)).settings.theme, 'tile');
  o.settings.theme = 'win95';
  assert.strictEqual(S.deserialize(JSON.stringify(o)).settings.theme, 'tile');
});
