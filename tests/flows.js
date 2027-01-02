/* The five flows that would hurt most if they broke, each used like a real person, on a phone, end to end:
     node tests/flows.js              all of it
     node tests/flows.js rsvp invite  only those flows (rsvp, invite, create, manage, login, buttons)
   The guest page and the creator share one made-up sheet in memory, with backend/Code.gs (the real sheet script) answering (tests/sheet.js).
   The real guest sheet is never reached: its address is answered here, and blocked in the browser as well.
   After every save the page is reloaded and the data looked for again, on the page and in the sheet's row.
   KNOWN = a real bug found by these tests and not fixed yet. It is printed on every run and does not fail it; once fixed, the run says so and the mark comes off. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const { script } = require('./sheet');
const ROOT = path.resolve(__dirname, '..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };
const CODE = fs.readFileSync(path.join(ROOT, 'backend/Code.gs'), 'utf8');
const ONLY = process.argv.slice(2);
let failed = 0, passed = 0; const known = [], fixed = [];
const ok = (good, what, more) => { if (good) passed++; else failed++; console.log((good ? 'pass  ' : 'FAIL  ') + what + (good || more === undefined ? '' : '  ' + (typeof more === 'string' ? more : JSON.stringify(more)))); };
const bug = (works, what) => { (works ? fixed : known).push(what); console.log((works ? 'FIXED ' : 'KNOWN ') + what); };
const wait = ms => new Promise(r => setTimeout(r, ms));
let home, browser;

/* one made-up world: a sheet, and any number of phones looking at it */
function world() {
  const gs = script(CODE, 3);
  const log = gs.sheets['Website RSVPs']; log.rows.length = 0; log.appendRow(['When', 'Invite Code', 'Name', 'Side', 'Haldi', 'Puja', 'Sangeet', 'Wedding', 'Coming (pax)', 'Maybe Because', 'Message To', 'Message', 'Wants to Help', 'Language']);
  const w = { gs, posts: [], gets: [], escaped: [], answer: null, errors: [] };
  w.ask = (action, more) => JSON.parse(gs.post(JSON.stringify({ action, key: 'test', ...more })));
  w.add = (name, more) => w.ask('admin.add', { by: (more && more.by) || 'Sridhar', guests: [{ name, side: 'groom', lang: 'en', events: ['wedding'], max: 4, ...more }] }).guests[0].id;
  w.row = name => gs.made().filter(g => g['Guest / Family Name'] === name);
  w.log = name => gs.sheets['Website RSVPs'].rows.filter(r => r[2] === name);
  w.sent = action => w.posts.filter(p => p.action === action);
  w.phone = async (o = {}) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: true });
    await c.route(u => u.origin !== home, async rt => {
      const rq = rt.request(), u = new URL(rq.url());
      if (u.hostname !== 'script.google.com') { w.escaped.push(u.hostname); return rt.abort().catch(() => {}); }
      let body;
      if (rq.method() === 'POST') { const p = JSON.parse(rq.postData()); w.posts.push(p); body = (w.answer && w.answer(p)) || gs.post(rq.postData()); }
      else { w.gets.push(u.search); body = JSON.stringify(gs.guest(u.searchParams.get('id'))); }
      if (body === 'drop') return rt.abort().catch(() => {});
      return rt.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: typeof body === 'string' ? body : JSON.stringify(body) }).catch(() => {});
    });
    const p = await c.newPage();
    p.on('pageerror', e => w.errors.push(e.message));
    p.dialogs = []; p.sayNo = false;
    p.on('dialog', d => { p.dialogs.push(d.message()); (p.sayNo && d.type() === 'confirm' ? d.dismiss() : d.accept()).catch(() => {}); });
    await p.addInitScript(() => { window.CHECK_WAITS = [100, 200, 300]; window.opened = []; window.open = u => { window.opened.push(u); return null; }; window.copied = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window.copied = t; return Promise.resolve(); } } }); });
    p.setDefaultTimeout(o.timeout || 10000);
    return p;
  };
  return w;
}
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false);
const shown = (p, s) => p.locator(s).first().isVisible();
const text = (p, s) => p.locator(s).first().innerText();

/* ---------------------------------------------------------------- the guest's page */
async function openInvite(p, url) {
  await p.goto(url); await p.locator('.cover__open').click();
  await p.waitForSelector('body.is-open'); await p.waitForSelector('.rq', { state: 'attached' }); await wait(500);
}
const link = (id, more) => home + '/?g=' + id + (more || '');
const choice = (p, ev, a) => p.locator(`label:has(input[name="ev-${ev}"][value="${a}"])`);
/* the first tap on "No" dodges away on purpose (a shy No in js/invite.js); the second one counts */
async function answer(p, ev, a) { await choice(p, ev, a).click(); if (a === 'no' && !await p.isChecked(`input[name="ev-${ev}"][value="no"]`)) await choice(p, ev, a).click(); }
const send = p => p.locator('.reply__form button[type="submit"]').click();
const events = p => p.$$eval('.rq input[value="yes"]', a => a.map(i => i.name.slice(3)).join());
const thanked = p => until(p, () => !document.querySelector('.reply__done').hidden);

