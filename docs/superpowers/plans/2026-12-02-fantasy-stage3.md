# 판타지 3단계 시스템 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 「방치 용사단」에 설계서 4-24의 3단계 시스템을 붙인다. 심층 탐사(로그라이크) · 전술 시험(퍼즐) · 거대 마수 사냥(혼자 하는 레이드) · 결투장(가짜 순위전) · 부적 · 동반수 · 애장 무기 · 원정 수첩(패스) · 모드 상점이다.

**Architecture:**
- 1 · 2단계와 같은 방식이다. 규칙은 DOM 없는 `G.Fan.*` 모듈(시험 대상), 화면은 `src/fantasy/view_*.js`, 그림은 `art_*.js`(코드로 그림).
- 새 전투 모드는 첨탑(`spireBattle/spireLive/spireClose/spireWin`)처럼 캠페인 전투와 따로 돈다. 살아 있는 전투는 저장하지 않는다(WeakMap). 다만 심층 탐사의 판 상태(칸 · 영웅별 체력 · 에너지 · 축복)는 저장한다.
- 전투 엔진은 Task 1에서 한 번만 넓힌다. 고정 영웅(팬 상태와 무관), 시작 체력 · 에너지 이어받기, 팀 효과(부적 · 동반수 · 축복), 동반수 주기 스킬, 끝 상태 읽기를 넣는다. 옵션을 안 주면 결과가 지금과 한 틱도 다르지 않아야 한다.
- 새 상태는 모두 `world.fan` 안에 둔다. `validFan`이 검사하고 `loadFan`(newState 기본값)이 채운다. 해금은 `G.Fan.UNLOCK`에 더하고 `syncUnlocks`가 따라잡는다.
- 트레이너는 여전히 미룬다. 새 전투 · 보상 경로는 모두 `mods`(`{mul(k), flag(k)}`, 기본 `G.Fan.NO_MODS`)를 받기만 한다.

**Tech Stack:** 바닐라 JS 클래식 스크립트, `node --test test/*.test.js`(vm 로더, `test/helpers.js` ORDER), 화면 확인은 `tools/shot.cjs`.

**Spec:** `docs/superpowers/specs/2026-12-01-fantasy-idle-design.md` 4-2(시그니처) · 4-10(유물 · 펫) · 4-13(미궁) · 4-14(시련) · 4-15(보스 토벌) · 4-16(가짜 아레나) · 4-17(패스) · 4-18(모드 상점 · 재화) · 4-21/4-22(해금 · 수치, 4-22가 앞 절보다 우선) · 3-1(봇 표). 1 · 2단계 판단 기록은 `docs/superpowers/plans/2026-12-01-fantasy-stage1-ledger.md` · `2026-12-02-fantasy-stage2-ledger.md`에 있다.

## Global Constraints

- **고유성**: 코드 키 · 데이터 · 영웅/스킬/부적/동반수 이름 · 화면 글자 어디에도 AFK를 떠올리게 하는 말을 쓰지 않는다(1단계 기록의 금지 목록 + 이번 단계: 미궁 · 시련 · 레이드 · 아레나 · 유물 · 펫 · 시그니처 · 패스와 그 영어 원어, 원작 유물/펫/보스 이름). 이번 단계에서 `UNLOCK_LATER`(안 쓰는 자리 표시, `arena` 등 포함)는 지운다.
- **이번 단계 용어**(코드 키 — 컨트롤러 결정)
  - 미궁 = 「심층 탐사」(`delve`), 판 한정 버프 = 「축복」(`boon`)
  - 시련 = 「전술 시험」(`puzzle`)
  - 보스 토벌 = 「거대 마수 사냥」(`hunt`)
  - 가짜 아레나 = 「결투장」(`duel`)
  - 유물 = 「부적」(`charm`), 펫 = 「동반수」(`familiar`), 시그니처 = 「애장 무기」(`keepsake`), 패스 = 「원정 수첩」(`journal`)
  - 모드 상점 = `modeShop`(`delve` · `hunt` · `duel` 세 칸)
- **새 재화**(`FD.CURRENCIES`에 더한다 → `fan.cur.*` · `fan.ui.cur.*` 글 키와 `V.CUR_ICON` 아이콘이 함께 필요)
  - `coin` 탐사 주화, `trophy` 사냥 전리품, `medal` 결투 메달, `treat` 동반수 먹이, `ess1` · `ess2` · `ess3` 애장 정수(+1~10 · +11~20 · +21~30 구간마다 한 가지)
- **해금(4-22 기준)**: `journal:'2-1'` · `delve:'2-4'` · `duel:'2-28'` · `charm:'6-4'` · `puzzle:'6-40'` · `hunt:'8-1'` · `familiar:'8-1'` · `keepsake:'10-1'`. 「n장」은 첨탑 진영(`'10-1'`)과 같게 `n-1`로 쓴다. 애장 무기는 각성 단계 `saga`(TIERS 인덱스 6) 이상인 영웅에게만 열린다.
- **글 키 접두사**: `fan.dv.*`(탐사) · `fan.boon.*` · `fan.pz.*` · `fan.hu.*` · `fan.du.*`(가짜 이름 단어 `fan.du.na.*` · `fan.du.nb.*`) · `fan.cm.*`(부적, `fan.ch.*`는 장 이름이라 피한다) · `fan.fm.*` · `fan.ks.*` · `fan.jn.*` · `fan.ms.*` · `fan.ui.unlock.<새 키>`. ko · en 필수, zh에는 영어. `test/fan_i18n.test.js`가 새 표 키도 검사한다.
- **다이아**: 3단계 모드의 반복 플레이는 다이아를 주지 않는다. 다이아는 한 번만 받는 보상(전술 시험 첫 클리어)과 원정 수첩 무료 줄(5레벨마다)에서만 조금 나온다. 모드 화폐는 자기 모드 상점에서만 쓰이고, 다이아 · 다른 화폐로 바뀌지 않는다. 결투장 주간 보상도 다이아 없음(메달 · 골드 · 가루).
- **하루 · 주간 · 48시간 초기화는 앞으로만**: `dayKey` · `weekKey` · `Fan.delveKey`(48시간 창)의 글자 비교. 시계가 뒤로 가면 아무것도 비우지 않는다.
- **결정론**: 굴림은 `fan.seed` + 날/주/창 열쇠(+ 새로고침 횟수 등)로 시드한다. `fan.rs`는 쓰지 않는다(다른 행동으로 굴림을 노릴 수 없게). 전투 시드는 모드가 정해 판 상태에 적어 둔다(탐사 · 사냥은 다시 열면 같은 시드로 이어서 한다).
- **트레이너 자리(mods 키 후보, 지금은 받기만)**: `huntDmg`(mul) · `modeCoin`(mul, 세 모드 화폐) · `delveReveal`(flag, 다음 층 칸 공개) · `duelWin`(flag) · `ksCost`(mul) · `feedCost`(mul) · `journalPremium`(flag, 프리미엄 줄 열기 — 상태 `fan.journal.premium`은 자리만).
- **진짜 결제 · 광고 · 네트워크는 없다.** 수첩 프리미엄 구매 버튼은 `Fan.fakePurchase`로 늘 실패한다. 결투장 상대 · 서버 이름은 모두 가짜이고 우리 농담 단어로 만든다(실제 사람 이름 금지).
- **저장**: 저장 키 · 버전은 그대로. 규칙 작업마다 `save_compat_*` 시험(새 칸이 없는 옛 저장이 그대로 열리고, 깨진 새 칸만 기본값으로, 수선 상태는 그대로).
- **그림**: LayerLab 자산(`assets/ll`)은 커밋하지 않는다. 사냥 마수 · 동반수 · 부적 아이콘은 `art_draw.js` 부품으로 기존 화풍대로 코드로 그린다.
- **커밋**: 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. **`git add -A` · `git add .` 금지** — 파일을 이름으로 더한다(사용자의 추적 안 된 `ids.txt`는 절대 커밋하지 않는다).
- 기존 시험(수선 포함)이 모두 통과해야 한다. 엔딩 속도 목표는 그대로(하루 3회 중앙 약 10일, 3단계로 당겨지는 몫은 최대 약 1일).

