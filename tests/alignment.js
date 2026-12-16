/* Alignment test for the invite. Run before every push:   node tests/alignment.js   (needs Playwright + Chromium)
   Loads the page at seven widths and, at each intro stage, measures the centre of everything meant to be centred.
   Text is measured by its ink (letters only, trailing letter-spacing removed), not its box. Fails on any offset over 2px.

   Stages:  cover  — ribbon, knot, string, tag, tag hole and "Tap to open" against the handle spot (the film is cut centred on the doors, so that is the screen centre)
            doors  — 1.45s after the tap: the ribbon still on the handles (it unties in place and falls; it no longer flies)
            hero   — every hero line, the rings and the scroll arrow, against the screen centre
            verse  — mid-crawl: the poem over the film, every line against the screen centre
            page   — every centred line of text in every section against its own box, every section title against its parent,
                     and every flex row/column that centres its children */
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const TOL = 2;
const SIZES = [[375, 812, true], [390, 844, true], [430, 932, true], [768, 1024, true], [1024, 768, false], [1280, 800, false], [1440, 900, false], [1920, 1080, false]];
const STILL = '*,*::before,*::after{animation-play-state:paused!important;animation-delay:0s!important;animation-name:none!important}';

/* in the page: ink centre of every line inside a block that centres its text, and of flex-centred items */
function measurePage(scope) {
  const out = [], root = document.querySelector(scope);
  const vis = e => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .05) return false; } const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const name = e => { const c = (e.className && e.className.baseVal === undefined ? e.className : '').toString().trim().split(/\s+/)[0]; const t = (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 28); return e.tagName.toLowerCase() + (c ? '.' + c : '') + (t ? ' "' + t + '"' : ''); };
  const px = v => parseFloat(v) || 0;
  const content = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); const l = r.left + px(c.borderLeftWidth) + px(c.paddingLeft), w = r.width - px(c.borderLeftWidth) - px(c.borderRightWidth) - px(c.paddingLeft) - px(c.paddingRight); return l + w / 2; };
  const inlineish = d => d === 'inline' || d === 'contents';
  /* the atoms (text runs and inline boxes) that sit in a block's own lines */
  function atoms(B) {
    const a = [];
    (function walk(n) {
      for (const k of n.childNodes) {
        if (k.nodeType === 3) { if (!k.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(k); const ls = px(getComputedStyle(k.parentElement).letterSpacing); for (const x of r.getClientRects()) if (x.width > .5) a.push({ l: x.left, r: x.right, t: x.top, b: x.bottom, ls }); }
        else if (k.nodeType === 1) { const c = getComputedStyle(k); if (c.display === 'none' || c.position === 'absolute' || c.position === 'fixed') continue; if (inlineish(c.display)) walk(k); else if (c.display.startsWith('inline') || k.tagName === 'IMG') { const x = k.getBoundingClientRect(); if (x.width > .5) a.push({ l: x.left, r: x.right, t: x.top, b: x.bottom, ls: 0 }); } }
      }
    })(B);
    return a;
  }
  function lines(a) {
    const L = [];
    for (const x of a.sort((p, q) => p.t - q.t)) { const m = (x.t + x.b) / 2; let g = L.find(g => m > g.t && m < g.b); if (!g) L.push(g = { t: x.t, b: x.b, xs: [] }); g.xs.push(x); g.t = Math.min(g.t, x.t); g.b = Math.max(g.b, x.b); }
    return L.map(g => { const l = Math.min(...g.xs.map(x => x.l)), last = g.xs.reduce((p, q) => q.r > p.r ? q : p); return (l + last.r - last.ls) / 2; });
  }
  for (const B of root.querySelectorAll('*')) {
    if (!vis(B)) continue;
    const c = getComputedStyle(B);
    if (inlineish(c.display) || B.closest('svg') || B.tagName === 'INPUT' || B.tagName === 'TEXTAREA' || B.tagName === 'SELECT') continue;
    /* centred text */
    if (c.textAlign === 'center' && !/flex|grid/.test(c.display)) {
      const ctr = content(B), L = lines(atoms(B));
      L.forEach((x, i) => out.push({ el: name(B) + (L.length > 1 ? ' line ' + (i + 1) : ''), off: x - ctr }));
    }
    /* flex containers that centre their children along the main axis (rows) or cross axis (columns) */
    if (/flex/.test(c.display)) {
      const kids = [...B.children].filter(k => vis(k) && !['absolute', 'fixed'].includes(getComputedStyle(k).position));
      if (!kids.length) continue;
      const row = !c.flexDirection.startsWith('column');
      const ctr = content(B);
      if (row && c.justifyContent === 'center' && c.flexWrap === 'nowrap') {
        const l = Math.min(...kids.map(k => k.getBoundingClientRect().left)), lastK = kids.reduce((p, q) => q.getBoundingClientRect().right > p.getBoundingClientRect().right ? q : p);
        const ls = lastK.children.length === 0 ? px(getComputedStyle(lastK).letterSpacing) - px(getComputedStyle(lastK).paddingLeft) : 0;
        out.push({ el: name(B) + ' (row)', off: (l + lastK.getBoundingClientRect().right - Math.max(0, ls)) / 2 - ctr });
      }
      if (!row && (c.alignItems === 'center')) for (const k of kids) { const r = k.getBoundingClientRect(); out.push({ el: name(B) + ' > ' + name(k), off: r.left + r.width / 2 - ctr }); }
    }
  }
  /* section titles against their parent */
  for (const h of root.querySelectorAll('.h2')) if (vis(h)) { const r = h.getBoundingClientRect(); out.push({ el: name(h) + ' box in parent', off: r.left + r.width / 2 - content(h.parentElement) }); }
  return out;
}

