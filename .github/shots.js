const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, decodeURI(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } }).listen(0), home = 'http://localhost:' + srv.address().port;
  const b = await chromium.launch(), out = (n, d) => console.log('PIC ' + n + ' ' + d), all = ['haldi', 'puja', 'sangeet', 'wedding'];
  const p = await b.newPage(); await p.goto(home + '/create/'); await p.waitForFunction(() => window.Share);
  const E = ['puja', 'sangeet', 'wedding'], J = lang => ({ general: true, from: 'both', lang, host: 'both', name: '', events: E });
  for (const [n, g] of Object.entries({ 'joint-en': J('en'), 'joint-te': J('te'), 'joint-hi': J('hi-en') }))
    out(n, await p.evaluate(async ([g, k]) => { const P = await Share.pages(g, 'https://example.com/'), c = document.createElement('canvas'); c.width = 620; c.height = Math.round(620 * P[k].c.height / P[k].c.width); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(P[k].c, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85).split(',')[1]; }, [g, 1]));
  for (const l of ['en', 'te', 'hi-en']) console.log('MSG ' + l + ' ' + JSON.stringify(await p.evaluate(g => Share.message(g, 'LINK'), J(l))));
  { const c = await b.newContext({ viewport: { width: 390, height: 844 } }), q = await c.newPage(); await c.route(u => u.origin !== home, r => /script\.google/.test(r.request().url()) ? r.fulfill({ contentType: 'application/json', body: '{"ok":true,"guests":[]}' }) : r.abort());
    await q.addInitScript(() => sessionStorage.setItem('wed-key', 'test')); await q.goto(home + '/create/'); await q.waitForSelector('[data-general]'); await q.waitForTimeout(2500); await q.locator('.general').scrollIntoViewIfNeeded(); await q.waitForTimeout(500);
    out('creator-pick', (await q.screenshot({ type: 'jpeg', quality: 80 })).toString('base64')); await q.click('[data-general=both]'); await q.waitForTimeout(3500); out('creator-joint', (await q.screenshot({ type: 'jpeg', quality: 80, fullPage: true })).toString('base64')); await c.close(); }
  for (const [n, w, u] of [['site-joint-phone', 390, '/both/?lang=en'], ['site-joint-te', 390, '/both/?lang=te'], ['site-joint-laptop', 1440, '/both/?lang=hi-en']]) {
    const q = await b.newPage({ viewport: { width: w, height: 850 } }); await q.goto(home + u); await q.click('.cover__open'); await q.waitForFunction(() => document.body.classList.contains('is-open'), null, { timeout: 60000 }); await q.waitForTimeout(1500);
    await q.evaluate(() => document.querySelector('.host__card').scrollIntoView({ block: 'center' })); await q.waitForTimeout(3500);
    out(n, (await q.locator('.host__card').screenshot({ type: 'jpeg', quality: 80 })).toString('base64')); await q.close();
  }
  await b.close(); srv.close();
})();
