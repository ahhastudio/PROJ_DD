# SDD ledger — plan: /mnt/d/PROJ_DD/docs/superpowers/plans/2026-12-02-devmeta.md
Spec: docs/superpowers/specs/2026-12-02-trainer-dev-meta-design.md (user-approved). Research: docs/research/06_incremental_node_trees.md. Branch devmeta from main 75ae64b+ (plan 72a7b46).
User 2026-12-02: run Phase 1 first (Tasks 1-10); then Phase 2. Dev node screen should look like a real program; game/trainer/dev windows harmonize on desktop.
Pre-flight: tasks chain (1 clock → 2 views/bot use game time → 3 speed feature → 4 act bus → 5 dev core → 6 source → 7 economy → 8 tree → 9 save → 10 window). Plan defines interfaces per task; conflicts caught in reviews.
Models: 1,2,4,5,8 opus (clock/integration/core); 3,6,7,9 sonnet; 10 opus (UI); reviewers sonnet; final opus.
Task 1: dispatched (BASE 72a7b46, opus)
Task 1: note: views still pass Date.now() → Task 2 switches to G.Clock.fanNow; newState clockOff in hero.js (brief said sim.js); S.loadFan exported for test
Task 1: minor (deferred): TIME_MUL>1 inflates clockOff (dev only); clockOff no upper bound (tampered 1e300 → invalid Date); no test for catch-up at gm>1
Task 1: complete (commits 72a7b46..5121a54, review clean)
Task 2: dispatched (BASE 5121a54, opus)
Task 2: minor (deferred): rule-internal Fan.count defaults to real now (rare one-count loss across day boundary); pass game time into hero/gear/recruit count calls later; save.js trial tick real now (harmless)
Task 2: complete (commits 5121a54..43f060d, review clean)
Task 3: dispatched (BASE 43f060d, sonnet)
Task 3: minor (deferred): MP.raise uses Date.now for halt; no mpCrash event on raise crash; no crash-path test
Task 3: complete (commits 43f060d..e4b8bf8, review clean)
Task 4: dispatched (BASE e4b8bf8, opus)
Task 4: note: spire/puzzle losses emit nothing (no rule call on loss) — wall analysis from spire losses needs a hook later (Task 16 bot/Phase 2); some events have now undefined → meta uses own clock; new Fan.duelQuit rule
Task 4: minor (deferred): no duelQuit test; many act keys unasserted (ult, goldEarn, feed, ksUp, vipView, journalOpen)
Task 4: complete (commits e4b8bf8..f024ecf, review clean)
Task 5: dispatched (BASE f024ecf, opus)
Task 5: note: implementer values — need by tier (180/300…), user weight by tier [1,1,1.5,2,3], overflow dropped; gameSpeed idle counts as hand (Task 16 bot aware); tier table duplicated in data_projects.js with sync test
Task 5: minor (deferred): see task-5-review Minor section (folded into final review)
Task 5: complete (commits f024ecf..97ce032, review clean)
Task 6: dispatched (BASE 97ce032, sonnet)
#### Minor (Nice to Have)
- dev.js:268-271: if w.mp2 is missing, the project completes (prog deleted, devDone emitted, stats.done++) without unlocking anything. Unreachable in practice but silently loses progress. Consider skipping completion.
- dev.js:238: the `now` param is unused. Fine as a signature placeholder, but note it for later tasks.
- dev.js:263: stats.hand/auto are incremented even when the overflow is dropped on completion. Slight overcount for bot measurement; negligible.
- A gated feature remaining in a slot (dev.js:250) just stalls. Intentional per the report; the UI task should show it.

