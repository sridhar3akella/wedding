/* What a guest gets from a personal link, on good, slow, failed and wrong lookups, and what their reply sends (2026-12-27).
   The guest sheet is never touched: every call to script.google.com is answered here, with made-up guests.   node tests/reply.js */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };
const GUEST = { name: 'Test Guest', native: '', lang: 'en', side: 'groom', family: false, events: ['puja', 'wedding'], max: 3, rsvp: null };
const OLD = { answers: { puja: 'yes', wedding: 'yes' }, count: 2, maybeReason: '', messageTo: 'couple', message: 'Old words', helper: false };
let fails = 0;
const ok = (cond, what) => { console.log((cond ? 'ok    ' : 'FAIL  ') + what); if (!cond) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise(r => srv.listen(0, r));
  const base = 'http://localhost:' + srv.address().port + '/';
  const browser = await chromium.launch();

  /* get(n) answers the n-th lookup, post(body) a reply: an object, 'drop' (no connection) or 'hang' */
  async function visit(o) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    if (o.cache) await ctx.addInitScript(c => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('guest:abc1234', c); } }, JSON.stringify(o.cache));
    if (o.keep) await ctx.addInitScript(k => { if (!sessionStorage.getItem('kept')) { sessionStorage.setItem('kept', '1'); localStorage.setItem(k.key, k.value); } }, o.keep);
    const page = await ctx.newPage(), log = { gets: 0, posts: [], errors: [] };
    page.on('pageerror', e => log.errors.push(e.message));
    await page.route(/script\.google(usercontent)?\.com/, async route => {
      const rq = route.request();
      let a;
      if (rq.method() === 'POST') { const b = JSON.parse(rq.postData()); if (b.action === 'opened') a = { ok: true }; else { log.posts.push(b); a = o.post ? o.post(b) : { ok: true }; } }
      else { a = o.get(++log.gets); if (a && a.after) { await wait(a.after); a = a.then; } }
      if (a === 'hang') return;
      if (a === 'drop') return route.abort().catch(() => {});
      route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(a) }).catch(() => {});
    });
    await page.goto(base + '?open&lamp=0' + (o.url || '&g=abc1234' + (o.link == null ? '&n=Test+Guest&l=en' : o.link)));
    await page.waitForSelector('.rq', { state: 'attached' });
    await wait(400);
    return { ctx, page, log };
  }
  const events = p => p.$$eval('.rq input[value="yes"]', a => a.map(i => i.name.slice(3)).join(','));
  const shown = (p, s) => p.$eval(s, e => !e.hidden);
  const pick = (p, ev, a) => p.$eval(`input[name="ev-${ev}"][value="${a}"]`, i => i.click());
  const submit = p => p.$eval('.reply__form', f => f.requestSubmit());
  const found = g => ({ ok: true, guest: Object.assign({}, GUEST, g) });

  let v = await visit({ get: () => found() });
  ok(await events(v.page) === 'puja,wedding', 'a looked-up guest sees only their events');
  await pick(v.page, 'puja', 'yes'); await pick(v.page, 'wedding', 'maybe'); await submit(v.page); await wait(600);
  ok(v.log.posts.length === 1 && v.log.posts[0].id === 'abc1234' && await shown(v.page, '.reply__done'), 'their reply goes to their row and says thanks');
  ok(!v.log.errors.length, 'no script errors ' + v.log.errors.join(' | '));
  await v.ctx.close();

  v = await visit({ get: () => 'drop' });
  ok(await events(v.page) === 'wedding', 'lookup failed: the other functions are not shown to someone who may not be invited (' + await events(v.page) + ')');
  ok(!await shown(v.page, '[data-open-only]'), 'lookup failed: the link has their name, so it is not asked again');
  await pick(v.page, 'wedding', 'yes'); await submit(v.page); await wait(2500);
  ok(v.log.posts.length === 1 && v.log.posts[0].id === '' && v.log.posts[0].name === 'Test Guest', 'lookup failed: the reply is still sent, under their name');
  await v.ctx.close();

  v = await visit({ get: n => n < 3 ? 'drop' : found() });
  await v.page.waitForFunction(() => document.querySelectorAll('.rq').length === 2, null, { timeout: 15000 }).catch(() => {});
  ok(await events(v.page) === 'puja,wedding', 'a dropped lookup is tried again by itself');
  await v.ctx.close();

  v = await visit({ get: () => ({ after: 2500, then: found() }) });
  await pick(v.page, 'wedding', 'yes');
  await v.page.fill('#rs-msg', 'Typed early'); await v.page.$eval('[data-step="1"]', b => b.click());
  await wait(3000);
  ok(await v.page.$eval('#rs-msg', t => t.value) === 'Typed early' && await v.page.$eval('input[name="ev-wedding"][value="yes"]', i => i.checked) && await v.page.$eval('#rs-count', i => i.value) === '2', 'a slow lookup does not wipe what was already chosen and typed');
  await v.ctx.close();

  v = await visit({ cache: GUEST, get: () => ({ after: 2500, then: found() }) });
  await pick(v.page, 'puja', 'yes'); await pick(v.page, 'wedding', 'yes'); await submit(v.page); await wait(3000);
  ok(await shown(v.page, '.reply__done'), 'an older lookup arriving after a reply does not bring the empty form back');
  await v.ctx.close();

  /* the answer must come after the typing starts: 1.5 s was not enough on a busy machine, and the form was already gone */
  v = await visit({ cache: GUEST, get: () => ({ after: 6000, then: found({ rsvp: OLD }) }) });
  await v.page.fill('#rs-msg', 'New words'); await wait(6500);
  ok(await shown(v.page, '.reply__form') && await v.page.$eval('#rs-msg', t => t.value) === 'New words', 'a reply made on another device does not take the form away mid-typing');
  await v.ctx.close();

  v = await visit({ get: () => found({ rsvp: OLD }) });
  ok(await shown(v.page, '.reply__done') && await v.page.$eval('.reply__card', c => c.classList.contains('is-slim')) && /Yes!.*2 coming/s.test(await v.page.$eval('[data-sum]', e => e.textContent)), 'whoever opens a replied link sees the small card with the answers');
  ok(!await v.page.$eval('.nudge', n => n.classList.contains('is-on')), 'and no reply pill');
  for (const [w, h] of [[375, 700], [1024, 768], [1920, 1000]]) {
    await v.page.setViewportSize({ width: w, height: h });
    const off = await v.page.$$eval('.reply__card, .reply__in, .reply__sum ul, [data-change]', a => Math.max(...a.map(e => { const b = e.getBoundingClientRect(); return Math.abs((b.left + b.right) / 2 - document.documentElement.clientWidth / 2); })));
    ok(off <= 2, 'the small card is centred at ' + w + ' (' + off.toFixed(1) + 'px off)');
  }
  await v.page.setViewportSize({ width: 390, height: 844 });
  await v.page.$eval('[data-change]', b => b.click());
  ok(await shown(v.page, '.reply__again'), 'the opened form says sending replaces the reply');
  await v.page.$eval('[data-stay]', b => b.click());
  ok(await shown(v.page, '.reply__done') && !v.log.posts.length, 'leaving it as it was closes the form and sends nothing');
  await v.page.$eval('[data-change]', b => b.click());
  ok(await v.page.$eval('#rs-msg', t => t.value) === 'Old words' && await v.page.$eval('#rs-count', i => i.value) === '2', 'changing a reply starts from the old one');
  await pick(v.page, 'wedding', 'maybe'); await submit(v.page); await wait(600);
  ok(v.log.posts[0] && v.log.posts[0].answers.wedding === 'maybe' && v.log.posts[0].answers.puja === 'yes' && v.log.posts[0].message === 'Old words', 'the changed reply is what is sent');
  ok(await shown(v.page, '.reply__thanks') && !await v.page.$eval('.reply__card', c => c.classList.contains('is-slim')), 'right after sending, the thank-you is shown in full');
  await v.ctx.close();

  v = await visit({ get: () => found({ events: ['haldi', 'puja', 'wedding'], rsvp: OLD }) });
  ok(await shown(v.page, '.reply__form'), 'a guest invited to one more event since replying is asked again');
  await v.ctx.close();

  v = await visit({ cache: GUEST, get: () => ({ ok: false, error: 'not found' }), post: b => b.id ? { ok: false, error: 'not found' } : { ok: true } });
  await pick(v.page, 'puja', 'yes'); await pick(v.page, 'wedding', 'yes'); await submit(v.page); await wait(1200);
  ok(await shown(v.page, '.reply__done') && v.log.posts.length === 2 && v.log.posts[1].name === 'Test Guest', 'a row removed from the sheet: the reply is kept under their name, not refused for ever');
  await v.ctx.close();

  v = await visit({ get: () => ({ ok: false, error: 'not found' }), link: '' });
  ok((await events(v.page)).split(',').length === 4 && await shown(v.page, '[data-open-only]'), 'a wrong code with no name behaves like the main link');
  await v.ctx.close();

  for (const [w, h] of [[320, 480], [390, 664], [667, 375], [1440, 800]]) {
    v = await visit({ get: () => found() });
    await v.page.setViewportSize({ width: w, height: h });
    await pick(v.page, 'puja', 'yes'); await pick(v.page, 'wedding', 'yes');
    await v.page.$eval('.reply__form .btn', b => b.scrollIntoView({ block: 'center' }));
    await submit(v.page); await wait(1500);
    const r = await v.page.$eval('.reply__thanks', e => { const b = e.getBoundingClientRect(); return [b.top, b.bottom, innerHeight]; });
    ok(r[0] >= 0 && r[1] <= r[2], 'after Send the thank-you is on screen at ' + w + 'x' + h + ' (' + Math.round(r[0]) + ' to ' + Math.round(r[1]) + ')');
    await v.ctx.close();
  }

  v = await visit({ get: () => found({ events: ['wedding'] }), post: () => 'hang' });
  await v.page.clock.install();
  await pick(v.page, 'wedding', 'yes'); await submit(v.page); await wait(300);
  await v.page.clock.fastForward(60000); await wait(800);
  ok(await v.page.$eval('.reply__form .btn', b => !b.disabled) && await shown(v.page, '.reply__err'), 'a line that goes silent ends in "try again", not "Sending…" for ever');
  await v.ctx.close();

  v = await visit({ get: () => found({ name: 'Ravi garu & family', native: 'రవి గారు', family: true, lang: 'te' }), link: '' });
  const dear = await v.page.$eval('[data-dear-host]', e => e.textContent.trim());
  ok(dear === 'ప్రియమైన రవి గారి కుటుంబానికి,', 'no doubled "garu" or "family" in the greeting (' + dear + ')');
  await v.ctx.close();

  /* 2026-12-29: names typed as "... Family" with & Family ticked too */
  for (const [g, want] of [
    [{ name: 'Test Family', family: true }, 'Dear Test Family,'], [{ name: 'Test Family', family: false }, 'Dear Test Family,'], [{ name: 'Test', family: true }, 'Dear Test & family,'], [{ name: 'Test & Family', family: true }, 'Dear Test & family,'],
    [{ name: 'Test Family', family: true, lang: 'te-en' }, 'Dear Test Family,'], [{ name: 'Test Family', family: true, lang: 'te' }, 'ప్రియమైన Test గారి కుటుంబానికి,'], [{ name: 'Family', family: false }, 'Dear Family,']]) {
    v = await visit({ get: () => found(g), link: '' });
    const d = await v.page.$eval('[data-dear-host]', e => e.textContent.trim());
    ok(d === want, 'greeting for "' + g.name + '"' + (g.family ? ' with & Family' : '') + ' (' + (g.lang || 'en') + '): ' + d);
    await v.ctx.close();
  }

  /* 2027-01-01 (Sridhar: a friend's reply was nowhere): nothing passes for sent that the sheet does not have */
  const pendingNow = p => p.evaluate(() => localStorage.getItem('rsvp:pending:abc1234'));
  const msg = p => p.$eval('.reply__err', e => e.hidden ? '' : e.textContent);
  v = await visit({ get: () => found() });
  await pick(v.page, 'puja', 'yes'); await submit(v.page); await wait(300);
  ok(!v.log.posts.length && await v.page.$eval('.reply__miss', e => !e.hidden && /Yes, Maybe or No/.test(e.textContent)), 'Send with a day unanswered says what is missing');
  await pick(v.page, 'wedding', 'yes');
  ok(await v.page.$eval('.reply__miss', e => e.hidden), 'and the words go once it is answered');
  await v.ctx.close();

  let line = 'drop';
  v = await visit({ get: () => found(), post: () => line });
  await pick(v.page, 'puja', 'yes'); await pick(v.page, 'wedding', 'maybe'); await submit(v.page); await wait(1200);
  ok(await shown(v.page, '.reply__form') && await msg(v.page) && await pendingNow(v.page), 'a reply that does not get through says so, and is kept on the phone');
  line = { ok: true };
  await v.page.reload(); await v.page.waitForSelector('.rq', { state: 'attached' }); await wait(1500);
  ok(v.log.posts.length === 2 && v.log.posts[1].answers.wedding === 'maybe' && v.log.posts[1].id === 'abc1234' && await shown(v.page, '.reply__done') && !await pendingNow(v.page), 'on the next visit it is sent by itself, and only then shown as in');
  await v.ctx.close();

  line = 'drop';
  v = await visit({ get: () => found(), post: () => line });
  await pick(v.page, 'puja', 'yes'); await pick(v.page, 'wedding', 'yes'); await submit(v.page); await wait(1200);
  await v.page.reload(); await v.page.waitForSelector('.rq', { state: 'attached' }); await wait(1500);
  ok(await shown(v.page, '.reply__form') && /reached us/.test(await msg(v.page)) && await v.page.$eval('input[name="ev-wedding"][value="yes"]', i => i.checked), 'still no way through: their answers are on the form and it says they have not reached us');
  await v.ctx.close();

  let tries = 0;
  v = await visit({ get: () => found(tries ? { rsvp: OLD } : {}), post: () => (tries++, 'drop') });
  await pick(v.page, 'puja', 'no'); await pick(v.page, 'wedding', 'no'); await submit(v.page); await wait(1500);
  const sentOnce = v.log.posts.length;
  await v.page.reload(); await v.page.waitForSelector('.rq', { state: 'attached' }); await wait(1500);
  ok(v.log.posts.length === sentOnce && !await pendingNow(v.page) && /2 coming/.test(await v.page.$eval('[data-sum]', e => e.textContent)), 'a newer reply from someone else on the link is never written over by an old unsent one');
  await v.ctx.close();

  let held = null;
  v = await visit({ get: () => found(held ? { rsvp: held } : {}), post: b => { held = { answers: b.answers, count: b.count, maybeReason: '', messageTo: '', message: '', helper: false }; return 'drop'; } });
  await pick(v.page, 'puja', 'yes'); await pick(v.page, 'wedding', 'yes'); await submit(v.page); await wait(1500);
  ok(await shown(v.page, '.reply__done') && !await msg(v.page) && !await pendingNow(v.page), 'the sheet took it but its answer was lost: looked up, and not called failed');
  await v.ctx.close();

  v = await visit({ get: () => found({ max: 1 }) });
  ok((await v.page.$$eval('[data-step]', a => a.map(b => b.disabled))).join() === 'true,true', 'a party of one: the minus and plus are faded');
  await pick(v.page, 'puja', 'no'); await pick(v.page, 'puja', 'no'); await pick(v.page, 'wedding', 'no'); await pick(v.page, 'wedding', 'no');
  ok(!await shown(v.page, '.field--count'), 'No to everything: the head count is not asked');
  await pick(v.page, 'wedding', 'yes');
  ok(await shown(v.page, '.field--count'), 'and it comes back with a Yes');
  await v.ctx.close();

  v = await visit({ get: () => found(), link: '&n=Test+Guest&day=2027-02-23' });
  ok(!await shown(v.page, '#rsvp') && !await shown(v.page, '.nudge'), 'after the wedding nobody is asked to reply');
  await v.ctx.close();

  v = await visit({ get: () => found(), link: '.' });
  await pick(v.page, 'puja', 'yes'); await pick(v.page, 'wedding', 'yes'); await submit(v.page); await wait(600);
  ok(v.log.posts[0] && v.log.posts[0].id === 'abc1234', 'a full stop pasted after the code is dropped');
  await v.ctx.close();

  /* 2026-12-28: Telugu + English guests get the website in English (their invite is in both), whichever link they hold, until they pick a language themselves */
  const both = { lang: 'te-en', native: '\u0c30\u0c35\u0c3f' }, first = p => p.$eval('html', h => h.lang), told = m => ({ key: 'lang:abc1234', value: JSON.stringify(m) });
  for (const [name, o, want] of [
    ['Telugu + English, a link already sent (no language in it)', { get: () => found(both), link: '&n=Test+Guest&m=30353f' }, 'en'],
    ['Telugu + English, an old link with no name', { get: () => found(both), link: '' }, 'en'],
    ['Telugu + English, the lookup fails', { get: () => 'drop', link: '&n=Test+Guest' }, 'en'],
    ['Telugu + English, been here while the site still opened in Telugu', { cache: Object.assign({}, GUEST, both), get: () => found(both) }, 'en'],
    ['Telugu + English, who had picked Telugu with the button', { keep: told({ m: 'te', base: 'te-en' }), get: () => found(both) }, 'te'],
    ['Telugu + English, who had picked English with the button', { keep: told({ m: 'en', base: 'te-en' }), get: () => found(both) }, 'en'],
    ['the general link in Telugu + English', { url: '&lang=te-en', get: () => 'drop' }, 'en'],
    ['Telugu', { get: () => found({ lang: 'te' }), link: '&n=Test+Guest&l=te' }, 'te'],
    ['Hindi + English', { get: () => found({ lang: 'hi-en' }), link: '&n=Test+Guest&l=hi-en' }, 'hi']
  ]) {
    v = await visit(o);
    const got = await first(v.page); ok(got === want, name + ': the site opens in ' + got);
    if (name.startsWith('Telugu + English, a link')) {
      await v.page.$eval('.lang__menu [data-l="te"]', b => b.click()); await wait(900);
      ok(await first(v.page) === 'te', 'and one tap on the language button turns it to Telugu');
      await v.page.reload(); await v.page.waitForSelector('.rq', { state: 'attached' }); await wait(400);
      ok(await first(v.page) === 'te', 'which is kept on the next visit');
    }
    await v.ctx.close();
  }

  await browser.close(); srv.close();
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
