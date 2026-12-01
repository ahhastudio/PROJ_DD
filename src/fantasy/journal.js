'use strict';
// 원정 수첩 — 28일 시즌, 30레벨(100점마다 1레벨). 무료 줄 + 보여 주기만 하는 프리미엄 줄. DOM 없음.
//   점수는 임무(일일 · 주간)를 받을 때 tasks.js가 Fan.journalXp로 더한다. 진짜 결제는 없다 → journalBuy는 늘 실패.
//   프리미엄 칸은 fan.journal.premium || mods.flag('journalPremium')일 때만 받는다(지금은 늘 거짓, 트레이너 자리).
//   시즌 열쇠 = 날 번호를 28로 내린 날의 dayKey(글자 비교 → 앞으로만). 새 시즌이 되면 못 받은 무료 보상은 우편 한 통.
// 다이아는 무료 줄 5레벨마다 30(시즌 합 180)이 이 파일의 전부다. 프리미엄 줄에는 다이아가 없다.
// 상태: fan.journal = { season, xp, free:{lv:true}, prem:{lv:true}, premium }
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  const LV = 30;

  // 줄 만들기(시작값): 1~4 번갈아 골드 · 가루 · 주화 · 먹이, 5의 배수는 다이아 30(+10 · 20 · 30레벨에 전단)
  const freeRow = lv => {
    const k = lv % 5;
    if (k === 1) return { gold: 2000 + 200 * lv };
    if (k === 2) return { dust: 10 + lv };
    if (k === 3) return { coin: 20 + 2 * lv };
    if (k === 4) return { treat: 5 + lv };
    const r = { dia: 30 };
    if (lv % 10 === 0) r.flyer = lv === 30 ? 2 : 1;
    return r;
  };
  const premRow = lv => {
    const k = lv % 5;
    if (k === 1) return { gold: 4000 + 400 * lv };
    if (k === 2) return { stone: 40 + 4 * lv };
    if (k === 3) return { dust: 30 + 2 * lv };
    if (k === 4) return { trophy: 20 + 2 * lv };
    const r = { medal: 30 + lv };
    if (lv % 10 === 0) { r.flyer = lv === 30 ? 3 : 2; r.badge = 1; }
    return r;
  };
  const rows = f => Array.from({ length: LV }, (_, i) => f(i + 1));
  Fan.JOURNAL = { days: 28, levels: LV, xpPer: 100, free: rows(freeRow), prem: rows(premRow) };
  FD.addTextKeys(['fan.jn.title', 'fan.jn.free', 'fan.jn.prem', 'fan.jn.buy', 'fan.jn.lv', 'fan.jn.claim', 'fan.jn.claimAll', 'fan.jn.season', 'fan.jn.locked',
    'fan.mail.journalEnd.t', 'fan.mail.journalEnd.b']);

  Fan.newJournal = () => ({ season: '', xp: 0, free: {}, prem: {}, premium: false });
  const ensure = fan => { if (!fan.journal || typeof fan.journal !== 'object') fan.journal = Fan.newJournal(); return fan.journal; };

  // 이 시각이 속한 시즌(날 번호를 28로 내린 날의 dayKey)
  Fan.journalSeason = now => {
    const d = new Date(now), n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    return new Date((n - (((n % 28) + 28) % 28)) * 86400000).toISOString().slice(0, 10);
  };
  // 시즌까지 남은 날(오늘 포함)
  Fan.journalDaysLeft = now => {
    const d = new Date(now), n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    return 28 - (((n % 28) + 28) % 28);
  };

  const levelOf = j => Math.min(LV, Math.floor(j.xp / Fan.JOURNAL.xpPer));
  const sumFree = (j, lvMax) => {
    const sum = {};
    for (let lv = 1; lv <= lvMax; lv++) if (!j.free[lv]) for (const k in Fan.JOURNAL.free[lv - 1]) sum[k] = (sum[k] || 0) + Fan.JOURNAL.free[lv - 1][k];
    return sum;
  };
  // 시즌이 앞으로 바뀌었으면 비운다. 못 받은 무료 보상은 우편 한 통(우편이 없으면 바로 지급)
  const roll = (fan, now) => {
    const j = ensure(fan), sk = Fan.journalSeason(now);
    if (typeof j.season !== 'string' || sk > j.season) {
      if (j.season) {
        const rw = sumFree(j, levelOf(j));
        if (Object.keys(rw).length) {
          if (Fan.mailSend) Fan.mailSend(fan, { key: 'journalEnd', vars: { n: levelOf(j) }, rewards: rw, now });
          else Fan.payRewards(fan, rw);
        }
      }
      j.season = sk; j.xp = 0; j.free = {}; j.prem = {};
    }
    return j;
  };
  Fan.journalState = (fan, now = Date.now()) => roll(fan, now);
  Fan.journalLevel = (fan, now = Date.now()) => levelOf(roll(fan, now));

  // 임무 점수 더하기(tasks.js의 taskClaim이 부른다). 30레벨(3000점)이 상한
  //   수첩이 열리기 전(2-1 전)에는 점수를 쌓지 않는다
  Fan.journalXp = (fan, n, now = Date.now()) => {
    if (!fan.unlocked || !fan.unlocked.journal) return fan.journal && Number.isFinite(fan.journal.xp) ? fan.journal.xp : 0;
    const j = roll(fan, now);
    if (Number.isFinite(n) && n > 0) j.xp = Math.min(LV * Fan.JOURNAL.xpPer, j.xp + Math.floor(n));
    return j.xp;
  };

  const premOpen = (j, mods) => !!(j.premium || (mods && mods.flag && mods.flag('journalPremium')));
  // 한 칸 받기. track 'free'(기본) | 'prem'. 레벨이 모자라거나 받았거나 프리미엄이 닫혔으면 null
  Fan.journalClaim = (fan, lv, now = Date.now(), mods, track = 'free') => {
    const j = roll(fan, now);
    if (track !== 'free' && track !== 'prem') return null;
    if (!Number.isInteger(lv) || lv < 1 || lv > LV || lv > levelOf(j) || j[track][lv]) return null;
    if (track === 'prem' && !premOpen(j, mods)) return null;
    j[track][lv] = true;
    const rewards = Object.assign({}, Fan.JOURNAL[track][lv - 1]);
    Fan.payRewards(fan, rewards);
    return { lv, track, rewards };
  };
  // 무료 줄만 모두 받기(프리미엄이 열려 있으면 그 줄도). { count, rewards(합) }
  Fan.journalClaimAll = (fan, now = Date.now(), mods) => {
    const j = roll(fan, now), sum = {};
    let count = 0;
    for (const track of premOpen(j, mods) ? ['free', 'prem'] : ['free']) {
      for (let lv = 1; lv <= levelOf(j); lv++) {
        const r = Fan.journalClaim(fan, lv, now, mods, track);
        if (!r) continue;
        count++;
        for (const k in r.rewards) sum[k] = (sum[k] || 0) + r.rewards[k];
      }
    }
    return { count, rewards: sum };
  };
  // 받을 수 있는 칸 수(빨간 점)
  Fan.journalClaimable = (fan, now = Date.now(), mods) => {
    const j = roll(fan, now), L = levelOf(j);
    let n = 0;
    for (let lv = 1; lv <= L; lv++) { if (!j.free[lv]) n++; if (premOpen(j, mods) && !j.prem[lv]) n++; }
    return n;
  };
  // 프리미엄 구매 버튼: 가짜 결제라 늘 실패하고 상태는 그대로(오류 문구 돌림만 vip.fakeN에 쌓인다)
  Fan.journalBuy = fan => Fan.fakePurchase(fan, 'journal');
})();
