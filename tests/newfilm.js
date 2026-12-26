/* A phone that keeps the last film (keepFilm() in js/invite.js) must get a new one when it goes live, and drop the old copy: on a refresh and on a reopened tab.
     node tests/newfilm.js <folder with the site as it was before>      e.g. git worktree add --detach /tmp/before origin/main
   Served like GitHub Pages (pages kept 10 minutes by the browser). Chromium only: not proof for iPhone Safari. The skip arrow's doves are kept beside the film and stay the same, so they are left out. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const NEW = path.resolve(__dirname, '..'), OLD = path.resolve(process.argv[2] || '/tmp/before'), film = d => /'3d': \{ src: 'assets\/intro\/(.*?)-1080\.mp4/.exec(fs.readFileSync(d + '/js/config.js', 'utf8'))[1];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
async function run(b, how) {
  let root = OLD, asked = []; const s = http.createServer((q, r) => {
    let p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); }
    if (p.endsWith('.mp4') && !/doves/.test(p)) asked.push(path.basename(p)); const d = fs.readFileSync(p);
    r.writeHead(200, { 'content-type': T[path.extname(p)] || 'application/octet-stream', 'content-length': d.length, 'cache-control': 'max-age=600', 'last-modified': root === OLD ? 'Thu, 24 Dec 2026 08:00:00 GMT' : 'Thu, 24 Dec 2026 12:00:00 GMT' }); r.end(q.method === 'HEAD' ? undefined : d);
  }); await new Promise(k => s.listen(0, k)); const u = `http://localhost:${s.address().port}/`;
  const c = await b.newContext({ viewport: { width: 402, height: 753 }, isMobile: true, hasTouch: true }); let p = await c.newPage(); const errs = [];
  const kept = () => p.evaluate(async () => (await (await caches.open('film')).keys()).map(q => q.url.split('/').pop()).filter(x => !/doves/.test(x)));
  const watch = async () => { await p.waitForTimeout(3000); await p.click('.cover__open'); await p.waitForFunction(() => document.body.classList.contains('is-open'), null, { timeout: 40000 }); const at = await p.evaluate(() => document.querySelector('.gate').currentTime); await p.waitForTimeout(6500); return at; };
  await p.goto(u); await watch(); const before = await kept(); root = NEW; asked = [];
  if (how === 'refresh') await p.reload(); else { await p.close(); p = await c.newPage(); await p.goto(u); }
  p.on('pageerror', e => errs.push(e.message)); const at = await watch(), after = await kept(), o = film(OLD), n = film(NEW);
  const ok = before.length === 1 && before[0].startsWith(o) && asked.length > 0 && asked.every(x => x.startsWith(n)) && after.length === 1 && after[0].startsWith(n) && at > 15 && !errs.length;
  const got = asked.join(', '); asked = []; await p.reload(); await p.waitForTimeout(3000); const again = asked.length;
  console.log(how.padEnd(13), ok && !again ? 'PASS' : 'FAIL', `| kept before: ${before} | asked for: ${got} | kept after: ${after} | played to ${at.toFixed(1)} s | next visit downloads: ${again}`, errs.join('; ')); await c.close(); s.closeAllConnections(); s.close(); return ok && !again;
}
(async () => { const b = await chromium.launch(), r = await Promise.all(['refresh', 'reopened tab'].map(h => run(b, h).catch(e => { console.log(h, 'FAIL', e.message.split('\n')[0]); return false; }))); await b.close(); console.log(r.every(Boolean) ? 'NEW FILM: PASSED' : 'NEW FILM: FAILED'); process.exit(r.every(Boolean) ? 0 : 1); })();
