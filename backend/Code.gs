/**
 * Manasa & Sridhar · wedding backend (Google Apps Script, bound to the Guests & RSVPs sheet).
 *
 * One-time setup (about 5 minutes) is in backend/SETUP.md.
 * Guests read only their own invite (by its random id). Everything else needs the admin passphrase,
 * which lives in Script Properties (ADMIN_KEY) and never in the public website code.
 */

var GUEST_COLS = ['id', 'name', 'native', 'lang', 'side', 'events', 'max', 'phone', 'group', 'created', 'createdBy', 'sent_at', 'opened_at',
                  'rsvp_status', 'rsvp_count', 'haldi', 'puja', 'sangeet', 'wedding', 'maybe_reason', 'message_to', 'message', 'helper', 'rsvp_at', 'family'];
var RSVP_COLS  = ['at', 'id', 'name', 'haldi', 'puja', 'sangeet', 'wedding', 'count', 'maybe_reason', 'message_to', 'message', 'helper', 'lang'];
var ANSWERS = ['yes', 'maybe', 'no'];
var EVENTS = ['haldi', 'puja', 'sangeet', 'wedding'];
var LANGS = ['te-en', 'te', 'hi-en', 'en'];

/* ---------- run once from the editor: creates the tabs and headers ---------- */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  [['Guests', GUEST_COLS], ['RSVPs', RSVP_COLS]].forEach(function (t) {
    var sh = ss.getSheetByName(t[0]) || ss.insertSheet(t[0]);
    sh.getRange(1, 1, 1, t[1].length).setValues([t[1]]).setFontWeight('bold').setBackground('#f3e5c8');
    sh.setFrozenRows(1);
  });
  /* store codes and phone numbers as plain text, so Sheets never turns a code like '2e45678' into a number or drops a '+' */
  var g = ss.getSheetByName('Guests'), r = ss.getSheetByName('RSVPs');
  ['id', 'phone'].forEach(function (c) { var i = GUEST_COLS.indexOf(c) + 1; g.getRange(1, i, g.getMaxRows(), 1).setNumberFormat('@'); });
  r.getRange(1, RSVP_COLS.indexOf('id') + 1, r.getMaxRows(), 1).setNumberFormat('@');
  var s1 = ss.getSheetByName('Sheet1'); if (s1 && ss.getSheets().length > 2) ss.deleteSheet(s1);
  if (!PropertiesService.getScriptProperties().getProperty('ADMIN_KEY')) {
    Logger.log('Now add ADMIN_KEY under Project Settings → Script properties.');
  }
}

/* ---------- HTTP ---------- */
function doGet(e) {
  var p = e.parameter || {};
  if (p.action === 'guest') return json(getGuest(p.id));
  return json({ ok: true, hello: 'manasa-sridhar' });
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: 'bad json' }); }
  try {
    if (body.action === 'rsvp') return json(saveRsvp(body));
    if (body.action === 'opened') return json(markOpened(body.id));
    if (String(body.action).indexOf('admin.') === 0) {
      if (!isAdmin(body.key)) { Utilities.sleep(800); return json({ ok: false, error: 'wrong passphrase' }); }
      if (body.action === 'admin.check') return json({ ok: true });
      if (body.action === 'admin.add') return json(addGuests(body.guests || [], body.by));
      if (body.action === 'admin.list') return json(listGuests());
      if (body.action === 'admin.update') return json(updateGuest(body.id, body.fields || {}));
      if (body.action === 'admin.delete') return json(deleteGuest(body.id));
    }
    return json({ ok: false, error: 'unknown action' });
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  }
}

function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function isAdmin(key) {
  var real = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!real || !key || key.length !== real.length) return false;
  var diff = 0; for (var i = 0; i < real.length; i++) diff |= real.charCodeAt(i) ^ key.charCodeAt(i);
  return diff === 0;
}

/* ---------- sheet helpers ---------- */
function sheet(name) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); }
function rows(sh) {
  var v = sh.getDataRange().getValues(), head = v.shift();
  return v.map(function (r, i) { var o = { _row: i + 2 }; head.forEach(function (h, j) { o[h] = r[j]; }); return o; });
}
function findGuest(id) {
  if (!id) return null;
  var sh = sheet('Guests'), ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) {
    var r = sh.getRange(i + 2, 1, 1, GUEST_COLS.length).getValues()[0], o = { _row: i + 2 };
    GUEST_COLS.forEach(function (h, j) { o[h] = r[j]; });
    return o;
  }
  return null;
}
function setCells(row, fields) {
  var sh = sheet('Guests');
  Object.keys(fields).forEach(function (k) {
    var c = GUEST_COLS.indexOf(k); if (c > -1) sh.getRange(row, c + 1).setValue(fields[k]);
  });
}
function newId() {
  var a = 'abcdefghjkmnpqrstuvwxyz23456789', s = '';
  for (var i = 0; i < 7; i++) s += a.charAt(Math.floor(Math.random() * a.length));
  return s;
}
function clean(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n || 120); }