### Assessment
Task 6: minor (deferred): ch left in ModPal redraw signature (view.js:156) contrary to brief, harmless; source trial-run can't exercise Dev.tick (Task 9 validDev covers)
Task 6: complete (commits 97ce032..56b3ce9, review clean)
Task 7: dispatched (BASE 56b3ce9, sonnet)
Task 7: note: econ reads broken count from dev.broken placeholder — plan says broken lives in mp2.broken → Task 12 must reconcile; offline analysis caps at need (never completes); offline UI none yet (Task 10)
Task 7: minor (deferred → Task 12 must fix): econ.js:28 brokenCount reads dev.broken; switch to mp2.broken + test. Also: migrated save's past mp2.crashes all hit rating on first tick; crash test only sec=0
Task 7: complete (commits 56b3ce9..382fbf1, review clean)
Task 8: dispatched (BASE 382fbf1, opus)
Task 8: Ruling (implementer, accepted): T0 node Lv1 free, later levels at T1 price; lvPre levels priced at highest lvPre tier — cost: pacing tuned in Task 16
Task 8: note: soon nodes keep cond:'soon' with real condition in 'later' — Phase 2 tasks copy later→cond; UI (Task 10) should show the real 'later' condition text even while soon (user: never hide conditions); Dev.onShip/unitPrice/stats.peak added; macro analysis into statsLine in Task 13
Task 8: minor (deferred): us.lifetime lump on vote/howto spikes; nodeView doesn't expose later (Task 10 should); patch.break -0.1 rounding on small counts; reachability test only all-true case; pt.repairfirst→ana.queue long cross-branch edge (Task 10 layout)
Task 8: complete (commits 382fbf1..48a81ba, review clean)
Task 9: dispatched (BASE 48a81ba, sonnet)
Task 9: minor (deferred): deserialize final-probe fallback resets dev before mp2 (save.js:140) — mp2-caused failure wipes dev needlessly (rare)
Task 9: complete (commits 48a81ba..565e3b0, review clean)
Task 10: dispatched (BASE 565e3b0, opus)
Task 10: review Needs fixes — Important: default layout hides ModPal behind dev (1920 mostly, 1280 fully). Promoted minors: map label readability at 1280, queueCap/1h-guard rules → G.Dev, ResizeObserver disconnect, forced tree tab every mount. Fix round 1 sent.
Task 10: fix round 1/5 (5 addressed; commits a78eb56..e6a5b83)
Task 10: minor (deferred): 1280 dev window 649px → node panel tight; phone map tiny; 3-min live playthrough script-only
Task 10: complete (commits 565e3b0..e6a5b83, review clean after 1 fix round)
PHASE 1 COMPLETE.
Task 11: dispatched (BASE e6a5b83, sonnet)
Task 11: implemented da5c8cf (635/635). Task review deferred to final review (user asked about speed; fast mode pending user choice)
Task 12: dispatched (BASE da5c8cf, sonnet)
Task 12: implemented 3310e6b (651/651); econ brokenCount → mp2.broken fixed. Notes: dev.seed constant 1; pt.diff flag no consumer. Review deferred to final.
Task 13: dispatched (BASE 3310e6b, opus)
Task 13: implemented 055e5a4. Notes: at 1280 7 minis cover bottom ~230px of dev/ModPal (taskbar toggle hides minis); macro rates starting values; statsLine ana.total = real auto rate; hand → slot 0 only; xiuxian guide toast seen over ModPal (Task 15 hides xiuxian). Review deferred to final.
Task 14: dispatched (BASE 055e5a4, opus)
Task 14: implemented c069aec (673/673). Notes: dev.stage now rises → patches start at 500 users (Task 16 pacing); no events before first ship; us.cm never auto-picks ending; mp_off_identical test now skips dev* events (final review should check legitimacy). Review deferred to final.
Task 15: dispatched (BASE c069aec, sonnet)
Task 15: implemented e27a300 (679/679). Notes: ?legacy=1 shows hidden apps; guide bubble moved to taskbar centre; check-in popup still opens on first launch (pre-existing). Review deferred to final.
Task 16: dispatched (BASE e27a300, opus)

Task 16: complete (commits e27a300..ef0659f, fast mode — review deferred to final). Ending median 7:49, first auto 0:11, auto>hand 2:19. Concerns: fake-pay ~840pts/click spam; dev.seed fixed 1; econ rule: overheat warn(70) counts as first crash.

Final review: 0C/3I/10M (final-review.md). Fix wave: I1 mini-slot auto-placement for gameSpeed, I2 sleep/wake offline catch-up, I3 fake top-up spam.
Ruling: I3 fixed via diminishing/capped act points per minute for repeatable cheap acts — spam breaks the 10–15 min first-automation target — cost if wrong: honest clickers feel slightly slower.

Final: fixed I1 (13efdb6), I2 (e16fdd2), I3 (2a75c32) — 5 new tests RED→GREEN, suite 686/686. Bot unchanged: ending 7:49.

## Final review (Tasks 11–16)
# Final review: devmeta e6a5b83..ef0659f (Tasks 11-16, fast mode)

Reviewer: final code reviewer (opus). Read-only. Full suite re-run: `node --test test/*.test.js` gave **681 pass / 0 fail** (172 s).

Scope and method: I read the package diff in passes. I spent most of the effort on the current source of `src/dev/{dev,econ,patch,macro,story,source_dev,tree,data_tree,data_projects,view_inst}.js`, `src/modpal/modpal.js`, `src/core/{save,clock}.js`, `src/main.js`, `src/desktop/{desktop,offline_view,wm}.js`, `src/core/guide.js` and `tools/devbot.js` (policy part). I skimmed the CSS, the language tables and the test bodies. I wrote small throwaway scripts in the scratchpad to confirm three findings (mini-slot rate, fake-pay clicks, feature id coverage). I modified no repo files.

