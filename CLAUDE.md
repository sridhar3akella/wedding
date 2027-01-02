# CLAUDE.md

main is the live invite site: every push is a release.

The checks below are this repo's gate. The brain repo's skills/quality-gate/SKILL.md adds what to look at by eye. Fail: fix it first, never push to fix later.

Sridhar checks this site on his iPhone and catches regressions himself. Validation happens while you work, not after.

## One command runs every test
```
npm test        # or: node tests/all.js   (about 15 minutes; npm test -- flows reply for some of them)
```
It runs the gate and then the tests the gate leaves out (guests, links, pdf, enter, closed, skip, song, load). Run it after a large change or a restructure; the gate below is still what every push needs. tests/load.js is shown but not counted (it times short pauses, and finds some on an unchanged site). Not in it: tests/smooth.js, tests/newfilm.js, tests/load.js live.
- tests/flows.js (2027-01-02, also gate part 14) uses the site as a guest and as the two of them: replying, opening a personal link, making an invite, editing and deleting, signing in, and every button. It answers the guest sheet itself with backend/Code.gs on a made-up sheet (tests/sheet.js). A new button must be named there or the run fails.
- A line starting KNOWN is a real bug that is not fixed yet. Never change a check to hide a bug; once it is fixed the run says FIXED, and the `bug(...)` line becomes an `ok(...)` line.
- A new test never lets a request reach script.google.com: answer it, as tests/flows.js does.

## Before every push: run the gate, then commit
Run it on the finished change BEFORE you commit, so its tables can go in the commit message. The pre-push hook reuses that pass in about a second.
```
git config core.hooksPath .githooks   # once per clone: the pre-push hook then runs the gate and blocks a failing push
node tests/gate.js                     # or: npm run gate   (needs Playwright with Chromium)
```
The gate runs:
1. **Alignment** (tests/alignment.js): 375, 390, 430, 768, 1024, 1280, 1440 and 1920 wide, at the landing card, the door leaves, the hero, and every section. Any centred element more than 2px off fails. Text is measured by its letters, without trailing letter-spacing.
2. **Early paint**: nothing of the hero (names, rings, blessing, date, arrow, shade) may be visible from first paint until the film slows into the hero.
3. **Intro capture**: a frame every ~120ms for 11.5s after the tap at 390 and 1440, saved in tests/out/. Look at them.
4. **Phone text fit**: the hero date is on one line with at least 28px clear on each side, and no blessing line starts or ends with a dot (360 to 430 wide).
5. **Create an invite** (tests/create.js, 2026-12-27: Create Invite was broken for a day and nothing pressed the button): the creator's own buttons against backend/Code.gs on a made-up sheet, tabs full and with room, then each new invite is opened. A change to the creator or Code.gs that this does not cover gets a case here. The live script only changes when Sridhar redeploys it, so the page must also work with the deployed one.
6. **The door from the rings** (tests/door.js, 2026-12-28: the page after it was hidden behind a pattern of pink circles for 1.5 s and nothing looked): the flower covers the screen on both sides of the hop, the creator page is whole after it, and coming back and Reduce Motion work.

7. **The flows** (tests/flows.js) and **personal links and replies** (tests/reply.js), 2027-01-02.

Put the gate's output tables in the commit message body and in your report, not a summary and never 'see push output'. Never push with a failing gate, and never use `--no-verify`. If you add a centred element, a stage, or a screen size, extend the tests in the same commit.

## The files the page loads are packed (2026-12-27)
- Edit `css/*.css` and `js/*.js` as before, then run `npm run build` (tools/build.js). It writes css/site.min.css, js/site.min.js (the invite) and css/maker.min.css, js/maker.min.js (the creator), and their `?v=` numbers in index.html and create/index.html by itself: no numbers to count up. Never edit a `.min` file. Squeezing needs `npm install` once (esbuild).
- Commit the packed files last, in a commit of their own, so a look change can be undone alone: `git revert <commit>`, `npm run build`, commit. If two branches clash in a `.min` file, take either side and build again.
- The gate fails when the packed files are older than their sources, when index.html and js/config.js name different guest sheets, and when the page grows past its weight limits (part 9).
- Paintings: the `.webp` is the original, the `.avif` beside it is what most phones get. After changing one run `python3 tools/pictures.py --all`.

