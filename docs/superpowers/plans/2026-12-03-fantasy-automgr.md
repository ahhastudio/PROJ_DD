# 방치 용사단 자동 관리 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 방치 용사단의 반복 행동(받기 · 운영 · 성장 · 사이드 모드)을 봇과 같은 정책으로 자동 실행하고, 「자동 관리」 화면에서 켜고 끄며 기록을 본다.

**Architecture:** `tools/fanbot.js`의 `makePlayer().manage` 정책을 게임 모듈 `G.FanAuto`(`src/fantasy/automgr.js`)의 단계별 함수로 옮긴다. 봇과 게임은 같은 순서표(`A.SEQ`)를 `A.manage(fan, now, ctx, gate)`로 돈다 — 봇은 `--skip`/`--no3` 게이트와 집계 훅(ctx)을, 게임은 「열림 · 켜짐」 게이트와 기록 래퍼(`A.run`)를 넘긴다. 첫 사용 표시는 화면(view) 손잡이에서만 한다 → 화면 없는 봇은 게임 자동을 절대 열지 않는다(봇 결과 불변).

**Tech Stack:** 바닐라 JS 클래식 스크립트(전역 `G`), node:test + vm 로더(`test/helpers.js`).

**Spec:** `docs/superpowers/specs/2026-12-03-fantasy-auto-side-design.md`

## Global Constraints
- 전투 · 모집 · 성장 규칙과 수치는 바꾸지 않는다(자동 + UI만).
- 봇 결과(fanbot 기본 · `--no3` · `--skip` · `--duel` · `--after`, devbot 8시드 12시간)는 리팩터 전후 한 글자도 같아야 한다.
- 봇 집계(tally)는 게임 상태에 쓰지 않는다. 게임 모듈은 ctx 훅으로만 알린다.
- 저장: `fan.autoMgr = { seen:{}, on:{}, grp:{}, log:[], unread, last, n, today:{d, n:{}} }`. 옛 저장 · 깨진 값은 빈 기본값.
- 새 DOM 없는 파일은 `index.html`과 `test/helpers.js` ORDER 둘 다. 글은 ko · en · zh 셋 다(한국어 주, 짧고 평이하게).
- 자동 모집은 공개 연출 창을 열지 않는다(기록만). ModPal 연출(view_modfx.js)은 건드리지 않는다.
- 진짜 브랜드 · 회사 · 게임 이름 금지. 네트워크 · 결제 · 광고 없음.

## Review Focus
1. 플레이어가 곁 전투(탐사 · 결투 · 사냥 · 시험)나 첨탑 전투를 화면에서 하는 중에 10분 자동이 돈다 → 그 전투를 닫으면 안 된다. 시험: `automgr_skips_side_when_live`.
2. 옛 저장(autoMgr 없음)이나 깨진 autoMgr(배열 · 숫자 · log 1000개) → 깨지지 않고 기본값 · 30건으로. 시험: `automgr_save_sanitize`.
3. 아무것도 열지 않은 세계에서 시계가 돈다(봇 · 새 플레이어) → 상태 · 난수에 아무 영향 없음. 시험: `automgr_noop_when_nothing_seen`.
4. 게임 배속 · 오래 비움 → 한 번에 한 번만 돈다(밀린 10분을 여러 번 되풀이하지 않는다). 시험: `automgr_tick_interval`.
5. 다이아 자동 지출 → 게임 자동은 다이아를 쓰지 않는다(봇만 씀). 시험: `automgr_game_no_dia_spend`.

---

### Task 1: 기준 측정(리팩터 전)
- [ ] fanbot `--verbose --dia`(8시드), `--no3 --seeds=1-4 --verbose`, `--seeds=1-4 --skip=charm,familiar,shop,duel,journal --duel --verbose`, `--seeds=1-3 --spd=2 --after=3 --verbose`, devbot `--seeds=1-8 --hours=12 --verbose` 출력을 scratchpad `auto/*_before.txt`에 저장.

