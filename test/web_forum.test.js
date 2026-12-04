'use strict';
// 브라우저 「누리창」 속 커뮤니티 「꼼수마당」(요청 게시판을 IDE에서 옮김) · 첫 실행 흐름(핸드폰 → 결제 실패 → PC) — DOM 없는 규칙
const test = require('node:test'), assert = require('node:assert');
const { loadAll, fakeStorage } = require('./helpers');
const G = loadAll();
const Dev = G.Dev, Fo = G.Forum;
const NOW = new Date(2026, 11, 4, 12).getTime();
const world = () => { const w = G.Save.newWorld(5, NOW); w.dev = Dev.newState(); return w; };

test('forum: every request becomes a post with the same card rules', () => {
  const w = world(), posts = Fo.posts(w);
  assert.strictEqual(posts.length, Object.keys(Dev.PROJ).length);
  for (const p of posts) {
    const c = Dev.card(w, p.id);
    assert.strictEqual(p.grp, Dev.PROJ[p.id].grp);
    assert.strictEqual(p.up, c.req, 'upvotes = request count');
    assert.ok(Number.isInteger(p.comments) && p.comments >= 2);
    assert.strictEqual(p.canStart, c.state === 'open', p.id);
    if (c.state === 'gated') assert.deepStrictEqual(JSON.parse(JSON.stringify(p.why)), JSON.parse(JSON.stringify(c.why)));
    for (const l of ['ko', 'en', 'zh']) assert.ok(G.LANG[l][p.titleKey], l + ' ' + p.titleKey);
  }
  // 첫 글 = 결제 우회(새 요청), 맨 위
  assert.strictEqual(posts[0].id, 'payBypass');
  assert.strictEqual(posts[0].status, 'new');
  // 큰 기능일수록(묶음 단계) 댓글이 많다(같은 요청 수에서)
  const a = Fo.post(w, 'gold'), b = Fo.post(w, 'godMode');
  assert.ok(b.comments - a.comments >= 4 * (b.tier - a.tier) - 3);
});

test('forum: nicknames are deterministic and fictional handles', () => {
  for (const id of Object.keys(Dev.PROJ)) {
    assert.strictEqual(Fo.nick(id), Fo.nick(id));
    assert.match(Fo.nick(id), /^[A-Z][a-z]+[A-Z][a-z]+\d{2}$/);
  }
  assert.notStrictEqual(Fo.nick('gold'), Fo.nick('gold', 1));
  assert.ok(new Set(Object.keys(Dev.PROJ).map(id => Fo.nick(id))).size >= 20, 'mostly different authors');
});

test('forum: status mapping covers dev / queued / ready / deployed / broken / locked / few', () => {
  const S = (c, o) => Fo.status(c, o);
  assert.strictEqual(S({ state: 'open' }, {}), 'new');
  assert.strictEqual(S({ state: 'open' }, { owned: true }), 'live');
  assert.strictEqual(S({ state: 'done' }, { owned: true }), 'live');
  assert.strictEqual(S({ state: 'dev' }, {}), 'dev');
  assert.strictEqual(S({ state: 'open' }, { queued: 0 }), 'queued');
  assert.strictEqual(S({ state: 'ready' }, {}), 'ready');
  assert.strictEqual(S({ state: 'open', fix: true }, { owned: true }), 'broken');
  assert.strictEqual(S({ state: 'gated', why: { key: 'dev.gate.ask' } }, {}), 'few');
  assert.strictEqual(S({ state: 'gated', why: { key: 'dev.gate.duel' } }, {}), 'locked');
  for (const s of Fo.STATUS) for (const l of ['ko', 'en', 'zh']) assert.ok(G.LANG[l]['web.st.' + s], l + ' web.st.' + s);
  // 진짜 세계: 「개발 시작」(= 예전 카드 누르기 → Dev.place) 뒤 개발 중
  const w = world();
  assert.ok(Dev.place(w, 'payBypass') >= 0);
  assert.strictEqual(Fo.post(w, 'payBypass').status, 'dev');
  assert.strictEqual(Fo.post(w, 'payBypass').canStart, false);
});

