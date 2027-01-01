/**
 * Manasa & Sridhar · wedding backend (Google Apps Script, bound to the "Our_Wedding" sheet).
 *
 * The website runs on the two guest tabs, "Guests - Sridhar" and "Guests - Manasa" (the tab decides the side).
 * The tabs are already laid out for the website; this script only reads and writes them:
 *   - typing a name into a guest tab gives that row its invite code and link right away (onEdit),
 *   - guests added on the creator page go into the first empty row of the right tab,
 *   - opens and replies fill Opened, RSVP, Replied and the reply columns, and every reply is logged in "Website RSVPs".
 * Columns are found by their header text, so moving or adding your own columns is fine.
 *
 * Guests can only read their own invite (by its random code). Everything else needs the admin passphrase,
 * which lives in Script Properties (ADMIN_KEY) and never in the public website code.
 */

var SITE = 'https://sridhar3akella.github.io/wedding/';   /* override with a SITE_URL script property once the domain is live */
var TABS = { groom: 'Guests - Sridhar', bride: 'Guests - Manasa' };
/* the header row is whichever of the first 10 rows has "Guest / Family Name" in it, so inserting or removing rows above it is fine */

/* your planner's own columns (matched by header text) */
var C = { name: 'Guest / Family Name', group: 'Group', phone: 'Phone', pax: 'Total Pax', sent: 'Invite Sent', rsvp: 'RSVP', notes: 'Notes' };
/* which planner column decides whether a guest is invited to each website event */
var EVENT_COL = { haldi: 'Home Functions', puja: 'Wedding Day 1', sangeet: 'Wedding Day 1', wedding: 'Wedding Day 2' };
/* 2026-12-26: a tab may name the days differently (Manasa's does). Any of these saying Yes invites; the last one is what the creator page writes. */
var EVENT_COL_ALSO = { puja: ['20th Evening'], sangeet: ['20th Evening'], wedding: ['21st Morning Breakfast', '21st Afternoon Lunch'] };
function eventCols(have, e) { return have[EVENT_COL[e]] ? [EVENT_COL[e]] : (EVENT_COL_ALSO[e] || [EVENT_COL[e]]).filter(function (x) { return have[x]; }); }
/* Puja and Sangeet are both on Saturday evening (Wedding Day 1); this column says which of the two. Blank = both. */
var SAT = 'Sat Evening', SAT_BOTH = 'Puja + Sangeet', SAT_PUJA = 'Puja only', SAT_SANGEET = 'Sangeet only';

/* the website's columns (already on both guest tabs; the pink ones are filled in by the site) */
var W = {
  code: 'Invite Code', link: 'Invite Link', native: 'Name in Telugu / Hindi', lang: 'Invite Language', family: '& Family',
  opened: 'Opened', replied: 'Replied', haldi: 'Haldi', puja: 'Puja', sangeet: 'Sangeet', wedding: 'Wedding',
  count: 'Coming (pax)', reason: 'Maybe Because', to: 'Message To', message: 'Message', helper: 'Wants to Help', by: 'Added By'
};

var LOG = 'Website RSVPs';
var LOG_COLS = ['When', 'Invite Code', 'Name', 'Side', 'Haldi', 'Puja', 'Sangeet', 'Wedding', 'Coming (pax)', 'Maybe Because', 'Message To', 'Message', 'Wants to Help', 'Language'];

var ANSWERS = ['yes', 'maybe', 'no'];
var EVENTS = ['haldi', 'puja', 'sangeet', 'wedding'];
var LANG_LABEL = { 'te-en': 'Telugu + English', te: 'Telugu', 'hi-en': 'Hindi + English', en: 'English' };

