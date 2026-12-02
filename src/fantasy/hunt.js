'use strict';
// 거대 마수 사냥 — 혼자 90초 동안 최대한 많은 피해를 넣는 주간 마수. DOM 없음.
//   마수는 월요일마다 HUNT_KEYS를 차례로 돈다(주 번호 % 4). 레벨 = 그 주 처음 열 때의 개척 스테이지 기준 레벨 + 4(주 안에서 고정).
//   마수 체력 = 기본 × hpMul. 쓰러뜨리기보다 90초 안에 얼마나 넣느냐가 승부 → 넣은 피해 / 최대 체력이 넘은 마지막 문턱 = 단계.
//   하루 2번, 시작할 때 횟수를 쓴다. 다이아 없음(전리품 · 골드 · 먹이 · 가루).
//   시작하면 pending = {seed, week, day}을 적어 두어 새로 고침 뒤에도 같은 시드로 이어서(huntResume · 횟수 안 씀) 한다.
//   하루 · 주 열쇠는 글자 비교(앞으로만) — 시계가 뒤로 가도 아무것도 비우지 않는다. 시드는 fan.seed + 주 · 날 · 사용 횟수(fan.rs 안 씀).
//   주가 바뀌는 순간 싸우던 판: 보상 · 기록은 bt.hunt(시작한 마수 · 주) 기준. 새 주 기록은 건드리지 않는다.
// 상태: fan.hunt = { week, boss, lv, day, used, best:{dmg, tier}, pending:null|{seed, week, day, team:[5]} }  (이어하기는 시작 때의 팀으로)
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  const DAY = 86400000;

  Fan.HUNT = {
    daily: 2, hpMul: 200, lvPlus: 4,
    tiers: [0.01, 0.03, 0.06, 0.10, 0.15, 0.22, 0.30, 0.40, 0.55, 0.75],
    reward: {
      trophy: [20, 35, 50, 70, 90, 115, 140, 170, 210, 260],
      gold: t => 2000 * t, treat: t => 2 * t, stone: t => 5 * t,
      // 애장 정수(소량): 9단계 ess2 3 · 10단계 ess2 5 + ess3 3
      ess2: t => (t >= 10 ? 5 : t === 9 ? 3 : 0), ess3: t => (t >= 10 ? 3 : 0),
    },
  };

  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const seedOf = (fan, ...parts) => (Math.imul(fan.seed | 0, 2654435761) ^ hash(parts.join('|'))) >>> 0;

  Fan.newHunt = () => ({ week: '', boss: '', lv: 0, day: '', used: 0, best: { dmg: 0, tier: 0 }, pending: null });
  const hs = fan => fan.hunt || (fan.hunt = Fan.newHunt());

  // 주 열쇠(월요일 YYYY-MM-DD) → 연속 번호(월요일의 UTC 날 번호 ÷ 7)
  const weekNo = wk => { const [y, m, d] = wk.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / DAY / 7); };
  const stageLv = fan => {
    const i = Math.max(0, FD.stageIndex(fan.best)), E = FD.ENEMY_LV, ch = FD.stageList()[i].ch;
    return Math.max(1, Math.round(E.base + E.perStage * i + E.perChapter * (ch - 1)));
  };
  const maxHpOf = (boss, lv) => FD.monsterStats(boss, lv, 'boss').hp * Fan.HUNT.hpMul;

  // 주가 앞으로 바뀌면 마수 · 레벨을 정하고 주 기록을 비운다. 날이 바뀌면 오늘 사용 0. 해금 전에는 아무것도 안 한다
  Fan.huntRoll = (fan, now = Date.now()) => {
    if (!fan.unlocked || !fan.unlocked.hunt) return;
    const h = hs(fan), wk = Fan.weekKey(now), dk = Fan.dayKey(now);
    if (wk > h.week) {
      h.week = wk;
      h.boss = FD.HUNT_KEYS[((weekNo(wk) % 4) + 4) % 4];
      h.lv = stageLv(fan) + Fan.HUNT.lvPlus;
      h.best = { dmg: 0, tier: 0 };
      if (h.pending && h.pending.week !== wk) h.pending = null;
    }
    if (dk > h.day) { h.day = dk; h.used = 0; }
  };

  Fan.huntInfo = (fan, now = Date.now()) => {
    Fan.huntRoll(fan, now);
    const h = hs(fan), [y, m, d] = (h.week || Fan.weekKey(now)).split('-').map(Number);
    return {
      boss: h.boss, lv: h.lv, maxHp: h.boss ? maxHpOf(h.boss, h.lv) : 0,
      left: Math.max(0, Fan.HUNT.daily - h.used), best: { dmg: h.best.dmg, tier: h.best.tier },
      resetAt: new Date(y, m - 1, d + 7).getTime(),
    };
  };

  // 마수 한 마리(pos 0) 대 진형. 체력만 hpMul배
  const build = (fan, seed, mods, team) => {
    const h = hs(fan), foe = { mon: h.boss, lv: h.lv, tier: 'boss', pos: 0, faction: FD.BASE_FACTIONS[FD.HUNT_KEYS.indexOf(h.boss) % 4] };
    const sp = G.FB.setupSpecs(fan, team || fan.team, [foe], { mods });
    if (!sp.allies.length) return null;
    sp.foes[0].stats = Object.assign({}, sp.foes[0].stats, { hp: maxHpOf(h.boss, h.lv) });
    const bt = G.FB.create(sp.allies, sp.foes, seed, sp.opts);
    bt.hunt = { boss: h.boss, lv: h.lv, week: h.week, seed, paid: false };
    return Fan.sideStart(fan, 'hunt', bt);
  };

  // seed가 정수가 아니면 fan.seed + 주 · 날 · 사용 횟수로 정한다(화면은 null을 넘긴다)
  Fan.huntBattle = (fan, seed, now = Date.now(), mods) => {
    if (!fan.unlocked || !fan.unlocked.hunt) return null;
    Fan.huntRoll(fan, now);
    const h = hs(fan);
    if (!h.boss || h.used >= Fan.HUNT.daily) return null;
    const sd = Number.isInteger(seed) ? seed >>> 0 : seedOf(fan, 'hunt', h.week, h.day, h.used);
    const bt = build(fan, sd, mods, fan.team);
    if (!bt) return null;
    h.used++;
    h.pending = { seed: sd, week: h.week, day: h.day, team: fan.team.slice() };
    return bt;
  };

  // 새로 고침 뒤: 살아 있는 전투가 없고 pending이 이번 주 것이면 같은 시드로 다시(횟수 안 씀)
  Fan.huntResume = (fan, now = Date.now(), mods) => {
    Fan.huntRoll(fan, now);
    const h = hs(fan);
    if (Fan.sideLive(fan) || !h.pending || h.pending.week !== h.week || !h.boss) return null;
    // 다른 날의 pending, 또는 시작 팀이 없는 옛 pending은 버린다(그 시도는 이미 횟수를 썼다. 피해 0으로 끝난 셈)
    if (h.pending.day !== h.day || !Array.isArray(h.pending.team)) { h.pending = null; return null; }
    return build(fan, h.pending.seed, mods, h.pending.team);
  };

  // 끝난 전투 또는 그만하기(끝나지 않은 bt도 지금까지 피해로) → { dmg, tier, rewards }
  Fan.huntFinish = (fan, bt, now = Date.now(), mods) => {
    const m = bt && bt.hunt;
    if (!m || m.paid || !FD.BOSSES[m.boss]) return null;
    m.paid = true;
    const live = Fan.sideLive(fan);
    if (live && live.bt === bt) Fan.sideClose(fan);
    Fan.huntRoll(fan, now);
    const h = hs(fan), H = Fan.HUNT, max = maxHpOf(m.boss, m.lv);
    const dm = mods && mods.mul ? mods.mul('huntDmg') : 1;
    const dmg = Math.min(max, Math.round(G.FB.damageDealt(bt) * (dm > 0 ? dm : 1)));
    let tier = 0;
    H.tiers.forEach((t, i) => { if (dmg + 1e-9 >= t * max) tier = i + 1; });
    const rewards = {};
    if (tier > 0) {
      const cm = mods && mods.mul ? mods.mul('modeCoin') : 1;
      rewards.trophy = Math.round(H.reward.trophy[tier - 1] * (cm > 0 ? cm : 1));
      rewards.gold = H.reward.gold(tier); rewards.treat = H.reward.treat(tier); rewards.stone = H.reward.stone(tier);
      for (const k of ['ess2', 'ess3']) { const v = H.reward[k](tier); if (v > 0) rewards[k] = v; }
      for (const k in rewards) fan.cur[k] = (fan.cur[k] || 0) + rewards[k];
    }
    if (m.week === h.week && dmg > h.best.dmg) h.best = { dmg, tier };
    if (h.pending && h.pending.seed === m.seed) h.pending = null;
    if (Fan.count) Fan.count(fan, 'hunt', 1, now);
    if (Fan.actBattle) { Fan.actBattle(fan, bt, now); Fan.actGold(fan, 'goldEarn', rewards, now); }
    return { dmg, tier, rewards };
  };
})();
