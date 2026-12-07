/**
 * Manasa & Sridhar · wedding backend (Google Apps Script, bound to the "Our_Wedding" planner sheet).
 *
 * The website runs on the two guest tabs, "Guests - Sridhar" and "Guests - Manasa" (the tab decides the side).
 * setup() reshapes them for the website, once:
 *   - saves a hidden backup copy of each guest tab first, then clears the guest rows (first run only) so the list starts fresh,
 *   - removes planner-only columns (Side, Relation, City, Adults, Kids, Invite Mode, Diet, Stay Needed, Pickup Needed, Gift / Shagun),
 *     folding Adults + Kids into Total Pax,
 *   - adds the website columns and puts everything in a website-first order,
 *   - keeps Group, Total Pax, the four event columns, Invite Sent and RSVP under the same names, so Home, Events and both Dashboards keep working,
 *   - moves the guest tabs (and a new "Website RSVPs" log) up next to the dashboards,
 *   - sets Home Functions on the Events tab to Sat 20 Feb (the Haldi).
 * Typing a name into a guest tab by hand gives that row its invite code and link right away (onEdit).
 * Columns are found by their header text, so running setup again is harmless.
 *
 * Guests can only read their own invite (by its random code). Everything else needs the admin passphrase,
 * which lives in Script Properties (ADMIN_KEY) and never in the public website code.
 */

var SITE = 'https://sridhar3akella.github.io/wedding/';   /* override with a SITE_URL script property once the domain is live */
var TABS = { groom: 'Guests - Sridhar', bride: 'Guests - Manasa' };
var HEAD_ROW = 4;                                           /* the header row ("Guest / Family Name", "Group", ...) */

/* your planner's own columns (matched by header text) */
var C = { name: 'Guest / Family Name', group: 'Group', phone: 'Phone', pax: 'Total Pax', sent: 'Invite Sent', rsvp: 'RSVP', notes: 'Notes' };
/* planner-only columns setup removes (their old values stay in the hidden backup tabs) */
var DROP = ['Side', 'Relation', 'City', 'Adults', 'Kids', 'Invite Mode', 'Diet', 'Stay Needed', 'Pickup Needed', 'Gift / Shagun'];
/* which planner column decides whether a guest is invited to each website event */
var EVENT_COL = { haldi: 'Home Functions', puja: 'Wedding Day 1', sangeet: 'Wedding Day 1', wedding: 'Wedding Day 2' };

/* the website's columns */
var W = {
  code: 'Invite Code', link: 'Invite Link', native: 'Name in Telugu / Hindi', lang: 'Invite Language', family: '& Family',
  opened: 'Opened', replied: 'Replied', haldi: 'Haldi', puja: 'Puja', sangeet: 'Sangeet', wedding: 'Wedding',
  count: 'Coming (pax)', reason: 'Maybe Because', to: 'Message To', message: 'Message', helper: 'Wants to Help', by: 'Added By'
};
var W_ORDER = ['code', 'link', 'native', 'lang', 'family', 'opened', 'replied', 'haldi', 'puja', 'sangeet', 'wedding', 'count', 'reason', 'to', 'message', 'helper', 'by'];
/* the column order setup leaves the guest tabs in: who, invited to, where it stands, what they said, then the plumbing */
var ORDER = [C.name, W.native, W.family, W.lang, C.group, C.phone, C.pax,
  'Engagement', 'Home Functions', 'Wedding Day 1', 'Wedding Day 2',
  C.sent, W.opened, C.rsvp, W.replied, W.count, W.haldi, W.puja, W.sangeet, W.wedding, W.helper, W.to, W.message, W.reason,
  W.link, W.code, W.by, C.notes];