## Strengths

- **Patch flow is solid (Review Focus 5 holds).**
  - The break and fix state lives only in `mp2.broken`.
  - `MP.breakFeat` keeps `owned`, `caps` and `values`, and clears `on` and `thr`.
  - `Dev.next` turns a broken feature into a `fix:<id>` card. The `<id>:<step>` progress survives, so an interrupted step resumes after the repair.
  - The patch pool excludes features that are already broken, so a second patch during a repair can't wipe progress.
  - Every `MP.FEATURES` id except `master` has a `Dev.PROJ` entry (I checked by script), so no breakable feature lacks a repair card.
- **Save hardening is careful.**
  - `validBroken` resets only the broken field.
  - `normalizeMP` drops `on` for broken features.
  - `normalizeDev` understands `fix:` progress keys and fixes `ev.cur` and `knowhow` one value at a time.
  - `loadDev` now seeds `seen.crash` from `mp2.crashes` when it has to rebuild the dev slot. This fixes the deferred Task 7 issue where past crashes all hit the rating on the first tick.
- **Offline rules are correct.**
  - `Dev.offline` caps time at `offlineH + offline.h` (1 h + 0.5 h per vault level, so 3.5 h max).
  - It caps progress at `need`, so nothing completes offline (autofix is the only exception).
  - It does not advance `dev.t.online`, so patches and events don't fire offline.
  - A backwards clock (`away < 60 s`) yields nothing.
- **Story state is deterministic and survives reloads.**
  - Events wait without penalty.
  - The ending pre-empts any pending event and is shown again after a reload until it is picked.
  - `stage` only rises, `stageNudge` stops at 4, and stage 5 needs `us.thatapp`.
  - Re-rolling by reload is impossible because the rolls depend on `seed + ev.n`.
- **Release desktop is clean.**
  - Hidden icons stay in the `ICONS` table.
  - `closeHidden` runs before `Offline.apply`, so a hidden xiuxian window neither ticks nor settles offline.
  - Guide steps for hidden apps are skipped.
- **Brand ban list is extensive** and uses word boundaries. The new strings contain no real trainer, company or game names. I grepped the diff for a wider list as well (platforms, stores, emulators, big publishers); the only hit was the generic word "windows".
- **The `mp_off_identical` filter change is legitimate.** The worlds that carry `mp2` now emit `dev*` events through `src.tick`, and the world without ModPal can't. The fantasy JSON comparison is unchanged.
- **The devbot plays fair.** It uses only public `G.Fan`/`G.Dev`/`G.MP` calls, and it doesn't touch `dev.seed`. The tuning reasoning in the Task 16 report is clear and the ending lands on target.

## Issues

### Critical

None found.

### Important

**I1. Hand-only cards placed automatically in a mini-window slot run about 80× slower (biggest case: a gameSpeed repair)**
- **Where:**
  - `src/dev/dev.js:158-164`. `Dev.idleRate` gives any slot `i > 0` `[0, idleRate × closedMul]`. For gameSpeed that is 0.0125/s, against 1/s × `ana.hand` in slot 0. The spd group has no macro, so nothing makes up the gap.
  - `src/dev/patch.js:57-60`. `pt.repairfirst` puts each broken feature into the first empty slot, whichever it is.
  - `src/dev/view.js:107-108`. `V.pick` assigns a clicked card to the first empty slot, which is a mini slot whenever slot 0 is busy.
- **Scenario:**
  - The player owns `ana.multi` Lv1 (2 slots) and `pt.repairfirst`, with slot 0 on `gold` and slot 1 empty.
  - A patch breaks gameSpeed (cap 4), and the repair card goes to slot 1 automatically.
  - Fix need is 1134 points (from my script). At 0.0125/s that takes **about 25 hours**; in slot 0 it would take about 19 minutes at hand ×1. Meanwhile the speed boost, which is the core verb of the meta, is gone.
  - The same trap catches a player who taps the gameSpeed card while slot 0 is busy.
  - The bot never meets this because it reassigns by ETA for each slot.
- **Fix:**
  - In `doPatch`/`repairFirst`, and in `V.pick`'s choice of empty slot, prefer slot 0 for gameSpeed and other hand-heavy cards. A simple rule: pick the free slot with the highest `idleRate + macroRate` for that card.
  - Also, or instead, show a warning on a mini slot that holds `gameSpeed` (the rate is visible, but nothing explains it).