/* ---------------------------------------------------------------- the creator */
async function signIn(p, who = 'Sridhar', key = 'test') {
  await p.goto(home + '/create/');
  await p.locator(`.lock__form label:has(input[value="${who}"])`).click();
  await p.locator('.lock__form input[name="key"]').fill(key);
  await p.locator('.lock__form button[type="submit"]').click();
}
async function inApp(p, who) { await signIn(p, who); await p.waitForSelector('[data-view="app"]:not([hidden])'); await wait(300); }
const tab = (p, t) => p.locator(`.tabs [data-tab="${t}"]`).click();
const guestRow = (p, name) => p.locator('[data-rows] .g').filter({ has: p.locator('.g__name', { hasText: name }) });
async function guestList(p) { await p.reload(); await p.waitForSelector('[data-view="app"]:not([hidden])'); await tab(p, 'list'); await p.locator('[data-refresh]').click(); await wait(500); }
const form = '[data-form="one"] ';
const tick = (p, ev, on) => p.locator(form + `input[name="events"][value="${ev}"]`).setChecked(on, { force: true });
const resultUp = p => until(p, () => !document.querySelector('[data-result]').hidden);
const formErr = p => p.$eval(form + '[data-err]', e => e.hidden ? '' : e.textContent);
const toasted = p => p.$eval('[data-toast]', e => e.textContent);

const FLOWS = {};