## Review Focus

1. **탐사 도중 창 닫기 · 새로 고침**: 전투 중 저장 · 재시작하면 살아 있는 전투는 사라지지만 판의 `fight`(칸 · 시드 · 싸우기 전 체력)가 남아, 같은 시드로 같은 싸움을 이어서 한다. 다른 칸으로 가거나 질 싸움을 없던 일로 만들 수 없다. → Task 2 `delve_reload_resumes_same_fight`
2. **사냥 도중 주가 바뀜**: 일요일 23:59에 시작해 월요일 0:00을 넘겨 끝나면 보상은 시작한 주의 마수로 한 번만, 도전 횟수는 일요일 몫, 새 주 기록은 그대로. → Task 4 `hunt_week_boundary_mid_fight`
3. **유대 중인 영웅의 애장 무기**: 애장 무기는 실제 각성 단계로 열리고(유대는 레벨만 바꾼다) 유대 칸에 넣고 빼도 등급이 남는다. 단계 미달 영웅은 유대 레벨이 높아도 못 연다. → Task 8 `keepsake_bonded_hero`
4. **풀 수 없는 전술 시험**: 모든 시험에 데이터로 적힌 정답(진형 + 궁극기 입력)이 있고, 엔진이 그 정답으로 실제로 이긴다. 엔진 상수를 바꾸면 이 시험이 먼저 깨진다. → Task 3 `puzzle_solutions_win`
5. **효과 겹침**: 진영 보너스 · 동반수 버프 · 팀 부적 버프는 한 배율에 더해지고(곱하지 않는다), 같은 팀 부적은 여러 명이 껴도 가장 높은 하나만 먹는다. → Task 1 `fb_allymod_additive_team_bonus` · Task 7 `familiar_team_buff_additive` · Task 6 `charm_team_no_stack`

---

### Task 1: 전투 확장 · 곁 전투 칸 · 새 재화 · 해금 키

**Files:**
- Create: `src/fantasy/side.js`(곁 전투 칸 · 효과 어휘)
- Modify: `src/fantasy/battle.js`(fromSpecs · heroSpec · 시작 상태 · allyMod · 동반수 시전자 · endState), `src/fantasy/data_core.js`(CURRENCIES), `src/fantasy/campaign.js`(UNLOCK 8개 추가, UNLOCK_LATER 삭제), `src/fantasy/view.js`(`V.CUR_ICON` 새 재화), 언어 파일 3개, `index.html` · `test/helpers.js`(side.js는 battle_fx.js 뒤)
- Test: `test/fan_side.test.js`

**Interfaces:**
- `G.FB.heroSpec(id, lv, tier, pos, extra?) -> spec` — 팬 상태 없이 영웅 유닛 명세(능력치 = `Fan.statsAt`과 같은 식, 장비 없음, 스킬 레벨 = 레벨 규칙). 퍼즐 · 결투 상대 · 탐사 도우미가 쓴다.
- `G.FB.fromSpecs(allySpecs, foeSpecs, seed, opts) -> bt` — foe 쪽에 영웅 명세도 올 수 있다(결투).
- `opts.start = { a: {ref: {hp: 0~1, energy: 0~1000}}, f: [hp 비율 | null] }` — 시작 체력(최소 1) · 에너지. 없으면 지금과 같다.
- `opts.allyMod = { atk, hp, def, spd, crit, energy, shield, steal, healIn }`(팀 전체, 비율 · 값) 와 유닛 명세의 `spec.mod`(같은 키, 그 영웅만)
  - atk · hp · def · spd는 `1 + 진영 보너스 + allyMod + spec.mod`로 **더해서** 한 배율. crit은 더하기. energy = 시작 에너지 +, shield = 시작 보호막(최대 체력 비율), steal = 시작부터 흡혈(99초 상태), healIn = 받는 회복 +비율(`FB.heal`에서).
  - `spec.ks = { ultMul, energy }` — 애장 무기 단계 효과(궁극기 크기 배율 · 시작 에너지).
