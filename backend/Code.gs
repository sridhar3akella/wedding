/**
 * Manasa & Sridhar · wedding backend (Google Apps Script, bound to the "Our_Wedding" planner sheet).
 *
 * The website reads and writes the two guest tabs you already keep, "Guests - Sridhar" and "Guests - Manasa".
 * It never moves, renames or deletes your columns. It only:
 *   - adds a block of website columns to the RIGHT of "Notes" on both guest tabs (setup does this once),
 *   - fills the RSVP, Invite Sent and Invite Mode cells, and the event Yes/No cells when you edit a guest on the creator page,
 *   - adds new guests made on the creator page into the first empty row of the right tab,
 *   - keeps a log of every reply in a new tab, "Website RSVPs".
 * Columns are found by their header text, so you can reorder or add your own columns freely.
 *
 * Guests can only read their own invite (by its random code). Everything else needs the admin passphrase,
 * which lives in Script Properties (ADMIN_KEY) and never in the public website code.
 */

var SITE = 'https://sridhar3akella.github.io/wedding/';   /* override with a SITE_URL script property once the domain is live */
var TABS = { groom: 'Guests - Sridhar', bride: 'Guests - Manasa' };
var HEAD_ROW = 4;                                           /* the row with "Guest / Family Name", "Side", ... */

/* your planner's own columns (matched by header text) */
var C = {
  name: 'Guest / Family Name', side: 'Side', group: 'Group', phone: 'Phone', adults: 'Adults', kids: 'Kids', pax: 'Total Pax',
  mode: 'Invite Mode', sent: 'Invite Sent', rsvp: 'RSVP'
};
/* which planner column decides whether a guest is invited to each website event */
var EVENT_COL = { haldi: 'Home Functions', puja: 'Wedding Day 1', sangeet: 'Wedding Day 1', wedding: 'Wedding Day 2' };

/* the website's columns, added after "Notes" */
var W = {
  code: 'Invite Code', link: 'Invite Link', native: 'Name in Telugu / Hindi', lang: 'Invite Language', family: '& Family',
  opened: 'Opened', replied: 'Replied', haldi: 'Haldi', puja: 'Puja', sangeet: 'Sangeet', wedding: 'Wedding',
  count: 'Coming (pax)', reason: 'Maybe Because', to: 'Message To', message: 'Message', helper: 'Wants to Help', by: 'Added By'
};
var W_ORDER = ['code', 'link', 'native', 'lang', 'family', 'opened', 'replied', 'haldi', 'puja', 'sangeet', 'wedding', 'count', 'reason', 'to', 'message', 'helper', 'by'];

var LOG = 'Website RSVPs';
var LOG_COLS = ['When', 'Invite Code', 'Name', 'Side', 'Haldi', 'Puja', 'Sangeet', 'Wedding', 'Coming (pax)', 'Maybe Because', 'Message To', 'Message', 'Wants to Help', 'Language'];

var ANSWERS = ['yes', 'maybe', 'no'];
var EVENTS = ['haldi', 'puja', 'sangeet', 'wedding'];
var LANG_LABEL = { 'te-en': 'Telugu + English', te: 'Telugu', 'hi-en': 'Hindi + English', en: 'English' };

