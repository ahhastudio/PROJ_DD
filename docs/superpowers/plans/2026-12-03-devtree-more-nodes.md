# 작업실 노드 늘리기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 작업실(개발 도구 노드 트리)을 53노드 · 131레벨 → 약 100노드 · 300레벨 이상으로 늘리고, 안개 「?」를 두 걸음까지 보인다. 밸런스(엔딩 시각)는 거의 그대로.

**Architecture:** 데이터는 `src/dev/data_tree.js`의 `G.Dev.NODES`(한 줄 `N(id, br, x, y, max, tier, pre, eff, o)`), 규칙은 `src/dev/tree.js`(바꿀 일 없음), 지도는 `src/dev/view_tree.js`(`M.fog`, 격자 `M.px/M.py`, 이름표 배치). 글은 `src/lang/{ko,en,zh}.js`의 `dev.n.<id>` · `dev.n.<id>.d` · `dev.ns.<id>`(지도 짧은 이름) · `dev.x.<id>`(효과 설명, `{v}` 등 자리표시는 같은 가족 기존 노드 문구를 따라 한다).

**Tech Stack:** vanilla JS(전역 G, 빌드 없음), node:test.

**Spec:** `docs/superpowers/specs/2026-12-03-devtree-more-nodes-design.md`

## Global Constraints
- 새 효과 가족 · 새 flag 금지. 기존 `G.Dev.FAMS` 가족만.
- flag 노드 · `cap` 노드 · `lvPre` 조건 · `cond`는 바꾸지 않는다.
- 작은 노드: 부모 바로 옆 칸, 같은 가족, tier = max(0, 부모 tier − 1), max 3~5, pre = [부모 id](Lv1).
- 쪼개기: (부모 max × 새 부모 add) + Σ(작은 노드 max × add) = 원래 부모 max × 원래 add, ±10%. 목록 add(`slots`)는 쪼개지 않는다.
- 깊은 레벨: ana.postit · us.button · us.ramen 등 첫 줄 몇 개만 max 15~25, 전체 효과는 원래와 ±10%.
- 이름: 「투자」 틀(산 장비 · 고용한 사람 · 구독 · 광고/협찬). 개발 행위 이름(「~ 개발」「코드 ~」) 금지. 실존 브랜드 · 회사 · 제품 이름 금지. ko · en · zh 모두.
- 시험: `node --test test/*.test.js > <file> 2>&1` 로컬 전부 통과. `test/dev_view.test.js`의 이름표 겹침 없음 · 잘린 이름표 2개 이하 그대로.
- devbot(`node tools/devbot.js --seeds=1-8`) 엔딩 시각 평균이 바꾸기 전의 ±15%.
- fanbot 고정 해시 시험(test/fan_automgr.test.js)은 그대로 통과해야 한다(개발 노드와 무관).
- `git add`는 파일을 하나씩. `-A` · `.` 금지(ids.txt · .claude/ 있음). 커밋 끝 줄 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
- 옛 저장: 저장에 있는 노드 레벨이 새 max보다 크거나(줄인 max가 없게 한다), 없는 노드 id → 불러오기가 깨지지 않아야 한다(dev_save 시험).
- 안개 두 걸음이 휴대폰 목록(`listGroups`)의 「? n개」 수와 어긋나지 않음.
- 넓어진 격자에서 1280 · 390 화면 지도가 잘리지 않고 스크롤.
- 효과 설명(`dev.x.*`)의 숫자가 쪼갠 뒤 값과 맞음(explain.js가 add로 계산하면 자동).
- 짧은 이름이 길어 이름표가 잘리지 않음.

---

### Task 1: 안개 두 걸음

**Files:** Modify `src/dev/view_tree.js` (`M.fog`, 167-180행 근처) · Test `test/dev_fog.test.js`

**Interfaces:** `M.fog(views) → { id: 'full' | 'fog' }` 그대로. 'fog' = full 노드에서 pre 사슬로 두 걸음 안.

- [ ] Step 1: `dev_fog.test.js`에 시험 `fog_reaches_two_steps`: 새 세계(laptop만 산 상태)에서 laptop → spd.clock(살 수 있음 = full) → spd.smooth/spd.auto(한 걸음 = fog) → spd.stable(두 걸음 = fog), 세 걸음(그 너머)은 키 없음. 기존 「한 걸음만」 단언이 있으면 두 걸음으로 고친다.
- [ ] Step 2: 실행 → 실패 확인.
- [ ] Step 3: `M.fog` 구현 변경(한 걸음 집합을 한 번 더 넓힌다).
- [ ] Step 4: `node --test test/dev_fog.test.js test/dev_view.test.js` 통과.
- [ ] Step 5: 커밋 `feat(dev): 작업실 안개 「?」 두 걸음까지`.

### Task 2: 작은 노드 · 깊은 레벨 · 글

**Files:** Modify `src/dev/data_tree.js`, `src/lang/ko.js`, `src/lang/en.js`, `src/lang/zh.js`, (필요하면) `src/dev/view_tree.js` 격자 상수 · Test `test/dev_tree.test.js`, `test/dev_v2.test.js`

- [ ] Step 1: 시험 먼저: `dev_tree.test.js`·`dev_v2.test.js`의 `NODES.length === 53`을 `>= 95 && <= 115`로, 새 시험 `tree_total_levels_300` (Σmax ≥ 300), `minor_nodes_follow_rules`(새 노드마다: pre는 부모 하나, 같은 가족, tier ≤ 부모 tier, 칸이 겹치지 않음), `split_keeps_totals`(원래 53노드의 「가족별 전체 add」 표를 시험에 적어 두고, 새 데이터의 가족별 합이 각각 ±10%), `every_node_has_text`(ko · en · zh 모두 n · n.d · ns).
- [ ] Step 2: 실행 → 실패 확인.
- [ ] Step 3: 데이터 추가 · 쪼개기 · 깊은 레벨. 격자가 모자라면 x/y 범위를 넓히고 `M.H = M.py(14)…` 같은 하드코딩 14/24를 데이터 최대값에서 계산.
- [ ] Step 4: 글 3개 언어(n · n.d · ns · x).
- [ ] Step 5: `node --test test/dev_*.test.js` 통과(이름표 겹침 시험 포함).
- [ ] Step 6: 스크린샷 확인 1280×800 · 390×844(`tools/shot.cjs`), 겹침 · 잘림 없음.
- [ ] Step 7: 커밋 `feat(dev): 작업실 노드 53 → N개 (작은 노드 · 깊은 레벨, 효과는 쪼갬)`.

### Task 3: 밸런스 확인 · 전체 시험

- [ ] Step 1: `node tools/devbot.js --seeds=1-8` 결과의 엔딩 시각을 기준(바꾸기 전 출력: 컨트롤러가 준다)과 비교. ±15% 밖이면 작은 노드 tier · 깊은 레벨 값을 조정하고 다시.
- [ ] Step 2: 전체 시험 `node --test test/*.test.js > out.txt 2>&1`, 전부 통과.
- [ ] Step 3: 커밋(조정이 있었으면) `balance(dev): …`.
