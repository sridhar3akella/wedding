(function () {
  'use strict';

  var W = window.WED, T = window.T, G = window.gsap, ST = window.ScrollTrigger;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var params = new URLSearchParams(location.search);
  var gid = (params.get('g') || '').trim();
  var API = W.api[W.env];
  var SVGNS = 'http://www.w3.org/2000/svg';
  var guest = null, mode = 'te-en', homeMode = 'te-en', opened = false, revealed = false;
  if (G && ST) G.registerPlugin(ST); else document.documentElement.classList.add('no-gsap');

  /* ================================================================ text */
  var MODES = { 'te-en': ['te', 'en'], te: ['te'], 'hi-en': ['hi', 'en'], en: ['en'] };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fill(str, v) { return str.replace(/\{(\w+)\}/g, function (_, k) { return v && v[k] != null ? v[k] : ''; }); }
  function L() { return MODES[mode]; }
  function span(l, html, i) { return '<span class="' + (i ? 'tx__s' : 'tx__p') + '" lang="' + l + '">' + html + '</span>'; }
  /* a line in the guest's languages: primary first, English beneath */
  function tx(key, vars) {
    var e = T[key] || key;
    return '<span class="tx">' + L().map(function (l, i) {
      var s = typeof e === 'string' ? e : (e[l] || e.en);
      return span(l, fill(s, vars && (vars[l] || vars.en)), i);
    }).join('') + '</span>';
  }
  function each(fn) { return '<span class="tx">' + L().map(function (l, i) { return span(l, fn(l), i); }).join('') + '</span>'; }
  function nameIn(l) { return guest ? esc(l !== 'en' && guest.native ? guest.native : guest.name) : ''; }
  function nameVars() { return { en: { name: nameIn('en') }, te: { name: nameIn('te') }, hi: { name: nameIn('hi') } }; }
  function chars(s) { return s.split('').map(function (c) { return '<span class="ch">' + (c === ' ' ? '&nbsp;' : esc(c)) + '</span>'; }).join(''); }

  function render() {
    var P = L()[0], two = L().length > 1;
    document.documentElement.lang = P;
    document.querySelectorAll('[data-t]').forEach(function (el) { el.innerHTML = tx(el.dataset.t); });
    /* blessing: the same words in every language, shown once with its transliteration */
    document.querySelector('[data-blessing]').innerHTML = '<span class="tx">' + span(P, T.blessing[P], 0) +
      (P !== 'en' && two ? span('en', T.blessingTr[P], 1) : '') + '</span>';
    document.querySelector('[data-gate-for]').innerHTML = guest ? tx('forName', nameVars()) : tx('forAll');
    document.querySelector('[data-dear]').innerHTML = guest ? tx('dear', nameVars()) : tx('dearAll');
    /* the names: English in Bodoni with the native script beneath, or the native script alone */
    var names = document.querySelector('[data-names]');
    names.classList.toggle('names--native', P !== 'en' && !two);
    if (P === 'en' || two) {
      names.innerHTML = '<span class="n" lang="en">' + chars('Manasa') + (two ? '<span class="nat" lang="' + P + '">' + T.bride[P] + '</span>' : '') + '</span>' +
        '<span class="amp" aria-hidden="true">&amp;</span>' +
        '<span class="n" lang="en">' + chars('Sridhar') + (two ? '<span class="nat" lang="' + P + '">' + T.groom[P] + '</span>' : '') + '</span>';
    } else {
      names.innerHTML = '<span class="n" lang="' + P + '">' + T.bride[P] + '</span><span class="amp" aria-hidden="true">&amp;</span><span class="n" lang="' + P + '">' + T.groom[P] + '</span>';
    }
    document.querySelector('[data-names-sm]').innerHTML = '<span class="tx"><span class="tx__p" lang="en">Manasa &amp; Sridhar</span>' +
      (P !== 'en' ? span(P, T.bride[P] + ' &amp; ' + T.groom[P], 1) : '') + '</span>';
    var sign = document.querySelector('[data-sign]');
    sign.lang = P === 'en' || two ? 'en' : P;
    sign.innerHTML = P === 'en' || two ? 'Manasa &amp; Sridhar' : T.bride[P] + ' &amp; ' + T.groom[P];
    renderCount(); renderDays(); renderRsvp(); renderCoin();
  }

  /* ================================================================ dates */
  function fmtDate(iso, l, opts) {
    var d = new Date(iso + 'T12:00:00+05:30');
    try { return new Intl.DateTimeFormat(l + '-IN', opts || { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(d); }
    catch (e) { return d.toDateString(); }
  }
  function fmtTime(ev, l) {
    if (!ev.time) return T.timeTba[l] || T.timeTba.en;
    var f = function (t) { return new Intl.DateTimeFormat(l + '-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(ev.date + 'T' + t + ':00+05:30')); };
    return f(ev.time) + (ev.end ? ' – ' + f(ev.end) : '');
  }
  function renderCount() {
    var days = Math.ceil((new Date(W.muhurtham) - new Date()) / 864e5);
    document.querySelector('[data-days]').textContent = days > 0 ? days : '✦';
    document.querySelector('[data-count-label]').innerHTML = days > 0
      ? each(function (l) { return T.days[l] + ' ' + T.countdown[l]; }) : tx('today');
  }

  /* ================================================================ the celebrations */
  var ART = {
    haldi: '<path class="g" d="M50 14 v6 M36 18 l3 5 M64 18 l-3 5"/><circle class="y" cx="50" cy="31" r="4.5"/><circle class="y" cx="39" cy="35" r="3.2"/><circle class="y" cx="61" cy="35" r="3.2"/>' +
      '<path class="y" d="M30 58 Q50 36 70 58 Z"/><path d="M14 58 H86 C86 76 70 86 50 86 C30 86 14 76 14 58 Z"/><path d="M20 64 H80"/><path d="M40 86 L37 93 H63 L60 86"/>' +
      '<path class="g" d="M70 50 C80 42 90 44 94 40 C90 50 80 52 70 50 Z M72 49 L92 41"/>',
    puja: '<path class="y" d="M50 24 C42 34 44 44 50 48 C56 44 58 34 50 24 Z"/><path class="r" d="M50 36 C47 40 48 44 50 46 C52 44 53 40 50 36 Z"/>' +
      '<path class="g" d="M50 10 v6 M30 20 l4 4 M70 20 l-4 4 M22 38 h6 M78 38 h-6"/>' +
      '<path d="M24 52 H76 C74 62 64 68 50 68 C36 68 26 62 24 52 Z"/><path d="M44 68 V78 M56 68 V78"/><path d="M32 78 H68 L72 88 H28 Z"/><circle class="g" cx="50" cy="58" r="2.4"/>',
    sangeet: '<path d="M18 40 C34 33 66 33 82 40 V66 C66 73 34 73 18 66 Z"/><ellipse cx="18" cy="53" rx="4.5" ry="13"/><ellipse cx="82" cy="53" rx="4.5" ry="13"/>' +
      '<path class="g" d="M24 39 L32 68 L40 37 L48 70 L56 37 L64 69 L72 38 L78 66"/>' +
      '<path class="g" d="M70 8 V22 A4 4 0 1 1 66 18 M70 8 L80 11 V25 A4 4 0 1 1 76 21"/><path class="g" d="M26 14 V24 A3.4 3.4 0 1 1 22.6 20.6"/>',
    wedding: '<path d="M16 92 V44 M84 92 V44 M28 92 V48 M72 92 V48"/><path d="M10 44 C10 22 34 12 50 8 C66 12 90 22 90 44 Z"/><path d="M8 92 H92"/>' +
      '<circle class="r" cx="50" cy="6" r="2.6"/><path class="g" d="M16 52 Q50 74 84 52 M28 56 Q50 70 72 56"/>' +
      '<circle class="y" cx="22" cy="56" r="2"/><circle class="y" cx="78" cy="56" r="2"/><circle class="y" cx="50" cy="66" r="2.4"/><path class="g" d="M43 82 C43 76 50 76 50 82 C50 76 57 76 57 82"/>'
  };
  var PIN = '<svg viewBox="0 0 16 16"><path d="M8 15 s5 -5.2 5 -8.6 A5 5 0 0 0 3 6.4 C3 9.8 8 15 8 15 Z"/><circle cx="8" cy="6.4" r="1.8"/></svg>';
  var CAL = '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M2 7 h12 M5.5 1.5 v3 M10.5 1.5 v3"/></svg>';

  function myEvents() { var ids = guest ? guest.events : ['wedding']; return W.events.filter(function (e) { return ids.indexOf(e.id) > -1; }); }
  function venueOf(ev) { return W.venues[ev.venue === 'home' ? (guest && guest.side === 'bride' ? 'bride' : 'groom') : ev.venue]; }

  function renderDays() {
    var byDate = {}, order = [];
    myEvents().forEach(function (e) { if (!byDate[e.date]) { byDate[e.date] = []; order.push(e.date); } byDate[e.date].push(e); });
    var P = L()[0];
    document.querySelector('[data-days-list]').innerHTML = order.map(function (date) {
      var evs = byDate[date], dayKey = date === '2027-02-21' ? 'day2' : 'day1';
      return '<div class="day"><div class="day__head" data-rv><p class="eyebrow">' + tx(dayKey) + '</p>' +
        '<p class="day__date">' + each(function (l) { return fmtDate(date, l); }) + '</p></div>' +
        '<div class="arches' + (evs.length === 1 ? ' arches--one' : '') + '">' + evs.map(function (ev) {
          var v = venueOf(ev);
          return '<article class="arch" data-ev="' + ev.id + '" data-rv>' +
            '<div class="arch__art"><svg viewBox="0 0 100 100" aria-hidden="true">' + ART[ev.id] + '</svg></div>' +
            '<h3 class="arch__name">' + tx(ev.id) + '</h3>' +
            '<p class="arch__time" lang="' + P + '">' + fmtTime(ev, P) + '</p>' +
            '<p class="arch__where">' + each(function (l) { return v[l] || v.en; }) + '</p>' +
            '<p class="arch__desc" lang="' + P + '">' + (T[ev.id + 'D'][P] || T[ev.id + 'D'].en) + '</p>' +
            '<div class="arch__acts">' +
              (v.map ? '<a class="pill" lang="' + P + '" href="' + v.map + '" target="_blank" rel="noopener">' + PIN + T.directions[P] + '</a>' : '') +
              '<button class="pill" lang="' + P + '" type="button" data-ics="' + ev.id + '">' + CAL + T.calendar[P] + '</button>' +
            '</div></article>';
        }).join('') + '</div></div>';
    }).join('');
    prepArt(); if (opened) bindReveals();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ics]'); if (!b) return;
    var ev = W.events.filter(function (x) { return x.id === b.dataset.ics; })[0], v = venueOf(ev);
    var d = ev.date.replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    var when = ev.time
      ? 'DTSTART;TZID=Asia/Kolkata:' + d + 'T' + ev.time.replace(':', '') + '00\r\nDTEND;TZID=Asia/Kolkata:' + d + 'T' + (ev.end || ev.time).replace(':', '') + '00'
      : 'DTSTART;VALUE=DATE:' + d + '\r\nDTEND;VALUE=DATE:' + String(+d + 1);
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//manasa-sridhar//invite//EN', 'BEGIN:VEVENT', 'UID:' + ev.id + '-2027@manasa-sridhar', 'DTSTAMP:' + stamp, when,
      'SUMMARY:' + T[ev.id].en + ' · Manasa & Sridhar', 'LOCATION:' + v.en.replace(/,/g, '\\,'), 'DESCRIPTION:' + location.href, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = ev.id + '-manasa-sridhar.ics';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });

  /* ================================================================ rsvp */
  var form = document.querySelector('.reply__form'), done = document.querySelector('.reply__done'), countIn = document.getElementById('rs-count'), editing = false;
  function renderRsvp() {
    document.getElementById('rsvp').hidden = !guest;
    if (!guest) return;
    var prev = guest.rsvp || {}, P = L()[0];
    document.querySelector('[data-rsvp-events]').innerHTML = myEvents().map(function (ev) {
      var ans = prev.answers && prev.answers[ev.id];
      return '<div class="rq"><span class="rq__name">' + tx(ev.id) + '</span><span class="rq__opts">' +
        '<label><input type="radio" name="ev-' + ev.id + '" value="yes"' + (ans === 'yes' ? ' checked' : '') + '><span lang="' + P + '">' + T.yes[P] + '</span></label>' +
        '<label><input type="radio" name="ev-' + ev.id + '" value="no"' + (ans === 'no' ? ' checked' : '') + '><span lang="' + P + '">' + T.no[P] + '</span></label></span></div>';
    }).join('');
    countIn.max = guest.max || 10;
    if (prev.count) countIn.value = prev.count;
    if (prev.note) form.note.value = prev.note;
    showDone(!!prev.answers && !editing, false);
  }
  function anyYes(a) { return a && Object.keys(a).some(function (k) { return a[k] === 'yes'; }); }
  function showDone(on, animate) {
    form.hidden = on; done.hidden = !on;
    if (!on) return;
    document.querySelector('[data-thanks]').innerHTML = tx(anyYes(guest.rsvp.answers) ? 'thanks' : 'thanksNo');
    if (animate && G && !reduce) {
      G.fromTo('.stamp', { scale: 2.8, rotate: -28, opacity: 0 }, { scale: 1, rotate: -8, opacity: 1, duration: .55, ease: 'power4.in',
        onComplete: function () {
          G.fromTo('.reply__card', { x: -3 }, { x: 0, duration: .4, ease: 'elastic.out(1.2, .3)' });
          var r = document.querySelector('.stamp').getBoundingClientRect();
          if (anyYes(guest.rsvp.answers)) burst(r.left + r.width / 2, r.top + r.height / 2, 60);
        } });
      G.from('.reply__thanks, .reply__done .link', { opacity: 0, y: 12, duration: .7, delay: .6, stagger: .1, ease: 'power3.out' });
    }
  }
  document.querySelectorAll('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () { countIn.value = Math.max(1, Math.min(+countIn.max || 10, (+countIn.value || 1) + +b.dataset.step)); });
  });
  document.querySelector('[data-change]').addEventListener('click', function () { editing = true; showDone(false); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var answers = {}, missing = [];
    myEvents().forEach(function (ev) { var c = form.querySelector('input[name="ev-' + ev.id + '"]:checked'); if (c) answers[ev.id] = c.value; else missing.push(ev.id); });
    if (missing.length) {
      form.querySelectorAll('.rq').forEach(function (r) { if (!r.querySelector(':checked')) r.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(0)' }], { duration: 340 }); });
      return;
    }
    var payload = { action: 'rsvp', id: gid, answers: answers, count: Math.max(1, +countIn.value || 1), note: form.note.value.trim().slice(0, 600), lang: mode };
    var btn = form.querySelector('.btn'), err = form.querySelector('.reply__err');
    btn.disabled = true; btn.innerHTML = tx('sending'); err.hidden = true;
    send(payload).then(function () {
      guest.rsvp = { answers: answers, count: payload.count, note: payload.note };
      editing = false; showDone(true, true);
    }).catch(function () { err.hidden = false; })
      .then(function () { btn.disabled = false; btn.innerHTML = tx('send'); });
  });

  /* ================================================================ backend */
  function load() {
    if (!gid) return Promise.resolve(null);
    if (!API) {
      var g = W.demo[gid];
      if (!g) { try { var m = JSON.parse(localStorage.getItem('demoGuests') || '{}')[gid]; if (m) g = { name: m.name, native: m.native, lang: m.lang, side: m.side, events: String(m.events).split(','), max: +m.max || 1 }; } catch (e) {} }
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
      try { localStorage.setItem('rsvp:' + gid, JSON.stringify({ answers: payload.answers, count: payload.count, note: payload.note })); } catch (e) {}
      return new Promise(function (r) { setTimeout(r, 600); });
    }
    return post(payload).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'failed'); });
  }

  /* ================================================================ ornaments */
  function el(tag, attrs, parent) { var n = document.createElementNS(SVGNS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }

  /* the knot: a three-lobed mizuhiki (awaji) knot in red and gold cords, with two tails */
  function knot(svg) {
    var R = 30, N = 260, pts = [];
    for (var i = 0; i <= N; i++) { var t = i / N * Math.PI * 2; pts.push([(Math.sin(t) + 2 * Math.sin(2 * t)) * R, (Math.cos(t) - 2 * Math.cos(2 * t)) * R * .92]); }
    function offset(list, o) {
      return list.map(function (p, i) {
        var a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
        return [p[0] - dy / m * o, p[1] + dx / m * o];
      });
    }
    function d(list) { return 'M' + list.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L'); }
    var tails = [
      [[-12, 34], [-24, 62], [-44, 92], [-58, 126]],
      [[12, 34], [24, 62], [44, 92], [58, 126]]
    ].map(function (c) { var o = []; for (var k = 0; k <= 30; k++) { var u = k / 30, v = 1 - u;
      o.push([v * v * v * c[0][0] + 3 * v * v * u * c[1][0] + 3 * v * u * u * c[2][0] + u * u * u * c[3][0], v * v * v * c[0][1] + 3 * v * v * u * c[1][1] + 3 * v * u * u * c[2][1] + u * u * u * c[3][1]]); } return o; });
    [pts].concat(tails).forEach(function (line) {
      el('path', { d: d(line), 'class': 'k-under' }, svg);
      el('path', { d: d(offset(line, -3.6)), 'class': 'k-red' }, svg);
      el('path', { d: d(offset(line, 3.6)), 'class': 'k-red' }, svg);
      el('path', { d: d(line), 'class': 'k-gold' }, svg);
    });
  }
  document.querySelectorAll('svg.knot').forEach(knot);
  function prepDraw(paths) { paths.forEach(function (p) { var len = p.getTotalLength(); p.style.strokeDasharray = len; p.style.strokeDashoffset = len; p._len = len; }); }
  function draw(paths, dur, delay) {
    if (!G || reduce) { paths.forEach(function (p) { p.style.strokeDashoffset = 0; }); return; }
    G.to(paths, { strokeDashoffset: 0, duration: dur || 1.6, delay: delay || 0, ease: 'power2.inOut', stagger: .02 });
  }

  /* toranam of mango leaves, marigolds and jasmine strings */
  function garland() {
    var host = document.querySelector('.garland'), w = host.clientWidth || 400, h = 120;
    host.innerHTML = '';
    var svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none' }, host), defs = el('defs', {}, svg);
    var lg = el('linearGradient', { id: 'lf', x1: 0, y1: 0, x2: 0, y2: 1 }, defs); el('stop', { offset: 0, 'stop-color': '#4b8540' }, lg); el('stop', { offset: 1, 'stop-color': '#1f4a22' }, lg);
    var rg = el('radialGradient', { id: 'mg', cx: .4, cy: .35, r: .75 }, defs); el('stop', { offset: 0, 'stop-color': '#ffc44f' }, rg); el('stop', { offset: .6, 'stop-color': '#f08a1b' }, rg); el('stop', { offset: 1, 'stop-color': '#c4560b' }, rg);
    var sag = 26, y = function (x) { var t = x / w; return 6 + sag * 4 * t * (1 - t); };
    el('path', { d: 'M0 6 Q' + w / 2 + ' ' + (6 + sag * 2) + ' ' + w + ' 6', fill: 'none', stroke: '#e6c983', 'stroke-width': 1.2, 'stroke-opacity': .8 }, svg);
    var step = 22, n = Math.floor(w / step), off = (w - n * step) / 2 + step / 2;
    for (var i = 0; i < n; i++) {
      var x = off + i * step, yy = y(x), kind = i % 4, g = el('g', { 'class': 'sway', transform: 'translate(' + x.toFixed(1) + ' ' + yy.toFixed(1) + ')', style: 'animation-delay:' + (-i * .41).toFixed(2) + 's' }, svg);
      if (kind === 0 || kind === 2) { /* mango leaf */
        var Lh = 34 + (i % 3) * 5;
        el('path', { d: 'M0 0 C7 ' + Lh * .25 + ' 7 ' + Lh * .7 + ' 0 ' + Lh + ' C-7 ' + Lh * .7 + ' -7 ' + Lh * .25 + ' 0 0 Z', fill: 'url(#lf)' }, g);
        el('path', { d: 'M0 2 V' + (Lh - 3), stroke: '#9cc277', 'stroke-opacity': .6, 'stroke-width': .7, fill: 'none' }, g);
      } else if (kind === 1) { /* marigold */
        for (var k = 0; k < 9; k++) { var a = k / 9 * Math.PI * 2; el('circle', { cx: (Math.cos(a) * 5.2).toFixed(1), cy: (8 + Math.sin(a) * 5.2).toFixed(1), r: 3.4, fill: '#ea7a12' }, g); }
        el('circle', { cy: 8, r: 6, fill: 'url(#mg)' }, g);
      } else { /* a string of jasmine buds */
        el('path', { d: 'M0 0 V30', stroke: '#e6c983', 'stroke-width': .6, 'stroke-opacity': .6 }, g);
        for (var j = 0; j < 4; j++) el('ellipse', { cx: 0, cy: 6 + j * 7, rx: 2.4, ry: 3.4, fill: '#fffaf0' }, g);
      }
    }
  }
  garland();
  var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(garland, 200); });

  /* paper lanterns drifting up through the dusk */
  (function lanterns() {
    var host = document.querySelector('.lanterns'), n = innerWidth < 700 ? 7 : 11;
    for (var i = 0; i < n; i++) {
      var s = document.createElement('span'); s.className = 'lantern';
      s.style.cssText = '--x:' + (4 + Math.random() * 88).toFixed(1) + '%;--w:' + (14 + Math.random() * 16).toFixed(0) + 'px;--d:' + (18 + Math.random() * 16).toFixed(1) + 's;--dl:' + (-Math.random() * 30).toFixed(1) + 's;--sx:' + ((Math.random() - .5) * 80).toFixed(0) + 'px;filter:blur(' + (Math.random() < .35 ? 1.5 : 0) + 'px)';
      host.appendChild(s);
    }
  })();
  /* fireflies around the envelope */
  (function flies() {
    var host = document.querySelector('.flies');
    for (var i = 0; i < 18; i++) {
      var f = document.createElement('i'); f.className = 'fly';
      f.style.cssText = 'left:' + (Math.random() * 100).toFixed(1) + '%;top:' + (20 + Math.random() * 75).toFixed(1) + '%;--x:' + ((Math.random() - .5) * 120).toFixed(0) + 'px;--y:' + ((Math.random() - .5) * 120).toFixed(0) + 'px;--d:' + (6 + Math.random() * 8).toFixed(1) + 's;--dl:' + (-Math.random() * 8).toFixed(1) + 's';
      host.appendChild(f);
    }
  })();

  /* ================================================================ falling flowers */
  var cv = document.querySelector('.fall'), ctx = cv.getContext('2d'), parts = [], raf = 0, dpr = Math.min(devicePixelRatio || 1, 2);
  function size() { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
  size(); addEventListener('resize', size);
  var COLORS = ['#fffaf0', '#f08a1b', '#e5a412', '#eab3a4', '#e6c983'];
  function make(x, y, vx, vy) {
    var r = Math.random(), k = r < .3 ? 0 : r < .5 ? 1 : r < .75 ? 2 : r < .88 ? 3 : 4; /* jasmine, marigold, rice, rose, gold */
    return { x: x, y: y, vx: vx, vy: vy, k: k, r: Math.random() * 6.3, vr: (Math.random() - .5) * .12, s: .8 + Math.random() * .7, w: Math.random() * 6.3, c: COLORS[k] };
  }
  function burst(x, y, n) {
    if (reduce) return;
    for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + (Math.random() - .5) * 2.4, sp = 4 + Math.random() * 8; parts.push(make(x, y, Math.cos(a) * sp, Math.sin(a) * sp)); }
    go();
  }
  function go() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy = Math.min(p.vy + .11, 2.2 + p.s * 1.4); p.vx *= .985; p.w += .05;
      p.x += p.vx + Math.sin(p.w) * .6; p.y += p.vy; p.r += p.vr;
      if (p.y > innerHeight + 30) { parts.splice(i, 1); continue; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(p.s, p.s * (.7 + .3 * Math.cos(p.w * 1.7))); ctx.fillStyle = p.c;
      if (p.k === 0) { /* jasmine: five petals and a pale centre */
        for (var q = 0; q < 5; q++) { ctx.rotate(1.2566); ctx.beginPath(); ctx.ellipse(0, -3.6, 1.9, 3.4, 0, 0, 6.29); ctx.fill(); }
        ctx.fillStyle = '#f1dc9a'; ctx.beginPath(); ctx.arc(0, 0, 1.2, 0, 6.29); ctx.fill();
      } else if (p.k === 1) { ctx.beginPath(); ctx.ellipse(0, 0, 3.2, 5.6, 0, 0, 6.29); ctx.fill(); }
      else if (p.k === 2) { ctx.beginPath(); ctx.ellipse(0, 0, 1.5, 3.8, 0, 0, 6.29); ctx.fill(); }
      else if (p.k === 3) { ctx.beginPath(); ctx.moveTo(0, -6); ctx.bezierCurveTo(5, -3, 4, 4, 0, 6); ctx.bezierCurveTo(-4, 4, -5, -3, 0, -6); ctx.fill(); }
      else { ctx.fillRect(-1.6, -1.6, 3.2, 3.2); }
      ctx.restore();
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  }
  /* a gentle few, now and then, while the page is open */
  setInterval(function () { if (opened && !document.hidden && !reduce && parts.length < 10) { parts.push(make(Math.random() * innerWidth, -16, (Math.random() - .5) * .6, .6)); go(); } }, 1400);

  /* ================================================================ opening */
  var envKnot = Array.prototype.slice.call(document.querySelectorAll('.knot--env path'));
  function open() {
    if (opened) return; opened = true;
    if (API && gid) post({ action: 'opened', id: gid }).catch(function () {});
    var finish = function () { document.body.classList.remove('is-closed'); document.body.classList.add('is-open'); intro(); };
    if (!G || reduce) { finish(); return; }
    prepDraw(envKnot); envKnot.forEach(function (p) { p.style.strokeDashoffset = 0; });
    var tl = G.timeline({ defaults: { ease: 'power3.inOut' } });
    tl.to('.gate__tap, .gate__for', { opacity: 0, y: -12, duration: .45, ease: 'power2.out' })
      .to('.seal', { scale: 1.12, duration: .16, ease: 'power2.out' }, '<')
      .to('.seal', { y: -70, scale: .5, rotate: -30, opacity: 0, duration: .6, ease: 'back.in(1.6)' })
      .to(envKnot, { strokeDashoffset: function (i, t) { return t._len; }, duration: .8 }, '<.15')
      .to('.env__cord', { scaleX: 0, duration: .7 }, '<.25')
      .to('.env__flap', { rotateX: 180, duration: .85 }, '-=.25')
      .set('.env__flap', { zIndex: 0 })
      .to('.env__letter', { yPercent: -62, duration: .9, ease: 'power3.out' })
      .add(function () { var r = document.querySelector('.env').getBoundingClientRect(); burst(innerWidth / 2, r.top + r.height * .2, 120); }, '<.2')
      .to('.env', { y: '30vh', scale: .9, opacity: 0, duration: .9, ease: 'power2.in' }, '+=.15')
      .to('.gate', { opacity: 0, duration: 1, ease: 'power1.inOut', onStart: function () { document.body.classList.remove('is-closed'); } }, '<.3')
      .add(finish, '-=.35');
  }
  document.querySelector('.seal').addEventListener('click', open);
  document.querySelector('.env').addEventListener('click', open);

  function intro() {
    if (!G || reduce) { document.querySelectorAll('svg.knot path, .arch__art svg *').forEach(function (p) { p.style.strokeDashoffset = 0; }); return; }
    var hk = Array.prototype.slice.call(document.querySelectorAll('.knot--hero path')); prepDraw(hk);
    var tl = G.timeline({ defaults: { ease: 'power3.out' } });
    tl.from('.garland', { yPercent: -60, opacity: 0, duration: 1.4 })
      .from('.blessing, .hero .eyebrow', { opacity: 0, y: 14, duration: 1, stagger: .12 }, '<.2')
      .from('.names .n .ch', { yPercent: 110, rotate: 8, opacity: 0, duration: 1.1, stagger: .045, ease: 'power4.out' }, '<.2')
      .from('.names--native .n, .names .nat', { opacity: 0, y: 20, duration: 1, stagger: .15 }, '<.3')
      .from('.names .amp', { scale: 0, rotate: -20, opacity: 0, duration: 1, ease: 'back.out(2)' }, '<.2')
      .add(function () { draw(hk, 1.8); }, '<.2')
      .from('.date', { opacity: 0, y: 12, duration: .9 }, '<.4')
      .from('.sun', { yPercent: 40, opacity: 0, duration: 2.4, ease: 'power2.out' }, 0.2)
      .from('.waves', { opacity: 0, duration: 1.6 }, 0.6)
      .from('.coin', { rotateY: 540, duration: 1.4, ease: 'power3.out' }, 1);
    bindReveals(); scrollFx();
  }

  /* ================================================================ scroll */
  var lenis = null;
  function scrollFx() {
    if (window.Lenis && !lenis) {
      lenis = new window.Lenis({ lerp: .09 });
      lenis.on('scroll', ST.update);
      G.ticker.add(function (t) { lenis.raf(t * 1000); }); G.ticker.lagSmoothing(0);
    }
    var hero = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
    G.to('.sun', { yPercent: 30, ease: 'none', scrollTrigger: hero });
    G.to('.hero__inner', { y: 80, opacity: .3, ease: 'none', scrollTrigger: hero });
    G.to('.garland', { y: -40, ease: 'none', scrollTrigger: hero });
    G.from('.hanko__stamp', { scale: 1.8, rotate: 14, opacity: 0, duration: .5, ease: 'power4.in', scrollTrigger: { trigger: '.hanko', start: 'top 85%' } });
    var fk = Array.prototype.slice.call(document.querySelectorAll('.knot--fin path')); prepDraw(fk);
    ST.create({ trigger: '.fin', start: 'top 80%', once: true, onEnter: function () { draw(fk, 2.2); } });
    G.from('.sign', { opacity: 0, y: 20, duration: 1.2, scrollTrigger: { trigger: '.sign', start: 'top 92%' } });
  }
  function prepArt() {
    if (revealed || !G || reduce) return;
    prepDraw(Array.prototype.slice.call(document.querySelectorAll('.arch__art svg *')).filter(function (p) { return p.getTotalLength; }));
  }
  var revealsBound = false;
  function bindReveals() {
    if (!G || reduce) return;
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-rv]:not(.rv-bound)'));
    items.forEach(function (n) { n.classList.add('rv-bound'); });
    if (revealed) return; /* after a language flip everything simply shows */
    G.set(items, { opacity: 0, y: 40 });
    ST.batch(items, { start: 'top 88%', once: true, onEnter: function (batch) {
      G.to(batch, { opacity: 1, y: 0, duration: 1.1, stagger: .12, ease: 'power3.out' });
      batch.forEach(function (b) { var art = Array.prototype.slice.call(b.querySelectorAll('.arch__art svg *')); if (art.length) draw(art, 1.8, .2); });
    } });
    if (revealsBound) return; revealsBound = true;
    G.utils.toArray('.letter .frame > *:not(.frame__corner)').forEach(function (n, i) {
      G.from(n, { opacity: 0, y: 24, duration: 1, delay: i * .06, ease: 'power3.out', scrollTrigger: { trigger: n, start: 'top 90%' } });
    });
    G.from('.reply__card', { opacity: 0, y: 50, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.reply', start: 'top 85%' } });
    ['.days > .h2', '.presence', '.love'].forEach(function (s) { G.from(s, { opacity: 0, y: 24, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 90%' } }); });
  }

  /* ================================================================ the coin */
  function otherMode() { return homeMode === 'en' ? 'te-en' : 'en'; }
  function glyph(m) { var p = MODES[m][0]; return p === 'te' ? 'అ' : p === 'hi' ? 'अ' : 'A'; }
  function renderCoin() {
    var f = document.querySelector('[data-coin-front]'), b = document.querySelector('[data-coin-back]');
    f.textContent = glyph(homeMode); f.lang = MODES[homeMode][0];
    b.textContent = glyph(otherMode()); b.lang = MODES[otherMode()][0];
  }
  document.querySelector('.coin').addEventListener('click', function () {
    var c = this, next = mode === homeMode ? otherMode() : homeMode;
    c.classList.toggle('is-flipped', next !== homeMode);
    try { localStorage.setItem('lang:' + (gid || '_'), next); } catch (e) {}
    var swap = function () {
      mode = next; revealed = true; render();
      document.querySelectorAll('[data-rv]').forEach(function (n) { n.style.opacity = 1; n.style.transform = 'none'; });
      document.querySelectorAll('.arch__art svg *').forEach(function (p) { p.style.strokeDashoffset = 0; });
      if (ST) ST.refresh();
    };
    if (!G || reduce) { swap(); return; }
    G.to('.page', { opacity: 0, filter: 'blur(6px)', duration: .3, ease: 'power2.in', onComplete: function () {
      swap(); G.to('.page', { opacity: 1, filter: 'blur(0px)', duration: .5, ease: 'power2.out', clearProps: 'filter' });
    } });
  });

  /* ================================================================ go */
  load().then(function (g) {
    guest = g;
    homeMode = g && MODES[g.lang] ? g.lang : 'te-en';
    var saved = null; try { saved = localStorage.getItem('lang:' + (gid || '_')); } catch (e) {}
    mode = MODES[params.get('lang')] ? params.get('lang') : (saved && MODES[saved] ? saved : homeMode);
    if (mode !== homeMode) document.querySelector('.coin').classList.add('is-flipped');
    render();
    if (params.has('open')) open();
  });
  render();
})();
