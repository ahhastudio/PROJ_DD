'use strict';
// 판타지 「방치 용사단」 밸런스 봇: 화면 없이 며칠을 압축해 돌리고 "며칠째 몇 장"을 잰다(설계서 3-1).
//   node tools/fanbot.js [--days=30] [--seeds=1-8] [--spd=3] [--len=분(접속 길이 고정)] [--speed=2(전투 ×2)]
//     [--dia(하루 다이아 수입 · 지출 표)] [--after=N(엔딩 뒤 N일 더)]
// 하루 spd번(2~4) 접속하는 사람을 흉내 낸다. 접속 사이에는 창이 닫혀 있어 보급함만 쌓이고(12시간 상한),
// 접속 중(20~40분)에만 전투가 돈다. 시간은 모두 가짜 now(밀리초)로 흐른다 — 실제 대기 · Date.now() 없음.
// 앞에서 지면 게임 규칙대로 마지막으로 깬 곳으로 물러나 모은다(자동 재도전 10번마다). 봇은 정리(레벨 · 모집 · 각성)를
// 할 때마다 보스 도전을 누른다.
// 2단계 수입원도 접속마다 다 쓴다: 출석 · 우편 · 의뢰(questAuto) · 상점(다이아는 남겨 두고 전단 · 증표, 골드로 재료) ·
// 유대(기준 5명 밖의 가장 센 영웅을 칸에) · 첨탑(본 첨탑은 접속마다 몇 층, 진영 첨탑은 하루 한도까지) · 임무 · 상자 · 업적.
// 다이아는 출처별로 기록한다(tally.diaIn · diaOut) → 하루 수입 · 지출 표(--dia).
// 3단계 모드도 정리마다 쓴다(곁 전투는 시간을 쓰지 않고 끝까지 돌린다, 궁극기 자동): 전술 시험(데이터의 정답 — 다이아가 가장 빨리 드는 상한) ·
// 심층 탐사(체력 평균 0.5 아래면 샘 · 부활, 아니면 정예 > 전투 > 축복, 산 영웅 상위 5명, 지면 다음 정리에) · 사냥(하루 2번) ·
// 결투(하루 5번 가장 약한 상대) · 부적(진형마다 가장 좋은 것, 남는 주화로 강화) · 동반수(ember_kit, 먹이 전부) · 애장(진형의 champion 이상 가장 센 영웅부터) ·
// 수첩 모두 받기 · 모드 상점(정수 · 부적 · 먹이 · 전단 먼저). 정책 본체 = src/fantasy/automgr.js(G.FanAuto, ModPal 자동 관리 기능과 같다 — 상수도 거기).
//   [--no3(3단계 안 씀)] [--skip=charm,familiar,keepsake,puzzle,journal,delve,hunt,duel,shop(하나씩 빼 보기)] [--duel(결투 세 상대 승률을 복제본에서 잰다)]
const path = require('path');
const { loadAll } = require(path.join(__dirname, '..', 'test', 'helpers'));

const HOUR = 3600 * 1000;
// 접속 시각(현지 시) — 하루 횟수별
const SESSION_HOURS = { 1: [20], 2: [9, 21], 3: [8, 13, 21], 4: [8, 13, 19, 23] };
const MANAGE_SEC = 600;    // 접속 중 정리 간격(초) — 접속 처음 + 이만큼마다 manage (devbot도 같은 정책)

// 시각을 받지 않는 집계(레벨업 · 모집 · 각성 · 별 · 분해)는 실제 Date.now() 대신 봇의 가짜 시각으로. set(게임 시각)으로 민다
function simClock(G) {
  const Fan = G.Fan, count0 = Fan.count;
  let simNow = 0;
  Fan.count = (f, key, n = 1, now) => count0(f, key, n, now === undefined ? simNow : now);
  return { set: t => { simNow = t; } };
}

