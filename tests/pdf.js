/* The PDF invite (js/share.js) in every language and version: writes each page to tests/out/pdf/ to look at, and fails if a page has words or links outside the card's gold line,
   if a PDF does not have its four pages, or if the words still ask "your family" (Sridhar, 2026-12-26). By hand, after any change to js/share.js or assets/art/pdf-*:  node tests/pdf.js */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'out', 'pdf'); fs.mkdirSync(out, { recursive: true });
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const all = ['haldi', 'puja', 'sangeet', 'wedding'], V = {};
const native = { te: 'లక్ష్మి', 'te-en': 'రవి', 'hi-en': 'अर्जुन और प्रिया', en: '' };
for (const lang of Object.keys(native)) for (const host of ['', 'manasa', 'sridhar']) {
  V[lang + (host && '_' + host)] = { lang, host, name: 'Ravi', native: native[lang], family: lang !== 'en', side: host === 'manasa' ? 'bride' : 'groom', events: all };
  V['general_' + lang + (host && '_' + host)] = { general: true, lang, host, name: '', events: [] };
}
V.one_en = { lang: 'en', name: 'Sam', events: ['wedding'], side: 'groom' }; V.one_te = { lang: 'te', name: 'L', native: 'లక్ష్మి', events: ['haldi'], side: 'bride', host: 'manasa' };
V.two_hi = { lang: 'hi-en', name: 'Priya', native: 'प्रिया', family: true, events: ['sangeet', 'wedding'], side: 'groom', host: 'sridhar' }; V.three_en = { lang: 'en', name: 'Sam', events: all.slice(1), side: 'groom' };
V.long_en = { lang: 'en', name: 'Venkata Satyanarayana Murthy Chakravarthula', family: true, events: all, side: 'bride', host: 'manasa' };
V.long_te = { lang: 'te', name: 'V', native: 'వెంకట సత్యనారాయణ మూర్తి చక్రవర్తుల', family: true, events: all, side: 'groom', host: 'sridhar' };
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, decodeURI(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } }).listen(0);
  const b = await chromium.launch(), p = await b.newPage(); let bad = 0;
  await p.addInitScript(() => { /* note where every line of words lands, in page units */
    const f = CanvasRenderingContext2D.prototype.fillText; window.words = [];
    CanvasRenderingContext2D.prototype.fillText = function (s, x, y) { const m = this.measureText(s), t = this.getTransform(); window.words.push([s, (x - m.actualBoundingBoxLeft) * t.a / 1.5, (x + m.actualBoundingBoxRight) * t.a / 1.5, (y - m.actualBoundingBoxAscent) * t.d / 1.5, (y + m.actualBoundingBoxDescent) * t.d / 1.5]); return f.apply(this, arguments); };
  });
  await p.goto('http://localhost:' + srv.address().port + '/create/'); await p.waitForFunction(() => window.Share);
  for (const k in V) {
    const r = await p.evaluate(async g => {
      const link = WED.site + '?g=ravi-k3x9'; window.words = [];
      const P = await Share.pages(g, link), words = window.words, pdf = await (await Share.pdf(g, link)).text();
      return { words, count: (pdf.match(/\/Type \/Page /g) || []).length, msg: Share.message(g, link), boxes: P.flatMap(q => q.links.map(l => l.box)), im: P.map(q => q.c.toDataURL('image/jpeg', .9).split(',')[1]) };
    }, V[k]);
    r.im.forEach((d, i) => fs.writeFileSync(`${out}/${k}-${i + 1}.jpg`, Buffer.from(d, 'base64')));
    const err = r.words.filter(w => w[1] < 85 || w[2] > 1155 || w[3] < 85 || w[4] > 1669).map(w => w[0]);
    if (r.count !== 4) err.push(r.count + ' pages'); if (r.boxes.some(q => q[0] < 57 || q[0] + q[2] > 1183 || q[1] + q[3] > 1697)) err.push('a link is off the card');
    if (/your family|సకుటుంబ|सपरिवार/.test(r.msg + r.words.map(w => w[0]).join(' '))) err.push('"your family"');
    /* 2026-12-28 (Sridhar): Telugu + English is the English invite with Telugu blessings, titles, శ్రీ and శ్రీమతి; dates, times and places in English only, and nothing said twice */
    if (V[k].lang === 'te-en') {
      const all = r.msg + ' ' + r.words.map(w => w[0]).join(' ');
      if (!/శుభ వివాహం/.test(all) || !/వేడుకలు/.test(all) || !/శ్రీమతి/.test(all)) err.push('its Telugu is missing');
      if (/\b(Sri|Smt) |The celebrations|Your presence|ఫిబ్రవరి|గంటలకు|సికింద్రాబాద్/.test(all)) err.push('a line in the wrong language, or said twice');
    } else if (V[k].lang === 'en' && /[\u0C00-\u0C7F]/.test(r.msg + r.words.map(w => w[0]).join(' '))) err.push('Telugu on an English invite');
    console.log((err.length ? 'FAIL ' : 'ok   ') + k + (err.length ? ': ' + err.join(' | ') : '')); bad += err.length;
  }
  await b.close(); srv.close(); console.log(bad ? 'PDF CHECK FAILED' : 'PDF CHECK PASSED: ' + Object.keys(V).length + ' versions, pages in tests/out/pdf'); process.exit(bad ? 1 : 0);
})();