/* ======================================================================= setup (run once from the editor) */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABS).forEach(function (side) {
    var sh = ss.getSheetByName(TABS[side]);
    if (!sh) throw new Error('Could not find the tab "' + TABS[side] + '"');
    var have = headers(sh);
    [C.name, C.pax, C.rsvp, C.sent, EVENT_COL.haldi, EVENT_COL.puja, EVENT_COL.wedding].forEach(function (h) {
      if (!have[h]) throw new Error('"' + TABS[side] + '" has no "' + h + '" column in row ' + HEAD_ROW);
    });
    var styleFrom = sh.getRange(HEAD_ROW, lastHeaderCol(sh));
    W_ORDER.forEach(function (k) {
      if (have[W[k]]) return;                                  /* already there: running setup again is harmless */
      var col = lastHeaderCol(sh) + 1;
      if (col > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), col - sh.getMaxColumns());
      var cell = sh.getRange(HEAD_ROW, col);
      styleFrom.copyTo(cell, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
      cell.setValue(W[k]).setBackground('#f6dde8').setFontColor('#5b2340');
      have[W[k]] = col;
    });
    var rows = sh.getMaxRows() - HEAD_ROW;
    sh.getRange(HEAD_ROW + 1, have[W.code], rows, 1).setNumberFormat('@');
    sh.getRange(HEAD_ROW + 1, have[W.lang], rows, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(values(LANG_LABEL), true).setAllowInvalid(false).build());
    sh.getRange(HEAD_ROW + 1, have[W.family], rows, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).build());
    sh.getRange(HEAD_ROW, have[W.code]).setNote('Filled by the website. Each guest\'s private link uses this code, so please don\'t edit it.');
    sh.getRange(HEAD_ROW, have[W.native]).setNote('Optional. Their name in Telugu or Hindi script, used when the invite is in that language.');
    sh.getRange(HEAD_ROW, have[W.lang]).setNote('Which language their invite opens in. Blank means Telugu + English.');
    sh.getRange(HEAD_ROW, have[W.family]).setNote('Yes = the invite says "and family".');
    var codeCol = sh.getRange(HEAD_ROW + 1, have[W.code], rows, 2);
    if (!sh.getProtections(SpreadsheetApp.ProtectionType.RANGE).some(function (p) { return p.getDescription() === 'Invite codes'; })) {
      codeCol.protect().setDescription('Invite codes').setWarningOnly(true);
    }
    sh.setColumnWidth(have[W.code], 96); sh.setColumnWidth(have[W.link], 260); sh.setColumnWidth(have[W.message], 260);
  });
  var log = ss.getSheetByName(LOG) || ss.insertSheet(LOG);
  log.getRange(1, 1, 1, LOG_COLS.length).setValues([LOG_COLS]).setFontWeight('bold').setBackground('#f6dde8').setFontColor('#5b2340');
  log.setFrozenRows(1);
  log.getRange(2, 2, log.getMaxRows() - 1, 1).setNumberFormat('@');
  if (!PropertiesService.getScriptProperties().getProperty('ADMIN_KEY')) {
    Logger.log('Done. Now add ADMIN_KEY under Project Settings → Script properties.');
  } else Logger.log('Done.');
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
function withLock(fn) { var l = LockService.getScriptLock(); l.waitLock(15000); try { return fn(); } finally { l.releaseLock(); } }

function isAdmin(key) {
  var real = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!real || !key || key.length !== real.length) return false;
  var diff = 0; for (var i = 0; i < real.length; i++) diff |= real.charCodeAt(i) ^ key.charCodeAt(i);
  return diff === 0;
}

/* ======================================================================= sheet helpers */
function values(o) { return Object.keys(o).map(function (k) { return o[k]; }); }
function site() { return PropertiesService.getScriptProperties().getProperty('SITE_URL') || SITE; }
function headers(sh) {
  var n = sh.getLastColumn(), h = n ? sh.getRange(HEAD_ROW, 1, 1, n).getValues()[0] : [], m = {};
  h.forEach(function (v, i) { v = String(v).trim(); if (v && !m[v]) m[v] = i + 1; });
  return m;
}
function lastHeaderCol(sh) {
  var n = sh.getLastColumn(), h = sh.getRange(HEAD_ROW, 1, 1, n).getValues()[0];
  for (var i = h.length - 1; i >= 0; i--) if (String(h[i]).trim()) return i + 1;
  return 0;
}
/* one guest tab, read in a single call */
function load(side) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS[side]), c = headers(sh);
  var n = Math.max(sh.getLastRow() - HEAD_ROW, 0), w = sh.getLastColumn();
  return { side: side, sh: sh, c: c, v: n ? sh.getRange(HEAD_ROW + 1, 1, n, w).getValues() : [] };
}
function get(t, i, header) { var c = t.c[header]; return c ? t.v[i][c - 1] : ''; }
function put(t, row, header, value) {
  var c = t.c[header]; if (!c) return;
  t.sh.getRange(row, c).setValue(value);
  var i = row - HEAD_ROW - 1; if (t.v[i]) t.v[i][c - 1] = value;
}
function find(id) {
  if (!id) return null;
  id = String(id);
  var sides = Object.keys(TABS);
  for (var s = 0; s < sides.length; s++) {
    var t = load(sides[s]);
    for (var i = 0; i < t.v.length; i++) if (String(get(t, i, W.code)) === id) return { t: t, i: i, row: HEAD_ROW + 1 + i };
  }
  return null;
}
function yes(v) { return /^(yes|y|true|✓|☑)$/i.test(String(v).trim()); }
function langOf(v) {
  v = String(v || '').trim(); if (LANG_LABEL[v]) return v;
  for (var k in LANG_LABEL) if (LANG_LABEL[k].toLowerCase() === v.toLowerCase()) return k;
  return 'te-en';
}
function answerOf(v) { v = String(v || '').trim().toLowerCase(); return ANSWERS.indexOf(v) > -1 ? v : ''; }
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
function newId(taken) {
  var a = 'abcdefghjkmnpqrstuvwxyz23456789', s;
  do { s = ''; for (var i = 0; i < 7; i++) s += a.charAt(Math.floor(Math.random() * a.length)); } while (taken[s]);
  taken[s] = 1; return s;
}
function clean(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n || 120); }
function stamp(v) { return v instanceof Date ? v.toISOString() : String(v || ''); }