- `opts.familiar = { id, parts, every, atk }` — 아군 쪽 보이지 않는 시전자 `bt.fam`(대상이 되지 않음, key `'fam'`). `every`초마다 `parts`를 쓴다(첫 시전 = every). 사건 `{t:'fam', key}`.
- `G.FB.endState(bt) -> { a: {ref: {hp: 비율, energy}}, f: [hp 비율] }`, `G.FB.damageDealt(bt) -> n`(아군 피해 합)
- `G.Fan.EFF_KEYS = ['atk','hp','def','spd','crit','energy','shield','steal','healIn']` — 축복 · 부적 · 동반수가 같은 어휘를 쓴다. `G.Fan.sumEff(list) -> allyMod`(같은 키는 더함)
- 곁 전투 칸(탐사 · 시험 · 사냥 · 결투 공용, 첨탑은 지금대로 따로): `Fan.sideStart(fan, mode, bt)`, `Fan.sideLive(fan) -> {mode, bt}|null`, `Fan.sideClose(fan)` — 한 번에 하나. 새로 시작하면 앞의 것은 닫힌다(모드별 버림 규칙은 각 작업).
- `FD.CURRENCIES`에 `coin, trophy, medal, treat, ess1, ess2, ess3` 추가(옛 저장은 newState 기본값 0).

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `fb_no_opts_unchanged`: 1-12 · 5-40 · 첨탑 50층 전투를 시드 7로 끝까지 돌린 사건 수 · 결과 · 틱 수가 넓히기 전 값(시험에 상수로 박아 둔다)과 같다
  - `fb_specs_deterministic`: `heroSpec('sunny', 100, 2)` 능력치 = 같은 레벨 · 단계 팬 영웅의 `statsAt`(장비 없음); 같은 시드 두 번 → 같은 사건
  - `fb_start_state_carry`: start hp 0.4 → 시작 hp = round(maxHp × 0.4), energy 700 → 700; hp 0은 1로 올린다
  - `fb_allymod_additive_team_bonus`(Review Focus 5): 같은 진영 5명(+20% · +25%) + allyMod atk 0.10 → base.atk = round(s.atk × 1.30), hp = round(s.hp × 1.25)(allyMod hp 없음)
  - `fb_familiar_casts_every`: every 10 → 90초 동안 `fam` 사건 정확히 9번, 동반수는 대상 목록에 없다
  - `fb_end_state`: 끝난 뒤 endState의 a 비율이 각 유닛 hp/maxHp와 같다
  - `unlock_stage3_catchup`: best `'9-1'`인 옛 저장 → journal · delve · duel · charm · puzzle · hunt · familiar 열림, keepsake 닫힘
  - `save_compat_currencies`: cur에 새 재화가 없는 저장 → 모두 0
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현** — `mkUnit`에 mod · start를 넣고, `FB.fromSetup`은 `G.Fan.teamMods(fan, team)` · `G.Fan.heroMod(fan, id)`가 있으면 읽는다(Task 6 ~ 8이 채운다. 지금은 없음 = 빈 효과).
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `feat(fan): 전투 확장 · 곁 전투 칸 · 3단계 재화 · 해금 키`

### Task 2: 심층 탐사 (로그라이크 3층)

**Files:**
- Create: `src/fantasy/delve.js`, `src/fantasy/data_delve.js`(축복 22종 · 칸 가중치 · 보상 표)
- Modify: `src/fantasy/hero.js`(newState `delve`), `src/core/save.js`, `index.html`, `test/helpers.js`, `src/fantasy/tasks.js`(COUNT_KEYS `delve`)
- Test: `test/fan_delve.test.js`

**Interfaces:**
- `Fan.delveKey(now)` — 48시간 창 열쇠: 현지 날짜의 날 번호(UTC 자정 기준 정수)를 2로 내린 날의 `dayKey`. 창이 바뀌면 새 탐사.
- `Fan.DELVE = { rows:[6,7,8], lanes:3, pw:[0.55,0.7,0.85], elite:1.3, boss:1.5, kinds:{fight:46, elite:12, merchant:8, spring:12, revive:6, boon:10, helper:6}, spring:{hp:0.35, energy:300}, revive:{hp:1}, afterWin:0.1, coin:{fight:20, elite:45, boss:[150,220,300]}, ess:[{ess1:12},{ess1:8, ess2:10},{ess2:6, ess3:10}], charmElite:0.25, helpersMax:2, boonOffer:3, merchant:{boon:80, heal:40} }`
- 판 생성 `Fan.delveRoll(fan, now)` — 창이 앞으로 바뀌면 `run = null`(진행 중이던 판은 끝, 이미 받은 보상은 그대로). `Fan.delveStart(fan, now) -> run|null`은 그 창에 판이 없을 때만 만든다(창마다 한 판).
  - 층은 줄(row) × 3칸 길이고, 마지막 줄은 보스 한 칸이다. 첫 줄 위치에서 다음 줄의 이웃 칸(같은 칸 · 좌우 한 칸)으로만 간다. 고르면 그 줄의 다른 칸과 지나온 줄은 사라진다.
  - 적 강도: 판을 만들 때 실제 레벨 기준 상위 5명 전투력 합 `run.pw`을 찍어 두고, 칸의 적 전투력 ≈ `pw × DELVE.pw[층] × (정예·보스 배율)`. `Fan.fitRef(ch, target)`(이분 탐색, 캐시)으로 `FD.enemiesFor`의 기준 레벨을 고른다. 칸 내용 · 적은 `fan.seed + delveKey + 층 + 칸` 시드로 결정론.
- 이동 · 칸: `Fan.delveMoves(fan) -> [{r,c}]`, `Fan.delveMove(fan, c, now) -> {kind, ...}|null`
  - fight · elite · boss → `run.fight = {r, c, seed}`만 세우고 전투는 `delveBattle`로 연다.
  - spring: 산 영웅 hp +0.35(상한 1) · 에너지 +300. revive: 쓰러진 영웅 한 명 hp 1(고르기, 없으면 아무것도). merchant: 축복 1개(탐사 주화 80) · 전원 회복 +0.3(40)을 산다(`delveBuy(fan, what)`). boon: 3개 중 1개(`run.offer`, `delvePickBoon(fan, i)`). helper: 상위 5명 최저 실제 레벨 · 단계로 안 가진 영웅 3명 중 1명(`delvePickHelper(fan, i)`, 판에 2명까지, 진형 id `'h:<영웅id>'`).
