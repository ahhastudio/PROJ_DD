'use strict';
// 판타지 캠페인 진행 · 첫 클리어 보상 · 해금 · 하루 초기화. DOM 없음.
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  // 해금(설계서 4-22). 3단계: 원정 수첩 · 심층 탐사 · 결투장 · 부적 · 전술 시험 · 거대 마수 사냥 · 동반수 · 애장 무기(「n장」 = 'n-1')
  Fan.UNLOCK = {
    recruit: '1-15', awaken: '1-15', rush: '3-25', focus: '4-10', autoUlt: '2-1', spire: '2-15', spireFaction: '10-1', bond: '4-30', quests: '3-10',
    journal: '2-1', delve: '2-10', duel: '2-25', charm: '6-10', puzzle: '6-30', hunt: '8-1', familiar: '8-1', keepsake: '10-1',
  };

  // 첫 클리어 보상 — 봇으로 맞춤(2026-12-01). 스테이지 번호에 비례하고 보스는 크게.
  //   모집 전단(flyer): 스테이지마다 1 · 정예 2 · 보스 20 — 복사본(각성)이 레벨 상한을 푸는 유일한 길이라 깨는 만큼 모집한다.
  Fan.CLEAR_REWARD = { eliteGear: 1, bossGear: 2, gold: 60, goldPer: 12, xp: 30, xpPer: 6, dia: 5, bossGold: 5, bossXp: 5, bossDia: 40, flyer: 1, eliteFlyer: 2, bossFlyer: 20 };
  Fan.clearReward = id => {
    const i = FD.stageIndex(id), s = FD.stageList()[i], R = Fan.CLEAR_REWARD;
    const m = s.boss ? R.bossGold : 1, x = s.boss ? R.bossXp : 1;
    return {
      gold: (R.gold + R.goldPer * i) * m,
      xp: (R.xp + R.xpPer * i) * x,
      dia: s.boss ? R.bossDia : (s.elite ? R.dia : 0),
      flyer: s.boss ? R.bossFlyer : (s.elite ? R.eliteFlyer : R.flyer),
      // 장비 확정(2026-12-03): 초반에 장비가 거의 안 나와서 정예 1 · 보스 2. 일반 스테이지는 없음(키 자체를 안 둔다)
      ...(s.boss ? { gear: R.bossGear } : s.elite ? { gear: R.eliteGear } : {}),
    };
  };

  // 판타지 화면용 짧은 수(유효 숫자 3자리 안팎, 내림 → 가진 것보다 크게 보이지 않게). 수선의 G.fmt와 따로.
  //   ko 15000 → 1.5만 · 1000000 → 100만, en 15000 → 15K · 1000000 → 1M, zh는 万/亿
  Fan.fmt = (n, lang) => {
    lang = lang || G.lang || 'ko';
    if (!Number.isFinite(n)) return n > 0 ? '∞' : '0';
    const neg = n < 0 ? '-' : '';
    n = Math.floor(Math.abs(n));
    if (n < 1e4) return neg + n;
    const U = lang === 'en' ? [[1e3, 'K'], [1e6, 'M'], [1e9, 'B'], [1e12, 'T']]
      : lang === 'ko' ? [[1e4, '만'], [1e8, '억'], [1e12, '조']] : [[1e4, '万'], [1e8, '亿'], [1e12, '兆']];
    const lim = lang === 'en' ? 1000 : 10000;
    for (let i = 0; i < U.length; i++) {
      const [v, s] = U[i], x = n / v;
      if (x >= lim && i < U.length - 1) continue;
      if (x >= lim * 10) break;
      const t = x < 100 ? Math.floor(x * 10) / 10 : Math.floor(x);
      return neg + t + s;
    }
    return neg + n.toExponential(1);
  };

  Fan.nextStage = id => {
    const L = FD.stageList(), i = FD.stageIndex(id);
    return i < 0 || i + 1 >= L.length ? null : L[i + 1].id;
  };

  // 처음 깰 때만 보상 · 해금. 이미 깬 곳이면 rewards는 null
  // now: 집계(Fan.count)에 쓰는 시각(틱은 넘겨 준다, 빼면 지금 시각)
  Fan.clearStage = (fan, id, now) => {
    const i = FD.stageIndex(id), prev = FD.stageIndex(fan.best);
    if (i < 0 || i <= prev) return { rewards: null, unlocks: [] };
    const rewards = Fan.clearReward(id);
    for (const k in rewards) if (k !== 'gear') fan.cur[k] += rewards[k];
    fan.best = id;
    if (rewards.gear && Fan.rollGear) Fan.rollGear(fan, rewards.gear);   // 장비는 재화가 아니라 가방으로(이 스테이지 기준 품질)
    if (Fan.count) Fan.count(fan, 'clear', 1, now);
    const unlocks = [];
    for (const k in Fan.UNLOCK) {
      if (!fan.unlocked[k] && FD.stageIndex(Fan.UNLOCK[k]) <= i) { fan.unlocked[k] = true; unlocks.push(k); }
    }
    if (Fan.mailMilestone) Fan.mailMilestone(fan, prev, i, now);   // 가짜 공지 우편(mail.js)
    // 동료 합류(처음 몇 스테이지): 없는 영웅만 · 빈 진형 칸에 바로 넣는다
    const jid = Fan.JOINS && Fan.JOINS[id];
    if (jid && FD.HERO[jid] && !fan.heroes[jid]) {
      Fan.addCopy(fan, jid);
      const k = fan.team.indexOf(null);
      if (k >= 0) fan.team[k] = jid;
      return { rewards, unlocks, joins: [jid] };
    }
    return { rewards, unlocks };
  };

  // 앞(아직 안 깬 첫 스테이지)에 서 있을 때만: 평소 첫 클리어 그대로 처리하고 다음으로 넘어간다. 아니면 null
  Fan.skipStage = (fan, now) => {
    const i = FD.stageIndex(fan.stage);
    if (i < 0 || i !== FD.stageIndex(fan.best) + 1) return null;
    const stage = fan.stage, r = Fan.clearStage(fan, stage, now), next = Fan.nextStage(stage);
    // sim.js의 첫 클리어와 같은 사건: fanClear + 해금마다 fanUnlock, 마지막 스테이지면 멈춤(엔딩)
    const events = [{ type: 'fanClear', stage, rewards: r.rewards }];
    for (const key of r.unlocks) events.push({ type: 'fanUnlock', key, stage });
    for (const hero of r.joins || []) events.push({ type: 'fanJoin', hero, stage });
    if (next) fan.stage = next; else fan.stats.stopped = true;
    if (Fan.dropBattle) Fan.dropBattle(fan);
    return { stage: fan.best, rewards: r.rewards, unlocks: r.unlocks, events };
  };

  // 깬 곳까지의 해금을 모두 연다(사건 없음) — 해금이 새로 생기기 전의 저장을 불러올 때
  Fan.syncUnlocks = fan => {
    const i = FD.stageIndex(fan.best);
    for (const k in Fan.UNLOCK) if (i >= 0 && FD.stageIndex(Fan.UNLOCK[k]) <= i) fan.unlocked[k] = true;
    return fan;
  };

  // 트레이너 gate용: 가장 멀리 깬 장(없으면 0)
  Fan.chapterOf = fan => {
    const i = FD.stageIndex(fan.best);
    return i < 0 ? 0 : FD.stageList()[i].ch;
  };

  // 게임 시각: 실제 시각 + 배속으로 앞선 만큼(fan.clockOff). 판타지 함수에 넘길 시각은 모두 이것(G.Clock.fanNow)
  Fan.gameNow = (fan, realNow) => realNow + ((fan && fan.clockOff) || 0);
  // 현지 날짜 YYYY-MM-DD
  Fan.dayKey = now => {
    const d = new Date(now), p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  // 날짜가 앞으로 바뀌었으면 하루 기록을 비운다. 바뀌었으면 true
  //   열쇠(YYYY-MM-DD)는 글자 비교 → 시계가 뒤로 가도 비우지 않는다(옛 저장의 day 0은 글자가 아니라 처음 한 번 구른다)
  Fan.rollDay = (fan, now) => {
    const k = Fan.dayKey(now);
    if (typeof fan.day === 'string' && k <= fan.day) return false;
    fan.day = k; fan.daily = {};
    return true;
  };
})();
