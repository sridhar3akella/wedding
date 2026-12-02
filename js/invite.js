(function () {
  'use strict';

  var W = window.WED, T = window.T, G = window.gsap, ST = window.ScrollTrigger;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(pointer: fine)').matches;
  var params = new URLSearchParams(location.search);
  var gid = (params.get('g') || '').trim();
  var API = W.api[W.env];
  var guest = null, mode = 'te-en', homeMode = 'te-en', opened = false, revealed = false;
  if (G && ST) G.registerPlugin(ST); else document.documentElement.classList.add('no-gsap');
  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }

  /* ================================================================ art: paintings drop in as they're added */
  $$('img[data-fallback]').forEach(function (im) { im.addEventListener('error', function () { if (im.dataset.fallback) { var f = im.dataset.fallback; im.dataset.fallback = ''; im.src = f; } }, { once: false }); if (im.complete && !im.naturalWidth && im.dataset.fallback) { var f = im.dataset.fallback; im.dataset.fallback = ''; im.src = f; } });
  $$('img[data-optional]').forEach(function (im) {
    var host = im.closest('.wreath, .night, .ribbon');
    var ok = function () { if (host) host.classList.add('has-art'); }, bad = function () { im.remove(); if (host && host.classList.contains('ribbon')) knot(host); };
    if (im.complete) { if (im.naturalWidth) ok(); else bad(); } else { im.addEventListener('load', ok); im.addEventListener('error', bad); }
  });
  var flapImg = $('img[data-flap]'); /* until the painted backdrop arrives, the flap is plum damask */
  if (flapImg) { var noFlap = function () { $('.env__flap').classList.add('no-art'); }; if (flapImg.complete && !flapImg.naturalWidth) noFlap(); else flapImg.addEventListener('error', noFlap); }
  function knot(host) { /* a satin knot for the ribbon until the painted bow arrives */
    var k = document.createElement('span'); k.className = 'ribbon__knot'; k.innerHTML = '<i></i><i></i><b></b>'; host.appendChild(k);
  }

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
  function chars(s) { return s.split('').map(function (c) { return '<span class="ch">' + esc(c) + '</span>'; }).join(''); }

  function render() {
    var P = L()[0], two = L().length > 1;
    document.documentElement.lang = P;
    $$('[data-t]').forEach(function (el) { el.innerHTML = tx(el.dataset.t); });
    /* the blessing is the same words in every language: shown once, with its transliteration */
    $('[data-blessing]').innerHTML = '<span class="tx">' + span(P, T.blessing[P], 0) + (P !== 'en' && two ? span('en', T.blessingTr[P], 1) : '') + '</span>';
    $('[data-blessing-short]').innerHTML = span(P, T.blessing[P], 0);
    $('[data-gate-for]').innerHTML = guest ? tx('forName', nameVars()) : tx('forAll');
    $('[data-dear]').innerHTML = guest ? tx('dear', nameVars()) : tx('dearAll');
    var names = $('[data-names]');
    names.classList.toggle('names--native', P !== 'en' && !two);
    names.innerHTML = (P === 'en' || two)
      ? '<span class="n" lang="en">' + chars('Manasa') + (two ? '<span class="nat" lang="' + P + '">' + T.bride[P] + '</span>' : '') + '</span>' +
        '<span class="amp" aria-hidden="true">&amp;</span>' +
        '<span class="n" lang="en">' + chars('Sridhar') + (two ? '<span class="nat" lang="' + P + '">' + T.groom[P] + '</span>' : '') + '</span>'
      : '<span class="n" lang="' + P + '">' + T.bride[P] + '</span><span class="amp" aria-hidden="true">&amp;</span><span class="n" lang="' + P + '">' + T.groom[P] + '</span>';
    $('[data-names-sm]').innerHTML = '<span class="tx"><span class="tx__p" lang="en">Manasa &amp; Sridhar</span>' + (P !== 'en' ? span(P, T.bride[P] + ' &amp; ' + T.groom[P], 1) : '') + '</span>';
    var sign = $('[data-sign]'), latin = P === 'en' || two;
    sign.lang = latin ? 'en' : P;
    sign.innerHTML = latin ? 'Manasa &amp; Sridhar' : T.bride[P] + ' &amp; ' + T.groom[P];
    var tv = W.venues.tivoli;
    $('[data-venue-name]').innerHTML = each(function (l) { return tv[l] || tv.en; });
    var vm = $('[data-venue-map]'); vm.href = tv.map; vm.lang = P; vm.innerHTML = PIN + T.directions[P];
    tickCount(); renderDays(); renderRsvp(); renderCoin();
  }

  /* ================================================================ dates */
  function fmtDate(iso, l) {
    try { return new Intl.DateTimeFormat(l + '-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(new Date(iso + 'T12:00:00+05:30')); }
    catch (e) { return iso; }
  }
  function fmtTime(ev, l) {
    if (!ev.time) return T.timeTba[l] || T.timeTba.en;
    var f = function (t) { return new Intl.DateTimeFormat(l + '-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(ev.date + 'T' + t + ':00+05:30')); };
    return f(ev.time) + (ev.end ? ' – ' + f(ev.end) : '');
  }
  /* a live countdown, to the second */
  var cdEls = { d: $('[data-cd="d"]'), h: $('[data-cd="h"]'), m: $('[data-cd="m"]'), s: $('[data-cd="s"]') };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tickCount() {
    var ms = Math.max(0, new Date(W.muhurtham) - new Date()), sec = Math.floor(ms / 1000);
    cdEls.d.textContent = Math.floor(sec / 86400); cdEls.h.textContent = pad(Math.floor(sec % 86400 / 3600));
    cdEls.m.textContent = pad(Math.floor(sec % 3600 / 60)); cdEls.s.textContent = pad(sec % 60);
  }
  setInterval(function () { if (!document.hidden) tickCount(); }, 1000);

  /* ================================================================ the celebrations */
  var PIN = '<svg viewBox="0 0 16 16"><path d="M8 15 s5 -5.2 5 -8.6 A5 5 0 0 0 3 6.4 C3 9.8 8 15 8 15 Z"/><circle cx="8" cy="6.4" r="1.8"/></svg>';
  var CAL = '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M2 7 h12 M5.5 1.5 v3 M10.5 1.5 v3"/></svg>';
  function myEvents() { var ids = guest ? guest.events : ['wedding']; return W.events.filter(function (e) { return ids.indexOf(e.id) > -1; }); }
  function venueOf(ev) { return W.venues[ev.venue === 'home' ? (guest && guest.side === 'bride' ? 'bride' : 'groom') : ev.venue]; }

  function renderDays() {
    var byDate = {}, order = [], P = L()[0], script = P === 'hi' ? 'hi' : 'te', n = 0;
    myEvents().forEach(function (e) { if (!byDate[e.date]) { byDate[e.date] = []; order.push(e.date); } byDate[e.date].push(e); });
    $('[data-days-list]').innerHTML = order.map(function (date) {
      return '<div class="tl__day" data-rv><p class="eyebrow">' + tx(date === '2027-02-21' ? 'day2' : 'day1') + '</p>' +
        '<p class="tl__date">' + each(function (l) { return fmtDate(date, l); }) + '</p></div>' +
        byDate[date].map(function (ev) {
          var v = venueOf(ev);
          return '<div class="tl__item" data-rv>' +
            '<div class="tl__vis"><img src="assets/art/v-' + ev.id + '.webp" alt="" loading="lazy" onerror="this.outerHTML=\'<span class=&quot;tl__glyph&quot; lang=&quot;' + script + '&quot;>' + T[ev.id][script] + '</span>\'"></div>' +
            '<span class="tl__dot" aria-hidden="true"></span>' +
            '<div class="tl__txt"><h3 class="tl__name">' + tx(ev.id) + '</h3>' +
              '<p class="tl__time" lang="' + P + '">' + fmtTime(ev, P) + '</p>' +
              '<p class="tl__where">' + each(function (l) { return v[l] || v.en; }) + '</p>' +
              '<p class="tl__desc" lang="' + P + '">' + (T[ev.id + 'D'][P] || T[ev.id + 'D'].en) + '</p>' +
              '<div class="tl__acts">' + (v.map ? '<a class="pill" lang="' + P + '" href="' + v.map + '" target="_blank" rel="noopener">' + PIN + T.directions[P] + '</a>' : '') +
              '<button class="pill" lang="' + P + '" type="button" data-ics="' + ev.id + '">' + CAL + T.calendar[P] + '</button></div></div></div>';
        }).join('');
    }).join('');
    if (opened) bindReveals();
  }
  function two() { return L().length > 1; }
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
  function renderRsvp() {
    document.getElementById('rsvp').hidden = !guest;
    if (!guest) return;
    var prev = guest.rsvp || {}, P = L()[0];
    $('[data-rsvp-events]').innerHTML = myEvents().map(function (ev) {
      var ans = prev.answers && prev.answers[ev.id];
      return '<div class="rq"><span class="rq__name">' + tx(ev.id) + '</span><span class="rq__opts">' + ['yes', 'maybe', 'no'].map(function (a) {
        return '<label><input type="radio" name="ev-' + ev.id + '" value="' + a + '"' + (ans === a ? ' checked' : '') + '><span lang="' + P + '">' + T[a][P] + '</span></label>';
      }).join('') + '</span></div>';
    }).join('');
    countIn.max = guest.max || 10;
    if (prev.count) countIn.value = prev.count;
    if (prev.maybeReason) form.maybeReason.value = prev.maybeReason;
    if (prev.message) form.message.value = prev.message;
    if (prev.messageTo) form.querySelector('input[name="messageTo"][value="' + prev.messageTo + '"]').checked = true;
    form.helper.checked = !!prev.helper;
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
    form.hidden = on; done.hidden = !on;
    if (!on) return;
    var a = guest.rsvp.answers;
    $('[data-thanks]').innerHTML = tx(anyYes(a) ? 'thanks' : anyIs(a, 'maybe') ? 'thanksMaybe' : 'thanksNo');
    if (animate && G && !reduce) {
      G.fromTo('.reply__done .seal', { scale: 2.6, rotate: -26, opacity: 0 }, { scale: 1, rotate: -8, opacity: 1, duration: .5, ease: 'power4.in',
        onComplete: function () {
          G.fromTo('.reply__card', { x: -3 }, { x: 0, duration: .4, ease: 'elastic.out(1.2, .3)' });
          if (anyYes(guest.rsvp.answers)) { var r = $('.reply__done .seal').getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 60); }
        } });
      G.from('.reply__thanks, .reply__done .link', { opacity: 0, y: 12, duration: .7, delay: .55, stagger: .1, ease: 'power3.out' });
    }
  }
  $$('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () { countIn.value = Math.max(1, Math.min(+countIn.max || 10, (+countIn.value || 1) + +b.dataset.step)); });
  });
  $('[data-change]').addEventListener('click', function () { editing = true; showDone(false); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var answers = {}, missing = false;
    myEvents().forEach(function (ev) { var c = form.querySelector('input[name="ev-' + ev.id + '"]:checked'); if (c) answers[ev.id] = c.value; else missing = true; });
    if (missing) {
      form.querySelectorAll('.rq').forEach(function (r) { if (!r.querySelector(':checked')) r.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(0)' }], { duration: 340 }); });
      return;
    }
    var maybe = anyIs(answers, 'maybe');
    var payload = { action: 'rsvp', id: gid, answers: answers, count: Math.max(1, +countIn.value || 1), lang: mode,
      maybeReason: maybe ? form.maybeReason.value.trim().slice(0, 400) : '', message: form.message.value.trim().slice(0, 800),
      messageTo: form.querySelector('input[name="messageTo"]:checked').value, helper: form.helper.checked };
    var btn = form.querySelector('.btn'), err = form.querySelector('.reply__err');
    btn.disabled = true; btn.innerHTML = tx('sending'); err.hidden = true;
    send(payload).then(function () {
      guest.rsvp = { answers: answers, count: payload.count, maybeReason: payload.maybeReason, message: payload.message, messageTo: payload.messageTo, helper: payload.helper };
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
      try { localStorage.setItem('rsvp:' + gid, JSON.stringify({ answers: payload.answers, count: payload.count, maybeReason: payload.maybeReason, message: payload.message, messageTo: payload.messageTo, helper: payload.helper })); } catch (e) {}
      return new Promise(function (r) { setTimeout(r, 600); });
    }
    return post(payload).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'failed'); });
  }

  /* ================================================================ falling petals (only on moments, never idle) */
  var cv = $('.fall'), ctx = cv.getContext('2d'), parts = [], raf = 0, dpr = Math.min(devicePixelRatio || 1, 2);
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

  /* ================================================================ opening */
  function open() {
    if (opened) return; opened = true;
    if (API && gid) post({ action: 'opened', id: gid }).catch(function () {});
    if (!G || reduce) { document.body.classList.remove('is-closed'); document.body.classList.add('is-open'); return; }
    G.set('.fig--groom', { xPercent: -30, opacity: 0 }); G.set('.fig--bride', { xPercent: 30, opacity: 0 });
    G.set('.names .ch, .names--native .n', { yPercent: 110, opacity: 0 });
    var tl = G.timeline({ defaults: { ease: 'power3.inOut' } });
    tl.to('.env__pocket > *', { opacity: 0, y: 10, duration: .4, stagger: .04, ease: 'power2.in' })
      .to('.ribbon__bow, .ribbon__knot', { y: -46, scale: 1.12, rotate: -14, opacity: 0, duration: .7, ease: 'back.in(1.4)' }, '<.1')
      .to('.ribbon__band--l', { scaleX: 0, duration: .8 }, '<.25')
      .to('.ribbon__band--r', { scaleX: 0, duration: .8 }, '<')
      .to('.env__flap', { rotateX: 180, duration: 1.1, ease: 'power2.inOut' }, '-=.35')
      .set('.env__flap', { zIndex: 1 }, '-=.55')
      .to('.env__letter', { yPercent: -30, duration: 1, ease: 'power3.out' }, '-=.2')
      .add(function () { shower(80); }, '<.2')
      .to('.env__pocket', { yPercent: 105, duration: 1.1, ease: 'power3.in' }, '+=.1')
      .to('.env__flap, .env__inside', { opacity: 0, duration: .8 }, '<.2')
      .to('.env__letter', { yPercent: -10, scaleX: 1.2, scaleY: 1.4, opacity: 0, duration: 1.1, ease: 'power2.in' }, '<.2')
      .to('.cover', { opacity: 0, duration: .9, ease: 'power1.inOut', onStart: function () { document.body.classList.remove('is-closed'); } }, '-=.7')
      .add(function () { document.body.classList.add('is-open'); }, '-=.1')
      .add(intro, '-=1');
  }
  $('.cover__open').addEventListener('click', open);
  $('.ribbon').addEventListener('click', open);

  function intro() {
    var tl = G.timeline({ defaults: { ease: 'power3.out' } });
    tl.to('.fig--groom, .fig--bride', { xPercent: 0, opacity: 1, duration: 1.8, stagger: .1, ease: 'power4.out' })
      .from('.blessing, .hero .eyebrow', { opacity: 0, y: 12, duration: 1, stagger: .1 }, .2)
      .to('.names .ch, .names--native .n', { yPercent: 0, opacity: 1, duration: 1.1, stagger: .04, ease: 'power4.out' }, .35)
      .from('.names .nat', { opacity: 0, y: 10, duration: .9, stagger: .12 }, .8)
      .from('.names .amp', { scale: .4, opacity: 0, duration: 1, ease: 'back.out(1.8)' }, .7)
      .from('.date', { opacity: 0, y: 10, duration: .9 }, 1)
      .from('.coin', { rotateY: 360, duration: 1.2 }, 1.1);
    bindReveals(); scrollFx();
  }

  /* ================================================================ scroll */
  var lenis = null;
  function scrollFx() {
    if (fine && window.Lenis && !lenis) { /* smooth wheel scrolling on desktop only; phones keep their native scroll */
      lenis = new window.Lenis({ lerp: .14, wheelMultiplier: 1.05 });
      lenis.on('scroll', ST.update);
      G.ticker.add(function (t) { lenis.raf(t * 1000); }); G.ticker.lagSmoothing(0);
    }
    var hero = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .6 };
    G.to('.fig--groom', { y: 60, ease: 'none', scrollTrigger: hero });
    G.to('.fig--bride', { y: 90, ease: 'none', scrollTrigger: hero });
    G.to('.hero__text', { y: -40, ease: 'none', scrollTrigger: hero });
  }
  var revealsBound = false;
  function bindReveals() {
    if (!G || reduce) return;
    var items = $$('[data-rv]:not(.rv-bound)');
    items.forEach(function (n) { n.classList.add('rv-bound'); });
    if (!revealed) {
      G.set(items, { opacity: 0, y: 36 });
      ST.batch(items, { start: 'top 90%', once: true, onEnter: function (b) { G.to(b, { opacity: 1, y: 0, duration: 1, stagger: .1, ease: 'power3.out' }); } });
    }
    if (revealsBound) return; revealsBound = true;
    G.from('.together__frame', { opacity: 0, y: 40, scale: .96, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '.together', start: 'top 85%' } });
    G.from('.flip', { opacity: 0, y: 10, duration: .8, delay: .4, scrollTrigger: { trigger: '.together', start: 'top 85%' } });
    $$('.letter > *').forEach(function (n) { G.from(n, { opacity: 0, y: 22, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: n, start: 'top 92%' } }); });
    G.from('.wreath', { opacity: 0, scale: .92, duration: 1.3, ease: 'power3.out', scrollTrigger: { trigger: '.countdown', start: 'top 85%' } });
    G.from('.cd > div', { opacity: 0, y: 16, duration: .9, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '.cd', start: 'top 90%' } });
    G.from('.night__frame', { opacity: 0, y: 40, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '.night', start: 'top 75%' } });
    G.fromTo('.night__art', { scale: 1.08 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.night', start: 'top bottom', end: 'center center', scrub: .6 } });
    G.from('.reply__card', { opacity: 0, y: 40, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.reply', start: 'top 88%' } });
    ['.days > .h2', '.presence', '.love', '.sign'].forEach(function (s) { G.from(s, { opacity: 0, y: 20, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 92%' } }); });
  }

  /* ================================================================ the coin */
  function otherMode() { return homeMode === 'en' ? 'te-en' : 'en'; }
  function glyph(m) { var p = MODES[m][0]; return p === 'te' ? 'అ' : p === 'hi' ? 'अ' : 'A'; }
  function renderCoin() {
    var f = $('[data-coin-front]'), b = $('[data-coin-back]');
    f.textContent = glyph(homeMode); f.lang = MODES[homeMode][0];
    b.textContent = glyph(otherMode()); b.lang = MODES[otherMode()][0];
  }
  $('.coin').addEventListener('click', function () {
    var c = this, next = mode === homeMode ? otherMode() : homeMode;
    c.classList.toggle('is-flipped', next !== homeMode);
    try { localStorage.setItem('lang:' + (gid || '_'), next); } catch (e) {}
    var swap = function () {
      mode = next; revealed = true; render();
      $$('[data-rv]').forEach(function (n) { n.style.opacity = 1; n.style.transform = 'none'; });
      $$('.names .ch, .names--native .n').forEach(function (n) { n.style.opacity = 1; n.style.transform = 'none'; });
      if (ST) ST.refresh();
    };
    if (!G || reduce) { swap(); return; }
    G.to('.page', { opacity: 0, duration: .25, ease: 'power2.in', onComplete: function () { swap(); G.to('.page', { opacity: 1, duration: .45, ease: 'power2.out' }); } });
  });

  /* ================================================================ go */
  load().then(function (g) {
    guest = g;
    homeMode = g && MODES[g.lang] ? g.lang : 'te-en';
    var saved = null; try { saved = localStorage.getItem('lang:' + (gid || '_')); } catch (e) {}
    mode = MODES[params.get('lang')] ? params.get('lang') : (saved && MODES[saved] ? saved : homeMode);
    if (mode !== homeMode) $('.coin').classList.add('is-flipped');
    render();
    if (params.has('open')) open();
  });
  render();
})();