/* ======================================================================= setup (run once from the editor: it checks the sheet and asks for permissions) */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABS).forEach(function (side) {
    var sh = ss.getSheetByName(TABS[side]);
    if (!sh) throw new Error('Could not find the tab "' + TABS[side] + '"');
    var h = headRow(sh);
    if (!h) throw new Error('"' + TABS[side] + '" has no "' + C.name + '" header in its first 10 rows');
    var eve = eventCols(headers(sh), 'puja')[0];
    if (!headers(sh)[SAT] && eve) {   /* one-time: add "Sat Evening" right after the Saturday column ("Wedding Day 1", or "20th Evening" on Manasa's tab), so Puja and Sangeet can be picked apart */
      var wd1 = headers(sh)[eve], rows = sh.getMaxRows() - h;
      sh.insertColumnAfter(wd1);
      sh.getRange(h, wd1 + 1).setValue(SAT).setNote('Who is invited to on Saturday evening. Blank means both the Puja and the Sangeet.');
      sh.getRange(h + 1, wd1 + 1, rows, 1).clearContent().setDataValidation(
        SpreadsheetApp.newDataValidation().requireValueInList([SAT_BOTH, SAT_PUJA, SAT_SANGEET], true).build());
    }
    var have = headers(sh);
    [C.name, C.pax, C.rsvp, C.sent, EVENT_COL.haldi, W.code, W.link, W.lang].forEach(function (x) {
      if (!have[x]) throw new Error('"' + TABS[side] + '" has no "' + x + '" column in row ' + h);
    });
    ['puja', 'wedding'].forEach(function (e) {
      if (!eventCols(have, e).length) throw new Error('"' + TABS[side] + '" has no "' + EVENT_COL[e] + '" column in row ' + h);
    });
  });
  if (!ss.getSheetByName(LOG)) { var log = ss.insertSheet(LOG); log.appendRow(LOG_COLS); log.setFrozenRows(1); }
  Logger.log(PropertiesService.getScriptProperties().getProperty('ADMIN_KEY') ? 'All good.' : 'All good. Now add ADMIN_KEY under Project Settings → Script properties.');
}

/* ======================================================================= typing a guest in by hand */
/* when you type a name into a guest tab, the row gets its invite code, link, default language and Pending straight away */
function onEdit(e) {
  try {
    var sh = e.range.getSheet(), side = null;
    Object.keys(TABS).forEach(function (s) { if (TABS[s] === sh.getName()) side = s; });
    var hr = headRow(sh);
    if (!side || !hr || e.range.getLastRow() <= hr) return;
    var c = headers(sh); if (!c[C.name] || !c[W.code]) return;
    var tabs = Object.keys(TABS).map(load), taken = {};
    tabs.forEach(function (t) { t.v.forEach(function (r, i) { var x = get(t, i, W.code); if (x) taken[x] = 1; }); });
    var t = tabs.filter(function (x) { return x.side === side; })[0];
    for (var row = Math.max(e.range.getRow(), hr + 1); row <= e.range.getLastRow(); row++) {
      var i = row - hr - 1; if (!t.v[i] || !String(get(t, i, C.name)).trim() || get(t, i, W.code)) continue;
      var id = newId(taken);
      put(t, row, W.code, id); put(t, row, W.link, site() + '?g=' + id);
      if (!get(t, i, W.lang)) put(t, row, W.lang, LANG_LABEL.en);
      if (!get(t, i, C.rsvp)) put(t, row, C.rsvp, 'Pending');
      if (!get(t, i, C.pax)) put(t, row, C.pax, 1);
    }
  } catch (err) { /* never get in the way of typing */ }
}

/* ======================================================================= HTTP */
function doGet(e) {
  var p = e.parameter || {};
  if (p.action === 'guest') return json(getGuest(p.id));
  return json({ ok: true, hello: 'manasa-sridhar' });
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: 'bad json' }); }
  try {
    if (body.action === 'rsvp') return json(withLock(function () { return saveRsvp(body); }));
    if (body.action === 'opened') return json(withLock(function () { return markOpened(body.id); }));
    if (String(body.action).indexOf('admin.') === 0) {
      if (!isAdmin(body.key)) { Utilities.sleep(800); return json({ ok: false, error: 'wrong passphrase' }); }
      if (body.action === 'admin.check') return json({ ok: true });
      if (body.action === 'admin.list') return json(withLock(listGuests));
      if (body.action === 'admin.add') return json(withLock(function () { return addGuests(body.guests || [], body.by); }));
      if (body.action === 'admin.update') return json(withLock(function () { return updateGuest(body.id, body.fields || {}); }));
      if (body.action === 'admin.delete') return json(withLock(function () { return deleteGuest(body.id); }));
    }
    return json({ ok: false, error: 'unknown action' });
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  }
}

function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
/* flush before letting go of the lock: the sheet writes late, and a second add starting meanwhile would take the same empty row and write over the first guest */
function withLock(fn) { var l = LockService.getScriptLock(); l.waitLock(15000); try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); } }