// 정책은 게임 모듈 G.FanAuto(src/fantasy/automgr.js)에 있다 — ModPal 자동 관리 기능(autoClaim · autoOps · autoGrow · autoSide)과 봇이 같은 정책을 쓴다.
// 봇은 다이아도 쓰고(spendDia) 관심 명단도 바꾸며, 집계(tally)는 ctx 훅으로만 받는다(게임 상태 fan.stats · autoMgr에는 넣지 않는다).
function makePlayer(G, popts = {}) {
  const Fan = G.Fan, A = G.FanAuto, DAY0 = popts.day0 || 0;
  const skip = new Set(popts.skip || []), use = k => !skip.has(k);   // 3단계 하나씩 빼 보기(--skip=charm,hunt …)
  const tally = { pulls: 0, gold: { supply: 0, clear: 0, farm: 0 }, xp: { supply: 0, clear: 0, farm: 0 }, diaIn: {}, diaOut: {}, spireFights: 0 };   // 봇 쪽 기록(게임 상태 fan.stats에는 넣지 않는다)
  let curFan = null;
  // 다이아 출처 기록: fn 앞뒤의 다이아 차이를 src에 넣는다(+ 수입, − 지출)
  const dia = (src, fn) => {
    const fan = curFan, d0 = fan.cur.dia, r = fn(), d = fan.cur.dia - d0;
    if (d > 0) tally.diaIn[src] = (tally.diaIn[src] || 0) + d;
    else if (d < 0) tally.diaOut[src] = (tally.diaOut[src] || 0) - d;
    return r;
  };
  const NO = Fan.NO_MODS;
  const runSide = bt => { bt.opts.autoUlt = true; G.FB.step(bt, 120, NO); return bt; };
  // 결투 승률 재기(--duel): 세 상대 모두를 복제본에서 싸워 승률만 잰다(게임 상태는 그대로)
  const beforeDuel = popts.duelProbe ? (fan, now) => {
    const day = Math.floor((now - DAY0) / (24 * HOUR)) + 1;
    for (let k = 0; k < Fan.DUEL.opp.length; k++) {
      const c = JSON.parse(JSON.stringify(fan));
      const bt = Fan.duelBattle(c, k, null, now, NO);
      if (!bt) continue;
      const w = G.FB.over(runSide(bt)) === 'win';
      Fan.sideClose(c);
      const b = (tally.duelProbe = tally.duelProbe || {}), key = Math.min(3, Math.floor((day - 1) / 3)) + '|' + k;
      b[key] = b[key] || [0, 0]; b[key][0] += w ? 1 : 0; b[key][1]++;
    }
  } : null;
  const note = (key, v, fan, now) => {
    if (key === 'spireFight') tally.spireFights++;
    else if (key === 'puzzle') tally.puzzles = (tally.puzzles || 0) + 1;
    else if (key === 'delveStart') tally.delveStarts = (tally.delveStarts || 0) + 1;
    else if (key === 'delveFight') tally.delveFights = (tally.delveFights || 0) + 1;
    else if (key === 'delveLoss') tally.delveLoss = (tally.delveLoss || 0) + 1;
    else if (key === 'delveRun') tally.delveRuns = (tally.delveRuns || 0) + 1;
    else if (key === 'hunt') { (tally.huntTier = tally.huntTier || []).push(v.tier); (tally.huntRatio = tally.huntRatio || []).push(v.dmg / Fan.huntInfo(fan, now).maxHp); }
    else if (key === 'duel') { tally.duel = tally.duel || [0, 0]; tally.duel[1]++; if (v && v.win) tally.duel[0]++; }
  };
  const ctxOf = rng => ({
    rng, bot: true, dia, note, beforeDuel,
    gain: (src, p) => { tally.gold[src] += p.gold || 0; tally.xp[src] += p.xp || 0; },
    pulls: n => { tally.pulls += n; },
    spireSeed: () => (tally.spireFights * 2654435761 + 17) >>> 0,   // 모집 굴림(rng)과 따로
  });
  // --no3 · --skip: 순서표의 단계를 끈다(--skip=shop은 모드 상점)
  const S3 = ['charm', 'familiar', 'keepsake', 'puzzle', 'delve', 'hunt', 'duel', 'journal', 'modeShop', 'charmUp'];
  const SKIP_OF = { charmUp: 'charm', modeShop: 'shop' };
  const gate = st => !(S3.includes(st) && (popts.noStage3 || !use(SKIP_OF[st] || st)));

  // 접속 한 번의 정리(전투 전)
  const manage = (fan, now, rng) => { curFan = fan; A.manage(fan, now, ctxOf(rng), gate); };
  return { manage, pickTeam: A.pickTeam, reachTier: A.reachTier, tally };
}

