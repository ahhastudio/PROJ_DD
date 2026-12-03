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
- **R1 이름:** 설계서의 `src/fantasy/auto.js` 대신 `src/fantasy/automgr.js` · 전역 `G.FanAuto` · 상태 `fan.autoMgr`. `fan.auto`(전투 자동 설정) · `src/xiuxian/auto.js`와 겹치지 않게.
- **R2 첫 사용 = 화면 손잡이:** `V.autoMark(item)`은 view 파일의 성공한 클릭에서만 부른다(규칙 함수 안이 아님). 화면 없는 봇 · ModPal 행동 · 자동 자신은 절대 열지 않는다 → devbot이 `C.step`을 돌려도 게임 자동은 꺼져 있어 봇 결과가 그대로다. 손잡이: 보급 받기 · 긴급 보급 → supply, 출석 → checkin, 우편(하나 · 모두) → mail, 임무 · 활동 상자 · 업적 → tasks, 수첩 → journal, 의뢰 보내기 → quests, 상점 사기 → shop, 모집 · 증표 → recruit, 레벨업 → level, 각성 → awaken, 「최강 편성」 → team, 자동 장착(영웅 · 바로가기) → gear, 유대 칸 넣기 → bond, 부적 장착 · 강화 · 동반수 먹이 · 애장 강화 → kit, 첨탑 승리 → spire, 탐사 전투 한 번 끝 → delve, 결투 1전 → duel, 사냥 1회 → hunt, 시험 승리 → puzzle, 모드 상점 사기 → modeShop.
- **R3 항목 묶음:** 20개 · 4묶음(받기 5 · 운영 3 · 성장 6 · 사이드 6). 긴급 보급(무료)은 보급함에, 업적 받기는 임무에, 부적 · 동반수 · 애장 · 부적 강화는 kit 하나로. 진영 첨탑은 첨탑에.
- **R4 다이아:** 게임 자동은 다이아를 쓰지 않는다(다이아 모집 · 의뢰 새로고침 · 상점 다이아 칸 건너뜀) · 관심 명단도 바꾸지 않는다. 봇은 그대로 쓴다(ctx.spendDia · ctx.focus). 이유: 플레이어 재화를 몰래 쓰지 않기 — 설계서 「모집(전단 · 증표 쓰기)」.
- **R5 마무리:** 게임 자동은 `Fan.challenge`를 부르지 않는다(「이기면 다음으로」를 끈 플레이어 뜻을 지킨다). 진형이 바뀐 때만 `Fan.restart`. 봇은 지금처럼 늘 restart + challenge.
- **R6 곁 전투 보호:** 플레이어의 곁 전투가 살아 있으면 시험 · 탐사 · 사냥 · 결투를, 첨탑 전투가 살아 있으면 첨탑을 이번 차례에 건너뛴다.
- **R7 언제:** 게임 시각 10분마다 한 번(밀린 차례를 되풀이하지 않는다 · 창이 열려 전투가 도는 조각에서만), 창이 안 보이다 보이는 순간, 불러올 때 · 잠자기에서 깰 때(창이 닫혀 있어도) 한 번. 한 번에 쓰는 횟수 상한은 봇 정책 그대로(첨탑 10층 · 탐사 80걸음 등).
- **R8 입구:** 모험 탭 맨 앞 카드 「자동 관리」(빨간 점 = 새 기록). 위 막대 버튼은 늘리지 않았다.
- **R9 기록:** 한 번 돌 때 항목마다 1건, 한 일이 있을 때만(재화 변화 또는 n). n = 첨탑 층 · 우편 수 · 임무 수 · 모드 상점 산 수 · 그 밖은 `fan.total` 차이. 모집은 새 영웅 · ssr 이름. 최근 30건 · 화면에 들어오면 읽음(그 화면에서는 새 기록을 노랗게).
- **R10 「처음 한 번 직접 해 보세요」:** 자동 관리 화면의 항목 줄과 곁 모드 모험 카드의 작은 줄에 보인다(모드 화면 안에는 넣지 않음 — 버튼 · 줄을 덜 늘리려고).
- **R11 난수:** 자동 첨탑 씨앗은 `fan.autoMgr.n` 카운터(모집 rng와 따로), 자동 모집은 수동 화면처럼 `fan.rs`.
- **R12 mods:** 게임 자동은 전투 · 받기에 ModPal mods를 넘긴다. 봇은 지금처럼 안 넘긴다(NO_MODS) — 호출 인자가 그대로라 결과 불변.
- **R14 저장:** `fan.autoMgr`는 처음 쓸 때(`A.st` · 첫 사용 표시) 만든다 — 새 게임 · 봇 상태에는 없다(저장 왕복 시험 · 봇 상태 그대로). 불러올 때 있으면 `A.clean`으로 다듬고(모르는 항목 · 틀린 값 버림, 기록 30건), 없으면 그대로 두어 처음 쓸 때 빈 기본값.
- **R15 영어 이름:** 자동 관리 항목 이름은 모험 카드 이름과 같게(The Spire · Dueling Grounds · Tactics Exams · Colossus Hunt — 「Trial」 금지 시험).
### 리뷰 고침(2차)
- **R16 탈 막기:** 게임 자동의 입구는 `C.fanAuto` 하나(시계 조각 · 깨어남 정산 · main.js 불러오기 · 창 열기 force). try/catch로 잡아 `console.error` 뒤 그 차례만 건너뛰고 `autoMgr.last = 지금`(조각마다 되풀이 안 함). C.advance의 정산 · 부팅은 계속 간다. 저장 시험 운전(save.js probe)은 `C.noAuto`로 자동을 돌리지 않는다. 증표 사용: 모든 ssr이 정점이면 증표를 남긴다(예전엔 undefined.id로 터짐 — 봇은 이 경우에 간 적이 없어 결과 그대로).
- **R17 게임 변형(ctx.game, 봇은 그대로):** 장비 = 진형 영웅 자동 장착만(진형 밖 벗기기 · 별 강화 · 분해 없음). 동반수 = 고르지 않는다(골랐을 때만 먹이 — 먹이는 레벨업과 같은 성장으로 본다). 부적 = 진형 밖 영웅이 낀 것은 그대로, 진형 것만 남는 부적으로 다시 끼움(팀 부적 같은 id 하나 규칙은 진형 밖 것도 셈). 증표로 영웅 고르기는 설계서(「증표 쓰기」)대로 남긴다.
- **R18 진형:** 게임 자동은 「최강 편성」 단추와 같은 `Fan.bestTeam`. `Fan.restart`를 부르지 않는다 — 캠페인 전투는 시작 때 진형을 복사(`FB.fromSetup`)하므로 지금 전투는 그대로, 다음 전투부터 새 진형(시험 `automgr_team_bestTeam_no_restart`).
- **R19 탐사:** 게임 자동은 자기가 시작한 판(`autoMgr.delveRun = run.key`)만 이어 간다. 플레이어가 시작한 판은 끝날 때까지(또는 그 주기가 지나 게임이 새 판으로 바꿀 때까지) 손대지 않는다.
- **R20 판타지가 멈췄을 때:** `C.fanRunning`(창 열림)이 아니거나 ModPal 튕김 멈춤이면 자동도 안 돈다 — 깨어남 정산 · 불러오기 포함(수선 오프라인처럼 「창이 열린 채 꺼졌을 때만」). R7의 「창이 닫혀 있어도」를 바꾼다.
- **R21 첫 사용 확인:** 「최강 편성」은 진형이 실제로 바뀌었을 때, 자동 장착은 장비가 바뀌었을 때, 부적 장착은 `charmEquip`이 true일 때만 연다(화면 손잡이라 자동 시험 없음 — 코드로 확인).
- **R13 봇 대조:** fanbot 기본(8시드 `--verbose --dia`) · `--no3` · `--skip=charm,familiar,shop,duel,journal --duel` · `--spd=2 --after=3`, devbot 8시드 12시간 `--verbose` — 리팩터 뒤 · 훅 뒤 모두 바이트 단위로 같음.
