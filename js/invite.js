(function () {
  'use strict';

  var W = window.WED, T = window.T;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var params = new URLSearchParams(location.search);
  var gid = (params.get('g') || '').trim();
  var API = W.api[W.env];
  var SVGNS = 'http://www.w3.org/2000/svg';
  var guest = null, mode = 'te-en';

  /* ---------------------------------------------------------------- text */
  var MODES = { 'te-en': ['te', 'en'], te: ['te'], 'hi-en': ['hi', 'en'], en: ['en'] };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fill(str, vars) { return str.replace(/\{(\w+)\}/g, function (_, k) { return vars && vars[k] != null ? vars[k] : ''; }); }
  /* one line in the guest's languages: primary, then English beneath */
  function tx(key, vars, langs) {
    langs = langs || MODES[mode];
    var e = T[key] || key;
    return langs.map(function (l, i) {
      var s = typeof e === 'string' ? e : (e[l] || e.en);
      var v = vars && vars[l] ? vars[l] : vars && vars.en;
      return '<span class="' + (i ? 'tx__s' : 'tx__p') + '" lang="' + l + '">' + fill(s, v) + '</span>';
    }).join('');
  }
  function guestName(l) { /* the name as it should read in a language */
    if (!guest) return '';
    return esc(l !== 'en' && guest.native ? guest.native : guest.name);
  }
  function nameVars() { return { en: { name: guestName('en') }, te: { name: guestName('te') }, hi: { name: guestName('hi') } }; }

  function render() {
    document.documentElement.lang = MODES[mode][0];
    document.querySelectorAll('[data-t]').forEach(function (el) { el.innerHTML = '<span class="tx">' + tx(el.dataset.t) + '</span>'; });
    /* the blessing is the same words in every language: show it once, with its transliteration */
    var P = MODES[mode][0];
    document.querySelector('.blessing').innerHTML = '<span class="tx"><span class="tx__p" lang="' + P + '">' + T.blessing[P] + '</span>' +
      (P !== 'en' && MODES[mode].length > 1 ? '<span class="tx__s" lang="en">' + T.blessingTr[P] + '</span>' : '') + '</span>';
    var sri = document.querySelector('.sri__glyph'); sri.textContent = P === 'hi' ? 'श्री' : 'శ్రీ'; sri.lang = P === 'hi' ? 'hi' : 'te';
    document.querySelector('.names').classList.toggle('names--native', mode !== 'en');
    document.querySelector('[data-gate-for]').innerHTML = '<span class="tx">' + (guest ? tx('forName', nameVars()) : tx('forAll')) + '</span>';
    document.querySelector('[data-dear]').innerHTML = '<span class="tx">' + (guest ? tx('dear', nameVars()) : tx('dearAll')) + '</span>';
    var L0 = MODES[mode][0];
    document.querySelector('[data-sign]').innerHTML = '<span lang="' + L0 + '">' + T.bride[L0] + ' &amp; ' + T.groom[L0] + '</span>';
    renderCount(); renderEvents(); renderRsvp();
    document.querySelectorAll('.langs [data-lang]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.lang === mode); });
  }

  /* ---------------------------------------------------------------- dates */
  function fmtDate(iso, l) {
    var d = new Date(iso + 'T12:00:00+05:30');
    try { return new Intl.DateTimeFormat(l + '-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(d); }
    catch (e) { return d.toDateString(); }
  }
  function fmtTime(ev, l) {
    if (!ev.time) return (T.timeTba[l] || T.timeTba.en);
    var f = function (t) {
      var d = new Date(ev.date + 'T' + t + ':00+05:30');
      return new Intl.DateTimeFormat(l + '-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);
    };
    return f(ev.time) + (ev.end ? ' – ' + f(ev.end) : '');
  }

  function renderCount() {
    var days = Math.ceil((new Date(W.muhurtham) - new Date()) / 864e5);
    var n = document.querySelector('[data-days]'), lab = document.querySelector('[data-count-label]');
    if (days > 0) {
      n.textContent = days;
      lab.innerHTML = '<span class="tx">' + MODES[mode].map(function (l, i) {
        return '<span class="' + (i ? 'tx__s' : 'tx__p') + '" lang="' + l + '">' + T.days[l] + ' ' + T.countdown[l] + '</span>';
      }).join('') + '</span>';
    } else { n.textContent = '✦'; lab.innerHTML = '<span class="tx">' + tx('today') + '</span>'; }
  }

  /* ---------------------------------------------------------------- events */
  var ICONS = {
    haldi: '<path class="y" d="M12 21 q8 -9 16 0 Z"/><path d="M6 21 h28 a14 11 0 0 1 -28 0 Z"/><path class="g" d="M15 32 h10"/><circle class="y" cx="31" cy="11" r="2.2"/><circle class="y" cx="9" cy="12" r="1.6"/>',
    puja: '<path class="y" d="M20 21 c-4.5 -4 -2.5 -9 0 -14 c2.5 5 4.5 10 0 14 Z"/><path d="M7 25 q13 10 26 0 Z"/><path class="g" d="M20 4 v-1 M11 9 l-1.5 -1.5 M29 9 l1.5 -1.5 M7 17 h-2 M33 17 h2"/><path class="g" d="M14 34 h12"/>',
    sangeet: '<path d="M8 15 q12 -5 24 0 v11 q-12 5 -24 0 Z"/><ellipse cx="8" cy="20.5" rx="2" ry="5.5"/><ellipse cx="32" cy="20.5" rx="2" ry="5.5"/><path class="g" d="M11 14 l4 13 l4 -13.5 l4 13.5 l4 -13 l3 12"/><path class="g" d="M30 4 v6 a2 2 0 1 1 -2 -2 M30 4 l4 1.2"/>',
    wedding: '<path d="M8 35 V17 M32 35 V17 M5 17 q15 -14 30 0"/><path class="g" d="M5 35 h30 M8 22 h24"/><circle class="g" cx="17.5" cy="28.5" r="4"/><circle class="g" cx="22.5" cy="28.5" r="4"/><circle class="y" cx="20" cy="7" r="1.8"/>'
  };
  var PIN = '<svg viewBox="0 0 16 16"><path d="M8 15 s5 -5.2 5 -8.6 A5 5 0 0 0 3 6.4 C3 9.8 8 15 8 15 Z"/><circle cx="8" cy="6.4" r="1.8"/></svg>';
  var CAL = '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M2 7 h12 M5.5 1.5 v3 M10.5 1.5 v3"/></svg>';

  function myEvents() {
    var ids = guest ? guest.events : ['wedding'];
    return W.events.filter(function (e) { return ids.indexOf(e.id) > -1; });
  }
  function venueOf(ev) {
    var key = ev.venue === 'home' ? (guest && guest.side === 'bride' ? 'bride' : 'groom') : ev.venue;
    return W.venues[key];
  }
  function renderEvents() {
    var ol = document.querySelector('[data-events]');
    ol.innerHTML = myEvents().map(function (ev) {
      var v = venueOf(ev), L = MODES[mode];
      var line = function (fn) { return '<span class="tx">' + L.map(function (l, i) { return '<span class="' + (i ? 'tx__s' : 'tx__p') + '" lang="' + l + '">' + fn(l) + '</span>'; }).join('') + '</span>'; };
      var one = function (fn) { return '<span class="tx"><span class="tx__p" lang="' + L[0] + '">' + fn(L[0]) + '</span></span>'; };
      return '<li class="ev rv">' +
        '<span class="ev__ic"><svg viewBox="0 0 40 40" aria-hidden="true">' + ICONS[ev.icon] + '</svg></span>' +
        '<h3 class="ev__name">' + '<span class="tx">' + tx(ev.id) + '</span></h3>' +
        '<p class="ev__when">' + one(function (l) { return fmtDate(ev.date, l); }) + '<span class="ev__time" lang="' + L[0] + '">' + fmtTime(ev, L[0]) + '</span></p>' +
        '<p class="ev__where">' + line(function (l) { return v[l] || v.en; }) + '</p>' +
        '<p class="ev__desc">' + one(function (l) { return T[ev.id + 'D'][l] || T[ev.id + 'D'].en; }) + '</p>' +
        '<div class="ev__acts">' +
          (v.map ? '<a class="pill" href="' + v.map + '" target="_blank" rel="noopener">' + PIN + '<span>' + T.directions[L[0]] + '</span></a>' : '') +
          '<button class="pill" type="button" data-ics="' + ev.id + '">' + CAL + '<span>' + T.calendar[L[0]] + '</span></button>' +
        '</div></li>';
    }).join('');
    observe(ol.querySelectorAll('.rv'));
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ics]'); if (!b) return;
    var ev = W.events.filter(function (x) { return x.id === b.dataset.ics; })[0], v = venueOf(ev);
    var d = ev.date.replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    var when = ev.time
      ? 'DTSTART;TZID=Asia/Kolkata:' + d + 'T' + ev.time.replace(':', '') + '00\r\nDTEND;TZID=Asia/Kolkata:' + d + 'T' + (ev.end || ev.time).replace(':', '') + '00'
      : 'DTSTART;VALUE=DATE:' + d + '\r\nDTEND;VALUE=DATE:' + String(+d + 1);
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//manasa-sridhar//invite//EN', 'BEGIN:VEVENT',
      'UID:' + ev.id + '-2027@manasa-sridhar', 'DTSTAMP:' + stamp, when,
      'SUMMARY:' + T[ev.id].en + ' · Manasa & Sridhar', 'LOCATION:' + v.en.replace(/,/g, '\\,'),
      'DESCRIPTION:' + location.href, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = ev.id + '-manasa-sridhar.ics'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });

  /* ---------------------------------------------------------------- rsvp */
  var form = document.querySelector('.rsvp__form'), done = document.querySelector('.rsvp__done');
  var countIn = document.getElementById('rs-count');
  function renderRsvp() {
    var sec = document.getElementById('rsvp');
    sec.hidden = !guest;
    if (!guest) return;
    var prev = guest.rsvp || {}, L = MODES[mode];
    document.querySelector('[data-rsvp-events]').innerHTML = myEvents().map(function (ev) {
      var ans = prev.answers && prev.answers[ev.id];
      return '<div class="rq"><span class="rq__name"><span class="tx">' + tx(ev.id) + '</span></span><span class="rq__opts">' +
        '<label><input type="radio" name="ev-' + ev.id + '" value="yes"' + (ans === 'yes' ? ' checked' : '') + '><span>' + T.yes[L[0]] + '</span></label>' +
        '<label><input type="radio" name="ev-' + ev.id + '" value="no"' + (ans === 'no' ? ' checked' : '') + '><span>' + T.no[L[0]] + '</span></label>' +
        '</span></div>';
    }).join('');
    countIn.max = guest.max || 10;
    if (prev.count) countIn.value = prev.count;
    if (prev.note) form.note.value = prev.note;
    showDone(!!prev.answers && !editing);
  }
  var editing = false;
  function showDone(on) {
    form.hidden = on; done.hidden = !on;
    if (on) {
      var any = guest.rsvp && Object.keys(guest.rsvp.answers).some(function (k) { return guest.rsvp.answers[k] === 'yes'; });
      document.querySelector('[data-thanks]').innerHTML = '<span class="tx">' + tx(any ? 'thanks' : 'thanksNo') + '</span>';
    }
  }
  document.querySelectorAll('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = Math.max(1, Math.min(+countIn.max || 10, (+countIn.value || 1) + +b.dataset.step));
      countIn.value = v;
    });
  });
  document.querySelector('[data-change]').addEventListener('click', function () { editing = true; showDone(false); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var answers = {}, missing = false;
    myEvents().forEach(function (ev) {
      var c = form.querySelector('input[name="ev-' + ev.id + '"]:checked');
      if (c) answers[ev.id] = c.value; else missing = true;
    });
    if (missing) { /* nudge the unanswered rows */
      form.querySelectorAll('.rq').forEach(function (r) { if (!r.querySelector(':checked')) { r.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 320 }); } });
      return;
    }
    var payload = { action: 'rsvp', id: gid, answers: answers, count: Math.max(1, +countIn.value || 1), note: form.note.value.trim().slice(0, 600), lang: mode };
    var btn = form.querySelector('.btn'), err = form.querySelector('.rsvp__err');
    btn.disabled = true; btn.innerHTML = '<span class="tx">' + tx('sending') + '</span>'; err.hidden = true;
    send(payload).then(function () {
      guest.rsvp = { answers: answers, count: payload.count, note: payload.note };
      editing = false; showDone(true);
      if (Object.keys(answers).some(function (k) { return answers[k] === 'yes'; })) shower(70);
    }).catch(function () { err.hidden = false; })
      .then(function () { btn.disabled = false; btn.innerHTML = '<span class="tx">' + tx('send') + '</span>'; });
  });

  /* ---------------------------------------------------------------- backend */
  function load() {
    if (!gid) return Promise.resolve(null);
    if (!API) {
      var g = W.demo[gid];
      if (!g) { try { var made = JSON.parse(localStorage.getItem('demoGuests') || '{}')[gid]; if (made) g = { name: made.name, native: made.native, lang: made.lang, side: made.side, events: String(made.events).split(','), max: +made.max || 1 }; } catch (e) {} }
      if (!g) return Promise.resolve(null);
      g = JSON.parse(JSON.stringify(g));
      try { var saved = localStorage.getItem('rsvp:' + gid); if (saved) g.rsvp = JSON.parse(saved); } catch (e) {}
      return Promise.resolve(g);
    }
    return fetch(API + '?action=guest&id=' + encodeURIComponent(gid)).then(function (r) { return r.json(); })
      .then(function (j) { return j && j.ok ? j.guest : null; }).catch(function () { return null; });
  }
  function send(payload) {
    if (!API) {
      try { localStorage.setItem('rsvp:' + gid, JSON.stringify({ answers: payload.answers, count: payload.count, note: payload.note })); } catch (e) {}
      return new Promise(function (r) { setTimeout(r, 500); });
    }
    /* text/plain keeps it a "simple" request, so Apps Script needs no CORS preflight */
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'failed'); });
  }

  /* ---------------------------------------------------------------- ornaments */
  function el(tag, attrs, parent) { var n = document.createElementNS(SVGNS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }
  function petals(g, n, r1, r2, w, cls, rot) {
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + (rot || 0), ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
      var x1 = ca * r1, y1 = sa * r1, x2 = ca * r2, y2 = sa * r2, mx = ca * (r1 + r2) / 2, my = sa * (r1 + r2) / 2;
      el('path', { d: 'M' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' Q' + (mx + px * w).toFixed(2) + ' ' + (my + py * w).toFixed(2) + ' ' + x2.toFixed(2) + ' ' + y2.toFixed(2) +
        ' Q' + (mx - px * w).toFixed(2) + ' ' + (my - py * w).toFixed(2) + ' ' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' Z', 'class': cls || '' }, g);
    }
  }
  function dots(g, n, r, size, rot) { for (var i = 0; i < n; i++) { var a = (i / n) * Math.PI * 2 + (rot || 0); el('circle', { cx: (Math.cos(a) * r).toFixed(2), cy: (Math.sin(a) * r).toFixed(2), r: size, 'class': 'm-dot' }, g); } }
  function mandala(svg) {
    var g = el('g', {}, svg);
    el('circle', { r: 97 }, g); dots(g, 48, 93, .9);
    petals(g, 32, 62, 90, 6.5, '', Math.PI / 32);
    petals(g, 16, 40, 70, 10, 'm-fill');
    el('circle', { r: 40 }, g); dots(g, 16, 44.5, 1.3, Math.PI / 16);
    petals(g, 12, 24, 39, 6, '');
    el('circle', { r: 23 }, g);
  }
  document.querySelectorAll('svg.mandala').forEach(mandala);

  /* toranam: mango leaves and marigolds strung across the top */
  function toranam() {
    var host = document.querySelector('.toranam'), w = host.clientWidth || 600, h = 92;
    host.innerHTML = '';
    var svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none' }, host);
    var defs = el('defs', {}, svg);
    var lg = el('linearGradient', { id: 'lf', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#3f7a3a' }, lg); el('stop', { offset: 1, 'stop-color': '#21461f' }, lg);
    var rg = el('radialGradient', { id: 'mg', cx: .4, cy: .35, r: .7 }, defs);
    el('stop', { offset: 0, 'stop-color': '#ffc24a' }, rg); el('stop', { offset: .6, 'stop-color': '#f08419' }, rg); el('stop', { offset: 1, 'stop-color': '#c75a0c' }, rg);
    var sag = 16, y = function (x) { var t = x / w; return 10 + sag * 4 * t * (1 - t); };
    el('path', { d: 'M0 10 Q' + w / 2 + ' ' + (10 + sag * 2) + ' ' + w + ' 10', fill: 'none', stroke: '#b0832a', 'stroke-width': 1.4 }, svg);
    var step = 30, n = Math.floor(w / step), off = (w - n * step) / 2 + step / 2;
    for (var i = 0; i < n; i++) {
      var x = off + i * step, yy = y(x), g;
      if (i % 2 === 0) { /* a mango leaf, hanging */
        var L = 46 + (i % 4) * 5;
        g = el('g', { 'class': 'leaf', transform: 'translate(' + x.toFixed(1) + ' ' + yy.toFixed(1) + ')', style: 'animation-delay:' + (-i * .37).toFixed(2) + 's' }, svg);
        el('path', { d: 'M0 0 C9 ' + L * .25 + ' 9 ' + L * .7 + ' 0 ' + L + ' C-9 ' + L * .7 + ' -9 ' + L * .25 + ' 0 0 Z', fill: 'url(#lf)' }, g);
        el('path', { d: 'M0 2 V' + (L - 4), stroke: '#8fb56a', 'stroke-opacity': .7, 'stroke-width': .8, fill: 'none' }, g);
      } else { /* a marigold */
        g = el('g', { transform: 'translate(' + x.toFixed(1) + ' ' + (yy + 9).toFixed(1) + ')' }, svg);
        for (var k = 0; k < 10; k++) { var a = k / 10 * Math.PI * 2; el('circle', { cx: (Math.cos(a) * 6.5).toFixed(1), cy: (Math.sin(a) * 6.5).toFixed(1), r: 4.2, fill: '#e9790f' }, g); }
        el('circle', { r: 7.4, fill: 'url(#mg)' }, g);
        el('circle', { r: 2, fill: '#b2480a', 'fill-opacity': .55 }, g);
      }
    }
  }
  toranam();
  var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(toranam, 200); });

  /* a lotus in line-work that draws itself in at the end */
  (function lotus() {
    var host = document.querySelector('.kolam'); if (!host) return;
    var svg = el('svg', { viewBox: '-85 -70 170 84' }, host);
    var g = el('g', { fill: 'none', stroke: '#a3161d', 'stroke-width': 1.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    var d = '';
    [[-90, 46, 15], [-62, 50, 15], [-118, 50, 15], [-36, 40, 13], [-144, 40, 13], [-14, 30, 10], [-166, 30, 10]].forEach(function (q) {
      var a = q[0] * Math.PI / 180, L = q[1], w = q[2], ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
      var tx_ = ca * L, ty = sa * L, mx = ca * L * .5, my = sa * L * .5;
      d += 'M0 0 Q' + (mx + px * w).toFixed(1) + ' ' + (my + py * w).toFixed(1) + ' ' + tx_.toFixed(1) + ' ' + ty.toFixed(1) +
           ' Q' + (mx - px * w).toFixed(1) + ' ' + (my - py * w).toFixed(1) + ' 0 0 ';
    });
    d += 'M-70 8 Q-35 0 0 8 Q35 16 70 8 M-48 14 Q-24 9 0 14 Q24 19 48 14';
    var p = el('path', { d: d }, g);
    [[-80, -6], [80, -6], [-66, -30], [66, -30], [0, -62]].forEach(function (c) { el('circle', { cx: c[0], cy: c[1], r: 2, fill: '#b0832a', stroke: 'none' }, svg); });
    var len = p.getTotalLength ? p.getTotalLength() : 1200;
    p.style.strokeDasharray = len; p.style.strokeDashoffset = len; p.style.transition = 'stroke-dashoffset 3.4s cubic-bezier(.65,0,.35,1)';
    host.classList.add('rv'); host._draw = function () { p.style.strokeDashoffset = 0; };
  })();

  /* ---------------------------------------------------------------- talambralu */
  var cv = document.querySelector('.rice'), ctx = cv.getContext('2d'), parts = [], raf = 0, dpr = Math.min(devicePixelRatio || 1, 2);
  function size() { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
  size(); addEventListener('resize', size);
  function spawn(n, burst) {
    var W0 = innerWidth;
    for (var i = 0; i < n; i++) {
      var t = Math.random(), kind = t < .62 ? 0 : t < .85 ? 1 : 2; /* rice, pearl, petal */
      var p = burst
        ? { x: W0 / 2 + (Math.random() - .5) * 60, y: innerHeight * .42, vx: (Math.random() - .5) * 13, vy: -6 - Math.random() * 8 }
        : { x: Math.random() * W0, y: -20 - Math.random() * innerHeight * .5, vx: (Math.random() - .5) * 1.2, vy: 1.5 + Math.random() * 2.5 };
      p.k = kind; p.r = Math.random() * 6.28; p.vr = (Math.random() - .5) * .25; p.s = .8 + Math.random() * .6;
      p.c = kind === 0 ? (Math.random() < .5 ? '#e9a30f' : '#f2bd3c') : kind === 2 ? (Math.random() < .5 ? '#f0861b' : '#d8340f') : '#fffaf0';
      parts.push(p);
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy += .16; p.vx *= .99; p.vy = Math.min(p.vy, 7 + p.s * 2);
      p.x += p.vx + Math.sin((p.y + i) * .02) * .4; p.y += p.vy; p.r += p.vr;
      if (p.y > innerHeight + 30) { parts.splice(i, 1); continue; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(p.s, p.s); ctx.fillStyle = p.c;
      if (p.k === 0) { ctx.beginPath(); ctx.ellipse(0, 0, 1.6, 4, 0, 0, 6.29); ctx.fill(); }
      else if (p.k === 1) { ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, 6.29); ctx.fill(); ctx.fillStyle = 'rgba(176,131,42,.35)'; ctx.beginPath(); ctx.arc(.8, .9, 1.6, 0, 6.29); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-.9, -.9, .9, 0, 6.29); ctx.fill(); }
      else { ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 6, 0, 0, 6.29); ctx.fill(); }
      ctx.restore();
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  }
  function shower(n) { if (!reduce) spawn(n || 120, false); }
  document.querySelector('.sri').addEventListener('click', function () { shower(110); });

  /* ---------------------------------------------------------------- opening */
  var opened = false;
  function open() {
    if (opened) return; opened = true;
    if (API && gid) fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'opened', id: gid }) }).catch(function () {});
    document.body.classList.add('is-opening');
    if (!reduce) { spawn(90, true); setTimeout(function () { spawn(130, false); }, 350); }
    setTimeout(function () {
      document.body.classList.remove('is-closed'); document.body.classList.add('is-open');
      document.querySelector('.gate').setAttribute('aria-hidden', 'true');
    }, reduce ? 0 : 1700);
  }
  document.querySelector('.gate__open').addEventListener('click', open);
  document.querySelector('.gate__seal').addEventListener('click', open);

  /* ---------------------------------------------------------------- reveal + language */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (!e.isIntersecting) return; e.target.classList.add('in'); if (e.target._draw) e.target._draw(); io.unobserve(e.target); });
  }, { threshold: .15 });
  function observe(list) { Array.prototype.forEach.call(list, function (n) { io.observe(n); }); }
  ['.events .h2', '.rsvp', '.close > *'].forEach(function (s) { document.querySelectorAll(s).forEach(function (n) { n.classList.add('rv'); }); });
  observe(document.querySelectorAll('.rv'));

  var langs = document.querySelector('.langs');
  langs.querySelector('.langs__toggle').addEventListener('click', function () { langs.classList.toggle('is-open'); });
  document.addEventListener('click', function (e) { if (!langs.contains(e.target)) langs.classList.remove('is-open'); });
  document.querySelectorAll('.langs [data-lang]').forEach(function (b) {
    b.addEventListener('click', function () {
      mode = b.dataset.lang; render(); langs.classList.remove('is-open');
      try { localStorage.setItem('lang:' + (gid || '_'), mode); } catch (e) {}
    });
  });

  if (!reduce && window.Lenis && matchMedia('(pointer: fine)').matches) new window.Lenis({ lerp: .1, autoRaf: true });

  /* ---------------------------------------------------------------- go */
  load().then(function (g) {
    guest = g;
    var saved = null; try { saved = localStorage.getItem('lang:' + (gid || '_')); } catch (e) {}
    mode = MODES[params.get('lang')] ? params.get('lang') : (saved && MODES[saved] ? saved : (g && MODES[g.lang] ? g.lang : 'te-en'));
    render();
    if (params.has('open')) open(); /* handy for previews */
  });
  render(); /* paint immediately with defaults; the guest's details replace it once loaded */
})();
