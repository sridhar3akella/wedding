# CLAUDE.md

main is the live invite site: every push is a release.

Before EVERY push, run the gate in the brain repo, skills/quality-gate/SKILL.md (github.com/sridhar3akella/brain), on your change: alignment at 390, 430, 1024 and 1440 wide (3 px), intro frames at 390 and 1440 with motion on, video quality and smoothness numbers. Fail: fix it first, never push to fix later. Pass: put the numbers in the commit message body ('gate: ...') and in your reply. No numbers, not done.

This repo also has its own gate, which the pre-push hook runs on every push:

Sridhar checks this site on his iPhone and catches regressions himself. Validation happens while you work, not after.

## Before every push: run the gate
```
git config core.hooksPath .githooks   # once per clone: the pre-push hook then runs the gate and blocks a failing push
node tests/gate.js                     # or: npm run gate   (needs Playwright with Chromium)
```
The gate runs:
1. **Alignment** (tests/alignment.js): 375, 390, 430, 768, 1024, 1280, 1440 and 1920 wide, at the cover, the bow on the doors, the hero, and every section. Any centred element more than 2px off fails. Text is measured by its letters, without trailing letter-spacing.
2. **Early paint**: nothing of the hero (names, rings, blessing, date, arrow, shade) may be visible from first paint until the film slows into the hero.
3. **Intro capture**: a frame every ~120ms for 4.5s after the tap at 390 and 1440, saved in tests/out/. Look at them.
4. **Phone text fit**: the hero date is on one line with at least 28px clear on each side, and no blessing line starts or ends with a dot (360 to 430 wide).

Put the gate's output tables in the commit message body and in your report, not a summary. Never push with a failing gate, and never use `--no-verify`. If you add a centred element, a stage, or a screen size, extend the tests in the same commit.

## Also
- Pull before you push: more than one agent works here.
- Phones (iPhone Safari) are the primary view. Chromium emulation does not prove iOS behaviour, so say what you could not test there.
- Never delete files: supersede them and leave them in place.
- The gate source film is 4.0s and 96 frames, 1280x720 (assets/intro/full-walkthrough.mp4). Phone and desktop cuts are assets/intro/film-tall.mp4 and film-wide.mp4.

## 2026-12-16: smoothness is NOT part of the gate (Sridhar)
The 4x CPU smoothness check (tests/smooth.js) is a sandbox-Chromium measure that swings from run to run and failed even on untouched releases, so it is out of `tests/gate.js` and the pre-push hook. Run it by hand if you want its numbers: `node tests/smooth.js`. The gate that blocks a push is alignment, early paint, intro capture and phone text fit.
NO thread ever asks Sridhar about a push: no decision cards, no "may I push". Push to main through the hook, never `--no-verify`. If the hook fails, fix the cause (it is alignment, early paint or text fit) and push again.

## Parallel threads (2026-12-16): never wait on another thread
- Start at once, whatever else is running. Build, screenshot (390 and 1440) and run `node tests/gate.js` in your own thread while the others do the same. Do not queue behind another thread's work.
- Only the final push is serial and it is short: pull (merge or rebase) and push. If someone pushed first, pull again and push again.
- The gate is fast (about 45s, was about 2m15s): alignment widths run side by side and alongside the intro capture, text fit runs in the same pass. Use `ALIGN_JOBS=n` to change the width concurrency.
- The gate remembers what passed. It hashes index.html, css, js, fonts, assets and the tests; if those files are byte-identical to a version that already passed in this clone (a re-push, or a pull that only brought in docs or backend), it prints `GATE PASSED (cached)` and returns in about a second. Any change to a page file, including one pulled in from another thread, changes the hash and the full gate runs, so the merged result is still checked. `node tests/gate.js --force` runs it anyway. The stamp is in `.git/gate-pass`, never committed.
- Keep threads off each other's files: split by section or file, as the project's multitasking rule says.
