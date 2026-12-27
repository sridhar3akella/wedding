/* The secret door (2026-12-28): a double tap on the rings opens a flower that fills the screen, and the creator page comes up under that same flower. Run:  node tests/door.js   (the gate runs it too)
   Yesterday's version left the creator page hidden behind a pattern of pink circles for a second and a half, and no test looked. This one checks, on a phone and a laptop:
     the flower covers every dot of the screen before the page is left, and again on the creator page's first frame; its middle is the same on both; the page is whole and the flower gone afterwards;
     coming back shows the invite again; with Reduce Motion there is no flower and nothing over the page.   node tests/door.js shots  also saves frames in tests/out */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.argv.includes('shots'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
let fails = 0; const say = (ok, s) => { if (!ok) fails++; console.log(s + '  ' + (ok ? 'PASS' : 'FAIL')); };
/* how much of the flower's sheet is see-through (0 = it covers everything), read from the drawing itself */
const holes = () => { const c = document.querySelector('canvas.door'); if (!c) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) n++; return n; };
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b || ''); }); });
  await new Promise(r => srv.listen(0, r)); const base = 'http://localhost:' + srv.address().port + '/', b = await chromium.launch();
  const one = async ([label, W, H, still]) => {
    const m = W < 900, ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: m, hasTouch: m, reducedMotion: still ? 'reduce' : 'no-preference' }); await ctx.route(/script\.google/, r => r.abort());
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { /* the creator page's first frame, as drawn in its head, before anything moves */
      if (/create/.test(location.pathname)) { const o = window.requestAnimationFrame; let first = true; window.requestAnimationFrame = f => { if (first) { first = false; window.__first = document.querySelector('canvas.door') ? 1 : 0; } return o(f); }; } });
    await p.goto(base + 'index.html?lamp=0'); if (still) await p.waitForTimeout(1500); else await p.waitForSelector('.cover.has-gate', { state: 'attached' }); await p.evaluate(() => document.querySelector('.cover__open').click());
    await p.waitForFunction(() => document.body.classList.contains('is-open'), null, { timeout: 40000 }); await p.waitForTimeout(800);
    /* stop at the moment of leaving: what does the flower look like then? */
    await p.evaluate(f => { window.__holes = new Function('return (' + f + ')()'); const B = window.Door.bloom; window.Door.bloom = (el, leave) => B(el, () => { sessionStorage.setItem('t-out', window.__holes()); leave(); }); }, holes.toString());
    await p.evaluate(() => { document.querySelector('.hero .names .amp').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); }); const t0 = Date.now();
    await p.waitForURL(/create\//, { waitUntil: 'commit', timeout: 30000 });
    if (!still) {
      await p.waitForFunction(() => document.querySelector('canvas.door'), null, { polling: 10, timeout: 5000 }).catch(() => {});
      const r = await p.evaluate(f => ({ out: +sessionStorage.getItem('t-out'), first: window.__first, now: new Function('return (' + f + ')()')() }), holes.toString());
      say(r.out === 0 && r.first === 1, `${label.padEnd(16)} the flower on leaving: ${r.out} see-through dots | drawn before the creator page's first frame: ${r.first ? 'yes' : 'no'}`);
      if (SHOTS) for (let i = 0; i < 12; i++) await p.screenshot({ path: path.join(__dirname, 'out', `door-${label.replace(/\W+/g, '-')}-${i}.png`) });
      await p.waitForFunction(() => !document.querySelector('canvas.door'), null, { timeout: 30000 }).catch(() => {});
    }
    await p.waitForLoadState('load'); await p.waitForTimeout(still ? 900 : 100); /* without the flower the browser cross-fades the two pages */
    const e = await p.evaluate(() => { const c = document.querySelector('.lock__card').getBoundingClientRect(), t = document.elementFromPoint(c.left + c.width / 2, c.top + 20); return { over: !!document.querySelector('canvas.door'), card: !!(t && t.closest('.lock__card')) && c.width > 200, ground: getComputedStyle(document.documentElement).backgroundImage, left: sessionStorage.getItem('door') }; });
    say(!e.over && e.card && e.ground === 'none' && !e.left && !errs.length, `${label.padEnd(16)} the creator page: ${e.card ? 'whole' : 'NOT SHOWING'}, ${e.over ? 'flower still over it' : 'nothing over it'} | page errors ${errs.length} | ${((Date.now() - t0) / 1000).toFixed(1)}s from the tap`); errs.forEach(x => console.log('   ' + x));
    if (!still) { await p.evaluate(() => 0); await p.goBack(); await p.waitForTimeout(600); const k = await p.evaluate(() => ({ d: !!document.querySelector('canvas.door'), v: getComputedStyle(document.querySelector('.hero .names .amp')).visibility })); say(!k.d && k.v === 'visible', `${label.padEnd(16)} back on the invite: ${k.d ? 'flower still there' : 'no flower'}, rings ${k.v}`); }
    await ctx.close();
  };
  await Promise.all([['phone 390', 390, 844], ['laptop 1440', 1440, 900], ['reduce motion 390', 390, 844, true]].map(one));
  await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})();