/* 1. A GUEST REPLIES */
FLOWS.rsvp = async () => {
  const w = world(), id = w.add('Test Ravi', { events: ['haldi', 'puja', 'wedding'], max: 3 });
  const p = await w.phone(); await openInvite(p, link(id, '&n=Test+Ravi&l=en'));
  await send(p); await wait(300);
  ok(!w.sent('rsvp').length && await shown(p, '.reply__miss'), 'rsvp: Send with nothing picked sends nothing and says what is missing');
  await answer(p, 'haldi', 'yes'); await send(p); await wait(300);
  ok(!w.sent('rsvp').length, 'rsvp: one day of three picked still sends nothing');
  await choice(p, 'puja', 'no').click();
  ok(!await p.isChecked('input[name="ev-puja"][value="no"]'), 'rsvp: "No" dodges the first tap');
  await wait(400); await choice(p, 'puja', 'no').click();
  ok(await p.isChecked('input[name="ev-puja"][value="no"]'), 'rsvp: and gives in on the second');
  await answer(p, 'wedding', 'yes');
  await p.locator('#rs-count').fill('99'); await p.locator('#rs-count').blur();
  ok(await p.inputValue('#rs-count') === '3', 'rsvp: 99 people on an invite for 3 becomes 3', await p.inputValue('#rs-count'));
  await p.locator('#rs-count').fill('-4'); await p.locator('#rs-count').blur();
  ok(await p.inputValue('#rs-count') === '1', 'rsvp: -4 people becomes 1', await p.inputValue('#rs-count'));
  await p.locator('[data-step="1"]').click();
  const words = '=HYPERLINK("x") <img src=x onerror="window.pwned=1"> see you';
  await p.locator('label:has(input[name="messageTo"][value="families"])').click();
  await p.locator('#rs-msg').fill(words);
  await p.locator('label.crew .crew__btn').click();
  await p.locator('.reply__form button[type="submit"]').dblclick();
  ok(await thanked(p), 'rsvp: the guest is thanked'); await wait(600);
  ok(w.sent('rsvp').length === 1 && w.log('Test Ravi').length === 1, 'rsvp: a double tap on Send is one reply', [w.sent('rsvp').length, w.log('Test Ravi').length]);
  let r = w.row('Test Ravi')[0];
  ok(r.RSVP === 'Attending' && r.Haldi === 'Yes' && r.Puja === 'No' && r.Wedding === 'Yes' && r.Sangeet === '' && r['Coming (pax)'] === 2 && r['Message To'] === 'The families' && r['Wants to Help'] === 'Yes' && !!r.Replied, 'rsvp: every answer is in their row of the sheet', r);
  ok(r.Message === "'" + words || r.Message === words, 'rsvp: their message is in the sheet, and not as a formula', r.Message);
  ok(String(r.Message).startsWith("'"), 'rsvp: a message starting with = is held as text');
  await p.reload(); await p.locator('.cover__open').click(); await thanked(p);
  ok(await shown(p, '.reply__done') && /2 coming/.test(await text(p, '[data-sum]')), 'rsvp: after a reload the same reply is shown');
  const other = await w.phone(); await openInvite(other, link(id));
  ok(await shown(other, '.reply__done') && /2 coming/.test(await text(other, '[data-sum]')), 'rsvp: on another phone, with nothing remembered, the reply comes back from the sheet');

  const maker = await w.phone(); await inApp(maker); await tab(maker, 'list');
  await until(maker, () => /Coming · 2/.test(document.querySelector('[data-rows]').textContent));
  await maker.addStyleTag({ content: '.guests .g{content-visibility:visible!important}' }); /* rows far from the screen are not drawn (css/create.css), and then have no words to read */
  const seen = await guestRow(maker, 'Test Ravi').innerText();
  ok(/Coming · 2/.test(seen) && seen.includes('see you') && /Helping hand/.test(seen) && /opened/.test(seen), 'rsvp: the creator list shows the reply, the message, the help offered and that it was opened', seen);
  ok(!await maker.evaluate(() => window.pwned) && !await p.evaluate(() => window.pwned), 'rsvp: a message with code in it is only ever words');

  await p.locator('[data-change]').click();
  /* a real sheet drops the ' that holds a message as text; the made-up one keeps it */
  ok((await p.inputValue('#rs-msg')).replace(/^'/, '') === words && await p.isChecked('input[name="ev-haldi"][value="yes"]'), 'rsvp: changing starts from what they said');
  await answer(p, 'wedding', 'maybe'); await p.locator('#rs-maybe').fill('Exam that week'); await send(p);
  await until(p, () => !document.querySelector('.reply__done').hidden); await wait(600);
  r = w.row('Test Ravi')[0];
  ok(r.Wedding === 'Maybe' && r['Maybe Because'] === 'Exam that week' && w.row('Test Ravi').length === 1, 'rsvp: the change replaces the row\'s answers', r);
  await p.reload(); await p.locator('.cover__open').click(); await thanked(p);
  ok(/Maybe/.test(await text(p, '[data-sum]')), 'rsvp: and the change is still there after a reload');

  /* the sheet says no: nothing may claim it went */
  const id2 = w.add('Test Sita'), q = await w.phone(); await openInvite(q, link(id2));
  w.answer = m => m.action === 'rsvp' ? { ok: false, error: 'Lock timeout' } : null;
  await answer(q, 'wedding', 'yes'); await send(q); await wait(1500);
  ok(!await shown(q, '.reply__done') && await shown(q, '.reply__err'), 'rsvp: when the sheet refuses, no thank-you, and it says so');
  ok(w.row('Test Sita')[0].RSVP === 'Pending', 'rsvp: and the row is untouched');
  w.answer = null; await send(q);
  ok(await thanked(q) && w.row('Test Sita')[0].RSVP === 'Attending', 'rsvp: tapping Send again gets it in');

  /* from the general link: no row, only the log */
  const g = await w.phone(); await openInvite(g, home + '/');
  const before = w.sent('rsvp').length;
  for (const e of ['haldi', 'puja', 'sangeet', 'wedding']) await answer(g, e, 'yes');
  await send(g); await wait(300);
  ok(w.sent('rsvp').length === before && !await shown(g, '.reply__done'), 'rsvp: on the general link, no name means nothing is sent');
  await g.locator('#rs-name').fill('   '); await send(g); await wait(300);
  ok(w.sent('rsvp').length === before, 'rsvp: a name of spaces is no name');
  await g.locator('#rs-name').fill('Test Walkin'); await send(g);
  ok(await thanked(g) && w.log('Test Walkin').length === 1, 'rsvp: with a name it is logged in "Website RSVPs"');
  await g.reload(); await g.locator('.cover__open').click(); await thanked(g);
  ok(await shown(g, '.reply__done'), 'rsvp: and shown as sent after a reload');
  await maker.locator('[data-refresh]').click();
  ok(await until(maker, () => /Test Walkin/.test(document.querySelector('[data-others-rows]').textContent)), 'rsvp: the creator lists it under replies without an invite');
  /* two different people who type the same name */
  const g2 = await w.phone(); await openInvite(g2, home + '/');
  for (const e of ['haldi', 'puja', 'sangeet', 'wedding']) await answer(g2, e, 'no');
  await g2.locator('#rs-name').fill('Test Walkin'); await send(g2); await thanked(g2);
  await maker.locator('[data-refresh]').click(); await wait(800);
  ok(w.log('Test Walkin').length === 2, 'rsvp: both replies under one name are kept in the sheet');
  bug(await maker.locator('[data-others-rows] .g').count() === 2, 'two people replying from the general link under the same name: the creator shows only the later one (openReplies in backend/Code.gs)');
  ok(!w.errors.length && !w.escaped.includes('script.googleusercontent.com'), 'rsvp: no script errors', w.errors);
};

/* 2. A PERSONAL LINK SHOWS THE RIGHT INVITE */
FLOWS.invite = async () => {
  const w = world();
  const cases = [
    ['Test Home His', { side: 'groom', events: ['haldi', 'wedding'] }, 'en'],
    ['Test Home Hers', { side: 'bride', events: ['haldi', 'puja', 'sangeet', 'wedding'], by: 'Manasa' }, 'en'],
    ['Test Wed Only', { side: 'groom', events: ['wedding'] }, 'en'],
    ['Test Telugu', { side: 'groom', events: ['sangeet'], lang: 'te' }, 'te'],
    ['Test Hindi', { side: 'groom', events: ['puja', 'wedding'], lang: 'hi-en' }, 'hi']
  ];
  const venues = { groom: "Sridhar's", bride: "Manasa's" };
  for (const [name, more, lang] of cases) {
    const id = w.add(name, more), p = await w.phone(); await openInvite(p, link(id));
    ok(await events(p) === more.events.join() && (await p.$$('[data-days-list] .tl__evs > *')).length === more.events.length, `invite: ${name} sees ${more.events.join(', ')} and nothing else`, await events(p));
    ok((await text(p, '[data-dear-host]')).includes(name), `invite: ${name} is greeted by name`, await text(p, '[data-dear-host]'));
    ok(await p.getAttribute('html', 'lang') === lang, `invite: ${name} reads it in ${lang}`, await p.getAttribute('html', 'lang'));
    if (more.events.includes('haldi')) {
      const days = await text(p, '[data-days-list]'), mine = venues[more.side], theirs = venues[more.side === 'bride' ? 'groom' : 'bride'];
      ok(days.replace(/\u2019/g, "'").includes(mine) && !days.replace(/\u2019/g, "'").includes(theirs), `invite: ${name}'s Haldi is at their own side's home`, days);
    }
    ok(!!w.row(name)[0].Opened, `invite: opening it is marked in ${name}'s row`);
    await p.reload(); await p.locator('.cover__open').click(); await p.waitForSelector('.rq', { state: 'attached' }); await wait(300);
    ok(await events(p) === more.events.join(), `invite: ${name}, the same after a reload`, await events(p));
    await p.context().close();
  }
  /* a name typed with "+ family" greets and messages the same way in every language (2027-01-02) */
  const plus = w.add('Test Plus + family', { lang: 'te', events: ['wedding'] }), pp = await w.phone(); await openInvite(pp, link(plus));
  ok(!(await text(pp, '[data-dear-host]')).includes('+'), 'invite: "+ family" is not left in the name', await text(pp, '[data-dear-host]'));
  await pp.context().close();

  /* the general message names the same home for the Haldi as its link shows (2027-01-02: "Manasa's family home") */
  const m = await w.phone(); await m.goto(home + '/create/');
  const said = await m.evaluate(() => window.Share.message({ general: true, herFirst: true, name: '', lang: 'en', events: [] }, 'L'));
  ok(said.includes("Manasa's family home") && !said.includes('our family homes'), 'invite: a general message from her side names her family home for the Haldi', said);
  await m.context().close();

  const id = w.add('Test Changed', { events: ['wedding'] }), p = await w.phone(); await openInvite(p, link(id));
  w.ask('admin.update', { id, fields: { events: ['puja', 'wedding'], name: 'Test Renamed' } });
  await p.reload(); await p.locator('.cover__open').click(); await until(p, () => document.querySelectorAll('.rq').length === 2);
  ok(await events(p) === 'puja,wedding' && (await text(p, '[data-dear-host]')).includes('Test Renamed'), 'invite: a change made in the creator reaches a phone that had the old one', await events(p));

  const odd = w.add('<b onclick="x">Test Tag</b>', {}), t = await w.phone(); await openInvite(t, link(odd));
  ok(await t.locator('[data-dear-host] b').count() === 0 && (await text(t, '[data-dear-host]')).includes('<b'), 'invite: a name with code in it is only ever words');
  const u = await w.phone(); await openInvite(u, link('nosuchcode'));
  ok((await events(u)).split(',').length === 4 && await shown(u, '[data-open-only]'), 'invite: a wrong code is the general invite, and asks who they are');
  const gone = w.add('Test Gone', { events: ['puja'] }); w.ask('admin.delete', { id: gone });
  const d = await w.phone(); await openInvite(d, link(gone));
  ok(!(await text(d, '[data-dear-host]')).includes('Test Gone'), 'invite: a deleted guest\'s link no longer greets them');
  ok(!w.errors.length, 'invite: no script errors', w.errors);
};

/* 3. MAKING AN INVITE (lost answers, duplicates and Add many are in tests/create.js) */
FLOWS.create = async () => {
  const w = world(), p = await w.phone(); await inApp(p);
  const submit = p.locator('[data-submit]'), name = p.locator(form + '[name="name"]');
  await submit.click(); await wait(300);
  ok(!w.sent('admin.add').length, 'create: no name, nothing added');
  await name.fill('    '); await submit.click(); await wait(500);
  ok(!w.sent('admin.add').length, 'create: a name of spaces adds nothing');
  ok(!!await formErr(p), 'create: a name of only spaces is answered, not ignored');
  await name.fill('Test Nobody'); await tick(p, 'wedding', false); await submit.click(); await wait(400);
  ok(!w.sent('admin.add').length && /event/i.test(await formErr(p)), 'create: no event ticked, nothing added, and it says why', await formErr(p));

  await name.fill('Test Lakshmi'); await p.locator(form + '[name="phone"]').fill('098480 12345');
  await tick(p, 'wedding', true); await tick(p, 'puja', true);
  await submit.dblclick();
  ok(await resultUp(p), 'create: the invite is shown'); await wait(600);
  ok(w.row('Test Lakshmi').length === 1 && w.sent('admin.add').length === 1, 'create: a double tap makes one row', w.row('Test Lakshmi').length);
  const url = await p.inputValue('[data-r-link]'), msg = await p.inputValue('[data-r-msg]');
  ok(url.includes('g=' + w.row('Test Lakshmi')[0]['Invite Code']) && msg.includes(url), 'create: the link is their row\'s, and the message carries it', url);
  await p.locator('[data-copy]').click();
  ok(await p.evaluate(() => window.copied) === url, 'create: Copy copies that link');
  const guest = await w.phone(); await openInvite(guest, url);
  ok(await events(guest) === 'puja,wedding' && (await text(guest, '[data-dear-host]')).includes('Test Lakshmi'), 'create: the link opens their invite');

  await guestList(p);
  ok(await guestRow(p, 'Test Lakshmi').count() === 1, 'create: after a reload they are in the guest list');
  await guestRow(p, 'Test Lakshmi').locator('[data-act="share"]').click(); await resultUp(p);
  ok(!(await p.isChecked('[data-r-sent]')), 'create: nothing is marked sent until it is shared');
  await p.locator('[data-share]').click(); await wait(800);
  const wa = await p.evaluate(() => window.opened[0] || '');
  ok(wa.startsWith('https://wa.me/919848012345?text=') && decodeURIComponent(wa.split('text=')[1]).includes('g=' + w.row('Test Lakshmi')[0]['Invite Code']), 'create: WhatsApp opens their number with their link', wa.slice(0, 60));
  ok(w.row('Test Lakshmi')[0]['Invite Sent'] === 'Yes', 'create: and the row says sent');
  await guestList(p);
  ok(/Sent/.test(await guestRow(p, 'Test Lakshmi').innerText()), 'create: still sent after a reload');

  await tab(p, 'add'); await p.locator(form + '[name="name"]').fill('Test Short'); await p.locator(form + '[name="phone"]').fill('12345'); await p.locator('[data-submit]').click(); await wait(1500);
  ok(!w.row('Test Short').length, 'create: a phone number of 5 digits is not accepted');

  await tab(p, 'bulk');
  const n = w.sent('admin.add').length;
  await p.locator('[data-form="bulk"] .btn').click(); await wait(400);
  ok(w.sent('admin.add').length === n, 'create: Add many with an empty box adds nothing');
  ok(!!(await p.$eval('[data-form="bulk"] [data-err]', e => e.hidden ? '' : e.textContent)), 'create: Add many with an empty box says why nothing happened');
  await p.locator('[data-form="bulk"] textarea').fill('Test Bulk One 98480 11111\nTest Bulk Two');
  await p.locator('[data-form="bulk"] .btn').dblclick();
  await p.waitForSelector('[data-bulk-out]:not([hidden])'); await wait(600);
  ok(w.row('Test Bulk One').length === 1 && w.row('Test Bulk Two').length === 1, 'create: Add many, double tapped, makes each once');
  await guestList(p);
  ok(await guestRow(p, 'Test Bulk').count() === 2, 'create: both are there after a reload');
  ok(!w.errors.length, 'create: no script errors', w.errors);
};

/* 4. EDITING, TICKING AND DELETING GUESTS */
FLOWS.manage = async () => {
  const w = world(), id = w.add('Test Edit', { max: 2 }), keep = w.add('Test Keep'), del = w.add('Test Delete');
  const p = await w.phone(); await inApp(p); await tab(p, 'list');
  const edit = async () => { await guestRow(p, 'Test Edit').locator('[data-act="edit"]').click(); await p.waitForSelector('[data-cancel-edit]:not([hidden])'); };
  await edit();
  await p.locator(form + '[name="name"]').fill(''); await p.locator('[data-submit]').click(); await wait(400);
  ok(!w.sent('admin.update').length && w.row('Test Edit').length === 1, 'manage: the name cannot be saved empty');
  await p.locator(form + '[name="name"]').fill('Test Edited'); await p.locator(form + '[name="phone"]').fill('9848022222');
  await p.locator(form + '[name="max"]').fill('5'); await tick(p, 'haldi', true);
  await p.locator('[data-submit]').dblclick(); await resultUp(p); await wait(800);
  let r = w.row('Test Edited')[0] || {};
  ok(r['Invite Code'] === id && r.Phone === '9848022222' && r['Total Pax'] === 5 && r['Home Functions'] === 'Yes' && !w.row('Test Edit').length, 'manage: Save changes that row, keeping its code', r);
  await guestList(p);
  const now = await guestRow(p, 'Test Edited').innerText();
  ok(/up to 5/.test(now) && /Haldi/.test(now), 'manage: the change is there after a reload', now);
  const guest = await w.phone(); await openInvite(guest, link(id));
  ok(await events(guest) === 'haldi,wedding' && (await text(guest, '[data-dear-host]')).includes('Test Edited'), 'manage: and on their invite');

  const box = n => guestRow(p, n).locator('[data-pick]');
  await box('Test Keep').check(); await p.locator('[data-sel-sent]').click(); await wait(1200);
  ok(w.row('Test Keep')[0]['Invite Sent'] === 'Yes' && w.row('Test Delete')[0]['Invite Sent'] !== 'Yes', 'manage: Mark sent ticks the picked one only');
  await guestList(p);
  ok(/✓ Sent/.test(await guestRow(p, 'Test Keep').innerText()), 'manage: still ticked after a reload');
  await box('Test Keep').check(); await p.locator('[data-sel-unsent]').click(); await wait(1200); await guestList(p);
  ok(w.row('Test Keep')[0]['Invite Sent'] === 'No' && !/✓ Sent/.test(await guestRow(p, 'Test Keep').innerText()), 'manage: Not sent takes the tick off, and it stays off');

  p.sayNo = true; await guestRow(p, 'Test Delete').locator('[data-act="del"]').click(); await wait(800);
  ok(/Test Delete/.test(p.dialogs.slice(-1)[0] || '') && w.row('Test Delete').length === 1 && !w.sent('admin.delete').length, 'manage: Delete asks first, by name, and Cancel deletes nothing');
  p.sayNo = false;
  w.answer = m => m.action === 'admin.delete' ? { ok: false, error: 'Service error' } : null;
  await guestRow(p, 'Test Delete').locator('[data-act="del"]').click(); await wait(2500);
  ok(w.row('Test Delete').length === 1 && /could not be deleted/.test(p.dialogs.slice(-1)[0] || '') && await guestRow(p, 'Test Delete').count() === 1, 'manage: a delete the sheet refuses is not shown as done', p.dialogs.slice(-1)[0]);
  w.answer = null;
  await guestRow(p, 'Test Delete').locator('[data-act="del"]').dblclick(); await wait(1500);
  ok(!w.row('Test Delete').length && w.row('Test Keep').length === 1 && w.row('Test Edited').length === 1, 'manage: Delete removes that one and no other');
  await guestList(p);
  const left = (await p.locator('[data-rows] .g__name').allInnerTexts()).join();
  ok(!/Test Delete/.test(left) && /Test Keep/.test(left) && /Test Edited/.test(left), 'manage: gone after a reload, the others still there', left);

  /* a save the sheet refuses is never called saved */
  await edit().catch(() => {});
  await guestRow(p, 'Test Keep').locator('[data-act="edit"]').click().catch(() => {});
  w.answer = m => m.action === 'admin.update' ? { ok: false, error: 'Service error' } : null;
  await p.locator(form + '[name="name"]').fill('Test Never'); await p.locator('[data-submit]').click(); await wait(3000);
  ok(/didn.t save/i.test(await formErr(p)) && !await shown(p, '[data-result]') && !/Saved/.test(await toasted(p)) && !w.row('Test Never').length, 'manage: an edit the sheet refuses says it did not save', await formErr(p));
  w.answer = null;
  ok(!w.errors.length, 'manage: no script errors', w.errors);
};

/* 5. SIGNING IN, AND A SIGN-IN THAT HAS STOPPED WORKING */
FLOWS.login = async () => {
  const w = world(); w.add('Test Private', { phone: '9848033333' });
  const p = await w.phone(); await signIn(p, 'Sridhar', 'wrong'); await until(p, () => !document.querySelector('[data-lock-err]').hidden);
  ok(await shown(p, '[data-view="lock"]') && !await shown(p, '[data-view="app"]') && /didn.t work/.test(await text(p, '[data-lock-err]')), 'login: a wrong passphrase stays outside');
  ok(!(await p.content()).includes('Test Private') && !w.sent('admin.list').length, 'login: and no guest is fetched');
  await p.locator('.lock__form input[name="key"]').fill(''); await p.locator('.lock__form button[type="submit"]').click(); await wait(300);
  ok(w.sent('admin.check').length === 1, 'login: an empty passphrase is not even asked');
  w.answer = () => 'drop'; await signIn(p); await until(p, () => !document.querySelector('[data-lock-err]').hidden);
  ok(/reach/.test(await text(p, '[data-lock-err]')) && !await shown(p, '[data-view="app"]'), 'login: with no line it says it could not reach the sheet, not that the passphrase was wrong');
  w.answer = null;
  await inApp(p, 'Manasa'); await p.reload(); await wait(800);
  ok(await shown(p, '[data-view="app"]') && await p.evaluate(() => localStorage.getItem('wed-who')) === 'Manasa', 'login: a reload stays signed in, as the same person');
  await p.locator('[data-logout]').click(); await p.waitForSelector('[data-view="lock"]:not([hidden])'); await p.reload(); await wait(500);
  ok(await shown(p, '[data-view="lock"]') && !(await p.content()).includes('Test Private') && !await p.evaluate(() => sessionStorage.getItem('wed-key') || sessionStorage.getItem('wed-list')), 'login: Lock forgets the passphrase and the list');

  /* the passphrase is changed while a page is open */
  await inApp(p); await tab(p, 'list'); await until(p, () => /Test Private/.test(document.querySelector('[data-rows]').textContent));
  w.gs.setKey('changed');
  const row = () => guestRow(p, 'Test Private'), honest = s => /passphrase|sign in|signed out|locked/i.test(s);
  await tab(p, 'add'); await p.locator(form + '[name="name"]').fill('Test Late'); await p.locator('[data-submit]').click();
  await until(p, () => !document.querySelector('[data-form="one"] [data-err]').hidden);
  ok(!w.row('Test Late').length && !await shown(p, '[data-result]') && !!await formErr(p), 'login: after that, adding saves nothing and does not show an invite');
  ok(honest(await formErr(p)), 'login: adding then says to sign in again');
  await tab(p, 'list'); await row().locator('[data-act="edit"]').click();
  await p.locator(form + '[name="name"]').fill('Test Changed'); await p.locator('[data-submit]').click(); await wait(2500);
  ok(!w.row('Test Changed').length && !await shown(p, '[data-result]'), 'login: editing saves nothing and does not say saved');
  ok(honest(await formErr(p)), 'login: Save then says to sign in again');
  await tab(p, 'list'); await row().locator('[data-pick]').check(); await p.locator('[data-sel-sent]').click();
  const first = await toasted(p);
  await until(p, () => !/✓ Sent/.test(document.querySelector('[data-rows]').textContent)); await wait(300); /* the page asks the sheet again before giving up: a few seconds */
  ok(w.row('Test Private')[0]['Invite Sent'] !== 'Yes' && !/✓ Sent/.test(await row().innerText()), 'login: a sent tick that did not save comes off again', [w.row('Test Private')[0]['Invite Sent'], await row().innerText(), await toasted(p)]);
  ok(first !== 'Marked as sent', 'login: "Marked as sent" is not said before the sheet holds it');
  await row().locator('[data-act="del"]').click(); await wait(2500);
  ok(w.row('Test Private').length === 1 && await row().count() === 1, 'login: delete removes nothing and the guest stays listed');
  await p.reload(); await p.waitForSelector('[data-view="lock"]:not([hidden])').catch(() => {});
  ok(await shown(p, '[data-view="lock"]') && !await p.evaluate(() => sessionStorage.getItem('wed-list')), 'login: a reload goes back to the passphrase, and drops the kept list');
  ok(!w.errors.length, 'login: no script errors', w.errors);
};

/* EVERY BUTTON DOES SOMETHING. Each is tapped, and the tap must change the page, open something, copy, download, ask or send.
   A new button must be added to these lists (or to ELSEWHERE, with the test that covers it): one that is in none of them fails the run. */
const ELSEWHERE = {
  invite: ['.cover__open', '.skip' /* tests/skip.js */, '[data-stay]', '[data-change]' /* flow rsvp */, '.today__how' /* only on the day */, '[data-k]:not([data-k="1"])', '.piano__play'],
  maker: ['.lock__form button' /* flow login */, '[data-unsaved-again]' /* tests/create.js */, '[data-show]' /* tests/guests.js */]
};
FLOWS.buttons = async () => {
  const w = world(), id = w.add('Test Button', { events: ['haldi', 'puja', 'sangeet', 'wedding'], phone: '9848044444' }); w.add('Test Second', {});
  const state = p => p.evaluate(() => {
    const b = document.body.cloneNode(true); b.querySelectorAll('[data-cd], .count, canvas, [data-toast]').forEach(e => e.remove());
    return [b.innerHTML, document.documentElement.lang, [...document.querySelectorAll('input')].map(i => +i.checked + i.value).join(), Math.round(scrollY), [...document.querySelectorAll('*')].filter(e => e.scrollLeft).map(e => e.scrollLeft).join(), window.opened.length, window.copied].join('|');
  });
  const dead = [], tried = { invite: [], maker: [] };
  async function press(p, where, sel, before) {
    tried[where].push(sel);
    try { if (before) await before(); } catch (e) { dead.push(sel + ': could not get to it (' + e.message.split('\n')[0] + ')'); return; }
    let was = await state(p);
    for (let k = 0; k < 20; k++) { await wait(300); const now = await state(p); if (now === was) break; was = now; } /* let the page finish what getting here started, or that would pass for the tap's doing */
    const b = p.locator(sel).first(), sends = () => w.posts.filter(x => x.action !== 'admin.list').length + p.dialogs.length, n = sends();
    let got = false; const dl = p.waitForEvent('download', { timeout: 20000 }).then(() => { got = true; }, () => {});
    try { await b.click({ timeout: 5000 }); } catch (e) { dead.push(sel + ' cannot be tapped (' + e.message.split('\n')[0] + ')'); return; }
    const changed = async () => got || sends() !== n || await state(p) !== was;
    for (let i = 0; i < 20 && !await changed(); i++) await wait(100);
    if (!await changed()) await Promise.race([dl, wait(/data-dl|zip/.test(sel) ? 20000 : 0)]);
    if (!await changed()) dead.push(sel + ' does nothing');
    await wait(250);
  }
  const untested = (p, where) => p.evaluate(list => [...document.querySelectorAll('button')].filter(b => !list.some(s => b.matches(s) || [...document.querySelectorAll(s)].includes(b))).map(b => b.outerHTML.slice(0, 120)), tried[where].concat(ELSEWHERE[where]));

  const g = await w.phone(); await openInvite(g, link(id)); await wait(1000);
  const i = (sel, before) => press(g, 'invite', sel, before);
  await i('.cue');
  await i('.flip');
  await i('[data-ics="all"]');
  await answer(g, 'haldi', 'yes');
  await i('[data-step="1"]'); await i('[data-step="-1"]');
  await i('.reply__form button[type="submit"]'); /* days still unanswered: it must say so */
  await i('[data-ours-step="1"]'); await i('[data-ours-step="-1"]');
  await i('[aria-label="Picture 2 of 2"]'); await i('[aria-label="Picture 1 of 2"]');
  await i('[data-keep-tab="registry"]'); await i('[data-keep-tab="photos"]'); await i('[data-keep-tab="ours"]');
  const atTop = async () => { await g.evaluate(() => scrollTo(0, 0)); await wait(1500); }; /* the language button tucks away while the page moves */
  await i('.lang__cur', atTop);
  await i('[data-l="te"]');
  await i('[data-l="hi"]', async () => { await atTop(); await g.locator('.lang__cur').click(); await wait(600); });
  await i('[data-l="en"]', async () => { await atTop(); await g.locator('.lang__cur').click(); await wait(600); });
  await i('.ptab', async () => { await g.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await wait(1500); }); /* the piano's tab comes out only past the reply form */
  await i('[data-k="1"]');
  await i('.mute');
  ok(!(await untested(g, 'invite')).length, 'buttons: no button on the invite is without a check', await untested(g, 'invite'));

  const p = await w.phone(); await inApp(p);
  const m = (sel, before) => press(p, 'maker', sel, before);
  const result = async () => { await tab(p, 'list'); await guestRow(p, 'Test Button').locator('[data-act="share"]').click(); await resultUp(p); };
  const pickOne = async () => { await tab(p, 'list'); await p.locator('[data-pick]').first().check(); };
  await m('.tabs [data-tab="bulk"]'); await m('.tabs [data-tab="list"]'); await m('.tabs [data-tab="add"]');
  await m('[data-submit]', () => p.locator(form + '[name="name"]').fill('Test New'));
  await m('[data-refresh]', async () => { await tab(p, 'list'); w.add('Test Third'); });
  await m('[data-rows] [data-act="copy"]');
  await m('[data-rows] [data-act="edit"]');
  await m('[data-cancel-edit]');
  await m('[data-rows] [data-act="share"]', () => tab(p, 'list'));
  for (const sel of ['[data-copy]', '[data-share]', '[data-dl-pdf]', '[data-dl-img]', '[data-dl-sticker]', '[data-dl-video]', '[data-another]', '[data-edit-current]']) await m(sel, result);
  await m('[data-general="sridhar"]', async () => { await p.locator('[data-cancel-edit]').click(); await tab(p, 'add'); });
  await m('[data-result] [data-general="both"]');
  tried.maker.push('[data-general="manasa"]'); /* her login's button: tests/create.js presses it */
  await m('[data-show="sent"]', () => tab(p, 'list'));
  await m('[data-show-all]');
  await m('[data-sel-all]', pickOne);
  await m('[data-sel-none]');
  await m('[data-sel-sent]', async () => { await tab(p, 'list'); await guestRow(p, 'Test Second').locator('[data-pick]').check(); });
  await m('[data-sel-unsent]', async () => { await wait(800); await guestRow(p, 'Test Second').locator('[data-pick]').check(); });
  p.sayNo = true; await m('[data-sel-del]', pickOne); await m('[data-rows] [data-act="del"]'); p.sayNo = false;
  await m('[data-previews]');
  await m('[data-form="bulk"] .btn', async () => { await tab(p, 'bulk'); await p.locator('[data-form="bulk"] textarea').fill('Test Many One\nTest Many Two'); });
  await p.waitForSelector('[data-bulk-out]:not([hidden])').catch(() => {});
  await m('[data-bulk-copy]');
  await m('[data-b="copy"]');
  await m('[data-b="wa"]');
  await m('[data-b="unsent"]');
  await m('[data-b="open"]');
  await m('[data-bulk-zip]', () => tab(p, 'bulk'));
  await m('[data-bulk-more]', () => tab(p, 'bulk'));
  await m('[data-unsaved-no]', async () => { w.answer = a => a.action === 'admin.add' ? 'drop' : null; await tab(p, 'add'); if (await shown(p, '[data-another]')) await p.locator('[data-another]').click(); await p.locator(form + '[name="name"]').fill('Test Lost'); await p.locator('[data-submit]').click(); await p.waitForSelector('[data-unsaved]:not([hidden])'); w.answer = null; });
  tried.maker.push('[data-logout]');
  ok(!(await untested(p, 'maker')).length, 'buttons: no button in the creator is without a check', await untested(p, 'maker'));
  await p.locator('[data-logout]').click();
  if (!await p.waitForSelector('[data-view="lock"]:not([hidden])').then(() => true, () => false)) dead.push('[data-logout] does nothing');
  ok(!dead.length, 'buttons: every one tapped does something', dead);
  ok(!w.errors.length, 'buttons: no script errors', w.errors);
};

(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURI(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, r));
  home = 'http://localhost:' + srv.address().port;
  /* a second wall: even a request that got past the answering above has nowhere to go */
  browser = await chromium.launch({ args: ['--host-resolver-rules=MAP script.google.com 127.0.0.1:1, MAP script.googleusercontent.com 127.0.0.1:1'] });
  for (const [name, run] of Object.entries(FLOWS)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    try { await run(); } catch (e) { ok(false, name + ': stopped part way', e.message.split('\n').slice(0, 4).join(' | ')); }
    for (const c of browser.contexts()) await c.close().catch(() => {});
  }
  await browser.close(); srv.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  if (known.length) console.log('Known bugs, not fixed (' + known.length + '):\n - ' + known.join('\n - '));
  if (fixed.length) console.log('Now fixed: turn these into ordinary checks in tests/flows.js:\n - ' + fixed.join('\n - '));
  console.log('FLOWS: ' + (failed ? 'FAILED' : 'PASSED')); process.exit(failed ? 1 : 0);
})();