- 진형 `Fan.delveSetTeam(fan, team5)` — 쓰러진(hp 0) 영웅은 못 넣는다. 도우미는 `FB.heroSpec`으로 만든다.
- 전투 `Fan.delveBattle(fan, now, mods) -> bt|null` — `run.fight`가 있을 때만. `opts.start`(판의 hp · en · 그 칸의 남은 적 hp `foeHp`), `opts.allyMod = sumEff(축복)`. `sideStart(fan,'delve',bt)`. 다시 열어도 같은 `run.fight.seed`.
- `Fan.delveFinish(fan, bt, now) -> {win, rewards}|null` — 끝난 bt만. 이기면 끝 상태를 판에 옮기고 산 영웅 hp +afterWin, 칸 보상(주화 · 정예 부적 확률 · 층 보스 정수), `fight = null`, 위치 이동. 지면 쓰러진 영웅 hp 0 · 남은 적 hp를 칸에 적고 `fight = null`(그 칸에 다시 도전할 수 있다). 끝나지 않은 bt로 부르는 "물러나기"는 지금 끝 상태를 진 것처럼 적는다.
- `Fan.delveRevive(fan, id)` — 부활 물약 1개(판마다 1).
- `Fan.delveQuit(fan)` — 판을 버린다(이 창에는 더 없다).
- 상태: `fan.delve = { key:'', run:null | { key, floor, r, c, pw, grid:[[{k, gone, foeHp?}]], team:[5], hp:{id:비율}, en:{id:n}, boons:[id], offer:[id]|null, helpers:[{id,lv,tier}], helperOffer:[id]|null, revive:1, fight:null|{r,c,seed}, done:false }, runs:0, bestFloor:0 }`
- 축복 22종 `FD.BOONS = [{id, rare:1~3, eff:{EFF 키: 값}, only?:{faction|role}}]` + 탐사 전용 효과 3종(`afterWin` · `coinP` · `springP`, 전투 밖에서 읽음). 이름은 우리 것(예: `ember_vow` · `tidal_hymn` · `iron_psalm` …).

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `delve_window_48h`: 같은 창 두 번 → 같은 판, 48시간 창이 바뀌면 새 판, 시계를 되돌리면 그대로
  - `delve_adjacent_only`: (r, c=0)에서 c=2로 가면 null, 지나온 줄 · 고르지 않은 칸은 `gone`
  - `delve_hp_energy_carry`: 첫 전투에서 hp 0.6 · 에너지 400으로 끝난 영웅이 다음 전투 시작 hp = round(maxHp × 0.7)(afterWin 0.1) · 에너지 400
  - `delve_dead_stay_dead`: 진 전투에서 쓰러진 영웅은 진형에 못 넣고, 부활 칸이나 물약으로만 돌아온다(물약은 판마다 1)
  - `delve_boon_pick_1_of_3`: offer 3개, 고른 것만 boons에 들어가 다음 전투 allyMod에 반영
  - `delve_reload_resumes_same_fight`(Review Focus 1): 전투 시작 → 직렬화 · 역직렬화 → `sideLive` null, `run.fight` 그대로, 이동 막힘, `delveBattle`이 같은 시드 · 같은 시작 hp를 돌려주고 입력 없이 돌리면 처음과 같은 결과
  - `delve_floor_boss_rewards_once`: 3층 보스까지 → 주화 · 정수가 표대로 한 번만, `done` 뒤 이동 null
  - `delve_no_dia`: 판 하나를 끝까지 해도 다이아 변화 0
  - `save_compat_delve`: delve 칸이 없는 저장 / 깨진 run(hp 1.5, team 6칸) → 기본값
- [ ] **Step 2 ~ 5**: 실패 확인 → 구현 → 전체 시험 → 커밋 `feat(fan): 심층 탐사`

### Task 3: 전술 시험 (퍼즐)

**Files:**
- Create: `src/fantasy/puzzle.js`, `src/fantasy/data_puzzles.js`, `tools/puzzle_find.js`(정답 찾기 도구 — 후보 진형 · 궁극기 틱을 훑어 이기는 것과 "늘어선 그대로는 지는" 문제를 찾아 데이터 줄을 찍는다)
- Modify: `hero.js`(newState `puzzle`), `save.js`, `index.html`, `test/helpers.js`, `tasks.js`(COUNT_KEYS `puzzle`)
- Test: `test/fan_puzzle.test.js`

**Interfaces:**
- `FD.PUZZLES = [{ id:'p6_1', ch:6, seed, heroes:[{id, lv, tier}](5~7명 후보), foes:[{mon, lv, tier, pos}], auto:false, solution:{ team:[5칸 영웅id|null], inputs:[{tick, a}], auto:bool }, reward:{dia:50, flyer:1, gold} }]` — 6 ~ 20장 장마다 2개, 모두 30개. 장 X의 시험은 `'X-40'`을 깨면 열린다(6장은 `'6-40'` = 해금과 같음).
- `Fan.puzzleList(fan) -> [{id, ch, open, done}]`
- `Fan.puzzleBattle(fan, id, team5, opts={auto}) -> bt|null` — 해금 · 열림 · 후보 안의 영웅만 · 중복 없음. 시드는 데이터의 seed(같은 진형 · 같은 입력 = 같은 결과). 팬의 장비 · 부적 · 동반수 · 애장은 쓰지 않는다. `sideStart(fan,'puzzle',bt)`.
- `Fan.puzzleWin(fan, id, bt) -> {rewards}|null` — 이긴 bt만, 처음 한 번만 보상. 다시 풀기는 되지만 보상 없음.
- 상태: `fan.puzzle = { done:{id:true} }`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `puzzle_solutions_win`(Review Focus 4): 모든 시험에 대해 `FB.replay(정답 진형, 적, seed, {autoUlt: solution.auto}, solution.inputs)`가 `'win'`
  - `puzzle_not_trivial`: 후보를 늘어선 순서 그대로 5칸에 넣고 자동 궁극기로 돌리면 시험의 절반 이상이 진다
  - `puzzle_fixed_units`: 팬 영웅 레벨 · 장비를 바꿔도 같은 진형 전투의 사건이 같다
  - `puzzle_reward_once`: 두 번 이겨도 보상은 한 번(dia +50 한 번)
  - `puzzle_gate`: 6-40 전에는 null, 7장 시험은 7-40을 깨야 열림
  - `puzzle_data_valid`: 후보 영웅 · 적 키가 데이터에 있고, 정답 팀이 후보 안 · 중복 없음, id가 겹치지 않음
  - `save_compat_puzzle`
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): 전술 시험`

### Task 4: 거대 마수 사냥

**Files:**
- Create: `src/fantasy/hunt.js`
- Modify: `src/fantasy/data_stages.js`(사냥 마수 4종을 `FD.BOSSES`에 넣되 `BOSS_KEYS`에는 넣지 않는다 → `FD.HUNT_KEYS`), `src/fantasy/art_monsters.js`(마수 4종 `MON_DEF` — 기존 몸통 + 크기 1.6 · 새 색 · 새 덧부품), `hero.js`, `save.js`, `index.html`, `test/helpers.js`, `tasks.js`(COUNT_KEYS `hunt`), `test/fan_art.test.js`(마수 키 포함)
- Test: `test/fan_hunt.test.js`

**Interfaces:**
- `FD.HUNT_KEYS = ['moss_titan', 'dusk_moth', 'brood_matron', 'cinder_lord']`(몸통 golem · bat · spider · imp, 패턴 enrage · invuln · summon · shield)
- `Fan.HUNT = { daily:2, hpMul:40, lvPlus:4, tiers:[0.01,0.03,0.06,0.10,0.15,0.22,0.30,0.40,0.55,0.75], reward:{trophy:[20,35,50,70,90,115,140,170,210,260], gold:t=>2000*t, treat:t=>2*t, stone:t=>5*t} }` — 단계 = 넣은 피해 / 마수 최대 체력이 넘은 마지막 문턱(0이면 단계 0, 보상 없음). 다이아 없음.
- `Fan.huntRoll(fan, now)` — 주가 앞으로 바뀌면 마수 = `HUNT_KEYS[주 번호 % 4]`, 레벨 = 그때 개척 스테이지 기준 레벨 + 4, 주 기록 초기화. 날이 바뀌면 오늘 사용 0.
- `Fan.huntInfo(fan, now) -> {boss, lv, maxHp, left, best:{dmg,tier}, resetAt}`
- `Fan.huntBattle(fan, seed, now, mods) -> bt|null` — 해금 · 남은 횟수. **시작할 때 횟수를 쓴다.** `hunt.pending = {seed, week, day}`. 진형 = `fan.team`, 마수 한 마리(pos 0), 90초(`K.LIMIT`). `bt.hunt = {boss, lv, week}`. `sideStart(fan,'hunt',bt)`.
- `Fan.huntResume(fan, now) -> bt|null` — 살아 있는 전투가 없고 pending의 주가 지금 주와 같을 때만, 같은 시드로 새 전투(횟수 안 씀). 주가 바뀐 pending은 roll에서 버린다.
- `Fan.huntFinish(fan, bt, now, mods) -> {dmg, tier, rewards}|null` — 끝난 전투 또는 "그만하기"(끝나지 않은 bt도 지금까지 피해로). 피해 × `mods.mul('huntDmg')`. 보상은 `bt.hunt`의 마수 기준으로 한 번(`bt.hunt.paid`), `pending = null`. 주 최고 기록은 `bt.hunt.week === hunt.week`일 때만 고친다.
- 상태: `fan.hunt = { week:'', boss:'', lv:0, day:'', used:0, best:{dmg:0, tier:0}, pending:null|{seed, week, day} }`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `hunt_weekly_rotation`: 월요일마다 마수가 4종을 차례로 돈다, 같은 주 안에서는 레벨이 고정
  - `hunt_daily_attempts`: 하루 2번, 시작만 해도 1번 줄고, 다음 날 다시 2
  - `hunt_tier_from_damage`: 최대 체력의 6%를 넣으면 단계 3(문턱 이상이면 넘은 것), 0.5%면 단계 0 · 보상 없음
  - `hunt_week_boundary_mid_fight`(Review Focus 2): 일요일 23:59:30 시작 · 월요일 0:00:40 끝 → 보상은 시작 마수로 한 번, 일요일 사용 1, 월요일 남은 2, 새 주 best 0
  - `hunt_reload_resume`: 시작 → 저장 · 불러오기 → `huntResume`이 같은 시드 bt(횟수 그대로), 두 번째 resume은 끝난 뒤 null
  - `hunt_no_dia`
  - `save_compat_hunt`
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): 거대 마수 사냥`

