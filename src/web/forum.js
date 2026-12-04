'use strict';
// 브라우저 앱 「누리창」 속 가짜 커뮤니티 「꼼수마당」 — 트레이너 사용자들이 기능을 요청하는 게시판.
//   예전 개발 도구 IDE 안 요청 게시판을 옮긴 것(2026-12-04 사용자 요청: 「IDE 최하단 요청 게시판은 없애고 바탕화면에 의뢰용 인터넷 페이지」).
//   보이는 모양만 바뀐다 — 규칙(카드 상태 · 배정 · 대기열)은 G.Dev 그대로(Dev.card · DevView.pick). DOM 없음(시험 대상), 화면은 src/web/view.js.
G.Forum = G.Forum || {};
(() => {
  const F = G.Forum;
  // 글 순서 = 예전 게시판 묶음 순서
  F.GRPS = ['pay', 'spd', 'res', 'idle', 'fight', 'luck', 'show', 'duel', 'skip', 'quest', 's3', 'auto'];
  F.URL = 'https://kkomsu.test/board/request';

  // 같은 글자 → 같은 수(FNV-1a 32비트). 닉네임 · 댓글 수 흔들기에만 쓴다(게임 난수와 무관)
  F.hash = s => {
    let x = 0x811c9dc5;
    for (const ch of String(s)) { x ^= ch.codePointAt(0); x = Math.imul(x, 0x01000193) >>> 0; }
    return x >>> 0;
  };
  // 지어낸 닉네임(모든 언어 같은 영문 핸들): 형용사 + 직업/몬스터 + 두 자리 수
  F.NICK_A = ['Sleepy', 'Lazy', 'Turbo', 'Midnight', 'Broke', 'Grumpy', 'Pixel', 'Coffee', 'Comfy', 'Idle', 'Lucky', 'Salty', 'Tiny', 'Rusty', 'Hasty', 'Quiet'];
  F.NICK_B = ['Knight', 'Slime', 'Paladin', 'Goblin', 'Bard', 'Mage', 'Potato', 'Tanker', 'Healer', 'Rogue', 'Wyvern', 'Squire'];
  F.nick = (id, salt) => {
    const x = F.hash(id + '#' + (salt || 0));
    return F.NICK_A[x % F.NICK_A.length] + F.NICK_B[(x >>> 8) % F.NICK_B.length] + String(10 + ((x >>> 16) % 90));
  };

  // 글 상태(배지): 대기열 > 고장 > 개발 중 · 배포 대기 · 배포됨 · 요청 부족 · 잠김 · 새 요청
  //   new = 아직 손대지 않은 열린 요청 · live = 배포됨(다음 단계가 열려 있으면 「개발 시작」으로 이어서) · few = 사용자 수가 모자라 아직 요청이 덜 옴
  F.STATUS = ['new', 'live', 'dev', 'queued', 'ready', 'broken', 'few', 'locked'];
  F.status = (c, ctx) => {
    if (!c) return null;
    const o = ctx || {};
    if (o.queued >= 0) return 'queued';
    if (c.state === 'ready') return 'ready';
    if (c.state === 'dev') return 'dev';
    if (c.fix && c.state !== 'gated') return 'broken';
    if (c.state === 'done') return 'live';
    if (c.state === 'gated') return o.owned ? 'live' : c.why && c.why.key === 'dev.gate.ask' ? 'few' : 'locked';
    return o.owned ? 'live' : 'new';
  };
  // 정렬: 할 수 있는 글이 위(배포 대기 → 새 요청 · 고장 → 다음 단계) → 진행 중 → 아직 못 하는 것 → 다 끝난 것
  const RANK = { ready: 0, new: 1, broken: 1, live: 2, dev: 3, queued: 3, few: 4, locked: 5 };

  const ownedOf = (w, id) => !!(w && w.mp2 && w.mp2.owned && w.mp2.owned[id]);
  // 카드 → 글 칸. c = Dev.card 결과(없으면 지금 세계로 만든다)
  //   up(추천) = 요청 수(사용자 × 기능 사용자 가중) · comments = 기능 크기(묶음 단계) + 요청 수 + 닉네임 해시 조금
  F.post = (w, id, c) => {
    const Dev = G.Dev, P = Dev.PROJ[id];
    if (!P) return null;
    c = c || Dev.card(w, id);
    const dev = w && w.dev, queued = dev && Array.isArray(dev.queue) ? dev.queue.indexOf(id) : -1;
    const owned = ownedOf(w, id), st = F.status(c, { queued, owned });
    const req = c.req || 0;
    return {
      id, grp: P.grp, tier: P.need, nick: F.nick(id), titleKey: 'web.t.' + id, status: st,
      up: req, comments: 2 + P.need * 4 + Math.floor(req / 25) + (F.hash(id) % 4),
      done: c.state === 'done', fix: !!c.fix, queued, owned,
      // 「개발 시작」 = 예전 카드 누르기(DevView.pick): 열린 글만. 배포 대기는 「배포」
      canStart: c.state === 'open' && queued < 0, canShip: c.state === 'ready',
      why: c.state === 'gated' ? c.why : null,
      pts: c.pts || 0, need: c.need || 0,
    };
  };
  // 게시판 전체(정렬됨)
  F.posts = w => {
    const Dev = G.Dev, out = [];
    for (const g of F.GRPS) for (const id in Dev.PROJ) if (Dev.PROJ[id].grp === g) out.push(F.post(w, id));
    const rk = p => (p.done ? 9 : RANK[p.status]);
    return out.map((p, i) => [p, i]).sort((a, b) => (rk(a[0]) - rk(b[0])) || (a[1] - b[1])).map(x => x[0]);
  };

  // 새 요청 알림(아이콘 · 작업 표시줄 점, 글의 NEW): 열린 새 요청 중 브라우저에서 아직 못 본 것. 본 목록은 w.dev.ui.web(저장됨)
  const seenOf = w => {
    const u = w && w.dev && w.dev.ui;
    if (!u) return [];
    if (!Array.isArray(u.web)) u.web = [];
    return u.web;
  };
  F.newIds = w => {
    if (!w || !w.dev || !G.Dev) return [];
    if (G.Flow && !G.Flow.webOpen(w)) return [];   // 브라우저가 아직 안 나왔으면(새 게임 첫 작업 전) 알림도 없다
    const seen = seenOf(w), out = [];
    for (const id in G.Dev.PROJ) {
      if (seen.includes(id)) continue;
      const p = F.post(w, id);
      if (p && p.status === 'new') out.push(id);
    }
    return out;
  };
  F.markSeen = (w, ids) => {
    const seen = seenOf(w);
    for (const id of ids || F.newIds(w)) if (G.Dev.PROJ[id] && !seen.includes(id)) seen.push(id);
    return seen;
  };
})();
