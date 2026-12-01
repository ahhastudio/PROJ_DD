# 판타지 1단계 진행 기록 (SDD ledger 사본, 2026-12-01)

# SDD ledger — plan: /mnt/d/PROJ_DD/docs/superpowers/plans/2026-12-01-fantasy-stage1.md
Spec: docs/superpowers/specs/2026-12-01-fantasy-idle-design.md (4-22 overrides earlier numbers). Branch: fantasy-stage1 (base 145e629).
Ruling: work on branch fantasy-stage1 in the main tree (no separate worktree) — LayerLab parts/untracked local assets live in this tree and the user tests via this folder — cost if wrong: none beyond branch hygiene.

## Scope
Tasks to run: 2,3,4,5,6,7,8,10,11,13,14. Deferred by user (trainer later): 1, 9, 12; and mp2/ModPal parts of 8, 13, 14.

## Pre-flight
| Pair / task | Produces vs consumes | Finding |
|---|---|---|
| T2 self | FACTIONS incl astral/abyss, test astral<->abyss advantage | Conflicts with Global Constraint "고유성": special 12 = one counter-less "떠돌이" group |
| T2 self | TIERS names (희귀/정예/전설/신화/초월) | AFK tier names; constraint says own names (각성) |
| T2 self | faction keys dawn/wild/grove/grave | mirror AFK factions; constraint wants own world |
| T2→T3,T4,T6,T10 | FD.FACTIONS/HEROES/TIERS/monster keys | consumers use keys only — fine once T2 picks them |
| T3→T5,T6,T8 | newState field names wish/best/lastClaim | wish = AFK "wishlist"; constraint vocabulary: focus/supply/rush/recruit/badge/awaken |
| T5 self | fastReward(), UNLOCK {tavern,fast,wishlist} | AFK terms |
| T6 self | setWish(), tokenPick(), "library tokens" | AFK terms |
| T4→T8 | FB.fromStage/step/over; mods keys | consistent |
| T7→T3 | gearStats used by stats | consistent (T3 must leave hook; T7 wires) |
| T8 self | mp2 slot, G.MP2 guard | deferred → omit mp2 entirely |
| T10↔T2 | MONSTERS keys == stageEnemies keys | consistent |
| T11 consumes 2-10 | — | fine |
| T13 self | modpal icon | deferred → only fantasy icon |
| T14 self | trainer bot | deferred → legit bot only |
| Every task self-consistency | tests vs code/files | no internal contradictions found beyond the above |