function isAdmin(key) {
  var real = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!real || !key || key.length !== real.length) return false;
  var diff = 0; for (var i = 0; i < real.length; i++) diff |= real.charCodeAt(i) ^ key.charCodeAt(i);
  return diff === 0;
}

/* ======================================================================= sheet helpers */
function site() { return PropertiesService.getScriptProperties().getProperty('SITE_URL') || SITE; }
function headRow(sh) {
  var v = sh.getRange(1, 1, Math.min(10, Math.max(sh.getLastRow(), 1)), Math.max(sh.getLastColumn(), 1)).getValues();
  for (var r = 0; r < v.length; r++) if (v[r].some(function (x) { return String(x).trim() === C.name; })) return r + 1;
  return 0;
}
function headers(sh) {
  var hr = headRow(sh), n = sh.getLastColumn(), h = hr && n ? sh.getRange(hr, 1, 1, n).getValues()[0] : [], m = {};
  h.forEach(function (v, i) { v = String(v).trim(); if (v && !m[v]) m[v] = i + 1; });
  return m;
}
/* one guest tab, read in a single call */
function load(side) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS[side]), c = headers(sh), h = headRow(sh);
  var n = Math.max(sh.getLastRow() - h, 0), w = sh.getLastColumn();
  return { side: side, sh: sh, c: c, h: h, v: n ? sh.getRange(h + 1, 1, n, w).getValues() : [] };
}
function get(t, i, header) { var c = t.c[header], r = t.v[i]; return c && r ? r[c - 1] : ''; } /* a row below the last filled one is not in t.v: it is empty, not an error */
function put(t, row, header, value) {
  var c = t.c[header]; if (!c) return;
  t.sh.getRange(row, c).setValue(value);
  var i = row - t.h - 1; if (t.v[i]) t.v[i][c - 1] = value;
}
function find(id) {
  if (!id) return null;
  id = String(id);
  var sides = Object.keys(TABS);
  for (var s = 0; s < sides.length; s++) {
    var t = load(sides[s]);
    for (var i = 0; i < t.v.length; i++) if (String(get(t, i, W.code)) === id) return { t: t, i: i, row: t.h + 1 + i };
  }
  return null;
}
function yes(v) { return /^(yes|y|true|✓|☑)$/i.test(String(v).trim()); }
function langOf(v) {
  v = String(v || '').trim(); if (LANG_LABEL[v]) return v;
  for (var k in LANG_LABEL) if (LANG_LABEL[k].toLowerCase() === v.toLowerCase()) return k;
  /* hand-typed values: 'Hindi', 'telugu+english', 'English only' and the like */
  var s = v.toLowerCase(), te = /telugu/.test(s), hi = /hindi/.test(s), en = /english/.test(s);
  if (hi) return 'hi-en';
  if (te) return en ? 'te-en' : 'te';
  if (en) return 'en';
  return 'en';
}
function answerOf(v) { v = String(v || '').trim().toLowerCase(); return ANSWERS.indexOf(v) > -1 ? v : ''; }
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
function newId(taken) {
  var a = 'abcdefghjkmnpqrstuvwxyz23456789', s;
  do { s = ''; for (var i = 0; i < 7; i++) s += a.charAt(Math.floor(Math.random() * a.length)); } while (taken[s]);
  taken[s] = 1; return s;
}
/* typed text must stay text: a leading = + - @ would otherwise run as a formula in the Sheet */
function clean(s, n) { var v = String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n || 120); return /^[=+\-@]/.test(v) ? "'" + v : v; }
/* a blessing or a reason keeps its own lines; everything else about clean() still holds */
function words(s, n) { return String(s == null ? '' : s).replace(/\r\n?/g, '\n').split('\n').map(function (l) { return l.replace(/[\u0000-\u001f]/g, ' ').trim(); }).join('\n').trim().slice(0, n).replace(/^(?=[=+\-@])/, "'"); }
function stamp(v) { return v instanceof Date ? v.toISOString() : String(v || ''); }

