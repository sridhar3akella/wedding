(function () {
  'use strict';

  var W = window.WED, T = window.T;
  var API = W.api[W.env];
  var BASE = location.href.replace(/create\/.*$/, '').split('?')[0]; /* the invite page, wherever the site lives */
  var ART = BASE + 'assets/art/';
  var EV = { haldi: 'Haldi', puja: 'Puja', sangeet: 'Sangeet', wedding: 'Wedding' };
  var key = sessionStorage.getItem('wed-key') || '';
  var who = localStorage.getItem('wed-who') || 'Sridhar';
  var guests = [], current = null, editingId = null;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(msg) { var t = $('[data-toast]'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 2200); }
  /* 2026-12-25 (Sridhar): parents' versions. An invite made by "Manasa's parents" or "Sridhar's parents" (kept in the sheet as Added By), or opened here by them,
     gets their link: its own preview picture, their child and names first. */
  var HOSTS = { 'Manasa parents': 'manasa', 'Sridhar parents': 'sridhar' };
  function hostOf(g) { if (g && g.general) return g.from === 'both' ? 'both' : HOSTS[g.createdBy] || ''; return (g && HOSTS[g.createdBy]) || HOSTS[who] || ''; }
  var SITE = /^(localhost|127\.|$)/.test(location.hostname) ? BASE : W.site || BASE; /* what guests are sent: W.site; while testing, this copy */
  /* whose side the invite names first: Manasa's for anything made from her login, parents or not (Sridhar's on the plain link) */
  function herFirst(g) { var h = hostOf(g); return h ? h === 'manasa' : /^Manasa/.test((g && g.createdBy) || who); }
  function linkFor(g) { var h = hostOf(g) || (herFirst(g) ? 'manasa' : ''); return SITE + (h ? h + '/' : '') + (g.general ? (g.lang && g.lang !== 'en' ? '?lang=' + g.lang : '') : '?g=' + g.id + nameBits(g)); }
  /* the link carries the guest's name, so their card shows it the moment it opens (read by js/invite.js, linkGuest). n = name, m = Telugu or Hindi spelling (two hex digits a letter, far shorter than
     percent codes), f = and family, l = language when not Telugu + English (those open the site in English: siteLang() in js/invite.js). Punctuation is coded, or WhatsApp cuts a full stop or bracket off the end of the link. */
  function nameBits(g) {
    var n = String(g.name || '').trim(); if (!n) return '';
    var lang = g.lang || 'en', base = lang === 'te' || lang === 'te-en' ? 0xC00 : lang === 'hi-en' ? 0x900 : 0, m = '';
    var q = '&n=' + encodeURIComponent(n).replace(/[!'()*._~-]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); }).replace(/%20/g, '+');
    if (base) m = String(g.native || '').replace(/[\u200c\u200d.]/g, '').trim().split('') /* joiners and the dot after an initial have no place in the two-digit code */.map(function (c) { var d = c.charCodeAt(0) - base; return c === ' ' ? '_' : d >= 0 && d < 128 ? (d < 16 ? '0' : '') + d.toString(16) : '?'; }).join('');
    return q + (m && m.indexOf('?') < 0 ? '&m=' + m : '') + (g.family === true || g.family === 'yes' ? '&f=1' : '') + (lang !== 'te-en' ? '&l=' + lang : '');
  }
  /* guests who have a link-preview card (made by tools/make-previews.js, listed in s/index.json) get the preview link in their message: WhatsApp then shows their own picture */
  var previews = [];
  try { fetch(BASE + 's/index.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (a) { if (Array.isArray(a)) previews = a; }).catch(function () {}); } catch (e) {}
  function shareLinkFor(g) { return !hostOf(g) && !herFirst(g) && previews.indexOf(g.id) > -1 ? SITE + 's/' + g.id + '.html' : linkFor(g); }
  function norm(g) {
    var o = {}; for (var k in g) o[k] = g[k];
    ['name', 'native', 'phone', 'group'].forEach(function (k) { if (typeof o[k] === 'string') o[k] = o[k].replace(/^'(?=[=+\-@])/, ''); }); /* the sheet script's guard against formulas is not part of the value */
    o.events = Array.isArray(g.events) ? g.events : String(g.events || '').split(',').filter(Boolean);
    return o;
  }

  /* ================================================================ backend */
  function demoStore(v) {
    if (v) { localStorage.setItem('demoGuests', JSON.stringify(v)); return v; }
    try { return JSON.parse(localStorage.getItem('demoGuests') || '{}'); } catch (e) { return {}; }
  }
  function api(action, data) {
    data = data || {};
    if (!API) return Promise.resolve(demo(action, data));
    data.action = action; data.key = key; data.by = who;
    var stop = window.AbortController ? new AbortController() : null, late = stop && setTimeout(function () { stop.abort(); }, 45000); /* a silent line must end in an answer, never in "Creating…" for ever */
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data), signal: stop ? stop.signal : undefined }).then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(late); return j; }, function (e) { clearTimeout(late); throw e; });
  }
  /* 2026-12-31 (Sridhar: "Once I have added, it needs to be added and go to the sheet"). A guest counts as added only when their row has been read back from the sheet: the script's "ok" is not enough,
     and a lost answer is not a failure. What was sent is kept on this device until then ('wed-unsaved'), so a phone that closes the page half way is told about it the next time. */
  var saving = 0, loaded = false;
  function nameKey(g) { return (g.side === 'bride' ? 'bride' : 'groom') + '|' + String(g.name || '').trim().slice(0, 120).toLowerCase(); }
  function namesakes(list, k) { return list.filter(function (x) { return nameKey(x) === k; }); }
  function unsaved(v) {
    try { if (v) localStorage.setItem('wed-unsaved', JSON.stringify(v)); return v || JSON.parse(localStorage.getItem('wed-unsaved') || '[]'); } catch (e) { return v || []; }
  }
  function later(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  /* a sheet that does not answer is asked again and again, quietly, for about a minute, before anything is said (Sridhar, 2026-12-31: "dont give me that error") */
  var WAITS = window.CHECK_WAITS || [1500, 4000, 8000, 15000, 25000];
  function readSheet(patient) {
    function once() { return api('admin.list').then(function (j) { if (!j.ok) throw new Error(j.error || 'failed'); return j.guests; }); }
    var from = Date.now(); /* a line that says nothing takes 45 s a try: stop asking after about a minute and a half */
    return (patient ? WAITS : WAITS.slice(0, 2)).reduce(function (p, ms) { return p.catch(function (e) { if (Date.now() - from > 75000) throw e; return later(ms).then(once); }); }, once());
  }
  /* 2026-12-31 (Sridhar saw a save "fail" that had gone in): the script's answer can be lost or refused while the sheet holds the change. So a change counts as failed only when the sheet,
     asked again, does not hold it, and a second try does not take either. holds(row) says whether the row has it. An error with .unknown: the sheet could not be read, so nobody knows */
  var turns = {};
  function write(id, fields, holds) {
    peek = null;
    var key = id + ' ' + Object.keys(fields).join(), mine = turns[key] = (turns[key] || 0) + 1;
    function send() { return api('admin.update', { id: id, fields: fields }).then(function (j) { if (!j.ok) throw new Error(j.error || 'failed'); return j; }); }
    function look(e) {
      return later(1000).then(function () { return readSheet(true); }).then(function (raw) { if (holds(raw.map(norm).filter(function (x) { return x.id === id; })[0])) return { ok: true }; throw e; }, function () { e.unknown = true; throw e; });
    }
    return send().catch(function (e) {
      return look(e).catch(function () { return turns[key] !== mine ? { ok: true } /* a newer tap has taken over: never send the old one again */ : send().catch(look); });
    });
  }
  var blind = false; /* true while what was sent could not be looked for */
  /* One request carries the whole guest, the Wedding too (2027-01-02, Sridhar: adding one takes a while). Until 31 Dec the Wedding was ticked in a second request, for a sheet script that crashed on it;
     the tick below now only repairs a row that came back without it. Gives { guests: the rows now in the sheet, lost: who is not }; a guest whose tick did not go in is marked missed. */
  function addGuests(list) {
    peek = null;
    var known = {}, sure = loaded, mine = list.map(nameKey), by = who;
    guests.forEach(function (g) { known[g.id] = 1; });
    unsaved(unsaved().filter(function (u) { return mine.indexOf(nameKey(u.g)) < 0; }).concat(list.map(function (g) { return { g: g, by: by, had: namesakes(guests, nameKey(g)).map(function (x) { return x.id; }) }; })));
    saving++; showUnsaved();
    function over() { saving--; peek = null; }
    function proof(made) { /* the sheet, once it answers; and asked once more before anyone is called missing */
      var here = function (raw) { return made ? made.some(function (m) { return raw.some(function (r) { return r.id === m.id; }); }) : raw.some(function (r) { return mine.indexOf(nameKey(norm(r))) > -1 && !known[r.id]; }); };
      return readSheet(true).then(function (raw) { return here(raw) ? raw : later(WAITS[1]).then(function () { return readSheet(true); }); });
    }
    return api('admin.add', { guests: list }).then(function (j) { return j.ok && j.guests.length ? j.guests : null; }, function () { return null; }).then(function (made) {
      $$('[data-submit], [data-form="bulk"] .btn').forEach(function (b) { if (b.disabled) b.textContent = 'Checking it saved…'; });
      return proof(made).then(function (raw) {
        var sheet = raw.map(norm), used = {};
        var rows = list.map(function (g, i) { /* each one asked for, against the sheet: by the code the script gave (however the sheet spells the name), or after a lost answer a new row of this login's under that name */
          var row = sheet.filter(function (x) {
            if (used[x.id]) return false;
            if (made && made.length === list.length) return x.id === made[i].id;
            if (nameKey(x) !== nameKey(g)) return false;
            return made ? made.some(function (m) { return m.id === x.id; }) : sure && !known[x.id] && x.createdBy === by;
          })[0];
          if (row) used[row.id] = 1;
          return row;
        });
        if (!rows.some(Boolean)) throw new Error('NOT saved: nothing reached the guest sheet. Press the button again.');
        return rows.reduce(function (before, row, i) {
          return before.then(function () {
            if (!row || list[i].events.indexOf('wedding') < 0 || row.events.indexOf('wedding') > -1) return;
            return write(row.id, { events: list[i].events }, function (r) { return r && r.events.indexOf('wedding') > -1; }).then(function () { row.events = list[i].events.slice(); raw.forEach(function (r) { if (r.id === row.id) r.events = list[i].events.join(); }); }, function () { row.missed = true; });
          });
        }, Promise.resolve()).then(function () {
          over(); fillList(raw); reconcile();
          return { guests: rows.filter(Boolean), lost: list.filter(function (g, i) { return !rows[i]; }) };
        });
      }, function () {
        blind = true; keepLooking(mine);
        throw new Error(UNSURE);
      });
    }).catch(function (e) { over(); showUnsaved(); throw e; });
  }
  var UNSURE = 'Not confirmed yet: the guest sheet isn’t answering. This page keeps checking, so there’s no need to add them again.';
  /* after the calm word, it still looks every half minute, and puts the invite up the moment the sheet shows it */
  var awaited = null, looking = null;
  function keepLooking(keys) {
    awaited = keys; clearInterval(looking);
    var turns = 0; looking = setInterval(function () { if (!blind || ++turns > 20) clearInterval(looking); else refresh(true); }, WAITS[WAITS.length - 1]);
  }
  function arrived() {
    var keys = awaited; awaited = null; if (!keys) return;
    var found = guests.filter(function (g) { return keys.indexOf(nameKey(g)) > -1; });
    $$('[data-err]').forEach(function (p) { if (p.textContent === UNSURE) p.hidden = true; });
    if (keys.length === 1 && found.length && !editingId && !one.hidden && nameKey(formGuest(one)) === keys[0]) { var g = found[0]; stopEdit(); showResult(g); }
    else if (keys.length > 1 && found.length && keys.indexOf(nameKey(bulkLines(formGuest(bulk))[0] || {})) > -1) { bulk.lines.value = ''; showBatch(found.slice(0, keys.length)); }
    toast('Confirmed: saved in the guest sheet.');
  }
  /* whatever was sent and is not in the sheet is said out loud, with a way to add it again */
  function showUnsaved() {
    var left = saving || (blind && awaited) ? [] : unsaved();
    $('[data-unsaved]').hidden = !left.length;
    $('[data-unsaved-text]').textContent = (loaded ? 'Not in the guest sheet: ' : 'Not confirmed yet in the guest sheet: ') + left.map(function (u) { return u.g.name; }).join(', ');
  }
  function reconcile() { /* called with a list fresh from the sheet */
    if (saving) return;
    var waited = blind; blind = false;
    unsaved(unsaved().filter(function (u) {
      var now = namesakes(guests, nameKey(u.g));
      if (!Array.isArray(u.had)) return now.length <= u.had; /* kept by a page from before 31 Dec, which only counted them: never tick on a guess */
      /* only a row that was not there before, made by the same login, is this guest: never a namesake who was already in the list */
      var row = now.filter(function (x) { return u.had.indexOf(x.id) < 0 && x.createdBy === u.by; })[0];
      if (!row) return true;
      if (u.g.events.indexOf('wedding') > -1 && row.events.indexOf('wedding') < 0) write(row.id, { events: u.g.events }, function (r) { return r && r.events.indexOf('wedding') > -1; }).catch(function () {}); /* closed between the row and its Wedding tick: finish it */
      return false;
    }));
    showUnsaved();
    if (waited && !unsaved().length) arrived();
  }
  window.addEventListener('beforeunload', function (e) { if (saving) { e.preventDefault(); e.returnValue = ''; } });
  /* 2026-12-31: a tab left open (a laptop keeps one for days) goes on running the old page, and saves the old way. Coming back to it, with nothing half typed, it takes the newest one */
  var mine = Date.parse(document.lastModified);
  function busyHere() {
    return saving || busy || Object.keys(pending).length || editingId || !$('[data-result]').hidden || ['name', 'native', 'phone', 'group'].some(function (n) { return one[n].value.trim(); }) || !!bulk.lines.value.trim();
  }
  function takeNewest() {
    if (document.hidden || busyHere()) return;
    fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
      var live = Date.parse(r.headers.get('last-modified') || '');
      if (!(live > mine + 1000) || busyHere() || sessionStorage.getItem('fresh-maker') === String(live)) return; /* tried once already: never loop */
      sessionStorage.setItem('fresh-maker', String(live));
      return fetch(location.href, { cache: 'reload' }).then(function () { if (!busyHere()) location.reload(); });
    }).catch(function () {});
  }
  document.addEventListener('visibilitychange', takeNewest);
  window.addEventListener('focus', takeNewest);
  function demo(action, d) { /* the same shapes the Apps Script returns, kept in this browser */
    var st = demoStore();
    if (action === 'admin.check') return { ok: true };
    if (action === 'admin.add') {
      var out = (d.guests || []).filter(function (g) { return g.name; }).map(function (g) {
        var id = Math.random().toString(36).slice(2, 9);
        var x = { id: id, name: g.name, native: g.native || '', lang: g.lang, side: g.side, events: g.events.join(','), max: g.max, phone: g.phone || '', group: g.group || '', family: g.family ? 'yes' : '', created: new Date().toISOString(), createdBy: who };
        st[id] = x; return x;
      });
      demoStore(st); return { ok: true, guests: out };
    }
    if (action === 'admin.update') {
      var g = st[d.id]; if (!g) return { ok: false, error: 'not found' };
      var f = d.fields || {};
      ['name', 'native', 'lang', 'side', 'max', 'phone', 'group'].forEach(function (k) { if (k in f) g[k] = f[k]; });
      if ('events' in f) g.events = f.events.join(',');
      if ('family' in f) g.family = f.family ? 'yes' : '';
      if ('sent' in f) g.sent_at = f.sent ? new Date().toISOString() : '';
      demoStore(st); return { ok: true };
    }
    if (action === 'admin.list') {
      return { ok: true, guests: Object.keys(st).map(function (id) {
        var g = JSON.parse(JSON.stringify(st[id])), r = null; try { r = JSON.parse(localStorage.getItem('rsvp:' + id)); } catch (e) {}
        if (r) {
          var vals = Object.keys(r.answers).map(function (k) { return r.answers[k]; });
          g.rsvp_status = vals.indexOf('yes') > -1 ? 'Coming' : vals.indexOf('maybe') > -1 ? 'Maybe' : 'Not coming';
          g.rsvp_count = g.rsvp_status === 'Not coming' ? 0 : r.count; g.maybe_reason = r.maybeReason || ''; g.message = r.message || ''; g.message_to = r.message ? r.messageTo : ''; g.helper = r.helper ? 'yes' : '';
          Object.keys(r.answers).forEach(function (k) { g[k] = r.answers[k]; });
        }
        return g;
      }) };
    }
    if (action === 'admin.delete') { delete st[d.id]; demoStore(st); return { ok: true }; }
    return { ok: false, error: 'demo' };
  }

  /* ================================================================ lock + tabs */
  $('[data-demo-hint]').hidden = !!API;
  $$('input[name="who"]').forEach(function (r) { r.checked = r.value === who.split(' ')[0]; });
  function ownSide() { /* a new guest starts on the side of whoever is making invites */
    var side = /^Manasa/.test(who) ? 'bride' : 'groom';
    $$('input[name="side"]').forEach(function (r) { r.checked = r.defaultChecked = r.value === side; });
    /* 2026-12-31 (Sridhar): the login is the side, so it is never asked again, here or for the general invite */
    var mine = /^Manasa/.test(who) ? 'manasa' : 'sridhar';
    $$('.general [data-general]').forEach(function (b) { b.hidden = b.dataset.general !== mine; });
  }
  /* English until another language is picked; what is picked then stays, in both forms, after every invite (Sridhar, 2026-12-27) */
  function keepLang(v) { $$('input[name="lang"]').forEach(function (r) { r.checked = r.defaultChecked = r.value === v; }); sessionStorage.setItem('wed-lang', v); }
  if (sessionStorage.getItem('wed-lang')) keepLang(sessionStorage.getItem('wed-lang'));
  $$('input[name="lang"]').forEach(function (r) { r.addEventListener('change', function () { if (!editingId) keepLang(r.value); }); });
  /* each of the two can also invite in their parents' name: the switch sits inside their own login */
  function showFrom() { $$('input[name="as"]').forEach(function (r) { r.checked = r.value === (HOSTS[who] ? ' parents' : ''); }); simpler(); }
  /* the parents' invites ask less: the side is their child's, and the extras stay folded away */
  function simpler() {
    var p = !!HOSTS[who];
    $$('details.more').forEach(function (d) { d.open = !p; $('h3', d).textContent = p ? 'More, if you need it' : 'Details'; });
  }
  $$('input[name="as"]').forEach(function (r) {
    r.addEventListener('change', function () { who = who.split(' ')[0] + r.value; localStorage.setItem('wed-who', who); if (HOSTS[who]) ownSide(); /* the side is hidden now: not one picked a moment ago */ simpler(); refresh(true);
      if (current && !$('[data-result]').hidden) { /* the invite on screen speaks as whoever is picked now, not as a moment ago */
        if (current.general) current.createdBy = (current.from === 'manasa' ? 'Manasa' : 'Sridhar') + (HOSTS[who] ? ' parents' : '');
        showResult(current);
      }
    });
  });
  /* 2026-12-27: the list last seen in this tab shows at once (coming back from WhatsApp reloads the page, and the sheet takes seconds); the sheet's own answer then replaces it. Kept only until the tab closes or Lock is pressed */
  function lastSeen() { try { return JSON.parse(sessionStorage.getItem('wed-list') || 'null'); } catch (e) { return null; } }
  function unlock() { showFrom(); ownSide(); $('[data-view="lock"]').hidden = true; $('[data-view="app"]').hidden = false;
    var seen = lastSeen(); if (seen) { fillList(seen); restoreBatch(); }
    refresh(true).then(function () { restoreBatch(); showUnsaved(); }); }
  $('[data-unsaved-no]').addEventListener('click', function () { unsaved([]); showUnsaved(); });
  $('[data-unsaved-again]').addEventListener('click', function () {
    var u = unsaved()[0]; if (!u) return;
    tab('add'); stopEdit(); $('[data-result]').hidden = true; one.hidden = false; fillForm(u.g); groupOffer();
  });
  $('.lock__form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, btn = $('.btn', f);
    key = f.key.value; if (who.split(' ')[0] !== f.who.value) who = f.who.value; localStorage.setItem('wed-who', who);
    btn.disabled = true; $('[data-lock-err]').hidden = true;
    var fail = function (msg) { var p = $('[data-lock-err]'); p.textContent = msg; p.hidden = false; };
    api('admin.check').then(function (j) { if (j.ok) { sessionStorage.setItem('wed-key', key); unlock(); } else fail('That passphrase didn’t work.'); })
      .catch(function () { fail('Couldn’t reach the guest sheet. Check the internet and try again.'); }).then(function () { btn.disabled = false; });
  });
  $('[data-logout]').addEventListener('click', function () { ['wed-key', 'wed-list', 'wed-batch', 'wed-lang'].forEach(function (k) { sessionStorage.removeItem(k); }); location.reload(); });
  function tab(name) {
    $$('.tabs [data-tab]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.tab === name); });
    $$('[data-pane]').forEach(function (p) { p.hidden = p.dataset.pane !== name; });
    if (name === 'list') refresh();
    selBar();
    scrollTo({ top: 0, behavior: 'smooth' });
  }
  $$('.tabs [data-tab]').forEach(function (b) { b.addEventListener('click', function () { tab(b.dataset.tab); }); });

  /* ================================================================ add / edit one */
  var one = $('[data-form="one"]');
  /* 2026-12-31: a name typed, then the general invite tapped below, showed a share screen and saved nobody (a guest of Sridhar's never reached the sheet). It is only offered while the name is empty */
  function groupOffer() { $('.general', one).hidden = !!(editingId || one.name.value.trim()); }
  one.name.addEventListener('input', groupOffer);
  /* a second try after a failed one must not quietly make a second copy: a name already on that side is asked about first */
  function mayAdd(list) {
    var key = function (g) { return g.side + '|' + String(g.name).trim().toLowerCase(); }, have = {};
    guests.forEach(function (g) { have[key(g)] = 1; });
    var twins = list.filter(function (g) { return have[key(g)]; }).map(function (g) { return g.name; });
    /* the same name twice in one paste, unless two different numbers say they are two people */
    var twice = list.filter(function (g, i) { return list.slice(0, i).some(function (x) { return key(x) === key(g) && (!x.phone || !g.phone || x.phone === g.phone); }); }).map(function (g) { return g.name; });
    if (twins.length && !confirm(twins.join(', ') + (twins.length > 1 ? ' are' : ' is') + ' already in the guest list. Add again anyway?')) return false;
    return !twice.length || confirm(twice.join(', ') + (twice.length > 1 ? ' are' : ' is') + ' written more than once. Make an invite for each line?');
  }
  /* 2026-12-31 (Sridhar: "make sure there's validation so the exact exact same details are not added"). Every detail the same, as the sheet would hold it, is the same invite: never written twice, the one there is opened.
     A shared name alone is only asked about (mayAdd), two guests can share a name. Checked against the sheet read just before adding, not the list on screen, which another phone may have added to */
  function sameAll(there, asked) { /* there: a guest as listed; asked: as the form gives it, with createdBy */
    function words(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
    function number(s) { return firstNumber(s).replace(/\D/g, '').slice(-10); }
    function family(v) { return v === true || v === 'yes'; }
    var want = asked.events.slice();
    /* Manasa's tab has one column for the Saturday evening: Puja or Sangeet alone comes back as both */
    if (there.side === 'bride' && there.events.indexOf('puja') > -1 && there.events.indexOf('sangeet') > -1 && (want.indexOf('puja') > -1 || want.indexOf('sangeet') > -1))
      ['puja', 'sangeet'].forEach(function (e) { if (want.indexOf(e) < 0) want.push(e); });
    return there.side === asked.side && words(there.name) === words(String(asked.name).slice(0, 120)) && words(there.native) === words(String(asked.native || '').slice(0, 120)) && number(there.phone) === number(asked.phone) && words(there.group) === words(String(asked.group || '').slice(0, 40)) &&
      (there.lang || 'en') === asked.lang && (+there.max || 1) === asked.max && family(there.family) === family(asked.family) && there.events.slice().sort().join() === want.sort().join() &&
      (HOSTS[there.createdBy] || '') === (HOSTS[asked.createdBy] || '');
  }
  function asMine(g) { var o = { createdBy: who }; for (var k in g) o[k] = g[k]; return o; }
  function twinOf(g) { var mine = asMine(g); return guests.filter(function (x) { return sameAll(x, mine); })[0]; }
  /* the list is asked for while the name is still being typed, so that Create does not wait for it. Used only if under 45 s old, with nothing added or changed from here since */
  var peek = null;
  one.name.addEventListener('input', function () {
    if (editingId || !one.name.value.trim() || (peek && Date.now() - peek.at < 45000)) return;
    peek = { at: Date.now(), list: readSheet() }; peek.list.catch(function () {});
  });
  function checkSheet() {
    var p = peek; peek = null;
    return (p && Date.now() - p.at < 45000 ? p.list.catch(function () { return readSheet(); }) : readSheet()).then(function (raw) { fillList(raw); loaded = true; }, function () { throw new Error('Couldn’t check the guest list, so nothing was added. Check the internet and try again.'); });
  }
  function notWaiting(list) { /* they are in the sheet: no more "not in the guest sheet" about them */
    var keys = list.map(nameKey);
    unsaved(unsaved().filter(function (u) { return keys.indexOf(nameKey(u.g)) < 0; })); showUnsaved();
  }
  function formGuest(f) {
    return {
      name: (f.name ? f.name.value : '').trim(), native: (f.native ? f.native.value : '').trim(), group: (f.group ? f.group.value : '').trim(),
      lang: f.lang.value, side: f.side.value, max: +f.max.value || 1, phone: f.phone ? firstNumber(f.phone.value).replace(/[^\d+]/g, '').replace(/^00/, '+') : '',
      events: $$('input[name="events"]:checked', f).map(function (c) { return c.value; }),
      family: !!(f.family && f.family.checked) && !/family|కుటుంబ|परिवार/i.test((f.name ? f.name.value : '') + ' ' + (f.native ? f.native.value : '')) /* not "Sharma family & family" */
    };
  }
  function fillForm(g) {
    one.name.value = g.name || ''; one.native.value = g.native || ''; one.group.value = g.group || ''; one.phone.value = g.phone || ''; one.max.value = g.max || 1; one.family.checked = g.family === true || g.family === 'yes';
    $$('input[name="lang"]', one).forEach(function (r) { r.checked = r.value === g.lang; });
    $$('input[name="side"]', one).forEach(function (r) { r.checked = r.value === g.side; });
    $$('input[name="events"]', one).forEach(function (c) { c.checked = g.events.indexOf(c.value) > -1; });
  }
  /* 2026-12-27: Save sends only what was changed. Sending every field rewrote sheet details the form cannot hold (two numbers in one box, the day ticks) */
  var asFilled = {};
  function changed(g) { var o = {}; for (var k in g) if (JSON.stringify(g[k]) !== JSON.stringify(asFilled[k])) o[k] = g[k]; return o; }
  function startEdit(g) {
    editingId = g.id; tab('add'); fillForm(g); asFilled = formGuest(one);
    $('[data-form-title]').textContent = 'Edit ' + g.name; $('[data-submit]').textContent = 'Save changes'; $('[data-cancel-edit]').hidden = false;
    one.hidden = false; $('[data-result]').hidden = true; if (g.group) $('details.more', one).open = true;
    groupOffer();
  }
  function stopEdit() {
    editingId = null; one.reset(); simpler(); groupOffer();
    $('[data-form-title]').textContent = 'Add a guest'; $('[data-submit]').textContent = 'Create invite'; $('[data-cancel-edit]').hidden = true;
  }
  $('[data-cancel-edit]').addEventListener('click', stopEdit);
  function saveEdit(id, fields) {
    return write(id, fields, function (row) { /* the row with the changes laid over it is the row as it is: they are in */
      if (!row) return false;
      var want = {}, k; for (k in row) want[k] = row[k]; for (k in fields) if (k !== 'side') want[k] = fields[k];
      return sameAll(row, want);
    });
  }
  one.addEventListener('submit', function (e) {
    e.preventDefault();
    var g = formGuest(one), err = $('[data-err]', one), btn = $('[data-submit]');
    if (!g.name) return;
    if (!g.events.length && !(editingId && asFilled.events && !asFilled.events.length)) { err.textContent = 'Pick at least one event.'; err.hidden = false; return; } /* many sheet rows have no day ticked: their number can still be fixed */
    err.hidden = true; btn.disabled = true;
    function back() { btn.disabled = false; btn.textContent = editingId ? 'Save changes' : 'Create invite'; }
    function add() {
      var twin = twinOf(g);
      if (twin) { /* nothing is written: their invite is put up instead */
        notWaiting([g]); stopEdit(); back(); showResult(twin);
        $('[data-r-for]').textContent = 'Already in your guest list · nothing new added';
        toast('Already added. This is their invite.'); return null;
      }
      if (!mayAdd([g])) { back(); return null; }
      btn.textContent = 'Saving to the sheet…';
      return addGuests([g]).then(function (j) { var m = norm(j.guests[0]); m.phone = g.phone; m.createdBy = who; return m; }); /* so flipping "Invites from" afterwards cannot change this invite's voice */
    }
    btn.textContent = editingId ? 'Saving…' : 'Checking the list…';
    var job = editingId
      ? saveEdit(editingId, changed(g)).then(function (j) { var note = j.note; var old = guests.filter(function (x) { return x.id === editingId; })[0] || {}; var o = norm(old); for (var k in g) o[k] = g[k]; o.id = editingId; if (note === 'side') { o.side = old.side; o._note = 'side'; } return o; })
      : checkSheet().then(add);
    job.then(function (made) {
      if (!made) return;
      var wasEdit = !!editingId; stopEdit();
      if (made.missed) { /* saved, but not fully: open them for editing, so the same button finishes the job and no second copy is made */
        var all = norm(made); all.events = g.events; guests.push(made); startEdit(all); asFilled = {}; /* all of it goes again */
        err.textContent = made.name + ' is saved, but the Wedding tick did not go in. Press Save changes to finish. Don’t create them again.'; err.hidden = false; refresh(true); return;
      }
      showResult(made); refresh(true); toast(made._note === 'side' ? 'Saved. To move them to the other side, move their row to the other tab in the sheet.' : wasEdit ? 'Saved. Their link stays the same.' : 'Invite ready'); })
      .catch(function (x) { err.textContent = !editingId ? x.message : x.unknown ? 'Not confirmed yet: the guest sheet isn’t answering. Look under Guests in a minute.' : 'That didn’t save: ' + x.message;err.hidden = false; if (!editingId) refresh(true); /* it may have been saved all the same */ btn.textContent = editingId ? 'Save changes' : 'Create invite'; })
      .then(function () { btn.disabled = false; });
  });

  function showResult(g) {
    current = norm(g);
    one.hidden = true; $('[data-result]').hidden = false;
    var general = !!current.general; /* no row in the sheet: nothing to edit or to mark as sent */
    $('[data-r-name]').textContent = general ? 'Family & friends' : current.name;
    $('[data-r-for]').textContent = general ? 'General invite from ' + ({ both: 'both families', manasa: 'Manasa’s side' }[current.from] || 'Sridhar’s side') + ' · no name, not in your guest list' : 'Ready for';
    $('[data-result] [data-general="both"]').hidden = !general || current.from === 'both';
    $('.sent-toggle').hidden = $('[data-edit-current]').hidden = general;
    $('[data-r-link]').value = linkFor(current);
    $('[data-open]').href = linkFor(current);
    $('[data-r-msg]').value = message(current);
    $('[data-r-sent]').checked = !!current.sent_at;
    $('[data-vid-state]').textContent = ''; waiting = null;
    ready().then(function () { drawCard($('[data-preview]').getContext('2d'), current, 99, null); });
    $('[data-result]').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('[data-another]').addEventListener('click', function () { $('[data-result]').hidden = true; one.hidden = false; stopEdit(); one.name.focus(); });
  $('[data-edit-current]').addEventListener('click', function () { if (current) startEdit(current); });
  $('[data-copy]').addEventListener('click', function () { copy($('[data-r-link]').value); });
  $('[data-share]').addEventListener('click', function () { sendWa(current, $('[data-r-msg]').value); });
  $('[data-dl-img]').addEventListener('click', function () { var g = current; sendImage(g, $('[data-r-msg]').value).then(function (went) { if (went) setSent(g, true); }); });
  $('[data-dl-pdf]').addEventListener('click', function () { var b = this; b.disabled = true; sharePdf(current, fileName(current, 'pdf'), $('[data-r-msg]').value).then(function () { b.disabled = false; }); });
  /* general invites, with no name on them (2026-12-28, Sridhar: one from each side and a joint one). Nothing is saved to the guest sheet. A side speaks as this login does (the couple, or the parents) for every event;
     both families = both sets of parents, for the events they hold together */
  $$('[data-general]').forEach(function (b) { b.addEventListener('click', function () {
    var from = b.dataset.general, both = from === 'both', side = from === 'manasa' ? 'Manasa' : 'Sridhar';
    showResult({ general: true, from: from, id: 'general-' + from, name: '', lang: one.lang.value, createdBy: side + (HOSTS[who] ? ' parents' : ''),
      events: both ? W.events.filter(function (e) { return e.venue !== 'home'; }).map(function (e) { return e.id; }) : [] });
  }); });
  $('[data-dl-sticker]').addEventListener('click', function () { stickerBlob(current).then(function (b) { download(b, fileName(current, b.type === 'image/webp' ? 'webp' : 'png', 'Sticker')); }); });
  $('[data-dl-video]').addEventListener('click', function () { makeVideo(current, $('[data-preview]')); });
  $('[data-r-sent]').addEventListener('change', function () { setSent(current, this.checked); });

  /* 2026-12-27: the tick shows at once everywhere (list, counts, send list, the copy kept for a reload); a list the sheet sent before it heard of the tick must not undo it */
  var pending = {}, gone = {}, saves = {}, before = {}; /* saves = how many are on their way for a guest; before = what the sheet last had */
  function markSent(id, at) {
    guests.concat(lastBulk, current ? [current] : []).forEach(function (x) { if (x.id === id) x.sent_at = at; });
    cacheList(function (list) { list.forEach(function (x) { if (x.id === id) x.sent_at = at; }); return list; });
    if (current && current.id === id) $('[data-r-sent]').checked = !!at;
    renderList(); if (lastBulk.length) renderBatch();
  }
  function cacheList(change) { var l = lastSeen(); if (l) try { sessionStorage.setItem('wed-list', JSON.stringify(change(l))); } catch (e) {} }
  function setSent(g, on) {
    if (!g || g.general) return Promise.resolve();
    var at = on ? new Date().toISOString() : '', id = g.id;
    if (!saves[id]) before[id] = g.sent_at || '';
    saves[id] = (saves[id] || 0) + 1;
    g.sent_at = at; pending[id] = at; markSent(id, at);
    return write(id, { sent: on }, function (r) { return r && !!r.sent_at === on; }).then(function () { before[id] = at; if (!--saves[id]) delete pending[id]; refresh(true); }, function (e) {
      /* the sheet does not have it: put back what it had ("Send again" must not untick a guest already sent), then ask it again what it holds */
      if (!--saves[id]) { delete pending[id]; g.sent_at = before[id]; markSent(id, before[id]); }
      if (e.unknown) [30000, 90000].forEach(function (ms) { setTimeout(function () { refresh(true); }, ms); });
      toast(e.unknown ? 'Sent tick for ' + g.name + ' not confirmed yet. Guests will show it once the sheet answers.' : g.name + '\u2019s sent tick did not save. Tick it under Guests.'); refresh(true);
    });
  }

  /* "A Wedding Invite for Lakshmi & Family.jpg": the words are in js/share.js, title() */
  function fileName(g, ext, what) { return window.Share.title(hosted(g), what) + '.' + ext; }
  function copy(text) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast('Copied'); }, function () {
      var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); toast('Copied');
    });
  }
  function download(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  /* the WhatsApp message and the PDF invite: js/share.js (host = whose parents are inviting, if it is a parents' version) */
  function hosted(g) { var o = { host: hostOf(g), herFirst: herFirst(g) }; for (var k in g) o[k] = g[k]; return o; }
  function message(g) { return window.Share.message(hosted(g), shareLinkFor(g)); }
  function sharePdf(g, name, text) {
    return window.Share.pdf(hosted(g), linkFor(g)).then(function (blob) {
      var file = new File([blob], name, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: text || '' }).catch(function (e) { if (e && e.name !== 'AbortError') download(blob, name); });
      download(blob, name);
    }).catch(function () { toast('Couldn’t make the PDF. Please try again.'); });
  }
  /* a number written with + or 00 already has its country code (+65 and eight digits is ten in all: it must not get India's 91 in front) */
  function firstNumber(s) { s = String(s || ''); return s.replace(/\D/g, '').length > 15 ? s.split(/[\/,;|&]| or /)[0] : s; } /* two numbers in one box: the first, not both run together */
  function waLink(phone, text) { var raw = firstNumber(phone).replace(/[^\d+]/g, ''), to = raw.replace(/\D/g, '');
    if (/^(\+|00)/.test(raw)) to = to.replace(/^00/, ''); else { if (to.length === 11 && to.charAt(0) === '0') to = to.slice(1); if (to.length === 10) to = '91' + to; }
    return 'https://wa.me/' + to + '?text=' + encodeURIComponent(text); }
  /* 2026-12-31 (Sridhar: the link preview card "is somehow not going"): WhatsApp draws that card only under a message of words. A picture sent with the message as its caption
     never gets one, so "Share on WhatsApp" sends the words alone, into the guest's chat (no number: WhatsApp asks which chat), and the picture goes by the Image button */
  function sendWa(g, text) { window.open(waLink(g.phone, text), '_blank', 'noopener'); setSent(g, true); }
  function sendImage(g, text) {
    return cardBlob(g).then(function (blob) {
      var file = new File([blob], fileName(g, 'jpg'), { type: 'image/jpeg' });
      /* true = it went; closing the share sheet must not tick the guest off as sent */
      if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: text }).then(function () { return true; }, function (e) { if (!e || e.name !== 'AbortError') toast('Couldn’t open sharing. Tap once more.'); return false; });
      download(blob, fileName(g, 'jpg'));
      return false;
    });
  }

  /* ================================================================ drawing the invite card */
  var IMG = {}, fontsReady = null;
  function loadImg(name, ext) { return IMG[name] ? Promise.resolve() : new Promise(function (res) { var i = new Image(); i.onload = function () { IMG[name] = i; res(); }; i.onerror = res; i.src = ART + name + '.' + (ext || 'webp'); }); }
  function ready() {
    var font = function (s, t) { return document.fonts.load(s, t).catch(function () {}); }; /* one font that fails must not leave the pictures behind */
    if (!fontsReady) fontsReady = Promise.all([
      font('italic 400 60px Bodoni'), font('400 60px "Great Vibes"'), font('500 30px Jost'),
      font('60px "Telugu Display"', 'తెలుగు'), font('60px "Hindi Display"', 'हिन्दी'), font('30px "Telugu Text"', 'తెలుగు'), font('30px "Hindi Text"', 'हिन्दी'),
      loadImg('together'), loadImg('groom'), loadImg('bride'), loadImg('kalash', 'svg'), loadImg('namam-couple-ivory'), loadImg('us-sticker'), loadImg('temple-gold')
    ]).then(function () { /* a picture that did not come is asked for again at the next tap */
      if (['together', 'groom', 'bride', 'kalash', 'namam-couple-ivory', 'us-sticker', 'temple-gold'].some(function (n) { return !IMG[n]; })) fontsReady = null;
    });
    return fontsReady;
  }
  var C = { plum: '#5c4339', gold: '#b0853a', goldD: '#9b5877', berry: '#8c2f5b', rose: '#f08aa6', goldL: '#e2c486', ink: '#2b1a27', muted: '#6f5b68' };
  function langsOf(g) { return window.Share.langsOf(g); }
  function fontFor(l, px, style) { return (style || '') + ' ' + px + 'px ' + (l === 'te' ? '"Telugu Display", "Hindi Display"' : l === 'hi' ? '"Hindi Display", "Telugu Display"' : 'Bodoni, "Telugu Display", "Hindi Display"'); } /* the others too: a name can be typed in any script */
  function ease(x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); }
  function text(ctx, s, y, px, font, color, alpha, rise, spacing) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.font = font(px);
    if (spacing) ctx.letterSpacing = spacing + 'px';
    while (ctx.measureText(s).width > 900 && px > 14) { px -= 2; ctx.font = font(px); }
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(s, 540, y + (rise || 0)); ctx.restore();
  }
  function bloom(ctx, x, y, r, col) { var g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }

  /* t = seconds into the animation; 99 draws the finished still */
  function drawCard(ctx, g, t, petals) {
    var w = 1080, h = 1350, L = langsOf(g), P = L[0], two = L.length > 1, a = function (t0, d) { return ease((t - t0) / (d || .9)); };
    ctx.clearRect(0, 0, w, h);
    var bg = ctx.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#fcf7ec'); bg.addColorStop(1, '#f4ead6'); ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    bloom(ctx, 540, 560, 520, 'rgba(242,221,211,.9)'); bloom(ctx, 760, 700, 360, 'rgba(226,196,134,.35)'); bloom(ctx, 300, 520, 320, 'rgba(110,46,96,.07)');
    ctx.save(); ctx.strokeStyle = 'rgba(176,133,58,.55)'; ctx.lineWidth = 2; ctx.strokeRect(34, 34, w - 68, h - 68);
    ctx.strokeStyle = 'rgba(176,133,58,.28)'; ctx.lineWidth = 1.5; ctx.strokeRect(46, 46, w - 92, h - 92); ctx.restore();
    var tm = IMG['temple-gold']; if (tm) { var tmh = 150 * tm.height / tm.width; ctx.drawImage(tm, 540 - 75, 60, 150, tmh); } /* the temple from the printed cards */
    var te = window.Share.touch(g); /* Telugu + English: the English picture with the two blessings in Telugu */
    if (te) text(ctx, T.blessing.te, 208, 37, function (px) { return fontFor('te', px); }, C.goldD, a(.1));
    else text(ctx, T.blessing[P], 210, P === 'en' ? 22 : 30, function (px) { return P === 'en' ? '500 ' + px + 'px Jost' : fontFor(P, px); }, C.goldD, a(.1), 0, P === 'en' ? 6 : 0);
    var w0 = window.Share.who(g, P), FN = w0.fam ? T.forFamily : T.forName, we = window.Share.who(g, 'en'), EN = we.fam ? T.forFamily.en : T.forName.en;
    var ALL = function (l) { return T.dearAll[l].replace(/,$/, ''); };
    text(ctx, g.general ? ALL(P) : FN[P].replace('{name}', w0.name), 274, P === 'en' ? 50 : 46, function (px) { return fontFor(P, px, P === 'en' ? 'italic 400' : ''); }, C.plum, a(.3), 14 * (1 - a(.3)));
    if (two) text(ctx, (g.general ? ALL('en') : EN.replace('{name}', g.name)).toUpperCase(), 316, 20, function (px) { return '500 ' + px + 'px Jost, "Telugu Display", "Hindi Display"'; }, C.goldD, a(.5), 0, 5);
    /* the painted namam with its leaves (as on the site), with the two of us as a little sticker beside it */
    var art = IMG['namam-couple-ivory'];
    if (art) {
      var ah = 580, aw = ah * art.width / art.height, ax = 540 - aw / 2, ay = 350, s = .95 + .05 * a(.6, 1.6);
      ctx.save(); ctx.globalAlpha = a(.6, 1.4); ctx.translate(540, ay + ah / 2); ctx.scale(s, s);
      ctx.shadowColor = 'rgba(92,52,40,.22)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
      ctx.drawImage(art, -aw / 2, -ah / 2, aw, ah);
      ctx.restore();
      var st = IMG['us-sticker'];
      if (st) { /* a die-cut sticker of the two of us that pops on a beat after the painting, with a little overshoot */
        var p = a(1.3, .7), pop = p < 1 ? p * 1.12 - .12 * p * p : 1, sw = 220, sh = sw * st.height / st.width, sx = ax + aw - 10, sy = ay + ah - 84;
        ctx.save(); ctx.globalAlpha = Math.min(1, p * 1.5); ctx.translate(sx, sy); ctx.rotate(-.1); ctx.scale(pop, pop);
        ctx.shadowColor = 'rgba(60,30,30,.32)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8;
        ctx.drawImage(st, -sw / 2, -sh / 2, sw, sh);
        ctx.restore();
      }
    }
    /* names: Sridhar & Manasa with a copperplate ampersand */
    ctx.save(); ctx.globalAlpha = a(1.6); var ry = 20 * (1 - a(1.6)), y = 1066 + ry;
    var NK = herFirst(g) ? ['bride', 'groom'] : ['groom', 'bride'], only = !two && P !== 'en'; /* Telugu alone: the names in Telugu, as on the site */
    var NM = NK.map(function (k) { return T[k][only ? P : 'en']; });
    var NF = only ? fontFor(P, 80) : '400 124px Great Vibes'; ctx.font = NF; var w1 = ctx.measureText(NM[0]).width, w2 = ctx.measureText(NM[1]).width;
    var R = IMG.kalash, rw = R ? 96 : 0, rh = R ? rw * R.height / R.width : 0, gap = 20, total = w1 + w2 + rw + gap * 2, x = 540 - total / 2;
    ctx.fillStyle = C.plum; ctx.textAlign = 'left'; ctx.fillText(NM[0], x, y);
    if (R) ctx.drawImage(R, x + w1 + gap, y - rh - 4, rw, rh); /* the gold rings, as on the engagement sign */
    ctx.fillText(NM[1], x + w1 + rw + gap * 2, y); ctx.restore();
    if (te) text(ctx, T[NK[0]].te + '  &  ' + T[NK[1]].te, 1122, 36, function (px) { return fontFor('te', px); }, C.goldD, a(1.9));
    if (two) text(ctx, T[NK[0]][P] + '  &  ' + T[NK[1]][P], 1116, 32, function (px) { return fontFor(P, px); }, C.goldD, a(1.9));
    text(ctx, P === 'en' ? T.when.en.toUpperCase() : T.when[P], two || te ? 1182 : 1150, P === 'en' ? 22 : 30, function (px) { return P === 'en' ? '500 ' + px + 'px Jost' : px + 'px Bodoni, "' + (P === 'te' ? 'Telugu' : 'Hindi') + ' Text"'; }, C.ink, a(2.2), 0, P === 'en' ? 6 : 0); /* Bodoni first: the other faces have no figures */
    if (te) text(ctx, T.presence.te, 1264, 48, function (px) { return fontFor('te', px); }, C.plum, a(2.6));
    else text(ctx, T.presence[P], 1262, P === 'en' ? 36 : 32, function (px) { return fontFor(P, px, P === 'en' ? 'italic 400' : ''); }, C.plum, a(2.6));
    if (petals) drawPetals(ctx, petals);
  }

  function makePetals(n) {
    var out = [];
    for (var i = 0; i < n; i++) { var r = Math.random(), k = r < .4 ? 0 : r < .7 ? 1 : r < .88 ? 2 : 3;
      out.push({ x: Math.random() * 1080, y: -40 - Math.random() * 900, vx: (Math.random() - .5) * 1.6, vy: 2 + Math.random() * 3, r: Math.random() * 6, vr: (Math.random() - .5) * .12, s: 1.8 + Math.random() * 1.4, w: Math.random() * 6, k: k,
        c: k === 0 ? '#fffaf0' : k === 1 ? '#f8a3ba' : k === 2 ? '#f9b08c' : '#f5cf6e' }); }
    return out;
  }
  function stepPetals(ps) { ps.forEach(function (p) { p.vy = Math.min(p.vy + .12, 6); p.w += .06; p.x += p.vx + Math.sin(p.w) * 1.2; p.y += p.vy; p.r += p.vr; }); }
  function drawPetals(ctx, ps) {
    ps.forEach(function (p) {
      if (p.y < -20 || p.y > 1380) return;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(p.s, p.s * (.65 + .35 * Math.cos(p.w * 1.6))); ctx.fillStyle = p.c; ctx.beginPath();
      if (p.k === 0) { for (var q = 0; q < 5; q++) { ctx.rotate(1.2566); ctx.ellipse(0, -3.6, 1.9, 3.4, 0, 0, 7); } ctx.fill(); }
      else if (p.k === 2) ctx.fillRect(-2, -2, 4, 4);
      else { ctx.moveTo(0, -6); ctx.bezierCurveTo(5, -3, 4, 4, 0, 6); ctx.bezierCurveTo(-4, 4, -5, -3, 0, -6); ctx.fill(); }
      ctx.restore();
    });
  }

  function cardBlob(g) {
    return ready().then(function () {
      var c = document.createElement('canvas'); c.width = 1080; c.height = 1350; drawCard(c.getContext('2d'), g, 99, null);
      return new Promise(function (res) { c.toBlob(res, 'image/jpeg', .92); });
    });
  }
  /* a sticker: the two of you side by side, with a little plum ribbon */
  function stickerBlob(g) {
    return ready().then(function () {
      var c = document.createElement('canvas'); c.width = c.height = 512; var ctx = c.getContext('2d');
      bloom(ctx, 256, 300, 230, 'rgba(242,221,211,.95)');
      var gr = IMG.groom, br = IMG.bride, H = 410;
      if (gr && br) {
        var gw = H * gr.width / gr.height, bw = H * .97 * br.width / br.height, x0 = 256 - (gw + bw - 20) / 2;
        ctx.save(); ctx.translate(x0 + gw, 30); ctx.scale(-1, 1); ctx.drawImage(gr, 0, 0, gw, H); ctx.restore();
        ctx.drawImage(br, x0 + gw - 20, 30 + H * .03, bw, H * .97);
      }
      ctx.save(); ctx.fillStyle = C.plum; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(126, 432, 260, 56, 28) : ctx.rect(126, 432, 260, 56); ctx.fill();
      ctx.fillStyle = C.goldL; ctx.textAlign = 'center'; var SL = langsOf(g)[0]; ctx.font = SL === 'en' ? 'italic 400 30px Bodoni' : fontFor(SL, 28);
      var sn = (herFirst(g) ? ['bride', 'groom'] : ['groom', 'bride']).map(function (k) { return T[k][SL]; });
      ctx.fillText(sn[0], 190, 470, 100); ctx.fillText(sn[1], 322, 470, 100);
      ctx.font = '400 30px "Great Vibes"'; ctx.fillText('&', 253, 472); ctx.restore();
      return new Promise(function (res) { c.toBlob(function (b) { res(b && b.type === 'image/webp' ? b : null); }, 'image/webp', .92); })
        .then(function (b) { return b || new Promise(function (res) { c.toBlob(res, 'image/png'); }); });
    });
  }
  /* records the card coming to life, with petals, about 7 seconds */
  var recording = false, waiting = null; /* a finished video the phone would not share without a fresh tap */
  function makeVideo(g, canvas) {
    if (recording) { toast('A video is still recording. One moment.'); return; }
    if (waiting && waiting.id === g.id) { var w = waiting; waiting = null; $('[data-vid-state]').textContent = ''; navigator.share({ files: [w.file], text: w.text }).catch(function (e) { if (!e || e.name !== 'AbortError') download(w.file, w.file.name); }); return; }
    if (!window.MediaRecorder || !canvas.captureStream) { toast('This browser can’t record video'); return; }
    var type = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0];
    if (!type) { toast('This browser can’t record video'); return; }
    recording = true; var st = $('[data-vid-state]'); st.textContent = '· recording…';
    var said = $('[data-r-msg]').value; /* this guest's words: another guest may be on screen by the time it has recorded */
    ready().then(function () {
      var ctx = canvas.getContext('2d'), rec = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 6e6 }), chunks = [];
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      var petals = [], t0 = performance.now(), dur = 7.2, fell = false;
      rec.onstop = function () {
        recording = false;
        var mp4 = type.indexOf('mp4') > -1, blob = new Blob(chunks, { type: mp4 ? 'video/mp4' : 'video/webm' }), name = fileName(g, mp4 ? 'mp4' : 'webm'), file = new File([blob], name, { type: blob.type });
        st.textContent = mp4 ? '· ready' : '· saved as WebM (WhatsApp prefers MP4: try Chrome or Safari)';
        drawCard(ctx, current || g, 99, null); /* another guest may be on screen by now: the preview is theirs */
        if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text: said }).catch(function (e) {
          if (e && e.name === 'NotAllowedError') { waiting = { id: g.id, file: file, text: said }; st.textContent = '· ready, tap again to send'; }
          else if (!e || e.name !== 'AbortError') download(blob, name);
        });
        else download(blob, name);
      };
      rec.start();
      (function frame() {
        var t = (performance.now() - t0) / 1000;
        if (t > 1.8 && !fell) { petals = makePetals(150); fell = true; }
        stepPetals(petals); drawCard(ctx, g, t, petals);
        if (t < dur) requestAnimationFrame(frame); else rec.stop();
      })();
    }).catch(function () { recording = false; st.textContent = ''; toast('Couldn’t record the video. Please try again.'); });
  }

  /* ================================================================ add many */
  var lastBulk = [], bulk = $('[data-form="bulk"]');
  /* a line is a name, then anything else about them: a WhatsApp number (before or after the name), their name in Telugu or Hindi, how many people (split by | , or a tab) */
  var PHONE = /(?:\+\s?\d{1,3}|\(?\d{2,})\)?(?:[\s().-]{0,2}\d+)*/g;
  /* 2026-12-31 (Sridhar: every bug fixed): "Ravi 4 98480 12345" is four people and a number, not "Ravi 4", and "Ravi 12 98480 12345" must never become one long wrong number.
     A count is read only beside a whole Indian mobile, written the usual ways. Where the small number could as well be a country code (1 917…, 44 7911…), the line is handed back to be asked about, never guessed */
  var MOBILE = '(?:(?:\\+\\s?91|0091|91|0)[\\s-]*)?[6-9](?:\\d{9}|\\d{4}[\\s-]\\d{5}|\\d{2}[\\s-]\\d{3}[\\s-]\\d{4}|\\d{3}[\\s-]\\d{6}|\\d{3}[\\s-]\\d{3}[\\s-]\\d{3})';
  var BEFORE = new RegExp('(^|\\s)(\\(\\d{1,2}\\)|\\d{1,2})\\s+(?=(' + MOBILE + ')(?!\\d))'), AFTER = new RegExp('((?:^|\\s)' + MOBILE + ')\\s+(\\(\\d{1,2}\\)|\\d{1,2})(?![\\d)])(?!\\s+[\\d+(])');
  function takeCount(part) {
    var out = { part: part, count: 0, ask: false }, m = BEFORE.exec(part);
    if (m && !/(?:^|\s)(?:flat|no\.?|sector|block|phase|plot|room|house|door|road|street|lane)\s*$/i.test(part.slice(0, m.index))) {
      var n = +m[2].replace(/\D/g, ''), sure = m[2].charAt(0) === '(' || /^(\+|00|91|0)/.test(m[3]) && m[3].replace(/\D/g, '').length > 10;
      if (m[2] === '00' || m[2] === '91') return out; /* the number's own start */
      if (m[2] === '0') { out.part = part.slice(0, m.index) + m[1] + part.slice(m.index + m[0].length); return out; } /* the 0 dialled before a mobile, typed apart */
      if (n >= 1 && n <= 30 && (sure || [1, 7, 20, 27, 30].indexOf(n) < 0)) { out.count = n; out.part = part.slice(0, m.index) + m[1] + part.slice(m.index + m[0].length); }
      else if (!sure) out.ask = true;
      return out;
    }
    m = AFTER.exec(part);
    if (m) { var k = +m[2].replace(/\D/g, ''); if (k >= 1 && k <= 30) { out.count = k; out.part = part.slice(0, m.index) + m[1] + part.slice(m.index + m[0].length); } else out.ask = true; return out; }
    /* 1 202 555 0123, 7 495 123 4567: a country code typed without its +, which would be read as an Indian number */
    if (/(?:^|\s)[17]\s+\d{3}[\s-]\d{3}[\s-]\d{4}(?!\d)/.test(part)) out.ask = true;
    return out;
  }
  function parseLine(line, base) {
    /* a number copied from Contacts or WhatsApp carries invisible direction marks and odd hyphens; a pasted list carries its bullets and numbering */
    line = line.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/[\u2010-\u2012]/g, '-').trim().replace(/^(?:\d{1,3}[.)](?!\d)|[-•*▪●])\s*/, '');
    var phone = '', max = base.max, words = [], ask = false, whole = line;
    line.split(/\s*[|,;\t]\s*|(?:(?<=\d)|(?<=\d ))\/\s*(?=[\d+(])/).forEach(function (part) {
      var c = takeCount(part.trim()); part = c.part; if (c.count) max = c.count; if (c.ask) ask = true;
      var rest = part.replace(PHONE, function (run) {
        var n = run.replace(/\D/g, '').length; if (n < 10) return run;
        if (!phone) phone = n > 15 ? run.replace(/\D/g, '').slice(0, 10) : run;
        return ' ';
      });
      if (rest !== part) rest = rest.replace(/\(\s*\)/g, ' ').replace(/(?:^|\s)(?:ph|phone|mob|mobile|whatsapp)\b[.:]?\s*$/i, '').replace(/^[\s:/–-]+|[\s:/(–-]+$/g, '');
      rest = rest.replace(/\s+/g, ' ').trim();
      if (/^\d{1,2}$/.test(rest)) max = Math.min(30, +rest) || base.max;
      else if (rest) words.push(rest);
    });
    var name = words.shift() || '', native = '';
    words.forEach(function (x) { if (!native && /[\u0900-\u097F\u0C00-\u0C7F]/.test(x)) native = x; else name += ', ' + x; /* nothing typed is dropped unseen */ });
    if (!name) return null;
    return { name: name, native: native, phone: phone.replace(/[^\d+]/g, '').replace(/^00/, '+'), max: max, lang: base.lang, side: base.side, events: base.events, group: base.group,
      family: base.family && !/family|కుటుంబ|परिवार/i.test(name + ' ' + native), ask: ask ? whole : '' };
  }
  function bulkLines(base) { return bulk.lines.value.split(/\r?\n/).map(function (l) { return parseLine(l, base); }).filter(Boolean); }
  function createLabel() { var n = bulkLines(formGuest(bulk)).length; return n > 1 ? 'Create ' + n + ' invites' : n ? 'Create 1 invite' : 'Create invites'; }
  bulk.lines.addEventListener('input', function () { $('.btn', bulk).textContent = createLabel(); });
  bulk.addEventListener('submit', function (e) {
    e.preventDefault();
    var base = formGuest(bulk), err = $('[data-err]', bulk), btn = $('.btn', bulk), list = bulkLines(base);
    var lost = bulk.lines.value.split(/\r?\n/).filter(function (l) { return l.trim() && !parseLine(l, base); });
    if (!list.length) { if (lost.length) { err.textContent = 'Each line needs a name, not only a number.'; err.hidden = false; } return; }
    if (!base.events.length) { err.textContent = 'Pick at least one event.'; err.hidden = false; return; }
    var unsure = list.filter(function (g) { return g.ask; }).map(function (g) { return '“' + g.ask + '”'; });
    if (unsure.length) { err.textContent = 'Which is the phone number in ' + unsure.join(', ') + '? Put + before a country code, or commas around the number of people (Ravi, 4, 98480 12345). Nothing was added yet.'; err.hidden = false; return; }
    list.forEach(function (g) { delete g.ask; });
    if (lost.length && !confirm('No name on ' + (lost.length > 1 ? 'these lines' : 'this line') + ', so no invite for: ' + lost.join(', ') + '. Make the others?')) return;
    err.hidden = true; btn.disabled = true; btn.textContent = 'Checking the list…';
    var names = function (l) { return l.map(function (g) { return g.name; }).join(', '); };
    checkSheet().then(function () {
      var there = [], fresh = [];
      list.forEach(function (g) { /* already in the sheet, or the same line written twice */
        if (twinOf(g) || fresh.some(function (x) { return sameAll(asMine(x), asMine(g)); })) there.push(g); else fresh.push(g);
      });
      if (there.length) notWaiting(there.filter(twinOf));
      if (!fresh.length) { err.textContent = 'Already in your guest list, so nothing was added: ' + names(there) + '.'; err.hidden = false; return; }
      if (!mayAdd(fresh)) return;
      btn.textContent = 'Saving ' + fresh.length + ' to the sheet…';
      return addGuests(fresh).then(function (j) {
      var missed = j.guests.filter(function (g) { return g.missed; }).map(function (g) { return g.name; });
      if (missed.length) { err.textContent = 'All saved, but the Wedding tick did not go in for ' + missed.join(', ') + '. Tick it under Guests; don’t create them again.'; err.hidden = false; }
      var made = j.guests.map(norm);
      made.forEach(function (g) { var from = fresh.filter(function (x) { return nameKey(x) === nameKey(g); })[0]; if (!g.phone && from) g.phone = from.phone; if (!g.createdBy) g.createdBy = who; });
      bulk.lines.value = ''; showBatch(made); refresh(true); scrollTo({ top: 0, behavior: 'smooth' });
      var said = [j.lost.length ? 'NOT saved to the guest sheet: ' + names(j.lost) + '. Add them again.' : '', there.length ? 'Already there, not added again: ' + names(there) + '.' : ''].filter(Boolean);
      if (said.length) alert(said.join('\n'));
      });
    }).catch(function (x) { err.textContent = x.message; err.hidden = false; refresh(true); })
      .then(function () { btn.disabled = false; btn.textContent = createLabel(); });
  });
  /* the send list: everyone just made, one tap each. It is kept so it is still there after a trip to WhatsApp reloads the page */
  function showBatch(list) {
    lastBulk = list;
    if (list.length) ready(); /* the pictures are in hand before the first tap: a phone only opens its share sheet promptly after a tap */
    sessionStorage.setItem('wed-batch', JSON.stringify(list.map(function (g) { return g.id; })));
    bulk.hidden = !!list.length; $('[data-bulk-out]').hidden = !list.length;
    renderBatch();
  }
  function restoreBatch() {
    var ids = []; try { ids = JSON.parse(sessionStorage.getItem('wed-batch') || '[]'); } catch (e) {}
    var list = ids.map(function (id) { return guests.filter(function (g) { return g.id === id; })[0]; }).filter(Boolean);
    if (list.length && !lastBulk.length) showBatch(list);
  }
  function renderBatch() {
    var n = lastBulk.length, sent = lastBulk.filter(function (g) { return g.sent_at; }).length;
    var next = lastBulk.filter(function (g) { return !g.sent_at; })[0];
    $('[data-bulk-title]').textContent = n === 1 ? '1 invite ready' : n + ' invites ready';
    $('[data-bulk-count]').textContent = sent === n ? 'All ' + n + ' sent' : sent + ' of ' + n + ' sent. Tap WhatsApp on each one.';
    $('[data-bulk-list]').innerHTML = lastBulk.map(function (g, i) {
      return '<li class="b' + (g.sent_at ? ' b--sent' : '') + (g === next ? ' b--next' : '') + '">' +
        '<div class="b__who"><span class="b__name">' + esc(g.name) + '</span>' + (g.phone ? '<span class="b__no">' + esc(g.phone) + '</span>' : '') +
        (g.sent_at ? '<button class="b__done" type="button" data-b="unsent" data-i="' + i + '" title="Mark as not sent">✓ Sent</button>' : '') + '</div>' +
        '<div class="b__acts"><button class="pill b__wa" type="button" data-b="wa" data-i="' + i + '">' + (g.sent_at ? 'Send again' : 'WhatsApp') + '</button>' +
        '<button class="pill" type="button" data-b="copy" data-i="' + i + '">Copy message</button>' +
        '<button class="pill" type="button" data-b="open" data-i="' + i + '">More</button></div></li>';
    }).join('');
  }
  $('[data-bulk-list]').addEventListener('click', function (e) {
    var b = e.target.closest('[data-b]'); if (!b) return;
    var g = lastBulk[+b.dataset.i];
    if (b.dataset.b === 'copy') copy(message(g));
    if (b.dataset.b === 'open') { tab('add'); stopEdit(); showResult(g); }
    if (b.dataset.b === 'unsent') setSent(g, false);
    if (b.dataset.b === 'wa') {
      sendWa(g, message(g));
    }
  });
  $('[data-bulk-more]').addEventListener('click', function () { showBatch([]); $('.btn', bulk).textContent = createLabel(); bulk.lines.focus(); });
  $('[data-bulk-copy]').addEventListener('click', function () { copy(lastBulk.map(function (g) { return g.name + ': ' + linkFor(g); }).join('\n')); });
  $('[data-bulk-zip]').addEventListener('click', function () {
    if (!window.JSZip) { /* fetched the first time it is wanted */
      var me = this, s = document.createElement('script'); me.disabled = true; s.src = BASE + 'js/vendor/jszip.min.js?v=2612251002';
      s.onload = function () { me.disabled = false; me.click(); }; s.onerror = function () { me.disabled = false; s.remove(); toast('Couldn\u2019t start the download. Check the internet and try again.'); }; document.head.appendChild(s); return;
    }
    var b = this; b.disabled = true; b.textContent = 'Drawing 0 / ' + lastBulk.length;
    var zip = new JSZip(), i = 0, taken = {};
    (function next() {
      if (i >= lastBulk.length) {
        zip.file('Messages to Send.txt', lastBulk.map(function (g) { return g.name + '\n' + message(g); }).join('\n\n----\n\n'));
        return zip.generateAsync({ type: 'blob' }).then(function (z) { download(z, 'Wedding Invites.zip'); b.disabled = false; b.textContent = 'Download all images (.zip)'; });
      }
      var g = lastBulk[i++];
      var name = fileName(g, 'jpg'), k = name.toLowerCase(), n = taken[k] = (taken[k] || 0) + 1; /* two Lakshmis: the second picture must not replace the first */
      if (n > 1) name = name.replace(/\.jpg$/, ' (' + n + ').jpg');
      cardBlob(g).then(function (bl) { zip.file(name, bl); b.textContent = 'Drawing ' + i + ' / ' + lastBulk.length; next(); });
    })();
  });

  /* ================================================================ guest list */
  function refresh(quiet) {
    return api('admin.list').then(function (j) {
      if (!j.ok) { if (!quiet) toast('Couldn’t load guests'); return; }
      try { sessionStorage.setItem('wed-list', JSON.stringify(j.guests)); } catch (e) {}
      fillList(j.guests); loaded = true; reconcile(); renderOthers(j.others || []);
    }).catch(function () { if (!quiet) toast('Couldn’t load guests'); });
  }
  /* replies that have no guest row (the sheet script sends them since 2027-01-01) */
  function renderOthers(list) {
    $('[data-others]').hidden = !list.length;
    $('[data-others-rows]').innerHTML = list.map(function (g) {
      var chips = W.events.filter(function (e) { return g[e.id]; }).map(function (e) { return '<span class="ev-chip ev-chip--' + g[e.id] + '">' + EV[e.id] + '</span>'; }).join('');
      var st = g.count ? '<span class="st st--' + (W.events.some(function (e) { return g[e.id] === 'yes'; }) ? 'yes">Coming' : 'maybe">Maybe') + ' · ' + (+g.count) + '</span>' : '<span class="st st--no">Not coming</span>';
      var notes = (g.maybe_reason ? '<p class="g__note"><b>Maybe because</b>' + esc(g.maybe_reason) + '</p>' : '') + (g.message ? '<p class="g__note"><b>Message</b>' + esc(g.message) + '</p>' : '');
      return '<li class="g g--other"><div><div class="g__name">' + esc(g.name) + '</div><div class="g__evs">' + chips + '</div></div><div class="g__side">' + st + (g.helper === 'yes' ? '<span class="st st--crew">Helping hand</span>' : '') + '</div>' + (notes ? '<div class="g__notes">' + notes + '</div>' : '') + '</li>';
    }).join('');
  }
  /* back on an open guest list, it is read again: a reply may have come in since */
  document.addEventListener('visibilitychange', function () { if (!document.hidden && key && !$('[data-pane="list"]').hidden && !saving && !busy && !editingId) refresh(true); });
  function fillList(list) {
      guests = list.filter(function (g) { return !gone[g.id]; }).map(norm).reverse();
      guests.forEach(function (g) { if (g.id in pending) g.sent_at = pending[g.id]; });
      var byId = {}; guests.forEach(function (g) { byId[g.id] = g; });
      Object.keys(picked).forEach(function (id) { if (!byId[id]) delete picked[id]; });
      if (lastBulk.length) { lastBulk = lastBulk.map(function (g) { return byId[g.id] || g; }); renderBatch(); } /* the send list follows edits, ticks and deletes */
      $('[data-count]').textContent = guests.length;
      var groups = guests.map(function (g) { return g.group; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort();
      $('#groups').innerHTML = groups.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('');
      var sel = $('[data-group-filter]'), keep = sel.value;
      sel.innerHTML = '<option value="">All groups</option>' + groups.map(function (v) { return '<option' + (v === keep ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('');
      renderList();
  }
  /* 2026-12-27 (Sridhar): the counts are buttons, and the list can show either side. One rule keeps it all in step: the counts, the pills and the list are drawn together from the same few choices
     (show, side, group, search), so a number is always what a tap on it lists. show = a key of SHOW, or an event's id (guests coming to it). */
  var show = 'all', side = '';
  var SHOW = {
    all: ['Invites', function () { return true; }], sent: ['Sent', function (g) { return g.sent_at; }], opened: ['Opened', function (g) { return g.opened_at; }],
    replied: ['Replied', function (g) { return g.rsvp_status; }], Maybe: ['Maybe', function (g) { return g.rsvp_status === 'Maybe'; }], helper: ['Helping hands', function (g) { return g.helper === 'yes'; }],
    unsent: ['Not sent yet', function (g) { return !g.sent_at; }], waiting: ['Waiting', function (g) { return !g.rsvp_status; }], Coming: ['Coming', function (g) { return g.rsvp_status === 'Coming'; }],
    'Not coming': ['Not coming', function (g) { return g.rsvp_status === 'Not coming'; }], message: ['With messages', function (g) { return g.message; }]
  };
  W.events.forEach(function (e) { SHOW[e.id] = ['Coming to the ' + EV[e.id].toLowerCase(), function (g) { return g[e.id] === 'yes'; }]; });
  function heads(list) { return list.reduce(function (s, g) { return s + (+g.rsvp_count || 1); }, 0); } /* an event's count is people, not invites */
  $('[data-stats]').innerHTML = ['all', 'sent', 'opened', 'replied', 'Maybe', 'helper'].map(function (k) { return [k, SHOW[k][0]]; })
    .concat(W.events.map(function (e) { return [e.id, EV[e.id] + '<i> · </i>coming']; }))
    .map(function (x) { return '<button class="stat" type="button" data-show="' + x[0] + '" aria-pressed="false"><b>0</b><span>' + x[1] + '</span></button>'; }).join('');
  function renderList() {
    var search = $('[data-search]').value.trim(), q = search.toLowerCase(), grp = $('[data-group-filter]').value;
    var pool = guests.filter(function (g) {
      return (!side || (g.side === 'bride') === (side === 'bride')) && (!grp || g.group === grp) && (!q || (g.name + ' ' + g.native + ' ' + g.group).toLowerCase().indexOf(q) > -1);
    });
    var list = pool.filter(SHOW[show][1]);
    $$('[data-show]').forEach(function (b) {
      var k = b.dataset.show, l = pool.filter(SHOW[k][1]);
      $('b', b).textContent = EV[k] ? heads(l) : l.length; b.setAttribute('aria-pressed', String(k === show));
    });
    $$('[data-filter] input').forEach(function (r) { r.checked = r.value === show; });
    $$('input[name="listside"]').forEach(function (r) { r.checked = r.value === side; });
    var what = [show === 'all' ? '' : SHOW[show][0], side && (side === 'bride' ? 'Manasa’s guests' : 'Sridhar’s guests'), grp, search && '“' + search + '”'].filter(Boolean);
    var many = function (n, one, more) { return n + ' ' + (n === 1 ? one : more); };
    $('[data-showing]').innerHTML = '<b>' + esc(what.join(', ') || 'Everyone') + '</b> <span>' + many(list.length, 'invite', 'invites') + (EV[show] ? ', ' + many(heads(list), 'person', 'people') : '') + '</span>';
    $('[data-show-all]').hidden = !what.length;
    $('[data-empty]').textContent = guests.length ? 'No guests match this.' : 'No guests here yet.';
    $('[data-empty]').hidden = list.length > 0;
    $('[data-rows]').innerHTML = list.map(function (g) {
      var st = g.rsvp_status === 'Coming' ? '<span class="st st--yes">Coming · ' + (g.rsvp_count || 1) + '</span>'
        : g.rsvp_status === 'Maybe' ? '<span class="st st--maybe">Maybe · ' + (g.rsvp_count || 1) + '</span>'
        : g.rsvp_status === 'Not coming' ? '<span class="st st--no">Not coming</span>' : '<span class="st st--wait">Waiting</span>';
      var evs = g.events.length ? g.events.map(function (e) { var a = g[e]; return '<span class="ev-chip' + (a ? ' ev-chip--' + a : '') + '">' + EV[e] + '</span>'; }).join('')
        : '<span class="ev-chip ev-chip--none">No events ticked yet</span>';
      var meta = [g.side === 'bride' ? 'Manasa’s side' : 'Sridhar’s side', g.group, 'up to ' + (g.max || 1), g.opened_at ? 'opened' : '', g.createdBy ? 'added by ' + g.createdBy : ''].filter(Boolean).join(' · ');
      var notes = (g.maybe_reason ? '<p class="g__note"><b>Maybe because</b>' + esc(g.maybe_reason) + '</p>' : '') +
        (g.message ? '<p class="g__note"><b>To ' + (g.message_to === 'families' ? 'the families' : 'you two') + '</b>' + esc(g.message) + '</p>' : '');
      return '<li class="g' + (picked[g.id] ? ' g--picked' : '') + '"><label class="g__pick"><input type="checkbox" aria-label="Select ' + esc(g.name) + '" data-pick="' + g.id + '"' + (picked[g.id] ? ' checked' : '') + '></label>' +
        '<div><div class="g__name">' + esc(g.name) + (g.family === true || g.family === 'yes' ? ' <small>&amp; family</small>' : '') + (g.native ? '<span class="g__native">' + esc(g.native) + '</span>' : '') + '</div><div class="g__meta">' + esc(meta) + '</div><div class="g__evs">' + evs + '</div></div>' +
        '<div class="g__side">' + st + (g.sent_at ? '<span class="st st--sent">✓ Sent</span>' : '') + (g.helper === 'yes' ? '<span class="st st--crew">Helping hand</span>' : '') +
        '<div class="g__acts"><button class="pill" data-act="share" data-id="' + g.id + '">Share</button><button class="pill" data-act="copy" data-id="' + g.id + '">Link</button><button class="pill" data-act="edit" data-id="' + g.id + '">Edit</button>' + '<button class="pill pill--del" data-act="del" data-id="' + g.id + '">Delete</button>' + '</div></div>' +
        (notes ? '<div class="g__notes">' + notes + '</div>' : '') + '</li>';
    }).join('');
    selBar();
  }
  /* 2026-12-27 (Sridhar: "there is also no multi select or multi delete"): tick guests, then act on all of them from the bar at the foot */
  var picked = {}, busy = '';
  function chosen() { return guests.filter(function (g) { return picked[g.id]; }); }
  function selBar() {
    var n = chosen().length, on = (n > 0 || !!busy) && !$('[data-pane="list"]').hidden;
    $('[data-selbar]').hidden = !on; document.documentElement.classList.toggle('picking', on);
    $('[data-selcount]').textContent = busy || n + ' selected';
    $$('[data-selbar] button').forEach(function (b) { b.disabled = !!busy; });
    $('[data-hint]').hidden = !guests.length;
  }
  $('[data-sel-all]').addEventListener('click', function () { $$('[data-pick]').forEach(function (c) { picked[c.dataset.pick] = 1; }); renderList(); });
  $('[data-sel-none]').addEventListener('click', function () { picked = {}; renderList(); });
  function markAll(on) {
    var list = chosen().filter(function (g) { return !g.sent_at === on; }); picked = {};
    list.reduce(function (before, g) { return before.then(function () { return setSent(g, on); }); }, Promise.resolve()); /* one at a time: the sheet takes one write at once */
    renderList(); toast(list.length ? (on ? 'Marked as sent' : 'Marked as not sent') : 'Nothing to change');
  }
  $('[data-sel-sent]').addEventListener('click', function () { markAll(true); });
  $('[data-sel-unsent]').addEventListener('click', function () { markAll(false); });
  /* the sheet is real: always asked first, with the names. One at a time, so the count on the bar is true */
  function removeGuests(list) {
    if (busy || !list.length) return;
    var names = list.slice(0, 8).map(function (g) { return g.name; }).join('\n') + (list.length > 8 ? '\nand ' + (list.length - 8) + ' more' : '');
    if (!confirm((list.length === 1 ? 'Delete this invite?' : 'Delete these ' + list.length + ' invites?') + '\n\n' + names + '\n\n' + (list.length === 1 ? 'The whole row is cleared in the guest sheet and the link stops working.' : 'Their rows are cleared in the guest sheet and their links stop working.'))) return;
    var done = 0, failed = 0, why = '';
    list.reduce(function (before, g, i) {
      return before.then(function () {
        busy = 'Deleting ' + (i + 1) + ' of ' + list.length + '\u2026'; selBar();
        return api('admin.delete', { id: g.id }).then(function (j) {
          if (!j.ok) throw new Error(j.error);
        }).catch(function (e) {
          return later(1000).then(readSheet).then(function (raw) { if (raw.some(function (r) { return r.id === g.id; })) throw e; }, function () { throw e; });
        }).then(function () {
          done++; drop(g.id);
        }).catch(function (e) { failed++; why = e && e.message || ''; });
      });
    }, Promise.resolve()).then(function () {
      busy = ''; renderList(); refresh(true);
      if (!failed) toast(done === 1 ? 'Deleted' : done + ' deleted');
      else alert((done ? done + ' deleted. ' : '') + failed + ' could not be deleted.' + (/by hand/.test(why) ? ' The guest sheet script is the old one: once it is redeployed, these delete too.' : ' Check the internet and try again.'));
    });
  }
  function drop(id) {
    gone[id] = 1; delete picked[id];
    var keep = function (g) { return g.id !== id; };
    guests = guests.filter(keep); $('[data-count]').textContent = guests.length;
    cacheList(function (l) { return l.filter(keep); });
    if (lastBulk.some(function (g) { return g.id === id; })) showBatch(lastBulk.filter(keep));
    if (current && current.id === id) { current = null; $('[data-result]').hidden = true; one.hidden = false; }
    if (editingId === id) stopEdit();
    renderList();
  }
  $('[data-sel-del]').addEventListener('click', function () { removeGuests(chosen()); });
  $('[data-search]').addEventListener('input', renderList);
  $('[data-group-filter]').addEventListener('change', renderList);
  $$('[data-filter] input').forEach(function (r) { r.addEventListener('change', function () { show = r.value; renderList(); }); });
  $$('input[name="listside"]').forEach(function (r) { r.addEventListener('change', function () { side = r.value; renderList(); }); });
  $('[data-stats]').addEventListener('click', function (e) { /* tap a count: its guests; tap it again: back to all */
    var b = e.target.closest('[data-show]'); if (!b) return;
    show = b.dataset.show === show ? 'all' : b.dataset.show; renderList();
    if (show === 'all') return;
    var y = $('.showing').getBoundingClientRect().top, most = innerHeight * .5; /* on a phone the list starts below the screen: bring its first guests up */
    if (y > most) scrollBy({ top: y - most, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  $('[data-show-all]').addEventListener('click', function () { show = 'all'; side = ''; $('[data-search]').value = ''; $('[data-group-filter]').value = ''; renderList(); });
  $('[data-previews]').addEventListener('click', function () { /* the list the preview generator reads: node tools/make-previews.js guests.json */
    copy(JSON.stringify(guests.map(function (g) { return { id: g.id, name: g.name, native: g.native || '', family: g.family === true || g.family === 'yes', lang: g.lang }; }), null, 1));
    toast('Guest list copied. Save it as guests.json and run the preview tool.'); });
  $('[data-refresh]').addEventListener('click', function () { refresh().then(function () { toast('Up to date'); }); });
  $('[data-rows]').addEventListener('change', function (e) {
    var id = e.target.dataset.pick; if (!id) return;
    if (e.target.checked) picked[id] = 1; else delete picked[id];
    e.target.closest('.g').classList.toggle('g--picked', e.target.checked); selBar();
  });
  $('[data-rows]').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var g = guests.filter(function (x) { return x.id === b.dataset.id; })[0]; if (!g) return;
    if (b.dataset.act === 'copy') copy(linkFor(g));
    if (b.dataset.act === 'share') { tab('add'); stopEdit(); showResult(g); }
    if (b.dataset.act === 'edit') startEdit(g);
    if (b.dataset.act === 'del') removeGuests([g]);
  });

  /* 2026-12-27: this runs last, on purpose. unlock() draws the list and the send list kept from before a reload, so everything they use must be set up first; from the top of the file it crashed on every reload and left the whole page dead */
  if (key) { /* already unlocked this session: straight to the app, and only fall back to the lock if the key stopped working */
    unlock();
    api('admin.check').then(function (j) { if (!j.ok) { sessionStorage.removeItem('wed-key'); sessionStorage.removeItem('wed-list'); document.documentElement.classList.remove('keyed'); location.reload(); } }).catch(function () {});
  }
})();

