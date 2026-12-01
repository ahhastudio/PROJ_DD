# 판타지 2단계 진행 기록 (SDD ledger 사본, 2026-12-02)

# SDD ledger — plan: /mnt/d/PROJ_DD/docs/superpowers/plans/2026-12-02-fantasy-stage2.md
Spec: docs/superpowers/specs/2026-12-01-fantasy-idle-design.md. Branch fantasy-stage2 from main 9f019ba.
Ruling: branch in main tree (same reason as stage 1: local LAYERLAB assets).
## Pre-flight
| Pair / task | Produces vs consumes | Finding |
|---|---|---|
| T2 → all | levelOf(fan,id) replaces raw h.lv in stats/power/skillLevel/battle | T2 must update every reader (hero.js, battle fromStage, views) — carried in brief |
| T4 ← T1,T2,T3,T5 | G.Fan.count hooks in their modules | T4 runs after T1–T3,T5? plan orders T4 before T5 → T4 adds hooks to existing modules; T5 adds its own shopBuy count call if T4 exists (it will) |
| T6 → supply.js | vipPerks read by supplyPending cap & rushCost count | must keep VIP 0 == stage-1 values (tests) |
| T7/T8 ← T1–T6 | views consume rule APIs | fine |
| T9 ← all | bot uses all | fine |
| T3 quests reward badge | badge economy with recruit | OK (high tiers only) |
| each task self | tests vs code | consistent |
Ruling: T5 calls G.Fan.count('shopBuy') since T4 lands first.
Task 1: implementer DONE b5c7bae; note spire floor300 power ≈ 20-40 (too flat for post-ending) → T9 tuning
Task 1: review spec ✅ — Important: spireWin without bt skips win check. Minor: floors 286-300 wrap to chapter-1 monsters (fix now, cheap).
Task 1: minor (deferred): spire daily.day only string-checked; teamFor auto-picks top5 when team empty
Task 1: fix round 1/5 (2 addressed, 0 open; commits b5c7bae..df52fa9)
Task 1: complete (commits 9f019ba..df52fa9, review clean after 1 fix round)
Task 2: dispatched (BASE df52fa9, implementer opus)
Ruling: unlock catch-up — add G.Fan.syncUnlocks(fan) (open every UNLOCK key whose stage <= fan.best) called in loadFan; old saves get spire/bond/etc immediately — cost: none.
Task 2: review spec ✅ — Important: levelOf→bondAnchors no memo (sorts/renders). Minor: tie-flip leaves anchor bonded (bondSync only on awaken); advice cache key lacks bond. Gap: syncUnlocks catch-up.
Task 2: minor (deferred): fanbot projected() mutates h.lv
Task 2: fix round 1/5 (4 addressed, 0 open; commits 07e4985..ca48393)
Task 2: complete (commits df52fa9..ca48393, review clean after 1 fix round)
Task 3: dispatched (BASE ca48393, implementer sonnet)
Task 3: implementer DONE 6e579e0; review dispatched (sonnet)
Task 3: review spec ❌ — team quest cap not enforced across reroll/refresh. Minor (fix now): daily roll uses shared fan.rs → seed from day key + fan.seed.
Task 3: minor (deferred): clock rollback rerolls quests (same as rollDay); questClaim no unlock check; UI must call questRoll (T7)
Task 3: fix round 1/5 (2 addressed, 0 open; commits 6e579e0..98aa161)
Ruling: saves from the unpushed intermediate commit 6e579e0 (quests without teamDay/rerolls) fail validation — never released, stage-1 saves get full defaults — accepted.
Task 3: complete (commits ca48393..98aa161, review clean after 1 fix round)
Task 4: dispatched (BASE 98aa161, implementer opus)
User: push when stage 2 is done (after final review) → push fantasy-stage2 to origin/main.
Task 4: implementer DONE 84a997c; review dispatched (sonnet)
Task 4: review spec ❌ (clear hook no now) — Important: roll resets on any key change incl. backwards → chest re-claims; pass now into clearStage.
Task 4: minor (deferred): COUNT_KEYS unused whitelist; check-in clock exploit same as rollDay (accepted)
Task 4: fix round 1/5 (2 addressed, 0 open; commits 84a997c..b384d7f)
Task 4: complete (commits 98aa161..b384d7f, review clean after 1 fix round)
Ruling: Fan.rollDay also forward-only (residual found) — folded into Task 5 dispatch.
Task 5: dispatched (BASE b384d7f, implementer sonnet)
Task 5: implementer DONE a775c07; review dispatched (sonnet)
Task 5: review — Important: flyer priced 50 dia vs 300 per pull (6x discount). Spec gap: weekly chest via mail not wired.
Ruling: old saves don't get a welcome mail (it's a new-game greeting) — cost: none.
Task 5: minor (deferred to T8): mailbox-near-full warning in UI; zh English copies (by constraint)
Task 5: fix round 1/5 (3 addressed, 0 open; commits a775c07..5567d88)
Task 5: minor (deferred → final review check): shop cached gear objects shared by reference (bought item may alias cache); shop_slots_cached test tautological
Task 5: complete (commits b384d7f..5567d88, review clean after 1 fix round)
Task 6: dispatched (BASE 5567d88, implementer sonnet)
Task 6: implementer DONE 1102e77; review dispatched (sonnet)
Task 6: review spec ❌ shopSlots unwired — Important: speed3 without perk falls to ×1 (want ×2); shopSlots wire or drop.
Ruling: drop shopSlots perk (shop fixed at 8 slots; fewer moving parts) — cost: one fewer VIP perk.
Task 6: minor (deferred): offer rotation nearly fixed; vipLevel loop nit
Task 6: fix round 1/5 (3 addressed, 0 open; commits 1102e77..249f1ea)
Task 6: complete (commits 5567d88..249f1ea, review clean after 1 fix round)
Task 7: dispatched (BASE 249f1ea, implementer opus)
Task 7: implementer DONE 3a8722a; review dispatched (opus)
Task 7: complete (commits 249f1ea..3a8722a, review clean)
Task 7: minors carried into Task 8: rename .fan-end.win (global .win clash); speed-cycle helper in rules; fan.adv.d.* keys; compact fantasy number format (100.00만 → 100만) to stop top-bar wrapping
Task 7: minor (deferred): no confirm on spire give-up; Desktop.save inside quests render
Task 8: dispatched (BASE 3a8722a, implementer opus)
Task 8: complete (commits 3a8722a..1b6ee0b, review clean)
Ruling: fold into Task 9: (1) guide 'openGame' step completes when ANY game window (xiuxian or fantasy) is opened, and the English 'app.hintTap' first-run toast respects current lang; (2) skip offer popup while a spire fight runs; (3) check-in popup checks any .fan-ov; (4) Fan.achClaimAll helper.
Task 9: dispatched (BASE 1b6ee0b, implementer opus)
Task 9: review spec ✅ — Important: quest refresh doubling only damps the loop (50..400 still net positive); bond trap real (bonded hero in team can't level, no warning).
Ruling: spire floor 300 at 1.35× accepted (maxed team ≈1.58× caps what's reachable).
Ruling: bond trap fix = bestTeam skips bonded heroes + formation warning when placing a bonded hero; guide bubble hidden while the fantasy window is the top window.
Task 9: minor (deferred): bot swaps team to faction five for free each session
Task 9: fix round 1/5 (3 addressed, 0 open; commits 3eafcc7..d74ba65)
Task 9: complete (commits 1b6ee0b..d74ba65, review clean after 1 fix round)
Final review: dispatched (opus) over 9f019ba..HEAD
Final review: ready with fixes — Important #1 quest roll resets on clock rollback. Minor #2 faction spire daily limit same; #3 future-dated save freezes dailies; #4 first-run hint toast over check-in popup; #5 badgePick not counted.
Final: Ruling: fix wave = #1 + #2 + #4 + #5 (cheap); #3 deferred (rare; same trade-off everywhere).
Final: fix wave clean (c0b60cb; ids.txt removed from commit, untracked again). Pushed to origin/main.