Ruling: FACTIONS = 4 original base factions in a wheel + 'wanderer' (12 heroes, no advantage either way, counts as any faction for team bonus, low recruit rate inside SSR band 0.2%) — spec constraint (user "AFK가 생각 안 나게") outranks plan's astral/abyss test — cost: test names change.
Ruling: rarity counts kept (R6/SR10/SSR32/special12) where "special" = wanderer rarity key 'wanderer' (not 'divine').
Ruling: tier ladder caps/copies kept exactly (100..240, 8 / 18 copies) but tier names/keys are original (awaken stages) — numbers are rules, names are expression.
Ruling: vocabulary everywhere in code/data/i18n: supply (idle chest), rush (fast reward), recruit (summon), badge (token, 100), focus (wishlist, 5/faction), awaken (ascend). Function names follow: G.Fan.awaken/awakenNeed, G.Fan.supplyPending/claimSupply/rush, G.Fan.recruit/setFocus/badgePick. UNLOCK keys {recruit, awaken, rush, focus, autoUlt}.
Ruling: T8 omits mp2/G.MP2 entirely (deferred); T13 adds only the fantasy icon; T14 bot legit-only.
Task 2: dispatched (BASE 145e629, implementer opus)
Ruling: correction — R heroes cap at 4th step (index 3, ×+ of the 100-cap step, max lv 120), matching spec 4-1/plan T3 ('정예+'); my earlier '2nd step' ruling was a mistake — cost: one data fix in T2.
Ruling: awaken copy counts (8/18) exclude the copy that unlocks the hero — matches AFK arithmetic in research — cost: slightly faster/slower progression, tunable.
Ruling: currency keys come from G.FD.CURRENCIES (badge, flyer, ...); later briefs' 'scroll/token' map to these.
Task 2: review — spec ❌ (R maxTier 1 vs ruled 3), Important: test locks old value.
Task 2: minor (deferred): stageEnemies count uses global stage index (comment says per chapter)
Task 2: minor (deferred): stageList() copies 756 objects per call — add cache/stage(id)
Task 2: minor (deferred): parseKit doesn't reject >4 skills
Task 2: minor (deferred): SR maxTier 5 and caps 60/80 invented — later tasks must read RARITY
Task 2: fix round 1/5 (2 addressed, 0 open; commits 3528f50..6fd0c1b)
Task 2: complete (commits 145e629..6fd0c1b, review clean after 1 fix round)
Task 3: dispatched (BASE 6fd0c1b, implementer sonnet)
Task 3: review clean (spec ✅). Commit message co-author amended to Opus 5.5 → 73b21d3.
Task 3: minor (deferred): fan_hero.test.js:245 vacuous assertion (canLevel || lv<cap)
Task 3: minor (deferred): fan_hero.test.js:248 title/block order confusing
Task 3: minor (deferred): dust cost curve untested placeholder; spd/crit flat
Task 3: complete (commits 6fd0c1b..73b21d3, review clean)
Task 4: dispatched (BASE 73b21d3, implementer opus)
Task 4: implementer DONE fde6917; review dispatched (opus)
Task 4: review spec ✅(gaps cosmetic) — Important: (1) fx handlers smoke-tested only; (2) invuln guard doesn't block DoT; (3) decoy side effects + AoE counted single when 1 target
Task 4: minor (deferred): timeout checks at tick 900 start (899 action ticks)
Task 4: minor (deferred): +25% hit has no effect without blind/dodge; untested
Task 4: minor (deferred): knockback stuns on miss / no push; chain can ping-pong
Task 4: minor (deferred): enemyHp rescale can cross 50% without 'low'
Task 4: minor (deferred): ultInstant+autoUlt casts every tick — Task 8/11 cast lock
Task 4: minor (deferred): allies act before foes each tick; monster events key undefined (UI fallback fan.mon.<ref>)
Task 4: fix round 1/5 (3 addressed, 0 open; commits fde6917..141a280)
Task 4: complete (commits 73b21d3..141a280, review clean after 1 fix round)
Ruling: battle state not JSON-serialisable (holds rng) — Task 8 keeps the live battle in memory only; on load a fresh battle for fan.stage starts — cost: a reload restarts the current stage fight (cheap).
Task 5: dispatched (BASE 141a280, implementer sonnet)
Task 5: implementer DONE ec32a0b; review dispatched (sonnet)
Task 5: review spec ✅ — Important: rush ignores mods; supplyAt==0 never initialised
Ruling: rush gets optional 3rd param mods (default NO_MODS) applying idle/gold/xp muls like claimSupply (not idleUncap) — consistency with supply; plan signature extended — cost: none.
Ruling: Task 8 sets fan.supplyAt = now when the fantasy state is created/first loaded (supplyAt==0) — keeps supply.js pure — cost: if Task 8 forgets, first box is 0 (Task 8 brief will carry this).
Task 5: minor (deferred): fractional supply gear/dust lost per claim
Task 5: fix round 1/5 (3 addressed, 0 open; commits ec32a0b..ea2b356)
Task 5: complete (commits 141a280..ea2b356, review clean after 1 fix round)
Task 6: dispatched (BASE ea2b356, implementer sonnet)
Ruling: mixed payment (flyers then 300 dia per remaining pull) accepted — fewer dead-ends for player — cost: none.
Task 6: implementer DONE 0da7acd; review dispatched (sonnet)
Task 6: minor (deferred): recruit rejects n other than 1/10; failure returns extra cost field
Task 6: complete (commits ea2b356..0da7acd, review clean)
Task 7: dispatched (BASE 0da7acd, implementer sonnet)
Ruling: supply.js already calls Fan.rollGear(fan, n) (count). Task 7: G.Fan.makeGear(fan, stageId, rng) -> item (plan's rollGear signature), and G.Fan.rollGear(fan, n, rng?) adds n items for fan.best using a rng from fan.rs (advance/store fan.rs) when none passed — keeps both callers consistent — cost: none.
Task 7: implementer DONE 57e8fdc; review dispatched (sonnet)
Task 7: review spec ✅ — Important: dismantle duplicates stone for repeated uids
Task 7: minor (deferred): dead `add` helper; 4-piece set bonus untested; no tests for starred dismantle/missing uid/rs advance
Ruling: Task 8 must persist fan.nextUid (add to newState or ensure save keeps it; validate uids unique on load).
Task 7: fix round 1/5 (1+3 addressed, 0 open; commits 57e8fdc..0f3ea1e)
Task 7: complete (commits 0da7acd..0f3ea1e, review clean after 1 fix round)
Task 8: dispatched (BASE 0f3ea1e, implementer opus)
Ruling: validFan uid <= nextUid accepted (makeGear's newest uid == nextUid).
Task 8: implementer DONE b0f82f1; review dispatched (opus)
Task 8: review spec ✅ with gap — Important: malformed fan gear can throw in sanity Clock.step → whole save rejected (xiuxian lost)
Task 8: minor (deferred): rollDay/dayKey per slice; leftover dt at battle end dropped; starter team reaches 1-12 in 10 min (balance)
Task 8: fix round 1/5 (1 addressed, 0 open; commits b0f82f1..20ccedd)
Task 8: minor (deferred): worn h.gear uid absent from gearInv not validated (dry run likely catches)
Task 8: complete (commits 0f3ea1e..20ccedd, review clean after 1 fix round)
Task 10: dispatched (BASE a198585, implementer opus). LayerLab parts copied locally to assets/ll/chars (gitignored).
Task 10: review spec ✅ — Important: (a) LAYERLAB never loads on file:// (fetch); (b) hero cache 500 thrashes
Ruling: add a tiny generator tools/ll_pack.js that writes assets/ll/chars/rig.js (G.FanArt.RIG/ANIMS globals, gitignored with the parts) and load it via <script> (works on file://); fetch path kept as fallback — cost: one extra local build step documented in report.
Task 10: minor (deferred): failed load never retried; one missing part PNG fails whole doll; looks-distinct test weak
Task 10: fix round 1/5 (2 addressed, 0 open; commits c46e5d6..d2d6486)
Task 10: complete (commits a198585..d2d6486, review clean after 1 fix round)
Ruling: Task 11 registers G.FanView.app in main.js (needed to see the UI); Task 13 keeps desktop icon + i18n completeness test + dev bonuses.
Task 11: dispatched (BASE d2d6486, implementer opus)
Task 11: implementer DONE 57318a9; review dispatched (opus)
Task 11: review spec ✅ w/ gaps — Important: win/lose pause applies when not watching (UI state changes progress speed, drops catch-up time); tipSig deep-copies fan every render
Ruling: formation drag-and-drop not required — tap-to-place + auto-strongest covers it on phone and desktop — cost: minor UX.
Ruling: rule helpers duplicated in views move into G.Fan now (bestTeam, canAwaken, recruitCost) because Task 14 bot needs bestTeam — cost: small refactor.
Task 11: minor (deferred): auto-ult toggle mid-battle not recorded in bt.inputs; rAF loop runs while closed (early exit); level-up/equip apply next battle
Task 11: fix round 1/5 (4 addressed, 0 open; commits 57318a9..1e3b4ba)
Task 11: complete (commits d2d6486..1e3b4ba, review clean after 1 fix round)
Task 13: dispatched (BASE 1e3b4ba, implementer sonnet)
Task 13: implementer DONE 9724d05; review dispatched (haiku)
Task 13: review — Critical: in-window toast check uses isConnected (always true after first open) → unlock toasts lost while minimized
Task 13: fix round 1/5 (1 addressed, 0 open; commits 9724d05..94956ef)
Task 13: complete (commits 1e3b4ba..94956ef, review clean after 1 fix round)
Task 14: dispatched (BASE 94956ef, implementer opus)
Task 14: implementer DONE 34da6ef (ending median day 10, range 9–13). Rule changes beyond constants: flyer in clearReward, dia in supply, rush pays no dia, stageEnemies level fitted to power + boss escort tier, stagePower = real enemy power × REC.
Ruling: accept those changes (needed for the spec pacing; spec 4-22 numbers unaffected) pending review.
Ruling: rush is capped per day at 1 free + 3 paid (50/80/100) as spec 4-6/4-22 implies — fix in review loop.
Task 14: review spec ✅ w/ gaps — Important: paid rush uncapped; power test one-sided. Spec gaps: rule changes not written into 4-22, stale "chapter 10 ending" lines.
Task 14: minor (deferred): worst wall 5 sessions (14-40, 20-40); stale comment fanbot.js:13; botPulls written into fan.stats
Task 14: fix round 1/5 (4 addressed, 0 open; commits 34da6ef..76f3e3d)
Task 14: complete (commits 94956ef..76f3e3d, review clean after 1 fix round)
Final review: dispatched (opus) over 145e629..HEAD
Final review: ready with fixes — Important: supply/rush fractional gear & dust lost per claim. Minor: all-null team passes validFan; battle dot permanent after full clear; validFan accepts out-of-range copies/lv/star; art_check.html in root; guide toast text (stage 2); clock-rollback 12h box (accepted).
Final: Ruling: fix wave = #1 + #2 + #3 + #7 (cheap); #4 deferred (tamper only); #5 deferred to stage 2; #6 accepted as genre-normal (trainer may own later); Task 14 cleanups were already done in 76f3e3d.
Pushed 76f3e3d to origin/main (user request 'push'); fix wave still running on branch.
Final: fix wave clean (7ef9a34), pushed to origin/main