### Task 2: 정책 모듈 `G.FanAuto` + 봇이 모듈을 부른다

**Files:** Create `src/fantasy/automgr.js`; Modify `tools/fanbot.js` (makePlayer), `index.html`, `test/helpers.js`; Test `test/fan_automgr.test.js`

**Interfaces (Produces):**
- `A.STEPS[name](fan, now, ctx)` — name ∈ `supply rush checkin mail quests shop recruit awaken team level gear bond charm familiar keepsake spire puzzle delve hunt duel tasks journal modeShop charmUp`.
- `A.SEQ` — 봇 manage와 같은 순서: supply, rush, checkin, mail, quests, shop, recruit, awaken, team, level, gear, level, team, bond, charm, familiar, keepsake, spire, puzzle, delve, hunt, duel, tasks, mail, journal, modeShop, charm, familiar, keepsake, charmUp, recruit, awaken. (rollDay는 맨 앞에 늘.)
- `A.manage(fan, now, ctx, gate)` — gate(step) → bool. ctx.bot이면 끝에 `Fan.restart` + `!auto.push`면 `Fan.challenge`.
- ctx: `{ rng, mods, bot, spendDia, focus, dia(src, fn), gain(src, p), pulls(n), spireSeed(), note(key, v), beforeDuel(fan, now) }` — 빠지면 무해한 기본값. 봇 쪽 호출 인자는 지금과 똑같이(ctx.mods는 봇에서 undefined → 기본 매개변수, 명시 NO_MODS 자리는 `ctx.mods || NO_MODS`).
- `A.pickTeam(fan)`, `A.reachTier(fan, id)` — devbot이 `P.reachTier`를 쓴다.
- 봇 게이트: `--no3` → charm familiar keepsake puzzle delve hunt duel journal modeShop charmUp 끔. skip: charm→charm,charmUp · familiar · keepsake · puzzle · journal · delve · hunt · duel · shop→modeShop.

- [ ] 시험 `automgr_policy_matches_bot`: 같은 시드의 fanbot 2일 runFanBot 결과 JSON이 리팩터 전 스냅숏 문자열과 같다(스냅숏은 리팩터 전에 만들어 시험 안에 둔 해시/요약). 실제 보증은 Task 1 대조.
- [ ] 정책을 옮기고 makePlayer.manage = A.manage(fan, now, ctx, gate)로. tally는 봇 ctx 훅에서만.
- [ ] Task 1 명령 다시 → `diff` 전부 비어 있음. 시험 통과 → 커밋.

### Task 3: 게임 쪽 상태 · 게이트 · 기록 · 저장

**Files:** Modify `src/fantasy/automgr.js`, `src/core/save.js` (loadFan); Test `test/fan_automgr.test.js`

**Interfaces (Produces):**
- `A.GROUPS = [{id:'claim', items:['supply','checkin','mail','tasks','journal']}, {id:'ops', items:['quests','shop','recruit']}, {id:'grow', items:['level','awaken','team','gear','bond','kit']}, {id:'side', items:['spire','delve','duel','hunt','puzzle','modeShop']}]`
- `A.ITEM_OF[step]` (rush→supply, charm/familiar/keepsake/charmUp→kit, 나머지 같은 이름)
- `A.newState()`, `A.clean(x)`, `A.st(fan)`(없으면 만든다), `A.avail(fan, item)`, `A.isOn(fan, item)`, `A.mark(fan, item) → bool(새로 열림)`, `A.setOn(fan, item, bool)`, `A.setGroup(fan, gid, bool)`, `A.anySeen(fan)`
- `A.run(fan, now, {mods, rng}) → entries[]` — 게이트 = 열림 ∧ 켜짐 ∧ 묶음 켜짐 ∧ avail. 곁 전투(`Fan.sideLive`) 중엔 puzzle/delve/hunt/duel, 첨탑 전투(`Fan.spireLive`) 중엔 spire를 건너뛴다. spendDia=false · focus=false. 항목마다 재화 차이 + n(spire는 층 합, recruit · level · awaken · quests · duel · hunt · delve · puzzle · shop · checkin은 `fan.total` 키 차이, mail은 받은 우편 수) → `log` 앞에 넣고 30건 자름, `unread += 새 건수`, `today.n[item] += n`. 진형이 바뀌면 `Fan.restart`. `last = now`, `n` = 첨탑 씨앗 카운터.
- `A.tick(fan, now, mods) → entries|null` — `anySeen` 아니면 아무것도 안 함(autoMgr도 안 만든다). `now - last >= A.EVERY_MS(600000)`일 때만 run(밀린 만큼 되풀이 안 함). last가 없으면 지금으로 맞추고 돌린다.
- `A.todayN(fan, item, now)`
- save.js loadFan: `f.autoMgr = G.FanAuto.clean(f.autoMgr)`.

