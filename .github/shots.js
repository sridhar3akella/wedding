/* branch only: pictures and colour samples of one copy of the site, printed into the log */
const { chromium } = require(process.cwd() + '/node_modules/playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(process.argv[2]), tag = process.argv[3], part = process.argv[4];
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
const send = (n, b) => { const s = b.toString('base64'); for (let i = 0; i < s.length; i += 6000) fs.appendFileSync('/tmp/pics.txt', '@@' + tag + '-' + n + '@' + s.slice(i, i + 6000) + '\n'); };
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, decodeURI(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; try { let b = fs.readFileSync(f); if (f.endsWith('js/create.js')) b = Buffer.from(b.toString().replace('function cardBlob(g) {', 'window.__card = function (g) { return cardBlob(g); };\n  function cardBlob(g) {')); r.writeHead(200, { 'content-type': type[path.extname(f)] || 'application/octet-stream', 'content-length': b.length }); r.end(q.method === 'HEAD' ? '' : b); } catch (e) { r.writeHead(404); r.end(); } }).listen(0);
  const base = 'http://localhost:' + srv.address().port + '/' + (process.argv[5] || ''), b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const jpg = (p, o) => p.screenshot(Object.assign({ type: 'jpeg', quality: 86 }, o));
  const open = async (w, h, q) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('requestfailed', r => /script.google|blob:/.test(r.url()) || console.log('REQFAIL ' + r.url())); p.on('response', r => r.status() > 399 && console.log('MISSING ' + r.url())); p.on('pageerror', e => console.log('PAGEERROR ' + tag + ' ' + e.message)); await p.goto(base + q); await p.waitForFunction(() => !document.documentElement.classList.contains('card-wait')); await p.waitForTimeout(2500); return p; };
  if (part === 'film') for (const [w, h] of [[390, 844], [1440, 900]]) for (const lamp of [0, 1]) for (const skip of [0, 1]) {
    if (lamp && skip) continue; const name = `${w}-${lamp ? 'evening' : 'day'}${skip ? '-skip' : ''}`, p = await open(w, h, '?intro=3d-light&lamp=' + lamp);
    await p.click('.cover__open');
    if (skip) { await p.waitForFunction(() => document.querySelector('.skip').classList.contains('is-on'), null, { timeout: 40000 }); await p.evaluate(() => document.querySelector('.skip').click()); }
    else await p.waitForFunction(() => document.querySelector('.gate').currentTime > 15.9, null, { timeout: 60000 });
    const t0 = Date.now(); let k = 0, end = 0;
    while (Date.now() - t0 < 20000 && (!end || Date.now() - end < 2500)) {
      const s = await p.evaluate(() => { const g = document.querySelector('.gate'), c = getComputedStyle, t = document.querySelector('.hero__tint'), d = document.querySelector('.doves__src'); return { t: g.currentTime.toFixed(2), gate: (+c(g).opacity).toFixed(2), tint: t ? (+c(t).opacity).toFixed(3) : '-', dove: d ? d.currentTime.toFixed(2) : '-', open: document.body.classList.contains('is-open') }; });
      if (s.open && !end) end = Date.now();
      const strip = await p.screenshot({ clip: { x: w - 6, y: h * .30, width: 4, height: 4 } });
      console.log('##' + tag + '|' + name + '|' + k + '|' + JSON.stringify(s) + '|' + strip.toString('base64'));
      if (k % 12 === 0) send(`${name}-f${String(k).padStart(2, '0')}-t${s.t}.jpg`, await jpg(p, { quality: 60 }));
      k++;
    }
    await p.waitForTimeout(3500); send(`${name}-hero.jpg`, await jpg(p));
    if (!skip) {
      const max = await p.evaluate(() => document.documentElement.scrollHeight);
      if (lamp) for (const f of [.5, 1, 1.5]) { await p.evaluate(y => scrollTo(0, y), h * f); await p.waitForTimeout(1800); send(`${name}-down${f}.jpg`, await jpg(p)); }
      for (const [n, sel] of [['invite', '.host'], ['days', '.days'], ['reply', '#rsvp'], ['keep', '.keep'], ['piano', '.piano']]) { await p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'start', behavior: 'instant' }); }, sel); await p.waitForTimeout(2200); send(`${name}-${n}.jpg`, await jpg(p)); }
      console.log('INFO ' + tag + ' ' + name + ' page height ' + max);
    }
    await p.close();
  }
  if (part === 'made') {
    for (const [w, h] of [[390, 844], [1440, 900]]) { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.goto(base + 'create/'); await p.waitForFunction(() => window.Share); await p.waitForTimeout(1500); send(`creator-lock-${w}.jpg`, await jpg(p)); await p.evaluate(() => { document.querySelector('[data-view="lock"]').hidden = true; document.querySelector('[data-view="app"]').hidden = false; }); await p.waitForTimeout(600); send(`creator-${w}.jpg`, await jpg(p));
      if (w === 390) { const im = await p.evaluate(async () => { const g = { lang: 'te-en', name: 'Ravi', native: 'రవి', family: true, side: 'groom', events: ['haldi', 'puja', 'sangeet', 'wedding'] }; return (await Share.pages(g, WED.site + '?g=ravi-k3x9')).map(q => q.c.toDataURL('image/png').length && (() => { const c = document.createElement('canvas'); c.width = 620; c.height = 877; c.getContext('2d').drawImage(q.c, 0, 0, 620, 877); return c.toDataURL('image/jpeg', .9).split(',')[1]; })()); }); const cd = await p.evaluate(async () => { const b = await window.__card({ lang: 'en', name: 'Ravi', family: true, side: 'groom', events: [] }), i = await createImageBitmap(b), c = document.createElement('canvas'); c.width = 540; c.height = 675; c.getContext('2d').drawImage(i, 0, 0, 540, 675); return c.toDataURL('image/jpeg', .9).split(',')[1]; }); send('card.jpg', Buffer.from(cd, 'base64')); im.forEach((d, i) => send(`pdf-${i + 1}.jpg`, Buffer.from(d, 'base64'))); }
      await p.close(); }
  }
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
