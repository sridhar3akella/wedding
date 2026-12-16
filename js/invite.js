(function () {
  'use strict';

  var W = window.WED, T = window.T, G = window.gsap, ST = window.ScrollTrigger;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(pointer: fine)').matches;
  var params = new URLSearchParams(location.search);
  var gid = (params.get('g') || '').trim();
  var API = W.api[W.env];
  var guest = null, mode = 'te-en', homeMode = 'te-en', opened = false, revealed = false;
  var picked = null; /* the language mode chosen with the switch during this visit */
  if (G && ST) {
    G.registerPlugin(ST);
    G.config({ force3D: true }); /* animate on the GPU layer, never through layout */
    ST.config({ ignoreMobileResize: true }); /* phones: the address bar hiding/showing must not recalculate every trigger mid-scroll */
  } else document.documentElement.classList.add('no-gsap');
  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }

  /* ================================================================ art: paintings drop in as they're added */
  $$('img[data-fallback]').forEach(function (im) { im.addEventListener('error', function () { if (im.dataset.fallback) { var f = im.dataset.fallback; im.dataset.fallback = ''; im.src = f; } }, { once: false }); if (im.complete && !im.naturalWidth && im.dataset.fallback) { var f = im.dataset.fallback; im.dataset.fallback = ''; im.src = f; } });
  $$('img[data-optional]').forEach(function (im) {
    var host = im.closest('.wreath, .fig--venue');
    var ok = function () { if (host) host.classList.add('has-art'); }, bad = function () { im.remove(); };
    if (im.hasAttribute('data-src')) { im.addEventListener('load', ok); im.addEventListener('error', bad); return; }
    if (im.complete) { if (im.naturalWidth) ok(); else bad(); } else { im.addEventListener('load', ok); im.addEventListener('error', bad); }
  });

  /* ================================================================ text */
  var MODES = { 'te-en': ['te', 'en'], te: ['te'], 'hi-en': ['hi', 'en'], en: ['en'] };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fill(str, v) { return str.replace(/\{(\w+)\}/g, function (_, k) { return v && v[k] != null ? v[k] : ''; }); }
  function L() { return MODES[mode]; }
  function span(l, html, i) { return '<span class="' + (i ? 'tx__s' : 'tx__p') + '" lang="' + l + '">' + html + '</span>'; }
  /* a line in the guest's languages: primary first, English beneath */
  function tx(key, vars) {
    var e = T[key] || key;
    return '<span class="tx">' + L().slice(0, 1).map(function (l, i) {
      var s = typeof e === 'string' ? e : (e[l] || e.en);
      return span(l, fill(s, vars && (vars[l] || vars.en)), i);
    }).join('') + '</span>';
  }
  function each(fn) { return '<span class="tx">' + L().slice(0, 1).map(function (l, i) { return span(l, fn(l), i); }).join('') + '</span>'; }
  var SCRIPT = { te: /[\u0C00-\u0C7F]/, hi: /[\u0900-\u097F]/ };
  function nameIn(l) { /* use the native spelling only when it is written in this language's script */
    if (!guest) return '';
    var n = guest.native && SCRIPT[l] && SCRIPT[l].test(guest.native) ? guest.native : guest.name;
    return esc(n);
  }
  function nameVars() { return { en: { name: nameIn('en') }, te: { name: nameIn('te') }, hi: { name: nameIn('hi') } }; }
  function chars(s) { return s.split('').map(function (c) { return '<span class="ch">' + esc(c) + '</span>'; }).join(''); }

  function render() {
    var P = L()[0], two = L().length > 1;
    document.documentElement.lang = P;
    $$('[data-t]').forEach(function (el) { el.innerHTML = tx(el.dataset.t); });
    $$('[data-photos-link]').forEach(function (a) { var u = window.WED && window.WED.photos; if (u) a.href = u; var sec = a.closest('.photos'); if (sec) sec.hidden = !u; });
    /* the blessing is the same words in every language: shown once, with its transliteration */
    $('[data-blessing]').innerHTML = '<span class="tx">' + span(P, T.blessing[P], 0) + '</span>';
    var fam = guest && (guest.family === true || guest.family === 'yes');
    $('[data-gate-for]').innerHTML = guest ? tx(fam ? 'forFamily' : 'forName', nameVars()) : tx('forAll');
    $('[data-dear]').innerHTML = guest ? tx(fam ? 'dearFam' : 'dear', nameVars()) : tx('dearAll');
    var names = $('[data-names]');
    names.classList.toggle('names--native', P !== 'en' && !two);
    names.innerHTML = (P === 'en' || two)
      ? '<span class="n" lang="en">' + chars('Sridhar') + '</span>' +
        '<span class="amp" aria-hidden="true"><img class=\"rings\" src=\"assets/art/rings.svg\" alt=\"\" aria-hidden=\"true\"></span>' +
        '<span class="n" lang="en">' + chars('Manasa') + '</span>' +
        /* 2026-12-15 (Sridhar): the names in the chosen script were wedged under each English name; now one quiet line under both */
        (two ? '<span class="nat nat--line" lang="' + P + '">' + T.groom[P] + '<span class="nat__sep" aria-hidden="true"></span>' + T.bride[P] + '</span>' : '')
      : '<span class="n" lang="' + P + '">' + T.groom[P] + '</span><span class="amp" aria-hidden="true"><img class=\"rings\" src=\"assets/art/rings.svg\" alt=\"\" aria-hidden=\"true\"></span><span class="n" lang="' + P + '">' + T.bride[P] + '</span>';
    $('[data-names-sm]').innerHTML = '<span class="tx"><span class="tx__p" lang="en">Sridhar <img class="rings" src="assets/art/rings.svg" alt="" aria-hidden="true"> Manasa</span></span>';
    var sign = $('[data-sign]'), latin = P === 'en' || two;
    sign.lang = latin ? 'en' : P;
    sign.innerHTML = latin ? 'Sridhar <img class="rings" src="assets/art/rings.svg" alt="" aria-hidden="true"> Manasa' : T.groom[P] + ' &amp; ' + T.bride[P];
    var tv = W.venues.tivoli, here = myEvents().filter(function (e) { return e.venue === 'tivoli'; });
    $$('[data-venue-bit]').forEach(function (n) { n.hidden = !here.length; });
    var vm = $('[data-venue-map]'); vm.href = tv.map; vm.lang = P; vm.innerHTML = PIN + T.directions[P];
    renderQuote(); tickCount(); renderDays(); renderRsvp(); renderLang(); balanceSpacing();
  }

  /* the poem that crawls over the film (T.quotes, picked by W.quote): its lines in the guest's script, and where it is from */
  function renderQuote() {
    var Q = T.quotes && T.quotes[W.quote || 0], el = $('[data-quote]'); if (!Q || !el) return;
    var P = L()[0], te = P === 'te' && Q.lines.te, lang = te ? 'te' : 'en', lines = te ? Q.lines.te : Q.lines.en;
    $('[data-quote-text]').innerHTML = lines.map(function (x) { return x ? '<span class="hq__l" lang="' + lang + '">' + x + '</span>' : '<span class="hq__gap"></span>'; }).join('') + (!te && Q.label ? '<span class="hq__lbl" lang="en">' + Q.label + '</span>' : '');
    var cp = Q.cap && (Q.cap[P] || Q.cap.en); $('[data-quote-cap]').innerHTML = cp ? '<span lang="' + (Q.cap[P] ? P : 'en') + '">' + cp + '</span>' : '';
    crawlH = 0; lastQ = -1; if (typeof queueWalk === 'function') queueWalk();
  }

  /* ================================================================ dates */
  function fmtDate(iso, l) {
    try { return new Intl.DateTimeFormat(l + '-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(new Date(iso + 'T12:00:00+05:30')); }
    catch (e) { return iso; }
  }
  function fmtTime(ev, l) {
    if (!ev.time) return (ev.part ? T[ev.part][l] + ' · ' : '') + (T.timeTba[l] || T.timeTba.en); /* until the times are fixed: the part of the day */
    var f = function (t) { return new Intl.DateTimeFormat(l + '-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(ev.date + 'T' + t + ':00+05:30')); };
    return f(ev.time) + (ev.end ? ' – ' + f(ev.end) : '');
  }
  /* a live countdown, to the second */
  var cdEls = { d: $('[data-cd="d"]'), h: $('[data-cd="h"]'), m: $('[data-cd="m"]'), s: $('[data-cd="s"]') };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tickCount() {
    var ms = Math.max(0, new Date(W.muhurtham) - new Date()), sec = Math.floor(ms / 1000);
    setCd('d', String(Math.floor(sec / 86400))); setCd('h', pad(Math.floor(sec % 86400 / 3600)));
    setCd('m', pad(Math.floor(sec % 3600 / 60))); setCd('s', pad(sec % 60));
  }
  function setCd(k, v) {
    var el = cdEls[k]; if (el.textContent === v) return;
    var first = el.textContent === '—'; el.textContent = v;
    if (!first) { el.classList.toggle('is-tick', false); void el.offsetWidth; el.classList.add('is-tick'); }
  }
  setInterval(function () { if (!document.hidden) tickCount(); }, 1000);

  /* ================================================================ the celebrations */
  var PIN = '<svg viewBox="0 0 16 16"><path d="M8 15 s5 -5.2 5 -8.6 A5 5 0 0 0 3 6.4 C3 9.8 8 15 8 15 Z"/><circle cx="8" cy="6.4" r="1.8"/></svg>';
  var CAL = '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M2 7 h12 M5.5 1.5 v3 M10.5 1.5 v3"/></svg>';
  function myEvents() { var ids = guest ? guest.events : W.events.map(function (e) { return e.id; }); return W.events.filter(function (e) { return ids.indexOf(e.id) > -1; }); }
  function venueOf(ev) { /* the Haldi is at each family's home: a guest sees their side's, everyone else sees both */
    return W.venues[ev.venue === 'home' ? (guest && guest.side === 'bride' ? 'bride' : guest && guest.side === 'groom' ? 'groom' : 'homes') : ev.venue]; }

  function renderDays() {
    var byDate = {}, order = [], P = L()[0], script = P === 'hi' ? 'hi' : 'te', n = 0;
    myEvents().forEach(function (e) { if (!byDate[e.date]) { byDate[e.date] = []; order.push(e.date); } byDate[e.date].push(e); });
    $('[data-days-list]').innerHTML = order.map(function (date) {
      return '<div class="tl__grp"><div class="tl__day" data-rv><p class="eyebrow">' + tx(date === '2027-02-21' ? 'day2' : 'day1') + '</p>' +
        '<p class="tl__date">' + each(function (l) { return fmtDate(date, l); }) + '</p><span class="tl__orn" aria-hidden="true"></span></div><div class="tl__evs">' +
        byDate[date].map(function (ev) {
          var v = venueOf(ev), many = myEvents().length > 1; /* one 'save every date' button instead of one per event */
          if (ev.id === 'wedding') return '<div class="tl__item tl__item--star" data-rv><span class="tl__dot" aria-hidden="true"></span><div class="tl__star">' +
            '<p class="tl__badge" lang="' + P + '">' + T.star[P] + '</p>' +
            '<div class="tl__vis"><img data-src="assets/art/v-wedding.webp" alt="" width="720" height="429"></div>' +
            '<h3 class="tl__name">' + tx(ev.id) + '</h3>' +
            '<p class="tl__time" lang="' + P + '">' + fmtTime(ev, P) + '</p>' +
            '<p class="tl__where">' + (v.map ? '<a class="tl__loc" href="' + v.map + '" target="_blank" rel="noopener" aria-label="' + T.directions[P] + '">' : '') + each(function (l) { return v[l] || v.en; }) + (v.map ? '<span class="tl__pin">' + PIN + '</span></a>' : '') + '</p>' +
            '<p class="tl__desc" lang="' + P + '">' + (T.weddingD[P] || T.weddingD.en) + '</p>' +
            (many ? '' : '<div class="tl__acts">') + (many ? '' : '<button class="pill" lang="' + P + '" type="button" data-ics="wedding">' + CAL + T.calendar[P] + '</button></div>') + '</div></div>';
          return '<div class="tl__item" data-rv>' +
            '<div class="tl__vis"><img data-src="assets/art/v-' + ev.id + '.webp" alt="" width="720" height="' + ({ puja: 659, sangeet: 494, haldi: 472 }[ev.id] || 480) + '" onerror="this.outerHTML=\'<span class=&quot;tl__glyph&quot; lang=&quot;' + script + '&quot;>' + T[ev.id][script] + '</span>\'"></div>' +
            '<span class="tl__dot" aria-hidden="true"></span>' +
            '<div class="tl__txt"><h3 class="tl__name">' + tx(ev.id) + '</h3>' +
              '<p class="tl__time" lang="' + P + '">' + fmtTime(ev, P) + '</p>' +
              '<p class="tl__where">' + (v.map ? '<a class="tl__loc" href="' + v.map + '" target="_blank" rel="noopener" aria-label="' + T.directions[P] + '">' : '') + each(function (l) { return v[l] || v.en; }) + (v.map ? '<span class="tl__pin">' + PIN + '</span></a>' : '') + '</p>' +
              '<p class="tl__desc" lang="' + P + '">' + (T[ev.id + 'D'][P] || T[ev.id + 'D'].en) + '</p>' +
              (many ? '' : '<div class="tl__acts">') + (many ? '' : '<button class="pill" lang="' + P + '" type="button" data-ics="' + ev.id + '">' + CAL + T.calendar[P] + '</button></div>') + '</div></div>';
        }).join('') + '</div></div>';
    }).join('') + (myEvents().length > 1 ? '<div class="tl__all" data-rv><button class="pill pill--gold" lang="' + P + '" type="button" data-ics="all">' + CAL + T.calAll[P] + '</button></div>' : '');
    railFx(); if (awake) wake();
    if (opened) bindReveals();
  }
  function two() { return L().length > 1; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ics]'); if (!b) return;
    var all = b.dataset.ics === 'all', stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    var evs = all ? myEvents() : W.events.filter(function (x) { return x.id === b.dataset.ics; });
    var vevent = function (ev) {
      var v = venueOf(ev), d = ev.date.replace(/-/g, '');
      var when = ev.time
        ? 'DTSTART;TZID=Asia/Kolkata:' + d + 'T' + ev.time.replace(':', '') + '00\r\nDTEND;TZID=Asia/Kolkata:' + d + 'T' + (ev.end || ev.time).replace(':', '') + '00'
        : 'DTSTART;VALUE=DATE:' + d + '\r\nDTEND;VALUE=DATE:' + String(+d + 1);
      return ['BEGIN:VEVENT', 'UID:' + ev.id + '-2027@manasa-sridhar', 'DTSTAMP:' + stamp, when,
        'SUMMARY:' + T[ev.id].en + ' · Sridhar & Manasa', 'LOCATION:' + v.en.replace(/,/g, '\\,'), 'DESCRIPTION:' + location.href + (v.map ? '\\n' + v.map : ''), 'END:VEVENT'].join('\r\n');
    };
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//manasa-sridhar//invite//EN'].concat(evs.map(vevent), ['END:VCALENDAR']).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = (all ? 'wedding' : evs[0].id) + '-manasa-sridhar.ics';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });

  /* ================================================================ the painting ↔ the real us */
  var together = $('.together'), vid = $('.together__vid'), flip = $('.flip'), vidVisible = true;
  flip.addEventListener('click', function () {
    var on = flip.getAttribute('aria-checked') !== 'true';
    flip.setAttribute('aria-checked', on); together.classList.toggle('is-real', on);
    if (on) { vid.preload = 'auto'; if (vidVisible) vid.play().catch(function () {}); }
    else setTimeout(function () { if (!together.classList.contains('is-real')) vid.pause(); }, 900);
  });
  new IntersectionObserver(function (es) { /* pause the clip when it scrolls away */
    vidVisible = es[0].isIntersecting;
    if (!together.classList.contains('is-real')) return;
    if (vidVisible) vid.play().catch(function () {}); else vid.pause();
  }).observe(together);

  /* ================================================================ rsvp */
  var form = $('.reply__form'), done = $('.reply__done'), countIn = document.getElementById('rs-count'), editing = false;
  /* someone on the main link (no personal invite) can still reply: they just tell us their name */
  var openGuest = { open: true, events: W.events.map(function (e) { return e.id; }), max: 10, rsvp: null };
  try { var os = localStorage.getItem('rsvp:_open'); if (os) openGuest.rsvp = JSON.parse(os); } catch (e) {}
  function rg() { return guest || openGuest; }
  var filledFor = null; /* whose saved reply is already in the form */
  function renderRsvp() {
    var g = rg(), prev = g.rsvp || {}, P = L()[0], fresh = g !== filledFor;
    /* on a re-render (language switch) keep what is chosen but not yet sent */
    var chosen = {};
    if (!fresh) $$('.rq input:checked').forEach(function (i) { chosen[i.name.slice(3)] = i.value; });
    else if (filledFor) form.reset();
    filledFor = g;
    $('[data-open-only]').hidden = !!guest;
    $('[data-rsvp-events]').innerHTML = myEvents().map(function (ev) {
      var ans = fresh ? prev.answers && prev.answers[ev.id] : chosen[ev.id];
      var when = new Intl.DateTimeFormat(P + '-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(ev.date + 'T12:00:00+05:30')) + (ev.part ? ' · ' + T[ev.part][P] : '');
      return '<div class="rq"><span class="rq__name">' + tx(ev.id) + '<span class="rq__when" lang="' + P + '">' + when + '</span></span><span class="rq__opts">' + ['yes', 'maybe', 'no'].map(function (a) {
        return '<label><input type="radio" name="ev-' + ev.id + '" value="' + a + '"' + (ans === a ? ' checked' : '') + '><span lang="' + P + '">' + T[a][P] + '</span></label>';
      }).join('') + '</span></div>';
    }).join('');
    dodged.forEach(function (id) { var sp = $('input[name="ev-' + id + '"][value="no"] + span'); if (sp) sp.style.transform = 'translateX(' + (sp.dataset.dx || 26) + 'px)'; });
    countIn.max = g.max || 10;
    if (fresh) {
      if (!guest && prev.name) form.gname.value = prev.name;
      if (prev.count) countIn.value = prev.count;
      if (prev.maybeReason) form.maybeReason.value = prev.maybeReason;
      if (prev.message) form.message.value = prev.message;
      if (prev.messageTo) form.querySelector('input[name="messageTo"][value="' + prev.messageTo + '"]').checked = true;
      form.helper.checked = !!prev.helper;
    }
    form.message.placeholder = T.msgPh[P];
    syncMaybe();
    showDone(!!prev.answers && !editing, false);
  }
  function anyIs(a, v) { return a && Object.keys(a).some(function (k) { return a[k] === v; }); }
  function anyYes(a) { return anyIs(a, 'yes'); }
  /* the "what's making it a maybe?" box opens only when a maybe is chosen */
  var maybeBox = form.querySelector('.maybe');
  function syncMaybe() {
    var on = !!form.querySelector('.rq input[value="maybe"]:checked');
    if (on === !maybeBox.hidden) return;
    maybeBox.hidden = !on;
    if (on && G && !reduce) G.from(maybeBox, { height: 0, opacity: 0, duration: .5, ease: 'power3.out', clearProps: 'height' });
  }
  form.addEventListener('change', function (e) { if (e.target.name && e.target.name.indexOf('ev-') === 0) syncMaybe(); });
  form.helper.addEventListener('change', function () {
    if (form.helper.checked && G && !reduce) {
      G.fromTo('.crew__card', { scale: .97 }, { scale: 1, duration: .6, ease: 'elastic.out(1.1, .4)' });
      var r = form.querySelector('.crew__btn').getBoundingClientRect(); burst(r.left + r.width / 2, r.top, 26);
    }
  });
  function showDone(on, animate) {
    if (window.T) setTimeout(renderNudge, 0);
    form.hidden = on; done.hidden = !on;
    if (!on) return;
    var a = rg().rsvp.answers;
    $('[data-thanks]').innerHTML = tx(anyYes(a) ? 'thanks' : anyIs(a, 'maybe') ? 'thanksMaybe' : 'thanksNo');
    if (animate && G && !reduce) {
      G.fromTo('.reply__done .seal', { scale: 2.6, rotate: -26, opacity: 0 }, { scale: 1, rotate: -8, opacity: 1, duration: .5, ease: 'power4.in',
        onComplete: function () {
          G.fromTo('.reply__card', { x: -3 }, { x: 0, duration: .4, ease: 'elastic.out(1.2, .3)' });
          if (anyYes(rg().rsvp.answers)) { var r = $('.reply__done .seal').getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 60); }
        } });
      G.from('.reply__thanks, .reply__done .link', { opacity: 0, y: 12, duration: .7, delay: .55, stagger: .1, ease: 'power3.out' });
    }
  }
  $$('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () { countIn.value = Math.max(1, Math.min(+countIn.max || 10, (+countIn.value || 1) + +b.dataset.step)); });
  });
  $('[data-change]').addEventListener('click', function () { editing = true; showDone(false); });
  function label(btn, key) { var s = btn.querySelector('[data-t]'); s.dataset.t = key; s.innerHTML = tx(key); }
  /* a typed head count stays within 1 and the guest's limit */
  function clampCount() { countIn.value = Math.max(1, Math.min(+countIn.max || 10, Math.round(+countIn.value) || 1)); return +countIn.value; }
  countIn.addEventListener('change', clampCount);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var answers = {}, missing = false;
    myEvents().forEach(function (ev) { var c = form.querySelector('input[name="ev-' + ev.id + '"]:checked'); if (c) answers[ev.id] = c.value; else missing = true; });
    var nameIn = form.gname, gname = guest ? '' : nameIn.value.trim().slice(0, 80);
    if (!guest && !gname) { nameIn.focus(); nameIn.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(0)' }], { duration: 340 }); return; }
    if (missing) {
      var first = Array.prototype.filter.call(form.querySelectorAll('.rq'), function (r) { return !r.querySelector(':checked'); })[0];
      if (first) first.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      form.querySelectorAll('.rq').forEach(function (r) { if (!r.querySelector(':checked')) r.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(0)' }], { duration: 340 }); });
      return;
    }
    var maybe = anyIs(answers, 'maybe');
    var payload = { action: 'rsvp', id: guest ? gid : '', name: gname, answers: answers, count: clampCount(), lang: mode,
      maybeReason: maybe ? form.maybeReason.value.trim().slice(0, 400) : '', message: form.message.value.trim().slice(0, 800),
      messageTo: form.querySelector('input[name="messageTo"]:checked').value, helper: form.helper.checked };
    var btn = form.querySelector('.btn'), err = form.querySelector('.reply__err');
    btn.disabled = true; label(btn, 'sending'); err.hidden = true;
    send(payload).then(function () {
      rg().rsvp = { answers: answers, count: payload.count, maybeReason: payload.maybeReason, message: payload.message, messageTo: payload.messageTo, helper: payload.helper, name: gname };
      if (!guest) try { localStorage.setItem('rsvp:_open', JSON.stringify(rg().rsvp)); } catch (e) {}
      editing = false; showDone(true, true);
    }).catch(function () { err.hidden = false; })
      .then(function () { btn.disabled = false; label(btn, 'send'); });
  });

  /* ================================================================ backend */
  function load() {
    if (!gid) return Promise.resolve(null);
    if (!API) {
      var g = W.demo[gid];
      if (!g) { try { var m = JSON.parse(localStorage.getItem('demoGuests') || '{}')[gid]; if (m) g = { name: m.name, native: m.native, family: !!m.family, lang: m.lang, side: m.side, events: String(m.events).split(','), max: +m.max || 1 }; } catch (e) {} }
      if (!g) return Promise.resolve(null);
      g = JSON.parse(JSON.stringify(g));
      try { var saved = localStorage.getItem('rsvp:' + gid); if (saved) g.rsvp = JSON.parse(saved); } catch (e) {}
      return Promise.resolve(g);
    }
    return fetch(API + '?action=guest&id=' + encodeURIComponent(gid)).then(function (r) { return r.json(); })
      .then(function (j) { return j && j.ok ? j.guest : null; }).catch(function () { return null; });
  }
  function post(body) { return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }); }
  function send(payload) {
    if (!API) {
      if (gid) try { localStorage.setItem('rsvp:' + gid, JSON.stringify({ answers: payload.answers, count: payload.count, maybeReason: payload.maybeReason, message: payload.message, messageTo: payload.messageTo, helper: payload.helper })); } catch (e) {}
      return new Promise(function (r) { setTimeout(r, 600); });
    }
    return post(payload).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'failed'); });
  }

  /* ================================================================ falling petals (only on moments, never idle) */
  var cv = $('.fall'), ctx = cv.getContext('2d'), parts = [], raf = 0, dpr = Math.min(devicePixelRatio || 1, matchMedia('(max-aspect-ratio: 1/1)').matches ? 1.5 : 2); /* petals: lighter on phones */
  function size() { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
  size(); addEventListener('resize', size);
  var COLORS = ['#fffaf0', '#fffaf0', '#f8a3ba', '#f9b08c', '#f5cf6e', '#d98aae'];
  function make(x, y, vx, vy) {
    var r = Math.random(), k = r < .4 ? 0 : r < .7 ? 1 : r < .88 ? 2 : 3; /* jasmine, rose petal, coral petal, sun or bougainvillea */
    return { x: x, y: y, vx: vx, vy: vy, k: k, r: Math.random() * 6.3, vr: (Math.random() - .5) * .1, s: .8 + Math.random() * .7, w: Math.random() * 6.3,
      c: k === 3 ? COLORS[Math.random() < .5 ? 4 : 5] : COLORS[k + 1] };
  }
  function burst(x, y, n) {
    if (reduce) return;
    for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + (Math.random() - .5) * 2.4, sp = 3 + Math.random() * 7; parts.push(make(x, y, Math.cos(a) * sp, Math.sin(a) * sp)); }
    go();
  }
  function shower(n) { if (reduce) return; for (var i = 0; i < n; i++) parts.push(make(Math.random() * innerWidth, -20 - Math.random() * innerHeight * .7, (Math.random() - .5), 1 + Math.random() * 1.5)); go(); }
  function go() { if (!raf) raf = requestAnimationFrame(tick); }
  /* petals pass behind the hero's words, never over them: the letters' own boxes are kept clear (read a few times a second) */
  var keep = [], keepAt = 0;
  function keepOut() {
    var now = performance.now(); if (now - keepAt < 250) return keep; keepAt = now; keep = [];
    var t = document.querySelector('.hero__text'); if (!t || +getComputedStyle(t).opacity < .02) return keep;
    var r = t.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return keep;
    var w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT), n, rg = document.createRange();
    while ((n = w.nextNode())) { if (!n.data.trim()) continue; rg.selectNodeContents(n); var rs = rg.getClientRects(); for (var i = 0; i < rs.length; i++) keep.push(rs[i]); }
    var a = t.querySelector('.amp'); if (a) keep.push(a.getBoundingClientRect());
    return keep;
  }
  function tick() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
    var ko = keepOut(); ctx.save();
    if (ko.length) { ctx.beginPath(); ctx.rect(0, 0, innerWidth, innerHeight); for (var j = 0; j < ko.length; j++) ctx.rect(ko[j].left - 6, ko[j].top - 4, ko[j].width + 12, ko[j].height + 8); ctx.clip('evenodd'); }
    /* 2026-12-16: petals feel the scroll. They are carried part of the way with the page, a fast flick gives them a sideways gust and a spin, and when the finger stops they simply fall again */
    var sd = scrollPend; scrollPend = 0; var gust = Math.max(-6, Math.min(6, sd * .05));
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy = Math.min(p.vy + .09, 1.8 + p.s * 1.2); p.vx *= .985; p.w += .05;
      if (sd) { p.y -= sd * (.35 + p.s * .25); p.vx += gust * (p.w % 2 < 1 ? .05 : -.05) * p.s; p.r += gust * .02; p.w += Math.abs(gust) * .04; }
      p.x += p.vx + Math.sin(p.w) * .7; p.y += p.vy; p.r += p.vr;
      if (p.y > innerHeight + 30 || p.y < -innerHeight * 1.6) { parts.splice(i, 1); continue; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(p.s, p.s * (.65 + .35 * Math.cos(p.w * 1.6))); ctx.fillStyle = p.c;
      if (p.k === 0) {
        for (var q = 0; q < 5; q++) { ctx.rotate(1.2566); ctx.beginPath(); ctx.ellipse(0, -3.6, 1.9, 3.4, 0, 0, 6.29); ctx.fill(); }
        ctx.fillStyle = '#efd99a'; ctx.beginPath(); ctx.arc(0, 0, 1.2, 0, 6.29); ctx.fill();
      } else if (p.k === 2) { ctx.globalAlpha = .85; ctx.fillRect(-2, -2, 4, 4); }
      else { ctx.beginPath(); ctx.moveTo(0, -6); ctx.bezierCurveTo(5, -3, 4, 4, 0, 6); ctx.bezierCurveTo(-4, 4, -5, -3, 0, -6); ctx.fill(); }
      ctx.restore();
    }
    ctx.restore();
    raf = parts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  }

  /* scroll petals: below the hero, scrolling lets a few petals lift in from the edge the page is moving towards (and fall back once the finger stops), more for a faster scroll, never when still (capped, so the page never gets busy) */
  var scrollPend = 0, lastSY = scrollY, scrollPetals = 0, heroEl = document.querySelector('.hero'), fxHeroEnd = 1e9;
  function fxHeroEndAt() { fxHeroEnd = heroEl ? heroEl.offsetTop + heroEl.offsetHeight : 0; } /* read once, not on every scroll tick: the walk must stay cheap */
  addEventListener('load', fxHeroEndAt); addEventListener('resize', fxHeroEndAt); setTimeout(fxHeroEndAt, 3000);
  addEventListener('scroll', function () {
    var y = scrollY, d = y - lastSY; lastSY = y; if (!d || reduce) return;
    if (parts.length) { scrollPend += d; go(); }
    if (!heroEl || document.body.classList.contains('is-closed')) return;
    if (y + innerHeight * .2 < fxHeroEnd) return;
    scrollPetals += Math.abs(d);
    var gap = matchMedia('(max-aspect-ratio: 1/1)').matches ? 300 : 420, live = 0;
    for (var i = 0; i < parts.length; i++) if (parts[i].sc) live++;
    while (scrollPetals > gap) { scrollPetals -= gap; if (live >= 9) continue; live++;
      var q = d > 0 ? make(Math.random() * innerWidth, innerHeight + 12, (Math.random() - .5) * .8, -1.6 - Math.random()) : make(Math.random() * innerWidth, -14, (Math.random() - .5) * .6, .6 + Math.random() * .8); q.sc = 1; q.s *= .85; parts.push(q); go(); }
  }, { passive: true });

  /* ================================================================ soft depth: now pure CSS (scroll-driven animation on the compositor, see style.css). The old JS version wrote a style a frame behind the scroll, which shimmered when scrolling back up. Browsers without it just show the art still. */

  /* ================================================================ centred letter-spaced text */
  /* letter-spacing adds space after every letter, the last one on each line too, so centred spaced capitals sit left of centre by half a letter-space.
     Each inline run of such text gets the same space on its left, repeated on every line it wraps to. In em, so it holds across sizes. */
  function balanceSpacing() {
    var all = document.querySelectorAll('.cover *, .page *');
    for (var i = 0; i < all.length; i++) {
      var e = all[i], c = getComputedStyle(e);
      if (e.dataset.lsb) { e.style.paddingLeft = ''; delete e.dataset.lsb; c = getComputedStyle(e); }
      var ls = parseFloat(c.letterSpacing) || 0, fs = parseFloat(c.fontSize) || 16;
      if (ls < .5 || c.display !== 'inline') continue;
      var own = false; for (var k = e.firstChild; k; k = k.nextSibling) if (k.nodeType === 3 && k.data.trim()) { own = true; break; }
      if (!own) continue;
      var b = e.parentElement; while (b && getComputedStyle(b).display === 'inline') b = b.parentElement;
      if (!b || getComputedStyle(b).textAlign !== 'center') continue;
      e.style.paddingLeft = (ls / fs).toFixed(3) + 'em'; e.style.webkitBoxDecorationBreak = 'clone'; e.style.boxDecorationBreak = 'clone'; e.dataset.lsb = 1;
    }
  }

  /* ================================================================ opening: untie the ribbon, the film plays, then scrolling walks on */
  /* 2026-12-15 (Sridhar's new 7s film, supersedes the flying-bow intro):
     - the cover is see-through over the hero's own film (first frame = the carved doors). The ribbon sits small and faded on the doors between the handles.
     - on the tap it shows it was tied there, unties (bow, loosened, a strand, then the two tails) and falls away; the film plays from the doorway, pans to the courtyard and holds
       there (STOP), where the names arrive.
     - scrolling plays the rest: left to the pillared passage, the light rising into ivory. The film chases the scroll (native playback forward, a seek backward; every 4th/6th frame is a
       keyframe so a seek costs almost nothing). When it is ivory a blessing is written on it, then the painting rises.
     - the whole scrub is driven by one function, updateWalk(), and the film can never run ahead of the scroll; the ivory and the verse wait for the film as well as the scroll. */
  var openTl=null, gate=$('.gate'), finishing=false, filmStarted=false, filmReady=false, wordsIn=false;
  var hero=$('.hero'), pin=$('.hero__pin'), txt=$('.hero__text'), ivory=$('.hero__ivory'), veil=$('.hero__veil'), cue=$('.hero .cue'), paint=$('.together');
  var cover=$('.cover'), knot=$('.tie__knot'), rb=$('.rb'), tag=$('.tag');
  var tall=matchMedia('(max-aspect-ratio: 1/1)').matches, cut=tall?'tall':'wide';
  /* the doors' handles in each cut, in video pixels (the cuts are centred on the doors); stop = where the film holds as the hero */
  var FILM={ tall:{ w:720, h:1440, x:360, y:800, door:250, stop:3.0 }, wide:{ w:1416, h:1080, x:708, y:600, door:185, stop:3.0 } }[cut];
  var END=7.958, PEND=7.25, POEM0=3.6; /* film14/15: 24fps, 8.0s; the walk is film 3.0s to the last frame 7.958s (120 frames), so the film's own bloom to ivory (7.25s on) plays in full. The poem is done by PEND. */
  var walkActive=false, target=FILM.stop, scrollFrame=0, openingTimer=0, loadTimer=0, chasing=0, lastQ=-1, crawlH=0, G0=null;
  /* Safari tints its bars from the page colour: match the film while it is on screen, then the cream */
  var barsNow='';
  function bars(c){ if(c===barsNow)return; barsNow=c; document.documentElement.style.backgroundColor=c; document.body.style.backgroundColor=c; }
  function geometry(){
    var W=innerWidth, H=Math.max(innerHeight,cover.offsetHeight), sc=Math.max(W/FILM.w,H/FILM.h);
    return { x:(W-FILM.w*sc)/2+FILM.x*sc, y:(H-FILM.h*sc)/2+FILM.y*sc, door:FILM.door*sc };
  }
  /* the ribbon sits between the handles; its tag, and "Tap to open", hang from it on the same centre line */
  function alignRibbon(){
    if(opened)return;
    var at=geometry();
    cover.style.setProperty('--knot-x',at.x+'px');
    cover.style.setProperty('--ky',at.y+'px');
    cover.style.setProperty('--rw',Math.max(56,Math.min(124,at.door*.6))+'px');
    cover.dataset.hx=at.x; cover.dataset.hy=at.y; /* the handle spot, read by tests/alignment.js */
  }
  function open(){
    if(!ready){wantOpen=true;return;}
    if(opened){ if(openTl&&!finishing) openTl.timeScale(2.5); return; } /* a second tap hurries it along */
    opened=true;
    if(API&&gid)post({action:'opened',id:gid}).catch(function(){});
    if(!G||reduce){document.body.classList.remove('is-closed');document.body.classList.add('is-open');afterOpen();return;}
    cover.classList.add('is-going');
    G.set('.names .ch, .names--native .n',{yPercent:60,opacity:0});
    G.set('.hero__text > *:not(.names)',{opacity:0,y:10});
    G.set([cue,veil],{opacity:0});
    untie();
    loadTimer=setTimeout(function(){ if(!filmStarted)fallback(); },9000);
  }
  /* the ribbon: pressed, tugged, loosened, one strand slips, and the two tails fall */
  function untie(){
    var at=geometry(), rw=rb.offsetWidth, drop=innerHeight-at.y+rw*1.4, bow1='.rb__bow1', bow2='.rb__bow2', bow3='.rb__bow3', tl_='.rb__tail--l', tr_='.rb__tail--r';
    G.set(rb,{transformOrigin:'50% 27%'});
    G.set([tl_,tr_],{transformOrigin:'50% 0%',y:rw*.27,scale:.8});
    function swap(a,b,t,d){ tl.to(a,{opacity:0,duration:d,ease:'none'},t).to(b,{opacity:1,duration:d,ease:'none'},t); }
    var tl=openTl=G.timeline();
    tl.to('.cover__tap',{opacity:0,duration:.35},0)
      .to(tag,{y:rw*1.2,rotation:10,opacity:0,duration:.6,ease:'power2.in'},0)
      .to('.gate__blur',{opacity:.5,duration:.6},0)
      /* it was tied there: it brightens and stands proud */
      .to(rb,{opacity:1,scale:1.14,duration:.38,ease:'back.out(2.4)'},.05)
      /* a gentle tug, twice */
      .to(rb,{rotation:-7,scaleX:1.1,duration:.15,yoyo:true,repeat:3,ease:'sine.inOut'},.5)
      .to(rb,{scale:1.06,duration:.2},1.1);
    /* three poses (Sridhar, 16 Dec: the crumpled open-ribbon pose is gone): tied -> knot pulled loose -> the two ends slip away */
    swap(bow1,bow2,.6,.14);
    tl.to(rb,{rotation:-9,scaleX:.9,y:rw*.05,duration:.4,ease:'sine.inOut'},.85)         /* the knot is pulled */
      .to(bow2,{scale:1.08,rotation:-4,duration:.4,ease:'back.out(2.2)'},1.0)          /* and the bow springs loose */
      .add(function(){var b=rb.getBoundingClientRect();burst(b.left+b.width/2,b.top+b.height*.4,26);},1.02)
      .to(rb,{rotation:3,scaleX:1,y:rw*.1,duration:.35,ease:'sine.inOut'},1.35)
      /* the strand slides through: two ends let go and glide down over the doors */
      .to(bow2,{opacity:0,duration:.16,ease:'none'},1.66).set([tl_,tr_],{opacity:1},1.72)
      .to(tl_,{y:drop,x:-rw*.4,rotation:-26,duration:1.5,ease:'power2.in'},1.72)
      .to(tr_,{y:drop*1.05,x:rw*.45,rotation:32,duration:1.6,ease:'power2.in'},1.78)
      .to(tl_,{skewX:10,duration:.32,yoyo:true,repeat:4,ease:'sine.inOut'},1.72)
      .to(tr_,{skewX:-12,duration:.36,yoyo:true,repeat:4,ease:'sine.inOut'},1.78)
      /* the film begins while the tails are still falling */
      .to('.gate__blur',{opacity:0,duration:1,ease:'power2.inOut'},1.9)
      .add(startFilm,1.95);
    tl.eventCallback('onComplete',function(){ if(rb)G.set(rb,{display:'none'}); });
  }
  function startFilm(){
    if(finishing||filmStarted)return;
    if(!(gate.readyState>=2)&&!gate.error){
      /* a slow line: wait for the first frames (the fallback timer stands behind this) */
      var go=function(){ if(gate.readyState>=2){ ['loadeddata','canplay','seeked'].forEach(function(e){gate.removeEventListener(e,go);}); startFilm(); } };
      ['loadeddata','canplay','seeked'].forEach(function(e){gate.addEventListener(e,go);}); gate.addEventListener('error',fallback,{once:true});
      return;
    }
    if(gate.error){fallback();return;}
    clearTimeout(loadTimer);filmStarted=true;
    try{gate.currentTime=0;}catch(e){}
    gate.playbackRate=1;var p=gate.play();if(p&&p.catch)p.catch(fallback);
    watchGate();
    openingTimer=setTimeout(function(){if(!finishing)fallback();},20000);
  }
  /* the doorway, the pan, and an easy halt in the courtyard as the words arrive */
  function watchGate(){
    if(finishing)return;
    var t=gate.currentTime, left=FILM.stop-t;
    if(!tall){ var r=left<.5?Math.max(.45,left/.5):1; if(Math.abs(gate.playbackRate-r)>.04)gate.playbackRate=r; } /* phones: never touch the rate */
    if(t>.5&&!watchGate.petals){watchGate.petals=true;shower(18);}
    if(left<.8&&!wordsIn){wordsIn=true;intro();}
    if(left<=.02||gate.ended){gate.pause();settle();return;}
    requestAnimationFrame(watchGate);
  }
  function settle(){
    if(finishing)return;finishing=true;clearTimeout(openingTimer);openTl=null;
    filmReady=true;target=gate.currentTime;shown=target;
    if(!wordsIn){wordsIn=true;intro();}
    document.body.classList.remove('is-closed');document.body.classList.add('is-open');
    walkActive=true;updateWalk();
    setTimeout(wirePage,350);
  }
  function fallback(){
    if(finishing)return;finishing=true;clearTimeout(openingTimer);clearTimeout(loadTimer);
    if(openTl)openTl.kill();gate.pause();cover.classList.add('is-painting');pin.classList.remove('has-film');
    var tl=openTl=G.timeline();
    tl.to('.tie,.cover__tap',{opacity:0,duration:.65},0)
      .to('.house',{opacity:1,duration:.75},0)
      .add(function(){document.body.classList.remove('is-closed');},.65)
      .to(cover,{opacity:0,duration:1},.65)
      .add(function(){if(!wordsIn){wordsIn=true;intro();}},.9)
      .add(function(){document.body.classList.add('is-open');walkActive=true;updateWalk();wirePage();},1.65);
  }
  if(!G)document.documentElement.classList.remove('hero-wait');
  if(gate&&!reduce){
    if('scrollRestoration' in history)history.scrollRestoration='manual'; scrollTo(0,0); /* the cover sits at the top of the page */
    pin.classList.add('has-film');
    gate.poster=tall?'assets/intro/poster14-tall.jpg':'assets/intro/poster14-wide.jpg';
    gate.src=tall?'assets/intro/film14-tall.mp4':'assets/intro/film15-wide.mp4';
    gate.addEventListener('loadeddata',function(){cover.classList.add('has-gate');seqLoad();},{once:true});
    gate.load();
    bars(tall?'#a58c6c':'#a58c6c');
  }
  alignRibbon();
  $('.cover__open').addEventListener('click',open);

  /* ================================================================ the walk: scrolling carries you on through the courtyard to the passage, then to ivory */
  /* the film plays forward at a pace that chases the scroll (a native decode, smooth on iPhone); scrolling back seeks. Phones: playback is always 1x, only play/pause (no rate changes). */
  /* PHONES: the walk (film 2.5s to the end) is a preloaded frame sequence of small WebP frames, decoded to ImageBitmaps and drawn to a canvas straight from the scroll
     position: no video seeking at all (iOS Safari cannot scrub an mp4 smoothly). Neighbouring frames are cross-faded, so 24 source frames read as a continuous 60fps move. */
  var seq={ n:120, dir:'assets/intro/walk3-tall/', bm:[], loaded:0, on:false, cv:null, cx:null, started:false, key:'', cw:0, ch:0 };
  function loadOne(u){ return fetch(u).then(function(r){return r.blob();}).then(function(b){return createImageBitmap(b);}).catch(function(){ return new Promise(function(res,rej){ var im=new Image(); im.onload=function(){ createImageBitmap(im).then(res,rej); }; im.onerror=rej; im.src=u; }); }); }
  function seqLoad(){
    if(!tall||W.seqWalk===false||seq.started||!window.createImageBitmap||!window.fetch)return; seq.started=true;
    if(W.seqWalk!=='canvas'){ /* stacked, pre-decoded <img> frames: the browser composites whichever are visible; no per-frame raster on the main thread */
      var wrap=seq.cv=document.createElement('div'); wrap.className='walkcv walkimgs'; wrap.setAttribute('aria-hidden','true'); gate.parentNode.insertBefore(wrap,gate.nextSibling); seq.img=true;
      for(var k=0;k<seq.n;k++)(function(k){ var im=new Image(); im.decoding='async'; im.className='walkf'; im.alt=''; im.src=seq.dir+('00'+(k+1)).slice(-3)+'.webp'; wrap.appendChild(im);
        (im.decode?im.decode():Promise.resolve()).then(function(){ seq.bm[k]=im; seq.loaded++; seq.key=''; if(seq.loaded===seq.n)seqWarm(); }).catch(function(){}); })(k);
      return;
    }
    var cv=seq.cv=document.createElement('canvas'); cv.className='walkcv'; cv.setAttribute('aria-hidden','true'); gate.parentNode.insertBefore(cv,gate.nextSibling); seq.cx=cv.getContext('2d',{alpha:false,desynchronized:true});
    var i=0, active=0;
    (function next(){ while(active<4&&i<seq.n){ (function(k){ active++;
      loadOne(seq.dir+('00'+(k+1)).slice(-3)+'.webp')
        .then(function(bmp){ seq.bm[k]=bmp; seq.loaded++; }).catch(function(){}).then(function(){ active--; seq.key=''; next(); });
    })(i++); } })();
  }
  /* once every frame is decoded, show each one invisibly (almost transparent) a pair at a time before the first scroll, so the browser has painted every frame and the walk's first pass is as cheap as its second */
  function seqWarm(){ var k=0, prev=[]; (function step(){ if(seq.on||k>=seq.n){ prev.forEach(function(im){im.style.visibility='hidden';im.style.opacity=0;}); return; }
    prev.forEach(function(im){im.style.visibility='hidden';im.style.opacity=0;}); prev=[]; for(var j=0;j<3&&k<seq.n;j++,k++){ var im=seq.bm[k]; if(!im)continue; im.style.opacity=.01; im.style.visibility='visible'; prev.push(im); }
    requestAnimationFrame(step); })(); }
  function seqShow(u){
    var bm=seq.bm; if(!bm[0])return false;
    var x=clamp01(u)*(seq.n-1), i=Math.floor(x), f=x-i; if(i>=seq.n-1){i=seq.n-1;f=0;}
    var a=bm[i]; for(var k=i;!a&&k>0;)a=bm[--k]; var b=null; /* no cross-fade: blending two frames double-exposes the leaves in motion, which read as grain */
    var key=i+'|'+(b?f.toFixed(2):0)+'|'+(a===bm[i]?1:0); if(key===seq.key&&seq.loaded>=seq.n)return true; seq.key=key;
    if(seq.ca&&seq.ca!==a&&seq.ca!==b){ seq.ca.style.visibility='hidden'; } if(seq.cb&&seq.cb!==a&&seq.cb!==b){ seq.cb.style.visibility='hidden'; seq.cb.style.opacity=0; }
    a.style.opacity=1; a.style.visibility='visible'; seq.ca=a;
    if(b){ b.style.opacity=f.toFixed(3); b.style.visibility='visible'; seq.cb=b; } else if(seq.cb){ seq.cb.style.visibility='hidden'; seq.cb.style.opacity=0; seq.cb=null; }
    window.__walkx=x; if(!seq.on){ seq.on=true; seq.cv.style.opacity=1; }
    return true;
  }
  function seqDraw(u){
    if(seq.img)return seqShow(u);
    var cx=seq.cx, bm=seq.bm; if(!cx||!bm[0])return false; var T0=performance.now(); try{return seqDraw2(u);}finally{  (window.__sd=window.__sd||[]).push(performance.now()-T0); }
  }
  function seqDraw2(u){ var cx=seq.cx, bm=seq.bm;
    if(!vwC)measureHero(); var W=vwC, H=vhC, dpr=+(window.__dpr||1), cw=Math.round(W*dpr), ch=Math.round(H*dpr);
    if(seq.cw!==cw||seq.ch!==ch){ seq.cv.width=seq.cw=cw; seq.cv.height=seq.ch=ch; seq.key=''; }
    var x=clamp01(u)*(seq.n-1), i=Math.floor(x), f=x-i; if(i>=seq.n-1){i=seq.n-1;f=0;}
    var a=bm[i]; for(var k=i;!a&&k>0;)a=bm[--k]; var b=f>.02?bm[i+1]:null;
    var key=i+'|'+(b?f.toFixed(2):0)+'|'+(a===bm[i]?1:0)+'|'+(seq.loaded<seq.n?seq.loaded:0)+'|'+cw; if(key===seq.key)return true; seq.key=key;
    function cover(im){ var sc=Math.max(cw/im.width,ch/im.height), w=im.width*sc, h=im.height*sc; cx.drawImage(im,(cw-w)/2,(ch-h)/2,w,h); }
    cx.globalAlpha=1; cover(a); if(b){ cx.globalAlpha=f; cover(b); cx.globalAlpha=1; }
    window.__walkx=x; if(!seq.on){ seq.on=true; seq.cv.style.opacity=1; }
    return true;
  }
  /* the film is a paused frame that follows the finger exactly: every position is a seek, in both directions, and nothing plays on by itself after the finger stops */
  var shown=FILM.stop; /* the film time of the frame actually on screen: the poem follows this, never the seek target */
  function chase(){
    chasing=0; if(!filmReady||!walkActive)return;
    if(!gate.paused)gate.pause();
    if(!gate.seeking&&Math.abs(target-gate.currentTime)>.006){ try{gate.currentTime=target;}catch(e){} }
  }
  /* a style is written only when its value changed: no needless style recalculation on every scroll tick */
  function put(el,prop,v){ var c=el.__c||(el.__c={}); if(c[prop]===v)return; c[prop]=v; el.style[prop]=v; }
  function smooth(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);}
  function clamp01(x){return Math.max(0,Math.min(1,x));}
  var WALK0=0, WALK1=.773; /* hero scroll progress: the film's walk runs from WALK0 to WALK1 (its last frame); the page fades to ivory from IV0 to IV1 */
  var IV0=.80, IV1=.965; /* hero is 276svh: walk ends at 136svh, ivory full at 172svh, and the next section follows straight away */
  var hqEl=$('.hq'), plane=$('.hq__plane'), crawl=$('.hq__crawl'), shade=$('.hq__shade'), vhC=0, vwC=0, travelC=0, hero0=0, pNow=0, ivNow=0;
  /* the layout is read once per size, never on every scroll frame */
  function measureHero(){ vwC=pin.offsetWidth||innerWidth; vhC=pin.offsetHeight||innerHeight; travelC=Math.max(1,hero.offsetHeight-vhC); hero0=hero.offsetTop; crawlH=0; lastQ=-1; }
  /* the poem is driven by the film's own clock (the frame on screen), never by the scroll or a timer of its own: it enters as the film starts to walk and
     leaves as the film reaches its last frame, in lockstep. Called by every presented video frame, and by the scroll. */
  var poemT=null, poemAt=0, poemRaf=0;
  function paintCrawl(){
    if(!walkActive||!crawl)return;
    if(!vhC)measureHero();
    var ft=filmReady?shown:FILM.stop+clamp01((pNow-WALK0)/(WALK1-WALK0))*(END-FILM.stop);
    /* 2026-12-16 smoother crawl: the film's frame time arrives in steps (24fps, and only after each seek lands), so the text eased between them.
       The poem follows the scroll's film time (continuous, finger-exact) but is never more than .12s away from the frame on screen, and it glides (time-based, 55ms) instead of stepping. */
    if(filmReady){
      var goal=Math.max(shown-.12,Math.min(shown+.12,target)), now=performance.now(), dt=poemAt?Math.min(100,now-poemAt):16; poemAt=now;
      if(poemT==null||Math.abs(goal-poemT)>1)poemT=goal; else if(dt>1)poemT+=(goal-poemT)*(1-Math.exp(-dt/55));
      if(Math.abs(goal-poemT)<.0006)poemT=goal; else if(!poemRaf)poemRaf=requestAnimationFrame(function(){ poemRaf=0; lastQ=-1; paintCrawl(); });
      ft=poemT;
    }
    var c=clamp01((ft-POEM0)/(PEND-POEM0)); /* the poem runs from POEM0 (the names are gone) to PEND; the film's own bloom follows */
    if(!crawlH)crawlH=crawl.offsetHeight;
    var key=c.toFixed(5)+'|'+ft.toFixed(4)+'|'+ivNow.toFixed(3);
    if(key===lastQ)return; lastQ=key;
    /* it rises from the floor, DWELLS in the dark roof band (where it reads best, clear of the doorway), then drifts out through the top. Three eased legs. */
    var y0=vhC*.98, yR=vhC*.06, yD=vhC*.0, yE=-(crawlH+vhC*.04), y, tilt;
    if(c<.46){ var u=smooth(c/.46); y=y0+(yR-y0)*(1-Math.pow(1-u,1.6)); tilt=40-26*u; }  /* up from the floor, easing in as it arrives */
    else if(c<.80){ var v=(c-.46)/.34; y=yR+(yD-yR)*v; tilt=14-2*v; }                    /* the dwell: nearly still, a slow drift */
    else { var w=(c-.80)/.20; y=yD+(yE-yD)*w*w; tilt=12+10*w; }                             /* away through the top, gathering pace */
    put(crawl,'opacity',smooth(c/.1).toFixed(3)); /* it fades in as it rises, never popping up through the names */
    crawl.style.transform='translate3d(0,'+y.toFixed(1)+'px,0)';
    plane.style.transform='rotateX('+tilt.toFixed(1)+'deg)';
    /* the dark shade under it follows the FILM, not the poem: it arrives with the poem and lifts as the film blooms, so the picture brightens once, smoothly */
    var sh=smooth(c/.12)*(1-smooth((ft-7.0)/(7.8-7.0)));
    put(shade,'opacity',sh.toFixed(3));
    put(hqEl,'visibility',(c<=0||(c>=1&&sh<.004))?'hidden':'visible');
  }
  function updateWalk(){
    scrollFrame=0;if(!walkActive)return;
    if(!vhC)measureHero();
    var y=Math.max(0,scrollY-hero0), p=Math.min(1,y/travelC); pNow=p;
    if(filmReady){ var wu=clamp01((p-WALK0)/(WALK1-WALK0)); target=FILM.stop+wu*(END-FILM.stop); if(seq.cv&&seqDraw(wu)){shown=target;} else chase(); }
    var fade=smooth(p/.055); /* the names are fully gone by film ~3.35s, before the first lyric */
    put(txt,'opacity',(1-fade).toFixed(3));put(veil,'opacity',(1-fade).toFixed(3));put(txt,'transform','translateY('+(-24*fade).toFixed(1)+'px)');
    if(cue)put(cue,'opacity',((1-Math.min(1,p/.0625))*.7).toFixed(3));
    /* then the page fades to ivory for a moment: by the scroll, and never ahead of the film itself */
    var a=smooth((p-IV0)/(IV1-IV0)), f=filmReady&&shown<END-.02?smooth((shown-7.55)/(END-.02-7.55)):1; ivNow=Math.min(a,f);
    put(ivory,'opacity',ivNow.toFixed(3));
    paintCrawl();
    bars(ivNow>=.99||scrollY>=hero0+travelC+vhC?'':'#a58c6c');
  }
  gate.addEventListener('seeked',function(){ if(!walkActive||!filmReady||seq.on)return; shown=gate.currentTime; paintCrawl(); queueWalk(); chase(); }); /* land on the newest target at once */ /* the poem always lands where the frame on screen says */
  if(window.ResizeObserver&&crawl)new ResizeObserver(function(){ crawlH=0; lastQ=-1; queueWalk(); }).observe(crawl); /* fonts arriving or a language switch change its height */
  function queueWalk(){if(!scrollFrame)scrollFrame=requestAnimationFrame(updateWalk);}
  addEventListener('scroll',queueWalk,{passive:true});
  /* finger-exact scroll through the hero: while a gesture that starts inside the hero is down, the page moves only by the finger (1:1 with a small gain),
     and when the finger lifts everything stops where it is: no momentum, no drift. Past the hero, native scrolling again. */
  var GAIN=1.25, tY=0, sY=0, virt=false, touching=false;
  function heroEnd(){ if(!vhC)measureHero(); return hero0+travelC; }
  function drive(y){ scrollTo(0,Math.max(0,y)); updateWalk(); }
  addEventListener('touchstart',function(e){ touching=true; cancelAnimationFrame(glideRaf); vel=[]; if(!walkActive||e.touches.length!==1){virt=false;return;} tY=e.touches[0].clientY; sY=scrollY; virt=sY<heroEnd()-2; },{passive:true});
  addEventListener('touchmove',function(e){ if(!virt||!walkActive)return; if(e.cancelable)e.preventDefault(); var ny=sY+(tY-e.touches[0].clientY)*GAIN; drive(ny); var tn=performance.now(); vel.push({t:tn,y:ny}); while(vel.length>1&&tn-vel[0].t>80)vel.shift(); },{passive:false});
  /* a small, quick glide after the finger lifts (about 5% looseness): the last velocity decays with a ~90ms time constant, a few dozen pixels at most, then it is still. Never drift. */
  var vel=[], glideRaf=0;
  function glide(v0){ cancelAnimationFrame(glideRaf); var t0=performance.now(), last=t0, y=scrollY, vmax=Math.min(Math.abs(v0),1400)*(v0<0?-1:1), end=heroEnd();
    (function step(now){ var dt=Math.min(40,now-last)/1000; last=now; var v=vmax*Math.exp(-(now-t0)/90); if(Math.abs(v)<18||touching){ return; } y=Math.max(0,Math.min(end,y+v*dt)); drive(y); glideRaf=requestAnimationFrame(step); })(t0); }
  function lift(){ var wasVirt=virt; touching=false; virt=false;
    if(wasVirt&&vel.length>1){ var a=vel[0], b=vel[vel.length-1], dt=b.t-a.t; if(dt>10&&performance.now()-b.t<60)glide((b.y-a.y)/dt*1000); } vel=[]; }
  addEventListener('touchend',lift,{passive:true}); addEventListener('touchcancel',lift,{passive:true});
  var lastWheel=0, wy=null, wRaf=0;
  addEventListener('wheel',function(e){
    if(!walkActive||e.ctrlKey)return; var he=heroEnd(); lastWheel=performance.now(); var cur=wy==null?scrollY:wy;
    if((e.deltaY>0&&cur<he-2)||(e.deltaY<0&&cur<=he+700&&cur>0)){ e.preventDefault(); wy=Math.max(0,cur+e.deltaY*(e.deltaMode===1?16:1)); if(!wRaf)wRaf=requestAnimationFrame(function(){ wRaf=0; var y=wy; wy=null; if(y!=null)drive(y); }); } /* 2026-12-16 laptop lag: a trackpad fires 100+ wheel events a second; each used to scroll, seek the film and repaint the poem on its own. Now they add up and the page moves once per frame (same finger-exact distance). */ /* 2026-12-16: going back up, the wheel owns the last 700px before the hero too, so the browser's own smooth-scroll animation can't fight it at the hero's end (it looped there forever) */
  },{passive:false});
  /* a native fling back up from the page into the film: 2026-12-16 it used to be pinned dead at the hero's end (a hard stop on the blank ivory, then a second swipe).
     Now, when the fling reaches the hero's end, our own short glide takes over with the speed it arrived with (about 90ms to settle, the same as after a lifted finger):
     it carries on smoothly into the song, drives the film and the poem as it goes, and is still within a few dozen px. Never a stop on the ivory, never a teleport. */
  var lastY=0, lastT=0, flyV=0, ownGlide=false;
  addEventListener('scroll',function(){
    var now=performance.now(), dt=now-lastT; if(dt>0&&dt<120)flyV=(scrollY-lastY)/dt*1000; else flyV=0; /* px/s, negative = going up */
    var he=vhC?hero0+travelC:0;
    if(walkActive&&!touching&&!ownGlide&&performance.now()-lastWheel>400&&he&&lastY>=he-1&&scrollY<he&&flyV<-250){ ownGlide=true; var v=Math.max(flyV,-1800); glide(v); setTimeout(function(){ownGlide=false;},400); }
    lastY=scrollY; lastT=now;
  },{passive:true});
  addEventListener('resize',function(){alignRibbon();measureHero();queueWalk();});
  /* the film's own frames also move the ivory (a flick of the thumb must not outrun it) */
  if(gate&&gate.requestVideoFrameCallback){ (function vf(){ gate.requestVideoFrameCallback(function(now,md){ if(walkActive&&filmReady&&!seq.on){ if(md&&md.mediaTime!=null)shown=md.mediaTime; paintCrawl(); if(shown>6)queueWalk(); } vf(); }); })(); }
  /* the words come in slowly, while the film is still gliding to its stop */
  function intro(){
    var tl=G.timeline({defaults:{ease:'power2.out'}});
    tl.to(veil,{opacity:1,duration:1,ease:'sine.inOut'},0)
      .to('.hero__text > *:not(.names)',{opacity:1,y:0,duration:1,stagger:.12},.05)
      .to('.names .ch, .names--native .n',{yPercent:0,opacity:1,duration:1.1,stagger:.04,ease:'power3.out',clearProps:'transform'},.15)
      .fromTo('.names .amp',{opacity:0,scale:.6},{opacity:1,scale:1,duration:.9,ease:'back.out(1.6)'},.5)
      .fromTo('.names .nat',{opacity:0,y:8},{opacity:1,y:0,duration:.9,stagger:.1},.6)
      .add(function(){document.documentElement.classList.remove('hero-wait');},1) /* the words hold their own opacity now; the cue may pulse */
      .fromTo(cue,{opacity:0},{opacity:.7,duration:1},1);
  }
  /* the rest of the page is wired up once the film has stopped, so the setup never costs the film a frame */
  var wired=false;
  function wirePage(){ if(wired)return; wired=true; bindReveals();scrollFx();railFx();afterOpen(); }

  /* ================================================================ scroll */
  function scrollFx() {
    /* native scrolling everywhere: no smoothing layer, nothing that lags behind the finger or the wheel */
    /* the two of you step in from either side as the page closes */
    G.from('.fin .fig--groom', { xPercent: -18, opacity: 0, duration: 1.6, ease: 'power4.out', scrollTrigger: { trigger: '.fin', start: 'top 80%' } });
    G.from('.fin .fig--bride', { xPercent: 18, opacity: 0, duration: 1.6, ease: 'power4.out', scrollTrigger: { trigger: '.fin', start: 'top 80%' } });
  }
  function railFx() {
    if (!G || !ST || reduce || matchMedia('(max-aspect-ratio: 1/1)').matches) { $$('.tl__evs').forEach(function (r) { r.style.setProperty('--p', 1); r.classList.add('is-drawn'); }); return; }
    if (!opened) return;
    railSts.forEach(function (t) { t.kill(); }); railSts = [];
    $$('.tl__evs').forEach(function (rail) {
      var dots = $$('.tl__dot').filter(function (d) { return rail.contains(d); });
      railSts.push(ST.create({ trigger: rail, start: 'top 78%', end: 'bottom 62%', scrub: .6, onUpdate: function (st) {
        rail.style.setProperty('--p', st.progress.toFixed(3));
        var h = rail.getBoundingClientRect().top + rail.offsetHeight * st.progress;
        dots.forEach(function (d) { d.classList.toggle('is-lit', d.getBoundingClientRect().top <= h + 4); });
      } }));
    });
  }
  var railSts = [];
  var revealsBound = false;
  function bindReveals() {
    if (!G || reduce) return;
    var items = $$('[data-rv]:not(.rv-bound)');
    items.forEach(function (n) { n.classList.add('rv-bound'); });
    if (!revealed) {
      G.set(items, { opacity: 0, y: 24 });
      ST.batch(items, { start: 'top 92%', once: true, onEnter: function (b) { G.to(b, { opacity: 1, y: 0, duration: 1.1, stagger: .08, ease: 'expo.out', overwrite: true }); } });
    }
    if (revealsBound) return; revealsBound = true;
    G.from('.together__frame', { opacity: 0, y: 40, scale: .96, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '.together', start: 'top 85%' } });
    G.from('.flip', { opacity: 0, y: 10, duration: .8, delay: .4, scrollTrigger: { trigger: '.together', start: 'top 85%' } });
    $$('.letter > *').forEach(function (n) { G.from(n, { opacity: 0, y: 22, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: n, start: 'top 92%' } }); });
    G.from('.wreath', { opacity: 0, scale: .92, duration: 1.3, ease: 'power3.out', scrollTrigger: { trigger: '.countdown', start: 'top 85%' } });
    G.from('.cd > div', { opacity: 0, y: 16, duration: .9, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '.cd', start: 'top 90%' } });
    G.from('.venue > *', { opacity: 0, y: 12, duration: 1, stagger: .12, ease: 'power3.out', scrollTrigger: { trigger: '.venue', start: 'top 95%' } });
    G.from('.reply__card', { opacity: 0, y: 40, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.reply', start: 'top 88%' } });
    ['.days > .h2', '.presence', '.love', '.sign'].forEach(function (s) { G.from(s, { opacity: 0, y: 20, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 92%' } }); });
  }

  /* ================================================================ language: a quiet glyph that opens into three languages */
  var langBox = $('.lang'), langCur = $('.lang__cur');
  function langKey() { return 'lang:' + (gid || '_'); }
  /* remembered against the guest's set language; no base while a personal link's guest is still unknown */
  function saveLang(m) { try { localStorage.setItem(langKey(), JSON.stringify({ m: m, base: gid && !guest ? null : homeMode })); } catch (e) {} }
  function savedLang() { try { var s = JSON.parse(localStorage.getItem(langKey())); return s && MODES[s.m] ? s : null; } catch (e) { return null; } }
  function urlLang() { var l = params.get('lang'); if (l === 'hi') l = 'hi-en'; return MODES[l] ? l : null; } /* ?lang=hi is the natural way to write it */
  /* a ?lang= in the address must not undo the visitor's own switch on the next reload */
  function dropLangParam() {
    if (!params.has('lang')) return;
    params.delete('lang');
    var q = params.toString();
    try { history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) {}
  }
  function modeFor(l) { return MODES[homeMode][0] === l ? homeMode : l === 'en' ? 'en' : l + '-en'; }
  function renderLang() {
    var P = L()[0];
    /* 2026-12-15 (Sridhar): the universal languages mark, not a letter */
    $('[data-lang-cur]').innerHTML = '<svg class="lang__ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"/></svg>';
    $$('.lang__menu button').forEach(function (b) { b.classList.toggle('is-on', b.dataset.l === P); });
    renderNudge();
  }
  /* below-the-fold art waits until the invitation is open, so the first download is only the intro */
  var awake = false;
  function wake() {
    awake = true;
    $$('[data-srcset]').forEach(function (n) { n.srcset = n.dataset.srcset; n.removeAttribute('data-srcset'); });
    $$('[data-src]').forEach(function (n) { n.src = n.dataset.src; n.removeAttribute('data-src'); });
    $$('[data-poster]').forEach(function (n) { n.poster = n.dataset.poster; n.removeAttribute('data-poster'); });
  }
  function afterOpen() { wake(); watchScroll(); }
  function inView(n) { var r = n.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; }
  var langTimer;
  function closeLang() { langBox.classList.remove('is-open'); langCur.setAttribute('aria-expanded', 'false'); }
  langCur.addEventListener('click', function (e) {
    e.stopPropagation();
    var on = !langBox.classList.contains('is-open');
    langBox.classList.toggle('is-open', on); langCur.setAttribute('aria-expanded', String(on));
    clearTimeout(langTimer); if (on) langTimer = setTimeout(closeLang, 6000);
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.lang')) closeLang(); });
  $$('.lang__menu button').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = modeFor(b.dataset.l);
      clearTimeout(langTimer); setTimeout(closeLang, 450);
      if (next === (picked || mode)) return; /* compare with the latest tap: the swap below lands a moment later */
      picked = next;
      saveLang(next);
      dropLangParam();
      $$('.lang__menu button').forEach(function (x) { x.classList.toggle('is-on', x === b); });
      var swap = function () {
        mode = picked; revealed = true; render();
        $$('[data-rv]').forEach(function (n) { n.style.opacity = 1; n.style.transform = 'none'; });
        $$('.names .ch, .names--native .n').forEach(function (n) { n.style.opacity = 1; n.style.transform = 'none'; });
        if (ST) ST.refresh();
      };
      if (!G || reduce) { swap(); return; }
      /* the words on screen dissolve and re-ink in the other script */
      var sel = '.page .tx, .page [data-names], .page .tl__time, .page .tl__desc, .page .pill, .nudge > span';
      var out = $$(sel).filter(inView);
      G.to(out, { opacity: 0, y: -4, duration: .2, ease: 'power2.in', onComplete: function () {
        G.set(out, { clearProps: 'opacity,transform' });
        swap();
        G.fromTo($$(sel).filter(inView), { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .6, stagger: .015, ease: 'expo.out', clearProps: 'transform' });
      } });
    });
  });

  /* ================================================================ the reply nudge, and tucking the language glyph away while scrolling */
  var nudge = $('.nudge'), replySec = document.getElementById('rsvp');
  function replied() { var g = guest || openGuest; return !!(g && g.rsvp); }
  function renderNudge() {
    var P = L()[0], done = replied();
    $('[data-nudge-q]').innerHTML = '<span lang="' + P + '">' + T[done ? 'nudgeDone' : 'nudgeQ'][P] + '</span>';
    $('[data-nudge-go]').textContent = T[done ? 'nudgeEdit' : 'nudgeGo'][P]; $('[data-nudge-go]').lang = P;
    $('[data-nudge-q]').lang = P;
    nudge.classList.toggle('is-done', done);
  }
  var lastY = 0, ticking = false;
  function onScroll() {
    var y = scrollY, r = replySec.getBoundingClientRect(), nearReply = r.top < innerHeight * .9 && r.bottom > 0;
    var past = y > Math.max(innerHeight * .85, hero.offsetHeight - innerHeight + 40), atEnd = innerHeight + y > document.documentElement.scrollHeight - 40;
    /* the pill steps aside while a button sits underneath it, so it never covers something a guest might tap */
    var zone = innerHeight - 96, under = $$('.page .pill, .page .flip, .venue__map').some(function (b) { var q = b.getBoundingClientRect(); return q.bottom > zone && q.top < innerHeight && q.width > 0; });
    nudge.classList.toggle('is-on', past && !nearReply && !atEnd && !under && !(replied() && y > lastY + 2));
    /* 2026-12-16: the language coin stays put all the way down to the timeline, then hides (and returns above it) */
    var dsec = document.querySelector('.days'); langBox.classList.toggle('is-beyond', !!dsec && dsec.getBoundingClientRect().top < innerHeight * .55 && !langBox.classList.contains('is-open'));
    /* 2026-12-16: the first time the piano / photo card comes into view, a quick light runs once round its edge
       (piano: the confetti mix, pink to peach to gold; photo card: gold only) */
    [['.piano', 'is-hint'], ['.photos__card', 'is-run']].forEach(function (h) {
      var e = document.querySelector(h[0]);
      if (e && !e.dataset.hint) { var q = e.getBoundingClientRect(); if (q.top < innerHeight * .75 && q.bottom > innerHeight * .25) { e.dataset.hint = '1'; e.classList.add(h[1]); setTimeout(function () { e.classList.remove(h[1]); }, 2600); } }
    });
    lastY = y; ticking = false;
  }
  /* 2026-12-15: the language coin steps aside whenever words, a picture or a button sit under it, so it never covers the page.
     Five points over the coin (and a margin round it) are tested with elementsFromPoint: cheap enough for every scroll frame. */
  var LANG_HIT = 'p, h1, h2, h3, blockquote, button, a, img, label, input, textarea, select, .pill, .flip, .names-sm, .cd, .hq__l';
  function langAside() {
    if (langBox.classList.contains('is-open') || scrollY < hero.offsetHeight - innerHeight) { langBox.classList.remove('is-aside'); return; } /* the film and the poem keep the corner clear */
    var r = langCur.getBoundingClientRect(); if (!r.width) return;
    var m = 8, pts = [[r.left - m, r.top - m], [r.right + m, r.top - m], [r.left - m, r.bottom + m], [r.right + m, r.bottom + m], [r.left + r.width / 2, r.top + r.height / 2]];
    var hit = pts.some(function (q) {
      var x = Math.min(innerWidth - 1, Math.max(0, q[0])), y = Math.min(innerHeight - 1, Math.max(0, q[1]));
      return document.elementsFromPoint(x, y).some(function (e) {
        if (e.closest('.lang, .nudge, .cover')) return false;
        if (e.closest('.hero__pin') && !e.closest('.hero__text, .hq')) return false;
        if (!e.matches(LANG_HIT) && !e.closest('.hq__l')) return false;
        var c = getComputedStyle(e); return c.visibility !== 'hidden' && +c.opacity > .05;
      });
    });
    /* pictures that ignore the pointer (the garland, the art) are not found by elementsFromPoint: test their boxes */
    if (!hit) hit = $$('.page .wreath__img, .page .together__frame, .page .tl__vis, .page .fig').some(function (e) {
      var q = e.getBoundingClientRect(); return q.width && q.right > r.left - m && q.left < r.right + m && q.bottom > r.top - m && q.top < r.bottom + m;
    });
    langBox.classList.toggle('is-aside', hit);
  }
  function watchScroll() { addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true }); onScroll(); }
  nudge.addEventListener('click', function (e) {
    e.preventDefault();
    replySec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ================================================================ a secret: double-tap the rings to slip into the creator */
  (function () {
    var last = 0, going = false;
    function go(ringEl) {
      if (going) return; going = true;
      var r = ringEl.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      ['create/', 'css/create.css', 'js/create.js'].forEach(function (u) { var l = document.createElement('link'); l.rel = 'prefetch'; l.href = u; document.head.appendChild(l); }); /* fetched while the bloom plays */
      var veil = document.createElement('div'); veil.className = 'egg';
      veil.style.setProperty('--x', x + 'px'); veil.style.setProperty('--y', y + 'px');
      document.body.appendChild(veil);
      try { sessionStorage.setItem('egg', '1'); } catch (e) {}
      var leave = function () { document.documentElement.style.background = '#c46a93'; location.href = 'create/'; };
      if (!G || reduce) { leave(); return; }
      burst(x, y, 26);
      G.timeline({ onComplete: leave })
        .to(ringEl, { rotate: 360, scale: 1.5, duration: .7, ease: 'back.in(1.6)' })
        .to(veil, { '--r': Math.hypot(innerWidth, innerHeight) * 1.1 + 'px', duration: .85, ease: 'power3.in' }, .35);
    }
    document.addEventListener('dblclick', function (e) { var a = e.target.closest('.names .amp'); if (a) { e.preventDefault(); go(a); } });
    document.addEventListener('touchend', function (e) { /* phones: two quick taps */
      var a = e.target.closest('.names .amp'); if (!a) return;
      var now = Date.now(); if (now - last < 380) { e.preventDefault(); go(a); } last = now;
    }, { passive: false });
  })();

  /* ================================================================ a shy 'No': it skips away to the right the first time, then gives in */
  var dodged = new Set();
  document.addEventListener('click', function (e) {
    var lab = e.target.closest('.rq__opts label'); if (!lab) return;
    var inp = lab.querySelector('input'); if (!inp || inp.value !== 'no' || inp.checked) return;
    var id = inp.name.slice(3); if (dodged.has(id)) return; /* second time: let it register */
    e.preventDefault(); dodged.add(id);
    var sp = lab.querySelector('span'), row = lab.closest('.rq'), r = sp.getBoundingClientRect(), rr = row.getBoundingClientRect();
    var dx = Math.max(30, Math.min(96, rr.right - 6 - r.right)); sp.dataset.dx = dx; /* as far right as the card allows */
    if (!G || reduce) { sp.style.transform = 'translateX(' + dx + 'px)'; return; }
    G.timeline()
      .to(sp, { x: dx * .6, y: -11, rotate: 9, duration: .12, ease: 'power2.out' })
      .to(sp, { x: dx, y: 0, rotate: -6, duration: .15, ease: 'power2.in' })
      .to(sp, { rotate: 0, duration: .4, ease: 'elastic.out(1.4, .35)' });
  }, true);

  /* ================================================================ go */
  /* a personal link waits for its guest before showing any words, so it never flashes the wrong language.
     The guest is remembered on this device, so a second visit shows instantly. The main link opens in English. */
  var ready = false, wantOpen = false;
  function apply(g) {
    guest = g;
    homeMode = g && MODES[g.lang] ? g.lang : gid ? 'te-en' : 'en';
    /* the visitor's own switch wins on later visits, unless the guest's language was since changed in the creator.
       A failed lookup (no guest) keeps the visitor's choice. */
    var saved = savedLang();
    if (saved && g && saved.base && saved.base !== homeMode) saved = null;
    mode = picked || urlLang() || (saved ? saved.m : homeMode);
    if (picked) saveLang(picked); /* switched while the guest was still loading: keep it, against the now-known language */
    render();
    if (!ready) { ready = true; document.documentElement.classList.remove('wait'); if (wantOpen || params.has('open')) open(); }
  }
  var cached = null;
  if (gid) { try { cached = JSON.parse(localStorage.getItem('guest:' + gid)); } catch (e) {} }
  if (!gid) apply(null);
  else if (cached) apply(cached);
  var late = gid && !cached ? setTimeout(function () { if (!ready) apply(null); }, 8000) : 0; /* never leave a guest staring at a blank tag */
  if (gid) load().then(function (g) {
    clearTimeout(late);
    if (g) { try { localStorage.setItem('guest:' + gid, JSON.stringify(g)); } catch (e) {} }
    if (g || !ready) apply(g || cached);
  });
})();