- [ ] 시험: `automgr_mark_unlocks_default_on`, `automgr_noop_when_nothing_seen`, `automgr_tick_interval`, `automgr_run_logs_and_caps_30`, `automgr_group_switch`, `automgr_skips_side_when_live`, `automgr_game_no_dia_spend`, `automgr_recruit_logs_no_modal`(run이 Fan.recruit 결과를 기록에), `automgr_save_sanitize`(옛 저장 · 깨진 값).
- [ ] 구현 → 통과 → 커밋.

### Task 4: 시계 · 오프라인 · 창 열 때 훅
**Files:** Modify `src/core/clock.js` (C.step의 판타지 틱 뒤 `G.FanAuto.tick(w.fan, C.fanNow(w, now), mods)`, C.advance 오프라인 갈래에서 `A.run`), `src/main.js`(불러온 뒤 한 번 run), `src/fantasy/view.js`(창이 안 보이다 보이면 run).
- [ ] 시험 `automgr_clock_runs_every_10min`: mail 열린 세계에서 C.step 11분 → 우편이 자동으로 받아지고 기록 1건 이상. 닫힌 창에서는 안 돈다.
- [ ] devbot · fanbot 다시 대조(비어 있어야) → 커밋.

### Task 5: 화면 — 자동 관리 · 첫 사용 표시 · 팝업 · 카드 한 줄 · 글
**Files:** Create `src/fantasy/view_automgr.js`; Modify `view_adv.js`(맨 앞 카드 `autoMgr`, 곁 모드 카드 `.aa` 한 줄), `view.js`(`V.autoMark(item)` → 새로 열리면 팝업), 첫 사용 손잡이(view_misc 보급 · 긴급, view_tasks 출석 · 임무 · 업적, view_mail, view_journal, view_quests, view_shop, view_recruit, view_hero_detail 레벨 · 각성 · 장비 · 애장, view_heroes 최강 편성, view_misc 장비 · 부적, view_bond, view_familiar, view_spire, view_delve, view_duel, view_hunt, view_puzzle, view_modeshop), `css/fantasy.css`, `src/lang/{ko,en,zh}.js`, `index.html`.
- 글 키: `fan.adv.autoMgr`, `fan.adv.d.autoMgr`, `fan.am.title|log|empty|first|locked|unlockT|unlockB|open|ok|grp.<g>|it.<item>|today.<item>|off`.
- [ ] 시험 `automgr_i18n_keys`: 세 언어에 모든 키.
- [ ] 스크린샷(390×844): 자동 관리 화면 · 열림 팝업 · 곁 모드 카드 한 줄 → 눈으로 확인 → 커밋.

### Task 6: 전체 확인
- [ ] `node --test test/*.test.js` 전부 통과. 봇 대조 비어 있음. 원장 정리.

---

## Ledger (Rulings)
(실행하며 채운다)
