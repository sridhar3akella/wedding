/* The gate: run before every push (the pre-push hook in .githooks runs it; enable with  git config core.hooksPath .githooks ).
     node tests/gate.js          alignment + early paint + intro capture + page errors
   Exits non-zero if anything fails. Paste its output into your report. Needs Playwright with Chromium. */
const { execFile, execFileSync } = require('child_process');
const crypto = require('crypto');
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const OUT = path.resolve(__dirname, 'out'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
let failed = 0;
const log = s => console.log(s);

/* PASS CACHE. The gate result depends only on what the page is made of: index.html, css, js, fonts, assets and the tests themselves.
   If those files are byte-for-byte what already passed the gate in this clone, the gate is not run again (a re-push, or a pull/rebase/merge that
   only brought in docs, backend or other files the page does not load). Any change to a page file changes the hash and the whole gate runs.
   Force a full run with  node tests/gate.js --force  (or GATE_FORCE=1). The stamp list lives in .git/gate-pass (never committed). */
function inputHash() {
  const root = path.resolve(__dirname, '..'), h = crypto.createHash('sha1');
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', 'index.html', 'sw.js', 'css', 'js', 'fonts', 'assets', 'create', 'backend/Code.gs', 'tests/gate.js', 'tests/alignment.js', 'tests/create.js', 'tests/sheet.js', 'tests/flows.js', 'tests/reply.js', 'tests/door.js', 'tests/offline.js', 'tests/visible.js'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean).sort();
  for (const f of files) { try { h.update(f + '\0'); h.update(fs.readFileSync(path.join(root, f))); } catch (e) { h.update('missing'); } }
  return h.digest('hex');
}
const STAMP = (() => { try { return path.join(execFileSync('git', ['rev-parse', '--git-dir'], { cwd: path.resolve(__dirname, '..'), encoding: 'utf8' }).trim().replace(/^(?!\/)/, path.resolve(__dirname, '..') + '/'), 'gate-pass'); } catch (e) { return null; } })();
const HASH = STAMP ? inputHash() : null;
const FORCE = process.argv.includes('--force') || process.env.GATE_FORCE || process.argv.includes('--skip-align');
if (STAMP && !FORCE && fs.existsSync(STAMP) && fs.readFileSync(STAMP, 'utf8').split('\n').some(l => l.split(' ')[0] === HASH)) {
  log('GATE PASSED (cached): the page files are identical to a version that already passed the gate here (' + HASH.slice(0, 10) + '). Nothing to re-run. Use --force to run it anyway.');
  process.exit(0);
}
const T0 = Date.now();

(async () => {
  /* 10. creating an invite, the page's own buttons against backend/Code.gs on a made-up sheet (2026-12-27): runs alongside */
  const createP = new Promise(res => execFile('node', [path.join(__dirname, 'create.js')], { encoding: 'utf8', maxBuffer: 1 << 24 }, (err, out, e) => res({ out: ((out || '') + (err ? e || '' : '')).trim(), err })));
  /* 11. the secret door from the rings to the creator page (2026-12-28): runs alongside too */
  const doorP = new Promise(res => execFile('node', [path.join(__dirname, 'door.js')], { encoding: 'utf8', maxBuffer: 1 << 24 }, (err, out, e) => res({ out: ((out || '') + (err ? e || '' : '')).trim(), err })));

  /* 13. Enter on the part of the screen a browser's bars leave showing (2026-12-31): runs alongside */
  const seenP = new Promise(res => execFile('node', [path.join(__dirname, 'visible.js')], { encoding: 'utf8', maxBuffer: 1 << 24 }, (err, out, e) => res({ out: ((out || '') + (err ? e || '' : '')).trim(), err })));

  /* 14. the five flows that would hurt most, as a guest and as the two of them (2027-01-02), and the personal link on good, slow and failed lookups: run alongside */
  const aside = f => new Promise(res => execFile('node', [path.join(__dirname, f)], { encoding: 'utf8', maxBuffer: 1 << 24 }, (err, out, e) => res({ out: ((out || '') + (err ? e || '' : '')).trim(), err })));
  const flowsP = aside('flows.js'), replyP = aside('reply.js');

  /* 12. the invite without internet, and that a new release always gets through (2026-12-28): after the rest, it times things too */
  const offline = () => new Promise(res => execFile('node', [path.join(__dirname, 'offline.js')], { encoding: 'utf8', maxBuffer: 1 << 24 }, (err, out, e) => res({ out: ((out || '') + (err ? e || '' : '')).trim(), err })));

  /* 1. alignment: starts now and runs alongside everything below; its table is printed first */
  const alignP = process.argv.includes('--skip-align') ? Promise.resolve({ skipped: true }) : new Promise(res => execFile('node', [path.join(__dirname, 'alignment.js')], { encoding: 'utf8', maxBuffer: 1 << 24, env: { ...process.env, ALIGN_JOBS: process.env.ALIGN_JOBS || '3' } }, (err, out) => res({ out: (out || '').trim(), err })));

  /* 2. early paint: nothing of the hero may be visible from first paint until the film slows into the hero.
        3. intro capture: a frame every ~120ms for 11.5s after the tap (the entry film is 8s), saved to tests/out for a human look (7s now: the one film is longer than the old stop) */
  const rep = [];
  rep.push('\n== 2. EARLY PAINT and 3. INTRO CAPTURE');
  const b = await chromium.launch();
  const HERO = ['.hero .names .amp', '.hero .names .ch', '.hero .names .nat', '.hero .blessing', '.hero .eyebrow', '.hero .date', '.hero .cue', '.hero__veil'];
  for (const [label, W, H, mobile] of [['phone', 390, 844, true], ['laptop', 1440, 900, false]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: mobile, hasTouch: mobile });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL);
    const seen = (sel) => p.evaluate(sel => { let m = 0; for (const e of document.querySelectorAll(sel.join(','))) { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden') { o = 0; break; } o *= +c.opacity; } m = Math.max(m, o); } return m; }, sel);
    const first = await seen(HERO);
    await p.waitForSelector('.cover.has-gate', { state: 'attached', timeout: 20000 }); await p.waitForTimeout(400);
    const before = await seen(HERO);
    await p.evaluate(() => document.querySelector('.cover__open').click());
    const t0 = Date.now(); let i = 0, earliest = null, worstEarly = 0; const frames = [];
    while (Date.now() - t0 < 23500 || (earliest === null && Date.now() - t0 < 50000)) /* the 3D film is 20 s; a computer without a graphics chip draws the laptop film a few frames a minute, so it is given until the words come (2026-12-28) */ {
      const t = Date.now() - t0, v = await seen(HERO), vt = await p.evaluate(() => document.querySelector('video.gate').currentTime);
      if (v > .02 && earliest === null) earliest = { t, vt };
      if (t < 2000) worstEarly = Math.max(worstEarly, v);
      const f = path.join(OUT, `intro-${label}-${String(i++).padStart(3, '0')}.png`); await p.screenshot({ path: f }); frames.push(f);
    }
    const opening = await p.evaluate(() => document.documentElement.getAttribute('data-opening') || 'entry film'); /* phones and laptops must get the 3D film (upright tablets: W.entry) */
    const ok = opening === 'live' && first === 0 && before === 0 && worstEarly === 0 && earliest && earliest.vt > 1.2 && !errs.length;
    if (!ok) failed++;
    rep.push(`${label.padEnd(6)} opening: ${opening} | first paint ${first.toFixed(2)} | before tap ${before.toFixed(2)} | max in first 2s after tap ${worstEarly.toFixed(2)} | words first seen ${earliest ? earliest.t + 'ms after tap, film at ' + earliest.vt.toFixed(2) + 's' : 'never'} | page errors ${errs.length} | ${frames.length} frames in tests/out  ${ok ? 'PASS' : 'FAIL'}`);
    errs.forEach(e => rep.push('   error: ' + e));
    await ctx.close();
  }
  /* 4. hero text fit on phones: the date on one line with 28px clear each side; no line of the blessing starts or ends with a dot */
  rep.push('\n== 4. HERO TEXT FIT (phones)');
  for (const W of [360, 375, 390, 430]) {
    const ctx = await b.newContext({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
    await p.goto(URL); await p.waitForSelector('.cover.has-gate', { state: 'attached', timeout: 20000 }); await p.evaluate(() => document.fonts.ready);
    const r = await p.evaluate(() => {
      const lineTexts = el => { const out = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; const rg = document.createRange();
        while ((n = w.nextNode())) for (let i = 0; i < n.data.length; i++) { rg.setStart(n, i); rg.setEnd(n, i + 1); const q = rg.getClientRects()[0]; if (!q) continue; let L = out.find(l => Math.abs(l.y - q.top) < 4); if (!L) out.push(L = { y: q.top, s: '', l: q.left, r: q.right }); L.s += n.data[i]; L.l = Math.min(L.l, q.left); L.r = Math.max(L.r, q.right); }
        return out.sort((a, b) => a.y - b.y); };
      const d = lineTexts(document.querySelector('.hero .date')), bl = lineTexts(document.querySelector('.hero .blessing'));
      return { dateLines: d.length, left: Math.min(...d.map(l => l.l)), right: innerWidth - Math.max(...d.map(l => l.r)), bless: bl.map(l => l.s.trim()) };
    });
    const dots = r.bless.filter(l => /^[·•]|[·•]$/.test(l));
    const ok = r.dateLines === 1 && r.left >= 28 && r.right >= 28 && !dots.length;
    if (!ok) failed++;
    rep.push(`${String(W).padStart(4)}  date lines ${r.dateLines}, clear ${r.left.toFixed(0)}px / ${r.right.toFixed(0)}px | blessing: ${r.bless.map(l => '"' + l + '"').join(' / ')}  ${ok ? 'PASS' : 'FAIL'}`);
    await ctx.close();
  }
  /* 5. the 3D opening (live on phones and laptops; forced here to its small film): everything on the card is centred, the invitation stays clear of the seal, Enter and the gold frame whatever the name or language, and the painting is level on both screens */
  rep.push('\n== 5. THE 3D OPENING (?intro=3d-light)');
  const guests = [null, { name: 'Venkata Subrahmanyam garu', lang: 'en', family: true }, { name: 'V', native: '\u0C35\u0C46\u0C02\u0C15\u0C1F \u0C38\u0C41\u0C2C\u0C4D\u0C30\u0C39\u0C4D\u0C2E\u0C23\u0C4D\u0C2F\u0C02', lang: 'te', family: true }, { name: 'A', native: '\u0905\u0930\u094D\u091C\u0941\u0928 \u0914\u0930 \u092A\u094D\u0930\u093F\u092F\u093E', lang: 'hi-en', family: true }];
  for (const [W, H] of [[375, 553], [402, 753], [430, 932], [844, 390], [1024, 768], [1280, 633], [1440, 789], [1920, 950]]) for (const g of guests) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: W < 900, hasTouch: W < 900 }); await ctx.route(/script\.google/, r => r.abort());
    const p = await ctx.newPage(); if (g) await p.addInitScript(v => localStorage.setItem('guest:gate', v), JSON.stringify({ events: ['wedding'], max: 2, ...g }));
    await p.goto(URL + '?intro=3d-light' + (g ? '&g=gate' : '')); await p.waitForSelector('.cover.has-gate', { state: 'attached', timeout: 20000 }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const q = s => document.querySelector(s).getBoundingClientRect(), mid = innerWidth / 2, tag = q('.land__words'), en = q('.cover__open'), seal = q('.land__hang').top;
      const off = ['.land__signs', '.land__words', '.land__words-to', '.cover__open', '.cover__tap .tx'].map(s => { const x = q(s); return Math.abs(x.left + x.width / 2 - mid); });
      const rg = document.createRange(), wd = document.querySelector('.cover__tap .tx__p'); rg.selectNodeContents(wd); const ink = rg.getBoundingClientRect(); off.push(Math.abs(ink.left + (ink.width - (parseFloat(getComputedStyle(wd).letterSpacing) || 0)) / 2 - mid)); /* the word Enter by its letters, not its box */
      return { off: Math.max(...off), above: tag.top - seal, gap: en.top - tag.bottom, side: Math.min(tag.left, innerWidth - tag.right), tap: Math.min(en.width, en.height), level: Math.abs(q('.land__signs').top - q('.hero__sign').top) };
    });
    const ok = r.off <= 2 && r.above >= 8 && r.gap >= 8 && r.side >= 36 && r.tap >= 44 && r.level <= 1; if (!ok) failed++;
    rep.push(`${W}x${H} ${(g ? g.lang + ' long name' : 'no name').padEnd(16)} worst offset ${r.off.toFixed(1)}px | words ${r.above.toFixed(0)}px below the seal, ${r.gap.toFixed(0)}px above Enter, ${r.side.toFixed(0)}px clear each side | painting level within ${r.level.toFixed(1)}px  ${ok ? 'PASS' : 'FAIL'}`);
    await ctx.close();
  }
  /* 8. narrow screens (2026-12-25, a phone showed "Avighnamast"): at 280 and 320 wide, which is also what large system text does to a normal phone, the page is no wider than the screen and the one-line words are whole */
  rep.push('\n== 8. NARROW SCREENS');
  for (const W of [280, 320]) {
    const ctx = await b.newContext({ viewport: { width: W, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), p = await ctx.newPage();
    await p.goto(URL); await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector('.cover__open').click()); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => ({ page: document.documentElement.scrollWidth, cut: [...document.querySelectorAll('.hero .blessing .tx__p, .hero .names .n, .names-sm .tx__p, .sign')].filter(e => { const g = document.createRange(); g.selectNodeContents(e); const x = g.getBoundingClientRect(); return x.width && (x.left < 0 || x.right > document.documentElement.clientWidth); }).length }));
    const ok = r.page <= W && !r.cut; if (!ok) failed++;
    rep.push(`${W}px  page ${r.page}px wide | lines cut off ${r.cut}  ${ok ? 'PASS' : 'FAIL'}`);
    await ctx.close();
  }
  /* 6. version numbers: a script or style that differs from what is live (origin/main) must be asked for with a new ?v= number, or phones may keep the old file */
  rep.push('\n== 6. VERSION NUMBERS (?v=)');
  {
    const root = path.resolve(__dirname, '..'), git = a => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });
    let n = 0; const stale = [];
    for (const page of ['index.html', 'create/index.html']) {
      let live; try { live = git(['show', 'origin/main:' + page]); } catch (e) { continue; }
      for (const m of fs.readFileSync(path.join(root, page), 'utf8').matchAll(/['"]((?:\.\.\/)?(?:css|js)\/[^'"?]+)\?v=(\d+)['"]/g)) {
        const file = m[1].replace('../', ''); n++;
        let changed = false; try { git(['diff', '--quiet', 'origin/main', '--', file]); } catch (e) { changed = true; }
        if (changed && live.includes(m[1] + '?v=' + m[2])) stale.push(page + ' still asks for ' + m[1] + '?v=' + m[2]);
      }
    }
    try { execFileSync('node', [path.join(root, 'tools/build.js'), '--check'], { cwd: root, encoding: 'utf8' }); } catch (e) { stale.push('the packed files are older than css/ and js/: run  npm run build'); }
    const api = f => (fs.readFileSync(path.join(root, f), 'utf8').match(/https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/g) || []).pop();
    if (api('index.html') !== api('js/config.js')) stale.push('the guest sheet address in index.html is not the one in js/config.js (api.live)');
    if (stale.length) failed++;
    rep.push(`${n} references checked against origin/main  ${stale.length ? 'FAIL' : 'PASS'}`); stale.forEach(x => rep.push('   ' + x));
  }
  /* 9. weight (2026-12-27): what every guest downloads before the closed card shows, and the paintings below it. A heavy file added by mistake fails here, not on a guest's line. Raise a limit only on purpose */
  rep.push('\n== 9. WEIGHT');
  {
    const root = path.resolve(__dirname, '..'), zlib = require('zlib'), kb = (...f) => f.reduce((n, x) => { const b = fs.readFileSync(path.join(root, x)); return n + (/\.(html|css|js|svg)$/.test(x) ? zlib.gzipSync(b).length : b.length); }, 0) / 1024;
    const code = ['index.html', 'css/site.min.css', 'js/site.min.js'], letters = ['bodoni-moda-latin-400-italic', 'bodoni-moda-latin-400-normal', 'bodoni-moda-latin-500-normal', 'jost-latin-400-normal', 'jost-latin-500-normal', 'great-vibes-latin-400-normal', 'old-numerals', 'menu-telugu', 'menu-hindi'].map(f => 'fonts/' + f + '.woff2');
    const card = (p, q) => kb(...code, ...letters, 'assets/art/namam-couple-sm.webp', 'assets/art/paper-' + p + '.webp', 'assets/intro/trial-3d-' + q + '.webp'), art = kb(...['together', 'wreath2', 'v-haldi', 'v-puja', 'v-sangeet', 'v-wedding', 'groom', 'bride', 'night-arch', 'temple-gold-sm'].map(f => 'assets/art/' + f + '.avif'));
    for (const [what, n, most] of [['phone, before the card shows', card('tall', 'v8'), 460], ['laptop, before the card shows', card('wide', 'wide'), 430], ['paintings below the names, phone', art, 1250]]) { const ok = n <= most; if (!ok) failed++; rep.push(`${what.padEnd(34)} ${n.toFixed(0)} KB, at most ${most}  ${ok ? 'PASS' : 'FAIL'}`); }
  }
  /* 7. Reduce Motion: before Enter only the opening card's words may show; after it, the hero's words over the film's last frame (3D opening: plain ivory), not hidden behind the empty film box */
  rep.push('\n== 7. REDUCE MOTION');
  for (const [W, H] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, reducedMotion: 'reduce' }), p = await ctx.newPage();
    await p.goto(URL); await p.waitForTimeout(500);
    const look = () => p.evaluate(() => { const c = s => getComputedStyle(document.querySelector(s)); return { words: c('.hero__text').visibility !== 'hidden', still: document.documentElement.hasAttribute('data-opening') ? c('.hero__still').display === 'none' && c('.hero__pin').backgroundColor === 'rgb(251, 244, 232)' : c('.hero__still').display !== 'none' && c('video.gate').display === 'none' }; });
    const shut = await look(); await p.evaluate(() => document.querySelector('.cover__open').click()); await p.waitForTimeout(1500); const open = await look();
    const ok = !shut.words && open.words && open.still; if (!ok) failed++;
    rep.push(`${String(W).padEnd(5)} hero words before Enter ${shut.words ? 'SHOWING' : 'hidden'} | after Enter ${open.words ? 'showing' : 'HIDDEN'} | last frame (3D opening: ivory) behind them ${open.still ? 'showing' : 'COVERED'}  ${ok ? 'PASS' : 'FAIL'}`);
    await ctx.close();
  }
  await b.close();
  const al = await alignP, made = await createP, door = await doorP, flows = await flowsP, reply = await replyP, off = await offline(), seen = await seenP;
  rep.push('\n== 10. CREATE AN INVITE (tests/create.js)', made.out.split('\n').filter(l => !l.startsWith('pass')).join('\n')); if (made.err) failed++;
  rep.push('\n== 11. THE DOOR FROM THE RINGS (tests/door.js)', door.out); if (door.err) failed++;
  rep.push('\n== 12. WITHOUT INTERNET (tests/offline.js)', off.out); if (off.err) failed++;
  rep.push('\n== 13. ENTER ON SCREEN (tests/visible.js)', seen.out); if (seen.err) failed++;
  rep.push('\n== 14. FLOWS (tests/flows.js)', flows.out.split('\n').filter(l => !l.startsWith('pass')).join('\n')); if (flows.err) failed++;
  rep.push('\n== 15. PERSONAL LINKS AND REPLIES (tests/reply.js)', reply.out.split('\n').filter(l => !l.startsWith('ok')).join('\n')); if (reply.err) failed++;
  log('== 1. ALIGNMENT (tests/alignment.js)');
  if (al.skipped) log('skipped (--skip-align)'); else { log(al.out); if (al.err) failed++; }
  rep.forEach(l => log(l));
  /* smoothness: NOT part of the gate (Sridhar, 2026-12-16). tests/smooth.js is a sandbox 4x CPU Chromium check that swings between runs; run it by hand: node tests/smooth.js */
  log(failed ? `\nGATE FAILED (${failed})` : process.argv.includes('--skip-align') ? '\nGATE PASSED WITHOUT ALIGNMENT: not valid for a push' : '\nGATE PASSED');
  log('gate time ' + ((Date.now() - T0) / 1000).toFixed(0) + 's');
  if (!failed && STAMP && !FORCE) { let old = []; try { old = fs.readFileSync(STAMP, 'utf8').split('\n').filter(Boolean); } catch (e) {} fs.writeFileSync(STAMP, [HASH + ' ' + new Date().toISOString(), ...old].slice(0, 20).join('\n') + '\n'); }
  process.exit(failed ? 1 : 0);
})();
