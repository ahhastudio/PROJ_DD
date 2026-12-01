'use strict';
// 우편 — 보상 우편함(최대 100통) + 가짜 운영 공지(점검 사과문 등, 특정 시점에 도착). DOM 없음.
// 상태: fan.mail = { list:[{id, key, vars, rewards, at, read, claimed}], nextId }
// 글: 제목 'fan.mail.<key>.t' · 본문 'fan.mail.<key>.b' ({n} 같은 자리는 vars)
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  Fan.MAIL_CAP = 100;
  Fan.MAIL_WARN = 90;   // 이만큼 차면 화면에 「곧 넘쳐요」

  // 가짜 공지 표. on: 'new'(새 게임) · stage(처음 그 스테이지를 깰 때). 보상은 사과 선물(시작값, Task 9에서 맞춤)
  Fan.NOTICES = [
    { key: 'welcome', on: 'new', rewards: { dia: 100, gold: 3000, flyer: 2 } },
    { key: 'maint', on: 'stage', stage: '5-1', rewards: { dia: 60, flyer: 1 } },
    { key: 'patch', on: 'stage', stage: '10-1', rewards: { dia: 60, dust: 30 } },
    { key: 'survey', on: 'stage', stage: '15-1', rewards: { dia: 80, gold: 10000 } },
  ];
  FD.addTextKeys(['fan.mail.title', 'fan.mail.weekly.t', 'fan.mail.weekly.b']);   // journalEnd 글은 journal.js가 더한다   // weekly: 주간 임무 상자(우편으로 배달)
  for (const n of Fan.NOTICES) FD.addTextKeys(['fan.mail.' + n.key + '.t', 'fan.mail.' + n.key + '.b']);

  Fan.newMail = () => ({ list: [], nextId: 1 });
  const ensure = fan => { if (!fan.mail || !Array.isArray(fan.mail.list)) fan.mail = Fan.newMail(); return fan.mail; };
  const hasRewards = m => Object.keys(m.rewards).length > 0;
  const find = (fan, id) => ensure(fan).list.find(m => m.id === id) || null;

  // 우편 한 통. 100통이 넘으면 오래된 것부터: 받은(또는 보상 없는) 우편 → 그래도 넘치면 가장 오래된 것
  // (밀려난 안 받은 보상은 잃지 않게 바로 지급한다)
  Fan.mailSend = (fan, { key, vars, rewards, now } = {}) => {
    const ml = ensure(fan), r = {};
    for (const k in rewards || {}) if (Number.isFinite(rewards[k]) && rewards[k] > 0) r[k] = rewards[k];
    const m = { id: ml.nextId++, key: String(key), vars: Object.assign({}, vars), rewards: r, at: Number.isFinite(now) ? now : Date.now(), read: false, claimed: false };
    ml.list.push(m);
    while (ml.list.length > Fan.MAIL_CAP) {
      let i = ml.list.findIndex(x => x !== m && (x.claimed || !hasRewards(x)));
      if (i < 0) i = ml.list.findIndex(x => x !== m);
      const [d] = ml.list.splice(i, 1);
      if (!d.claimed && hasRewards(d)) Fan.payRewards(fan, d.rewards);
    }
    return m;
  };

  // 표에 있는 공지를 보낸다
  Fan.mailNotice = (fan, key, now) => {
    const n = Fan.NOTICES.find(x => x.key === key);
    return n ? Fan.mailSend(fan, { key: n.key, rewards: n.rewards, now }) : null;
  };
  // 스테이지 사건: 이전 최고(prev)에서 지금(cur)으로 올라가며 지난 곳의 공지(스테이지 번호 기준, 한 번만 지난다)
  Fan.mailMilestone = (fan, prevIdx, curIdx, now) => {
    for (const n of Fan.NOTICES) {
      if (n.on !== 'stage') continue;
      const i = FD.stageIndex(n.stage);
      if (i > prevIdx && i <= curIdx) Fan.mailNotice(fan, n.key, now);
    }
  };

  // 새 것이 위로
  Fan.mailList = fan => ensure(fan).list.slice().sort((a, b) => b.id - a.id);
  Fan.mailRead = (fan, id) => { const m = find(fan, id); if (!m) return false; m.read = true; return true; };

  Fan.mailClaim = (fan, id) => {
    const m = find(fan, id);
    if (!m || m.claimed || !hasRewards(m)) return null;
    m.claimed = true; m.read = true;
    Fan.payRewards(fan, m.rewards);
    return { id, rewards: Object.assign({}, m.rewards) };
  };
  // 보상이 있는 우편만 받는다(보상 없는 우편은 읽음 표시도 안 건드림). { count, rewards(합) }
  Fan.mailClaimAll = fan => {
    const sum = {};
    let count = 0;
    for (const m of ensure(fan).list) {
      const r = Fan.mailClaim(fan, m.id);
      if (!r) continue;
      count++;
      for (const k in r.rewards) sum[k] = (sum[k] || 0) + r.rewards[k];
    }
    return { count, rewards: sum };
  };
  // 안 받은 보상이 있는 우편 수
  Fan.mailPending = fan => ensure(fan).list.filter(m => hasRewards(m) && !m.claimed).length;
  Fan.mailUnread = fan => ensure(fan).list.filter(m => !m.read).length;
  // 읽었고 받을 것이 없는 우편을 모두 지운다 → 지운 수
  Fan.mailDeleteRead = fan => {
    const ml = ensure(fan), before = ml.list.length;
    ml.list = ml.list.filter(m => !(m.read && (!hasRewards(m) || m.claimed)));
    return before - ml.list.length;
  };
  // 읽고 받은(또는 보상 없는) 것만 지운다
  Fan.mailDelete = (fan, id) => {
    const ml = ensure(fan), m = find(fan, id);
    if (!m || !m.read || (hasRewards(m) && !m.claimed)) return false;
    ml.list.splice(ml.list.indexOf(m), 1);
    return true;
  };
})();
