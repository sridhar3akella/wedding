/* Creating an invite from start to finish (2026-12-27: it broke for a day and no check ever pressed the button).  node tests/create.js
   The creator page presses its own buttons and backend/Code.gs, the real sheet script, answers against a made-up sheet in memory. The guest sheet is never reached.
   Both guest tabs are tried full (no empty row: what broke) and with room, with the script as it is and as it was deployed on 27 Dec (no guard in get()). */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const HEAD = days => ['Guest / Family Name', 'Name in Telugu / Hindi', '& Family', 'Invite Language', 'Group', 'Phone', 'Total Pax', 'Engagement', 'Home Functions', ...days, 'Invite Sent', 'Opened', 'RSVP', 'Replied', 'Coming (pax)', 'Haldi', 'Puja', 'Sangeet', 'Wedding', 'Wants to Help', 'Message To', 'Message', 'Maybe Because', 'Invite Link', 'Invite Code', 'Added By', 'Notes'];
const TABS = { 'Guests - Sridhar': HEAD(['Wedding Day 1', 'Sat Evening', 'Wedding Day 2']), 'Guests - Manasa': HEAD(['20th Evening', '21st Morning Breakfast', '21st Afternoon Lunch']) };

function makeSheet(name, head, room) {
  const rows = [['Guest List'], [], head.slice()], there = ['Test Old'];
  rows.push([...there]); for (let i = 0; i < room; i++) rows.push([]); if (room) rows.push(['Test Last']);
  const max = 1000, blank = v => v === undefined || v === '';
  const at = (r, c) => (rows[r - 1] || [])[c - 1] === undefined ? '' : rows[r - 1][c - 1];
  const put = (r, c, v) => { if (r > max) throw new Error('out of bounds'); while (rows.length < r) rows.push([]); rows[r - 1][c - 1] = v; };
  return {
    rows, getName: () => name, getMaxRows: () => max, getLastColumn: () => head.length,
    insertColumnAfter: c => { rows.forEach(r => { if (r.length > c) r.splice(c, 0, undefined); }); head.splice(c, 0, ''); },
    getLastRow: () => { for (let r = rows.length; r; r--) if (rows[r - 1].some(v => !blank(v))) return r; return 0; },
    appendRow: a => rows.push(a.slice()),
    getDataRange: () => ({ getValues: () => Array.from({ length: rows.length }, (_, i) => Array.from({ length: rows[0].length }, (_, j) => at(i + 1, j + 1))) }),
    getRange: (r, c, nr = 1, nc = 1) => { const grid = f => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => f(r + i, c + j)));
      return { getValues: () => grid(at), getFormulas: () => grid(() => ''), setValue(v) { put(r, c, v); return this; }, setFormula: v => put(r, c, v), clearContent() { grid((y, x) => put(y, x, '')); return this; }, setNote() { return this; }, setDataValidation() { return this; } }; }
  };
}
function script(code, room) {
  const sheets = {}; for (const n in TABS) sheets[n] = makeSheet(n, TABS[n], room);
  sheets['Website RSVPs'] = makeSheet('Website RSVPs', [], 0);
  const rule = { requireValueInList: () => rule, build: () => rule };
  const ctx = {
    Logger: { log() {} },
    SpreadsheetApp: { flush() {}, getActiveSpreadsheet:() => ({ getSheetByName: n => sheets[n] || null }), newDataValidation: () => rule },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => k === 'ADMIN_KEY' ? 'test' : null }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: {}, createTextOutput: s => ({ setMimeType: () => s }) }, Utilities: { sleep() {} }
  };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  return { sheets, setup: () => ctx.setup(), post: body => ctx.doPost({ postData: { contents: body } }), guest: id => JSON.parse(ctx.doGet({ parameter: { action: 'guest', id } })),
    /* every named row the test made, as name -> the row's cells by header */
    made: () => Object.keys(TABS).flatMap(n => sheets[n].rows.slice(3).filter(r => r[0] && !/^Test (Old|Last)$/.test(r[0])).map(r => ({ tab: n, ...Object.fromEntries(TABS[n].map((h, i) => [h, r[i] === undefined ? '' : r[i]])) }))) };
}

/* Manasa's tab has one "20th Evening" column and no "Sat Evening", so there Puja and Sangeet always go together */
const seen = w => ['haldi', 'puja', 'sangeet', 'wedding'].filter(e => w.events.includes(e) || (w.side === 'bride' && (e === 'puja' || e === 'sangeet') && (w.events.includes('puja') || w.events.includes('sangeet'))));
let failed = 0; const ok = (what, good, more) => { if (!good) failed++; console.log((good ? 'pass  ' : 'FAIL  ') + what + (good || !more ? '' : '  ' + more)); };
/* deployed on 31 Dec (Sridhar), without 1 Jan's list of open replies. The 27 Dec script, which crashed on a Wedding sent with the add, is no longer live and no longer covered */
const now = fs.readFileSync(path.join(ROOT, 'backend/Code.gs'), 'utf8'), asDeployed = now.replace('return { ok: true, guests: out, others: others };', 'return { ok: true, guests: out };');

