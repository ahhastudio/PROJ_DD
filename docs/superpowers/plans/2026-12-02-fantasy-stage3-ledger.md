# SDD ledger — plan: /mnt/d/PROJ_DD/docs/superpowers/plans/2026-12-02-fantasy-stage3.md
Spec: docs/superpowers/specs/2026-12-01-fantasy-idle-design.md (stage 3 = 4-24 item 3). Branch fantasy-stage3 from main 514f1b0. Plan commit on branch.

## Pre-flight
| Tasks | Shared | Finding |
|---|---|---|
| 1↔6,7,8 | FB.fromSetup reads Fan.teamMods/heroMod/familiarOpts | ok — Task 1 makes optional hooks (absent = empty) |
| 6↔7 | teamMods adds familiar buff | ok |
| 7 internal | `familiarOpts(fan)` in Files vs `familiarOpts(fan, team)` in Interfaces | Ruling: signature is familiarOpts(fan, team) — team needed for avg atk — cost: none |
| 8↔4 | hunt tier 9/10 essence rewards added in Task 8 but hunt.js not in Task 8 Files | Ruling: Task 8 may modify hunt.js reward table — plan text says "여기서 표에 더한다" — cost: none |
| 2↔6 | delve elite/boss charm drop wired in Task 6 (delve.js) | ok; Task 2 leaves charmElite constant unused until Task 6 |
| 9↔tasks.js | taskClaim → journalXp | ok |
| 1 internal | test uses hero id 'sunny' which may not exist | Ruling: use any real hero id from FD.HEROES — cost: none |
| 3 internal | puzzle_not_trivial requires ≥half lose naive | ok, puzzle_find tool generates |
| 10↔spire | view_spire refactor onto shared view_side | ok, behaviour must be unchanged |
Models: Task 1 opus (engine), Tasks 2-11 sonnet, reviewers sonnet, final review opus.
Task 1: dispatched (BASE c879abe, implementer opus)
Task 1: complete (commits c879abe..6f319c5, review clean). Notes for later: familiar.atk is absolute (Task 7 computes); heroMod.ks -> spec.ks (Task 8); Fan.baseStats/skillLevelAt added in hero.js
Task 2: dispatched (BASE 6f319c5, implementer opus)
Task 2: Ruling: team lock after reload — lock only once fight.started (set at first delveBattle), not whenever run.fight set — player must choose team after stepping on fight cell — cost: none
Task 2: minor (deferred): delveQuit during pending fight leaves live side battle (call sideClose)
Task 2: minor (deferred): `only` boons path untested; no test runs real FB.step→delveFinish
Task 2: minor (deferred): validDelve doesn't check R.key/hp keys (tampered saves only)
Task 2: note for Task 10 UI: all-dead + no potion + pending fight → only delveQuit; surface it
Task 2: fix round 1/5 (1 addressed, 0 open; commits 8d10e95..0c129b6)
Task 2: complete (commits 6f319c5..0c129b6, review clean after 1 fix round)
Task 3: dispatched (BASE 0c129b6, implementer opus)
Task 3: Ruling: all 30 puzzles are formation puzzles (auto ult), none timing — engine's auto-ult cadence makes timing answers seed-luck; spec 4-14 says "진형과 궁극기 타이밍이 답" — accept formation-only for now — cost: less variety; revisit if engine gains long invuln/shield phases
Task 3: note for Task 10 UI: puzzle foe levels look much higher than hero levels (lv73 vs lv40); show power, not raw foe level
Task 3: complete (commits 0c129b6..f9f6373, review clean)
Task 4: dispatched (BASE f9f6373, implementer sonnet)
Task 3: minor (deferred): boss 'Tyrant of Idleness'/p20_2 "The Idle Tyrant" — "Idle" wording borderline (pre-existing name)
Task 3: minor (deferred): side modes' start silently replaces any live side battle — UI (Task 10) should guard/confirm
Task 4: minor (deferred): fan_hunt test dead code/redundant asserts; count('hunt') fires on 0-dmg stop
Task 4: note for UI: huntBattle seed arg — pass null
Task 4: complete (commits f9f6373..900e642, review clean)
Task 5: dispatched (BASE 900e642, implementer sonnet)
Task 5: minor (deferred): name word ko 단풍든≠en Veteran; opp power base-stats vs my power w/ gear (check in Task 12 bot); duelOpponents costly — UI should cache
Task 5: Ruling-ish (implementer): defense win chance 0.5 w/ def team, 0.3 without; mid rank medals 600/450/320/200/120/80 — accepted
Task 5: complete (commits 900e642..ed6a71b, review clean)
Task 6: dispatched (BASE ed6a71b, implementer sonnet)
Task 6: minor (deferred): weak no-charm-identical test, test dead code, charmUp ignores mods
Task 6: note: charm values implementer-chosen (tune in Task 12); heroMod returns null w/o special — Task 8 must merge ks
Task 6: complete (commits ed6a71b..263f456, review clean)
Task 7: dispatched (BASE 263f456, implementer sonnet)
Task 7: minor (deferred): validFamiliar checks own keys via prototype (e.g. 'constructor'); no-familiar test not true golden; no RED run reported
Task 7: Ruling: moss_shell uses shield@ally_weak (brief's shield@weak targets foes) — cost: none
Task 7: complete (commits 263f456..f9f61ad, review clean)
Task 8: dispatched (BASE f9f61ad, implementer sonnet)
Task 8: minor (deferred): heroMod puts ks inside spec.mod (harmless)
Task 8: note: hunt tier9 ess2+3, tier10 ess2+5 ess3+3; keepsake text keys/UI → Task 11
Task 8: fix round 1/5 (1 addressed, 0 open; commits aafaed2..b7d9e2e)
Task 8: complete (commits f9f61ad..b7d9e2e, review clean after 1 fix round)
Task 9: dispatched (BASE b7d9e2e, implementer sonnet)
Task 9: minor (deferred): journalXp not gated by unlock (pre-2-1 XP, possible journalEnd mail before unlock); mail.js:289 mangled comment; validJournal doesn't bound claimed lv
Task 9: note: journal offer on:[] (never auto-triggers) — ok
Task 9: complete (commits b7d9e2e..61ec4b5, review clean)
Task 10: dispatched (BASE 61ec4b5, implementer opus)
Task 10: minor (deferred): stop/retreat leave battle animating behind result panel; hard-coded 'ON'/'OFF','VS','s'; tier/window math duplicated in views; puzzle foe power ≫ candidates (needs 'formation beats power' hint); abandoned duel doesn't count task; ?dev=1 doesn't force unlocks
Task 10: Ruling: Side.mount(V,cfg)->ctl.run API instead of brief's Side.run(V,host,bt,opts) (alias kept) — cost: none
Task 10: complete (commits 61ec4b5..877bd40, review clean)
Task 11: dispatched (BASE 877bd40, implementer opus)
Task 11: minor (deferred): hard-coded 'Lv'/'✓'; familiar toast reuses mode-shop msg; familiar not drawn on battle canvas; bag essence icons still SVG; charm equip doesn't restart campaign fight (same as gear)
Task 11: fix round 1/5 (1 addressed, 0 open; commits 0e8507e..4165302)
Task 11: complete (commits 877bd40..4165302, review clean after 1 fix round)
Task 12: dispatched (BASE 4165302, implementer opus)
Task 12: minor (deferred): stage3 dia 1.56k vs ~2k target; seeds 9-16 pull ~1.5d (>1d target); bot sets bt.opts.autoUlt directly; keepsake ess1 short / ess2-3 pile
Task 12: complete (commits 4165302..c5990df, review clean)
Final review: ready after 2 Important (hunt resume uses current team → unlimited practice; en/zh "Trial" in puzzle name + "Desert Raiders"). Promoted minors M-1 (delve shop charm w/ full bag), M-5 (boon/charm name clash). Fix wave dispatched (BASE c5990df, sonnet).
Final: minor (deferred): M-2 leave mid-fight lets losing delve fight replay with different ult timing; M-3 48h window rollover mid-fight shows "lost"; M-4 bond cache key ignores charms; M-6 five idle rAF loops; M-7 some delve/hunt rule logic in views; M-8 spec line: self charm/keepsake multiply in stats, team effects add
Final: fix wave re-review — 4/4 addressed, no new breakage (c5990df..c5edb50). minor (deferred): hunt pending with all-null team stays (build null)
