'use strict';
// 출석 — 30일 달력(받은 횟수로 칸을 센다, 30일 뒤 1일째로) + 처음 7번은 신규 보너스를 함께. 하루(현지 날짜) 한 번. DOM 없음.
G.Fan = G.Fan || {};
(() => {
  const Fan = G.Fan;

  // 달력 30칸 — 시작값(Task 9에서 맞춤): 골드가 기본, 3일마다 가루, 5일마다 다이아, 7일마다 전단, 30일째 큰 칸
  const cal = [];
  for (let d = 1; d <= 30; d++) {
    const r = { gold: 1500 + 100 * d };
    if (d % 3 === 0) r.dust = 10;
    if (d % 5 === 0) r.dia = 50;
    if (d % 7 === 0) r.flyer = 1;
    if (d === 30) { r.dia = 200; r.flyer = 3; }
    cal.push(r);
  }
  Fan.CHECKIN = {
    cal,
    newbie: [{ dia: 100 }, { flyer: 3 }, { gold: 20000, dust: 20 }, { dia: 150 }, { flyer: 5 }, { dust: 50, dia: 100 }, { flyer: 10, dia: 200 }],
  };

  Fan.newCheckin = () => ({ day: '', n: 0, newbie: 0 });
  const ensure = fan => {
    if (!fan.checkin || typeof fan.checkin !== 'object') fan.checkin = Fan.newCheckin();
    return fan.checkin;
  };

  // can: 오늘 받을 수 있나 · day: 다음(오늘) 받을 칸 1~30 · newbie: 다음 신규 보너스 번호 1~7(끝났으면 null)
  Fan.checkinState = (fan, now = Date.now()) => {
    const c = ensure(fan), N = Fan.CHECKIN;
    const can = Fan.dayKey(now) > c.day;   // 시계가 뒤로 가도 다시 받지 못한다
    const next = can ? c.n : c.n - 1;   // 오늘 받았으면 오늘 받은 칸을 보여 준다
    const day = (Math.max(0, next) % N.cal.length) + 1;
    const nb = can ? c.newbie : c.newbie - 1;
    // got: 이번 30일 칸 중 받은 칸 수 · nbGot: 받은 신규 보너스 수
    const got = can ? c.n % N.cal.length : ((c.n - 1) % N.cal.length) + 1;
    return { can, day, n: c.n, got, nbGot: Math.min(c.newbie, N.newbie.length), newbie: nb >= 0 && nb < N.newbie.length ? nb + 1 : null, reward: N.cal[day - 1], newbieReward: nb >= 0 && nb < N.newbie.length ? N.newbie[nb] : null };
  };

  Fan.checkinClaim = (fan, now = Date.now()) => {
    const c = ensure(fan), N = Fan.CHECKIN, k = Fan.dayKey(now);
    if (!(k > c.day)) return null;
    const day = (c.n % N.cal.length) + 1, reward = Object.assign({}, N.cal[day - 1]);
    let newbie = null;
    if (c.newbie < N.newbie.length) { newbie = Object.assign({}, N.newbie[c.newbie]); c.newbie++; }
    c.day = k; c.n++;
    Fan.payRewards(fan, reward);
    if (newbie) Fan.payRewards(fan, newbie);
    if (Fan.count) Fan.count(fan, 'checkin', 1, now);
    return { day, reward, newbie };
  };
})();