(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURI(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }).listen(0);
  const home = 'http://localhost:' + srv.address().port, b = await chromium.launch();
  ok('the deployed-script copy really is the older one', asDeployed !== now);
  for (const [which, code] of [['script now', now], ['script as deployed 31 Dec', asDeployed]]) for (const room of [0, 3]) {
    const gs = script(code, room), errors = [], tag = `${which}, ${room ? 'tab with empty rows' : 'tab full'}: `;
    let lose = false, drop = false, fake = false;
    const c =await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage();
    p.on('pageerror', e => errors.push(e.message));
    await c.route(u => u.origin !== home, rt => { if (!/script\.google/.test(rt.request().url())) return rt.abort(); const adding = /admin\.add/.test(rt.request().postData()); if (adding && drop) return rt.abort(); if (adding && fake) return rt.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, guests: [{ id: 'nowhere', name: 'Test Jaya', side: 'groom' }] }) }); const body = gs.post(rt.request().postData()); if (lose&& /admin\.add/.test(rt.request().postData())) { lose = false; return rt.abort(); } return rt.fulfill({ contentType: 'application/json', body }); });
    await p.addInitScript(() => sessionStorage.setItem('wed-key', 'test'));
    await p.goto(home + '/create/'); await p.waitForSelector('[data-form="one"] [data-submit]');
    const want = [];
    for (const [name, side, events] of [['Test Asha', 'groom', ['wedding']], ['Test Bharat', 'bride', ['wedding']], ['Test Chitra', 'groom', ['haldi', 'puja', 'sangeet', 'wedding']], ['Test Dev', 'bride', ['puja', 'wedding']], ['Test Esha', 'groom', ['sangeet']]]) {
      await p.evaluate(([name, side, events]) => { const f = document.querySelector('[data-form="one"]'); f.name.value = name; f.querySelector(`input[name=side][value=${side}]`).checked = true; f.querySelectorAll('input[name=events]').forEach(x => { x.checked = events.includes(x.value); }); f.querySelector('[data-submit]').click(); }, [name, side, events]);
      await p.waitForFunction(() => !document.querySelector('[data-result]').hidden || !document.querySelector('[data-form="one"] [data-err]').hidden, null, { timeout: 8000 }).catch(() => {});
      const s = await p.evaluate(() => ({ done: !document.querySelector('[data-result]').hidden, err: document.querySelector('[data-form="one"] [data-err]').hidden ? '' : document.querySelector('[data-form="one"] [data-err]').textContent, link: document.querySelector('[data-r-link]').value, shown: document.querySelector('[data-r-name]').textContent }));
      ok(tag + 'Create invite for ' + name, s.done && !s.err && s.shown === name, s.err);
      want.push({ name, side, events, link: s.link });
      const msg = await p.inputValue('[data-r-msg]'), line = msg.split('\n').find(x => x.startsWith('✨'));
      ok(tag + 'no blessing line in the message', !msg.includes('Your presence is our blessing'), msg);
      ok(tag + 'the line above the link is ' + (side === 'bride' ? 'hers' : 'his'), line === '✨ We made this invitation for you. Open the link' + (side === 'bride' ? ':' : ', and RSVP!'), line);
      await p.evaluate(() => document.querySelector('[data-another]').click());
    }
    /* 2027-01-02 (Sridhar: adding one guest takes a while): the list is read while the name is typed, so the tap costs the add and one read back, and nothing else */
    const calls = [], note = r => { if (/script\.google/.test(r.url())) calls.push(JSON.parse(r.postData()).action); };
    p.on('request', note);
    await p.fill('[data-form="one"] [name=name]', 'Test Quick'); await p.waitForTimeout(300);
    const typing = calls.splice(0).join();
    await p.evaluate(() => { const f = document.querySelector('[data-form="one"]'); f.querySelectorAll('input[name=events]').forEach(x => { x.checked = x.value === 'sangeet' || x.value === 'wedding'; }); f.querySelector('input[name=side][value=groom]').checked = true; f.querySelector('[data-submit]').click(); });
    await p.waitForFunction(() => !document.querySelector('[data-result]').hidden, null, { timeout: 8000 }).catch(() => {});
    const tapped = calls.slice(0, 2).join();
    ok(tag + 'one guest: the list is read while typing, then add and read back only', typing === 'admin.list' && tapped === 'admin.add,admin.list' && !calls.includes('admin.update'), typing + ' | ' + calls.join());
    p.off('request', note);
    want.push({ name: 'Test Quick', side: 'groom', events: ['sangeet', 'wedding'], link: await p.inputValue('[data-r-link]') });
    await p.evaluate(() => document.querySelector('[data-another]').click());
    await p.click('[data-tab="bulk"]');
    await p.evaluate(() => { const f = document.querySelector('[data-form="bulk"]'); f.lines.value = 'Test Farhan\nTest Gita\nTest Hari'; f.querySelectorAll('input[name=events]').forEach(x => { x.checked = x.value === 'wedding' || x.value === 'haldi'; }); f.querySelector('.btn').click(); });
    await p.waitForSelector('[data-bulk-out]:not([hidden])', { timeout: 8000 }).catch(() => {});
    ok(tag + 'Add many makes three', await p.evaluate(() => !document.querySelector('[data-bulk-out]').hidden && document.querySelector('[data-form="bulk"] [data-err]').hidden));
    for (const name of ['Test Farhan', 'Test Gita', 'Test Hari']) want.push({ name, side: 'groom', events: ['haldi', 'wedding'] });
    /* the sheet saves but its answer is lost: trying again asks first (the test says no) and makes no second copy */
    const asked = []; p.on('dialog', d => { asked.push(d.message()); d.dismiss(); });
    const tryIndu = () => p.evaluate(() => { document.querySelector('[data-tab="add"]').click(); const f = document.querySelector('[data-form="one"]'); f.name.value = 'Test Indu'; f.querySelector('[data-submit]').click(); });
    lose = true; await tryIndu(); await p.waitForFunction(() => [...document.querySelectorAll('.g__name')].some(x => x.textContent === 'Test Indu'), null, { timeout: 8000 }).catch(() => {});
    /* 2026-12-31: every detail the same is never written again, and the invite that is there is put up; only the name the same is asked about */
    await p.evaluate(() => document.querySelector('[data-another]').click()); await tryIndu(); await p.waitForFunction(() => !document.querySelector('[data-result]').hidden, null, { timeout: 8000 }).catch(() => {});
    const again = await p.textContent('[data-r-for]');
    ok(tag + 'a retry after a lost answer adds nothing and shows the invite there is', !asked.length && /Already in your guest list/.test(again), again);
    await p.evaluate(() => document.querySelector('[data-another]').click());
    await p.evaluate(() => { document.querySelector('[data-form="one"] [name=phone]').value = '9848012345'; }); await tryIndu(); await p.waitForTimeout(900);
    ok(tag + 'the same name with another number asks first', asked.length === 1 && /Test Indu is already/.test(asked[0]), asked.join(' | '));
    await p.click('[data-tab="bulk"]');
    const rowsNow = gs.made().length;
    await p.evaluate(() => { document.querySelector('[data-bulk-more]').click(); const f = document.querySelector('[data-form="bulk"]'); f.lines.value = 'Test Farhan\nTest  gita'; f.querySelectorAll('input[name=events]').forEach(x => { x.checked = x.value === 'wedding' || x.value === 'haldi'; }); f.querySelector('.btn').click(); });
    await p.waitForFunction(() => !document.querySelector('[data-form="bulk"] [data-err]').hidden, null, { timeout: 8000 }).catch(() => {});
    const bulkSaid = await p.textContent('[data-form="bulk"] [data-err]');
    ok(tag + 'Add many does not write exact copies', /nothing was added: Test Farhan, Test {1,2}gita/.test(bulkSaid) && gs.made().length === rowsNow && asked.length === 1, bulkSaid);
    await p.click('[data-tab="add"]');
    const all = gs.made(), indu = all.filter(g => g['Guest / Family Name'] === 'Test Indu'), made = all.filter(g => g['Guest / Family Name'] !== 'Test Indu');
    ok(tag + 'and makes no second copy', indu.length === 1, String(indu.length));
    ok(tag + 'one row each, no half-made or second copies', made.length === want.length, made.map(g => g['Guest / Family Name']).join(', '));
    for (const w of want) {
      const row = made.find(g => g['Guest / Family Name'] === w.name) || {}, look = row['Invite Code'] ? gs.guest(row['Invite Code']) : {};
      ok(tag + w.name + ' opens their invite with the right events', row.tab === (w.side === 'bride' ? 'Guests - Manasa' : 'Guests - Sridhar') && look.ok && look.guest.name === w.name && look.guest.events.join() === seen(w).join() && (!w.link || w.link.includes('g=' + row['Invite Code'])), JSON.stringify(look));
    }
    if (which === 'script now') { /* a blessing written on several lines stays on several lines in the sheet, and is never a formula */
      const asha = made.find(g => g['Guest / Family Name'] === 'Test Asha');
      gs.post(JSON.stringify({ action: 'rsvp', id: asha['Invite Code'], answers: { wedding: 'yes' }, count: 1, message: '=Congratulations\r\nto you both', messageTo: 'couple' }));
      const said = gs.made().find(g => g['Guest / Family Name'] === 'Test Asha').Message;
      ok(tag + 'a message keeps its lines', said === "'=Congratulations\nto you both", JSON.stringify(said));
      const log = gs.sheets['Website RSVPs']; log.rows.length = 0; log.appendRow(['When', 'Invite Code', 'Name', 'Side', 'Haldi', 'Puja', 'Sangeet', 'Wedding', 'Coming (pax)', 'Maybe Because', 'Message To', 'Message', 'Wants to Help', 'Language']);
      for (const count of [1, 3]) gs.post(JSON.stringify({ action: 'rsvp', id: '', name: 'Test Walkin', answers: { wedding: 'yes' }, count }));
      const others = JSON.parse(gs.post(JSON.stringify({ action: 'admin.list', key: 'test' }))).others;
      ok(tag + 'a reply with no invite reaches the creator, the latest one', others.length === 1 && others[0].name === 'Test Walkin' && others[0].count === 3 && others[0].wedding === 'yes', JSON.stringify(others));
    }
    /* 2026-12-31 (Sridhar): added means in the sheet. A save that never arrives, or an "ok" with no row behind it, is never shown as an invite, is said out loud after a reload too, and Add again finishes it */
    const state = () => p.evaluate(() => ({ invite: !document.querySelector('[data-result]').hidden, err: document.querySelector('[data-form="one"] [data-err]').textContent, warn: document.querySelector('[data-unsaved]').hidden ? '' : document.querySelector('[data-unsaved-text]').textContent }));
    const inSheet = n => gs.made().filter(g => g['Guest / Family Name'] === n).length;
    for (const [name, how] of [['Test Jaya', 'the answer is ok but no row was written'], ['Test Kiran', 'the request never arrives']]) {
      if (name === 'Test Jaya') fake = true; else drop = true;
      await p.evaluate(n => { document.querySelector('[data-tab="add"]').click(); document.querySelector('[data-another]').click(); const f = document.querySelector('[data-form="one"]'); f.name.value = n; f.querySelector('[data-submit]').click(); }, name);
      await p.waitForFunction(() => !document.querySelector('[data-unsaved]').hidden, null, { timeout: 8000 }).catch(() => {});
      let s = await state();
      ok(tag + how + ': no invite shown, and it says so', !s.invite && /NOT saved/.test(s.err) && s.warn.includes(name) && !inSheet(name), JSON.stringify(s));
      fake = drop = false;
      await p.reload(); await p.waitForFunction(() => !document.querySelector('[data-unsaved]').hidden, null, { timeout: 8000 }).catch(() => {});
      ok(tag + how + ': still said after closing the page', (await state()).warn.includes(name));
      await p.click('[data-unsaved-again]'); await p.click('[data-form="one"] [data-submit]');
      await p.waitForFunction(() => !document.querySelector('[data-result]').hidden, null, { timeout: 8000 }).catch(() => {});
      s = await state();
      ok(tag + how + ': Add again puts them in the sheet, once', s.invite && !s.warn && inSheet(name) === 1, JSON.stringify(s));
    }
    ok(tag + 'no script errors', !errors.length, errors.join(' | '));
    await c.close();
  }
  /* the rest of the script, asked directly: setup, Puja and Sangeet apart on both tabs, and deleting */
  {
    const gs = script(now, 0), ask = (action, more) => JSON.parse(gs.post(JSON.stringify({ action, key: 'test', ...more })));
    gs.setup(); gs.setup(); /* twice: the second run must add nothing */
    const heads = gs.sheets['Guests - Manasa'].rows[2];
    ok('setup adds one "Sat Evening" after "20th Evening" on Manasa\'s tab', heads.filter(h => h === 'Sat Evening').length === 1 && heads.indexOf('Sat Evening') === heads.indexOf('20th Evening') + 1);
    for (const side of ['groom', 'bride']) for (const ev of ['puja', 'sangeet']) {
      const id = ask('admin.add', { guests: [{ name: 'Test ' + side + ev, side, events: [ev], lang: 'en', max: 2 }] }).guests[0].id;
      ok(side + ' picked ' + ev + ' only, invited to that only', gs.guest(id).guest.events.join() === ev, gs.guest(id).guest.events.join());
    }
    const old = ask('admin.list').guests.find(g => g.name === 'Test Old' && g.side === 'groom'); /* typed by hand: no "Added By" */
    ok('a hand-typed or half-saved guest can be deleted', ask('admin.delete', { id: old.id }).ok && !gs.guest(old.id).ok && ask('admin.list').guests.every(g => g.id !== old.id));
    const one = ask('admin.add', { guests: [{ name: 'Test Stale', side: 'groom', events: ['wedding'], lang: 'en', max: 2 }] }).guests[0].id;
    const stale = JSON.parse(gs.post(JSON.stringify({ action: 'rsvp', id: one, answers: { puja: 'yes' }, count: 1 })));
    ok('a reply for a function they are no longer invited to does not mark them Not Attending', stale.error === 'not found' && ask('admin.list').guests.find(g => g.id === one).rsvp_status === '', JSON.stringify(stale));
    /* a name wiped by hand leaves its sent tick and reply on the row: the next guest added there starts clean */
    const sr = gs.sheets['Guests - Sridhar'], head = sr.rows[2], wiped = ask('admin.add', { guests: [{ name: 'Test Wiped', side: 'groom', events: ['wedding'] }] }).guests[0].id;
    ask('admin.update', { id: wiped, fields: { sent: true } }); gs.post(JSON.stringify({ action: 'rsvp', id: wiped, answers: { wedding: 'yes' }, count: 1, message: 'hello' }));
    const at = sr.rows.findIndex(r => r[0] === 'Test Wiped'); sr.rows[at][0] = '';
    const next = ask('admin.add', { guests: [{ name: 'Test Next', side: 'groom', events: ['wedding'] }] }).guests[0].id, got = ask('admin.list').guests.find(g => g.id === next);
    ok('a guest added into a wiped row is not sent, opened or replied', sr.rows[at][0] === 'Test Next' && !got.sent_at && !got.opened_at && !got.rsvp_status && !got.message && !got.wedding && head.includes('Invite Sent'), JSON.stringify(got));
    ok('a wrong passphrase gets nothing', ask('admin.list', { key: 'nope' }).ok === false);
  }
  /* 2026-12-27, bug jackpot: what Add many reads from a pasted list, and what goes out to a guest */
  {
    const gs = script(now, 3), c = await b.newContext(), p = await c.newPage(), asked = [], errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await c.route(u => u.origin !== home, rt => /script\.google/.test(rt.request().url()) ? rt.fulfill({ contentType: 'application/json', body: gs.post(rt.request().postData()) }) : rt.abort());
    p.on('dialog', d => { asked.push(d.message()); d.accept(); });
    await p.addInitScript(() => sessionStorage.setItem('wed-key', 'test'));
    await p.goto(home + '/create/'); await p.click('[data-tab="bulk"]');
    await p.fill('[data-form="bulk"] textarea', 'Ravi 98480.12345\nSita (9848012346)\n9848012347 Gopal\n9848012348\nDr. Rao, Hyderabad, 98480 12349\n1.Kiran 9848012350\nMeena 98480 12351 / 98480 12352\nLakshmi\nLakshmi');
    await p.click('[data-form="bulk"] .btn'); await p.waitForSelector('[data-bulk-out]:not([hidden])');
    const got = await p.$$eval('.b__who', a => a.map(x => [x.querySelector('.b__name').textContent, (x.querySelector('.b__no') || {}).textContent || ''].join(' ').trim()));
    ok('Add many reads odd lines', got.join('; ') === 'Ravi 9848012345; Sita 9848012346; Gopal 9848012347; Dr. Rao, Hyderabad 9848012349; Kiran 9848012350; Meena 9848012351; Lakshmi', got.join('; '));
    ok('Add many asks about a nameless line, and writes a line repeated exactly only once', asked.length === 2 && /9848012348/.test(asked[0]) && /Lakshmi/.test(asked[1]), asked.join(' | '));
    const m = await p.evaluate(() => [Share.message({ lang: 'te', name: 'Ravi', native: 'రవి గారు', events: ['haldi'], side: 'bride' }, 'x'), Share.message({ lang: 'en', name: 'Sharma family', family: true, events: ['haldi', 'wedding'], side: 'groom' }, 'x'), Share.brideFirst({ host: 'sridhar', herFirst: true })]);
    ok('one "garu", one "family", and the Haldi says whose home', !/గారు గారికి/.test(m[0]) && m[0].includes('మానస గారి ఇంటి వద్ద') && m[1].includes('Dear Sharma family,') && m[1].includes("Sridhar's family home") && m[2] === false, m.join('\n'));
    /* coming back from WhatsApp reloads the page: with the remembered list it must still work */
    errors.length = 0; await p.reload(); await p.waitForSelector('[data-form="bulk"]', { state: 'attached' }); await p.click('[data-tab="list"]');
    ok('after a reload the tabs still work, and the send list is back', !errors.length && await p.$eval('[data-pane="list"]', x => !x.hidden) && (await p.$$('.b__name')).length === 7, errors.join(' | '));
    await c.close();
  }
  /* 2026-12-28 (Sridhar: never "invite-lakshmi.pdf" again): the name of every file that leaves the site, pressed for real, both ways out: the phone's share sheet and a plain download */
  {
    const gs = script(now, 3), errors = [], WHO = 'A Wedding Invite for Lakshmi & Family';
    for (const phone of [true, false]) {
      const c = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }), p = await c.newPage(), tag = phone ? 'share sheet: ' : 'download: ';
      p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
      await c.route(u => u.origin !== home, rt => /script\.google/.test(rt.request().url()) ? rt.fulfill({ contentType: 'application/json', body: gs.post(rt.request().postData()) }) : rt.abort());
      await p.addInitScript(share => { sessionStorage.setItem('wed-key', 'test'); window.sent = []; window.kept = {};
        Object.defineProperty(navigator, 'canShare', { configurable: true, value: share ? () => true : undefined });
        Object.defineProperty(navigator, 'share', { configurable: true, value: d => { d.files.forEach(f => { sent.push(f.name); kept[f.name] = f; }); return Promise.resolve(); } });
        const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (!this.download) return click.call(this); fetch(this.href).then(r => r.blob()).then(b => { kept[this.download] = b; sent.push(this.download); }); };
      }, phone);
      const press = async (sel, want) => { await p.evaluate(s => { sent.length = 0; document.querySelector(s).click(); }, sel); await p.waitForFunction(() => sent.length, null, { timeout: 40000 }).catch(() => {}); const got = (await p.evaluate(() => sent)).join('; '); ok(tag + want, got === want, got); };
      await p.goto(home + '/create/'); await p.waitForSelector('[data-form="one"] [data-submit]');
      await p.evaluate(() => { const f = document.querySelector('[data-form="one"]'); f.name.value = 'Lakshmi'; f.family.checked = true; f.querySelector('[data-submit]').click(); });
      await p.waitForSelector('[data-result]:not([hidden])');
      await press('[data-dl-pdf]', WHO + '.pdf');
      const pdf = await p.evaluate(async n => { const t = await kept[n].text(), h = (t.match(/\/Title <FEFF([0-9A-F]+)>/) || [])[1] || ''; return h.replace(/..../g, x => String.fromCharCode(parseInt(x, 16))); }, WHO + '.pdf');
      ok(tag + 'the title inside the PDF is the same', pdf === WHO, pdf);
      await press('[data-dl-img]', WHO + '.jpg'); await press('[data-dl-sticker]', 'A Wedding Sticker for Lakshmi & Family.webp');
      await p.evaluate(() => { sent.length = 0; document.querySelector('[data-dl-video]').click(); }); await p.waitForFunction(() => sent.length, null, { timeout: 40000 }).catch(() => {});
      const film = (await p.evaluate(() => sent)).join('; '); ok(tag + 'the video', film === WHO + '.webm' || film === WHO + '.mp4', film);
      /* 2026-12-31: Share on WhatsApp sends words alone, so WhatsApp draws the link's preview card: no picture, the message with its link */
      const wa = async tag2 => { const r = await p.evaluate(() => { const o = window.open; let u = ''; window.open = x => { u = x; }; sent.length = 0; document.querySelector('[data-share]').click(); window.open = o; return { u, files: sent.length, msg: document.querySelector('[data-r-msg]').value }; });
        ok(tag2, /^https:\/\/wa\.me\/\d*\?text=/.test(r.u) && decodeURIComponent(r.u.split('?text=')[1]) === r.msg && /http/.test(r.msg) && !r.files, r.u.slice(0, 80)); };
      await wa(tag + 'Share on WhatsApp sends the words and link, no picture');
      /* the general invites: one from each side and the joint one, with every kind of file, and nothing saved to the sheet */
      const rowsBefore = gs.made().length;
      for (const [from, order, link, events] of [['sridhar', 'Sridhar & Manasa', '/', 4], ['manasa', 'Manasa & Sridhar', '/manasa/', 4], ['both', 'Sridhar & Manasa', '/both/', 3]]) {
        await p.evaluate(f => { document.querySelector('[data-another]').click(); document.querySelector(`[data-general=${f}]`).click(); }, from);
        const r = await p.evaluate(() => ({ link: document.querySelector('[data-r-link]').value, msg: document.querySelector('[data-r-msg]').value, sent: document.querySelector('.sent-toggle').hidden, edit: document.querySelector('[data-edit-current]').hidden }));
        ok(tag + 'general invite, ' + from + ': its link, greeting and events', r.link === home + link && r.msg.includes('To our dear family and friends,') && ['Haldi', 'Puja', 'Sangeet', 'The Wedding'].filter(e => r.msg.includes(e)).length === events && r.msg.includes('Haldi') === (events === 4) && r.msg.includes('our children') === (from === 'both') && r.sent && r.edit, r.link + '\n' + r.msg);
        await press('[data-dl-pdf]', 'A Wedding Invite from ' + order + '.pdf'); await press('[data-dl-img]', 'A Wedding Invite from ' + order + '.jpg'); await press('[data-dl-sticker]', 'A Wedding Sticker from ' + order + '.webp');
      }
      await wa(tag + 'general invite: Share on WhatsApp sends the words and link');
      /* 2026-12-28: Telugu + English, from each side and both: English facts, Telugu blessings, శ్రీ and శ్రీమతి for the parents, and the link's language */
      await p.evaluate(() => { document.querySelector('[data-another]').click(); document.querySelector('[data-form="one"] input[name=lang][value="te-en"]').click(); });
      for (const [from, link] of [['sridhar', '/'], ['manasa', '/manasa/'], ['both', '/both/']]) {
        await p.evaluate(f => { document.querySelector('[data-another]').click(); document.querySelector(`[data-general=${f}]`).click(); }, from);
        const r = await p.evaluate(() => ({ link: document.querySelector('[data-r-link]').value, msg: document.querySelector('[data-r-msg]').value }));
        ok(tag + 'Telugu + English, ' + from, r.link === home + link + '?lang=te-en' && r.msg.startsWith(await p.evaluate(() => T.blessing.te)) && r.msg.includes('To our dear family and friends,') && r.msg.includes('Sunday, 21 February') && !r.msg.includes(await p.evaluate(() => T.presence.te)) && !/Your presence|\bSri |\bSmt |ఫిబ్రవరి/.test(r.msg) && (from !== 'both' || (r.msg.match(/శ్రీమతి/g) || []).length === 2), r.link + '\n' + r.msg);
        await press('[data-dl-pdf]', 'A Wedding Invite from ' + (from === 'manasa' ? 'Manasa & Sridhar' : 'Sridhar & Manasa') + '.pdf');
      }
      await p.evaluate(() => { document.querySelector('[data-another]').click(); document.querySelector('[data-form="one"] input[name=lang][value="en"]').click(); });
      ok(tag + 'general invites leave the guest sheet alone', gs.made().length === rowsBefore);
      await p.evaluate(() => document.querySelector('[data-another]').click());
      await p.click('[data-tab="bulk"]'); await p.evaluate(() => { document.querySelector('[data-form="bulk"]').family.checked = false; }); await p.fill('[data-form="bulk"] textarea', phone ? 'Ravi 9848000001\nravi 9848000002\nSita 9848000003' : 'Ravi 9848000011\nravi 9848000012\nSita 9848000013'); await p.click('[data-form="bulk"] .btn'); await p.waitForSelector('[data-bulk-out]:not([hidden])');
      await press('[data-bulk-zip]', 'Wedding Invites.zip');
      const inside = await p.evaluate(async () => { await new Promise(r => setTimeout(r, 300)); return Object.keys((await JSZip.loadAsync(kept['Wedding Invites.zip'])).files).join('; '); });
      ok(tag + 'the pictures in the zip', inside === 'A Wedding Invite for Ravi.jpg; A Wedding Invite for ravi (2).jpg; A Wedding Invite for Sita.jpg; Messages to Send.txt', inside);
      if (phone) for (const [name, want, more] of [
        ['Lakshmi', 'Invite for Lakshmi'], ['LAKSHMI Devi', 'Invite for LAKSHMI Devi & Family', { family: 'yes' }], ['Ravi garu & family', 'Invite for Ravi garu & Family', { family: 'yes' }], ['Sharma family', 'Invite for Sharma family', { family: 'yes' }],
        ['Ravi, Sita, Arjun & Priya', 'Invite for Ravi, Sita, Arjun & Priya'], ['Ravi/Sita', 'Invite for Ravi, Sita'], ['Ravi S/o Rao', 'Invite for Ravi S-o Rao'], ['Dr. K. Rao Jr.', 'Invite for Dr. K. Rao Jr'], ['A:B*C? <D> "E" | F\\G\n', "Invite for A, BC D 'E', F, G"],
        ['రవి గారు', 'Invite for రవి గారు & Family', { family: true }], ['अर्जुन और प्रिया', 'Invite for अर्जुन और प्रिया'], ['', 'Invite for లక్ష్మి', { native: 'లక్ష్మి' }], ['', 'Invite from Manasa & Sridhar', { host: 'manasa' }], ['???', 'Invite from Sridhar & Manasa'],
        ['O\u2019Brien \ud83c\udf38', 'Invite for O\u2019Brien \ud83c\udf38'], ['\u202eRavi\u200b', 'Invite for Ravi'], ['Lakshmi', 'Invite for Lakshmi & Family', { native: 'లక్ష్మి', lang: 'te', family: 'yes' }]]) {
        const got = await p.evaluate(([name, more]) => Share.title({ name, ...more }), [name, more]); ok('name of a file for ' + JSON.stringify(name), got === 'A Wedding ' + want, got);
      }
      if (phone) for (const long of ['Venkata Satyanarayana Murthy Chakravarthula, Lakshmi, Ravi, Sita, Arjun, Priya, Kiran and Meena', 'వెంకట సత్యనారాయణ మూర్తి చక్రవర్తుల '.repeat(4), 'ల'.repeat(200)]) {
        const got = await p.evaluate(n => Share.title({ name: n, family: true }) + ' (2).webm', long); ok('a very long name still fits a phone, and ends after a whole word', Buffer.byteLength(got) < 230 && / & Family \(2\)\.webm$/.test(got) && !/[\s,&]\s& Family/.test(got) && (!long.includes(' ') || long.split(/[\s,]+/).includes(got.replace(' & Family (2).webm', '').split(/[\s,]+/).pop())), got);
      }
      for (const [at, order] of [['/', 'Sridhar & Manasa'], ['/?from=manasa', 'Manasa & Sridhar']]) {
        await p.goto(home + at); await p.waitForFunction(() => window.T && document.querySelector('.cover')); await p.waitForTimeout(500);
        for (const [ics, want] of [['all', ''], ['wedding', ''], ['haldi', 'Haldi at '], ['puja', 'Puja at '], ['sangeet', 'Sangeet at ']]) {
          await p.evaluate(i => { const x = document.createElement('button'); x.className = 'try-ics'; x.dataset.ics = i; document.querySelectorAll('.try-ics').forEach(o => o.remove()); document.body.appendChild(x); }, ics); await press('.try-ics', want + order + "'s Wedding.ics");
        }
      }
      await c.close();
    }
    ok('naming files: no script errors', !errors.length, errors.join(' | '));
  }
  /* 2026-12-31 (Sridhar saw a save "fail" that had gone in): an answer lost after the sheet wrote is never a failure, and a change that never arrives still is */
  {
    const gs = script(now, 3), errors = [], c = await b.newContext(), p = await c.newPage();
    let lose = () => false, never = () => false;
    p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    await c.route(u => u.origin !== home, rt => {
      if (!/script\.google/.test(rt.request().url())) return rt.abort();
      const d = JSON.parse(rt.request().postData());
      if (never(d)) return rt.abort();
      const body = gs.post(rt.request().postData()); /* the sheet has it before the answer is dropped */
      if (lose(d)) return rt.fulfill({ contentType: 'text/html', body: '<html>Sorry, unable to open the file</html>' });
      return rt.fulfill({ contentType: 'application/json', body });
    });
    await p.addInitScript(() => { sessionStorage.setItem('wed-key', 'test'); window.open = () => null; window.said = []; window.CHECK_WAITS = [200, 300, 400, 500, 1500]; });
    await p.goto(home + '/create/'); await p.waitForSelector('[data-form="one"] [data-submit]');
    await p.evaluate(() => new MutationObserver(() => said.push(document.querySelector('[data-toast]').textContent)).observe(document.querySelector('[data-toast]'), { childList: true }));
    const said = () => p.evaluate(() => said.splice(0).join(' | '));
    const row = () => gs.made().find(g => g['Guest / Family Name'] === 'Test Lost') || {};
    const screen = () => p.evaluate(() => ({ invite: !document.querySelector('[data-result]').hidden, sent: document.querySelector('[data-r-sent]').checked, warn: document.querySelector('[data-unsaved]').hidden ? '' : document.querySelector('[data-unsaved-text]').textContent, err: document.querySelector('[data-form="one"] [data-err]').hidden ? '' : document.querySelector('[data-form="one"] [data-err]').textContent }));
    /* added, the Wedding tick's answer lost */
    lose = d => d.action === 'admin.add' || (d.action === 'admin.update' && !!d.fields.events);
    await p.evaluate(() => { const f = document.querySelector('[data-form="one"]'); f.name.value = 'Test Lost'; f.querySelector('[data-submit]').click(); });
    await p.waitForFunction(() => !document.querySelector('[data-result]').hidden, null, { timeout: 20000 }).catch(() => {});
    let v = await screen();
    ok('lost answers on adding: the invite shows, nothing is called failed', v.invite && !v.warn && !v.err && row()['Wedding Day 2'] === 'Yes', JSON.stringify(v));
    await p.waitForTimeout(500); await said();
    /* sent mark: the answer is lost */
    lose = d => d.action === 'admin.update'; await p.click('[data-share]'); await p.waitForTimeout(3000);
    let heard = await said(); v = await screen();
    ok('a sent mark whose answer is lost stays ticked and says nothing', v.sent && row()['Invite Sent'] === 'Yes' && !/sent tick|save/.test(heard), heard);
    /* unticking never arrives: that one did fail */
    lose = () => false; never = d => d.action === 'admin.update'; await p.click('.sent-toggle'); await p.waitForTimeout(4000);
    heard = await said(); v = await screen();
    ok('a sent mark that never arrives is said to have failed', v.sent && row()['Invite Sent'] === 'Yes' && /did not save/.test(heard), heard);
    /* refused once (a busy sheet), then fine */
    let n = 0; never = d => d.action === 'admin.update' && !n++; await p.click('.sent-toggle'); await p.waitForTimeout(4000);
    heard = await said(); v = await screen(); never = () => false;
    ok('one refused try is tried again, quietly', !v.sent && row()['Invite Sent'] === 'No' && !/did not save|confirm/.test(heard), heard + ' ' + row()['Invite Sent']);
    /* an edit whose answer is lost */
    lose = d => d.action === 'admin.update';
    await p.click('[data-edit-current]'); await p.fill('[data-form="one"] [name=phone]', '9848077777'); await p.click('[data-form="one"] [data-submit]');
    await p.waitForFunction(() => !document.querySelector('[data-result]').hidden, null, { timeout: 20000 }).catch(() => {});
    v = await screen();
    ok('an edit whose answer is lost is shown as saved', v.invite && !v.err && String(row().Phone) === '9848077777', JSON.stringify(v));
    /* the sheet cannot be read back after an add: not called missing, and found once it answers */
    let dark = true; lose = () => false; never = d => dark && d.action === 'admin.list' && gs.made().some(g => g['Guest / Family Name'] === 'Test Dark');
    await p.evaluate(() => { document.querySelector('[data-another]').click(); const f = document.querySelector('[data-form="one"]'); f.name.value = 'Test Dark'; f.querySelector('[data-submit]').click(); });
    await p.waitForFunction(() => !document.querySelector('[data-form="one"] [data-err]').hidden, null, { timeout: 30000 }).catch(() => {});
    v = await screen(); dark = false;
    ok('unreadable for long after adding: only "not confirmed", nothing called failed', !v.warn && /^Not confirmed yet/.test(v.err) && !v.invite, JSON.stringify(v));
    await p.waitForFunction(() => !document.querySelector('[data-result]').hidden, null, { timeout: 30000 }).catch(() => {});
    v = await screen();
    ok('and the invite comes up when the sheet answers', v.invite && !v.warn && !v.err && gs.made().filter(g => g['Guest / Family Name'] === 'Test Dark').length === 1, JSON.stringify(v));
    /* unreadable for a moment: not a word, the invite just comes */
    let misses = 0; never = d => d.action === 'admin.list' && gs.made().some(g => g['Guest / Family Name'] === 'Test Slow') && misses++ < 3;
    await p.evaluate(() => { document.querySelector('[data-another]').click(); const f = document.querySelector('[data-form="one"]'); f.name.value = 'Test Slow'; f.querySelector('[data-submit]').click(); });
    await p.waitForFunction(() => !document.querySelector('[data-result]').hidden, null, { timeout: 30000 }).catch(() => {});
    v = await screen(); never = () => false;
    ok('unreadable for a moment: no error at all, the invite shows', v.invite && !v.warn && !v.err && misses >= 3, JSON.stringify(v) + misses);
    ok('lost answers: no script errors', !errors.length, errors.join(' | '));
    await c.close();
  }
  /* 2026-12-31: the number of people beside a phone number in Add many, and a line that could be either is asked about, with nothing written */
  {
    const gs = script(now, 3), c = await b.newContext(), p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await c.route(u => u.origin !== home, rt => /script\.google/.test(rt.request().url()) ? rt.fulfill({ contentType: 'application/json', body: gs.post(rt.request().postData()) }) : rt.abort());
    await p.addInitScript(() => sessionStorage.setItem('wed-key', 'test'));
    await p.goto(home + '/create/'); await p.click('[data-tab="bulk"]');
    const put = async t => { await p.fill('[data-form="bulk"] textarea', t); await p.click('[data-form="bulk"] .btn'); };
    for (const line of ['Test Um 1 917 555 0123', 'Test Uk 44 7911 123456', 'Test Us 1 202 555 0123', 'Test Big 45 98480 12345']) {
      await p.evaluate(() => { document.querySelector('[data-form="bulk"] [data-err]').textContent = ''; }); await put(line); await p.waitForTimeout(300);
      const said = await p.textContent('[data-form="bulk"] [data-err]');
      ok('either reading: ' + line + ' is asked about, nothing written', said.includes(line) && !gs.made().length, said);
    }
    const lines = [['Test A 4 98480 12345', '9848012345', 4], ['Test B 12 98480 12346', '9848012346', 12], ['Test C 3 +91 98480 12347', '+919848012347', 3], ['Test D 98480 12348 5', '9848012348', 5], ['+91 98480 12349 6 Test E', '+919848012349', 6],
      ['Test F 0 98480 12350', '9848012350', 2], ['Test G +1 202 555 0123', '+12025550123', 2], ['Test H +65 8123 4567', '+6581234567', 2], ['Test I 98 480 12 351', '9848012351', 2], ['Test J 91 98480 12352', '919848012352', 2], ['Flat 12 Test K 9848012353', '9848012353', 2]];
    await put(lines.map(l => l[0]).join('\n')); await p.waitForSelector('[data-bulk-out]:not([hidden])', { timeout: 8000 }).catch(() => {});
    const got = gs.made().map(g => [g['Guest / Family Name'], String(g.Phone).replace(/^'/, ''), g['Total Pax']].join('|')).sort().join('; ');
    const want = lines.map((l, i) => [i === 10 ? 'Flat 12 Test K' : 'Test ' + 'ABCDEFGHIJ'[i], l[1], l[2]].join('|')).sort().join('; ');
    ok('people and numbers are read apart', got === want, got);
    ok('counting lines: no script errors', !errors.length, errors.join(' | '));
    await c.close();
  }
  /* 2026-12-31, bug hunt: sent marks that fail, a namesake's row, an edit with no day ticked, the voice switch, the language after a reload */
  {
    const gs = script(now, 3), errors = [], c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), sent = [];
    let failSent = false, noTick = false, noList = false;
    p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    await c.route(u => u.origin !== home, rt => {
      if (!/script\.google/.test(rt.request().url())) return rt.abort();
      const d = JSON.parse(rt.request().postData()); sent.push(d);
      if (noTick && d.action === 'admin.update' && d.fields.events) return; /* never answered: the page is closed while it waits */
      if (failSent && d.action === 'admin.update' && 'sent' in d.fields) return rt.abort();
      if (noList && d.action === 'admin.list' && sent.some(x => x.action === 'admin.update' && x.fields.events)) return rt.abort();
      return rt.fulfill({ contentType: 'application/json', body: gs.post(rt.request().postData()) });
    });
    const ask = (action, more) => JSON.parse(gs.post(JSON.stringify({ action, key: 'test', by: 'Sridhar', ...more })));
    await p.addInitScript(() => { sessionStorage.setItem('wed-key', 'test'); window.open = () => null; });
    await p.goto(home + '/create/'); await p.waitForSelector('[data-form="one"] [data-submit]');
    const make = async (name, more) => { await p.evaluate(([name, more]) => { document.querySelector('[data-tab="add"]').click(); document.querySelector('[data-another]').click(); const f = document.querySelector('[data-form="one"]'); f.name.value = name; if (more) f.phone.value = more; f.querySelector('[data-submit]').click(); }, [name, more]); await p.waitForFunction(() => !document.querySelector('[data-result]').hidden, null, { timeout: noTick ? 1500 : 8000 }).catch(() => {}); };
    const row = n => ask('admin.list').guests.filter(g => g.name === n);
    noList = true; await make('Test Tick'); noList = false;
    const chips = await p.evaluate(() => [...document.querySelectorAll('.g')].filter(x => x.textContent.includes('Test Tick')).map(x => x.querySelector('.g__evs').textContent).join());
    ok('hunt: the list has the Wedding even when the next read fails', /Wedding/.test(chips), chips);
    await p.click('[data-share]'); await p.waitForTimeout(500);
    failSent = true; await p.click('[data-share]'); await p.waitForTimeout(800); failSent = false;
    ok('hunt: a failed "send again" leaves a sent guest sent', await p.isChecked('[data-r-sent]') && !!row('Test Tick')[0].sent_at);
    /* a namesake already there, in a later row, without the Wedding; the new one's tick is lost and the page closed */
    ask('admin.add', { guests: [{ name: 'Test Pad', side: 'groom', events: ['wedding'] }, { name: 'Test Twin', side: 'groom', events: ['puja'] }] });
    ask('admin.delete', { id: row('Test Pad')[0].id });
    noTick = true; await p.evaluate(() => { document.querySelector('[data-another]').click(); document.querySelector('[data-form="one"] [name=phone]').value = '9848011111'; }); await make('Test Twin', '9848011111'); await p.waitForTimeout(500);
    p.once('dialog', () => {}); noTick = false; await p.reload(); await p.waitForTimeout(1500);
    const twins = row('Test Twin').map(g => g.events + (g.phone ? ' new' : ' old')).sort().join('; ');
    ok('hunt: a lost Wedding tick is finished on the new guest, never on a namesake', twins === 'puja old; wedding new', twins);
    ask('admin.add', { guests: [{ name: 'Test Bare', side: 'groom', events: [] }] });
    await p.click('[data-tab="list"]'); await p.click('[data-refresh]'); await p.waitForTimeout(700);
    await p.evaluate(() => [...document.querySelectorAll('.g')].find(x => x.textContent.includes('Test Bare')).querySelector('[data-act=edit]').click());
    await p.fill('[data-form="one"] [name=phone]', '0065 8123 4567'); await p.click('[data-form="one"] [data-submit]'); await p.waitForTimeout(900);
    const bare = row('Test Bare')[0];
    ok('hunt: a guest with no day ticked can have their number saved, 00 read as +', bare.phone.replace(/^'/, '') === '+6581234567' && bare.events === '', JSON.stringify([bare.phone, bare.events]));
    await p.evaluate(() => { document.querySelector('[data-another]').click(); document.querySelector('[data-general=sridhar]').click(); });
    const mine = await p.inputValue('[data-r-msg]');
    await p.evaluate(() => document.querySelector('input[name=as][value=" parents"]').click());
    const theirs = await p.inputValue('[data-r-msg]');
    ok('hunt: flipping to "My parents" redraws the invite on screen', !/our son/.test(mine) && /our son/.test(theirs), theirs.slice(0, 200));
    await p.evaluate(() => { document.querySelector('input[name=as][value=""]').click(); document.querySelector('[data-another]').click(); document.querySelector('[data-form="one"] input[name=lang][value=te]').click(); });
    await p.reload(); await p.waitForTimeout(600);
    ok('hunt: the language picked is still picked after a reload', await p.evaluate(() => [...document.querySelectorAll('input[name=lang]:checked')].map(x => x.value).join()) === 'te,te');
    ok('hunt: no script errors', !errors.length, errors.join(' | '));
    await c.close();
  }
  /* 2026-12-28 (Sridhar): the general invite greets "our dear family and friends" on one line inside the arch card, and the parents speak of "our" son or daughter */
  {
    const c = await b.newContext({ viewport: { width: 280, height: 800 } }), p = await c.newPage(); await c.route(u => u.origin !== home, rt => rt.abort());
    for (const lang of ['en', 'te', 'hi-en']) for (const [host, child] of [['', 'son'], ['&from=manasa', 'daughter']]) {
      await p.goto(home + '/?lang=' + lang + host); await p.waitForFunction(() => document.querySelector('[data-dear-host] .tx__p')); await p.evaluate(() => document.fonts.ready);
      const rows = [];
      for (const w of [280, 320, 375, 390, 430, 768, 1440]) {
        await p.setViewportSize({ width: w, height: Math.max(800, w + 200) }); /* always upright: the page starts again when it is turned */ await p.waitForTimeout(60);
        rows.push(await p.evaluate(w => { const e = document.querySelector('[data-dear-host] .tx__p'), r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), d = e.closest('.dear').getBoundingClientRect(); return { w, clear: Math.round(Math.min(t.left - d.left, d.right - t.right)), lines: Math.round(t.height / parseFloat(getComputedStyle(e).lineHeight)) }; }, w));
      }
      const said = await p.evaluate(() => [document.querySelector('[data-dear-host]').textContent, document.querySelector('[data-host-inv]').textContent]);
      ok(lang + (host ? ' (Manasa\'s side)' : '') + ': "' + said[0] + '" on one line, clear each side ' + rows.map(r => r.w + ': ' + r.clear + 'px').join(', '), rows.every(r => r.clear >= 0 && r.lines <= 1), JSON.stringify(rows));
      if (lang === 'en') ok('the parents say: ' + said[1], said[1] === 'warmly invite you to the wedding of our ' + child);
    }
    /* the joint invite: both sets of parents, "our children", no Haldi (each family has its own at home), in the list and in the reply form; the plain link is as before */
    for (const [at, names, evs] of [['/both/', 2, 'puja,sangeet,wedding'], ['/', 1, 'haldi,puja,sangeet,wedding']]) for (const lang of ['en', 'te', 'hi-en']) {
      await p.setViewportSize({ width: 390, height: 844 });
      await p.goto(home + at + '?lang=' + lang); await p.waitForFunction(() => document.querySelector('[data-dear-host] .tx__p'));
      const r = await p.evaluate(() => { const t = s => document.querySelector(s); return { from: location.search, hosts: document.querySelectorAll('[data-host-hosts] .hon').length / 2 /* Sri and Smt: one pair for each set of parents */, inv: t('[data-host-inv]').textContent, rel: t('[data-host-rel]').hidden && t('[data-host-before]').hidden && t('[data-host-par]').hidden, evs: [...document.querySelectorAll('[data-days-list] [data-ev]')].map(e => e.dataset.ev), want: T.hostInviteBoth[document.documentElement.lang], asked: [...document.querySelectorAll('.reply__form input[type=radio][value=yes]')].map(x => x.name) }; });
      const joint = names === 2; ok((joint ? 'joint' : 'main') + ' link, ' + lang + ': hosts, wording and events', r.hosts === names && (r.inv === r.want) === joint && r.rel === joint && [...new Set(r.evs)].join() === evs && r.asked.some(n => /haldi/.test(n)) !== joint, JSON.stringify(r));
    }
    await c.close();
  }
  await b.close(); srv.close();
  console.log(failed ? 'CREATE AN INVITE: ' + failed + ' FAILED' : 'CREATE AN INVITE: PASS'); process.exit(failed ? 1 : 0);
})();