var HIDE = ['Engagement', W.code, W.by];
var TAB_ORDER = ['Home', 'Dashboard - Sridhar', 'Dashboard - Manasa', 'Guests - Sridhar', 'Guests - Manasa', 'Website RSVPs'];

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
    [C.name, C.pax, C.rsvp, C.sent, C.group, EVENT_COL.haldi, EVENT_COL.puja, EVENT_COL.wedding].forEach(function (h) {
      if (!have[h]) throw new Error('"' + TABS[side] + '" has no "' + h + '" column in row ' + HEAD_ROW);
    });

    /* 1. a hidden backup of the tab exactly as it was, made only the first time */
    var bName = 'Backup · ' + TABS[side];
    if (!ss.getSheetByName(bName)) { var b = sh.copyTo(ss); b.setName(bName); b.hideSheet(); }

    /* 2. start fresh: the guest rows are cleared once, on the first run only (the backup above keeps the old list) */
    var props = PropertiesService.getScriptProperties(), flag = 'WIPED ' + TABS[side];
    if (!props.getProperty(flag)) {
      var n = sh.getMaxRows() - HEAD_ROW;
      if (n > 0) sh.getRange(HEAD_ROW + 1, 1, n, sh.getMaxColumns()).clearContent();
      props.setProperty(flag, new Date().toISOString());
    }

    /* 3. drop the planner-only columns, right to left */
    DROP.map(function (h) { return have[h]; }).filter(Boolean).sort(function (x, y) { return y - x; })
      .forEach(function (c) { sh.deleteColumn(c); });

    /* 4. website-first order for the columns already there (all inside your table, so it simply reorders it) */
    ORDER.forEach(function (h, i) {
      var cur = headers(sh)[h], want = ORDER.slice(0, i).filter(function (x) { return headers(sh)[x]; }).length + 1;
      if (cur && cur !== want) sh.moveColumns(sh.getRange(1, cur, sh.getMaxRows(), 1), want);
    });

    /* 5. add the website columns that are missing, each inserted in its place inside the table (Notes stays last) */
    var rowsN = sh.getMaxRows() - HEAD_ROW;
    ORDER.forEach(function (h, i) {
      if (headers(sh)[h]) return;
      var next = ORDER.slice(i + 1).map(function (x) { return headers(sh)[x]; }).filter(Boolean)[0];
      sh.insertColumnBefore(next);
      sh.getRange(HEAD_ROW, next).setValue(h);
      sh.getRange(HEAD_ROW + 1, next, rowsN, 1).clearDataValidations().clearContent();
    });

    /* 6. dropdowns, notes, a soft lock on the codes, widths, and tuck away the plumbing */
    have = headers(sh);
    var rows = sh.getMaxRows() - HEAD_ROW, col = function (h) { return sh.getRange(HEAD_ROW + 1, have[h], rows, 1); };
    col(W.code).setNumberFormat('@'); col(C.phone).setNumberFormat('@');
    col(W.lang).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(values(LANG_LABEL), true).setAllowInvalid(false).build());
    col(W.family).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).build());
    var note = function (h, t) { sh.getRange(HEAD_ROW, have[h]).setNote(t); };
    note(C.name, 'How the invite addresses them, e.g. "Ravi Mavayya" or "Lasya & Kiran".');
    note(W.native, 'Optional. Their name in Telugu or Hindi script, used when the invite is in that language.');
    note(W.family, 'Yes = the invite says "and family".');
    note(W.lang, 'Which language their invite opens in. Blank means Telugu + English.');
    note(C.pax, 'How many people this invite covers. The reply form lets them choose up to this many.');
    note(EVENT_COL.haldi, 'Yes = invited to the Haldi.');
    note(EVENT_COL.puja, 'Yes = invited to the Puja and the Sangeet.');
    note(EVENT_COL.wedding, 'Yes = invited to the Wedding.');
    note(C.rsvp, 'Filled in automatically when they reply on the website.');
    note(W.link, 'Their private invite link. Copy it from here or from the creator page.');
    note(W.code, 'Filled by the website. The link uses this code, so please don\'t edit it.');
    if (!sh.getProtections(SpreadsheetApp.ProtectionType.RANGE).some(function (p) { return p.getDescription() === 'Invite codes'; })) {
      sh.getRange(HEAD_ROW + 1, have[W.link], rows, 2).protect().setDescription('Invite codes').setWarningOnly(true);
    }
    [W.opened, W.replied, W.count, W.haldi, W.puja, W.sangeet, W.wedding, W.helper, W.to, W.message, W.reason, W.link, W.code, W.by]
      .forEach(function (h) { sh.getRange(HEAD_ROW, have[h]).setBackground('#f6dde8').setFontColor('#5b2340'); });
    sh.setColumnWidth(have[W.message], 260); sh.setColumnWidth(have[W.link], 240); sh.setColumnWidth(have[W.native], 150);
    HIDE.forEach(function (h) { if (have[h]) sh.hideColumns(have[h]); });
    sh.setFrozenColumns(1);
  });

  /* the reply log */
  var log = ss.getSheetByName(LOG) || ss.insertSheet(LOG);
  log.getRange(1, 1, 1, LOG_COLS.length).setValues([LOG_COLS]).setFontWeight('bold').setBackground('#f6dde8').setFontColor('#5b2340');
  log.setFrozenRows(1);
  log.getRange(2, 2, log.getMaxRows() - 1, 1).setNumberFormat('@');

  /* the Haldi is on the morning of Saturday 20 Feb, so Home Functions moves to that date on the Events tab */
  var ev = ss.getSheetByName('Events');
  if (ev) {
    var eh = ev.getRange(HEAD_ROW, 1, 1, ev.getLastColumn()).getValues()[0], dc = eh.indexOf('Date') + 1;
    var names = ev.getRange(HEAD_ROW + 1, 1, Math.max(ev.getLastRow() - HEAD_ROW, 1), 1).getValues();
    names.forEach(function (r, i) { if (String(r[0]).trim() === 'Home Functions' && dc) ev.getRange(HEAD_ROW + 1 + i, dc).setValue(new Date(2027, 1, 20)); });
  }

  /* guest tabs up front, right after the dashboards */
  var pos = 1;
  TAB_ORDER.forEach(function (name) {
    var t = ss.getSheetByName(name); if (!t) return;
    ss.setActiveSheet(t); ss.moveActiveSheet(pos++);
  });
  ss.setActiveSheet(ss.getSheetByName(TABS.groom));

  Logger.log(PropertiesService.getScriptProperties().getProperty('ADMIN_KEY') ? 'Done.' : 'Done. Now add ADMIN_KEY under Project Settings → Script properties.');
}