/* ---------- guest side ---------- */
function publicGuest(g) {
  var answers = {}, any = false;
  EVENTS.forEach(function (ev) { if (g[ev]) { answers[ev] = g[ev]; any = true; } });
  return {
    name: g.name, native: g.native, lang: g.lang, side: g.side, family: g.family === 'yes',
    events: String(g.events).split(',').map(function (s) { return s.trim(); }).filter(Boolean),
    max: Number(g.max) || 1,
    rsvp: any ? { answers: answers, count: Number(g.rsvp_count) || 1, maybeReason: g.maybe_reason, messageTo: g.message_to, message: g.message, helper: g.helper === 'yes' } : null
  };
}
function getGuest(id) {
  var g = findGuest(id);
  return g ? { ok: true, guest: publicGuest(g) } : { ok: false, error: 'not found' };
}
function markOpened(id) {
  var g = findGuest(id); if (!g) return { ok: false };
  if (!g.opened_at) setCells(g._row, { opened_at: new Date() });
  return { ok: true };
}
function saveRsvp(b) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (!b.id) return saveOpenRsvp(b); /* someone replying from the general link, not a personal one */
    var g = findGuest(b.id); if (!g) return { ok: false, error: 'not found' };
    var invited = String(g.events).split(','), answers = {}, yes = false, maybe = false;
    invited.forEach(function (ev) {
      ev = ev.trim(); var a = b.answers && b.answers[ev];
      if (ANSWERS.indexOf(a) > -1) { answers[ev] = a; if (a === 'yes') yes = true; if (a === 'maybe') maybe = true; }
    });
    var count = Math.max(1, Math.min(Number(g.max) || 1, Math.round(Number(b.count) || 1)));
    var reason = maybe ? clean(b.maybeReason, 400) : '', msg = clean(b.message, 800), to = b.messageTo === 'families' ? 'families' : 'couple';
    var helper = b.helper ? 'yes' : '', now = new Date(), status = yes ? 'Coming' : maybe ? 'Maybe' : 'Not coming';
    var f = { rsvp_status: status, rsvp_count: yes || maybe ? count : 0, maybe_reason: reason, message_to: msg ? to : '', message: msg, helper: helper, rsvp_at: now };
    EVENTS.forEach(function (ev) { f[ev] = answers[ev] || ''; });
    setCells(g._row, f);
    sheet('RSVPs').appendRow([now, g.id, g.name, answers.haldi || '', answers.puja || '', answers.sangeet || '', answers.wedding || '', f.rsvp_count, reason, f.message_to, msg, helper, clean(b.lang, 8)]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ---------- admin side ---------- */
function addGuests(list, by) {
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var sh = sheet('Guests'), have = {};
    rows(sh).forEach(function (r) { have[r.id] = 1; });
    var out = [], values = [];
    list.slice(0, 300).forEach(function (x) {
      var id; do { id = newId(); } while (have[id]); have[id] = 1;
      var events = (x.events || []).filter(function (e) { return EVENTS.indexOf(e) > -1; });
      var g = {
        id: id, name: clean(x.name), native: clean(x.native), lang: LANGS.indexOf(x.lang) > -1 ? x.lang : 'te-en',
        side: x.side === 'bride' ? 'bride' : 'groom', events: events.join(','), max: Math.max(1, Math.min(30, Number(x.max) || 1)),
        phone: clean(x.phone, 20), group: clean(x.group, 40), created: new Date(), createdBy: clean(by, 20), family: x.family ? 'yes' : ''
      };
      if (!g.name) return;
      values.push(GUEST_COLS.map(function (h) { return g[h] != null ? g[h] : ''; }));
      out.push(g);
    });
    if (values.length) sh.getRange(sh.getLastRow() + 1, 1, values.length, GUEST_COLS.length).setValues(values);
    return { ok: true, guests: out };
  } finally { lock.releaseLock(); }
}
function listGuests() {
  return { ok: true, guests: rows(sheet('Guests')).map(function (r) { delete r._row; return r; }) };
}
function updateGuest(id, fields) {
  var g = findGuest(id); if (!g) return { ok: false, error: 'not found' };
  var allowed = {};
  ['name', 'native', 'phone', 'group'].forEach(function (k) { if (k in fields) allowed[k] = clean(fields[k]); });
  if ('lang' in fields && LANGS.indexOf(fields.lang) > -1) allowed.lang = fields.lang;
  if ('side' in fields) allowed.side = fields.side === 'bride' ? 'bride' : 'groom';
  if ('max' in fields) allowed.max = Math.max(1, Math.min(30, Number(fields.max) || 1));
  if ('events' in fields) allowed.events = (fields.events || []).filter(function (e) { return EVENTS.indexOf(e) > -1; }).join(',');
  if ('family' in fields) allowed.family = fields.family ? 'yes' : '';
  if ('sent' in fields) allowed.sent_at = fields.sent ? new Date() : '';
  setCells(g._row, allowed);
  return { ok: true };
}
function deleteGuest(id) {
  var g = findGuest(id); if (!g) return { ok: false, error: 'not found' };
  sheet('Guests').deleteRow(g._row);
  return { ok: true };
}

/* replies from the main link: no guest row, so they land in the RSVPs tab with the name they typed */
function saveOpenRsvp(b) {
  var name = clean(b.name, 80); if (!name) return { ok: false, error: 'name' };
  var answers = {}, yes = false, maybe = false;
  EVENTS.forEach(function (ev) { var a = b.answers && b.answers[ev]; if (ANSWERS.indexOf(a) > -1) { answers[ev] = a; if (a === 'yes') yes = true; if (a === 'maybe') maybe = true; } });
  var count = Math.max(1, Math.min(10, Math.round(Number(b.count) || 1)));
  var reason = maybe ? clean(b.maybeReason, 400) : '', msg = clean(b.message, 800), to = b.messageTo === 'families' ? 'families' : 'couple';
  sheet('RSVPs').appendRow([new Date(), '(main link)', name, answers.haldi || '', answers.puja || '', answers.sangeet || '', answers.wedding || '', yes || maybe ? count : 0, reason, msg ? to : '', msg, b.helper ? 'yes' : '', clean(b.lang, 8)]);
  return { ok: true };
}
