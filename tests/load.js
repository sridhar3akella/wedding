/* Does the 3D film always load, start fast and play without a pause? A phone (402x753) and a laptop (1440x789) on lines of different speed, one that breaks, one that goes silent and one where the film is missing.
     node tests/load.js            every case (about two minutes)
     node tests/load.js smooth     one at a time, with dropped frames and the longest gap between frames
     ONLY=silent node tests/load.js   just the cases with that word
     node tests/load.js live       the same against the live site, on this machine's own line
   Chromium only: it proves the loading logic, not iPhone Safari's own video player. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), MODE = process.argv[2] || 'all', LIVE = 'https://sridhar3akella.github.io/wedding/';
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
/* o.mbps: speed of the whole line, shared by everything on it. o.cut: the first film download breaks off after this share. o.hush: the first one goes silent there. o.gone: no film at all. o.late: the page's script comes this many ms late, so Enter is tapped before it is there */
function serve(o) {
  let free = 0, films = 0, asked = [];
  const srv = http.createServer((q, r) => {
    let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
    const film = p.endsWith('.mp4'); if (film) asked.push(path.basename(p));
    if (!fs.existsSync(p) || (film && o.gone)) { r.writeHead(404); return r.end(); }
    let b = fs.readFileSync(p), st = 200; const all = b.length, h = { 'content-type': TYPE[path.extname(p)] || 'application/octet-stream', 'accept-ranges': 'bytes', 'last-modified': 'Thu, 24 Dec 2026 00:00:00 GMT' }, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
    if (m) { const a = +m[1], z = m[2] ? +m[2] : all - 1; b = b.subarray(a, z + 1); st = 206; h['content-range'] = `bytes ${a}-${z}/${all}`; }
    h['content-length'] = b.length; const first = film && films++ === 0, end = first && (o.cut || o.hush) ? Math.floor(b.length * (o.cut || o.hush)) : b.length; let i = 0;
    setTimeout(() => { r.writeHead(st, h); (function send() {
      if (r.destroyed) return; if (i >= end) { if (end === b.length) r.end(); else if (o.cut) r.destroy(); return; }
      const c = b.subarray(i, i = Math.min(end, i + 32768)), now = Date.now(); free = Math.max(free, now) + c.length * 8 / o.mbps / 1000; r.write(c); setTimeout(send, Math.max(0, free - now)); })(); }, o.late && p.endsWith('site.min.js') ? o.late : o.wait || 40);
  });
  return new Promise(ok => srv.listen(0, () => ok({ url: `http://localhost:${srv.address().port}/`, asked, close: () => { srv.closeAllConnections(); srv.close(); } })));
}
const CASES = [
  ['wifi 100 Mbps', { mbps: 100 }], ['4G 30 Mbps', { mbps: 30 }], ['4G 12 Mbps', { mbps: 12 }], ['weak 4G 5 Mbps', { mbps: 5, wait: 90 }], ['3G 2 Mbps', { mbps: 2, wait: 150 }],
  ['laptop 100 Mbps', { mbps: 100, size: [1440, 789] }], ['laptop 12 Mbps', { mbps: 12, size: [1440, 789] }], ['laptop 5 Mbps', { mbps: 5, wait: 90, size: [1440, 789] }],
  ['tapped at once, 12 Mbps', { mbps: 12, tap: 0 }], ['tapped before the script', { mbps: 100, tap: 0, late: 1500 }], ['line breaks off at 40%', { mbps: 30, cut: .4 }], ['line goes silent at 40%', { mbps: 30, hush: .4 }], ['sharpest size', { mbps: 100, q: '?intro=3d' }], ['sharpest, tall phone', { mbps: 100, q: '?intro=3d', size: [430, 932] }], ['phone pauses it (a call)', { mbps: 100, pause: 1 }], ['film missing', { mbps: 100, gone: 1, noFilm: 1 }]];
