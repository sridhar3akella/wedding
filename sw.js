/* THE INVITE WITHOUT INTERNET (2026-12-28, Sridhar: "Do 2"). After one visit to the end of the film, the phone keeps the invite and opens it with no signal.
   The rule that matters most: a guest with signal always gets the newest invite. The page itself is asked for on the line every time; the kept copy shows only when the line gives nothing for 3 seconds.
   Pictures, letters and code come from the phone, but only while the page that came is the one they were kept for, and each file is kept only if it is, byte for byte, the one listed below.
   Never touched here: the creator page (create/), the guest sheet, replies, the films (js/invite.js keeps the film it played, in its own store).
   TO SWITCH IT OFF FOR EVERYONE: js/config.js  offline: false , npm run build, push. Every phone drops its kept copy on its next visit with signal. Never delete this file: a phone that cannot fetch it keeps its old one.
   The block between the marks is written by  npm run build  (tools/build.js). Test: node tests/offline.js */
/*<files>*/
const ON = true, VERSION = 'ebf5212ecf00', FILES = {
 "assets/art/amp-c.svg": "8f1ccae38a9d9d1d",
 "assets/art/bride.avif": "eefdef9c69aa7a7c",
 "assets/art/bride.webp": "d0abbc600542cf65",
 "assets/art/cue-lotus.svg": "d902bb01321dff62",
 "assets/art/groom.avif": "ea2d7b09894f0d77",
 "assets/art/groom.webp": "d3caaf6db2609872",
 "assets/art/kalash.svg": "7558e1902a6dcd8b",
 "assets/art/namam-couple-sm.webp": "1a61efb3f7c2b905",
 "assets/art/night-arch.avif": "e0f2921e7f7ab1a9",
 "assets/art/night-arch.webp": "24465b9f0b2d0b8e",
 "assets/art/paper-short.webp": "999497129828552d",
 "assets/art/paper-tall.webp": "55fcb4428704a48d",
 "assets/art/paper-wide.webp": "aee4137b4f217bea",
 "assets/art/skip-lotus.svg": "dca6c49025380afc",
 "assets/art/temple-gold-sm.avif": "b4b2acd9754b4e2a",
 "assets/art/temple-gold-sm.webp": "0b1d842bf012cf8c",
 "assets/art/together-sm.avif": "3dbf5f28657e2962",
 "assets/art/together-sm.webp": "0a9b6c56b3df14fc",
 "assets/art/together.avif": "5961f17f940d5477",
 "assets/art/together.webp": "61cb100861f6022c",
 "assets/art/us-3.mp4": "0dbfb33618fee14e",
 "assets/art/us-blessing.webp": "6010154c797e41ea",
 "assets/art/us-engagement-sq.webp": "a10c7ab94f713425",
 "assets/art/us-poster.jpg": "720ea9d1d04b8ebf",
 "assets/art/v-haldi.avif": "c7a7557abcb2590b",
 "assets/art/v-haldi.webp": "246b78088710390c",
 "assets/art/v-puja.avif": "e1195421a56ef7dd",
 "assets/art/v-puja.webp": "d4bb7c1d982f105f",
 "assets/art/v-sangeet.avif": "3f7df86de23afb98",
 "assets/art/v-sangeet.webp": "df0c9f82af18f3eb",
 "assets/art/v-wedding.avif": "83c12356693a99ec",
 "assets/art/v-wedding.webp": "9bc743bec7c5509b",
 "assets/art/wreath2-dusk.avif": "259d5965f4462fdc",
 "assets/art/wreath2-dusk.webp": "672af795fa06fed7",
 "assets/art/wreath2-wide.avif": "b53fad1b4493730c",
 "assets/art/wreath2-wide.webp": "3dbe38f0491db9ee",
 "assets/art/wreath2.avif": "ec504281ffe4c57e",
 "assets/art/wreath2.webp": "1473e376293f2506",
 "assets/favicon.svg": "be81a97753152800",
 "assets/intro/trial-3d-v8-916.webp": "036a7dda4eb1327f",
 "assets/intro/trial-3d-v8.webp": "62bd72214a566cc0",
 "assets/intro/trial-3d-v8m-916.webp": "2bc3ca65a8d1f4e0",
 "assets/intro/trial-3d-v8m.webp": "1acd815d7f2b0e98",
 "assets/intro/trial-3d-wide.webp": "fab0837d31928500",
 "assets/intro/trial-3d-widem.webp": "1ceef4bac1819d89",
 "assets/music/song-chanakya-head.mp3": "8413b825fa5dd45e",
 "assets/music/song-chanakya.mp3": "29cf273a311d3187",
 "css/site.min.css": "bb0526521c1eacca",
 "fonts/bodoni-moda-latin-400-italic.woff2": "783fd966b8ebb260",
 "fonts/bodoni-moda-latin-400-normal.woff2": "e2863d3bbe2e094f",
 "fonts/bodoni-moda-latin-500-italic.woff2": "af6bca11d9b800c9",
 "fonts/bodoni-moda-latin-500-normal.woff2": "ec5b785abb85d087",
 "fonts/great-vibes-latin-400-normal.woff2": "c59dc73d29daf142",
 "fonts/jost-latin-400-normal.woff2": "f94cffda16515fbb",
 "fonts/jost-latin-500-normal.woff2": "98dce4f076fe71a1",
 "fonts/menu-hindi.woff2": "d3ea2e11ce8e8f01",
 "fonts/menu-telugu.woff2": "38d427434c2e8f54",
 "fonts/old-numerals.woff2": "da39daa0e6558a48",
 "fonts/rozha-one-devanagari-400-normal.woff2": "42159b1c2020a8bb",
 "fonts/sree-krushnadevaraya-telugu-400-normal.woff2": "0254377ec1def99f",
 "fonts/tiro-devanagari-hindi-devanagari-400-normal.woff2": "ba48f7ea671ac3a0",
 "fonts/tiro-telugu-telugu-400-normal.woff2": "f72dac3704d8a138",
 "js/site.min.js": "c50ce8c110466828"
};
/*</files>*/
const STORE = 'invite', BASE = new URL('./', self.location).href, PATH = new URL(BASE).pathname, WAIT = 3000;
const PAGE = BASE + '?k=page', NEWER = BASE + '?k=newer', MOVED = BASE + '?k=moved'; /* NEWER: a note that the page last seen is newer than this file, so nothing kept may stand in for what it asks. MOVED: this address leads elsewhere now: from then on wait for the line however slow it is */
const key = p => BASE + p + '?k=' + FILES[p], pathOf = u => new URL(u).pathname.slice(PATH.length), store = () => caches.open(STORE);
const FIRST = Object.keys(FILES).filter(p => /\.min\.(css|js)$|latin-|numerals|menu-|\.svg$/.test(p)); /* what every guest needs, whatever their screen */
let fresh = null;