// days일 동안 하루 sessionsPerDay번 접속. trainer: 트레이너 봇은 아직 없다(트레이너는 뒤로 미룸) → true면 에러
// after: 엔딩 뒤에도 이만큼 날을 더 돈다(후반 다이아가 불어나지 않는지 보려고)
function runFanBot({ seed = 1, days = 30, sessionsPerDay = 3, trainer = false, tune, sessionMin = null, speed = 1, after = 0, noStage3 = false, duelProbe = false, skip = [], onDay = null } = {}) {
  if (trainer) throw new Error('fanbot: 트레이너 봇은 아직 없다(판타지 트레이너는 뒤로 미룸)');
  const G = loadAll();
  applyTune(G, tune);
  const Fan = G.Fan, FD = G.FD;
  const rng = G.rng((seed * 7919 + 13) >>> 0);
  const day0 = new Date(2026, 11, 1).getTime();   // 현지 0시
  const P = makePlayer(G, { day0, noStage3, duelProbe, skip });
  const clock = simClock(G);
  const hours = SESSION_HOURS[sessionsPerDay] || SESSION_HOURS[3];
  const fan = Fan.newGame(seed, day0 + hours[0] * HOUR);
  // 판타지 규칙엔 게임 시각(가짜 실제 시각 + fan.clockOff). 봇은 배속이 없어 clockOff = 0 → 가짜 시각 그대로
  const gt = t => Fan.gameNow(fan, t);
  const byDay = [], reach = {};   // reach[장] = 처음 그 장에 들어선 날(1부터)
  let endDay = null, battles = 0, lastCh = 0, streak = 0, wall = { n: 0, stage: null, day: 0 };
  const note = d => {
    const st = FD.stageList()[Math.max(0, FD.stageIndex(fan.stage))];
    const ch = Fan.frontier(fan) == null ? FD.CHAPTERS + 1 : st.ch;   // 21 = 엔딩(다 깸 — 그 뒤 마지막 보스에서 져 물러나도)
    for (let c = lastCh + 1; c <= ch; c++) if (reach[c] == null) reach[c] = d;
    lastCh = Math.max(lastCh, ch);
  };
  for (let d = 1; d <= days; d++) {
    for (const h of hours) {
      const t0 = day0 + (d - 1) * 24 * HOUR + h * HOUR;
      const rlen = (20 + Math.floor(rng.next() * 21)) * 60;   // 창을 연 시간(초)
      const len = sessionMin ? sessionMin * 60 : rlen;
      fan.auto.speed = speed;
      const before = fan.best;
      clock.set(gt(t0));
      P.manage(fan, gt(t0), rng);
      // 접속 중: 1초씩 전투. 중간(10분마다)에 다시 정리한다 — 깬 보상으로 레벨 · 각성
      for (let s = 0; s < len; s++) {
        clock.set(gt(t0 + s * 1000));
        const d0 = fan.cur.dia;
        const ev = Fan.tick(fan, speed, Fan.NO_MODS, gt(t0 + s * 1000));   // 시계처럼: 실제 1초 × 전투 속도
        if (fan.cur.dia > d0) P.tally.diaIn.clear = (P.tally.diaIn.clear || 0) + fan.cur.dia - d0;   // 전투 중 다이아 = 첫 클리어(정예 · 보스)
        for (const e of ev) {
          if (e.type === 'fanClear' || e.type === 'fanLose' || e.type === 'fanFarm') battles++;
          const src = e.type === 'fanFarm' ? 'farm' : e.type === 'fanClear' ? 'clear' : null;
          if (src && e.rewards) { P.tally.gold[src] += e.rewards.gold || 0; P.tally.xp[src] += e.rewards.xp || 0; }
        }
        if (fan.stats.stopped) break;
        if (s % MANAGE_SEC === MANAGE_SEC - 1) P.manage(fan, gt(t0 + s * 1000), rng);
      }
      note(d);
      // 벽: 한 접속 내내 가장 멀리 깬 곳이 그대로였던 횟수(연속). 벽 = 그 다음 스테이지
      if (fan.best === before && !fan.stats.stopped && Fan.frontier(fan)) { streak++; if (streak > wall.n) wall = { n: streak, stage: Fan.frontier(fan), day: d }; } else streak = 0;
    }
    const team = fan.team.filter(Boolean);
    byDay.push({
      day: d, chapter: FD.stageList()[Math.max(0, FD.stageIndex(fan.stage))].ch, stage: fan.stage, best: fan.best,
      power: Fan.teamPower(fan), rec: FD.stagePower(fan.stage),
      heroesAwakened: Object.values(fan.heroes).filter(h => h.tier >= 6).length,
      maxLv: Math.max(...team.map(id => Fan.levelOf(fan, id))), tiers: team.map(id => fan.heroes[id].tier).join(''),
      dia: fan.cur.dia, flyers: fan.cur.flyer, pulls: P.tally.pulls, diaIn: Object.assign({}, P.tally.diaIn), diaOut: Object.assign({}, P.tally.diaOut),
      spire: Object.assign({}, fan.spire, { daily: undefined }), quests: (fan.total && fan.total.quest) || 0, bond: ((fan.bond && fan.bond.slots) || []).filter(x => x.id).length, gold: Object.assign({}, P.tally.gold), xp: Object.assign({}, P.tally.xp), heroes: Object.keys(fan.heroes).length, done: Fan.frontier(fan) == null,
      s3: stage3Row(fan, P.tally),
    });
    if (onDay) onDay(d, fan, G);
    if (byDay[byDay.length - 1].done) { if (endDay == null) endDay = d; if (d - endDay >= after) break; }
  }
  return { seed, byDay, reach, battles, wall };
}