/* ======================================================================= typing a guest in by hand */
/* when you type a name into a guest tab, the row gets its invite code, link, default language and Pending straight away */
function onEdit(e) {
  try {
    var sh = e.range.getSheet(), side = null;
    Object.keys(TABS).forEach(function (s) { if (TABS[s] === sh.getName()) side = s; });
    if (!side || e.range.getLastRow() <= HEAD_ROW) return;
    var c = headers(sh); if (!c[C.name] || !c[W.code]) return;
    var tabs = Object.keys(TABS).map(load), taken = {};
    tabs.forEach(function (t) { t.v.forEach(function (r, i) { var x = get(t, i, W.code); if (x) taken[x] = 1; }); });
    var t = tabs.filter(function (x) { return x.side === side; })[0];
    for (var row = Math.max(e.range.getRow(), HEAD_ROW + 1); row <= e.range.getLastRow(); row++) {
      var i = row - HEAD_ROW - 1; if (!t.v[i] || !String(get(t, i, C.name)).trim() || get(t, i, W.code)) continue;
      var id = newId(taken);
      put(t, row, W.code, id); put(t, row, W.link, site() + '?g=' + id);
      if (!get(t, i, W.lang)) put(t, row, W.lang, LANG_LABEL['te-en']);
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
  var row2 = HEAD_ROW + t.v.length + 1;
  while (used[row2]) row2++;
  return row2;
}
function writeEvents(t, row, events) {
  put(t, row, EVENT_COL.haldi, events.indexOf('haldi') > -1 ? 'Yes' : 'No');
  put(t, row, EVENT_COL.puja, events.indexOf('puja') > -1 || events.indexOf('sangeet') > -1 ? 'Yes' : 'No');
  put(t, row, EVENT_COL.wedding, events.indexOf('wedding') > -1 ? 'Yes' : 'No');
}
function writeMax(t, row, max) { put(t, row, C.pax, max); }
function addGuests(list, by) {
  var tabs = { groom: load('groom'), bride: load('bride') }, taken = {}, used = {}, out = [];
  Object.keys(tabs).forEach(function (s) { var t = tabs[s]; t.v.forEach(function (r, i) { var c = get(t, i, W.code); if (c) taken[c] = 1; }); used[s] = {}; });
  list.slice(0, 300).forEach(function (x) {
    var name = clean(x.name); if (!name) return;
    var side = x.side === 'bride' ? 'bride' : 'groom', t = tabs[side], row = freeRow(t, used[side]); used[side][row] = 1;
    var id = newId(taken), events = (x.events || []).filter(function (e) { return EVENTS.indexOf(e) > -1; });
    var lang = LANG_LABEL[x.lang] ? x.lang : 'te-en', max = Math.max(1, Math.min(30, Number(x.max) || 1));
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
/* only guests added from the creator page can be removed from it; your planner rows are left alone */
function deleteGuest(id) {
  var f = find(id); if (!f) return { ok: false, error: 'not found' };
  if (!get(f.t, f.i, W.by)) return { ok: false, error: 'This guest is from your planner sheet. Remove them there.' };
  var rg = f.t.sh.getRange(f.row, 1, 1, f.t.sh.getLastColumn()), formulas = rg.getFormulas()[0];
  rg.clearContent();                                           /* keeps dropdowns and formatting */
  formulas.forEach(function (x, j) { if (x) f.t.sh.getRange(f.row, j + 1).setFormula(x); });
  return { ok: true };
}