async function run(b, name, o) {
  const s = MODE === 'live' ? { url: LIVE, asked: [], close() {} } : await serve(o), c = await b.newContext({ viewport: { width: (o.size || [402])[0], height: (o.size || [0, 753])[1] }, deviceScaleFactor: (o.size || [0])[0] > 900 ? 1 : 2, hasTouch: !((o.size || [0])[0] > 900), isMobile: !((o.size || [0])[0] > 900) }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); if (MODE === 'live') p.on('request', q => { if (/\.mp4/.test(q.url())) s.asked.push(path.basename(q.url())); });
  await p.goto(s.url + (o.q || ''), { waitUntil: 'commit' }); await p.waitForFunction(() => { const e = document.querySelector('.cover__open'); return window.gsap && document.readyState !== 'loading' && e && e.getBoundingClientRect().width > 0; }, null, { timeout: 40000 }); await p.waitForTimeout(o.tap != null ? o.tap : 2500);
  await p.evaluate(() => {
    const v = document.querySelector('.gate'), m = window.__m = { tap: 0, start: 0, waits: 0, gap: 0, over: 0, at: 0, end: 0 };
    document.querySelector('.cover__open').addEventListener('click', () => { m.tap = m.tap || performance.now(); m.c0 = v.currentTime; }, true);
    v.addEventListener('waiting', () => { if (m.start && !v.seeking && v.duration - v.currentTime > .2) m.waits++; });
    let last = 0, ct = 0; (function f(t) { if (m.start && !m.end) { const g = t - last; if (last) { m.gap = Math.max(m.gap, g); if (g > 34) m.over++; } } last = t; if (m.tap && !m.start && v.currentTime > m.c0 + .15) { m.start = performance.now(); last = 0; } if (!v.paused) m.at = v.currentTime; if (!m.end && document.body.classList.contains('is-open')) { m.end = performance.now(); const q = v.getVideoPlaybackQuality(); m.drop = q.droppedVideoFrames; m.total = q.totalVideoFrames; m.film = !!m.start; m.dur = v.duration; m.blob = v.currentSrc.startsWith('blob:'); } requestAnimationFrame(f); })(performance.now()); });
  await p.click('.cover__open', { timeout: 30000 }); let done = true;
  if (o.pause) { await p.waitForFunction(() => document.querySelector('.gate').currentTime > 5, null, { timeout: 30000 }); await p.evaluate(() => document.querySelector('.gate').pause()); } await p.waitForFunction(() => window.__m.end, null, { timeout: 60000 }).catch(() => { done = false; }); await p.waitForTimeout(3500);
  const m = await p.evaluate(() => { const n = document.querySelector('.hero .names').getBoundingClientRect(); return { ...window.__m, names: n.left >= 0 && n.right <= innerWidth + 1 && getComputedStyle(document.querySelector('.hero__text')).visibility !== 'hidden' }; });
  const wait = m.start ? (m.start - m.tap - 150) / 1000 : 0, ran = m.start ? (m.end - m.start) / 1000 : 0, slow = m.start ? ran - (m.dur - m.c0 - .15) : 0;
  const ok = done && !errs.length && m.names && (o.noFilm ? !m.film : m.film && m.waits === 0 && m.at > m.dur - 1.2);
  console.log(`${name.padEnd(26)} ${ok ? 'PASS' : 'FAIL'} | film starts ${m.start ? wait.toFixed(1) + ' s after the tap' : 'never'} | pauses ${m.waits} | ${m.start ? `played to ${m.at.toFixed(1)} of ${m.dur.toFixed(1)} s, ${slow > 0 ? '+' : ''}${slow.toFixed(1)} s | whole film first: ${m.blob ? 'yes' : 'no'}` : 'names after ' + ((m.end - m.tap) / 1000).toFixed(1) + ' s'} | ${MODE === 'smooth' || MODE === 'live' ? `dropped ${m.drop}/${m.total}, longest gap ${m.gap.toFixed(0)} ms, gaps over 34 ms ${m.over} | ` : ''}asked for ${s.asked.map(x => x.replace(/^trial-3d-|\.mp4$/g, '')).join(', ')}${errs.length ? ' | ' + errs.join('; ') : ''}`);
  await c.close(); s.close(); return ok;
}
(async () => {
  const b = await chromium.launch(), list = MODE === 'live' ? [['live site', {}], ['live site, laptop', { size: [1440, 789] }]] : MODE === 'smooth' ? CASES.filter(c => /100|sharpest/.test(c[0])) : CASES.filter(c => !process.env.ONLY || c[0].includes(process.env.ONLY)), n = MODE === 'all' ? 3 : 1, todo = list.slice(); let bad = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (todo.length) { const [k, o] = todo.shift(); if (!await run(b, k, o).catch(e => { console.log(k, 'FAIL', e.message.split('\n')[0]); })) bad++; } }));
  await b.close(); console.log(bad ? `LOADING: ${bad} FAILED` : 'LOADING: ALL PASSED'); process.exit(bad ? 1 : 0);
})();