test('forum: new-request dot clears once seen, and comes back for a newly opened request', () => {
  const w = world();
  const n0 = Fo.newIds(w);
  assert.ok(n0.includes('payBypass'));
  Fo.markSeen(w);
  assert.strictEqual(Fo.newIds(w).length, 0);
  assert.ok(Array.isArray(w.dev.ui.web) && w.dev.ui.web.includes('payBypass'));
  // 요청(ask)이 모이면 새 글이 열린다
  w.dev.stats.peak = 1e12;
  const gone = Object.keys(Dev.PROJ).filter(id => Dev.PROJ[id].ask > 0 && !Dev.PROJ[id].gate);
  const fresh = Fo.newIds(w);
  assert.ok(gone.some(id => fresh.includes(id)), 'an ask-gated request is new once it opens');
  // 저장 · 불러오기에도 본 목록이 남는다
  const st = fakeStorage(); w.wm = { wins: {}, topZ: 0 };
  G.Save.save(st, w);
  const back = G.Save.load(st);
  assert.ok(back.dev.ui.web.includes('payBypass'));
});

test('first-run flow: a new game starts on the phone, the purchase popup unlocks the PC, old saves skip it', () => {
  const F = G.Flow, w = world();
  F.newGame(w);
  assert.strictEqual(F.stage(w), 'phone');
  assert.strictEqual(F.pc(w), false);
  assert.strictEqual(F.toPc(w), false, 'no jump to the PC before the popup shows');
  assert.strictEqual(F.onOffer(w), true, 'purchase popup shown');
  assert.strictEqual(F.stage(w), 'offer');
  assert.ok(F.unlocked(w) && !F.pc(w));
  assert.strictEqual(F.onOffer(w), false, 'second popup changes nothing');
  assert.strictEqual(F.toPc(w), true);
  assert.strictEqual(F.pc(w), true);
  // 저장에 남는다(브라우저 숨김 칸 포함)
  const st = fakeStorage(), w2 = world(); w2.wm = { wins: {}, topZ: 0 }; F.newGame(w2); F.onOffer(w2);
  G.Save.save(st, w2);
  const back = G.Save.load(st);
  assert.strictEqual(F.stage(back), 'offer');
  assert.strictEqual(F.webOpen(back), false);
  // 옛 저장(칸 없음) · 봇 세계 = pc, 브라우저 늘 보임
  const old = JSON.parse(st.dump()[G.Save.KEY]); delete old.flow;
  const ob = G.Save.load(fakeStorage({ [G.Save.KEY]: JSON.stringify(old) }));
  assert.strictEqual(F.stage(ob), 'pc');
  assert.strictEqual(F.webOpen(ob), true);
  assert.strictEqual(F.stage(world()), 'pc');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(F.clean({ st: 'weird' }))), { st: 'pc' });
  // 안내: 핸드폰 단계에서는 USB 안내가 기다린다
  const w3 = world(); w3.wm = { wins: {}, topZ: 0 }; G.Usb.newGame(w3); F.newGame(w3);
  G.Guide.update(w3);
  assert.strictEqual(G.Guide.step(w3).id, 'plugUsb');
  assert.strictEqual(G.Guide.waiting(w3), true);
  F.onOffer(w3); F.toPc(w3);
  assert.strictEqual(G.Guide.waiting(w3), false);
});

test('first-run flow: first job goes straight into IDE slot 1, the browser appears after it deploys', () => {
  const F = G.Flow, w = world(); F.newGame(w); F.onOffer(w); F.toPc(w);
  assert.strictEqual(F.webOpen(w), false, 'browser hidden before the first deploy');
  assert.strictEqual(Fo.newIds(w).length, 0, 'no new-request dot while hidden');
  assert.strictEqual(F.firstJob(w), true);
  assert.strictEqual(w.dev.slots[0].p, 'payBypass');
  assert.strictEqual(F.firstJob(w), false, 'only once');
  // 배포 = ModPal에 들어감 → 브라우저가 나타나고 다음 요청에 알림
  w.mp2.owned.payBypass = 1; w.dev.slots[0].p = null;
  assert.strictEqual(F.webOpen(w), true);
  assert.ok(!('web' in w.flow));
  // 결제 우회를 이미 시작한 세계는 손대지 않는다
  const w2 = world(); w2.dev.slots[0].p = 'gameSpeed';
  assert.strictEqual(F.firstJob(w2), false);
  assert.strictEqual(w2.dev.slots[0].p, 'gameSpeed');
});