// 3단계 한 줄 요약(그날 끝)
function stage3Row(fan, t) {
  const fm = fan.familiar || { own: {} }, ks = fan.keepsake || {};
  return {
    delveRuns: t.delveRuns || 0, delveStarts: t.delveStarts || 0, delveFights: t.delveFights || 0, delveLoss: t.delveLoss || 0, bestFloor: (fan.delve && fan.delve.bestFloor) || 0,
    puzzles: t.puzzles || 0, duel: (t.duel || [0, 0]).slice(), rating: fan.duel ? fan.duel.rating : 0,
    huntTier: (t.huntTier || []).slice(-2), huntRatio: (t.huntRatio || []).slice(-2).map(x => +x.toFixed(3)), charms: fan.charms ? fan.charms.inv.length : 0,
    charmLv: fan.charms ? Object.values(fan.charms.worn).map(u => (fan.charms.inv.find(c => c.uid === u) || { lv: 0 }).lv) : [],
    famLv: Math.max(0, ...Object.values(fm.own)), famN: Object.keys(fm.own).length,
    ksMax: Math.max(0, ...Object.values(ks)), ksN: Object.values(ks).filter(x => x > 0).length,
    journalXp: fan.journal ? fan.journal.xp : 0,
    cur: { coin: fan.cur.coin || 0, trophy: fan.cur.trophy || 0, medal: fan.cur.medal || 0, treat: fan.cur.treat || 0, ess1: fan.cur.ess1 || 0, ess2: fan.cur.ess2 || 0, ess3: fan.cur.ess3 || 0 },
    probe: t.duelProbe ? JSON.parse(JSON.stringify(t.duelProbe)) : null,
  };
}

// tune: { 'Fan.CURVE.costGrow': 1.04, ... } — 조정 실험용 덮어쓰기
function applyTune(G, tune) {
  for (const [k, v] of Object.entries(tune || {})) {
    const parts = k.split('.'), last = parts.pop();
    parts.reduce((o, p) => o[p], G)[last] = v;
  }
  G.FD.resetPower();
}

// 장별 도달일 표(중앙값 · 최소 · 최대). 21행 = 엔딩(20장 보스 클리어)
function chapterTable(runs, chapters = 20) {
  const rows = [];
  for (let c = 1; c <= chapters + 1; c++) {
    const v = runs.map(r => r.reach[c]).filter(x => x != null).sort((a, b) => a - b);
    const med = v.length ? v[Math.floor((v.length - 1) / 2)] : null;
    rows.push({ ch: c > chapters ? 'end' : c, med, min: v[0] == null ? null : v[0], max: v.length ? v[v.length - 1] : null, n: v.length, of: runs.length });
  }
  return rows;
}