### Task 5: 결투장 (가짜 순위전)

**Files:**
- Create: `src/fantasy/duel.js`, `src/fantasy/data_duel.js`(가짜 이름 단어 목록 · 서버 태그 · 순위 보상 표)
- Modify: `hero.js`, `save.js`, `mail.js`(주간 결투 우편 키 `duelWeek`), `index.html`, `test/helpers.js`, `tasks.js`(COUNT_KEYS `duel`)
- Test: `test/fan_duel.test.js`

**Interfaces:**
- `Fan.DUEL = { daily:5, start:1000, opp:[0.85,1.0,1.15], win:{base:20, per100:10, min:8, max:40}, lose:10, medal:{win:12, lose:4}, defense:3, defStep:8, board:60, weekKeep:0.5, ranks:[[1,{medal:600, gold:60000, dust:300}],[3,…],[10,…],[30,…],[60,…],[Infinity,{medal:80, gold:8000}]] }`
- 가짜 이름: `'[S' + n + '] ' + G.t('fan.du.na.'+i) + G.t('fan.du.nb.'+j)` 꼴(예: 「[S7] 졸린주먹밥」 · 「[S12] 방치의달인」). 단어는 30개 × 30개, 우리 농담만.
- `Fan.duelRoll(fan, now)` — 날이 앞으로 바뀌면 사용 0 · 새로고침 0, 방어 결과 `defense`번을 시드(`fan.seed + dayKey`)로 굴려 rating ±defStep · 기록. 주가 앞으로 바뀌면 지난 주 순위로 보상 우편(`duelWeek`), rating = 1000 + floor((rating − 1000) × weekKeep).
- `Fan.duelOpponents(fan, now) -> [{name, server, rating, team:[{id,lv,tier,pos}], power}]` — 3명, `fan.seed + dayKey + refresh` 시드. 진형 전투력 ≈ 내 진형 전투력 × opp[k](영웅 고르고 레벨을 맞춤). `Fan.duelRefresh(fan, now)` 무료(하루 제한 없음, 시드만 바뀜).
- `Fan.duelBattle(fan, k, seed, now, mods) -> bt|null` — 남은 횟수 · 해금. **시작할 때 진 것으로 먼저 적는다**(횟수 −1 · rating −lose · 메달 lose). `bt.duel = {k, opp}`. `sideStart(fan,'duel',bt)`.
- `Fan.duelFinish(fan, bt, now) -> {win, dRating, medal}|null` — 이기면 미리 적은 패배를 되돌리고 win 공식 적용(+ 메달 win). 한 번만.
- `Fan.duelBoard(fan, now) -> {rank, top:[…10]}` — 가짜 60명(`fan.seed + weekKey`, 날마다 조금씩 오름) 사이 내 순위. `Fan.duelSetDefense(fan, team5)`.
- 상태: `fan.duel = { day:'', week:'', used:0, refresh:0, rating:1000, def:[5], log:[{at, kind:'atk'|'def', win, d}] (최대 20), wins:0 }`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `duel_opponents_deterministic`: 같은 날 · 같은 새로고침 → 같은 3명(이름 · 진형), 새로고침하면 바뀜, 이름은 데이터 단어 조합
  - `duel_daily_attempts`: 5번, 다음 날 다시 5
  - `duel_abandon_counts_as_loss`: 시작 후 닫기(finish 없음) → rating 990 · 메달 +4 · 사용 1
  - `duel_win_rating`: rating 1000이 1100인 상대를 이기면 +30, 메달 +12
  - `duel_defense_on_day_roll`: 날이 바뀌면 방어 기록 3줄, 시계를 되돌리면 안 생김
  - `duel_weekly_mail_once`: 월요일에 순위 보상 우편 1통(다이아 없음), 같은 주 두 번째 roll엔 없음, rating이 1000 쪽으로 반 줄어듦
  - `save_compat_duel`
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): 결투장`

### Task 6: 부적

**Files:**
- Create: `src/fantasy/charm.js`(데이터 포함)
- Modify: `hero.js`(newState `charms`, `statsAt`이 자기 부적 능력치 비율을 곱함), `battle.js`(fromSetup이 `Fan.teamMods`/`Fan.heroMod`를 읽음 — 자리는 Task 1), `spire.js`(25층마다 부적 1), `delve.js`(정예 확률 · 3층 보스 부적 1 연결), `save.js`, `index.html`, `test/helpers.js`
- Test: `test/fan_charm.test.js`

**Interfaces:**
- `FD.CHARMS = [{id, scope:'self'|'team', eff:{키: [1레벨 값, 레벨당]}}]` 12종(이름 예: `ember_locket` · `oak_band` · `tide_bell` · `quill_charm` · `lucky_knuckle` · `mender_leaf` · `veil_pin` · `leech_fang` · `war_drum` · `stone_heart` · `gale_feather` · `iron_thimble`). 레벨 1~10.
- `Fan.charmGain(fan, id?, rng?) -> uid` — 없으면 시드 굴림. 가방 60개가 차면 대신 탐사 주화 30.
- `Fan.charmEquip(fan, heroId, uid)`(해금 · 한 영웅 1칸, 다른 영웅이 끼던 것이면 옮김), `Fan.charmUnequip(fan, heroId)`
- `Fan.charmUpCost(lv) -> {gold: 2000 × lv, coin: 10 × lv}`, `Fan.charmUp(fan, uid, mods) -> bool`
- `Fan.heroMod(fan, id)` — 자기(self) 부적의 특수 효과(energy · shield · steal · healIn) + 애장 효과(Task 8). 능력치 비율(atk · hp · def · spd · crit)은 `statsAt`에 들어가 전투력에도 보인다.
- `Fan.teamMods(fan, team) -> allyMod` — 진형에 든 영웅들의 팀 부적: **같은 부적 id는 가장 높은 레벨 하나만**, 다른 id끼리는 더함. + 동반수(Task 7).
- 상태: `fan.charms = { inv:[{uid, id, lv}], next:1, worn:{heroId: uid} }`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `charm_equip_one_per_hero`: 두 번째를 끼면 앞의 것이 빠지고, 다른 영웅에게 끼면 옮겨 간다
  - `charm_self_stats_in_power`: atk 부적 레벨 1(+5%) → 그 영웅 atk = round(atk × 1.05), `power`가 오른다
  - `charm_team_no_stack`(Review Focus 5): 같은 팀 부적 lv3 · lv5를 두 영웅이 끼면 lv5 값만, 다른 팀 부적과는 더함
  - `charm_upgrade_cost`: lv 4 → 5에 골드 8000 · 주화 40, 10에서 멈춤
  - `charm_lock`: 6-4 전에는 끼기 실패(얻기는 됨)
  - `spire_25_gives_charm`: 25 · 50층에서 가방 +1, 다른 층 보상은 그대로
  - `save_compat_charm`: 없는 저장 · worn이 없는 uid를 가리키는 저장 → 기본값
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): 부적`

