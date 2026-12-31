/* A link must not affect the invite (2026-12-31, Sridhar). Every link a guest can tap opens beside the page, which stays where it was; coming back does not reload it (even with a newer release out) or turn the last section's card.  node tests/links.js */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let released = Date.now() - 1e7, bad = 0;
const s = http.createServer((q, r) => { let p = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(p)] || 'x/y', 'last-modified': new Date(released).toUTCString() }); r.end(q.method === 'HEAD' ? '' : fs.readFileSync(p)); });
s.listen(0, async () => {
  const b = await chromium.launch(), here = 'http://localhost:' + s.address().port + '/';
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    released = Date.now() - 1e7;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900, reducedMotion: 'reduce' });
    await ctx.route(u => !u.href.startsWith(here) && !u.href.startsWith('blob:'), r => r.fulfill({ contentType: 'text/html', body: 'elsewhere' }));
    const p = await ctx.newPage(); await p.goto(here + '?day=2027-02-21'); /* the wedding day, so the Today card's map shows too */
    await p.click('.cover__open'); await p.waitForSelector('body.is-open');
    const state = () => p.evaluate(() => [Math.round(scrollY), location.pathname, document.body.classList.contains('is-open'), window.mark, document.querySelector('[data-keep-tab][aria-selected="true"]').dataset.keepTab].join('|'));
    await p.evaluate(() => window.mark = 1);
    const links = await p.$$('a[href]:not([href^="#"])'); let n = 0; const out = [];
    for (const a of links) {
      const tab = await a.evaluate(e => { const x = e.closest('[data-keep-panel]'); return x && x.dataset.keepPanel; });
      if (tab) { await p.evaluate(t => document.querySelector('[data-keep-tab="' + t + '"]').click(), tab); await p.waitForTimeout(700); }
      if (!await a.isVisible()) continue;
      await a.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(150);
      const was = await state(), pop = ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null);
      await a.evaluate(e => e.click()); const q = await pop; if (q) await q.close(); await p.waitForTimeout(150); n++;
      const now = await state(); if (!q || now !== was) out.push((await a.evaluate(e => e.href)).slice(0, 60) + (q ? ' moved ' + was + ' -> ' + now : ' took the page itself'));
    }
    /* back in an in-app browser, with a newer release out: the page is handed back as it was */
    released = Date.now(); const was = await state();
    await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await p.waitForTimeout(1500);
    const now = await state(), ok = n >= 4 && !out.length && now === was; if (!ok) bad++;
    console.log(w + 'x' + h + ' | ' + n + ' links opened beside the page | back after a release: ' + (now === was ? 'as left' : was + ' -> ' + now) + ' | ' + (ok ? 'PASS' : 'FAIL'));
    out.forEach(x => console.log('   ' + x)); await ctx.close();
  }
  console.log(bad ? 'LINKS: FAILED' : 'LINKS: PASSED'); await b.close(); s.close(); process.exitCode = bad ? 1 : 0;
});
