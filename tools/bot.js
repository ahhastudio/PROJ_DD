'use strict';
// 밸런스 봇: 화면 없이 게임을 돌려 각 대경지에 닿는 실시간(분)을 잰다.
//   node tools/bot.js [--minutes=240] [--trainer=none|smart] [--seed=1] [--seeds=1,2,3]
const path = require('path');
const { loadAll } = require(path.join(__dirname, '..', 'test', 'helpers'));

const STEP_MS = 5000;               // 봇이 판단하는 간격 (실시간)

function makeBot(G, trainerMode) {
  const X = G.Xiu, D = G.D, T = G.TR, M = G.Market;
  let blockedSince = null;
  const rootsOf = s => s.roots;
  const techScore = (s, id) => { const t = D.tech(id); return t.speed * X.affinity(rootsOf(s), t); };
  const capRealm = id => { const c = D.tech(id).cap; return c ? c.realm : 99; };

  function shop(s) {
    // 공법: 막혔거나 더 좋은 공법을 살 수 있으면
    const offers = M.list(s);
    const techOffers = offers.filter(o => o.kind === 'tech' && !s.techs.includes(o.item) && o.price <= s.stones)
      .filter(o => capRealm(o.item) > capRealm(s.tech) || (capRealm(o.item) === capRealm(s.tech) && techScore(s, o.item) > techScore(s, s.tech) * 1.2));
    techOffers.sort((a, b) => (capRealm(b.item) - capRealm(a.item)) || (techScore(s, b.item) - techScore(s, a.item)));
    if (techOffers[0]) M.buy(s, techOffers[0].id);
    const best = s.techs.slice().sort((a, b) => (capRealm(b) - capRealm(a)) * 100 + (techScore(s, b) - techScore(s, a)))[0];
    if (best !== s.tech) X.setTech(s, best);
    // 돌파단 단방 재료 · 단약
    const target = s.realm + 1;
    const recipe = D.RECIPES.find(r => D.PILLS[r.pill].breakFor === target);
    s.recipe = recipe ? recipe.id : 'r_juqi';
    const r = D.RECIPES.find(x => x.id === s.recipe);
    // 공법 상한이 다음 경지를 막으면 재료를 사지 않고 공법 살 돈을 모은다
    const techBlocked = (() => { const c = D.tech(s.tech).cap; return c && c.realm < s.realm + 1; })();
    if (!techBlocked) for (const [h, n] of Object.entries(r.herbs)) while ((s.herbs[h] || 0) < n * 2 && s.stones > D.PRICES[h] * 3 && M.buy(s, 'herb:' + h));
    const bp = offers.find(o => o.kind === 'pill' && D.PILLS[o.item].breakFor === target);
    if (bp && (s.pills[bp.item] || 0) < 2) M.buy(s, bp.id);
    // 남는 영초 · 요핵 팔기
    for (const h in s.herbs) { const keep = (r.herbs[h] || 0) * 3; if (s.herbs[h] > keep) M.sell(s, h, s.herbs[h] - keep); }
    for (const c in s.cores) { const keep = (r.cores[c] || 0) * 3; if (s.cores[c] > keep) M.sell(s, c, s.cores[c] - keep); }
    // 법보: 싸면 사서 낀다
    for (const o of offers) if (o.kind === 'art' && o.price < s.stones * 0.1 && !s.artifacts.includes(o.item)) M.buy(s, o.id);
    const arts = s.artifacts.slice().sort((a, b) => X.artPower(s, b) - X.artPower(s, a));
    s.equipped = [];
    for (const a of arts) X.equip(s, a);
    if (s.realm >= 2 && !s.natal) { const f = arts.find(a => D.ARTIFACTS[a].stage >= 1); if (f) X.setNatal(s, f); }
    // 수위단
    if (!s.bottleneck && !s.capped) for (const id in s.pills) if (D.PILLS[id].kind === 'xiuwei' && s.pills[id] > 0 && (s.tolerance[id] || 0) < 5 && s.toxin < 50) X.takePill(s, id, X.NO_MODS);
  }

  const BUY_ORDER = T.FEATURES.filter(f => !f.locked && f.kind !== 'master').sort((a, b) => a.cost - b.cost).map(f => f.id);
  let cooling = false;
  function trainerTurn(w, now) {
    const tr = w.tr;
    if (trainerMode !== 'smart') return;
    // 정해진 순서로 하나씩 산다(앞의 것을 살 때까지 기다린다). 다 사면 배율 상한을 올린다
    const realm = w.xiu.realm;
    const next = BUY_ORDER.find(id => !tr.owned[id] && realm >= (T.FEATURES.find(f => f.id === id).minRealm || 0));
    if (next) T.buy(tr, next, realm);
    if (!next || tr.mp > 5000) for (const id of ['roots', 'xiuwei', 'speed', 'stones']) while (T.raiseCap(tr, id, realm));
    if (T.isLocked(tr, now)) return;
    if (!tr.on.master) T.toggle(tr, 'master', now);
    // 위험 관리: 70을 넘으면 다 끄고 10 아래로 식을 때까지 기다린다
    if (tr.risk > 70) cooling = true;
    if (cooling && tr.risk < 10) cooling = false;
    for (const id of ['xiuwei', 'speed', 'stones', 'roots', 'pillsInfinite']) if (tr.owned[id]) {
      const f = T.FEATURES.find(x => x.id === id);
      if (f.kind === 'value') T.setValue(tr, id, tr.caps[id]);
      if (!!tr.on[id] === cooling) T.toggle(tr, id, now);
    }
  }

  function tryBreak(w, now, tSec) {
    const s = w.xiu;
    if (!s.bottleneck || s.ascended) { blockedSince = null; return; }
    if (blockedSince == null) blockedSince = tSec;
    const tr = w.tr, smart = trainerMode === 'smart' && !T.isLocked(tr, now);
    if (smart) for (const id of ['break100', 'trib100']) if (tr.owned[id] && !tr.on[id]) T.toggle(tr, id, now);
    const mods = T.mods(tr, now);
    const pills = Object.keys(s.pills).filter(id => D.PILLS[id].breakFor === s.realm + 1 && s.pills[id] > 0);
    const chance = X.breakChance(s, mods, { pills, demonsMissed: 1 });
    if (chance >= 0.3 || tSec - blockedSince > 300) {
      const a = X.startBreak(s, mods, pills.concat(pills));
      if (a && !a.blocked) { X.resolveBreak(s, a, mods, G.rng((s.rs + 1) >>> 0), Math.min(1, a.demons)); blockedSince = null; }
    }
    if (smart) for (const id of ['break100', 'trib100']) if (tr.on[id]) T.toggle(tr, id, now);
  }

  // 선택지 기연: 성공 확률 60% 이상인 첫 선택, 없으면 안전한 선택
  function choose(w) {
    const s = w.xiu;
    while (s.pending && s.pending.length) {
      const ev = D.EVENTS.find(e => e.id === s.pending[0].id);
      const ci = ev.choices.findIndex(c => c.p == null ? Object.keys(c.win || {}).length && !(c.win.lossFrac) : c.p >= 0.6);
      X.resolveChoice(s, 0, ci >= 0 ? ci : ev.safe, T.mods(w.tr, Date.now()), G.rng((s.rs + 7) >>> 0));
    }
  }
  return (w, now, tSec) => {
    const s = w.xiu;
    choose(w);
    X.setAlloc(s, s.bottleneck || s.capped ? { meditate: 0, train: 0.7, alchemy: 0.3 } : { meditate: 0.6, train: 0.3, alchemy: 0.1 });
    shop(s); trainerTurn(w, now); tryBreak(w, now, tSec);
  };
}