**I2. A tab left open through sleep or suspend loses offline dev income beyond 10 minutes**
- **Where:**
  - `src/core/clock.js:29` (catch-up capped at `MAX_CATCHUP_MS` = 10 min) and `src/core/clock.js:59-70`.
  - `src/main.js:37-38`. `Dev.offline` runs only once, at page load.
  - There is no `visibilitychange` or `pageshow` handler anywhere in `src/`.
- **Scenario:**
  - The player leaves the game open overnight and the laptop sleeps for 8 hours, or a phone browser freezes the tab.
  - On wake, `setInterval` fires with `now - last` = 8 h. `C.step` simulates only 10 minutes of dev economy and drops the rest.
  - A player who closed the tab would have received 1-3.5 h of income through `Dev.offline`. Leaving an idle game open is the usual behaviour, and it pays less.
  - The bot's "night offline" schedule assumes the close-and-reopen path, so the measured pacing doesn't cover this case.
  - Side effect: those 10 catch-up minutes run the fantasy at `gameMul` (with `catchingUp`), although the global constraint says offline time runs at ×1. The effect is bounded, but it contradicts the "offline ×1" rule for what is really offline time.
- **Fix:**
  - In `C.start`, when `now - last` exceeds a threshold (for example 60 s), step only a short slice.
  - Send the remainder to the offline settlement: `G.Dev.offline(w, gap)` plus `G.Offline.apply`, at ×1, then show the offline window.
  - In other words, treat wake-from-sleep exactly like a reload.

**I3. Fake top-up spam unlocks two tier-2 features in the first minutes**
- **Where:**
  - `src/dev/data_projects.js:24` (`show: { fakePay: 60 }`, wall act) and `src/dev/data_projects.js:14`.
  - `src/fantasy/vip.js:109`. Every fake purchase emits a `fakePay` act.
  - `src/fantasy/view_shop.js:150`. The VIP top-up button is always available, and each press takes two clicks (top-up, then OK).
  - `src/dev/dev.js:183-186` turns these into hand points with no rate limit.
  - `vipView` (+20 every time the VIP page is entered) and `journalOpen` (+20 every journal open) are the same pattern on a smaller scale.
- **Scenario (checked by script, new world, hand ×1):**
  - 23 fake top-ups complete `vipEdit` (need 1350) and 23 more complete `whale`.
  - About 90 clicks at minute 1-2 give a users target of 1020, about $1.0/s. That beats gameSpeed + gold together (680 users).
  - With that income, the T1 logger node costs about 3 minutes of income. The tuned "first auto at 10-15 minutes" target (Task 16) is broken for anyone who notices.
  - Later, at hand 3.5 × wall 4 (about 840 points per click), every show-group repair is two clicks.
  - Why not Critical: the reach is limited. `vipEdit` (edit) and `whale` (toggle) have a single step, so there is no value ladder to farm. The fake purchase gives no money directly and touches no fantasy currency.
  - Why not Minor: it breaks a spec pacing goal from the very first session, and it rewards degenerate clicking over playing, which is what the "hand analysis" rewards are meant to avoid.
- **Fix:**
  - Cap the inbox per act key per minute of game time inside `Dev.tick`. For example, count `fakePay` and `vipView` at most once per 60 s, or use diminishing returns of `1/(1+k)` within a window.
  - Alternatively, count `fakePay` only from offer popups triggered by the game (`SV.offer`) and not from the always-present top-up button.
  - Re-run `dev_balance` afterwards, because the bot already clicks once a minute.

### Minor

**M1. The deserialize probe fallback rebuilds dev without seeding `seen.crash`.**
- `src/core/save.js:443` calls a bare `G.Dev.newState()`. Only `loadDev` copies `mp2.crashes` into `seen.crash`.
- If this rare path fires on a veteran save, every past crash hits the rating on the first tick, about −0.15 per crash, and the rating sits at 1★ for hours.
- Fix: share a `freshDev(w)` helper between `loadDev` and the fallback.

**M2. A duplicate slot assignment wipes the whole dev state.**
- `src/core/save.js:356` makes `validDev` reject the save when two slots hold the same feature. `loadDev` then discards money, nodes and progress.
- Normal play can't produce this, but the condition is cheap to normalize.
- Fix: in `normalizeDev`, clear the later duplicate (`p = null`) before validating, in the spirit of "only the bad value is reset".

**M3. Offline autofix and offline slot progress both use the full `sec`.**
- In `src/dev/econ.js:119-138`, autofix can finish a repair within the window. The slot loop then gives the same slot the full `sec` again on its next step.
- The double count is small: it stays under the `need` cap, and 3.5 h at most. Fix: subtract the time the repair took, or skip slots whose repair just finished.

