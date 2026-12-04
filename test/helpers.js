'use strict';
// 시험 공용 도우미. 이후 Task가 필요한 것을 덧붙인다.
// 시험 명령: 작업 중엔 npm run test:fast(느린 봇 · 밸런스 시험 빼고), 밸런스는 프로젝트 끝에 npm run test:balance(목록 tools/test_split.js SLOW), 전체는 npm test
const fs = require('fs'), path = require('path');
const { load, ROOT, P } = require('./load');
// index.html과 같은 순서 (DOM 없는 파일만)
const ORDER = ['src/core/ns.js', 'src/core/i18n.js', 'src/lang/zh.js', 'src/lang/ko.js', 'src/lang/en.js',
  'src/xiuxian/data_realms.js', 'src/xiuxian/data_roots.js', 'src/xiuxian/data_techniques.js', 'src/xiuxian/data_items.js',
  'src/xiuxian/data_events.js', 'src/xiuxian/sim.js', 'src/xiuxian/breakthrough.js', 'src/xiuxian/activity.js', 'src/xiuxian/events.js',
  'src/xiuxian/market.js', 'src/xiuxian/data_systems.js', 'src/xiuxian/refine.js', 'src/xiuxian/secret.js', 'src/xiuxian/lottery.js', 'src/xiuxian/qol.js', 'src/xiuxian/dots.js', 'src/xiuxian/auto.js', 'src/xiuxian/item_info.js',
  'src/fantasy/data_core.js', 'src/fantasy/data_skills.js', 'src/fantasy/data_heroes.js', 'src/fantasy/data_stages.js', 'src/fantasy/data_gear.js', 'src/fantasy/data_delve.js', 'src/fantasy/data_duel.js', 'src/fantasy/data_puzzles.js', 'src/fantasy/hero.js', 'src/fantasy/battle.js', 'src/fantasy/battle_fx.js', 'src/fantasy/side.js', 'src/fantasy/campaign.js', 'src/fantasy/spire.js', 'src/fantasy/charm.js', 'src/fantasy/familiar.js', 'src/fantasy/keepsake.js', 'src/fantasy/delve.js', 'src/fantasy/puzzle.js', 'src/fantasy/hunt.js', 'src/fantasy/duel.js', 'src/fantasy/bond.js', 'src/fantasy/quests.js', 'src/fantasy/vip.js', 'src/fantasy/supply.js', 'src/fantasy/recruit.js', 'src/fantasy/gear.js', 'src/fantasy/sim.js', 'src/fantasy/tasks.js', 'src/fantasy/fan_ach.js', 'src/fantasy/checkin.js', 'src/fantasy/shop.js', 'src/fantasy/mail.js', 'src/fantasy/journal.js', 'src/fantasy/pay.js', 'src/fantasy/modeshop.js', 'src/fantasy/automgr.js', 'src/fantasy/tutorial.js',
  'src/core/overload.js', 'src/modpal/features.js', 'src/modpal/modpal.js', 'src/modpal/source_pal.js', 'src/modpal/view_auto.js', 'src/dev/data_projects.js', 'src/dev/data_tree.js', 'src/dev/dev.js', 'src/dev/econ.js', 'src/dev/tree.js', 'src/dev/source_dev.js', 'src/dev/patch.js', 'src/dev/story.js', 'src/dev/env.js', 'src/desktop/spec.js', 'src/dev/explain.js', 'src/dev/novelty.js', 'src/web/forum.js', 'src/dev/data_code.js', 'src/dev/view_code.js', 'src/dev/view_nov.js', 'src/fantasy/view_modfx.js', 'src/fantasy/view_modfx_scene.js',
  'src/fantasy/art_draw.js', 'src/fantasy/art_monsters.js', 'src/fantasy/art_companions.js', 'src/fantasy/hero_looks.js', 'src/fantasy/paperdoll.js', 'src/fantasy/battle_bg.js', 'src/fantasy/view_icons.js',
  'src/trainer/features.js', 'src/trainer/trainer.js', 'src/core/clock.js', 'src/core/save.js',
  'src/core/offline.js', 'src/core/ach.js', 'src/core/ach_view.js', 'src/core/guide.js', 'src/core/keys.js', 'src/core/desk_rules.js', 'src/desktop/desk.js', 'src/web/view.js'];
const loadAll = () => load(ORDER.filter(f => fs.existsSync(path.join(ROOT, f))));
module.exports = { load, P, loadAll, ORDER };

// 상태 · mods 도우미 (G를 받아 만든다)
const mk = G => {
  const NO = G.Xiu ? G.Xiu.NO_MODS : null;
  const FLAGS = (...on) => ({ mul: () => 1, flag: k => on.includes(k) });
  const MUL = (key, v) => ({ mul: k => (k === key ? v : 1), flag: () => false });
  const ROOTS = {
    five: { metal: 40, wood: 40, water: 40, fire: 40, earth: 40, variant: null },
    three: { metal: 60, wood: 0, water: 60, fire: 0, earth: 60, variant: null },
    heaven: { metal: 100, wood: 0, water: 0, fire: 0, earth: 0, variant: null },
  };
  // 炼气 5층: 역련 · 방시가 열린 상태 (연단 · 법기 · 경매는 筑基부터)
  const newS = (seed = 1) => { const s = G.Xiu.newState(seed); s.roots = Object.assign({}, ROOTS.three); s.minor = 4; return s; };
  // realm 대원만 + 병목, 상한 없는 공법
  const atBottleneck = (realm, opts = {}) => {
    const s = newS(opts.seed || 1);
    s.roots = Object.assign({}, ROOTS[opts.roots || 'three']);
    s.tech = 'heaven_low_none';
    s.realm = realm; s.minor = G.D.REALMS[realm].minors.length - 1;
    s.xiuwei = G.D.REALMS[realm].need[s.minor]; s.bottleneck = true;
    return s;
  };
  return { NO, FLAGS, MUL, ROOTS, newS, atBottleneck };
};
module.exports.mk = mk;

// 트레이너 도우미: 기능을 산 상태 (MP 넉넉히)
const mkTR = G => ({
  owned: (...ids) => { const tr = G.TR.newState(); tr.mp = 1e9; for (const id of ids) G.TR.buy(tr, id, 9); return tr; },
});
module.exports.mkTR = mkTR;

// 저장 · 시계 도우미
const fakeStorage = (init = {}) => {
  const m = Object.assign({}, init);
  return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, dump: () => m };
};
// 기능을 사고 켠다. 마지막 인자가 숫자면 value 기능의 값(상한도 그만큼 연다)
const giveOn = (G, tr, ...args) => {
  const value = typeof args[args.length - 1] === 'number' ? args.pop() : null;
  tr.mp += 1e12;
  for (const id of args) {
    G.TR.buy(tr, id, 9);
    if (!tr.on[id]) G.TR.toggle(tr, id, 0);
    const f = G.TR.FEATURES.find(x => x.id === id);
    if (f.kind === 'value' && value != null) { while ((tr.caps[id] || 0) < value && G.TR.raiseCap(tr, id, 9)); G.TR.setValue(tr, id, value); }
  }
};
module.exports.fakeStorage = fakeStorage;
module.exports.giveOn = giveOn;