### Task 7: 동반수

**Files:**
- Create: `src/fantasy/familiar.js`(데이터 포함)
- Modify: `charm.js`(`teamMods`에 동반수 버프 더함), `battle.js`/`sim.js`(fromSetup이 `Fan.familiarOpts(fan)`을 opts.familiar로 — 캠페인 · 첨탑 · 탐사 · 사냥 · 결투에 적용, 전술 시험 제외), `hero.js`, `save.js`, `index.html`, `test/helpers.js`
- Test: `test/fan_familiar.test.js`

**Interfaces:**
- `FD.FAMILIARS = [{id, buff:{키: [1레벨, 레벨당]}, kit, every:[12, 0.11](초 = max(everyMin, 12 − 0.11 × (lv − 1))), atk:[팀 평균 공격 배율]}]` 4종
  - `ember_kit`(atk +2% … , 불씨 `burn@foes`), `moss_shell`(hp, `shield@weak`), `dew_sprite`(healIn, `heal@allies`), `gale_owl`(spd, `dmg@rand` + 에너지 조금)
- `Fan.FAMILIAR = { maxLv:60, feed:lv => 5 + lv, everyMin:6 }`
- `Fan.familiarPick(fan, id)` — 해금 때 4종 중 하나를 공짜로(한 번). 나머지는 사냥 상점 「알」로.
- `Fan.familiarSet(fan, id)`(팀당 1마리), `Fan.familiarFeed(fan, mods) -> bool`(먹이 `treat`)
- `Fan.familiarOpts(fan, team) -> opts.familiar|null`, 팀 버프는 `teamMods`에 더한다
- 상태: `fan.familiar = { own:{id: lv}, active:null, picked:false }`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `familiar_pick_once`: 두 번째 pick은 실패, 8-1 전에는 실패
  - `familiar_feed_cost`: lv 10 → 11에 먹이 15, 60에서 멈춤
  - `familiar_team_buff_additive`(Review Focus 5): 같은 진영 5명 + ember_kit atk 0.05 + war_drum 팀 atk 0.04 → base.atk = round(s.atk × 1.29)
  - `familiar_casts_in_campaign`: 캠페인 전투 90초에 `fam` 사건이 생기고, 전술 시험 전투엔 없다
  - `familiar_every_shrinks`: lv 1 every 12초, lv 60 every 6초(everyMin)
  - `save_compat_familiar`
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): 동반수`

### Task 8: 애장 무기

**Files:**
- Create: `src/fantasy/keepsake.js`
- Modify: `hero.js`(statsAt에 애장 능력치), `charm.js`(`heroMod`에 ks 효과), `save.js`, `index.html`, `test/helpers.js`
- Test: `test/fan_keepsake.test.js`

**Interfaces:**
- `Fan.KEEPSAKE = { minTier:6, max:30, cost:[{cur:'ess1', base:3}, {cur:'ess2', base:7}, {cur:'ess3', base:11}], perLv:{atk:0.01, hp:0.01}, at10:{ultMul:1.2}, at20:{energy:250}, at30:{ultMul:1.4, atk:0.10} }`
  - +k(1~30)로 올리는 비용: 구간 b = ceil(k/10), 구간 안 순번 i(1~10) → `cost[b].base + 2 × (i − 1)` 개. 구간 합 120 · 160 · 200(원작 수치와 다르게).
- `Fan.keepsakeOpen(fan, id)` — 해금(`10-1`) · **실제** `h.tier >= 6`(유대 레벨과 무관)
- `Fan.keepsakeCost(lv) -> {cur, n}|null`, `Fan.keepsakeUp(fan, id, mods) -> bool`(`mods.mul('ksCost')`)
- `Fan.keepsakeLv(fan, id)`, `Fan.keepsakeEff(fan, id) -> {atk, hp, ultMul, energy}`
- 출처: 탐사 층 보스(Task 2 표) · 탐사 상점 · 사냥 9 · 10단계 보상(ess2 · ess3 소량 — 여기서 표에 더한다)
- 상태: `fan.keepsake = { heroId: lv }`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `keepsake_gate`: tier 5 영웅은 열 수 없고, tier 6이면 열림, 10-1 전엔 아무도 못 연다
  - `keepsake_costs`: +1 = ess1 3, +10 = ess1 21, +11 = ess2 7, +30 = ess3 29, 구간 합 120 · 160 · 200
  - `keepsake_milestones`: +9 ultMul 1, +10 1.2, +20 energy 250, +30 ultMul 1.4 · atk +40%(레벨 30% + 10%)
  - `keepsake_bonded_hero`(Review Focus 3): saga 영웅을 유대 칸에 넣어도 강화된다, 칸에서 빼도 lv 그대로, adept 영웅은 유대 기준 레벨(bondLevel)이 180이어도 못 연다
  - `keepsake_power`: +10이면 power가 오른다(atk · hp ×1.10)
  - `save_compat_keepsake`: 없는 저장 · 없는 영웅 id · lv 31 → 기본값
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): 애장 무기`