// 하루 다이아 수입 · 지출(출처별, 시드 평균). 그날까지 돈 시드만 센다
const DIA_IN = ['supply', 'clear', 'checkin', 'dayChest', 'weekChest', 'quest', 'spire', 'ach', 'notice', 'puzzle', 'journal'];
const DIA_OUT = ['recruit', 'shop', 'questRefresh'];
function diaTable(runs) {
  const days = Math.max(...runs.map(r => r.byDay.length)), rows = [];
  for (let d = 1; d <= days; d++) {
    const rs = runs.filter(r => r.byDay[d - 1]), row = { day: d, n: rs.length, in: {}, out: {}, bal: 0 };
    const delta = (r, side, k) => (r.byDay[d - 1][side][k] || 0) - (d > 1 ? r.byDay[d - 2][side][k] || 0 : 0);
    for (const k of DIA_IN) row.in[k] = rs.reduce((a, r) => a + delta(r, 'diaIn', k), 0) / rs.length;
    for (const k of DIA_OUT) row.out[k] = rs.reduce((a, r) => a + delta(r, 'diaOut', k), 0) / rs.length;
    row.bal = rs.reduce((a, r) => a + r.byDay[d - 1].dia, 0) / rs.length;
    rows.push(row);
  }
  return rows;
}

module.exports = { runFanBot, chapterTable, applyTune, makePlayer, diaTable, DIA_IN, DIA_OUT, MANAGE_SEC, simClock };