/* a planner row, in the shape the website and creator page use */
function guestAt(t, i) {
  var sat = String(get(t, i, SAT)).toLowerCase();
  var events = EVENTS.filter(function (e) {
    if (!eventCols(t.c, e).some(function (x) { return yes(get(t, i, x)); })) return false;
    if (e === 'puja') return sat.indexOf('sangeet only') < 0;
    if (e === 'sangeet') return sat.indexOf('puja only') < 0;
    return true;
  });
  var pax = Number(get(t, i, C.pax)) || 1;
  var r = String(get(t, i, C.rsvp)).trim().toLowerCase();
  var g = {
    id: String(get(t, i, W.code)), name: String(get(t, i, C.name)).trim(), native: String(get(t, i, W.native)).trim(),
    lang: langOf(get(t, i, W.lang)), side: t.side, events: events.join(','), max: Math.max(1, Math.min(30, pax)),
    phone: String(get(t, i, C.phone)).trim(), group: String(get(t, i, C.group)).trim(), family: yes(get(t, i, W.family)) ? 'yes' : '',
    createdBy: String(get(t, i, W.by)), sent_at: yes(get(t, i, C.sent)) ? 'yes' : '', opened_at: stamp(get(t, i, W.opened)),
    rsvp_status: r === 'attending' ? 'Coming' : r === 'maybe' ? 'Maybe' : r === 'not attending' ? 'Not coming' : '',
    rsvp_count: Number(get(t, i, W.count)) || '', maybe_reason: String(get(t, i, W.reason)), message: String(get(t, i, W.message)),
    message_to: String(get(t, i, W.to)).toLowerCase().indexOf('famil') > -1 ? 'families' : get(t, i, W.message) ? 'couple' : '',
    helper: yes(get(t, i, W.helper)) ? 'yes' : '', rsvp_at: stamp(get(t, i, W.replied))
  };
  EVENTS.forEach(function (e) { g[e] = answerOf(get(t, i, W[e])); });
  return g;
}

/* ======================================================================= guest side */
function getGuest(id) {
  var f = find(id); if (!f) return { ok: false, error: 'not found' };
  var g = guestAt(f.t, f.i), answers = {}, any = false;
  EVENTS.forEach(function (e) { if (g[e]) { answers[e] = g[e]; any = true; } });
  return { ok: true, guest: {
    name: g.name, native: g.native, lang: g.lang, side: g.side, family: g.family === 'yes',
    events: g.events.split(',').filter(Boolean), max: g.max,
    rsvp: any ? { answers: answers, count: Number(g.rsvp_count) || 1, maybeReason: g.maybe_reason, messageTo: g.message_to, message: g.message, helper: g.helper === 'yes' } : null
  } };
}
function markOpened(id) {
  var f = find(id); if (!f) return { ok: false };
  if (!get(f.t, f.i, W.opened)) put(f.t, f.row, W.opened, new Date());
  return { ok: true };
}
function saveRsvp(b) {
  if (!b.id) return saveOpenRsvp(b); /* someone replying from the general link, not a personal one */
  var f = find(b.id); if (!f) return { ok: false, error: 'not found' };
  var t = f.t, g = guestAt(t, f.i), invited = g.events.split(',').filter(Boolean), answers = {}, come = false, maybe = false;
  invited.forEach(function (e) {
    var a = b.answers && b.answers[e];
    if (ANSWERS.indexOf(a) > -1) { answers[e] = a; if (a === 'yes') come = true; if (a === 'maybe') maybe = true; }
  });
  /* a phone still holding an older list of their functions: nothing in the reply fits, so the row is left alone and the page sends it again under their name */
  if (!Object.keys(answers).length) return { ok: false, error: 'not found' };
  var count = come || maybe ? Math.max(1, Math.min(g.max, Math.round(Number(b.count) || 1))) : 0;
  var reason = maybe ? words(b.maybeReason, 400) : '', msg = words(b.message, 800), to = msg ? (b.messageTo === 'families' ? 'The families' : 'The couple') : '';
  var now = new Date();
  put(t, f.row, C.rsvp, come ? 'Attending' : maybe ? 'Maybe' : 'Not Attending');
  EVENTS.forEach(function (e) { put(t, f.row, W[e], cap(answers[e] || '')); });
  put(t, f.row, W.count, count); put(t, f.row, W.reason, reason); put(t, f.row, W.to, to); put(t, f.row, W.message, msg);
  put(t, f.row, W.helper, b.helper ? 'Yes' : ''); put(t, f.row, W.replied, now);
  logReply([now, g.id, g.name, t.side === 'bride' ? 'Manasa' : 'Sridhar', cap(answers.haldi), cap(answers.puja), cap(answers.sangeet), cap(answers.wedding), count, reason, to, msg, b.helper ? 'Yes' : '', clean(b.lang, 8)]);
  return { ok: true };
}
/* replies from the main link have no guest row, so they only land in the log, with the name they typed */
function saveOpenRsvp(b) {
  var name = clean(b.name, 80); if (!name) return { ok: false, error: 'name' };
  var answers = {}, come = false;
  EVENTS.forEach(function (e) { var a = b.answers && b.answers[e]; if (ANSWERS.indexOf(a) > -1) { answers[e] = a; if (a !== 'no') come = true; } });
  var count = come ? Math.max(1, Math.min(10, Math.round(Number(b.count) || 1))) : 0, msg = words(b.message, 800);
  logReply([new Date(), '(main link)', name, '', cap(answers.haldi), cap(answers.puja), cap(answers.sangeet), cap(answers.wedding), count,
    answers.haldi === 'maybe' || answers.puja === 'maybe' || answers.sangeet === 'maybe' || answers.wedding === 'maybe' ? words(b.maybeReason, 400) : '',
    msg ? (b.messageTo === 'families' ? 'The families' : 'The couple') : '', msg, b.helper ? 'Yes' : '', clean(b.lang, 8)]);
  return { ok: true };
}
function logReply(row) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(LOG);
  if (!sh) { sh = ss.insertSheet(LOG); sh.appendRow(LOG_COLS); }
  sh.appendRow(row);
}

