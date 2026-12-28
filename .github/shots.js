// real browser: the Telugu + English invite made by the site itself, on good, slow and missing letters
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.json': 'application/json' };
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURI(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
  const home = 'http://localhost:' + srv.address().port, b = await chromium.launch(); let bad = 0; const ok = (c, w) => { console.log((c ? 'ok    ' : 'FAIL  ') + w); if (!c) bad++; };
  const mk = async font => { const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await c.route(u => u.origin !== home, r => r.abort()); if (font) await c.route(/telugu-telugu|krushna/, font); await p.addInitScript(() => sessionStorage.setItem('wed-key', 'test')); await p.goto(home + '/create/'); await p.waitForFunction(() => window.Share); return p; };
  const G = { lang: 'te-en', host: 'sridhar', side: 'groom', name: 'లక్ష్మి', native: '', family: true, events: ['haldi', 'puja', 'sangeet', 'wedding'] };
  const draw = (p, g) => p.evaluate(async g => { const P = await Share.pages(g, 'https://x/?g=a-1'), W = 420, H = 594, c = document.createElement('canvas'); c.width = W * 4; c.height = H; const x = c.getContext('2d'); P.forEach((q, i) => x.drawImage(q.c, i * W, 0, W, H)); return c.toDataURL('image/jpeg', .8).split(',')[1]; }, g);
  let p = await mk(); const good = await draw(p, G); console.log('SHOT pages ' + good);
  /* the picture and a video frame, from the page's own buttons */
  const pic = await p.evaluate(async () => { document.querySelector('[data-form="one"] input[name=lang][value="te-en"]').click(); document.querySelector('[data-general="both"]').click(); await new Promise(r => setTimeout(r, 1500));
    const src = document.querySelector('[data-preview]'), c = document.createElement('canvas'); c.width = 1080; c.height = 675; const x = c.getContext('2d'); x.drawImage(src, 0, 0, 540, 675);
    let film; const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) film = this.href; else click.call(this); }; Object.defineProperty(navigator, 'canShare', { value: undefined });
    document.querySelector('[data-dl-video]').click(); for (let i = 0; i < 200 && !film; i++) await new Promise(r => setTimeout(r, 150));
    if (film) { const v = document.createElement('video'); v.muted = true; v.src = film; await new Promise(r => { v.onloadeddata = r; v.onerror = r; }); v.currentTime = 6.2; await new Promise(r => { v.onseeked = r; setTimeout(r, 4000); }); x.drawImage(v, 540, 0, 540, 675); }
    return { film: !!film, d: c.toDataURL('image/jpeg', .8).split(',')[1] }; });
  ok(pic.film, 'a video is made'); console.log('SHOT picture ' + pic.d); ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
  p = await mk(async r => { await new Promise(k => setTimeout(k, 4000)); r.continue(); }); ok(await draw(p, G) === good, 'letters that come 4 s late: the same PDF, to the pixel');
  p = await mk(r => r.abort()); const lost = await draw(p, G).then(() => 'drawn', e => 'refused'); console.log('note  letters that never come: the PDF is ' + lost);
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