if (require.main === module) {
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
  const range = s => { const m = /^(\d+)-(\d+)$/.exec(s); return m ? Array.from({ length: +m[2] - +m[1] + 1 }, (_, k) => +m[1] + k) : s.split(',').map(Number); };
  const seeds = range(arg('seeds') || '1-8');
  const days = +(arg('days') || 30), spd = +(arg('spd') || 3), sessionMin = arg('len') ? +arg('len') : null, speed = +(arg('speed') || 1);
  const FD_FACS = ['tide', 'cog', 'dune', 'frost'];
  const tune = process.env.TUNE ? JSON.parse(process.env.TUNE) : undefined;
  const after = +(arg('after') || 0);
  const noStage3 = process.argv.includes('--no3'), duelProbe = process.argv.includes('--duel'), skip = (arg('skip') || '').split(',').filter(Boolean);
  const runs = seeds.map(seed => runFanBot({ seed, days, sessionsPerDay: spd, tune, sessionMin, speed, after, noStage3, duelProbe, skip }));
  if (process.argv.includes('--verbose')) for (const r of runs) for (const d of r.byDay) console.log(r.seed, JSON.stringify(d));
  console.log(`seeds ${seeds.join(',')} · ${days}일 · 하루 ${spd}회 접속` + (noStage3 ? ' · 3단계 없음' : '') + (skip.length ? ' · 뺌 ' + skip.join(',') : '') + (sessionMin ? ` · 접속 ${sessionMin}분` : '') + (speed !== 1 ? ` · 전투 ×${speed}` : ''));
  console.log('장   중앙  최소  최대  (도달한 시드)');
  for (const r of chapterTable(runs)) {
    const f = x => String(x == null ? '-' : x).padStart(4);
    console.log(String(r.ch).padStart(3) + '  ' + f(r.med) + '  ' + f(r.min) + '  ' + f(r.max) + `  (${r.n}/${r.of})`);
  }
  { const e = runs.map(r => r.reach[21]); console.log('엔딩 날(시드별): ' + e.map(x => x == null ? '-' : x).join(',') + (e.every(x => x != null) ? ` · 평균 ${(e.reduce((a, b) => a + b, 0) / e.length).toFixed(2)}` : '')); }
  console.log('가장 긴 벽(접속 내내 멈춘 연속 횟수@스테이지):', runs.map(r => r.wall.n + '@' + (r.wall.stage || '-')).join(' '));
  // 골드 출처(중앙 시드): 보급함(긴급 포함) · 첫 클리어 · 반복 클리어 — 1 · 3 · 7일째 누계
  for (const dd of [1, 3, 7]) {
    const g = runs.map(r => (r.byDay[dd - 1] || r.byDay[r.byDay.length - 1]).gold).sort((x, y) => x.supply - y.supply)[Math.floor((runs.length - 1) / 2)];
    console.log(`골드 ${dd}일째 누계: 보급 ${Math.round(g.supply)} · 첫 클리어 ${Math.round(g.clear)} · 반복 ${Math.round(g.farm)} (반복/보급 ${(g.farm / Math.max(1, g.supply)).toFixed(2)})`);
  }
  // 2단계: 엔딩 날 첨탑 층 · 의뢰 수(중앙 시드)
  const mid = a => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
  const endRow = r => r.byDay.find(d => d.done) || r.byDay[r.byDay.length - 1];
  console.log(`엔딩 날(중앙): 첨탑 ${mid(runs.map(r => endRow(r).spire.main))}층 · 진영 첨탑 합 ${mid(runs.map(r => FD_FACS.reduce((a, k) => a + (endRow(r).spire[k] || 0), 0)))} · 의뢰 ${mid(runs.map(r => endRow(r).quests))}건 · 유대 ${mid(runs.map(r => endRow(r).bond))}칸`);
  // 3단계: 엔딩 날(중앙 시드) 요약
  if (!noStage3) {
    const e = runs.map(r => endRow(r).s3), m = f => mid(e.map(f));
    console.log(`3단계 엔딩 날(중앙): 탐사 끝낸 판 ${m(x => x.delveRuns)}/${m(x => x.delveStarts)} · 탐사 전투 ${m(x => x.delveFights)}(패 ${m(x => x.delveLoss)}) · 최고 층 ${m(x => x.bestFloor)} · 시험 ${m(x => x.puzzles)}/30` +
      ` · 결투 승 ${m(x => x.duel[0])}/${m(x => x.duel[1])} · 점수 ${m(x => x.rating)} · 사냥 마지막 단계 ${m(x => x.huntTier[x.huntTier.length - 1] || 0)}` +
      ` · 부적 ${m(x => x.charms)}개(낀 최고 ${m(x => Math.max(0, ...x.charmLv))}레벨) · 동반수 ${m(x => x.famLv)}레벨 ${m(x => x.famN)}마리 · 애장 최고 +${m(x => x.ksMax)}(${m(x => x.ksN)}명) · 수첩 ${m(x => x.journalXp)}점`);
    const last = runs.map(r => r.byDay[r.byDay.length - 1].s3);
    console.log('마지막 날 남은 모드 재화(중앙): ' + ['coin', 'trophy', 'medal', 'treat', 'ess1', 'ess2', 'ess3'].map(k => k + ' ' + mid(last.map(x => x.cur[k]))).join(' · '));
  }
  if (duelProbe) {
    const agg = {};
    for (const r of runs) { const p = r.byDay[r.byDay.length - 1].s3.probe || {}; for (const k in p) { agg[k] = agg[k] || [0, 0]; agg[k][0] += p[k][0]; agg[k][1] += p[k][1]; } }
    console.log('결투 승률(복제본, 상대 k = 0 약 · 1 · 2 강): ' + Object.keys(agg).sort().map(k => { const [b, kk] = k.split('|'); return `${+b * 3 + 1}~${+b === 3 ? '' : +b * 3 + 3}일 k${kk} ${(100 * agg[k][0] / agg[k][1]).toFixed(0)}%(${agg[k][1]})`; }).join(' · '));
  }
  if (process.argv.includes('--dia')) {
    const f = x => String(Math.round(x)).padStart(6);
    console.log('하루 다이아(시드 평균) 일 | ' + DIA_IN.map(k => k.padStart(9)).join('') + ' |   합 | ' + DIA_OUT.map(k => k.padStart(8)).join('') + ' |  잔고 (시드)');
    for (const r of diaTable(runs)) {
      const tin = DIA_IN.reduce((a, k) => a + r.in[k], 0);
      console.log(String(r.day).padStart(20) + ' | ' + DIA_IN.map(k => f(r.in[k]).padStart(9)).join('') + ' |' + f(tin) + ' | ' + DIA_OUT.map(k => f(r.out[k]).padStart(8)).join('') + ' |' + f(r.bal) + ` (${r.n})`);
    }
    // 출처별 몫(엔딩까지 전체)
    const tot = {}; let all = 0;
    for (const r of runs) { const e = endRow(r); for (const k of DIA_IN) { tot[k] = (tot[k] || 0) + (e.diaIn[k] || 0); all += e.diaIn[k] || 0; } }
    console.log('엔딩까지 다이아 수입 몫: ' + DIA_IN.map(k => k + ' ' + (100 * tot[k] / all).toFixed(0) + '%').join(' · '));
  }
}
