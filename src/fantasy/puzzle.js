'use strict';
// 전술 시험 — 정해진 영웅 · 정해진 적으로 푸는 퍼즐 전투. DOM 없음. 표는 data_puzzles.js(FD.PUZZLES).
//   장(6~20)마다 두 문제. 장 X의 문제는 'X-40'을 깨야 열린다(6장 = 해금 '6-40'과 같다).
//   후보 영웅(5~7명) 중에서 5칸 진형을 짜고, 궁극기는 자동(opts.auto) 또는 손으로(FB.useUlt) 쓴다.
//   전투는 데이터의 seed로만 만든다 → 같은 진형 · 같은 입력이면 늘 같은 결과.
//   팬의 영웅 레벨 · 장비 · 부적 · 동반수 · 애장 무기는 쓰지 않는다(FB.heroSpec만, setupSpecs 훅을 지나지 않음).
//   첫 승리에만 보상(다이아 50 · 전단 1 · 골드). 다시 풀기는 되지만 보상 · 집계 없음.
//   집계 Fan.count('puzzle')는 처음 깰 때만 센다(문제 수가 정해진 콘텐츠라 반복 승리로 임무를 채우지 못하게).
//   데이터의 auto(= solution.auto)는 "자동 궁극기로 풀리는 문제인가"를 화면에 알리는 표시다(false = 궁극기 타이밍 문제).
// 상태: fan.puzzle = { done: { 문제 id: true } }
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  Fan.newPuzzle = () => ({ done: {} });
  const pzs = fan => (fan.puzzle && typeof fan.puzzle === 'object' && fan.puzzle.done && typeof fan.puzzle.done === 'object' ? fan.puzzle : (fan.puzzle = Fan.newPuzzle()));

  // 적 하나의 명세(캠페인 적과 같은 식 · 진영은 그 장 지방)
  const foeSpec = (e, fac) => {
    const m = FD.MONSTERS[e.mon] || FD.BOSSES[e.mon];
    return {
      ref: e.mon, faction: fac, role: m.role, type: m.type, pos: e.pos, tier: e.tier, pattern: m.pattern,
      stats: FD.monsterStats(e.mon, e.lv, e.tier),
      skills: m.skills.map(sk => Object.assign({}, sk, { lv: 1 })),
    };
  };
  // 문제(데이터 객체) + 5칸 진형 → { allies, foes } 명세. 찾기 도구(tools/puzzle_find.js) · 시험도 이것을 쓴다
  Fan.puzzleSpecs = (pz, team) => {
    const by = {};
    for (const h of pz.heroes) by[h.id] = h;
    const allies = [];
    team.forEach((id, pos) => {
      const h = id && by[id];
      const spec = h && G.FB.heroSpec(h.id, h.lv, h.tier, pos);
      if (spec) allies.push(spec);
    });
    const fac = FD.chapterFaction(pz.ch);
    return { allies, foes: pz.foes.map(e => foeSpec(e, fac)) };
  };

  const isOpen = (fan, pz) => !!(fan.unlocked && fan.unlocked.puzzle) && FD.stageIndex(fan.best) >= FD.stageIndex(pz.ch + '-40');
  Fan.puzzleOpen = (fan, id) => { const pz = FD.PUZZLE[id]; return !!pz && isOpen(fan, pz); };

  Fan.puzzleList = fan => {
    const done = pzs(fan).done;
    return FD.PUZZLES.map(pz => ({ id: pz.id, ch: pz.ch, open: isOpen(fan, pz), done: done[pz.id] === true }));
  };

  // 진형 검사: 5칸 · 후보 안의 영웅만 · 중복 없음 · 한 명 이상
  const teamOk = (pz, team) => {
    if (!Array.isArray(team) || team.length !== 5) return false;
    const cand = new Set(pz.heroes.map(h => h.id)), seen = new Set();
    for (const id of team) {
      if (id == null) continue;
      if (!cand.has(id) || seen.has(id)) return false;
      seen.add(id);
    }
    return seen.size > 0;
  };

  Fan.puzzleBattle = (fan, id, team5, opts = {}) => {
    const pz = FD.PUZZLE[id];
    if (!pz || !isOpen(fan, pz) || !teamOk(pz, team5)) return null;
    const sp = Fan.puzzleSpecs(pz, team5);
    const bt = G.FB.fromSpecs(sp.allies, sp.foes, pz.seed, { autoUlt: !!(opts && opts.auto) });
    bt.puzzle = { id, team: team5.slice(), claimed: false };
    return Fan.sideStart(fan, 'puzzle', bt);
  };

  // 이긴 bt만 → { first, rewards }(다시 풀기면 first false · rewards {}). 그 외 null
  Fan.puzzleWin = (fan, id, bt, now = Date.now()) => {
    const pz = FD.PUZZLE[id];
    if (!pz || !bt || !bt.puzzle || bt.puzzle.id !== id || bt.puzzle.claimed || G.FB.over(bt) !== 'win') return null;
    bt.puzzle.claimed = true;
    if (Fan.actBattle) Fan.actBattle(fan, bt, now);
    const live = Fan.sideLive(fan);
    if (live && live.bt === bt) Fan.sideClose(fan);
    const st = pzs(fan);
    if (st.done[id] === true) return { first: false, rewards: {} };
    st.done[id] = true;
    const rewards = Object.assign({}, pz.reward);
    for (const k in rewards) fan.cur[k] = (fan.cur[k] || 0) + rewards[k];
    if (Fan.count) Fan.count(fan, 'puzzle', 1, now);
    if (Fan.actGold) Fan.actGold(fan, 'goldEarn', rewards, now);
    return { first: true, rewards };
  };
})();