### Task 9: 원정 수첩 · 모드 상점

**Files:**
- Create: `src/fantasy/journal.js`, `src/fantasy/modeshop.js`
- Modify: `tasks.js`(`taskClaim`이 받은 점수만큼 `Fan.journalXp`), `mail.js`(시즌 넘김 우편 키 `journalEnd`), `hero.js`, `save.js`, `index.html`, `test/helpers.js`
- Test: `test/fan_journal.test.js`

**Interfaces:**
- 수첩
  - `Fan.JOURNAL = { days:28, levels:30, xpPer:100, free:[30줄], prem:[30줄] }` — 무료 줄: 골드 · 가루 · 주화 · 먹이 · 전단(10 · 20 · 30레벨), 5레벨마다 다이아 30(시즌 합 180). 프리미엄 줄은 보여 주기만 한다.
  - `Fan.journalSeason(now)` — 날 번호를 28로 내린 날의 dayKey. 시즌이 앞으로 바뀌면 xp · 받은 칸 초기화, 못 받은 무료 보상은 `journalEnd` 우편 한 통으로.
  - `Fan.journalXp(fan, n, now)` — 임무 점수(일일 · 주간 모두). 하루 최대 약 137점 → 30레벨까지 약 22일.
  - `Fan.journalClaim(fan, lv, now)`, `Fan.journalClaimAll(fan, now)` — 무료 줄만. 프리미엄 칸은 `fan.journal.premium || mods.flag('journalPremium')`일 때만(지금은 늘 거짓).
  - `Fan.journalBuy(fan) -> Fan.fakePurchase(fan, 'journal')` — 늘 실패, 상태 그대로(`OFFERS`에 `journal` 상품 추가).
  - 상태: `fan.journal = { season:'', xp:0, free:{lv:true}, prem:{lv:true}, premium:false }`
