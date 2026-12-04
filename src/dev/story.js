'use strict';
// 이야기 — 사건 2지선다 · 게임사 대응 단계 · 풍자 엔딩 · 개발 노하우 자리. DOM 없음.
// 시계는 실제로 돌아간 접속 시간(dev.t.online, patch.js가 민다)이다. 판타지 상태(fan)에는 아무것도 쓰지 않는다.
// 사건은 기다려도 벌이 없다: 고를 때까지 그대로 있고, 그동안 다음 사건 시계는 멈춘다.
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev, CFG = () => Dev.CFG;
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const fam = (dev, k) => Dev.fam(dev, k);
  const clampR = r => Math.max(1, Math.min(5, r));
  const CM_SEC = 120;          // us.cm: 2분 뒤 자동 응답
  const MEME_P = 0.25;         // us.meme: 별점 테러가 사용자 +로 바뀔 확률
  const MEME_USERS = 0.05;     //   그때 사용자 +비율
  const NUDGE_MAX = 4;         // stageNudge는 4까지(5 = 엔딩은 사용자 문턱 + us.thatapp만)

  // 효과 어휘: money = 지금 수입 n분치 · users = 비율 · rating = ± · pts = 지금 칸 필요 진행량의 비율 · stageNudge = 단계 +n
  const E = (id, minStage, w, a, b) => ({ id, minStage, w, a: { eff: a }, b: { eff: b } });
  Dev.EVENTS = [
    E('bomb', 0, 3, { rating: -0.1, money: -5 }, { rating: -0.4 }),            // 별점 테러 → 사과문 / 무시
    E('donate', 0, 2, { money: 15 }, { rating: 0.15 }),                         // 「커피 사 주세요」 후원 메일 → 받는다 / 사양
    E('flood', 0, 3, { pts: 0.25, rating: -0.1 }, { users: -0.03, rating: 0.05 }),   // 요청 폭주 → 야근 / 거절
    E('hacker', 2, 2, { money: -5, rating: 0.2 }, { rating: -0.15, stageNudge: 1 }), // 친절한 해커 제보 → 고침 / 모른 척
    E('stream', 1, 2, { users: 0.15, stageNudge: 1 }, { users: 0.03 }),         // 게임 방송 노출 → 홍보 / 조용히
    E('clone', 2, 2, { money: -10, rating: 0.1 }, { users: -0.08 }),            // 가짜 복제 앱 → 신고 / 무시
    E('wiki', 2, 2, { users: 0.08, pts: 0.1 }, { rating: 0.05 }),               // 사용자 공략 위키 → 공식 링크 / 그냥 둠
    E('letter', 3, 2, { money: -20 }, { users: 0.05, stageNudge: 1 }),          // 경고장 → 정중한 답장 / 침묵
    // 템포 2차(2026-12-03): 게임사의 새 대응 · 커뮤니티 반응 — 뒤쪽 단계에 깔아 처음 뜰 때마다 「새로운 것」
    E('detect', 2, 2, { money: -5, rating: 0.1 }, { rating: -0.15 }),           // 탐지 강화 → 우회 패치 / 모른 척
    E('tuber', 2, 2, { users: 0.05, rating: -0.05 }, { rating: 0.05 }),         // 밈 영상 → 퍼 나르기 / 모른 척
    E('warn', 3, 2, { rating: 0.1 }, { users: 0.04, rating: -0.1 }),            // 계정 경고 공지 → 안심 공지 / 「경고 메일 인증」 놀이
    E('official', 3, 2, { users: 0.04 }, { rating: 0.15 }),                     // 공식 편의 기능 예고 → 「원조」 배지 / 축하 글
    E('fanart', 3, 2, { users: 0.03, rating: 0.1 }, { rating: 0.05 }),          // 팬아트 → 공식 마스코트 / 보관
    E('press', 4, 2, { users: 0.04, money: 10 }, { rating: 0.1 }),              // 웹진 기사 → 인터뷰 / 사양
    E('offer', 4, 2, { rating: 0.1 }, { money: 20 }),                           // 게임사 스카우트 → 웃으며 거절 / 연봉만 묻기
    E('server', 4, 2, { money: -8 }, { users: -0.02, rating: -0.1 }),           // 서버비 폭탄 → 낸다 / 확인 줄이기
    E('award', 4, 2, { users: 0.03, rating: 0.1 }, { rating: 0.05 }),           // 「올해의 수상한 프로그램」 후보 → 시상식 / 소감만
    E('tax', 4, 2, { money: -6 }, { pts: -0.15 }),                              // 세무서 안내문 → 세무사 / 직접(개발이 밀린다)
    E('boss', 4, 2, { rating: 0.1 }, { users: 0.05, rating: -0.1 }),            // 게임사 대표 방송 사고 → 못 본 척 / 박제
    E('ending', 5, 0, {}, {}),                                                  // 마지막 사건: 두 선택 모두 엔딩(글만 다름)
  ];
  Dev.EVENT = {};
  for (const e of Dev.EVENTS) Dev.EVENT[e.id] = e;

  // 장 — 지금은 한 장만. 다음 장 목록은 비어 있다(화면은 「곧 지원」)
  Dev.CHAPTERS = [{ id: 'fan', gameKey: 'app.fantasy' }];
  Dev.NEXT = [];
  // 노하우 할인율(다음 장의 트리 값 · 분석량에 곱할 자리)
  Dev.knowhowRate = k => Math.max(0.25, 1 / (1 + 0.02 * Math.max(0, num(k, 0))));
  // 1장 안에서는 1: 가진 노하우는 다음 장(career.ch > 1)에서만 쓴다
  Dev.knowhowMul = dev => {
    const c = dev && dev.career;
    return c && num(c.ch, 1) > 1 ? Dev.knowhowRate(c.knowhow) : 1;
  };
  // 사기 뒤 훅(tree.js Dev.buy가 부른다): 「다음 게임」 폴더 = 노드 레벨 합을 노하우로
  Dev.afterBuy = (w, id) => {
    const dev = w && w.dev;
    if (!dev || id !== 'core.nextgame') return;
    let sum = 0;
    for (const k in dev.nodes || {}) if (Dev.NODE[k] && Number.isInteger(dev.nodes[k])) sum += dev.nodes[k];
    if (!dev.career || typeof dev.career !== 'object') dev.career = { ch: 1, knowhow: 0 };
    dev.career.knowhow = sum;
  };

  const evState = dev => {
    if (!dev.ev || typeof dev.ev !== 'object') dev.ev = { cur: null, nextAt: 0, last: {}, n: 0, at: 0 };
    const s = dev.ev;
    if (!s.last || typeof s.last !== 'object') s.last = {};
    if (s.cur != null && !Dev.EVENT[s.cur]) s.cur = null;
    s.n = Math.max(0, num(s.n, 0) | 0);
    return s;
  };
  const rngOf = (dev, salt) => G.rng(((num(dev.seed, 1) | 0) + num(dev.ev.n, 0) * 104729 + salt) >>> 0);
  const mail = (dev, k) => {
    if (!Array.isArray(dev.inbox)) dev.inbox = [];
    dev.inbox.push({ k, ids: [], at: Math.floor(num(dev.t && dev.t.online, 0)) });
    while (dev.inbox.length > 50) dev.inbox.shift();
  };
  const roll = dev => {
    const [lo, hi] = CFG().eventMin, r = rngOf(dev, 31);
    return (lo + (hi - lo) * r.next()) * 60;
  };
  const online = dev => num(dev.t && dev.t.online, 0);

  // 단계를 to로 올린다(내려가지 않는다). 지난 단계마다 수신함 글 + 사건
  const raiseStage = (dev, to, ev) => {
    const from = Math.max(0, dev.stage | 0);
    if (!(to > from)) return;
    for (let s = from + 1; s <= to; s++) { mail(dev, 'dev.mail.stage' + s); ev.push({ type: 'devStage', stage: s }); }
    dev.stage = to;
  };
  // 사용자 문턱으로 본 단계: 단계 5(사용률 100% = 99.5% 이상)는 us.thatapp을 가진 때만
  Dev.stageOf = w => {
    const dev = w && w.dev, k = Dev.pbMul ? Dev.pbMul(dev) : 1, U = CFG().stageUsers.map(x => x * k), u = Dev.usage(w) >= 1 ? U[U.length - 1] : num(dev && dev.users, 0);
    let i = 0;
    for (let k = 0; k < U.length; k++) if (u >= U[k]) i = k;
    return fam(dev, 'thatapp') ? i : Math.min(i, U.length - 2);
  };

  // 효과 적용 → 실제 변화량
  const apply = (w, e, pick) => {
    const dev = w.dev, eff = e[pick].eff, out = {};
    let rating = eff.rating || 0, users = eff.users || 0;
    // us.meme: 별점 테러(무시든 사과든)의 별점 피해가 25%로 사용자 +로 바뀐다
    if (e.id === 'bomb' && fam(dev, 'meme') && rngOf(dev, 77).next() < MEME_P) { rating = 0; users += MEME_USERS; out.meme = true; }
    if (eff.money) {
      const d = Dev.income(w) * 60 * eff.money, m0 = Math.max(0, num(dev.money, 0));
      dev.money = Math.max(0, m0 + d);
      if (dev.money > m0) dev.stats.earned = num(dev.stats.earned, 0) + (dev.money - m0);
      out.money = dev.money - m0;
    }
    if (users) {
      const u0 = Math.max(0, num(dev.users, 0));
      dev.users = Dev.capUsers(Math.max(0, u0 * (1 + users)), w);
      out.users = dev.users - u0;
    }
    if (rating) {
      const r0 = clampR(num(dev.rating, CFG().rating0));
      dev.rating = clampR(r0 + (rating < 0 ? rating * fam(dev, 'event.hit') : rating));   // qa.replies: 피해만 줄인다
      if (fam(dev, 'feature')) dev.rating = Math.max(dev.rating, 3.5);
      out.rating = dev.rating - r0;
    }
    if (eff.pts) {
      let sum = 0;
      dev.prog = dev.prog || {};
      for (const s of dev.slots || []) {
        const nx = s && s.p != null && Dev.PROJ[s.p] && Dev.next(w, s.p);
        if (!nx || Dev.gated(w, s.p, nx.step)) continue;
        const cur = num(dev.prog[nx.key], 0), nv = Math.max(0, Math.min(nx.need, cur + nx.need * eff.pts));
        Dev.setProg(dev, nx.key, nv); sum += nv - cur;
      }
      out.pts = sum;
    }
    if (eff.stageNudge) {
      const s0 = dev.stage | 0, ev = [];
      raiseStage(dev, Math.min(NUDGE_MAX, s0 + eff.stageNudge), ev);
      out.stage = (dev.stage | 0) - s0;
      out.ev = ev;
    }
    return out;
  };

  // 고르기: 지금 사건에만. 효과 → 다음 사건 시각. 엔딩이면 ended
  Dev.choose = (w, pick) => {
    const dev = w && w.dev;
    if (!dev || typeof dev !== 'object' || (pick !== 'a' && pick !== 'b')) return { ok: false };
    const s = evState(dev), e = s.cur && Dev.EVENT[s.cur];
    if (!e) return { ok: false };
    dev.stats = dev.stats || { earned: 0, dev: 0, done: 0 };
    const eff = apply(w, e, pick);
    s.last[e.id] = pick;
    s.cur = null;
    s.n++;
    s.nextAt = online(dev) + roll(dev);
    if (e.id === 'ending') {
      dev.ended = true;
      eff.ending = true;
      if (dev.ui && typeof dev.ui === 'object') dev.ui.endOpen = true;
    }
    return { ok: true, id: e.id, pick, eff };
  };

  // 다음 사건 고르기: 지금 단계에서 나올 수 있는 것 중 무게로(바로 앞 사건은 피한다)
  const pickEvent = dev => {
    const st = dev.stage | 0, prev = dev.ev.prev;
    // 템포(2026-12-03): 아직 안 본 사건이 있으면 그것부터 — 사건마다 처음 한 번은 「새로운 것」이 된다
    let pool = Dev.EVENTS.filter(e => e.w > 0 && e.minStage <= st && !dev.ev.last[e.id] && e.id !== prev);
    if (!pool.length) pool = Dev.EVENTS.filter(e => e.w > 0 && e.minStage <= st && e.id !== prev);
    if (!pool.length) pool = Dev.EVENTS.filter(e => e.w > 0 && e.minStage <= st);
    const tot = pool.reduce((a, e) => a + e.w, 0);
    let x = rngOf(dev, 53).next() * tot;
    for (const e of pool) { x -= e.w; if (x < 0) return e; }
    return pool[pool.length - 1];
  };
  const show = (dev, id, ev) => {
    dev.ev.cur = id; dev.ev.at = online(dev); dev.ev.prev = id;
    ev.push({ type: 'devEv', id });
  };

  // Dev.tick이 매 틱 부른다(patch.js가 접속 시계를 민 뒤). sec는 쓰지 않고 dev.t.online을 본다
  Dev.storyTick = (w, sec) => {
    const ev = [], dev = w && w.dev;
    if (!dev || typeof dev !== 'object') return ev;
    if (!dev.t || typeof dev.t !== 'object') dev.t = { online: 0 };
    if (!(w.mp2 && G.MP) && sec > 0) dev.t.online = online(dev) + sec;   // patchTick이 시계를 밀지 못한 세계
    const s = evState(dev);
    raiseStage(dev, Math.max(dev.stage | 0, Dev.stageOf(w)), ev);
    // 엔딩: 단계 5에 닿으면 마지막 사건이 기다리던 사건보다 앞선다
    if ((dev.stage | 0) >= 5 && !dev.ended) {
      if (s.cur !== 'ending') show(dev, 'ending', ev);
      return ev;
    }
    const t = online(dev);
    if (s.cur) {
      if (s.cur !== 'ending' && fam(dev, 'cm') && t - num(s.at, t) >= CM_SEC - 1e-9) {
        const id = s.cur, pick = s.last[id] === 'b' ? 'b' : 'a', r = Dev.choose(w, pick);
        if (r.eff.ev) ev.push(...r.eff.ev);
        ev.push({ type: 'devEvAuto', id, pick, eff: r.eff });
      }
      return ev;
    }
    if (!(num(dev.stats && dev.stats.done, 0) >= 1)) return ev;   // 첫 배포 전에는 사건이 없다
    // 사용자를 끌지 않는 기능(결제 우회)만 배포했으면 아직 — 사건은 트레이너 사용자들 이야기다
    const own = w && w.mp2 && w.mp2.owned ? Object.keys(w.mp2.owned).filter(id => Dev.PROJ[id]) : [];
    if (own.length && own.every(id => !(Dev.PROJ[id].users > 0))) return ev;
    // 첫 사건은 eventFirst분 뒤(템포: 첫 배포 뒤 빈 구간을 메운다), 그 뒤는 eventMin 사이 무작위
    if (!(s.nextAt > 0)) { s.nextAt = t + (s.n === 0 && CFG().eventFirst > 0 ? CFG().eventFirst * 60 : roll(dev)); return ev; }
    if (t >= s.nextAt) show(dev, pickEvent(dev).id, ev);
    return ev;
  };
})();
