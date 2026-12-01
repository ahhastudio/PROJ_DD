'use strict';
// 업적 · 도감. 업적을 달성하면 MP 보상. 도감은 한 번이라도 가진 아이템 · 만난 기연 · 오른 경지를 기록한다.
G.Ach = G.Ach || {};
G.Codex = G.Codex || {};
(() => {
  const A = G.Ach, C = G.Codex;
  const own = s => Object.keys(s.pills).length + s.artifacts.length;
  const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const L = [];
  const add = (id, mp, test) => L.push({ id, key: 'ach.' + id, mp, test });
  for (let r = 1; r <= 9; r++) add('realm' + r, 200 * r * r, w => w.xiu.realm >= r);
  add('firstFail', 150, w => (w.xiu.failStreak || 0) >= 1 || (w.xiu.stats.fails || 0) >= 1);
  add('fail5', 800, w => (w.xiu.failStreak || 0) >= 5);
  add('firstCraft', 200, w => sum(w.xiu.skill) >= 1);
  add('firstArtifact', 150, w => w.xiu.artifacts.length >= 1);
  add('natal', 1500, w => !!w.xiu.natal);
  add('stones1w', 300, w => w.xiu.stones >= 1e4);
  add('stones1y', 5000, w => w.xiu.stones >= 1e8);
  add('firstTrainer', 100, w => Object.keys(w.tr.owned).length >= 2);
  add('rootsCheat', 600, w => !!w.tr.on.roots);
  add('tribCheat', 1500, w => !!w.tr.owned.trib100);
  add('detected', 300, w => (w.tr.detections || 0) >= 1);
  add('events10', 500, w => (w.xiu.stats.events || 0) >= 10);
  add('mystic', 800, w => w.xiu.techs.some(id => id.startsWith('mystic_') || id.startsWith('earth_') || id.startsWith('heaven_')));
  A.LIST = L;

  // 도감 기록 (가진 적 있는 것)
  C.record = w => {
    const seen = w.seen || (w.seen = {}), s = w.xiu;
    for (const id in s.pills) if (s.pills[id] > 0) seen['pill:' + id] = 1;
    for (const id in s.herbs) if (s.herbs[id] > 0) seen['herb:' + id] = 1;
    for (const id in s.cores) if (s.cores[id] > 0) seen['core:' + id] = 1;
    for (const id of s.artifacts) seen['art:' + id] = 1;
    for (const id of s.techs) seen['tech:' + id] = 1;
    for (const id in (s.seenEv || {})) seen['ev:' + id] = 1;
    for (let r = 0; r <= s.realm; r++) seen['realm:' + r] = 1;
  };
  C.seen = (w, kind, id) => !!(w.seen && w.seen[kind + ':' + id]);
  C.count = (w, kind) => Object.keys(w.seen || {}).filter(k => k.startsWith(kind + ':')).length;

  // 새로 달성한 업적 목록을 돌려준다 (MP는 바로 지급)
  A.check = w => {
    C.record(w);
    const done = w.ach || (w.ach = {}), got = [];
    for (const a of L) if (!done[a.id] && a.test(w)) { done[a.id] = Math.floor(w.xiu.day) || 1; w.tr.mp += a.mp; got.push(a); }
    return got;
  };
})();
