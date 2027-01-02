/* The invite without internet (sw.js, 2026-12-28), and above all that a kept copy never stands in the way: a new release, a move to another address and the off switch must reach every phone that has one.
     node tests/offline.js      (about a minute; the cases run side by side)
   Its own small servers and made-up guests; the guest sheet is never touched. Chromium only: it does not prove iPhone Safari. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms));
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };
let bad = 0; const ok = (c, what) => { console.log((c ? 'ok    ' : 'FAIL  ') + what); if (!c) bad++; };

/* another release: a copy of the site with some files changed, packed as a real one is */
function release(change) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'invite-'));
  for (const f of ['css', 'js', 'fonts', 'create', 'manasa', 'sridhar', 'both', 's', 'tools', 'index.html', 'sw.js']) fs.cpSync(path.join(ROOT, f), path.join(d, f), { recursive: true });
  (function link(a, b) { fs.mkdirSync(b); for (const x of fs.readdirSync(a, { withFileTypes: true })) x.isDirectory() ? link(path.join(a, x.name), path.join(b, x.name)) : fs.symlinkSync(path.join(a, x.name), path.join(b, x.name)); })(path.join(ROOT, 'assets'), path.join(d, 'assets'));
  change((f, fn) => fs.writeFileSync(path.join(d, f), fn(fs.readFileSync(path.join(d, f), 'utf8'))), d);
  execFileSync('node', [path.join(d, 'tools/build.js')], { cwd: d }); return d;
}
/* s.dir: the release out now. s.down: no line. s.slow: ms before a page is answered. s.to: every address, sw.js too, is sent on there (301). s.page: what every page now says */
async function serve(dir) {
  const s = { dir, when: Date.now() - 1e6 };
  const srv = http.createServer(async (q, r) => {
    if (s.down) return q.socket.destroy();
    const u = q.url.split('?')[0], isPage = u.endsWith('/') || u.endsWith('.html');
    if (s.slow && isPage) await wait(s.slow);
    if (s.to) { r.writeHead(301, { location: s.to + q.url }); return r.end(); }
    if (s.page) { if (!isPage) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE['.html'] }); return r.end(s.page); }
    let p = path.join(s.dir, decodeURIComponent(u)); if (p.endsWith('/')) p += 'index.html';
    if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); }
    const b = fs.readFileSync(p), h = { 'content-type': TYPE[path.extname(p)] || 'application/octet-stream', 'last-modified': new Date(s.when).toUTCString(), 'cache-control': 'max-age=600', 'accept-ranges': 'bytes' }; /* GitHub Pages says 600 too */
    const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
    if (m) { const a = +m[1], z = m[2] ? +m[2] : b.length - 1; r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${b.length}`, 'content-length': z - a + 1 }); return r.end(b.subarray(a, z + 1)); }
    r.writeHead(200, { ...h, 'content-length': b.length }); r.end(q.method === 'HEAD' ? undefined : b);
  });
  await new Promise(r => srv.listen(0, r)); s.url = `http://localhost:${srv.address().port}/`; s.close = () => { srv.closeAllConnections(); srv.close(); };
  s.out = d => { s.dir = d; s.when = Date.now(); }; return s;
}
const LINK = '?offline&lamp=0&g=abc1234&n=Test+Guest&l=en';
(async () => {
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP script.google.com ~NOTFOUND, MAP script.googleusercontent.com ~NOTFOUND'] });
  async function phone(o = {}) {
    const ctx = await b.newContext({ ...(o.wide ? { viewport: { width: 1440, height: 900 }, hasTouch: true } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), ...(o.film ? {} : { reducedMotion: 'reduce' }) });
    await ctx.addInitScript(lang => { /* the guest sheet, made up */
      const real = window.fetch; window.sheet = []; window.fetch = function (u, q) {
        if (!/script\.google/.test(String(u && u.url || u))) return real.apply(this, arguments);
        if (window.noLine || !navigator.onLine) return Promise.reject(new TypeError('no line'));
        if (q && q.body) window.sheet.push(q.body); return Promise.resolve(new Response(JSON.stringify(q && q.body ? { ok: true } : { ok: true, guest: { name: 'Test Guest', native: '', lang, side: 'groom', family: false, events: ['puja', 'wedding'], max: 3, rsvp: null } })));
      }; }, o.lang || 'en');
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); return p;
  }
  /* the browser's own ten-minute copies would flatter the result: throw them away */
  const forget = async p => { const c = await p.context().newCDPSession(p); await c.send('Network.clearBrowserCache'); await c.detach(); };
  const kept = p => p.evaluate(async () => (await caches.has('invite')) ? (await (await caches.open('invite')).keys()).map(q => q.url) : []);
  /* a first visit, until the phone has kept what it needs */
  async function first(s, o = {}) {
    const p = await phone(o); await p.goto(s.url + (o.link || LINK)); await p.waitForSelector('.cover__open'); await p.waitForTimeout(o.film ? 2500 : 600); await p.tap('.cover__open');
    let n = -1, same = 0; for (let t = 0; t < (o.film ? 70 : 40) && same < 4; t++) { await wait(700); const k = (await kept(p)).length; same = k > 15 && k === n ? same + 1 : 0; n = k; }
    p.n = n; return p;
  }
  const open = async p => { await p.waitForSelector('.cover__open'); await p.waitForTimeout(700); await p.tap('.cover__open'); await p.waitForTimeout(1500); };
  const paintings = p => p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 70)); } const a = [...document.querySelectorAll('.page img')]; for (let i = 0; i < 40 && a.some(x => !(x.complete && x.naturalWidth)); i++) await new Promise(r => setTimeout(r, 200)); return { all: a.length, gone: a.filter(i => !(i.complete && i.naturalWidth)).map(i => i.currentSrc || i.src || i.className) }; });
  const size = (p, f) => p.evaluate(f => fetch(f).then(r => r.arrayBuffer()).then(x => x.byteLength), f);

  async function everyday() {
    const s = await serve(ROOT), p = await first(s); ok(p.n > 30, 'first visit: ' + p.n + ' files kept');
    const keys = await kept(p); ok(!keys.some(k => /create|google|[?&]g=|index\.json|trial-3d-v20/.test(k)), 'nothing of the creator page, the guest sheet or a guest\'s link is kept');
    if (process.argv[3]) console.log(keys.map(k => k.split('/').pop()).join(' '));
    /* no signal */
    s.down = true; await forget(p); await p.context().setOffline(true); let t = Date.now(); await p.goto(s.url + LINK); await p.waitForSelector('.cover__open'); ok(true, 'no signal: the card shows after ' + (Date.now() - t) + ' ms');
    ok((await p.innerText('.land__for')).includes('Test Guest'), 'no signal: the guest\'s name is on the card'); await open(p);
    const a = await paintings(p); ok(a.all > 8 && !a.gone.length, 'no signal: ' + a.all + ' paintings show' + (a.gone.length ? ', missing: ' + a.gone : ''));
    await p.screenshot({ path: path.join(__dirname, 'out', 'offline.png') }).catch(() => {});
    ok(await p.evaluate(() => ['Bodoni Moda', 'Great Vibes', 'Jost'].every(f => [...document.fonts].some(x => x.family.replace(/["']/g, '') === f && x.status === 'loaded')) || [...document.fonts].filter(x => x.status === 'loaded').length >= 5), 'no signal: the letters are the invite\'s own');
    await p.evaluate(() => { document.querySelectorAll('.rq input[value="yes"]').forEach(i => { i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); }); document.querySelector('.reply__form').requestSubmit(); }); await wait(1500);
    const r = await p.evaluate(() => ({ err: (e => !e.hidden && e.innerText)(document.querySelector('.reply__err')), done: !document.querySelector('.reply__done').hidden, form: [...document.querySelectorAll('.rq input:checked')].length, saved: Object.keys(localStorage).filter(k => /rsvp/.test(k) && !/pending/.test(k)).length + (JSON.parse(localStorage.getItem('guest:abc1234')).rsvp ? 1 : 0) }));
    ok(/hasn.t been sent/.test(r.err || '') && !r.done && !r.saved && r.form === 2, 'no signal: a reply says it was not sent, and the answers stay on the form');
    s.down = false; await p.context().setOffline(false); await p.evaluate(() => document.querySelector('.reply__form').requestSubmit()); await wait(1500);
    ok(await p.evaluate(() => sheet.some(x => /"rsvp"/.test(x)) && !document.querySelector('.reply__done').hidden), 'signal back: the same reply goes through');
    await p.goto(s.url + 'manasa/' + LINK); s.down = true; await p.goto(s.url + 'manasa/' + LINK); ok(/from=manasa.*g=abc1234/.test(p.url()), 'no signal: her family\'s link opens too'); await p.goto(s.url + 'both/?offline&lamp=0'); ok(/from=both/.test(p.url()) && await p.isVisible('.cover__open'), 'no signal: the joint link opens too'); s.down = false;
    /* a line that says nothing */
    s.slow = 9000; t = Date.now(); await p.goto(s.url + LINK, { waitUntil: 'commit' }); await p.waitForSelector('.cover__open'); const ms = Date.now() - t; ok(ms < 5000, 'a line that says nothing: the kept copy shows after ' + ms + ' ms'); s.slow = 0;
    /* a new release */
    const ext = keys.some(k => /v-puja\.avif/.test(k)) ? '.avif' : '.webp', pic = 'assets/art/v-puja' + ext, was = await size(p, pic);
    const two = release((edit, d) => { edit('index.html', x => x.replace('<title>', '<title>NEW ')); edit('css/style.css', x => x + '\nbody{--release:two}'); fs.unlinkSync(path.join(d, pic)); fs.copyFileSync(path.join(ROOT, 'assets/art/v-haldi' + ext), path.join(d, pic)); });
    s.out(two); const now = fs.statSync(path.join(two, pic)).size;
    await p.goto(s.url + LINK); const css = () => p.evaluate(() => getComputedStyle(document.body).getPropertyValue('--release').trim());
    ok(/^NEW/.test(await p.title()) && await css() === 'two', 'a new release: the very first visit with signal shows it');
    for (let i = 0; i < 30 && await size(p, pic) !== now; i++) await wait(500);
    ok(was !== now && await size(p, pic) === now, 'a new release: a repainted picture under its old name is the new one');
    /* the phone takes the release in by itself, in the background */
    let took = Date.now(); for (let i = 0; i < 60 && await p.evaluate(async () => { const c = await caches.open('invite'), g = await c.match('./?k=page'); return !g || !/<title>NEW/.test(await g.text()); }); i++) await wait(500); await wait(500);
    s.down = true; await forget(p); await p.goto(s.url + LINK); ok(/^NEW/.test(await p.title()) && await css() === 'two' && await size(p, pic) === now, 'and without signal it is the new release too');
    await open(p); const a2 = await paintings(p); ok(!a2.gone.length, 'with every painting' + (a2.gone.length ? ', missing: ' + a2.gone : ''));
    ok(!p.errs.length, 'no page errors ' + p.errs.join(' | ')); s.close();
  }
  async function moved(how) {
    const s = await serve(ROOT), n = await serve(ROOT), p = await first(s), to = n.url.slice(0, -1);
    if (how === 'forwarding page') s.page = `<!doctype html><script>location.replace('${to}' + location.pathname + location.search)</script>`; else s.to = to;
    if (how === 'slow redirect') s.slow = 4500;
    const land = async () => { for (let i = 0; i < 40 && !p.url().startsWith(n.url); i++) await wait(400); return p.url(); };
    await p.goto(s.url + LINK).catch(() => {}); let u = await land(); ok(u === n.url + LINK, `moved (${how}): an old link with a kept copy lands on the new address, code intact`);
    if (how !== 'redirect') return s.close(), n.close();
    await p.goto(s.url + LINK).catch(() => {}); u = await land(); ok(u === n.url + LINK, 'moved: the second time too');
    await p.goto(s.url + 'manasa/' + LINK).catch(() => {}); u = await land(); ok(u.startsWith(n.url) && /g=abc1234/.test(u) && /manasa/.test(u), 'moved: her family\'s link too');
    await p.waitForSelector('.cover__open'); ok((await p.innerText('.land__for')).includes('Test Guest'), 'moved: the card has the name'); s.close(); n.close();
  }
  async function off() {
    const s = await serve(ROOT), p = await first(s); s.out(release(edit => edit('js/config.js', x => x.replace('  offline: true,', '  offline: false,'))));
    await p.goto(s.url + LINK); await open(p); await wait(7500);
    const r = await p.evaluate(async () => ({ sw: (await navigator.serviceWorker.getRegistrations()).length, kept: await caches.has('invite') })); ok(!r.sw && !r.kept, 'switched off: one visit with signal and nothing is kept any more');
    await p.goto(s.url + LINK); ok(await p.isVisible('.cover__open'), 'switched off: the invite opens as before'); s.close();
  }
  /* Telugu + English: the site is in English, and without signal the language button still turns it to Telugu in the invite's own letters */
  async function telugu() {
    const link = '?offline&lamp=0&g=abc1234&n=Test+Guest', s = await serve(ROOT), p = await first(s, { lang: 'te-en', link }), keys = await kept(p);
    ok(['sree-krushnadevaraya-telugu', 'tiro-telugu-telugu'].every(f => keys.some(k => k.includes(f))), 'Telugu + English: the Telugu letters are kept too');
    s.down = true; await forget(p); await p.context().setOffline(true); await p.goto(s.url + link); await p.waitForSelector('.cover__open'); await wait(500);
    ok(await p.evaluate(() => document.documentElement.lang) === 'en', 'Telugu + English, no signal: opens in English'); await open(p);
    await p.evaluate(() => document.querySelector('.lang__menu [data-l="te"]').click()); await wait(2500);
    const r = await p.evaluate(() => ({ lang: document.documentElement.lang, faces: [...document.fonts].filter(f => /^.?Telugu/.test(f.family) && f.status === 'loaded').length }));
    ok(r.lang === 'te' && r.faces === 2, 'Telugu + English, no signal: one tap turns it to Telugu, in its own letters (' + r.faces + ' of 2)'); ok(!p.errs.length, 'no page errors in Telugu ' + p.errs.join(' | ')); s.close();
  }
  async function film(wide) {
    const s = await serve(ROOT), p = await first(s, { film: true, wide }), on = wide ? 'laptop, ' : 'phone, '; await wait(4500); const f = await p.evaluate(async () => (await (await caches.open('film')).keys()).map(q => q.url.split('/').pop()));
    s.down = true; await forget(p); await p.context().setOffline(true); await p.goto(s.url + LINK); await p.waitForTimeout(2500); await p.tap('.cover__open'); await wait(2500);
    const t = await p.evaluate(() => document.querySelector('.gate').currentTime); ok(t > .5, on + 'no signal: the film plays (kept: ' + f.join(', ') + ')');
    const q = await p.evaluate(() => window.filmSong && window.filmSong().here); ok(q, on + 'no signal: the song is there');
    await p.evaluate(() => scrollTo(0, 900)); await wait(2500); const a = await paintings(p); ok(a.all > 8 && !a.gone.length, on + 'no signal: ' + a.all + ' paintings show' + (a.gone.length ? ', missing: ' + a.gone : ''));
    /* the film gone from the phone (Safari may clear it): Enter must not wait for it */
    await p.evaluate(() => caches.delete('film')); await p.goto(s.url + LINK); await p.waitForTimeout(1500); const t0 = Date.now(); await p.tap('.cover__open'); await p.waitForFunction(() => document.body.classList.contains('is-open'), null, { timeout: 15000 }).catch(() => {});
    const ms = Date.now() - t0; ok(ms < 4000, on + 'no signal and no film kept: the names are up ' + ms + ' ms after Enter'); ok(!p.errs.length, 'no page errors with the film ' + p.errs.join(' | ')); s.close();
  }
  const jobs = { everyday, telugu, redirect: () => moved('redirect'), slow: () => moved('slow redirect'), page: () => moved('forwarding page'), off, film: () => film(false), laptop: () => film(true) }, only = process.argv[2];
  const todo = Object.entries(jobs).filter(([k]) => !only || k === only); /* three at a time: more, and a small machine is too busy to answer in time */
  await Promise.all([0, 1, 2].map(async () => { for (let j; j = todo.shift();) await j[1]().catch(e => ok(false, j[0] + ': ' + e.message.split('\n')[0])); }));
  console.log(bad ? 'WITHOUT INTERNET: FAILED' : 'WITHOUT INTERNET: PASSED'); await b.close(); process.exit(bad ? 1 : 0);
})();
