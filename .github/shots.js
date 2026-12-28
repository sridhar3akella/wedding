const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, decodeURI(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } }).listen(0), home = 'http://localhost:' + srv.address().port;
  const b = await chromium.launch(), out = (n, d) => console.log('PIC ' + n + ' ' + d), all = ['haldi', 'puja', 'sangeet', 'wedding'];
  const p = await b.newPage(); await p.goto(home + '/create/'); await p.waitForFunction(() => window.Share);
  for (const [n, g] of Object.entries({
    'general-en-sridhar': { general: true, lang: 'en', host: 'sridhar', name: '', events: [] }, 'general-en-manasa': { general: true, lang: 'en', host: 'manasa', name: '', events: [] },
    'general-te-sridhar': { general: true, lang: 'te-en', host: 'sridhar', name: '', events: [] }, 'general-hi-manasa': { general: true, lang: 'hi-en', host: 'manasa', name: '', events: [] },
    'named-sridhar': { lang: 'en', host: 'sridhar', name: 'Lakshmi', family: true, side: 'groom', events: all }, 'named-manasa': { lang: 'en', host: 'manasa', name: 'Anjali', side: 'bride', events: all } }))
    out(n, await p.evaluate(async g => { const P = await Share.pages(g, 'https://example.com/'), c = document.createElement('canvas'); c.width = 620; c.height = Math.round(620 * P[1].c.height / P[1].c.width); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(P[1].c, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85).split(',')[1]; }, g));
  for (const [n, w, u] of [['site-phone-general', 390, '/?lang=en'], ['site-phone-te', 390, '/?lang=te'], ['site-laptop-manasa', 1440, '/?lang=en&from=manasa']]) {
    const q = await b.newPage({ viewport: { width: w, height: 850 } }); await q.goto(home + u); await q.click('.cover__open'); await q.waitForFunction(() => document.body.classList.contains('is-open'), null, { timeout: 60000 }); await q.waitForTimeout(1500);
    await q.evaluate(() => document.querySelector('.host__card').scrollIntoView({ block: 'center' })); await q.waitForTimeout(3500);
    out(n, (await q.locator('.host__card').screenshot({ type: 'jpeg', quality: 80 })).toString('base64')); await q.close();
  }
  await b.close(); srv.close();
})();