// tune: { 'Xiu.XIU_BASE': 10, 'D.MAJOR_K': 3, ... } — 조정 실험용 덮어쓰기
function applyTune(G, tune) {
  for (const [k, v] of Object.entries(tune || {})) {
    const parts = k.split('.'), last = parts.pop();
    parts.reduce((o, p) => o[p], G)[last] = v;
  }
  if (tune && Object.keys(tune).some(k => /NEED0|MINOR_K|MAJOR_K/.test(k))) G.D.buildNeeds();
}

function runOne({ minutes, trainer, seed, tune }) {
  const G = loadAll();
  applyTune(G, tune);
  const w = G.Save.newWorld(seed);
  const bot = makeBot(G, trainer);
  const reached = {};
  const total = minutes * 60000;
  for (let t = 0; t < total && !w.xiu.ascended; t += STEP_MS) {
    G.Clock.step(w, STEP_MS, t);
    bot(w, t + STEP_MS, (t + STEP_MS) / 1000);
    const id = G.D.REALMS[w.xiu.realm].id;
    if (reached[id] == null) reached[id] = (t + STEP_MS) / 60000;
  }
  return { reached, end: { realm: G.D.REALMS[w.xiu.realm].id, minor: w.xiu.minor, stones: w.xiu.stones, mp: w.tr.mp, tech: w.xiu.tech } };
}

function runBot({ minutes = 240, trainer = 'none', seeds = [1], tune }) {
  const runs = seeds.map(seed => runOne({ minutes, trainer, seed, tune }));
  const ids = ['zhuji', 'jindan', 'yuanying', 'huashen', 'lianxu', 'heti', 'dacheng', 'dujie', 'feisheng'];
  const out = { runs };
  for (const id of ids) {
    const v = runs.map(r => r.reached[id]);
    out[id] = v.every(x => x != null) ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : null;
  }
  return out;
}

module.exports = { runBot, runOne, makeBot, applyTune };

if (require.main === module) {
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
  const seeds = (arg('seeds') || arg('seed') || '1').split(',').map(Number);
  const tune = process.env.TUNE ? JSON.parse(process.env.TUNE) : undefined;
  const r = runBot({ minutes: +(arg('minutes') || 240), trainer: arg('trainer') || 'none', seeds, tune });
  for (const run of r.runs) console.log(JSON.stringify(run));
  const { runs, ...avg } = r; console.log('avg', JSON.stringify(avg));
}