**M4. Auto-throttle re-enables features without the toggle lump.**
- In `src/modpal/modpal.js:182-186`, a feature that the throttle turned back on skips the `lumpSec` bump a manual toggle pays.
- It isn't really exploitable because the player doesn't choose when it happens, but it is inconsistent with the "anti on/off trick" rule. It could also re-enable a feature whose risk the player just raised.
- Fix: apply `featRate × lumpSec × lumpMul` on auto re-enable, or document the exemption.

**M5. Mini-window popup lifecycle has two small leaks.**
- `src/dev/view_inst.js:268`: `onClose` of any mini window closes the pick popup, even when the popup belongs to another window.
- `src/dev/view_inst.js:70`: if the popup closes before the `setTimeout(0)` fires, the capture `pointerdown` listener is added after `closePick` and stays attached. It is harmless because it is a no-op while `I.pop` is null.
- `st[i]` keeps DOM references after a window closes. All three are harmless.
- Fix: track the owning slot in `I.pop`, and guard the delayed `addEventListener` with `if (I.pop === pop)`.

**M6. `?legacy=0` still shows the legacy apps.**
- `src/main.js:14` uses `!!q.get('legacy')`, and the string `'0'` is truthy.
- Fix: use `q.get('legacy') === '1'`.

**M7. The release taskbar still shows the legacy "MP" currency.**
- `src/desktop/desktop.js:78` always renders `tr.mp + ' MP'`, and achievement toasts still say "+N MP", although the trainer that spends MP is hidden.
- Fix: hide the MP chip unless `DK.legacy` is set or the trainer is visible.

**M8. Know-how is a snapshot taken at the `core.nextgame` purchase.**
- `src/dev/story.js:43` takes the sum once. Nodes bought after `core.nextgame` don't count.
- It is data only in chapter 1, but the end screen shows the number.
- Fix: recompute when the end view is shown, or when chapter 2 starts.

**M9. On phones, buying `ana.multi` opens up to 4 new full-screen windows.**
- `I.sync` opens every mini window that has never been opened. On mobile each one becomes the top full-screen window and covers dev tools right after the purchase.
- Fix: on `G.WM.isMobile()`, skip the automatic opening (the slot list already has a "▣" button).

**M10. `dev.seed` is always 1** (known, and recorded in spec §8). Every player sees the same patch and event sequence. Consider seeding it from `xiu.seed` in `newWorld` only; old saves keep 1.

## Recommendations

- Add a regression test for I1: with `pt.repairfirst` and 2 slots, a broken gameSpeed should be placed in slot 0 when slot 0 is free or swappable.
- Add one for I2: `C.start` with a fake 8 h gap should credit the `Dev.offline` cap amount.
- Add one for I3: 100 `fakePay` acts within one minute should give at most N acts' worth of points.
- After fixing I3, re-run `node tools/devbot.js --seeds=1-8` and update spec §8, because the show group's place in the pacing will move.
- Fast mode left Tasks 11-14 without targeted negative tests:
  - a patch during a repair of an action feature;
  - an ending reached while a normal event is pending;
  - a migrated PAL save whose many owned features push `stageOf` straight to stage 2.
  
  I read these paths and they behave correctly, but they deserve pinning.

## Declined to judge

- Balance constants and tier eras (Task 16 values): tuning authority belongs to the bot and the user, so I only checked that they are table-driven and tested.
- Knowhow discount mechanics in chapter 2+: it is data only, and the spec says chapter 2 is not built yet.
- The fantasy check-in popup on first launch: existing behaviour, already noted in the Task 15 report.
- Mini windows covering the bottom of dev/ModPal at 1280 px: already noted in the Task 13 ledger, with a taskbar toggle as mitigation.
- Very casual schedules finishing in about 4 h of play: Task 16 concern, a design and tuning decision.
- Multi-tab double-run of the same `file://` save: pre-existing architecture, outside these tasks.
- CSS and visual layout: there are screenshots for Tasks 13-15, and I did no visual review.
- `us.lifetime` lumps on vote, event and burst spikes: a deferred Task 8 minor. The new event users effects (stream +15%) feed it the same way and don't make it worse in kind.

## Assessment

**Ready to merge? With fixes.**

**Reasoning:** The rules, save hardening and story and patch state machines are sound, and all 681 tests pass. Three behaviours a real player would hit still need fixing: a gameSpeed repair stranded in a mini slot, overnight sleep losing offline income, and a fake top-up click exploit that breaks the tuned first-automation pacing. Each is a local fix.
