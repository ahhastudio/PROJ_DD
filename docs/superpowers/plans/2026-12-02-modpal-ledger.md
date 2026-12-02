# SDD ledger — plan: /mnt/d/PROJ_DD/docs/superpowers/plans/2026-12-02-modpal.md
Spec: docs/superpowers/specs/2026-12-01-fantasy-idle-design.md §5,7. Branch modpal from main 31bcf8e (stage 3 merged). Plan commit 2a954ff.
User decision 2026-12-02: build ModPal now; acquisition method undecided → pluggable source layer, temporary PAL source.
Pre-flight: tasks chain linearly (1 engine/table → 2 unlock/source → 3 save/clock → 4-5 hooks/acts → 6-8 views → 9 finish); shared interfaces G.MP/G.Overload defined in Task 1-2 consumed later; no conflicts found in plan text. Task reviews will catch implementation drift.
Models: Tasks 1-5 sonnet (opus for 3: clock/save integration), 6-8 opus (UI), reviewers sonnet, final opus.
Task 1: dispatched (BASE 2a954ff, sonnet)
Task 1: note: SOURCES[id]={tick(w,sec,now)} returns events (Task 2 contract); vipEdit/vipEditLv/duelWin/duelTop/whale keys wired in Tasks 4/8; validMP (Task 3) must normalize values to steps/caps
Task 1: complete (commits 2a954ff..147984b, review clean; trailer amended to Opus)
Task 2: dispatched (BASE 147984b, sonnet)
Task 2: Ruling: brief step-number contradiction resolved as 1-based (step n uses stepCh[n-1], price base×2^(n-1)) — matches the worked example in brief — cost: step gates shifted by one if wrong
Task 2: note: MP.tick ticks only the active source (mp.srcId); dev PAL bonus needs mp2 (Task 3); mp.why.* texts → Task 6/9
Task 2: minor (deferred): source_pal.js:238 best advancing while paused doesn't reset stuckSec
Task 2: complete (commits 147984b..60b6848, review clean)
Task 3: dispatched (BASE 60b6848, opus)
Task 3: minor (deferred): runtime haltUntil not clamped if wall clock jumps backward mid-crash; ?dev=1 PAL path unverified by test (check in Task 6 screenshots)
Task 3: complete (commits 60b6848..b19646e, review clean)
Task 4: dispatched (BASE b19646e, sonnet)
Task 4: Ruling: duelWin applies only to fights that ended with a result; abandoned = loss (duel abandon rule) — cost: none. Controller dispatch error: told implementer duelTop was Task 8; corrected — duelBoard duelTop added in Task 4 per brief
Task 4: fix round 1/5 (1 addressed; supply/rush/recruit/familiar UI calls now pass mods; commits 10b9114..a6d8bf6)
Task 4: minor (deferred): duplicate duel_top_cosmetic test name; duplicate duelTop comments duel.js:51-52
Task 4: complete (commits b19646e..a6d8bf6, review clean after 1 fix round)
Task 5: dispatched (BASE a6d8bf6, sonnet)
Task 5: note: mp.why.* text keys (unknown,notOwned,masterOff,halted,noGame,noHero,noSkip,noQuest) → add in Task 6/9
Task 5: minor (deferred): skip of last stage doesn't set stopped=true; no-op line mp_act.test.js:215; duplicated crash handling act/tick
Task 5: complete (commits a6d8bf6..9e272e3, review clean)
Task 6: dispatched (BASE 9e272e3, opus)
Task 6: Ruling (implementer): hotkeys idleUncap I→N, duelTop T→R to avoid Chrome Alt+Shift — cost: none
Task 6: note: buying allowed while game halted/closed; halt countdown >60s seen at dev 20x speed (check final review); xiuxian guide toast seen over fantasy in screenshot (pre-existing?)
Task 6: Ruling: buying allowed while game halted/closed — the app store isn't the game; halt blocks mod effects/acts only — cost: trivial
Task 6: minor (deferred): render signature hard-codes chapter/wallet (PAL inputs); Alt+Shift+B collides with Chrome bookmarks bar; focused shards select defers grid render
Task 6: complete (commits 9e272e3..7a2c9c0, review clean)
Task 7: dispatched (BASE 7a2c9c0, sonnet)
Task 7: minor (deferred): 4 minors in task-7-review (e.g. Close button relies on .wb-x selector)
Task 7: note: clock now += ms/TIME_MUL — identical at TIME_MUL 1; fixes dev overshoot for MP halt and old trainer lock
Task 7: complete (commits 7a2c9c0..e844565, review clean)
Task 8: dispatched (BASE e844565, opus)
Task 8: note: Task 4 preview bug fixed (duelBoard realRank + Fan.duelRewardRank); vipEdit progress bar shows real points w/ joke line
Task 8: complete (commits e844565..0262cd2, review clean)
Task 9: dispatched (BASE 0262cd2, sonnet)
Task 9: Ruling: battleSpeed hotkey B→P (Chrome bookmarks collision) — cost: none
Task 9: minor (deferred): brand-word ban 'fling' lacks word boundary; dynamic key coverage in mp_i18n
Task 9: complete (commits 0262cd2..d19c1a4, review clean; suite 557/557 rerun by controller)
Final review: ready after 2 Important (I1 overload bypass by flicking toggles; I2 stageSkip skips fanClear/fanUnlock events + no stopped on last stage). Promoted minors: act-crash toast, source tick throw stalls clock, mp.why.afford says PAL, blank overlay after Wait, main.js comment. Fix wave dispatched (BASE d19c1a4, sonnet).
Final: minor (deferred): one bad source slot in load dry-run resets all mp2; wallet rebuilt every frame
Final: fix wave re-review — 7/7 addressed, no new breakage (d19c1a4..8cc36a9). minor (deferred): toggle-lump crash has no immediate toast (dialog within ~1s); raising value step while on adds no lump