(async () => {
  const b = await chromium.launch();
  const rows = []; let fails = 0;
  const add = (w, stage, el, off) => { const bad = Math.abs(off) > TOL; if (bad) fails++; rows.push({ w, stage, el, off, bad }); };
  /* the widths are independent pages, so they run side by side (4 at a time; ALIGN_JOBS=n to change). Rows are sorted back into width order below. */
  const one = async ([W, H, mobile]) => {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: mobile && W < 700, hasTouch: mobile, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGE ERROR', W, e.message));
    await p.goto(URL);
    await p.waitForSelector('.cover.has-gate', { state: 'attached', timeout: 20000 });
    await p.waitForTimeout(500);
    /* ---- cover */
    const still = await p.addStyleTag({ content: STILL }); await p.waitForTimeout(50);
    const cover = await p.evaluate(() => {
      const c = getComputedStyle(document.querySelector('.cover')), kv = c.getPropertyValue('--knot-x').trim(), kx = /%$/.test(kv) ? innerWidth * parseFloat(kv) / 100 : (parseFloat(kv) || innerWidth / 2);
      if (Math.abs(kx - innerWidth / 2) > .5) return [['bow anchor vs screen centre', kx - innerWidth / 2]];
      const ctr = s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left + r.width / 2; };
      const tap = document.querySelector('.cover__tap'), rg = document.createRange(); rg.selectNodeContents(tap); const rs = [...rg.getClientRects()].filter(x => x.width > .5);
      const ls = parseFloat(getComputedStyle(tap.querySelector('*') || tap).letterSpacing) || 0;
      const ink = (Math.min(...rs.map(x => x.left)) + Math.max(...rs.map(x => x.right)) - ls) / 2;
      const tg = document.querySelector('.tag__in').getBoundingClientRect(), hb = getComputedStyle(document.querySelector('.tag__in'), '::before');
      const hole = tg.left + parseFloat(hb.left) + parseFloat(hb.marginLeft) + parseFloat(hb.width) / 2;
      const tagEl = document.querySelector('.tag').getBoundingClientRect(), sb = getComputedStyle(document.querySelector('.tag'), '::before');
      const string = tagEl.left + parseFloat(sb.left) + parseFloat(sb.marginLeft) + parseFloat(sb.width) / 2;
      return [['bow anchor vs screen centre', kx - innerWidth / 2], ['ribbon image', ctr('.rb') - kx], ['knot', ctr('.tie__knot') - kx], ['tag string', string - kx], ['tag card', tg.left + tg.width / 2 - kx], ['tag hole', hole - kx], ['tag text', (() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.tag__in')); const x = [...r.getClientRects()].filter(q => q.width > .5); return (Math.min(...x.map(q => q.left)) + Math.max(...x.map(q => q.right))) / 2 - kx; })()], ['"Tap to open" letters', ink - kx]];
    });
    cover.forEach(([el, off]) => add(W, 'cover', el, off));
    await still.evaluate(s => s.remove());
    /* ---- bow on the doors */
    await p.evaluate(() => document.querySelector('.cover__open').click());
    await p.waitForTimeout(1450);
    const doors = await p.evaluate(() => { const hx = +document.querySelector('.cover').dataset.hx; const r = document.querySelector('.tie__knot').getBoundingClientRect(); return r.left + r.width / 2 - hx; });
    add(W, 'doors', 'ribbon on the handles', doors);
    /* ---- hero */
    await p.waitForFunction(() => document.body.classList.contains('is-open'), null, { timeout: 20000 });
    await p.waitForTimeout(3200);
    const still2 = await p.addStyleTag({ content: STILL }); await p.waitForTimeout(50);
    const hero = await p.evaluate(measurePage, '.hero');
    const heroBox = await p.evaluate(() => ['.hero__text', '.names .amp', '.hero .cue', '.names'].map(s => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); return [s + ' box', r.left + r.width / 2 - innerWidth / 2]; }));
    hero.forEach(x => add(W, 'hero', x.el, x.off)); heroBox.forEach(([el, off]) => add(W, 'hero', el + ' vs screen', off));
    await still2.evaluate(s => s.remove());
    /* ---- the poem: scroll to where it crawls over the film (tilted, so measured by the ink's centre like everything else) */
    await p.evaluate(() => { const h = document.querySelector('.hero'); scrollTo(0, (h.offsetHeight - document.querySelector('.hero__pin').offsetHeight) * .5); });
    await p.waitForFunction(() => getComputedStyle(document.querySelector('.hq')).visibility === 'visible', null, { timeout: 30000 }); await p.waitForTimeout(800);
    const still3 = await p.addStyleTag({ content: STILL }); await p.waitForTimeout(50);
    const verse = await p.evaluate(measurePage, '.hq');
    verse.forEach(x => add(W, 'verse', x.el, x.off));
    add(W, 'verse', '.hq text block vs screen', await p.evaluate(() => { const r = document.querySelector('.hq__text').getBoundingClientRect(); return r.left + r.width / 2 - innerWidth / 2; }));
    await still3.evaluate(s => s.remove());
    /* ---- the rest of the page: scroll through so every reveal has played, then measure at rest */
    const total = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < total; y += Math.round(H * .7)) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(260); }
    await p.waitForTimeout(1400);
    await p.addStyleTag({ content: STILL }); await p.waitForTimeout(50);
    const page = await p.evaluate(measurePage, 'main > :not(.hero)');
    const all = await p.evaluate(fn => { const f = new Function('return ' + fn)(); const o = []; for (const s of document.querySelectorAll('main > :not(.hero)')) { s.id = s.id || ('s' + Math.random().toString(36).slice(2)); o.push(...f('#' + s.id)); } return o; }, measurePage.toString());
    all.forEach(x => add(W, 'page', x.el, x.off));
    /* the little piano under the signature: its keys and its caption's letters on the screen centre */
    (await p.evaluate(() => { const c = document.querySelector('.piano__row'); if (!c) return []; const r = c.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(document.querySelector('.piano__cap')); const q = [...g.getClientRects()].filter(x => x.width > .5);
      const ls = parseFloat(getComputedStyle(document.querySelector('.piano__cap')).letterSpacing) || 0;
      return [['.piano__row vs screen', r.left + r.width / 2 - innerWidth / 2], ['.piano header letters vs screen', (Math.min(...q.map(x => x.left)) + Math.max(...q.map(x => x.right)) - ls) / 2 - innerWidth / 2]]; })).forEach(([e, o]) => add(W, 'page', e, o));
    /* the venue note at the close (2026-12-16): the little arch (phones), the line and the directions link on the screen centre */
    (await p.evaluate(() => { const o = [], c = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2 - innerWidth / 2; };
      const a = document.querySelector('.fig--venue'), n = document.querySelector('.venue'); if (!n || n.hidden) return o;
      if (a && a.offsetWidth) o.push(['.fig--venue arch vs screen', c(a)]);
      const l = document.querySelector('.venue__lead'), m = document.querySelector('.venue__map');
      if (l) { const g = document.createRange(); g.selectNodeContents(l); const q = [...g.getClientRects()].filter(x => x.width > .5); o.push(['.venue__lead letters vs screen', (Math.min(...q.map(x => x.left)) + Math.max(...q.map(x => x.right))) / 2 - innerWidth / 2]); }
      if (m) o.push(['.venue__map vs screen', c(m)]);
      return o; })).forEach(([e, o]) => add(W, 'page', e, o));
    await ctx.close();
  };
  const queue = SIZES.slice(), jobs = Math.max(1, +process.env.ALIGN_JOBS || 4);
  await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) await one(queue.shift()); }));
  rows.sort((p, q) => SIZES.findIndex(z => z[0] === p.w) - SIZES.findIndex(z => z[0] === q.w));
  await b.close();
  /* the table: every failure, then a summary per width and stage */
  const fmt = x => (x >= 0 ? '+' : '') + x.toFixed(1);
  const bad = rows.filter(r => r.bad);
  console.log('\nOFFSETS OVER ' + TOL + 'px (' + bad.length + ')');
  for (const r of bad) console.log(String(r.w).padStart(5), r.stage.padEnd(6), fmt(r.off).padStart(7), ' ', r.el);
  console.log('\nWORST OFFSET PER WIDTH AND STAGE (checks counted)');
  console.log('width  ' + ['cover', 'doors', 'hero', 'verse', 'page'].map(s => s.padStart(14)).join(''));
  for (const [W] of SIZES) console.log(String(W).padStart(5) + '  ' + ['cover', 'doors', 'hero', 'verse', 'page'].map(s => { const r = rows.filter(x => x.w === W && x.stage === s); const m = r.reduce((a, x) => Math.abs(x.off) > Math.abs(a) ? x.off : a, 0); return (fmt(m) + 'px/' + r.length).padStart(14); }).join(''));
  if (process.argv.includes('--all')) { console.log('\nALL CHECKS'); for (const r of rows) console.log(String(r.w).padStart(5), r.stage.padEnd(6), fmt(r.off).padStart(7), r.bad ? 'FAIL' : ' ok ', r.el); }
  console.log(fails ? '\nFAIL: ' + fails + ' checks over ' + TOL + 'px' : '\nPASS: every check within ' + TOL + 'px');
  process.exit(fails ? 1 : 0);
})();