/* ======================================================================= admin side */
/* every named guest gets a code and link the first time the creator page loads the list */
function listGuests() {
  var out = [], tabs = Object.keys(TABS).map(load), taken = {};
  tabs.forEach(function (t) { t.v.forEach(function (r, i) { var c = get(t, i, W.code); if (c) taken[c] = 1; }); });
  tabs.forEach(function (t) {
    t.v.forEach(function (r, i) {
      if (!String(get(t, i, C.name)).trim()) return;
      var row = t.h + 1 + i;
      if (!get(t, i, W.code)) {
        var id = newId(taken);
        put(t, row, W.code, id); put(t, row, W.link, site() + '?g=' + id);
        if (!get(t, i, W.lang)) put(t, row, W.lang, LANG_LABEL.en);
      }
      out.push(guestAt(t, i));
    });
  });
  var others = [];
  try { others = openReplies(); } catch (err) { /* the log tab must never stop the guest list */ }
  return { ok: true, guests: out, others: others };
}
/* 2027-01-01 (Sridhar: a reply he could not find): replies from the general link, or from a guest with no day ticked, are only in "Website RSVPs". The creator lists them too; the latest one per name */
function openReplies() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(LOG); if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues(), at = {}, by = {};
  v[0].forEach(function (h, i) { at[String(h).trim()] = i; });
  v.slice(1).forEach(function (r) {
    if (String(r[at['Invite Code']]) !== '(main link)') return;
    var o = { name: String(r[at.Name]).trim(), when: stamp(r[at.When]), count: Number(r[at['Coming (pax)']]) || 0, maybe_reason: String(r[at['Maybe Because']]), message: String(r[at.Message]), helper: yes(r[at['Wants to Help']]) ? 'yes' : '' };
    EVENTS.forEach(function (e) { o[e] = answerOf(r[at[cap(e)]]); });
    by[o.name.toLowerCase()] = o;
  });
  return Object.keys(by).map(function (k) { return by[k]; }).reverse();
}
/* the first row of the tab whose name cell is empty (inside your table), else a new row below it */
function freeRow(t, used) {
  for (var i = 0; i < t.v.length; i++) {
    var row = t.h + 1 + i;
    if (!used[row] && !String(get(t, i, C.name)).trim()) return row;
  }
  var row2 = t.h + t.v.length + 1;
  while (used[row2]) row2++;
  return row2;
}
function writeEvents(t, row, events) {
  put(t, row, EVENT_COL.haldi, events.indexOf('haldi') > -1 ? 'Yes' : 'No');
  var p = events.indexOf('puja') > -1, s = events.indexOf('sangeet') > -1;
  put(t, row, eventCols(t.c, 'puja').pop(), p || s ? 'Yes' : 'No');
  put(t, row, SAT, p && s ? SAT_BOTH : p ? SAT_PUJA : s ? SAT_SANGEET : '');
  var wed = events.indexOf('wedding') > -1, days = eventCols(t.c, 'wedding');
  if (!wed) days.forEach(function (x) { put(t, row, x, 'No'); });
  else if (!days.some(function (x) { return yes(get(t, row - t.h - 1, x)); })) put(t, row, days[days.length - 1], 'Yes'); /* a breakfast-only tick stays as it is */
}
function writeMax(t, row, max) { put(t, row, C.pax, max); }
function addGuests(list, by) {
  var tabs = { groom: load('groom'), bride: load('bride') }, taken = {}, used = {}, out = [];
  Object.keys(tabs).forEach(function (s) { var t = tabs[s]; t.v.forEach(function (r, i) { var c = get(t, i, W.code); if (c) taken[c] = 1; }); used[s] = {}; });
  list.slice(0, 300).forEach(function (x) {
    var name = clean(x.name); if (!name) return;
    var side = x.side === 'bride' ? 'bride' : 'groom', t = tabs[side], row = freeRow(t, used[side]); used[side][row] = 1;
    var id = newId(taken), events = (x.events || []).filter(function (e) { return EVENTS.indexOf(e) > -1; });
    /* a row whose name was wiped by hand still holds that guest's sent tick and reply: the new guest must not take them over */
    if (t.v[row - t.h - 1]) [C.sent, W.opened, W.replied, W.count, W.reason, W.to, W.message, W.helper].concat(EVENTS.map(function (e) { return W[e]; })).forEach(function (h) {
      var was = get(t, row - t.h - 1, h); if (was !== '' && was !== undefined) put(t, row, h, '');
    });
    var lang = LANG_LABEL[x.lang] ? x.lang : 'en', max = Math.max(1, Math.min(30, Number(x.max) || 1));
    put(t, row, C.name, name);
    if (x.group) put(t, row, C.group, clean(x.group, 40));
    if (x.phone) put(t, row, C.phone, clean(x.phone, 20));
    writeMax(t, row, max); writeEvents(t, row, events);
    put(t, row, C.rsvp, 'Pending');
    put(t, row, W.code, id); put(t, row, W.link, site() + '?g=' + id); put(t, row, W.native, clean(x.native));
    put(t, row, W.lang, LANG_LABEL[lang]); put(t, row, W.family, x.family ? 'Yes' : ''); put(t, row, W.by, clean(by, 20) || 'website');
    out.push({ id: id, name: name, native: clean(x.native), lang: lang, side: side, events: events.join(','), max: max, phone: clean(x.phone, 20), group: clean(x.group, 40), family: x.family ? 'yes' : '' });
  });
  return { ok: true, guests: out };
}
function updateGuest(id, fields) {
  var f = find(id); if (!f) return { ok: false, error: 'not found' };
  var t = f.t, row = f.row;
  if ('name' in fields && clean(fields.name)) put(t, row, C.name, clean(fields.name));
  if ('native' in fields) put(t, row, W.native, clean(fields.native));
  if ('group' in fields) put(t, row, C.group, clean(fields.group, 40));
  if ('phone' in fields) put(t, row, C.phone, clean(fields.phone, 20));
  if ('lang' in fields && LANG_LABEL[fields.lang]) put(t, row, W.lang, LANG_LABEL[fields.lang]);
  if ('max' in fields) writeMax(t, row, Math.max(1, Math.min(30, Number(fields.max) || 1)));
  if ('events' in fields) writeEvents(t, row, (fields.events || []).filter(function (e) { return EVENTS.indexOf(e) > -1; }));
  if ('family' in fields) put(t, row, W.family, fields.family ? 'Yes' : '');
  if ('sent' in fields) {
    put(t, row, C.sent, fields.sent ? 'Yes' : 'No');
  }
  /* side is the tab the guest lives in; moving someone between tabs is done in the sheet itself */
  return 'side' in fields && fields.side !== t.side ? { ok: true, note: 'side' } : { ok: true };
}
/* 2026-12-27 (Sridhar: every guest has a Delete): any row the creator lists can be removed, typed by hand or not. The creator asks first, with the names */
function deleteGuest(id) {
  var f = find(id); if (!f) return { ok: false, error: 'not found' };
  var rg = f.t.sh.getRange(f.row, 1, 1, f.t.sh.getLastColumn()), formulas = rg.getFormulas()[0];
  rg.clearContent();                                           /* keeps dropdowns and formatting */
  formulas.forEach(function (x, j) { if (x) f.t.sh.getRange(f.row, j + 1).setFormula(x); });
  return { ok: true };
}