- 모드 상점
  - `Fan.MODE_SHOP = { delve:{cur:'coin', items:[…]}, hunt:{cur:'trophy', items:[…]}, duel:{cur:'medal', items:[…]} }`, 칸 = `{id, give:{…}|{charm:1}|{egg:1}|{gear:1}, price, week}`(주간 한도)
    - delve: ess1 ×5 150(4) · ess2 ×5 250(3) · ess3 ×5 400(2) · 부적 300(2) · 증표 200(2) · 가루 50 100(5)
    - hunt: 먹이 20 100(10) · 알(안 가진 동반수) 1200(1) · 강화석 100 80(5) · ess1 ×5 200(2)
    - duel: 전단 1 400(2) · 장비 150(3) · 먹이 20 120(5) · ess2 ×5 300(2)
  - `Fan.modeShopList(fan, mode, now)`, `Fan.modeShopBuy(fan, mode, id, now) -> bool` — 해금된 모드만, 주(월요일)마다 한도 초기화(앞으로만). `Fan.count(fan,'shopBuy')`.
  - 상태: `fan.modeShop = { week:'', bought:{'delve.ess1': n} }`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `journal_xp_from_tasks`: 임무 하나(15점)를 받으면 xp +15, 받지 않은 임무는 0
  - `journal_claim_free_only`: 레벨 5 무료 칸 → 다이아 +30, 프리미엄 칸은 실패
  - `journal_fake_buy_fails`: `journalBuy` → ok false, 상태 JSON 그대로
  - `journal_season_roll_mails_unclaimed`: 28일 뒤 못 받은 무료 보상이 우편 1통, xp 0, 시계를 되돌리면 그대로
  - `modeshop_weekly_limit`: ess1을 4번 사면 5번째 실패, 월요일 0시 뒤 다시 됨
  - `modeshop_own_currency`: 결투 상점은 메달로만, 메달이 모자라면 실패하고 다른 재화는 그대로
  - `modeshop_no_dia_loop`: 세 상점 어느 칸도 다이아를 주지 않는다
  - `save_compat_journal_shop`
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): 원정 수첩 · 모드 상점`

### Task 10: 3단계 화면 ① — 탐사 · 시험 · 사냥 · 결투

**Files:**
- Create: `src/fantasy/view_side.js`(곁 전투 공용 화면 — `view_spire.js`의 전투 캔버스 · rAF 루프 · 결과 패널을 함수로 꺼낸다), `view_delve.js`, `view_puzzle.js`, `view_hunt.js`, `view_duel.js`
- Modify: `view_adv.js`(카드 4장: delve · puzzle · hunt · duel, 잠김 · 빨간 점 · 한 줄 설명), `view_spire.js`(공용 화면을 쓰게 — 동작은 그대로), `css/fantasy.css`, 언어 파일, `index.html`

- [ ] **Step 1: 화면을 만든다**
  - **공용 곁 전투**: `G.FanSide.run(V, host, bt, {onEnd, leaveLabel})` — 실제 시간 × 배속으로 `FB.step`, 궁극기 버튼, 끝나면 onEnd 한 번. 화면을 떠나면 모드의 버림 규칙(탐사 = 이어서 하기 버튼, 사냥 = 「그만하고 받기」, 결투 = 패배)
  - **심층 탐사**: 층 지도(줄 × 3칸, 갈 수 있는 칸만 밝게, 지나간 칸은 사라짐), 칸 아이콘 7종, 진형(영웅별 체력 · 에너지 막대 · 쓰러짐), 축복 목록, 3개 중 1개 고르기 카드, 상인 · 샘 · 부활 · 도우미 팝업, 부활 물약, 판 버리기(확인)
  - **전술 시험**: 장별 목록(열림 · 깸), 후보 영웅 고르기 → 5칸 배치 → 도전, 자동 궁극기 스위치, 실패하면 「다시」
  - **거대 마수 사냥**: 이번 주 마수 큰 그림 · 남은 시간 · 남은 횟수, 피해 막대에 단계 문턱 눈금, 결과(피해 · 단계 · 보상), 이번 주 최고
  - **결투장**: 내 순위 · rating · 남은 횟수, 상대 3명 카드(가짜 서버 · 이름 · 진형 전투력), 새로고침, 방어 진형 설정, 기록(공격 · 방어), 순위표 10명
- [ ] **Step 2: 확인** — `tools/shot.cjs`로 두 폭(420×800, 390×844)에서 위 화면을 찍어 열어 본다(`?dev=1`로 해금 강제 가능). 콘솔 오류 0. 탐사 전투 중 새로 고침 → 「이어서 싸우기」가 보이는지 확인.
- [ ] **Step 3: 전체 시험 PASS**
- [ ] **Step 4: 커밋** — `feat(fan): 탐사 · 시험 · 사냥 · 결투 화면`

### Task 11: 3단계 화면 ② — 부적 · 동반수 · 애장 무기 · 수첩 · 모드 상점 · 그림

**Files:**
- Create: `src/fantasy/art_companions.js`(동반수 4종 · 부적 아이콘 12종 · 정수 3종 아이콘, art_draw 부품), `view_journal.js`, `view_modeshop.js`
- Modify: `view_hero_detail.js`(부적 칸 · 애장 무기 칸과 강화), `view_heroes.js`(진형 화면에 동반수 칩 · 팀 버프 합계), `view_adv.js`(카드: journal · 동반수 · 모드 상점 입구 — 모드 상점은 각 모드 화면 안에도 버튼), `view_misc.js`(가방에 새 재화 · 부적 목록), `css/fantasy.css`, 언어 파일, `index.html`, `test/helpers.js`, `test/fan_art.test.js`

- [ ] **Step 1: 화면을 만든다**
  - **영웅 상세**: 부적 칸(끼기 · 빼기 · 강화, 팀 효과면 「같은 부적은 가장 높은 하나만」 안내), 애장 무기(잠김 사유: 해금 · 단계, 단계 눈금 +10 · +20 · +30 효과, 강화 비용 정수)
  - **진형**: 동반수 칩(그림 · 레벨) → 동반수 화면(고르기 · 먹이 · 버프 · 스킬 주기), 팀 효과 합계 줄(진영 + 부적 + 동반수)
  - **원정 수첩**: 레벨 · xp 막대 · 시즌 남은 날, 무료 줄 · 잠긴 프리미엄 줄(자물쇠), 「프리미엄 열기」 → 가짜 오류, 모두 받기
  - **모드 상점**: 세 탭(탐사 · 사냥 · 결투), 칸 · 가격 · 이번 주 남은 수
- [ ] **Step 2: 확인** — 두 폭 스크린샷, 콘솔 오류 0. 동반수 · 부적 그림이 기존 몬스터와 같은 외곽선 · 색감인지 `tools/art_check.html`로 본다.
- [ ] **Step 3: 전체 시험 PASS**(`fan_art` 키 일치 포함)
- [ ] **Step 4: 커밋** — `feat(fan): 부적 · 동반수 · 애장 무기 · 수첩 · 모드 상점 화면`

### Task 12: 밸런스 · 언어 · 마무리

**Files:**
- Modify: `tools/fanbot.js`(새 모드를 정석대로 씀), `test/fan_balance.test.js`, `test/fan_i18n.test.js`(`stage3_data_keys_ko_en`), 설계서 3-1 표 · 4-22, 3단계 상수(각 모듈의 표만)

- [ ] **Step 1: 봇이 새 모드를 쓰게 한다**(정리마다, 시간은 가짜 시각)
  - 탐사: 창마다 판을 열고, 체력 합이 0.5 아래면 샘 · 부활을 고르고 아니면 정예 > 전투 > 축복 순, 축복은 공격 > 체력 > 나머지, 도우미는 가장 높은 전투력, 산 영웅 상위 5명으로 싸움(지면 다음 정리에 다시)
  - 전술 시험: 열린 시험을 데이터의 정답으로 푼다(사람이 풀었다고 본다 — 그만큼 다이아가 빨리 들어오는 상한값)
  - 사냥: 하루 2번 `fan.team`으로 끝까지
  - 결투: 하루 5번 가장 약한 상대
  - 부적: 영웅마다 가장 좋은 것 끼기, 남는 주화로 진형 부적 강화 / 동반수: 해금 때 `ember_kit`, 먹이 전부 / 애장: 진형의 saga 이상 영웅 중 가장 센 1명부터
  - 수첩 모두 받기, 모드 상점(정수 · 부적 · 먹이 · 전단 우선)
- [ ] **Step 2**: `node tools/fanbot.js --days=30 --seeds=1-8 --dia`(하루 2 · 3 · 4회, 3회 × 120분)를 돌린다. 목표: 하루 3회 엔딩 중앙 9~10일(2단계 10일에서 최대 약 1일 당김), 가장 긴 벽 3회 안팎. 벗어나면 3단계 상수만 고친다(전투 효과 크기 · 탐사 강도 · 모드 보상). 다이아 표에서 3단계 출처(시험 · 수첩)가 엔딩까지 합 2천 안팎이고 엔딩 뒤 15일(`--after=15`) 잔고가 불어나지 않는지 본다.
- [ ] **Step 3**: 설계서 3-1에 「3단계 반영 측정」 표(장별 도달일 · 시나리오 비교 · 다이아 몫)와 4-22에 「3단계 봇으로 맞춘 규칙」(바뀐 수치 · 봇이 찾은 함정)을 기록한다.
- [ ] **Step 4**: `fan_i18n`에 3단계 표 키(축복 22 · 시험 30 · 마수 4 · 결투 단어 · 부적 12 · 동반수 4 · 수첩 · 모드 상점 · 새 재화 · 해금 8) ko · en 검사를 더한다. zh 영어 복사 확인.
- [ ] **Step 5: 전체 시험 PASS**
- [ ] **Step 6: 커밋** — `tools: 3단계 시스템 반영 밸런스`
