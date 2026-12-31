/* Enter is on the part of the screen that can be seen (2026-12-31: none showed on a guest's S24 Ultra). A browser's bars hide the foot of the closed card, which is drawn for the screen with the bars away.
   Chromium cannot show bars, so the screen is made shorter and the card is held at its bars-away height, which is what a phone does. Enter must be whole, clear of the edge, clear of the invitation, and it must open.   node tests/visible.js [shots] */
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html'), OUT = path.resolve(__dirname, 'out-visible');
let bad = 0;
/* [what, width, screen with bars away, pixels the bars hide] */
const C = [['S24 Ultra, Chrome', 384, 824, 80], ['S24 Ultra, Samsung Internet', 384, 832, 124], ['S24 Ultra, both bars and large', 412, 891, 160], ['small Android, both bars', 360, 740, 120], ['iPhone, bars away', 402, 753, 0], ['phone sideways, bar showing', 844, 390, 56], ['laptop', 1440, 789, 0]];
(async () => {
  const b = await chromium.launch(); if (process.argv[2] === 'shots') fs.mkdirSync(OUT, { recursive: true });
  for (const [what, W, full, hide] of C) for (const lang of [null, 'te']) {
    const H = full - hide, m = W < 900;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: m, hasTouch: m }); await ctx.route(/script\.google/, r => r.abort());
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    if (lang) await p.addInitScript(v => localStorage.setItem('guest:gate', v), JSON.stringify({ events: ['wedding'], max: 2, name: 'Venkata Subrahmanyam garu', native: 'వెంకట సుబ్రహ్మణ్యం', lang: 'te', family: true }));
    await p.addInitScript(h => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `.cover, .land { height: ${h}px !important; }`; document.head.appendChild(s); }), full);
    await p.goto(URL + '?intro=3d-light' + (lang ? '&g=gate' : ''));
    await p.waitForSelector('.cover.has-gate', { state: 'attached', timeout: 20000 }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1600);
    const r = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), e = q('.cover__open'), w = q('.land__words'), seal = q('.land__hang').top;
      const hit = document.elementFromPoint(e.left + e.width / 2, e.bottom - 3);
      return { under: innerHeight - e.bottom, gap: e.top - w.bottom, above: w.top - seal, tap: !!(hit && hit.closest('.cover__open')) }; });
    if (process.argv[2] === 'shots') await p.screenshot({ path: path.join(OUT, `${what.replace(/\W+/g, '-')}-${lang || 'en'}.png`) });
    const ok = r.under >= 12 && r.gap >= 8 && r.above >= 0 && r.tap && !errs.length; if (!ok) bad++;
    console.log(`${(what + (lang ? ', long Telugu name' : '')).padEnd(50)} ${W}x${H} | Enter ${r.under.toFixed(0)}px above the edge | words ${r.above.toFixed(0)}px below the seal, ${r.gap.toFixed(0)}px above Enter | tappable ${r.tap ? 'yes' : 'NO'}  ${ok ? 'PASS' : 'FAIL ' + errs.join('; ')}`);
    await ctx.close();
  }
  await b.close(); console.log(bad ? 'ENTER ON SCREEN: ' + bad + ' FAILED' : 'ENTER ON SCREEN: ALL PASSED'); process.exit(bad ? 1 : 0);
})();
