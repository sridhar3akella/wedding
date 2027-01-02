---
name: wedding-bug-hunt
description: Hunt for real bugs on the wedding site or invite creator, then fix what Sridhar approves. Use for "bug hunt", "bug jackpot", "find bugs", "hunt bugs in ...".
---

# Wedding bug hunt

Argument: an area below, or `new` (what changed since the last hunt), or nothing (= `new`). `all` = every area.

| Area | Code | Tests |
|---|---|---|
| `creator` (create/) | js/create.js, backend/Code.gs | create.js, guests.js, door.js |
| `messages` (WhatsApp, PDF, picture, video, Add many) | js/share.js, js/create.js | pdf.js, create.js |
| `replies` (personal links, RSVP) | js/invite.js, js/config.js | reply.js, links.js |
| `looks` (every section, every width) | index.html, css/, js/i18n.js | alignment.js, visible.js |
| `phones` (weak signal, sideways, small, film, song) | js/invite.js, js/music.js, sw.js | load.js, closed.js, enter.js, offline.js, song.js, skip.js |

## Steps
1. `git pull --no-rebase origin main`. Read CLAUDE.md, and in the brain repo `projects/wedding-bug-jackpot.md` (don't report a fixed or rejected thing again).
2. For `new`: take the commit from the last `Hunted up to <commit>` line in that brain file, then `git log --oneline <commit>..origin/main -- . ':!*.min.*' | grep -v Pack`. Hunt those changes and what they touch.
3. `npm run build`. Then run the area's tests BEFORE hunting: `NODE_PATH=$(npm root -g) node tests/<name>.js`. A failure here is your first lead. The gate (step 8) already covers alignment, create, door, offline and visible.
4. Press things as a guest or as Sridhar would: normal use, wrong input, double tap, slow / failed / empty answer from the sheet, reload midway, back button. 390x844 and 1440x900, motion ON, then 844x390 and 320 wide. Telugu and Hindi as well as English. Look at the screenshots.
   - Creator: write a throwaway probe outside the repo from the top of tests/create.js (`makeSheet`, `script`): it runs the real Code.gs on a made-up sheet. Use its `asDeployed` copy, which is what is live. Try two open pages too (phone and laptop).
   - Invite: `?open&lamp=0` skips the film; `&lang=te` or `hi` sets the language.
5. A bug counts only if you reproduced it. Write: what a person does, what they see, what they should see, how you saw it. Reading the code alone = "suspect", listed apart. To see whether a change caused it, run the same probe in `git worktree add <tmp> <commit before>`, then remove the worktree.
6. Report, most harmful first (invites, replies, then looks). Then STOP and ask (below).
7. Fix only what he approved, one bug per commit, each with a case in the area's test that fails before and passes after.
8. `npm run build`, `node tests/gate.js`, commit sources, then the `.min` and `?v=` changes in their own `Pack:` commit. Gate tables go in the commit body.
9. Push, then load https://sridhar3akella.github.io/wedding/ and check the fix there (`node tests/load.js live` for film or loading changes).
10. Add the list and a new `Hunted up to <commit>` line to `projects/wedding-bug-jackpot.md` in the brain repo, also when nothing was found or fixed. Points only if he says.

## Ask first, always
- Before a fix goes live (any push to main is a deploy): one decision card, "Fix and put live: all / only the serious ones / none". This is an exception to CLAUDE.md's "never ask about a push", for bug hunts only.
- Before deleting anything (a file, a guest row, a sheet cell).
- Before sending anything (WhatsApp, email, a reply to the real sheet).
- A `backend/Code.gs` change is live only when Sridhar redeploys it. Say so, collect script bugs into ONE redeploy, and keep the page working with the deployed script.

## Mistakes already made here
- Staging and live sheet URLs in js/config.js are the SAME. Any page you open must answer `script.google.com` itself (copy `page.route(...)` from tests/reply.js, `serviceWorkers: 'block'`). A `?g=` link left open writes "opened" on a real guest.
- Green tests are not proof: Create Invite was broken for a day because no test pressed the button (27 Dec). Press it.
- Creator tests load `js/maker.min.js`: build first or you test old code.
- Reduced motion hid two real bugs. Keep motion on for screenshots.
- tests/load.js "sharpest" pauses now and then on an untouched main. Compare with main before blaming a change.
- Don't pad the count, and don't edit a test to hide a bug.
- Every bug you report gets fixed or is listed as still open with why. He reads "still open" as a task.
- No real iPhone or Safari here. Say so; WebKit notes are in project memory.

## For `all` or a jackpot
Ask the coordinator for one thread per area and one lead who keeps the single numbered list and checks the final live version. Each pulls before pushing.

## It worked when
- Every listed bug has a reproduction, and every fixed one has a test case that failed before.
- The gate passed and its tables are in the commit.
- The live page shows the fix.
- The reply says what was found, fixed, still open, needs him (redeploy), and not tested.