## The invite without internet (2026-12-28, Sridhar: "Do 2")
- `sw.js` keeps a copy of the invite on each phone after one visit. A guest with signal always gets the page from the line first; the kept copy shows only after 3 silent seconds. Every picture, letter and script in it carries its fingerprint, written by `npm run build`: so after changing ANY picture, font or the song, build, or the gate fails.
- Off for everyone: `offline: false` in js/config.js, build, push. Never delete or rename sw.js: phones that have it could then never be told anything.
- The site moving to another address: a redirect (GitHub's own, or a page that forwards) gets through to phones with a kept copy, link and code intact (tests/offline.js, 'moved'). At the new address the copy is simply made again on the first visit there; its paths are relative, so nothing in sw.js changes. Keep the old address forwarding; don't leave the old site up beside the new one.
- After touching sw.js, stowAway(), loadFilm() or open(): `node tests/offline.js`. It runs in the gate too. A page that must never be kept (the creator) stays out of the list in tools/build.js.
- iPhones: Safari clears it after 7 days of browsing without a tap on the invite (webkit.org/tracking-prevention). Nobody here can test Safari.

## Also
- Pull before you push: more than one agent works here.
- Phones (iPhone Safari) are the primary view. Chromium emulation does not prove iOS behaviour, so say what you could not test there.
- Never delete files: supersede them and leave them in place.
- 2026-12-25 (Sridhar: "delete all the old crap to make the site light"): every screen, upright tablets included, plays the 3D globe film (W.trialFilm in js/config.js, css/trial.css). The old opening (W.entry, assets/intro/entry-globe*), ?intro=old and film version 16 are gone; git history has them, and is the way back. Before that, the rule above still stands for anything else.
- 2026-12-24 (Sridhar): Enter must answer at once whatever the film is doing: the card's words leave together and the card moves within a moment of the tap. After any change to open(), leave(), nearer(), startFilm() or loadFilm() in js/invite.js run `node tests/enter.js`, `node tests/load.js` and `node tests/closed.js`.
- 2026-12-24 (Sridhar: "zero lag"): the phone film (now version 18, 60 pictures a second in the two large sizes) is downloaded whole before it plays, in the size the line can take (loadFilm() in js/invite.js). After touching the film or that code run `node tests/closed.js` (the film never runs before Enter), `node tests/load.js` (slow, broken and silent lines) and `node tests/load.js smooth` (dropped frames; nothing else running), and `node tests/load.js live` once it is out. A new film: also `node tests/newfilm.js <folder with the site before it>` (phones keep the last film; they must get the new one).
- 2026-12-26 (Sridhar: "deleting stuff that's not being used"): film version 17, music versions 1 to 5, kalyanam.webp and temple.webp were removed (git history has them). The skip arrow's doves still carry v17 in their names and are in use.
- 2026-12-24 (Sridhar: "delete unnecessary stuff and clean it up"): film versions 13 to 15, the unused Waterfall font and tests/touch.js were removed (git history has them). 
- 2026-12-23: a changed script or style needs a new `?v=` number (since 2026-12-27 `npm run build` writes it). index.html reloads itself when a newer release is out.

- 2026-12-24 (Sridhar: Enter took "a good 2s", the painting and the arrow "jump"): the film's first frame is loaded before the tap and it starts inside the tap (wake1(), open() in js/invite.js); never call play() before the tap, iPhone Safari then runs the film behind the closed card; the card, painting, words and Enter show together (html.card-wait); the arrow is a button that scrolls down. Never set a custom property on <html> from a scroll handler: it restyles the whole page on every frame.

## 2026-12-16: smoothness is NOT part of the gate (Sridhar)
The 4x CPU smoothness check (tests/smooth.js) is a sandbox-Chromium measure that swings from run to run and failed even on untouched releases, so it is out of `tests/gate.js` and the pre-push hook. Run it by hand if you want its numbers: `node tests/smooth.js`. The gate that blocks a push is alignment, early paint, intro capture and phone text fit.
NO thread ever asks Sridhar about a push: no decision cards, no "may I push". Push to main through the hook, never `--no-verify`. If the hook fails, fix the cause (it is alignment, early paint or text fit) and push again.

## Parallel threads (2026-12-16): never wait on another thread
- Start at once, whatever else is running. Build, screenshot (390 and 1440) and run `node tests/gate.js` in your own thread while the others do the same. Do not queue behind another thread's work.
- Only the final push is serial and it is short: pull (merge or rebase) and push. If someone pushed first, pull again and push again.
- The gate is fast (about 45s, was about 2m15s): alignment widths run side by side and alongside the intro capture, text fit runs in the same pass. Use `ALIGN_JOBS=n` to change the width concurrency.
- The gate remembers what passed. It hashes index.html, css, js, fonts, assets and the tests; if those files are byte-identical to a version that already passed in this clone (a re-push, or a pull that only brought in docs or backend), it prints `GATE PASSED (cached)` and returns in about a second. Any change to a page file, including one pulled in from another thread, changes the hash and the full gate runs, so the merged result is still checked. `node tests/gate.js --force` runs it anyway. The stamp is in `.git/gate-pass`, never committed.
- Keep threads off each other's files: split by section or file, as the project's multitasking rule says.
- 2026-12-25 (Sridhar: skip "to when the birds start coming in... play the birds wherever I am"): the lotus arrow low on the film (.skip) sends the film's own doves over whatever is showing (loadDoves(), fly() in js/invite.js; W.doves in js/config.js; made without a 3D render by skip.py in the film's source). It only shows once the doves are ready. After touching it or the film run `node tests/skip.js` (and `node tests/skip.js shots`, then look). A film with other doves or another ending needs new dove files, and SKIP / NAMES_AT checked.
- 2026-12-25 (Sridhar): every change from now on is made for, and looked at on, both phones and laptops.
- 2026-12-26 (Sridhar: "Lets make it live"): the film has a song (js/music.js, assets/music/song-chanakya.mp3). It is fetched only after the film ("film-in" from js/invite.js), so it never slows the film. After touching it, the film or open() run `node tests/song.js`. 2026-12-31: the guests' song is Chanakya, assets/music/song-chanakya.mp3 (take 6 is superseded). A new song file needs a new `?v=` in js/music.js and its `-head.mp3`, and its name in tools/build.js and tests/song.js; a film of another length needs a song cut to it (drum 17.17 s, names 17.6 s).
- 2026-12-27 (Sridhar: "a tad bit more cream"): the day's ivory is #fbf4e8, the PDF's own paper (was #fbf6ee); evening's names screen and the top of its sky share it. The film files still end on the whiter #fbf4ed: a faint warm sheet over the film (.hero__tint in css/trial.css, warmth() in js/invite.js) and the same tint in the skip doves' drawing program (readyDoves()) turn that into the page's ivory. Change the ivory or the film and work both tints out again.
- 2026-12-27 (Sridhar: "the counts on top should be interactive"): in the creator's guest list the counts, the pills and the rows are all drawn by renderList() in js/create.js from the same choices, so a number is always what a tap on it lists. After touching it run `node tests/guests.js` (made-up guests, never the sheet).
- 2026-12-27 (Sridhar: "the scroll does feel heavy on laptops"): on laptops the scroll petals are small pieces that are only moved (bit() in js/petals.js), the finished film is put away (filmAway(), html.film-away in css/trial.css) and risen cards give their layer back (force3D 'auto'). Don't bring back a full-screen canvas, mask or blur that is redrawn while the page scrolls. Phones keep what they had.
- 2026-12-27 (guest replies): a personal link whose guest has not come back from the sheet shows the wedding only (unknown() in js/invite.js), never every function; nothing the guest has typed is taken back by a late lookup. After touching the lookup, the reply form or listed() run `node tests/reply.js` (made-up guests, the sheet is never called).
- 2026-12-28 (Sridhar: "The animation to enter Creator Studio is lame now. The petals all get lost"): a double tap on the rings opens one large flower that fills the screen; the creator page comes up under the same flower, which opens on outwards and melts from its middle into the page's ivory (same day, Sridhar: "final small flower petals are a bit much": nothing falls or breaks off at the end) (js/door.js, one drawing for both pages, worked out from the clock alone). js/door.min.js must stay a plain script in the head of create/index.html, not deferred: it draws before the first paint. css/style.css is packed into the creator page too, so a class name used there on <html> can hide the whole page. After touching any of it run `node tests/door.js`, and look at the frames (`shots`).
- 2026-12-28 (Sridhar, about "invite-lakshmi.pdf": it must read "A Wedding Invite for Lakshmi & Family", "across everything"): every file that leaves the site has a name to read, never a hyphenated one. The words and the clean-up are title() in js/share.js (also the PDF's own title); calendar files are named in js/invite.js. A new kind of file gets its name there and a case in tests/create.js.
- 2026-12-28 (Sridhar: "Add the joint one"): general invites (no name, no row in the sheet) come from either side or from both families. Both = both/ and ?from=both: both sets of parents invite to the wedding of "our children", his parents first, and only to what the two families hold together (events whose venue in js/config.js is not 'home', so no Haldi). In the parents' voice it is always "our son", "our daughter", "our children", never "their".
- 2026-12-28 (Sridhar: "the Telugu + English invites are mostly in Telugu"; he turned down saying every line in both, then "a touch more Telugu in spots", "Sri and Srimati can be in Telugu"): a Telugu + English invite (PDF, picture, video, WhatsApp message) is the English one with Telugu only for the blessings, the titles, the couple's names under the script ones, శ్రీ / శ్రీమతి and the sign-off (touch() in js/share.js). Dates, times, places and the button are English, once. These guests get the website in English (siteLang() in js/invite.js), with Telugu on the language button. After touching it run `node tests/pdf.js` and `node tests/reply.js`.
- 2026-12-31 (Sridhar: "the click takes them to a new tab, or google maps... our website shouldnt be affected"): every outside link is target="_blank", and after a tap on one (or a calendar button) index.html never reloads the page for a newer release. Don't reset anything on pageshow that a guest had chosen. After adding a link run `node tests/links.js`.
- 2026-12-31 (a guest's S24 Ultra showed no Enter): the closed card is as tall as the screen with the browser's bars away, so bars at top and bottom hid its foot. seeEnter() (js/invite.js) measures what shows and lifts Enter; css/trial.css holds a first guess. After touching the card, Enter or its spacing run `node tests/visible.js` (`all` for every size and failure); it is in the gate. Any lvh/svh/dvh line gets a plain vh copy from tools/build.js, for old phone browsers: without it the card had no height and no Enter.
- 2027-01-02 (Sridhar: turn the repeated work into a skill): for any bug hunt, follow .claude/skills/wedding-bug-hunt/SKILL.md. In a hunt only, ask him before a fix goes live, before anything is deleted and before anything is sent.
