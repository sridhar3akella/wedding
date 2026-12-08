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
    var host = im.closest('.wreath, .night');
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
    /* the blessing is the same words in every language: shown once, with its transliteration */
    $('[data-blessing]').innerHTML = '<span class="tx">' + span(P, T.blessing[P], 0) + '</span>';
    var fam = guest && (guest.family === true || guest.family === 'yes');
    $('[data-gate-for]').innerHTML = guest ? tx(fam ? 'forFamily' : 'forName', nameVars()) : tx('forAll');
    $('[data-dear]').innerHTML = guest ? tx(fam ? 'dearFam' : 'dear', nameVars()) : tx('dearAll');
    var names = $('[data-names]');
    names.classList.toggle('names--native', P !== 'en' && !two);
    names.innerHTML = (P === 'en' || two)
      ? '<span class="n" lang="en">' + chars('Manasa') + (two ? '<span class="nat" lang="' + P + '">' + T.bride[P] + '</span>' : '') + '</span>' +
        '<span class="amp" aria-hidden="true"><img class=\"rings\" src=\"assets/art/rings.svg\" alt=\"\" aria-hidden=\"true\"></span>' +
        '<span class="n" lang="en">' + chars('Sridhar') + (two ? '<span class="nat" lang="' + P + '">' + T.groom[P] + '</span>' : '') + '</span>'
      : '<span class="n" lang="' + P + '">' + T.bride[P] + '</span><span class="amp" aria-hidden="true"><img class=\"rings\" src=\"assets/art/rings.svg\" alt=\"\" aria-hidden=\"true\"></span><span class="n" lang="' + P + '">' + T.groom[P] + '</span>';
    $('[data-names-sm]').innerHTML = '<span class="tx"><span class="tx__p" lang="en">Manasa <img class="rings" src="assets/art/rings.svg" alt="" aria-hidden="true"> Sridhar</span></span>';
    var sign = $('[data-sign]'), latin = P === 'en' || two;
    sign.lang = latin ? 'en' : P;
    sign.innerHTML = latin ? 'Manasa <img class="rings" src="assets/art/rings.svg" alt="" aria-hidden="true"> Sridhar' : T.bride[P] + ' &amp; ' + T.groom[P];
    var tv = W.venues.tivoli, here = myEvents().filter(function (e) { return e.venue === 'tivoli'; });
    $('.night').hidden = !here.length;
    if (here.length) {
      var NM = { en: { puja: 'the Puja', sangeet: 'the Sangeet', wedding: 'the Wedding' }, te: { puja: 'పూజ', sangeet: 'సంగీత్', wedding: 'పెళ్లి' }, hi: { puja: 'पूजा', sangeet: 'संगीत', wedding: 'शादी' } };
      $('[data-venue-note]').innerHTML = each(function (l) {
        var n = here.map(function (e) { return NM[l][e.id]; }), last = n.pop();
        var list = n.length ? n.join(', ') + (l === 'en' ? ' and ' : l === 'hi' ? ' और ' : ', ') + last : last;
        if (l === 'en') list = list.charAt(0).toUpperCase() + list.slice(1);
        return T[here.length > 1 ? 'venueNote' : 'venueNote1'][l].replace('{list}', list);
      });
    }
    var vm = $('[data-venue-map]'); vm.href = tv.map; vm.lang = P; vm.innerHTML = PIN + T.directions[P];
    tickCount(); renderDays(); renderRsvp(); renderLang();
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
          var v = venueOf(ev);
          if (ev.id === 'wedding') return '<div class="tl__item tl__item--star" data-rv><span class="tl__dot" aria-hidden="true"></span><div class="tl__star">' +
            '<p class="tl__badge" lang="' + P + '">' + T.star[P] + '</p>' +
            '<div class="tl__vis"><img data-src="assets/art/v-wedding.webp" alt="" loading="lazy"></div>' +
            '<h3 class="tl__name">' + tx(ev.id) + '</h3>' +
            '<p class="tl__time" lang="' + P + '">' + fmtTime(ev, P) + '</p>' +
            '<p class="tl__where">' + each(function (l) { return v[l] || v.en; }) + '</p>' +
            '<p class="tl__desc" lang="' + P + '">' + (T.weddingD[P] || T.weddingD.en) + '</p>' +
            '<div class="tl__acts">' + (v.map ? '<a class="pill" lang="' + P + '" href="' + v.map + '" target="_blank" rel="noopener">' + PIN + T.directions[P] + '</a>' : '') +
            '<button class="pill" lang="' + P + '" type="button" data-ics="wedding">' + CAL + T.calendar[P] + '</button></div></div></div>';
          return '<div class="tl__item" data-rv>' +
            '<div class="tl__vis"><img data-src="assets/art/v-' + ev.id + '.webp" alt="" loading="lazy" onerror="this.outerHTML=\'<span class=&quot;tl__glyph&quot; lang=&quot;' + script + '&quot;>' + T[ev.id][script] + '</span>\'"></div>' +
            '<span class="tl__dot" aria-hidden="true"></span>' +
            '<div class="tl__txt"><h3 class="tl__name">' + tx(ev.id) + '</h3>' +
              '<p class="tl__time" lang="' + P + '">' + fmtTime(ev, P) + '</p>' +
              '<p class="tl__where">' + each(function (l) { return v[l] || v.en; }) + '</p>' +
              '<p class="tl__desc" lang="' + P + '">' + (T[ev.id + 'D'][P] || T[ev.id + 'D'].en) + '</p>' +
              '<div class="tl__acts">' + (v.map ? '<a class="pill" lang="' + P + '" href="' + v.map + '" target="_blank" rel="noopener">' + PIN + T.directions[P] + '</a>' : '') +
              '<button class="pill" lang="' + P + '" type="button" data-ics="' + ev.id + '">' + CAL + T.calendar[P] + '</button></div></div></div>';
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
        'SUMMARY:' + T[ev.id].en + ' · Manasa & Sridhar', 'LOCATION:' + v.en.replace(/,/g, '\\,'), 'DESCRIPTION:' + location.href, 'END:VEVENT'].join('\r\n');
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
  function tick() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy = Math.min(p.vy + .09, 1.8 + p.s * 1.2); p.vx *= .985; p.w += .05;
      p.x += p.vx + Math.sin(p.w) * .7; p.y += p.vy; p.r += p.vr;
      if (p.y > innerHeight + 30) { parts.splice(i, 1); continue; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(p.s, p.s * (.65 + .35 * Math.cos(p.w * 1.6))); ctx.fillStyle = p.c;
      if (p.k === 0) {
        for (var q = 0; q < 5; q++) { ctx.rotate(1.2566); ctx.beginPath(); ctx.ellipse(0, -3.6, 1.9, 3.4, 0, 0, 6.29); ctx.fill(); }
        ctx.fillStyle = '#efd99a'; ctx.beginPath(); ctx.arc(0, 0, 1.2, 0, 6.29); ctx.fill();
      } else if (p.k === 2) { ctx.globalAlpha = .85; ctx.fillRect(-2, -2, 4, 4); }
      else { ctx.beginPath(); ctx.moveTo(0, -6); ctx.bezierCurveTo(5, -3, 4, 4, 0, 6); ctx.bezierCurveTo(-4, 4, -5, -3, 0, -6); ctx.fill(); }
      ctx.restore();
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  }

  /* ================================================================ opening: untie the ribbon, the courtyard appears, then dissolves into the page */
  var openTl = null;
  function open() {
    if (!ready) { wantOpen = true; return; }                     /* tapped before the guest arrived: open as soon as they do */
    if (opened) { if (gate && gate.currentTime > 0 && !finishing) finish(); else if (openTl) openTl.timeScale(3); return; } /* a second tap hurries it along */
    opened = true;
    if (API && gid) post({ action: 'opened', id: gid }).catch(function () {});
    if (!G || reduce) { document.body.classList.remove('is-closed'); document.body.classList.add('is-open'); afterOpen(); return; }
    $('.cover').classList.add('is-going');
    G.set('.names .ch, .names--native .n', { yPercent: 110, opacity: 0 });
    G.set('.hero__text > *:not(.names)', { opacity: 0, y: 14 });
    if (gateOk()) { walkIn(); return; }
    paintingOpen();
  }
  /* 2026-12-08: the intro is a film: the ribbon melts, the gate's doors swing open (in slow motion) and we walk into the courtyard, which dissolves into the page.
     The painted courtyard (paintingOpen) stays as the fallback when the film can't play. */
  var gate = $('.gate'), finishing = false;
  function gateOk() { return gate && gate.readyState >= 2 && !gate.error; }
  /* 2026-12-08: on the tap the ribbon flies onto the gate and ties the two door handles together; it unties (the bow tugs, springs open,
     the ribbon parts and its halves swing down from the handles), then the doors open and we walk in */
  var F = .95; /* the last frame with the doors shut */
  var HANDLES = { tall: { w: 810, h: 1396, x: 384, y: 710, door: 430, stop: 1.83 }, wide: { w: 1280, h: 720, x: 550, y: 355, door: 215, stop: 2.35 } };
  function handleSpot() {
    var k = gate.dataset.cut, m = HANDLES[k], W = innerWidth, H = innerHeight, sc = Math.max(W / m.w, H / m.h);
    return { x: (W - m.w * sc) / 2 + m.x * sc, y: (H - m.h * sc) / 2 + m.y * sc, door: m.door * sc };
  }
  function walkIn() {
    var band = $('.tie__band'), knot = $('.tie__knot'), bow = $('.tie__bow'), tag = $('.tag'), at = handleSpot();
    var bandW = at.door * 1.08, bandH = Math.max(14, at.door * .085), knotW = Math.max(70, at.door * .42);
    /* smooth on phones: everything below moves with transforms and opacity only (no layout, no filters, no live blur over the film) */
    band.style.backdropFilter = 'none'; band.style.webkitBackdropFilter = 'none';
    var br = band.getBoundingClientRect(), kr = knot.getBoundingClientRect();
    var bc = { x: br.left + br.width / 2, y: br.top + br.height / 2 }, W0 = band.offsetWidth, H0 = band.offsetHeight, K0 = knot.offsetWidth;
    var kc = { x: kr.left + kr.width / 2, y: kr.top + kr.height * .32 };
    [band, knot].forEach(function (n) { n.style.translate = 'none'; n.style.rotate = 'none'; });
    G.set(band, { xPercent: -50, yPercent: -50, rotation: -28, transformOrigin: '50% 50%', force3D: true });
    G.set(knot, { xPercent: -50, yPercent: -32, transformOrigin: '50% 32%', force3D: true });
    walkIn.band = { x: at.x - bc.x, y: at.y - bc.y, w: bandW, h: bandH };
    gate.pause(); try { gate.currentTime = F; } catch (e) {}
    var tl = openTl = G.timeline();
    tl.to('.cover__tap', { opacity: 0, duration: .3 }, 0)
      .to(tag, { y: 30, rotation: 8, opacity: 0, duration: .5, ease: 'power2.in' }, 0)
      .to(gate, { opacity: 1, duration: .9, ease: 'power2.out' }, .05)
      /* the ribbon flies onto the doors and ties the handles together */
      .to(band, { x: at.x - bc.x, y: at.y - bc.y, scaleX: bandW / W0, scaleY: bandH / H0, rotation: 0, duration: 1.05, ease: 'power3.inOut' }, .1)
      .to(knot, { x: at.x - kc.x, y: at.y - kc.y, scale: knotW / K0, duration: 1.05, ease: 'power3.inOut' }, .1)
      .to(bow, { rotation: -6, duration: .5, ease: 'sine.inOut', yoyo: true, repeat: 1 }, .5)
      /* a breath, then the bow is tugged */
      .to(bow, { scaleX: .9, scaleY: 1.1, rotation: -5, y: 3, duration: .28, ease: 'power2.in' }, 1.6)
      /* it springs open and flutters away */
      .add(function () { var r = bow.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height * .32, 34); }, 1.9)
      .to(bow, { scale: 1.45, rotation: 24, y: -18, opacity: 0, duration: .7, ease: 'power3.out' }, 1.88)
      /* the ribbon parts in the middle; each half swings down from its handle */
      .add(function () { split(band); }, 1.95)
      /* and the doors open */
      .add(function () { var pr = gate.play(); if (pr && pr.catch) pr.catch(finish); pace(); }, 2.75);
    gate.addEventListener('ended', finish);
    setTimeout(finish, 14000); /* never stay on the cover */
  }
  function split(band) {
    var b = walkIn.band;
    var halves = ['l', 'r'].map(function (side) {
      var h = band.cloneNode(false); h.className = 'tie__band tie__band--' + side;
      h.style.cssText = ''; h.style.translate = 'none'; h.style.rotate = 'none'; h.style.backdropFilter = 'none'; h.style.webkitBackdropFilter = 'none';
      h.style.width = b.w + 'px'; h.style.height = b.h + 'px'; /* one layout, once, before they swing */
      h.style.clipPath = side === 'l' ? 'inset(-50% 50% -50% 0)' : 'inset(-50% 0 -50% 50%)';
      band.parentNode.insertBefore(h, band);
      G.set(h, { xPercent: -50, yPercent: -50, x: b.x, y: b.y, rotation: 0, transformOrigin: side === 'l' ? '0% 50%' : '100% 50%', force3D: true });
      return h;
    });
    band.style.visibility = 'hidden';
    G.to(halves[0], { rotation: 70, duration: .75, ease: 'power2.in' });
    G.to(halves[1], { rotation: -70, duration: .75, ease: 'power2.in' });
    G.to(halves, { opacity: 0, duration: .35, delay: .4, ease: 'power1.in' }); /* gone before the doors move */
  }
  /* the film's pace: an unhurried approach, the doors in slow motion, then an easy glide into the courtyard */
  function pace() {
    if (finishing) return;
    var t = gate.currentTime, stop = HANDLES[gate.dataset.cut].stop;
    var rate = t < 1.6 ? .55 : .8; if (gate.playbackRate !== rate) gate.playbackRate = rate;
    if (t > 1.3 && !pace.petals) { pace.petals = true; shower(40); }
    if (t >= stop - .03) { gate.pause(); finish(); return; } /* just through the gate: the courtyard becomes the page */
    requestAnimationFrame(pace);
  }
  function finish() {
    if (finishing) return; finishing = true; openTl = null;
    var tl = G.timeline();
    tl.add(function () { document.body.classList.remove('is-closed'); }, 0)
      .to('.cover', { opacity: 0, duration: .9, ease: 'power1.inOut' }, 0) /* the same frame lies beneath, so this is seamless */
      .add(intro, .2)
      .add(function () { document.body.classList.add('is-open'); if (gate) gate.pause(); }, 1.0);
  }
  function paintingOpen() {
    $('.cover').classList.add('is-painting');
    var tl = openTl = G.timeline();
    tl.to('.cover__tap', { opacity: 0, duration: .4 }, 0)
      /* the ribbon melts away like chiffon slipping off */
      .to('.tie__bow', { scale: 1.06, y: -8, duration: .5, ease: 'sine.out' }, 0)
      .to('.tie', { opacity: 0, filter: 'blur(10px)', scale: 1.04, duration: 1, ease: 'power2.inOut' }, .15)
      /* the courtyard appears, drifting gently closer */
      .fromTo('.house', { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1.02, duration: 1.6, ease: 'power2.out' }, .7)
      .to('.house', { scale: 1, duration: 1.5, ease: 'none' }, 2.3)
      .add(function () { shower(46); }, 1.1)
      /* and dissolves into the page */
      .add(function () { document.body.classList.remove('is-closed'); }, 1.9)
      .to('.cover', { opacity: 0, duration: 1.5, ease: 'power2.inOut' }, 2.2) /* the painting itself melts into the page beneath */
      .add(intro, 2.45)
      .add(function () { document.body.classList.add('is-open'); openTl = null; }, 3.7);
  }
  /* phones get the tall cut, wider screens the wide one; it loads while the guest reads their tag */
  (function () {
    if (!gate || reduce) return;
    var tall = matchMedia('(max-aspect-ratio: 1/1)').matches;
    gate.poster = 'assets/intro/gate-' + (tall ? 'tall' : 'wide') + '.jpg';
    gate.src = 'assets/intro/gate-' + (tall ? 'tall' : 'wide') + '.mp4'; gate.dataset.cut = tall ? 'tall' : 'wide';
    gate.addEventListener('loadeddata', function () { try { gate.currentTime = F; } catch (e) {} }, { once: true });
    gate.load();
  })();
  $('.cover__open').addEventListener('click', open);

  /* ================================================================ the walk: scrolling carries you on into the courtyard */
  (function () {
    var paint = $('.together'), hero = $('.hero'), pin = $('.hero__pin'), cv = $('.hero__film'), txt = $('.hero__text'), ivory = $('.hero__ivory'), cue = $('.hero .cue');
    if (!cv || reduce) return;
    var tall = matchMedia('(max-aspect-ratio: 1/1)').matches, still = $('.hero__still'), n = tall ? 54 : 40, dir = 'assets/intro/walk-' + (tall ? 'tall' : 'wide') + '/';
    var frames = [], ctx = cv.getContext('2d'), shown = -1, want = 0, raf = 0;
    function pad2(i) { return (i < 10 ? '0' : '') + i; }
    /* each frame is fetched and decoded off the main thread (createImageBitmap from the file), so scrolling never waits on a decode */
    function load(i) {
      if (frames[i]) return; var f = frames[i] = {}, url = dir + pad2(i + 1) + '.webp';
      var done = function (src, w, h) { f.src = src; f.w = w; f.h = h; f.ok = true; if (i === want) draw(true); };
      var viaImg = function () { var im = new Image(); im.decoding = 'async'; im.src = url; (im.decode ? im.decode() : Promise.reject()).then(function () { done(im, im.naturalWidth, im.naturalHeight); }, function () { im.onload = function () { done(im, im.naturalWidth, im.naturalHeight); }; }); };
      if (window.createImageBitmap && window.fetch) fetch(url).then(function (r) { return r.blob(); }).then(function (b) { return createImageBitmap(b); }).then(function (bm) { done(bm, bm.width, bm.height); }, viaImg);
      else viaImg();
    }
    /* the canvas keeps the frames' own size and the GPU scales it to the screen (CSS object-fit), so each step is a plain 1:1 copy */
    function size() { shown = -1; draw(true); }
    function draw(force) {
      var i = want; while (i > 0 && !(frames[i] && frames[i].ok)) i--; /* nearest loaded frame at or before */
      var im = frames[i]; if (!im || !im.ok || (i === shown && !force)) return;
      if (cv.width !== im.w) { cv.width = im.w; cv.height = im.h; }
      ctx.drawImage(im.src, 0, 0); shown = i;
    }
    function update() {
      raf = 0;
      var r = hero.getBoundingClientRect(), run = hero.offsetHeight - 2 * pin.offsetHeight; /* the last screen is where the page rises over it */
      var p = Math.min(1, Math.max(0, -r.top / (run || 1)));
      if (tall && p > .015 && walkV && walkV.paused && !walkV.dataset.played) { walkV.dataset.played = 1; walkV.style.opacity = 1; var pr = walkV.play(); if (pr && pr.catch) pr.catch(function () {}); } /* phones: the walk plays once, natively, as you start to scroll */
      else { want = Math.round(Math.min(1, p / .86) * (n - 1)); draw(false); }
      var tp = Math.min(1, p / .22); /* the words lift away first */
      txt.style.opacity = 1 - tp; txt.style.transform = 'translateY(' + (-40 * tp) + 'px)';
      if (cue) cue.style.opacity = 1 - Math.min(1, p / .06);
      /* the courtyard stays until the painting of the two of you has nearly risen into place, then dissolves under it */
      var ft = paint.getBoundingClientRect().top, vh = innerHeight;
      ivory.style.opacity = Math.min(1, Math.max(0, (vh * .55 - ft) / (vh * .4)));
    }
    function onScroll() { if (!raf) raf = requestAnimationFrame(update); }
    if (!tall) load(0);
    /* the rest load once the invitation is open, nearest first */
    var started = false;
    /* phones: the rest of the walk is a short native clip (smooth on iPhone, unlike drawing frames); it waits on the hero still until the first scroll */
    var walkV = null;
    if (tall) { walkV = document.createElement('video'); walkV.className = 'hero__walk'; walkV.muted = true; walkV.playsInline = true; walkV.setAttribute('playsinline', ''); walkV.preload = 'none'; walkV.playbackRate = .85; walkV.addEventListener('playing', function () { walkV.playbackRate = .85; }, { once: true }); still.parentNode.insertBefore(walkV, still.nextSibling); }
    function loadAll() {
      if (started) return; started = true;
      if (tall) { walkV.preload = 'auto'; walkV.src = 'assets/intro/walk-tall.mp4'; walkV.load(); return; } started = true; var i = 1; (function next() { for (var k = 0; k < 6 && i < n; k++, i++) load(i); if (i < n) setTimeout(next, 120); })(); }
    /* not during the intro (it would compete with the film): they load the moment the page is open */
    new MutationObserver(function () { if (document.body.classList.contains('is-open')) loadAll(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    if (params.has('open')) loadAll();
    addEventListener('scroll', function () { loadAll(); onScroll(); }, { passive: true });
    if (!tall) { addEventListener('resize', size); size(); }
    update();
  })();

  function intro() {
    var tl = G.timeline({ defaults: { ease: 'power3.out' } });
    tl.to('.hero__text > *:not(.names)', { opacity: 1, y: 0, duration: 1.1, stagger: .12 }, .25)
      .to('.names .ch, .names--native .n', { yPercent: 0, opacity: 1, duration: 1.1, stagger: .04, ease: 'power4.out', clearProps: 'transform' }, .35)
      .from('.names .nat', { opacity: 0, y: 10, duration: .9, stagger: .12 }, .8)
      .from('.names .amp', { scale: .4, opacity: 0, duration: 1, ease: 'back.out(1.8)' }, .7)
      ;
    bindReveals(); scrollFx(); railFx(); afterOpen();
  }

  /* ================================================================ scroll */
  var lenis = null;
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
    G.from('.night__h', { opacity: 0, y: 24, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '.night', start: 'top 80%' } });
    G.from('.night__info > *', { opacity: 0, y: 20, duration: 1, stagger: .12, ease: 'power3.out', scrollTrigger: { trigger: '.night__info', start: 'top 90%' } });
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
    $('[data-lang-cur]').innerHTML = '<span lang="' + P + '">' + (P === 'te' ? 'అ' : P === 'hi' ? 'अ' : 'A') + '</span>';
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
    var past = y > innerHeight * .85, atEnd = innerHeight + y > document.documentElement.scrollHeight - 40;
    /* the pill steps aside while a button sits underneath it, so it never covers something a guest might tap */
    var zone = innerHeight - 96, under = $$('.page .pill, .page .flip, .night__map').some(function (b) { var q = b.getBoundingClientRect(); return q.bottom > zone && q.top < innerHeight && q.width > 0; });
    nudge.classList.toggle('is-on', past && !nearReply && !atEnd && !under && !(replied() && y > lastY + 2));
    if (Math.abs(y - lastY) > 6) langBox.classList.toggle('is-tucked', y > lastY && y > 120);
    lastY = y; ticking = false;
  }
  function watchScroll() { addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true }); onScroll(); }
  nudge.addEventListener('click', function (e) {
    e.preventDefault();
    if (lenis) lenis.scrollTo(replySec, { offset: -10, duration: 1.6 }); else replySec.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
