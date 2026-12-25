/* Alignment test for the invite. Run before every push:   node tests/alignment.js   (needs Playwright + Chromium)
   Loads the page at seven widths and, at each intro stage, measures the centre of everything meant to be centred.
   Text is measured by its ink (letters only, trailing letter-spacing removed), not its box. Fails on any offset over 2px.

   Stages:  cover  — the landing page (card, thread, names, date, Enter) against the screen centre
            doors  — 1.45s after the tap: the two door leaves, mid-swing, still symmetric about the centre
            hero   — every hero line, the rings and the scroll arrow, against the screen centre
            verse  — mid-crawl: the poem over the film, every line against the screen centre
            page   — every centred line of text in every section against its own box, every section title against its parent,
                     and every flex row/column that centres its children */
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const TOL = 2;
const SIZES = [[375, 812, true], [390, 844, true], [430, 932, true], [768, 1024, true], [1024, 768, false], [1280, 800, false], [1440, 900, false], [1920, 1080, false], [390, 844, true, '?from=manasa'], [1440, 900, false, '?from=manasa']]; /* the last two: a parents' version */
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
  const one = async ([W, H, mobile, query]) => {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: mobile && W < 700, hasTouch: mobile, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGE ERROR', W, e.message));
    await p.goto(URL + (query || ''));
    await p.waitForSelector('.cover.has-gate', { state: 'attached', timeout: 20000 });
    await p.waitForTimeout(500);
    /* ---- cover */
    const still = await p.addStyleTag({ content: STILL }); await p.waitForTimeout(50);
    const cover = await p.evaluate(() => {
      const C = innerWidth / 2;
      const ctr = s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left + r.width / 2 - C; };
      const ink = s => { const r = document.createRange(); r.selectNodeContents(document.querySelector(s)); const x = [...r.getClientRects()].filter(q => q.width > .5); const el = document.querySelector(s); const ls = parseFloat(getComputedStyle(el).letterSpacing) || 0; return (Math.min(...x.map(q => q.left)) + Math.max(...x.map(q => q.right)) - ls) / 2 - C; };
      if (document.documentElement.hasAttribute('data-opening')) /* phones: the 3D film's card (its fit is stage 5 of the gate) */
        return [['landing anchor (data-hx) vs screen centre', +document.querySelector('.cover').dataset.hx - C], ['painting', ctr('.land__signs')], ['invitation words', ctr('.land__words')], ['card name', ink('.land__words-to')], ['Enter', ctr('.cover__open')]];
      const th = document.querySelector('.land__thread').getBoundingClientRect();
      return [['landing anchor (data-hx) vs screen centre', +document.querySelector('.cover').dataset.hx - C], ['hanging thread', th.left + th.width / 2 - C], ['invitation card', ctr('.land__card')], ['card text', ink('.land__for')], ['families line', ink('.land__pre')], ['names row', (() => { const a = document.querySelector('.land__n:first-of-type').getBoundingClientRect(), b = document.querySelector('.land__n:last-of-type').getBoundingClientRect(), r = document.querySelector('.land__rings').getBoundingClientRect(); return (a.right + b.left) / 2 - C; })()], ['rings', ctr('.land__rings')], ['date', ink('.land__date')], ['Enter button', ctr('.cover__open')], ['"Enter" letters', ink('.cover__tap')], ['film picture', ctr('.gate--hero')]];
    });
    cover.forEach(([el, off]) => add(W, 'cover', el, off));
    await still.evaluate(s => s.remove());
    /* ---- bow on the doors */
    await p.evaluate(() => document.querySelector('.cover__open').click());
    await p.waitForTimeout(1450);
    const doors = await p.evaluate(() => { const r = document.querySelector('.gate--hero').getBoundingClientRect(); return r.left + r.width / 2 - innerWidth / 2; });
    add(W, 'doors', 'film picture on the centre line', doors);
    /* ---- hero */
    await p.waitForFunction(() => document.body.classList.contains('is-open'), null, { timeout: 40000 });
    await p.waitForTimeout(3200);
    const still2 = await p.addStyleTag({ content: STILL }); await p.waitForTimeout(50);
    const hero = await p.evaluate(measurePage, '.hero');
    const heroBox = await p.evaluate(() => ['.hero__text', ...(document.documentElement.classList.contains('wide-film') ? [] : ['.names .amp']) /* laptops: the names stand side by side, so the row is centred, not the ampersand */, '.hero .cue', '.names'].map(s => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); return [s + ' box', r.left + r.width / 2 - innerWidth / 2]; }));
    hero.forEach(x => add(W, 'hero', x.el, x.off)); heroBox.forEach(([el, off]) => add(W, 'hero', el + ' vs screen', off));
    await still2.evaluate(s => s.remove());
    /* 2026-12-17: the poem crawl is gone (one entry film, then the painting), so there is no 'verse' stage any more */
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
    /* the real us (2026-12-25): the slider's picture and its dots on the centre of the painting's place */
    await p.evaluate(() => document.querySelector('.flip').click()); await p.waitForTimeout(150);
    (await p.evaluate(() => { const c = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }, F = c(document.querySelector('.together__frame')), d = [...document.querySelectorAll('.us__dots button')];
      if (d.length < 2) return [['slider dots missing', 999]];
      return [['.us__win vs painting frame', c(document.querySelector('.us__win')) - F], ['.us__dots vs painting frame', (c(d[0]) + c(d[d.length - 1])) / 2 - F]]; })).forEach(([e, o]) => add(W, 'page', e, o));
    await p.evaluate(() => document.querySelector('.flip').click());
    /* registry and photos (2026-12-22): the slider on the screen centre, its thumb under the chosen name, and the card in view on the screen centre, before and after sliding */
    for (const tab of [1, 0]) {
      (await p.evaluate(() => { const c = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }, C = innerWidth / 2;
        const sw = document.querySelector('.keep__switch'), sel = sw.querySelector('[aria-selected="true"]');
        return [['.keep__switch vs screen', c(sw) - C], ['.keep__thumb vs chosen name', c(sw.querySelector('.keep__thumb')) - c(sel)], ['card in view vs screen', c(document.querySelector('.keep__p.is-on .photos__card')) - C]]; })).forEach(([e, o]) => add(W, 'page', e, o));
      await p.evaluate(i => document.querySelectorAll('[data-keep-tab]')[i].click(), tab);
      await p.waitForTimeout(900);
    }
    /* the venue note at the close (2026-12-16): the little arch (phones), the line and the directions link on the screen centre */
    (await p.evaluate(() => { const o = [], c = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2 - innerWidth / 2; };
      const a = document.querySelector('.fig--venue'), n = document.querySelector('.venue'); if (!n || n.hidden) return o;
      if (a && a.offsetWidth) o.push(['.fig--venue arch vs screen', c(a)]);
      const l = document.querySelector('.venue__lead'), m = document.querySelector('.venue__map');
      if (l) { const g = document.createRange(); g.selectNodeContents(l); const q = [...g.getClientRects()].filter(x => x.width > .5); o.push(['.venue__lead letters vs screen', (Math.min(...q.map(x => x.left)) + Math.max(...q.map(x => x.right))) / 2 - innerWidth / 2]); }
      if (m) o.push(['.venue__map vs screen', c(m)]);
      return o; })).forEach(([e, o]) => add(W, 'page', e, o));
    /* the reply card after answering yes (2026-12-21): the seal, the thanks line and the 'save every date' calendar button on the card's centre */
    await p.route(/script\.google\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }));
    await p.evaluate(() => { const f = document.querySelector('.reply form'); if (f.gname) f.gname.value = 'Test'; f.querySelectorAll('.rq').forEach(r => { r.querySelector('input[value="yes"]').checked = true; }); f.requestSubmit(); });
    await p.waitForFunction(() => !document.querySelector('.reply__done').hidden, null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(1500);
    (await p.evaluate(() => { const o = [], c = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2 - (document.querySelector('.reply__done').getBoundingClientRect().left + document.querySelector('.reply__done').getBoundingClientRect().width / 2); };
      const d = document.querySelector('.reply__done'); if (d.hidden) return [['reply done state never appeared', 999]];
      const cal = document.querySelector('[data-done-cal] button'); if (!cal) return [['calendar button missing after a yes', 999]];
      o.push(['.reply__cal button vs card', c(cal)]); o.push(['.reply__done .seal vs card', c(d.querySelector('.seal'))]); return o; })).forEach(([e, o]) => add(W, 'page', e, o));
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
  console.log('width  ' + ['cover', 'doors', 'hero', 'page'].map(s => s.padStart(14)).join(''));
  for (const [W] of SIZES) console.log(String(W).padStart(5) + '  ' + ['cover', 'doors', 'hero', 'page'].map(s => { const r = rows.filter(x => x.w === W && x.stage === s); const m = r.reduce((a, x) => Math.abs(x.off) > Math.abs(a) ? x.off : a, 0); return (fmt(m) + 'px/' + r.length).padStart(14); }).join(''));
  if (process.argv.includes('--all')) { console.log('\nALL CHECKS'); for (const r of rows) console.log(String(r.w).padStart(5), r.stage.padEnd(6), fmt(r.off).padStart(7), r.bad ? 'FAIL' : ' ok ', r.el); }
  console.log(fails ? '\nFAIL: ' + fails + ' checks over ' + TOL + 'px' : '\nPASS: every check within ' + TOL + 'px');
  process.exit(fails ? 1 : 0);
})();