async function digest(b) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join(''); }
/* keep one file, if it is exactly the listed one. The browser's own copy will do (no download); if that is an old one, ask the line */
async function keep(p) {
  const c = await store(); if (await c.match(key(p))) return;
  for (const how of ['default', 'reload']) {
    const r = await fetch(BASE + p, { cache: how }); if (r.status !== 200) throw new Error(p);
    const b = await r.arrayBuffer(); if (await digest(b) !== FILES[p]) continue;
    return c.put(key(p), new Response(b, { headers: { 'content-type': r.headers.get('content-type') || '', 'content-length': b.byteLength } }));
  }
  throw new Error(p + ' is not the listed one');
}
async function keepPage(text, r) { await (await store()).put(PAGE, new Response(text, { headers: { 'content-type': 'text/html; charset=utf-8', 'last-modified': r.headers.get('last-modified') || '' } })); }

/* a new release: everything it needs is fetched first. If anything essential fails, the old one stays whole */
self.addEventListener('install', e => e.waitUntil((async () => {
  if (!ON) return self.skipWaiting();
  const c = await store(), had = (await c.keys()).map(q => pathOf(q.url)).filter(p => FILES[p]);
  await Promise.all(FIRST.map(keep));
  await Promise.all([...new Set(had)].map(p => keep(p).catch(() => {})));
  const r = await fetch(BASE, { cache: 'no-cache' }), t = await r.text(); if (!r.ok || !t.includes(VERSION)) throw new Error('the page is not this release yet');
  await keepPage(t, r); await c.delete(NEWER);
  return self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  if (!ON) { await caches.delete(STORE); await self.registration.unregister(); return; }
  const c = await store(), good = new Set([PAGE, NEWER, MOVED, ...Object.keys(FILES).map(key)]);
  await Promise.all((await c.keys()).map(q => good.has(q.url) ? 0 : c.delete(q)));
  await self.clients.claim();
})()));

