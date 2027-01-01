/* The creator's guest list (2026-12-27): every count, tapped, lists exactly that many, whichever side, group or search is on.  node tests/guests.js  (add "shots" for pictures in tests/out/)
   Made-up guests only: the guest sheet is never reached, its address is answered here. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out'), SHOTS = process.argv.includes('shots');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const NAMES = ['Test Asha', 'Test Bharat', 'Test Chitra', 'Test Dev', 'Test Esha', 'Test Farhan', 'Test Gita', 'Test Hari', 'Test Indu', 'Test Jai', 'Test Kavya', 'Test Lalit', 'Test Mira', 'Test Nikhil'];
const guests = NAMES.map((name, i) => {
  const st = ['Coming', '', 'Maybe', 'Coming', 'Not coming', '', 'Coming'][i % 7], ev = i % 3 ? 'puja,sangeet,wedding' : 'haldi,puja,sangeet,wedding', g = { id: 'test' + i, name, native: '', lang: 'en', side: i % 5 < 2 ? 'bride' : 'groom', events: ev, max: 4, phone: '', group: ['Sample office', 'Sample school', ''][i % 3], family: i % 2 ? 'yes' : '',
    sent_at: i % 4 ? '2026-12-20T10:00:00Z' : '', opened_at: i % 4 && i % 6 ? '2026-12-21T10:00:00Z' : '', createdBy: i % 5 < 2 ? 'Manasa' : 'Sridhar', rsvp_status: st, rsvp_count: st && st !== 'Not coming' ? 1 + i % 4 : '', helper: i === 3 || i === 10 ? 'yes' : '', message: i === 6 ? 'A made-up message https://example.com/' + 'x'.repeat(160) : '', message_to: '' };
  if (st) ev.split(',').forEach((e, k) => { g[e] = st === 'Coming' ? (k === 1 && i % 2 ? 'no' : 'yes') : st === 'Maybe' ? 'maybe' : 'no'; });
  return g;
});
const others = [{ name: 'Test Walkin', count: 2, puja: 'yes', sangeet: 'yes', wedding: 'maybe', message: 'A made-up message ' + 'x'.repeat(120), helper: 'yes' }];
let failed = 0; const ok = (what, good, more) => { if (!good) failed++; if (!good || more) console.log((good ? 'pass  ' : 'FAIL  ') + what + (more ? '  ' + more : '')); };

(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURI(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
  const home = 'http://localhost:' + srv.address().port, b = await chromium.launch(), errors = [];
  for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1440, 900]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 3 : 1, hasTouch: w < 700, isMobile: w < 700 }), p = await c.newPage(), sent = [];
    p.on('pageerror', e => errors.push(e.message));
    await c.route(u => u.origin !== home, rt => {
      if (!/script\.google/.test(rt.request().url())) return rt.abort();
      const d = JSON.parse(rt.request().postData()); if (d.action !== 'admin.list' && d.action !== 'admin.check') sent.push(d);
      rt.fulfill({ contentType: 'application/json', body: JSON.stringify(d.action === 'admin.list' ? { ok: true, guests, others } : { ok: true }) });
    });
    await p.addInitScript(() => { sessionStorage.setItem('wed-key', 'test'); window.__copied = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } } }); });
    await p.goto(home + '/create/'); await p.click('[data-tab="list"]'); await p.waitForSelector('[data-rows] .g');
    const read = () => p.evaluate(() => ({ rows: [...document.querySelectorAll('[data-rows] .g__name')].map(x => x.textContent), line: document.querySelector('[data-showing]').textContent, on: [...document.querySelectorAll('[data-show][aria-pressed=true]')].map(x => x.dataset.show), pill: (document.querySelector('[data-filter] input:checked') || {}).value, nums: Object.fromEntries([...document.querySelectorAll('[data-show]')].map(x => [x.dataset.show, +x.querySelector('b').textContent])), clear: !document.querySelector('[data-show-all]').hidden }));
    const press = k => p.evaluate(k => document.querySelector('[data-show="' + k + '"]').click(), k), pick = v => p.evaluate(v => document.querySelector('input[name=listside][value="' + v + '"]').click(), v);
    let s = await read(); ok(w + ' starts on everyone', s.rows.length === guests.length && s.on.join() === 'all' && !s.clear && /^Everyone/.test(s.line));
    if (SHOTS) await p.screenshot({ path: path.join(OUT, `guests-${w}-all.png`) });
    ok(w + ' a reply with no invite is listed', await p.isVisible('[data-others]') && /Test Walkin/.test(await p.textContent('[data-others-rows]')) && /Coming · 2/.test(await p.textContent('[data-others-rows]')));
    let taps = 0;
    for (const side of ['', 'groom', 'bride']) for (const grp of ['', 'Sample office']) for (const q of ['', 'test', 'zzz']) {
      await pick(side); await p.selectOption('[data-group-filter]', grp); await p.fill('[data-search]', q);
      const want = guests.filter(g => (!side || g.side === side) && (!grp || g.group === grp) && g.name.toLowerCase().includes(q)), EVS = ['haldi', 'puja', 'sangeet', 'wedding'];
      const is = { all: () => 1, sent: g => g.sent_at, opened: g => g.opened_at, replied: g => g.rsvp_status, Maybe: g => g.rsvp_status === 'Maybe', helper: g => g.helper }; EVS.forEach(e => is[e] = g => g[e] === 'yes');
      for (const k of Object.keys(is)) {
        await press(k); s = await read(); taps++; const exp = want.filter(is[k]), people = exp.reduce((n, g) => n + (g.rsvp_count || 1), 0), tag = [w, side, grp, q, k].join('|');
        ok(tag, s.rows.length === exp.length && s.nums[k] === (EVS.includes(k) ? people : exp.length) && s.on.join() === k && s.line.includes(exp.length + ' invite') && (!EVS.includes(k) || s.line.includes(people + ' pe')) && (s.pill || '') === (['all', 'Maybe', 'helper'].includes(k) ? k : ''));
        if (k !== 'all') { await press(k); s = await read(); ok(tag + ' tapped again', s.on.join() === 'all' && s.rows.length === want.length); }
      }
    }
    await p.selectOption('[data-group-filter]', 'Sample office'); await p.fill('[data-search]', 'test'); await press('sent');
    await p.click('[data-show-all]'); s = await read(); ok(w + ' Show everyone clears all four', s.rows.length === guests.length && !s.clear && await p.evaluate(() => !document.querySelector('[data-search]').value && !document.querySelector('[data-group-filter]').value && document.querySelector('input[name=listside]:checked').value === ''));
    for (const v of ['unsent', 'waiting', 'Coming', 'Maybe', 'Not coming', 'helper', 'message', 'all']) { await p.evaluate(v => document.querySelector('[data-filter] input[value="' + v + '"]').click(), v); s = await read(); ok(w + ' pill ' + v, s.pill === v && s.on.join() === (s.nums[v] === undefined ? '' : v) && s.rows.length === guests.filter(g => ({ unsent: !g.sent_at, waiting: !g.rsvp_status, helper: g.helper, message: g.message, all: 1 })[v] || g.rsvp_status === v).length); }
    await pick('bride'); await press('opened'); await p.click('[data-previews]'); ok(w + ' the previews list still copies every guest', JSON.parse(await p.evaluate(() => window.__copied)).length === guests.length);
    await p.evaluate(() => document.querySelector('[data-show-all]').click());
    /* the boxes pick guests; the bar marks them or deletes them, after asking */
    await p.locator('[data-pick]').nth(0).click(); await p.locator('[data-pick]').nth(1).click();
    ok(w + ' picking sends nothing', !sent.length && await p.textContent('[data-selcount]') === '2 selected');
    await p.click('[data-sel-sent]'); await p.waitForTimeout(150); ok(w + ' mark sent goes to the unsent one only', sent.length === 0 || sent.every(x => x.action === 'admin.update' && x.fields.sent === true));
    sent.length = 0; await p.locator('[data-pick]').nth(0).click(); await p.locator('[data-pick]').nth(1).click();
    p.once('dialog', d => d.dismiss()); await p.click('[data-sel-del]'); await p.waitForTimeout(150); ok(w + ' Cancel on the question deletes nothing', !sent.length && await p.locator('[data-rows] .g').count() === guests.length);
    let asked = ''; p.once('dialog', d => { asked = d.message(); d.accept(); }); await p.click('[data-sel-del]'); await p.waitForTimeout(400);
    ok(w + ' delete two', asked.includes('Test Nikhil') && asked.includes('Test Mira') && sent.map(x => x.action + x.id).join() === 'admin.deletetest13,admin.deletetest12' && await p.locator('[data-rows] .g').count() === guests.length - 2 && await p.isHidden('[data-selbar]'));
    ok(w + ' Delete on every guest', await p.locator('[data-act=del]').count() === guests.length - 2);
    /* a reload (coming back from WhatsApp) with the list already seen and a send list waiting: the page must come back whole */
    await p.evaluate(() => sessionStorage.setItem('wed-batch', JSON.stringify(['test0', 'test1'])));
    const before = errors.length; await p.reload(); await p.waitForTimeout(600);
    await p.click('[data-tab="bulk"]'); const back = await p.locator('.batch__list .b').count(); await p.click('[data-tab="list"]');
    ok(w + ' after a reload', errors.length === before && back === 2 && await p.locator('[data-rows] .g').count() === guests.length, errors.length === before && back === 2 ? '' : back + ' of 2 in the send list');
    await p.evaluate(() => sessionStorage.removeItem('wed-batch')); await p.reload(); await p.click('[data-tab="list"]'); await p.waitForSelector('[data-rows] .g');
    /* sizes, and the tap by finger: the first guests come into view */
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400);
    const box = await p.evaluate(() => ({ wide: Math.max(document.documentElement.scrollWidth - innerWidth, innerWidth - screen.width), low: Math.min(...[...document.querySelectorAll('.stat, .seg--three span')].map(x => x.getBoundingClientRect().height)), cut: [...document.querySelectorAll('.stat span, .seg--three span')].filter(x => x.scrollWidth > x.clientWidth + 1).length }));
    if (w < 700) await p.tap('[data-show="wedding"]'); else await p.click('[data-show="wedding"]'); await p.waitForTimeout(900);
    const top = await p.evaluate(() => document.querySelector('[data-rows] .g').getBoundingClientRect().top / innerHeight);
    ok(w + ' wide', box.wide <= 0 && box.low >= 44 && !box.cut && top < .75, `${taps} taps matched · lowest button ${box.low.toFixed(0)}px · sideways ${box.wide}px · cut words ${box.cut} · first guest at ${(top * 100).toFixed(0)}% of the screen`);
    if (SHOTS) { await p.evaluate(() => document.querySelector('[data-toast]').style.display = 'none'); await p.screenshot({ path: path.join(OUT, `guests-${w}-wedding.png`) }); await p.evaluate(() => scrollTo(0, 0)); await pick('bride'); await press('opened'); await p.waitForTimeout(900); await p.mouse.move(1, 1); await p.screenshot({ path: path.join(OUT, `guests-${w}-opened.png`), fullPage: true }); }
    await c.close();
  }
  ok('no script errors', !errors.length, errors.join(' | ')); await b.close(); srv.close();
  console.log(failed ? 'GUEST LIST: ' + failed + ' FAILED' : 'GUEST LIST: PASS'); process.exit(failed ? 1 : 0);
})();