/* a planner row, in the shape the website and creator page use */
function guestAt(t, i) {
  var events = EVENTS.filter(function (e) { return yes(get(t, i, EVENT_COL[e])); });
  var pax = Number(get(t, i, C.pax)) || (Number(get(t, i, C.adults)) || 0) + (Number(get(t, i, C.kids)) || 0) || 1;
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
  var count = come || maybe ? Math.max(1, Math.min(g.max, Math.round(Number(b.count) || 1))) : 0;
  var reason = maybe ? clean(b.maybeReason, 400) : '', msg = clean(b.message, 800), to = msg ? (b.messageTo === 'families' ? 'The families' : 'The couple') : '';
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
  var count = come ? Math.max(1, Math.min(10, Math.round(Number(b.count) || 1))) : 0, msg = clean(b.message, 800);
  logReply([new Date(), '(main link)', name, '', cap(answers.haldi), cap(answers.puja), cap(answers.sangeet), cap(answers.wedding), count,
    answers.haldi === 'maybe' || answers.puja === 'maybe' || answers.sangeet === 'maybe' || answers.wedding === 'maybe' ? clean(b.maybeReason, 400) : '',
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
      var row = HEAD_ROW + 1 + i;
      if (!get(t, i, W.code)) {
        var id = newId(taken);
        put(t, row, W.code, id); put(t, row, W.link, site() + '?g=' + id);
        if (!get(t, i, W.lang)) put(t, row, W.lang, LANG_LABEL['te-en']);
      }
      out.push(guestAt(t, i));
    });
  });
  return { ok: true, guests: out };
}
/* the first row of the tab whose name cell is empty (inside your table), else a new row below it */
function freeRow(t, used) {
  for (var i = 0; i < t.v.length; i++) {
    var row = HEAD_ROW + 1 + i;
    if (!used[row] && !String(get(t, i, C.name)).trim()) return row;
  }
  var last = HEAD_ROW + t.v.length, row2 = Math.max(last + 1, HEAD_ROW + 1);
  while (used[row2]) row2++;
  if (t.c[C.pax] && row2 > HEAD_ROW + 1) t.sh.getRange(row2 - 1, t.c[C.pax]).copyTo(t.sh.getRange(row2, t.c[C.pax])); /* keep the Total Pax formula going */
  return row2;
}
function writeEvents(t, row, events) {
  put(t, row, EVENT_COL.haldi, events.indexOf('haldi') > -1 ? 'Yes' : 'No');
  put(t, row, EVENT_COL.puja, events.indexOf('puja') > -1 || events.indexOf('sangeet') > -1 ? 'Yes' : 'No');
  put(t, row, EVENT_COL.wedding, events.indexOf('wedding') > -1 ? 'Yes' : 'No');
}
function writeMax(t, row, max) {
  var i = row - HEAD_ROW - 1, kids = t.v[i] ? Number(get(t, i, C.kids)) || 0 : 0;
  put(t, row, C.adults, Math.max(1, max - kids));
}
function addGuests(list, by) {
  var tabs = { groom: load('groom'), bride: load('bride') }, taken = {}, used = {}, out = [];
  Object.keys(tabs).forEach(function (s) { var t = tabs[s]; t.v.forEach(function (r, i) { var c = get(t, i, W.code); if (c) taken[c] = 1; }); used[s] = {}; });
  list.slice(0, 300).forEach(function (x) {
    var name = clean(x.name); if (!name) return;
    var side = x.side === 'bride' ? 'bride' : 'groom', t = tabs[side], row = freeRow(t, used[side]); used[side][row] = 1;
    var id = newId(taken), events = (x.events || []).filter(function (e) { return EVENTS.indexOf(e) > -1; });
    var lang = LANG_LABEL[x.lang] ? x.lang : 'te-en', max = Math.max(1, Math.min(30, Number(x.max) || 1));
    put(t, row, C.name, name); put(t, row, C.side, side === 'bride' ? 'Bride' : 'Groom');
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
    if (fields.sent && !get(t, f.i, C.mode)) put(t, row, C.mode, 'Digital');
  }
  /* side is the tab the guest lives in; moving someone between tabs is done in the sheet itself */
  return 'side' in fields && fields.side !== t.side ? { ok: true, note: 'side' } : { ok: true };
}
/* only guests added from the creator page can be removed from it; your planner rows are left alone */
function deleteGuest(id) {
  var f = find(id); if (!f) return { ok: false, error: 'not found' };
  if (!get(f.t, f.i, W.by)) return { ok: false, error: 'This guest is from your planner sheet. Remove them there.' };
  var rg = f.t.sh.getRange(f.row, 1, 1, f.t.sh.getLastColumn()), formulas = rg.getFormulas()[0];
  rg.clearContent();                                           /* keeps dropdowns and formatting */
  formulas.forEach(function (x, j) { if (x) f.t.sh.getRange(f.row, j + 1).setFormula(x); });
  return { ok: true };
}