/* what this phone's screen uses, sent by the page once all is quiet (stowAway() in js/invite.js) */
self.addEventListener('message', e => { if (ON && e.data && e.data.keep) e.waitUntil((async () => { for (const p of new Set(e.data.keep)) if (FILES[p]) await keep(p).catch(() => {}); })()); });

const isFresh = () => fresh = fresh || store().then(c => c.match(NEWER)).then(n => !n);
async function page(q) {
  const c = await store(), saved = await c.match(PAGE), moved = await c.match(MOVED);
  const line = fetch(q.url, { cache: 'no-cache', redirect: 'manual' }).then(r => { /* 'manual', and the whole link: if the site ever moves to another address, the guest is sent on to it with their code */
    if (r.type === 'opaqueredirect') c.put(MOVED, new Response('1')).catch(() => {});
    if (r.status >= 500) throw new Error('server');
    if (r.ok) c.delete(MOVED), fresh = r.clone().text().then(async t => {
      const same = t.includes(VERSION); if (same) { await keepPage(t, r); await c.delete(NEWER); } else await c.put(NEWER, new Response('1'));
      return same;
    }).catch(() => false);
    return r;
  });
  if (!saved) return line;
  line.catch(() => {});
  let t; const late = new Promise(ok => { t = setTimeout(ok, moved ? 25000 : WAIT); });
  const r = await Promise.race([line.catch(() => null), late]); clearTimeout(t);
  if (r) return r;
  fresh = Promise.resolve(true); return saved;
}
/* a video asks for its file in pieces */
async function piece(q, r) {
  const m = /^bytes=(\d+)-(\d*)/.exec(q.headers.get('range') || ''); if (!m) return r;
  const b = await r.arrayBuffer(), a = +m[1], z = Math.min(m[2] ? +m[2] : Infinity, b.byteLength - 1);
  return new Response(b.slice(a, z + 1), { status: 206, headers: { 'content-type': r.headers.get('content-type'), 'content-range': `bytes ${a}-${z}/${b.byteLength}`, 'content-length': z - a + 1, 'accept-ranges': 'bytes' } });
}
async function file(q, p) {
  const c = await store();
  if (await isFresh()) { const hit = await c.match(key(p)); if (hit) return piece(q, hit); }
  try { return await fetch(q); } catch (x) {
    /* no line: this file, or the nearest thing to it (the same painting in its other size) */
    for (const n of [p, p.replace('-sm.', '.'), p.replace(/-(dusk|wide)\./, '.')]) { const old = await c.match(BASE + n, { ignoreSearch: true }); if (old) return piece(q, old); }
    throw x;
  }
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (!ON || q.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(PATH) || q.referrer.startsWith(BASE + 'create/')) return;
  const p = u.pathname.slice(PATH.length);
  if (q.mode === 'navigate') {
    if (p === '' || p === 'index.html') e.respondWith(page(q).catch(() => fetch(q)));
    /* the families' links (manasa/, sridhar/, both/) only pass the guest on to the invite: do it here, line or no line */
    else if (/^(manasa|sridhar|both)\/(index\.html)?$/.test(p)) e.respondWith(store().then(c => c.match(PAGE)).then(s => s ? Response.redirect(BASE + '?from=' + p.split('/')[0] + (u.search ? '&' + u.search.slice(1) : '')) : fetch(q)).catch(() => fetch(q)));
    return;
  }
  if (FILES[p]) e.respondWith(file(q, p));
});
