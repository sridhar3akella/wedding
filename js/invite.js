(function () {
  'use strict';

  var W = window.WED, T = window.T, G = window.gsap, ST = window.ScrollTrigger;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var params = new URLSearchParams(location.search);
  var gid = (params.get('g') || '').trim().replace(/[^\w-]+$/, ''); /* a full stop or bracket picked up with a pasted link is not part of the code */
  var API = W.api[W.env];
  /* 2026-12-25 (Sridhar): a parents' version: ?from=manasa or ?from=sridhar (the creator adds it). That side's child and parents are named first everywhere. */
  var FROM = (/^(manasa|sridhar|both)$/i.exec(params.get('from') || '') || [''])[0].toLowerCase(), HER = FROM === 'manasa';
  /* 2026-12-28 (Sridhar: "Add the joint one"): ?from=both, the general invite from both families: both sets of parents invite, to what they hold together (not the Haldi, which each family has at home) */
  var BOTH = FROM === 'both', OPEN = W.events.filter(function (e) { return !BOTH || e.venue !== 'home'; }).map(function (e) { return e.id; });
  var NAMES = HER ? ['Manasa', 'Sridhar'] : ['Sridhar', 'Manasa'], WHOSE = HER ? ['bride', 'groom'] : ['groom', 'bride'];
  if (FROM) document.documentElement.classList.add('from-' + FROM);
  if (HER && W.trialFilm && W.herFilm) W.trialFilm = JSON.parse(W.herFilm.reduce(function (s, p) { return s.split(p[0]).join(p[1]); }, JSON.stringify(W.trialFilm))); /* her seal reads her name first */
  var guest = null, mode = 'en', homeMode = 'en', opened = false, revealed = false;
  /* 2026-12-27: has the sheet answered for this personal link? gone = it has no such code (the page then behaves as the main link). mine = the reply sent during this visit */
  var gone = false, mine = null;
  /* a personal link whose guest is not known yet (slow or failed line): it used to behave as the main link, showing every function, Haldi at home included, to someone asked to the wedding only */
  function unknown() { return !!gid && !guest && !gone; }
  var picked = null; /* the language mode chosen with the switch during this visit */
  if (G && ST) {
    G.registerPlugin(ST);
    /* animate on the GPU layer, never through layout. On laptops 'auto' (2026-12-27): the layer is given back once the movement is over. Kept for good, every card, heading and event that had risen in
       stayed a sheet of its own on the graphics chip, up to a whole screen in size, and each scroll moved them all */
    G.config({ force3D: matchMedia('(max-aspect-ratio: 1/1)').matches ? true : 'auto' });
    ST.config({ ignoreMobileResize: true }); /* phones: the address bar hiding/showing must not recalculate every trigger mid-scroll */
  } else document.documentElement.classList.add('no-gsap');
  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }

  /* ================================================================ art: paintings drop in as they're added */
  $$('img[data-optional]').forEach(function (im) {
    var host = im.closest('.wreath, .fig--venue');
    var ok = function () { if (host) host.classList.add('has-art'); }, bad = function () { im.remove(); };
    if (im.hasAttribute('data-src')) { im.addEventListener('load', ok); im.addEventListener('error', bad); return; }
    if (im.complete) { if (im.naturalWidth) ok(); else bad(); } else { im.addEventListener('load', ok); im.addEventListener('error', bad); }
  });

  /* ================================================================ text */
  var MODES = { 'te-en': ['te', 'en'], te: ['te'], 'hi-en': ['hi', 'en'], en: ['en'] };
  /* 2026-12-28 (Sridhar: "Telugu + English clickers should get English on the actual website"): their invite is in both, the website opens in English; Telugu is one tap away on the language button.
     Worked out here from the guest's language, so links already sent and guests already remembered on a phone get it too */
  function siteLang(l) { return l === 'te-en' ? 'en' : l; }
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
  /* 2026-12-25 (Sridhar: the "for you" line came a second late): a personal link carries its own name (js/create.js linkFor: n, m, f, l), so the card is written at once.
     Only the card and the Dear line use it; the looked-up guest replaces it as soon as it arrives. Older links have no name and wait as before. */
  var linkGuest = (function () {
    var n = (params.get('n') || '').trim().slice(0, 80), l = params.get('l'), lang = MODES[l] ? l : 'te-en', base = lang === 'hi-en' ? 0x900 : 0xC00, m = params.get('m') || '';
    if (!gid || !n) return null;
    m = /^([0-7][0-9a-f]|_)+$/.test(m) ? m.slice(0, 200).replace(/_|../g, function (h) { return h === '_' ? ' ' : String.fromCharCode(base + parseInt(h, 16)); }) : '';
    return { name: n, native: m, family: params.get('f') === '1', lang: lang };
  })();
  function named() { return guest || linkGuest; }
  /* a name typed into the sheet as "Ravi garu & family" or "రవి గారు" must not be greeted "& family & family" or "గారు గారికి" (the Telugu lines add గారు themselves) */
  var AND_FAMILY = /\s*(&|\+|\band\b)\s*family\s*$/i;
  /* 2026-12-29: a name that itself ends in "family" ("Shyamala Family", with & Family ticked too) was greeted "Shyamala Family & family". The same rule as the PDF and the message (who() in js/share.js) */
  var SAYS_FAMILY = /\s*(?:\bfamily|కుటుంబం|परिवार)\s*$/i;
  function isFam(g) { /* in the language showing */
    if (!g) return false;
    var l = L()[0], says = SAYS_FAMILY.test(spelt(g, l).replace(AND_FAMILY, ''));
    return l === 'en' ? !says && (g.family === true || g.family === 'yes' || AND_FAMILY.test(g.name)) : says || g.family === true || g.family === 'yes' || AND_FAMILY.test(g.name);
  }
  function spelt(g, l) { return String((g.native && SCRIPT[l] && SCRIPT[l].test(g.native) ? g.native : g.name) || ''); }
  function nameIn(l) { /* use the native spelling only when it is written in this language's script */
    var g = named(); if (!g) return '';
    var n = spelt(g, l);
    n = n.replace(AND_FAMILY, '') || n;
    if (l !== 'en') n = n.replace(SAYS_FAMILY, '') || n;
    if (l === 'te') n = n.replace(/\s+(గారు|garu)\.?\s*$/i, '') || n;
    return esc(n);
  }
  function nameVars() { return { en: { name: nameIn('en') }, te: { name: nameIn('te') }, hi: { name: nameIn('hi') } }; }
  function chars(s) { return s.split('').map(function (c) { return '<span class="ch">' + esc(c) + '</span>'; }).join(''); }

  /* 2026-12-22: the last section: Registry, Photos and (2026-12-25) Us, one card at a time. The slider follows the finger (swipe the card) or a tap on either name. */
  var keepAt = 0;
  function keepLinks() {
    var w = window.WED || {}, reg = $('[data-registry-link]'), pic = $('[data-photos-link]');
    if (w.registry) reg.href = w.registry;
    reg.hidden = !w.registry; $('[data-registry-soon]').hidden = !!w.registry;
    if (w.photos) pic.href = w.photos;
  }
  (function keepsake() {
    var w = window.WED || {}, box = $('[data-keep]'), sw = $('[data-keep-switch]'), sec = $('#photos');
    if (!w.photos) { $('[data-keep-tab="photos"]').remove(); $('[data-keep-panel="photos"]').remove(); }
    var lead = $('[data-keep-tab="' + w.keepFirst + '"]');
    if (lead) { sw.insertBefore(lead, $('[data-keep-tab]')); box.insertBefore($('[data-keep-panel="' + w.keepFirst + '"]'), box.firstElementChild); }
    var tabs = $$('[data-keep-tab]'), panels = $$('[data-keep-panel]'), last = tabs.length - 1;
    sw.style.setProperty('--n', tabs.length);
    function clamp(k) { return Math.min(last, Math.max(0, k)); }
    /* 2026-12-23 (Sridhar: it opened on Photos on his phone): the cards are moved by this script, not by a scrolling box, so no browser can restore or re-snap them to the second card.
       spring = a tap or arrow key; a finger drag stays glued to the finger. */
    function show(k, spring) { sw.classList.toggle('is-spring', !!spring); box.classList.toggle('is-spring', !!spring); box.style.setProperty('--k', k); sw.style.setProperty('--k', k); }
    /* the tab's drawing drops onto its card: one copy of the bookmark, moved by transform only, then the real one takes its place */
    var flying = null;
    function land() { if (!flying) return; flying.copy.remove(); flying.mark.classList.remove('is-away'); flying = null; }
    function fly(i) {
      var ico = tabs[i].querySelector('svg'), mark = panels[i].querySelector('.photos__ico');
      land();
      if (reduce || !ico || !mark || !mark.animate) return;
      var a = ico.getBoundingClientRect(), m = mark.getBoundingClientRect(), p = panels[i].getBoundingClientRect();
      if (!a.width || !a.height) return;
      var left = box.getBoundingClientRect().left + (m.left - p.left), copy = mark.cloneNode(true); /* where the card will come to rest */
      copy.classList.add('is-flying'); copy.style.left = (left + scrollX) + 'px'; copy.style.top = (m.top + scrollY) + 'px';
      document.body.appendChild(copy); mark.classList.add('is-away'); flying = { copy: copy, mark: mark };
      var k = a.width / m.width, go = copy.animate([{ transform: 'translate(' + (a.left - left) + 'px,' + (a.top - m.top) + 'px) scale(' + k + ')' }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.3, .7, .2, 1)', fill: 'both' });
      go.onfinish = function () { if (flying && flying.copy === copy) land(); };
    }
    function pick(i, spring) {
      if (spring && i !== keepAt) fly(i); else if (i !== keepAt) land();
      keepAt = i; show(i, spring);
      tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); t.tabIndex = k === i ? 0 : -1; });
      panels.forEach(function (p, k) { p.classList.toggle('is-on', k === i); p.inert = k !== i; });
    }
    tabs.forEach(function (b) {
      b.addEventListener('click', function () { pick($$('[data-keep-tab]').indexOf(b), true); });
      b.addEventListener('keydown', function (e) { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); var i = (keepAt + (e.key === 'ArrowRight' ? 1 : last)) % tabs.length; pick(i, true); $$('[data-keep-tab]')[i].focus(); });
    });
    var x0 = null, y0 = 0, dx = 0, drag = false, dragged = false;
    box.addEventListener('pointerdown', function (e) { if (e.button) return; x0 = e.clientX; y0 = e.clientY; dx = 0; drag = dragged = false; });
    box.addEventListener('pointermove', function (e) {
      if (x0 === null) return;
      dx = e.clientX - x0;
      if (!drag) { if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - y0) * 1.5) return; drag = dragged = true; box.setPointerCapture(e.pointerId); }
      show(clamp(keepAt - dx / box.clientWidth));
    });
    function end(e) { if (x0 === null) return; x0 = null; if (!drag) return; drag = false; var go = e.type === 'pointerup' && Math.abs(dx) > 48; pick(clamp(keepAt + (go ? (dx < 0 ? 1 : -1) : 0)), true); }
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('dragstart', function (e) { e.preventDefault(); });
    box.addEventListener('click', function (e) { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true); /* a swipe that starts on a button must not open it */
    /* every fresh look starts on the first card, once the section is out of sight. Not on coming back from a link (2026-12-31): the card stays the one they left */
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { if (!es[es.length - 1].isIntersecting) pick(0); }).observe(sec);
    pick(0);
  })();

  /* 2026-12-27 (Sridhar: swiping was not obvious and not smooth, the pictures cropped): the Us card. All pictures are one square size. The row is an ordinary sideways
     scroller, so the finger gets the phone's own momentum and snap; arrows and dots sit under it. */
  (function ours() {
    var box = $('.ours'), win = $('.ours__win'), slides = $$('.ours__s'), dotBox = $('.ours__dots'), arrows = $$('[data-ours-step]'), at = 0, ticking = false;
    if (slides.length < 2) return;
    box.classList.add('is-many');
    var last = slides.length - 1;
    var dots = slides.map(function (s, i) {
      var d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', 'Picture ' + (i + 1) + ' of ' + slides.length);
      d.addEventListener('click', function () { go(i); }); dotBox.appendChild(d); return d;
    });
    /* where the row comes to rest for each picture */
    function stops() { return slides.map(function (s) { return s.offsetLeft - slides[0].offsetLeft; }); }
    function sync() {
      ticking = false;
      if (!win.clientWidth) return;
      var p = stops(), x = win.scrollLeft;
      at = 0; p.forEach(function (v, k) { if (Math.abs(v - x) < Math.abs(p[at] - x)) at = k; });
      dots.forEach(function (d, k) { d.setAttribute('aria-current', k === at ? 'true' : 'false'); });
      arrows.forEach(function (a) { a.disabled = +a.dataset.oursStep < 0 ? at === 0 : at === last; });
    }
    function go(i) { win.scrollTo({ left: stops()[i], behavior: reduce ? 'auto' : 'smooth' }); }
    win.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(sync); } }, { passive: true });
    arrows.forEach(function (a) { a.addEventListener('click', function () { go(Math.min(last, Math.max(0, at + +a.dataset.oursStep))); }); });
    win.addEventListener('click', function () { go((at + 1) % slides.length); });
    box.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); /* a swipe here is the pictures', not the tabs' behind them */
    addEventListener('resize', sync);
    /* every fresh look starts on the first picture */
    function first() { win.scrollLeft = 0; sync(); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { if (!es[es.length - 1].isIntersecting) first(); }).observe($('#photos'));
    first();
  })();

  function render() {
    var P = L()[0], two = L().length > 1;
    document.documentElement.lang = P;
    $$('[data-t]').forEach(function (el) { el.innerHTML = tx(el.dataset.t); });
    $('.skip').setAttribute('aria-label', T.skip[P]);
    keepLinks();
    /* the blessing is the same words in every language: shown once, with its transliteration */
    $('[data-blessing]').innerHTML = '<span class="tx">' + span(P, T.blessing[P], 0) + '</span>';
    var fam = isFam(named()), who = named();
    $('[data-gate-for]').innerHTML = who ? tx(fam ? 'forFamily' : 'forName', nameVars()) : tx('forAll');
    writeWords(fam); /* the 3D test link's own invitation line */
    $('[data-dear-host]').innerHTML = who ? tx(fam ? 'dearFam' : 'dear', nameVars()) : tx('dearAll'); $('[data-dear-host]').classList.toggle('dear--all', !who);
    /* 2026-12-25 (Sridhar: "A and B combined"): the titles before the parents' names are set small, the names stay readable */
    function hon(html) { return html.replace(/(Sri|Smt|శ్రీమతి|శ్రీ|श्रीमती|श्री) /g, '<span class="hon">$1</span> '); }
    {
      var first = hon(tx(WHOSE[0] === 'bride' ? 'hostBride' : 'hostGroom')), second = hon(tx(WHOSE[1] === 'bride' ? 'hostBride' : 'hostGroom'));
      $('[data-host-hosts]').innerHTML = first + (BOTH ? '<span class="host__and">' + tx('hostAnd') + '</span>' + second : '');
      $('[data-host-inv]').innerHTML = tx(BOTH ? 'hostInviteBoth' : WHOSE[0] === 'bride' ? 'hostInviteBride' : 'hostInviteGroom');
      $('[data-host-par]').innerHTML = second; $('[data-host-par]').hidden = BOTH;
      /* the parents of this side lead, as the ones inviting; the other child's parents stay small beneath them */
      var when = T.when[P].split('\u00b7'), day = $('[data-host-day]'), city = $('[data-host-city]');
      day.textContent = when[0].trim(); city.textContent = (when[1] || '').trim(); day.lang = city.lang = P;
      var latin = P === 'en' || two;
      $$('[data-host-name]').forEach(function (el, i) { el.innerHTML = '<span class="tx"><span class="tx__p" lang="' + (latin ? 'en' : P) + '">' + (latin ? NAMES[i] : T[WHOSE[i]][P]) + '</span></span>';
        el.setAttribute('data-te', !latin && P === 'te' ? WHOSE[i] : ''); }); /* Telugu letters sit unevenly in their lines: css/style.css evens the space round the ampersand */
      ['before', 'rel'].forEach(function (at) {
        var el = $('[data-host-' + at + ']'), use = !BOTH && (at === 'before') === (P === 'en');
        el.hidden = !use; el.innerHTML = use ? tx(WHOSE[1] === 'bride' ? 'hostDaughter' : 'hostSon') : '';
      });
      if (FROM) {
        $$('.land__n').forEach(function (el, i) { el.textContent = NAMES[i]; });
        document.title = NAMES.join(' & ') + ' · 20–21 February 2027';
      }
    }
    var names = $('[data-names]');
    names.classList.toggle('names--native', P !== 'en' && !two);
    names.innerHTML = (P === 'en' || two)
      ? '<span class="n" lang="en">' + chars(NAMES[0]) + '</span>' +
        '<span class="amp" aria-hidden="true"><img class=\"rings\" src=\"assets/art/amp-c.svg\" alt=\"\" aria-hidden=\"true\"></span>' +
        '<span class="n" lang="en">' + chars(NAMES[1]) + '</span>' +
        /* 2026-12-15 (Sridhar): the names in the chosen script were wedged under each English name; now one quiet line under both */
        (two ? '<span class="nat nat--line" lang="' + P + '">' + T[WHOSE[0]][P] + '<span class="nat__sep" aria-hidden="true"></span>' + T[WHOSE[1]][P] + '</span>' : '')
      : '<span class="n" lang="' + P + '">' + T[WHOSE[0]][P] + '</span><span class="amp" aria-hidden="true"><img class=\"rings\" src=\"assets/art/amp-c.svg\" alt=\"\" aria-hidden=\"true\"></span><span class="n" lang="' + P + '">' + T[WHOSE[1]][P] + '</span>';
    var sign = $('[data-sign]'), latin = P === 'en' || two;
    sign.lang = latin ? 'en' : P;
    sign.innerHTML = latin ? NAMES[0] + ' <img class="rings" src="assets/art/amp-c.svg" alt="" aria-hidden="true"> ' + NAMES[1] : T[WHOSE[0]][P] + ' &amp; ' + T[WHOSE[1]][P];
    var tv = W.venues.tivoli, here = myEvents().filter(function (e) { return e.venue === 'tivoli'; });
    $$('[data-venue-bit]').forEach(function (n) { n.hidden = !here.length; });
    var vm = $('[data-venue-map]'); vm.href = tv.map; vm.lang = P; vm.innerHTML = PIN + T.directions[P];
    tickCount(); renderDays(); renderExtras(); renderRsvp(); renderLang(); balanceSpacing(); fitLines();
  }

  /* 2026-12-25 (Sridhar's mother's phone showed "Avighnamast"): a narrow screen (Display Zoom) or large system text pushed the one-line words off the edge, and that made the
     whole page wider than the phone, so it sat zoomed out and slid sideways. These lines shrink until they fit. Measured as drawn, so Android's text scaling is covered too. */
  function noTween(el) { el.style.transition = 'none'; $$('*', el).forEach(function (c) { c.style.transition = 'none'; }); }
  function fitLines() {
    var room = document.documentElement.clientWidth - 32;
    $$('.hero .blessing .tx__p, .hero .names .n, .names-sm .tx__p, .sign').forEach(function (el) {
      noTween(el); /* with Reduce Motion every property has a tiny transition, and the new size would not be there to measure */
      el.style.fontSize = '';
      var base = parseFloat(getComputedStyle(el).fontSize), f = 1, r = document.createRange(), w, i;
      r.selectNodeContents(el);
      for (i = 0; i < 3; i++) {
        w = r.getBoundingClientRect().width;
        if (w <= room + .5) break;
        f *= room / w * .99; el.style.fontSize = (base * f).toFixed(2) + 'px';
      }
      el.dataset.fit = el.style.fontSize; /* levelTwin() starts from this size every time */
    });
    var amp = $('.hero .names .amp'); if (amp) amp.style.width = '';
    levelTwin();
  }
  addEventListener('resize', fitLines);
  if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(fitLines); if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fitLines); }

  /* ================================================================ dates */
  function fmtDate(iso, l) {
    try { return new Intl.DateTimeFormat(l + '-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(new Date(iso + 'T12:00:00+05:30')); }
    catch (e) { return iso; }
  }
  function fmtTime(ev, l) {
    var s = ev.time ? eventWhen(ev, l) : (ev.part ? eventWhen(ev, l) + '<span class="tl__sep"> · </span>' : '') + (T.timeTba[l] || T.timeTba.en).replace(/^time to follow$/, 'time\u00a0to\u00a0follow'); /* the part of the day stays beside the time (Sridhar, 2026-12-25) */
    return s.replace(/(\d) /g, '$1\u00a0').replace(/ · /g, '\u00a0· '); /* a narrow column never leaves "pm" or గంటలకు alone on a line */
  }
  /* a live countdown, to the second */
  var cdEls = { d: $('[data-cd="d"]'), h: $('[data-cd="h"]'), m: $('[data-cd="m"]'), s: $('[data-cd="s"]') };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tickCount() {
    var ms = Math.max(0, new Date(W.muhurtham) - new Date()), sec = Math.floor(ms / 1000);
    setCd('d', String(Math.floor(sec / 86400))); setCd('h', pad(Math.floor(sec % 86400 / 3600)));
    setCd('m', pad(Math.floor(sec % 3600 / 60))); setCd('s', pad(sec % 60));
    $('.countdown').hidden = !ms || istToday() > '2027-02-21'; /* from the muhurtham on there is nothing to count: no row of noughts for guests who come back for the photos */
    ['d', 'h', 'm', 's'].forEach(function (k) { /* 2026-12-27: "1 day", not "1 days" */
      var key = { d: 'days', h: 'hours', m: 'mins', s: 'secs' }[k] + (+cdEls[k].textContent === 1 ? '1' : ''), lb = cdEls[k].nextElementSibling;
      if (lb.dataset.t !== key) { lb.dataset.t = key; lb.innerHTML = tx(key); }
    });
    var day = istToday();
    if (shownDay && day !== shownDay) { renderExtras(); renderDays(); } /* a page left open overnight: the Today card must not still be yesterday's */
    shownDay = day;
  }
  var shownDay = '';
  function setCd(k, v) {
    var el = cdEls[k], was = el.textContent; if (was === v) return;
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', String(+v)); /* read out as one number, not figure by figure */
    if (was.length !== v.length || !el.firstElementChild) { el.innerHTML = v.split('').map(function (c) { return '<i>' + c + '</i>'; }).join(''); return; }
    v.split('').forEach(function (c, n) { if (was[n] === c) return; var i = document.createElement('i'); i.textContent = c; if (!reduce) i.className = 'is-tick'; el.replaceChild(i, el.children[n]); });
  }
  setInterval(function () { if (!document.hidden) tickCount(); }, 1000);

  /* ================================================================ the celebrations */
  var PIN = '<svg viewBox="0 0 16 16"><path d="M8 15 s5 -5.2 5 -8.6 A5 5 0 0 0 3 6.4 C3 9.8 8 15 8 15 Z"/><circle cx="8" cy="6.4" r="1.8"/></svg>';
  var CAL = '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M2 7 h12 M5.5 1.5 v3 M10.5 1.5 v3"/></svg>';
  function myEvents() { var ids = guest ? guest.events : unknown() ? ['wedding'] : OPEN; return W.events.filter(function (e) { return ids.indexOf(e.id) > -1; }); }
  function venueOf(ev) { /* the Haldi is at each family's home: a guest sees their side's, everyone else sees both */
    return W.venues[ev.venue === 'home' ? (guest && guest.side === 'bride' ? 'bride' : guest && guest.side === 'groom' ? 'groom' : FROM && !BOTH ? WHOSE[0] : 'homes') : ev.venue]; }

  function whereLine(v, P) { /* the venue, with its map pin held to the last word so the pin never sits on a line by itself */
    return '<p class="tl__where">' + (v.map ? '<a class="tl__loc" href="' + v.map + '" target="_blank" rel="noopener" aria-label="' + T.directions[P] + '">' : '') +
      each(function (l) { var s = v[l] || v.en; if (!v.map) return s; var i = s.lastIndexOf(' ') + 1; return s.slice(0, i) + '<span class="tl__nb">' + s.slice(i) + '<span class="tl__pin">' + PIN + '</span></span>'; }) +
      (v.map ? '</a>' : '') + '</p>';
  }
  function renderDays() {
    var byDate = {}, order = [], P = L()[0], script = P === 'hi' ? 'hi' : 'te';
    myEvents().forEach(function (e) { if (!byDate[e.date]) { byDate[e.date] = []; order.push(e.date); } byDate[e.date].push(e); });
    $('[data-days-list]').innerHTML = order.map(function (date) {
      return '<div class="tl__grp"><div class="tl__day" data-rv><p class="eyebrow">' + tx(date === '2027-02-21' ? 'day2' : 'day1') + '</p>' +
        '<p class="tl__date">' + each(function (l) { return fmtDate(date, l); }) + '</p><span class="tl__orn" aria-hidden="true"></span></div><div class="tl__evs">' +
        byDate[date].map(function (ev) {
          var v = venueOf(ev), many = myEvents().length > 1; /* one 'save every date' button instead of one per event */
          if (ev.id === 'wedding') return '<div class="tl__item tl__item--star" data-ev="' + ev.id + '" data-rv><span class="tl__dot" aria-hidden="true"></span><div class="tl__star">' +
            '<p class="tl__badge" lang="' + P + '">' + T.star[P] + '</p>' +
            '<div class="tl__vis"><img data-src="assets/art/v-wedding.webp" alt="" width="720" height="429"></div>' +
            '<h3 class="tl__name">' + tx(ev.id) + '</h3>' +
            '<p class="tl__time" lang="' + P + '">' + fmtTime(ev, P) + '</p>' +
            whereLine(v, P) +
            '<p class="tl__desc" lang="' + P + '">' + (T.weddingD[P] || T.weddingD.en) + '</p>' +
            (many ? '' : '<div class="tl__acts">') + (many ? '' : '<button class="pill" lang="' + P + '" type="button" data-ics="wedding">' + CAL + T.calendar[P] + '</button></div>') + '</div></div>';
          return '<div class="tl__item" data-ev="' + ev.id + '" data-rv>' +
            '<div class="tl__vis"><img data-src="assets/art/v-' + ev.id + '.webp" alt="" width="720" height="' + ({ puja: 659, sangeet: 494, haldi: 472 }[ev.id] || 480) + '" onerror="this.outerHTML=\'<span class=&quot;tl__glyph&quot; lang=&quot;' + script + '&quot;>' + T[ev.id][script] + '</span>\'"></div>' +
            '<span class="tl__dot" aria-hidden="true"></span>' +
            '<div class="tl__txt"><h3 class="tl__name">' + tx(ev.id) + '</h3>' +
              '<p class="tl__time" lang="' + P + '">' + fmtTime(ev, P) + '</p>' +
              whereLine(v, P) +
              '<p class="tl__desc" lang="' + P + '">' + (T[ev.id + 'D'][P] || T[ev.id + 'D'].en) + '</p>' +
              (many ? '' : '<div class="tl__acts">') + (many ? '' : '<button class="pill" lang="' + P + '" type="button" data-ics="' + ev.id + '">' + CAL + T.calendar[P] + '</button></div>') + '</div></div>';
        }).join('') + '</div></div>';
    }).join('') + (myEvents().length > 1 ? '<div class="tl__all" data-rv><button class="pill pill--gold" lang="' + P + '" type="button" data-ics="all">' + CAL + T.calAll[P] + '</button></div>' : '');
    railFx(); if (awake) wake();
    if (opened) bindReveals();
  }

  /* ================================================================ 2026-12-21: engagement strip, wedding-day mode, getting there */
  function istToday() { /* today's date in India, or ?day=YYYY-MM-DD to preview */
    var q = /[?&]day=(\d{4}-\d{2}-\d{2})/.exec(location.search); if (q) return q[1];
    return new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  }
  function over() { return istToday() > '2027-02-21'; }
  function renderExtras() {
    var P = L()[0], vm = W.venues.tivoli.map;
    $('#rsvp').hidden = $('.nudge').hidden = over(); /* guests coming back for the photos are not asked whether they will come */
    var st = $('[data-story]'), pics = (W.story || []).filter(function (p) { return p.src; }).slice(0, 4); /* no frames until real photos are set: the section stays hidden */
    if (st) {
      $('.story').hidden = !pics.length;
      if (!st.dataset.built) {
        st.dataset.built = '1';
        st.innerHTML = pics.map(function (p) {
          return '<figure class="story__s">' + (p.src ? '<img src="' + esc(p.src) + '" alt="' + esc(p.alt || '') + '" loading="lazy" decoding="async">'
            : '<div class="story__ph" role="img" aria-label="' + esc(p.alt || '') + '"><img class="rings" src="assets/art/kalash.svg" alt="" aria-hidden="true"><p data-t="storySoon"></p></div>') + '</figure>';
        }).join('');
        $('[data-story-dots]').innerHTML = pics.map(function (_, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('');
        st.addEventListener('scroll', function () {
          var i = Math.round(st.scrollLeft / (st.scrollWidth / pics.length));
          $$('[data-story-dots] i').forEach(function (d, k) { d.classList.toggle('on', k === i); });
        }, { passive: true });
      }
    }
    var sec = $('[data-today]'), day = istToday(), evs = myEvents().filter(function (e) { return e.date === day; });
    document.documentElement.classList.toggle('is-day', !!evs.length);
    if (!sec) return;
    sec.hidden = !evs.length; if (!evs.length) return;
    $('[data-today-h]').innerHTML = tx(day === '2027-02-21' ? 'todayWed' : 'todayEve');
    $('[data-today-evs]').innerHTML = evs.map(function (ev) {
      var v = venueOf(ev);
      return '<div class="today__ev"><h3>' + tx(ev.id) + '</h3><p class="today__t" lang="' + P + '">' + fmtTime(ev, P) + '</p>' + /* no time yet: "time to follow" as below, not "on the day" on the day itself */
        '<p class="today__w">' + each(function (l) { return v[l] || v.en; }) + '</p></div>';
    }).join('');
    var m = $('[data-today-map]'); m.href = vm; m.lang = P; m.innerHTML = T.directions[P];
    m.hidden = $('.today__how').hidden = !evs.some(function (e) { return e.venue === 'tivoli'; }); /* a guest asked only to the Haldi at home must not be sent to Tivoli */
  }
  document.addEventListener('click', function (e) { /* the Today card's link opens the folded note */
    var h = e.target.closest('[data-how]'); if (h) { var d = $('#how'); if (d) d.open = true; }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ics]'); if (!b) return;
    var all = b.dataset.ics === 'all' || b.dataset.ics === 'rsvp', stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    /* 'rsvp' = after replying: only the events they said yes or maybe to */
    var ans = b.dataset.ics === 'rsvp' ? (rg().rsvp && rg().rsvp.answers) || {} : null;
    var evs = all ? myEvents().filter(function (x) { return !ans || ans[x.id] === 'yes' || ans[x.id] === 'maybe'; }) : W.events.filter(function (x) { return x.id === b.dataset.ics; });
    var vevent = function (ev) {
      var v = venueOf(ev), d = ev.date.replace(/-/g, '');
      var utc = function (t) { return new Date(ev.date + 'T' + t + ':00+05:30').toISOString().replace(/[-:]|\.000/g, ''); }; /* in UTC, so every calendar places it right */
      var hourOn = function () { return new Date(Date.parse(ev.date + 'T' + ev.time + ':00+05:30') + 3600e3).toISOString().replace(/[-:]|\.000/g, ''); }; /* no end time set: an hour, not an event of no length */
      var when = ev.time
        ? 'DTSTART:' + utc(ev.time) + '\r\nDTEND:' + (ev.end ? utc(ev.end) : hourOn())
        : 'DTSTART;VALUE=DATE:' + d + '\r\nDTEND;VALUE=DATE:' + String(+d + 1);
      return ['BEGIN:VEVENT', 'UID:' + ev.id + '-2027@manasa-sridhar', 'DTSTAMP:' + stamp, when,
        'SUMMARY:' + T[ev.id].en + ' · ' + NAMES.join(' & '), 'LOCATION:' + v.en.replace(/,/g, '\\,'), 'DESCRIPTION:' + location.href + (v.map ? '\\n' + v.map : ''), 'END:VEVENT'].join('\r\n');
    };
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//manasa-sridhar//invite//EN'].concat(evs.map(vevent), ['END:VCALENDAR']).join('\r\n') + '\r\n';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); /* a name to read, as for the invites (Sridhar, 2026-12-28): "Haldi at Manasa & Sridhar's Wedding.ics" */
    a.download = (all || evs[0].id === 'wedding' ? '' : T[evs[0].id].en + ' at ') + NAMES.join(' & ') + "'s Wedding.ics";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });

  /* ================================================================ the painting ↔ the real us */
  var together = $('.together'), vid = $('.together__vid'), flip = $('.flip'), vidVisible = true;
  /* until the first tap the switch shows what it does, each time it comes into view (Sridhar, 2027-01-01) */
  new IntersectionObserver(function (es) { together.classList.toggle('go', es[es.length - 1].isIntersecting && !together.classList.contains('touched')); }, { threshold: 1 }).observe(flip);
  flip.addEventListener('click', function () {
    together.classList.add('touched'); together.classList.remove('go');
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
  /* leaving the browser pauses the clip, and nothing above fires on the way back */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && vidVisible && together.classList.contains('is-real')) vid.play().catch(function () {});
  });

  /* ================================================================ rsvp */
  var form = $('.reply__form'), done = $('.reply__done'), countIn = document.getElementById('rs-count'), editing = false;
  /* someone on the main link (no personal invite) can still reply: they just tell us their name */
  var openGuest = { open: true, events: OPEN, max: 10, rsvp: null };
  try { var os = localStorage.getItem('rsvp:_open'); if (os) openGuest.rsvp = JSON.parse(os); } catch (e) {}
  var unsure = { events: ['wedding'], max: 10, rsvp: null }; /* a personal link still waiting for its guest, see unknown() */
  function rg() { return guest || (unknown() ? unsure : openGuest); }
  /* what the guest has touched and not yet sent: a lookup that lands late (or a language switch) must not take it back */
  var dirty = {};
  var handled = false; /* they have touched the form since the last send: an unsent reply is theirs to send, not ours */
  function touch(e) { if (e.target.name) { dirty[e.target.name] = 1; handled = true; var m = form.querySelector('.reply__miss'); if (m) m.hidden = true; } }
  form.addEventListener('input', touch); form.addEventListener('change', touch);
  function touched() { return Object.keys(dirty).length > 0; }
  /* invited to something they have not answered for (added since they replied): ask again */
  function answeredAll(a) { return !!a && myEvents().every(function (e) { return a[e.id]; }); }
  function renderRsvp() {
    var g = rg(), prev = g.rsvp || {}, P = L()[0];
    var chosen = {};
    $$('.rq input:checked').forEach(function (i) { chosen[i.name.slice(3)] = i.value; });
    $('[data-open-only]').hidden = !!guest || (unknown() && !!linkGuest); /* their link already says who they are */
    $('[data-rsvp-events]').innerHTML = myEvents().map(function (ev) {
      var ans = dirty['ev-' + ev.id] ? chosen[ev.id] : prev.answers && prev.answers[ev.id];
      var when = new Intl.DateTimeFormat(P + '-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(ev.date + 'T12:00:00+05:30')); /* no part of the day here: the invite above carries it (Sridhar, 2026-12-25) */
      return '<div class="rq"><span class="rq__name">' + tx(ev.id) + '<span class="rq__when" lang="' + P + '">' + when + '</span></span><span class="rq__opts">' + ['yes', 'maybe', 'no'].map(function (a) {
        return '<label><input type="radio" name="ev-' + ev.id + '" value="' + a + '"' + (ans === a ? ' checked' : '') + '><span lang="' + P + '">' + T[a][P] + '</span></label>';
      }).join('') + '</span></div>';
    }).join('');
    countIn.max = g.max || 10;
    if (!dirty.gname && !guest && prev.name) form.gname.value = prev.name;
    if (!dirty.count) countIn.value = prev.count || 1;
    clampCount();
    if (!dirty.maybeReason) form.maybeReason.value = prev.maybeReason || '';
    if (!dirty.message) form.message.value = prev.message || '';
    if (!dirty.messageTo) form.querySelector('input[name="messageTo"][value="' + (prev.messageTo === 'families' ? 'families' : 'couple') + '"]').checked = true;
    if (!dirty.helper) form.helper.checked = !!prev.helper;
    syncCount();
    form.message.placeholder = T.msgPh[P]; $$('.field textarea').forEach(grow);
    syncMaybe();
    showDone(answeredAll(prev.answers) && !editing && !touched(), false);
  }
  /* older browsers: the message box grows with its words (newer ones do it in css, field-sizing) */
  function grow(t) { if (window.CSS && CSS.supports && CSS.supports('field-sizing', 'content')) return; t.style.height = 'auto'; if (t.scrollHeight) t.style.height = Math.min(innerHeight * .6, t.scrollHeight + 2) + 'px'; }
  form.addEventListener('input', function (e) { if (e.target.tagName === 'TEXTAREA') grow(e.target); });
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
  form.addEventListener('change', function (e) { if (e.target.name && e.target.name.indexOf('ev-') === 0) { syncMaybe(); syncCount(); } });
  /* no head count to ask of someone who has said No to everything; the − and + fade at the ends, where a tap would do nothing */
  var steps = $$('[data-step]');
  function syncCount() {
    var said = $$('.rq input:checked');
    countIn.closest('.field').hidden = said.length === myEvents().length && said.every(function (i) { return i.value === 'no'; });
    steps.forEach(function (b) { b.disabled = +b.dataset.step < 0 ? +countIn.value <= 1 : +countIn.value >= (+countIn.max || 10); });
  }
  form.helper.addEventListener('change', function () {
    if (form.helper.checked && G && !reduce) {
      G.fromTo('.crew__card', { scale: .97 }, { scale: 1, duration: .6, ease: 'elastic.out(1.1, .4)' });
      var r = form.querySelector('.crew__btn').getBoundingClientRect(); burst(r.left + r.width / 2, r.top, 26);
    }
  });
  /* 2026-12-31 (Sridhar): a link that has its reply keeps the section small for whoever opens it next: what was answered, and a way to change it.
     A link is all we know of who is looking, so the words suit the same person and a relative alike. The thank-you stays for the visit that sent it */
  var justSent = false, againBox = form.querySelector('.reply__again'), replyCard = $('.reply__card');
  function summary() {
    var r = rg().rsvp, P = L()[0];
    $('[data-sum]').innerHTML = '<p class="reply__in">' + tx('replyIn') + '</p><ul>' + myEvents().map(function (ev) {
      return '<li>' + tx(ev.id) + '<b lang="' + P + '">' + T[r.answers[ev.id]][P] + '</b></li>';
    }).join('') + '</ul>' + (anyYes(r.answers) ? '<p class="reply__n" lang="' + P + '">' + T.coming[P].replace('{n}', r.count || 1) + '</p>' : '');
  }
  function showDone(on, animate) {
    if (window.T) setTimeout(renderNudge, 0);
    var slim = on && !justSent && !animate, was = form.hidden + ' ' + replyCard.classList.contains('is-slim');
    form.hidden = on; done.hidden = !on; replyCard.classList.toggle('is-slim', slim); replyCard.classList.toggle('is-done', on);
    againBox.hidden = !editing;
    if (was !== on + ' ' + slim && ST && opened) ST.refresh(); /* the page is now much shorter or longer: what rises below the card has moved */
    if (!on) return;
    summary(); /* what was sent is read back, right after sending and on later visits */
    if (slim) return;
    /* just sent: the long form has become a short card far above where the guest tapped Send. Bring the thank-you to them */
    if (animate) done.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    var a = rg().rsvp.answers;
    $('[data-thanks]').innerHTML = tx(anyYes(a) ? 'thanks' : anyIs(a, 'maybe') ? 'thanksMaybe' : 'thanksNo');
    $('[data-done-cal]').hidden = !(anyYes(a) || anyIs(a, 'maybe')); /* the calendar file is offered once they are coming (or might be) */
    $('[data-done-cal]').innerHTML = '<button class="pill pill--gold" lang="' + L()[0] + '" type="button" data-ics="rsvp">' + CAL + T.calAll[L()[0]] + '</button>';
    if (animate && G && !reduce) {
      G.from('.reply__thanks, .reply__sum, .reply__cal, .reply__done .link', { opacity: 0, y: 12, duration: .7, stagger: .1, ease: 'power3.out' });
      if (anyYes(a)) setTimeout(function () { var r = $('[data-thanks]').getBoundingClientRect(); burst(r.left + r.width / 2, r.top, 60); }, 450);
    }
  }
  $$('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () { dirty.count = 1; countIn.value = Math.max(1, Math.min(+countIn.max || 10, (+countIn.value || 1) + +b.dataset.step)); syncCount(); });
  });
  $('[data-change]').addEventListener('click', function () { editing = true; justSent = false; showDone(false); });
  $('[data-stay]').addEventListener('click', function () { editing = false; dirty = {}; renderRsvp(); replyCard.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); });
  function label(btn, key) { var s = btn.querySelector('[data-t]'); s.dataset.t = key; s.innerHTML = tx(key); }
  /* a typed head count stays within 1 and the guest's limit */
  function clampCount() { countIn.value = Math.max(1, Math.min(+countIn.max || 10, Math.round(+countIn.value) || 1)); syncCount(); return +countIn.value; }
  countIn.addEventListener('change', clampCount);
  form.addEventListener('submit', function (e) { e.preventDefault(); submit(false); });
  function shake(el) { el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(0)' }], { duration: 340 }); }
  /* looked = the sheet has just been asked again for an unknown guest; still unknown means the reply goes in under the name in their link */
  function submit(looked) {
    var answers = {}, missing = false, btn = form.querySelector('.btn'), err = form.querySelector('.reply__err');
    if (btn.disabled) return;
    var byLink = unknown() && linkGuest;
    myEvents().forEach(function (ev) { var c = form.querySelector('input[name="ev-' + ev.id + '"]:checked'); if (c) answers[ev.id] = c.value; else missing = true; });
    var nameIn = form.gname, byName = guest && guest.unlisted; /* see listed() */
    var gname = guest ? '' : byLink ? linkGuest.name : nameIn.value.trim().slice(0, 80);
    if (!guest && !gname) { nameIn.focus(); shake(nameIn); return; }
    if (missing) {
      var first = Array.prototype.filter.call(form.querySelectorAll('.rq'), function (r) { return !r.querySelector(':checked'); })[0];
      if (first) {
        /* 2027-01-01: a Send with a day left unanswered only shook the row, and could pass for sent: say what is missing */
        var miss = form.querySelector('.reply__miss') || document.createElement('p');
        miss.className = 'reply__miss'; miss.setAttribute('role', 'alert'); miss.dataset.t = 'pickAll'; miss.innerHTML = tx('pickAll'); miss.hidden = false; first.after(miss);
        first.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      }
      form.querySelectorAll('.rq').forEach(function (r) { if (!r.querySelector(':checked')) shake(r); });
      return;
    }
    btn.disabled = true; label(btn, 'sending'); err.hidden = true;
    var ready = function () { btn.disabled = false; label(btn, 'send'); };
    if (unknown() && !looked) { /* once more before sending: their reply belongs on their own row */
      load(1).then(function (g) { ready(); found(g); submit(true); });
      return;
    }
    var maybe = anyIs(answers, 'maybe');
    var payload = { action: 'rsvp', id: guest && !byName ? gid : '', name: byName ? guest.name : gname, answers: answers, count: clampCount(), lang: mode,
      maybeReason: maybe ? form.maybeReason.value.trim().slice(0, 400) : '', message: form.message.value.trim().slice(0, 800),
      messageTo: form.querySelector('input[name="messageTo"]:checked').value, helper: form.helper.checked };
    var sent = { answers: answers, count: payload.count, maybeReason: payload.maybeReason, message: payload.message, messageTo: payload.messageTo, helper: payload.helper, name: gname };
    /* kept on the phone until the sheet has it: a guest who closes the page, or whose line drops, is not left thinking it went (resend()) */
    unsentReply({ p: payload, sent: sent, had: rg().rsvp || null, at: Date.now() }); handled = false;
    deliver(payload).then(function () {
      accept(sent); editing = false; justSent = true; showDone(true, true);
    }).catch(function () { err.dataset.t = navigator.onLine === false ? 'offline' : 'failed'; err.innerHTML = tx(err.dataset.t); err.hidden = false; })
      .then(ready);
  }
  /* ---- a reply on its way: thanked only once the sheet has it */
  var pendingKey = 'rsvp:pending:' + (gid || '_open');
  /* read with no argument (forgotten after two weeks), null to forget, or the reply to keep */
  function unsentReply(v) {
    try {
      if (v === null) localStorage.removeItem(pendingKey);
      else if (v) localStorage.setItem(pendingKey, JSON.stringify(v));
      else { var w = JSON.parse(localStorage.getItem(pendingKey)); return w && Date.now() - w.at < 12096e5 ? w : null; }
    } catch (e) {}
    return null;
  }
  function sameReply(a, b) {
    if (!a || !b) return !a && !b;
    var flat = function (s) { return String(s || '').replace(/^'/, '').replace(/\s+/g, ' ').trim(); };
    var days = function (r) { return W.events.map(function (e) { return (r.answers && r.answers[e.id]) || ''; }).join(); };
    return days(a) === days(b) && (!(anyYes(a.answers) || anyIs(a.answers, 'maybe')) || +a.count === +b.count) && flat(a.message) === flat(b.message) && flat(a.maybeReason) === flat(b.maybeReason) && !!a.helper === !!b.helper;
  }
  function deliver(payload) {
    return send(payload).catch(function (e) {
      /* the row has gone from the sheet since this phone last saw it: keep the reply, under the name */
      if (!payload.id || !e || e.message !== 'not found') throw e;
      payload.id = ''; payload.name = guest.name; return send(payload);
    }).catch(function (e) {
      /* the sheet can take the reply and lose its answer on the way back: look before calling it failed */
      if (!payload.id) throw e;
      return within(load(1), 8000).then(function (g) { if (!g || !sameReply(g.rsvp, payload)) throw e; }, function () { throw e; });
    });
  }
  function accept(sent) {
    var byName = guest && guest.unlisted, miss = form.querySelector('.reply__miss');
    rg().rsvp = sent; if (gid) mine = sent; dirty = {}; unsentReply(null);
    if (miss) miss.hidden = true;
    form.querySelector('.reply__err').hidden = true;
    try {
      if (!gid) localStorage.setItem('rsvp:_open', JSON.stringify(sent));
      else if (guest) { localStorage.setItem('guest:' + gid, JSON.stringify(guest)); if (byName) localStorage.setItem('rsvp:unlisted:' + gid, JSON.stringify(sent)); } /* the next visit shows the thanks at once, not an empty form */
    } catch (e) {}
  }
  /* an unsent reply from before: their choices go back into the form, and it says it has not reached us */
  function restore(w) {
    var r = w.sent, err = form.querySelector('.reply__err');
    var set = function (sel, fn) { var el = form.querySelector(sel); if (el) { fn(el); dirty[el.name] = 1; } };
    W.events.forEach(function (e) { if (r.answers[e.id]) set('input[name="ev-' + e.id + '"][value="' + r.answers[e.id] + '"]', function (el) { el.checked = true; }); });
    set('#rs-count', function (el) { el.value = r.count || 1; });
    set('[name="maybeReason"]', function (el) { el.value = r.maybeReason || ''; });
    set('[name="message"]', function (el) { el.value = r.message || ''; });
    set('input[name="messageTo"][value="' + (r.messageTo === 'families' ? 'families' : 'couple') + '"]', function (el) { el.checked = true; });
    set('[name="helper"]', function (el) { el.checked = !!r.helper; });
    if (!guest && r.name) set('[name="gname"]', function (el) { el.value = r.name; });
    editing = !!w.had; syncMaybe(); syncCount(); showDone(false);
    err.dataset.t = 'unsent'; err.innerHTML = tx('unsent'); err.hidden = false;
  }
  var resending = false;
  /* sends it again by itself, unless they have since touched the form, or the sheet holds a reply newer than the one this phone knew (someone else on the link) */
  function resend(sheet) {
    var w = unsentReply(), btn = form.querySelector('.btn');
    if (!w || resending || handled || btn.disabled) return;
    if (!w.p.id && gid && guest && !guest.unlisted) { w.p.id = gid; w.p.name = ''; }
    if (w.p.id) {
      if (sheet === undefined) return; /* the sheet has not said what it holds */
      if (sameReply(sheet, w.sent)) { accept(w.sent); renderRsvp(); return; }
      if (!sameReply(sheet, w.had)) { unsentReply(null); form.querySelector('.reply__err').hidden = true; dirty = {}; editing = false; renderRsvp(); return; }
    }
    resending = true; btn.disabled = true; label(btn, 'sending');
    deliver(w.p).then(function () { accept(w.sent); editing = false; justSent = false; renderRsvp(); }, function () {})
      .then(function () { resending = false; btn.disabled = false; label(btn, 'send'); });
  }

  /* ================================================================ backend */
  /* a fetch that gives up: on a line that has gone silent it would otherwise wait for minutes */
  function timed(url, opts, ms) {
    var c = window.AbortController ? new AbortController() : null, t = c ? setTimeout(function () { c.abort(); }, ms) : 0;
    if (c) (opts = opts || {}).signal = c.signal;
    return fetch(url, opts).then(function (r) { return r.json(); }).then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
  }
  function within(p, ms) { return new Promise(function (ok, no) { setTimeout(no, ms); p.then(ok, no); }); }
  /* the guest of this link: the guest; false when the sheet has no such code; null when it could not be asked, after `tries` goes */
  function load(tries) {
    if (!gid) return Promise.resolve(null);
    if (!API) {
      var g = W.demo[gid];
      if (!g) { try { var m = JSON.parse(localStorage.getItem('demoGuests') || '{}')[gid]; if (m) g = { name: m.name, native: m.native, family: !!m.family, lang: m.lang, side: m.side, events: String(m.events).split(','), max: +m.max || 1 }; } catch (e) {} }
      if (!g) return Promise.resolve(false);
      g = JSON.parse(JSON.stringify(g));
      try { var saved = localStorage.getItem('rsvp:' + gid); if (saved) g.rsvp = JSON.parse(saved); } catch (e) {}
      return Promise.resolve(g);
    }
    function ask() { return timed(API + '?action=guest&id=' + encodeURIComponent(gid), null, 20000); }
    var early = window.guestAsk; window.guestAsk = null; /* asked in index.html's head */
    function go(n) {
      var p = early ? within(early, 20000) : ask(); early = null;
      return p.then(function (j) {
        if (j && j.ok) return j.guest;
        if (j && j.error === 'not found') return false;
        throw 0; /* the sheet's own hiccup */
      }).catch(function () { return n > 1 && navigator.onLine !== false ? new Promise(function (r) { setTimeout(r, (4 - n) * 1500 + 500); }).then(function () { return go(n - 1); }) : null; });
    }
    return go(tries || 3);
  }
  function post(body) { return { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }; }
  function send(payload) {
    if (!API) {
      if (gid) try { localStorage.setItem('rsvp:' + gid, JSON.stringify({ answers: payload.answers, count: payload.count, maybeReason: payload.maybeReason, message: payload.message, messageTo: payload.messageTo, helper: payload.helper })); } catch (e) {}
      return new Promise(function (r) { setTimeout(r, 600); });
    }
    var opts = post(payload); opts.keepalive = true; /* it still goes if the page is closed a moment after Send */
    return timed(API, opts, 45000).then(function (j) { if (!j.ok) throw new Error(j.error || 'failed'); });
  }

  /* ================================================================ falling petals (only on moments, never idle) */
  var cv = $('.fall'), ctx = cv.getContext('2d'), parts = [], raf = 0, dpr = Math.min(devicePixelRatio || 1, matchMedia('(max-aspect-ratio: 1/1)').matches ? 1.5 : 2); /* petals: lighter on phones */
  function size() { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
  size(); addEventListener('resize', size);
  /* 2026-12-27 (Sridhar: "more elegant, more refined on ... petals"): each petal is a small painting, made once and then only moved: a cupped rose petal that is pale at its heart and deeper at the rim, with fine veins,
     a slim marigold one, and a five-petalled jasmine. It turns over as it falls and shows its darker back. Same family of colours as before; the plain squares and flat shapes are gone. */
  var TINTS = { /* heart, body, rim, back */
    rose: ['#fff0ee', '#f8b4c4', '#e07f9c', '#d9849d'], blush: ['#fff6ef', '#fbd3cb', '#eeaaa6', '#e3a5a0'], coral: ['#fff1e2', '#fbbf9d', '#f09a7a', '#eba084'], gold: ['#fff3c9', '#f7cd66', '#e6a42f', '#d39a3a'], berry: ['#fbe6ef', '#dc93b5', '#b75a88', '#a85a80'], jasmine: ['#fffefa', '#fffaf0', '#ead9bd', '#e6d8c0'] };
  var painted = {};
  function paint(p, back) {
    var key = p.t + (p.k === 0 ? '' : back ? 'b' : 'f'), c = painted[key]; if (c) return c;
    c = painted[key] = document.createElement('canvas'); var S = 24, q = Math.max(2, dpr) * 1.5; c.width = c.height = S * q;
    var x = c.getContext('2d'), T = TINTS[p.t], g; x.setTransform(q, 0, 0, q, S * q / 2, S * q / 2);
    if (p.k === 0) { /* jasmine */
      for (var n = 0; n < 5; n++) { x.rotate(1.2566); g = x.createLinearGradient(0, 0, 0, -7.4); g.addColorStop(0, '#f3e3b4'); g.addColorStop(.35, T[0]); g.addColorStop(1, T[1]); x.fillStyle = g; x.strokeStyle = T[2]; x.lineWidth = .32;
        x.beginPath(); x.moveTo(0, -.6); x.bezierCurveTo(2.5, -2.4, 2.7, -5.6, 0, -7.4); x.bezierCurveTo(-2.700, -5.6, -2.5, -2.4, 0, -.6); x.fill(); x.stroke(); }
      g = x.createRadialGradient(0, 0, 0, 0, 0, 1.5); g.addColorStop(0, '#e2b858'); g.addColorStop(1, 'rgba(240,214,140,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1.5, 0, 6.3); x.fill();
      return c;
    }
    x.beginPath();
    if (p.k === 3) { x.moveTo(0, 7); x.bezierCurveTo(2.6, 4, 3.6, -2, 2.4, -5.4); x.quadraticCurveTo(1.3, -7, 0, -6.1); x.quadraticCurveTo(-1.500, -7.1, -2.5, -5.2); x.bezierCurveTo(-3.500, -1.8, -2.300, 4, 0, 7); } /* marigold: long and notched */
    else { x.moveTo(.2, 7); x.bezierCurveTo(4.200, 5.2, 6.400, .6, 5.200, -3.4); x.bezierCurveTo(4.400, -6.2, 1.900, -6.9, .3, -5.700); x.bezierCurveTo(-1.700, -7.1, -4.700, -5.9, -5.300, -3); x.bezierCurveTo(-6.100, .8, -3.700, 5.300, .2, 7); } /* rose: broad, a soft dip at the top */
    g = x.createRadialGradient(-.6, 4.6, .4, 0, 1, 9.4); g.addColorStop(0, back ? T[1] : T[0]); g.addColorStop(.5, back ? T[3] : T[1]); g.addColorStop(1, back ? T[3] : T[2]); x.fillStyle = g; x.fill();
    x.save(); x.clip(); x.lineWidth = .28; x.strokeStyle = back ? 'rgba(255,255,255,.16)' : 'rgba(150,50,85,.13)';
    for (var v = -2; v <= 2; v++) { x.beginPath(); x.moveTo(.2, 6.8); x.quadraticCurveTo(v * 1.7, 1, v * 1.9, -6); x.stroke(); }
    g = x.createLinearGradient(-6, 0, 6, 0); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.42, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(90,25,55,.13)'); x.fillStyle = g; x.fillRect(-12, -12, 24, 24); x.restore(); /* light from the left */
    return c;
  }
  function make(x, y, vx, vy) {
    var r = Math.random(), k = r < .26 ? 0 : r < .8 ? 1 : 3, m = Math.random();
    return { x: x, y: y, vx: vx, vy: vy, k: k, r: Math.random() * 6.3, vr: (Math.random() - .5) * .07, s: .8 + Math.random() * .65, w: Math.random() * 6.3,
      t: k === 0 ? 'jasmine' : k === 3 ? (m < .72 ? 'gold' : 'coral') : m < .4 ? 'rose' : m < .68 ? 'blush' : m < .86 ? 'coral' : 'berry' };
  }
  function burst(x, y, n) {
    if (reduce) return;
    for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + (Math.random() - .5) * 2.4, sp = 3 + Math.random() * 7; parts.push(make(x, y, Math.cos(a) * sp, Math.sin(a) * sp)); }
    go();
  }
  function go() { if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); } }
  /* petals pass behind the hero's words, never over them: the letters' own boxes are kept clear (read a few times a second) */
  var clear = [], clearAt = 0; /* names of their own: as 'keepAt' this once overwrote the last section's open card, and a swipe there went to the wrong one while petals fell (2026-12-26) */
  function keepOut() {
    var now = performance.now(); if (now - clearAt < 250) return clear; clearAt = now; clear = [];
    var t = document.querySelector('.hero__text'); if (!t || +getComputedStyle(t).opacity < .02) return clear;
    var r = t.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return clear;
    var w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT), n, rg = document.createRange();
    while ((n = w.nextNode())) { if (!n.data.trim()) continue; rg.selectNodeContents(n); var rs = rg.getClientRects(); for (var i = 0; i < rs.length; i++) clear.push(rs[i]); }
    var a = t.querySelector('.amp'); if (a) clear.push(a.getBoundingClientRect());
    return clear;
  }
  /* 2026-12-23: petals move by elapsed time, not by frame, so they fall at the same speed on 60 Hz and 120 Hz screens (k = 1 is one 60 Hz frame) */
  var lastT = 0;
  function tick(now) {
    var k = lastT ? Math.min(3, Math.max(0, (now - lastT) / (1000 / 60))) : 1; lastT = now;
    var ko = keepOut(), own = bits && !ko.length && parts.every(function (p) { return p.sc; }); /* laptops, scroll petals alone: each on its own small piece */
    sheet(!own);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (!own) ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.save();
    if (ko.length) { ctx.beginPath(); ctx.rect(0, 0, innerWidth, innerHeight); for (var j = 0; j < ko.length; j++) ctx.rect(ko[j].left - 6, ko[j].top - 4, ko[j].width + 12, ko[j].height + 8); ctx.clip('evenodd'); }
    /* 2026-12-16: petals feel the scroll. They are carried part of the way with the page, a fast flick gives them a sideways gust and a spin, and when the finger stops they simply fall again */
    var sd = scrollPend; scrollPend = 0; var gust = Math.max(-6, Math.min(6, sd * .05));
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy = Math.min(p.vy + .09 * k, 1.8 + p.s * 1.2); p.vx *= Math.pow(.985, k); p.w += .05 * k;
      if (sd) { p.y -= sd * (.35 + p.s * .25); p.vx += gust * (p.w % 2 < 1 ? .05 : -.05) * p.s; p.r += gust * .02; p.w += Math.abs(gust) * .04; }
      p.x += (p.vx + Math.sin(p.w) * .7) * k; p.y += p.vy * k; p.r += p.vr * k;
      if (p.y > innerHeight + 30 || p.y < -innerHeight * 1.6) { if (p.el) p.el.remove(); parts.splice(i, 1); continue; }
      var turn = p.k === 0 ? .74 + .26 * Math.cos(p.w * 1.3) : Math.cos(p.w * .9), back = turn < 0; /* petals turn right over; the flowers only nod */
      if (p.k !== 0) turn = (back ? -1 : 1) * (.2 + .8 * Math.abs(turn));
      if (own) { if (!p.el || p.back !== back) bit(p, back); p.el.style.transform = 'translate3d(' + (p.x - BIT / 2).toFixed(2) + 'px,' + (p.y - BIT / 2).toFixed(2) + 'px,0) rotate(' + p.r.toFixed(3) + 'rad) scaleY(' + turn.toFixed(3) + ')'; continue; }
      if (p.el) { p.el.remove(); p.el = null; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(p.s, p.s * turn); petal(ctx, p, back); ctx.restore();
    }
    ctx.restore();
    raf = parts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) { ctx.clearRect(0, 0, innerWidth, innerHeight); sheet(false); }
  }
  function petal(ctx, p, back) { ctx.drawImage(paint(p, back), -12, -12, 24, 24); }
  /* 2026-12-27 (Sridhar: "the scroll does feel heavy on laptops"): this was most of it. The few petals that lift in while you scroll were drawn on a sheet as big as the window (5 million dots on a sharp laptop screen), wiped, redrawn and
     laid over the page on every frame. On laptops each of them is now drawn once on a small piece and only moved. The big sheet is put out only for a burst, or while the hero's words must be kept clear. */
  var BIT = 36, bits = null;
  if (!matchMedia('(max-aspect-ratio: 1/1)').matches) { bits = document.createElement('div'); bits.className = 'fall-bits'; bits.setAttribute('aria-hidden', 'true'); cv.insertAdjacentElement('afterend', bits); cv.style.display = 'none'; }
  function sheet(on) { if (bits && on === (cv.style.display === 'none')) cv.style.display = on ? '' : 'none'; }
  function bit(p, back) {
    var c = p.el, x; if (!c) { c = p.el = document.createElement('canvas'); c.width = c.height = BIT * dpr; bits.appendChild(c); }
    x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); p.back = back;
    x.setTransform(dpr * p.s, 0, 0, dpr * p.s, BIT * dpr / 2, BIT * dpr / 2); petal(x, p, back);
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

  /* ================================================================ opening: the cover is see-through over the film's first frame; Enter plays the one film, which holds on its last frame as the hero */
  var openTl=null, gate=$('.gate'), finishing=false, filmStarted=false, wordsIn=false;
  var hero=$('.hero'), pin=$('.hero__pin'), txt=$('.hero__text'), veil=$('.hero__veil'), tint=$('.hero__tint'), cue=$('.hero .cue');
  var cover=$('.cover'), land=$('.land'), hang=$('.land__hang'), landIn=$('.land__in');
  var tall=matchMedia('(max-aspect-ratio: 1/1)').matches;
  /* ONE entry film per cut (W.trialFilm in config.js: file, poster, size, where the door seam is, optional stop time) */
  var OPENING=document.documentElement.getAttribute('data-opening'); /* set in index.html's head: 'live' on phones and laptops, '3d' or '3d-light' on the test links, none on upright tablets */
  var TRIAL=OPENING&&W.trialFilm&&W.trialFilm[OPENING==='live'?(slowLine()?'3d-light':'3d'):OPENING];
  if(TRIAL&&TRIAL.wide&&!tall) TRIAL=TRIAL.wide; /* laptops, and phones held sideways */
  else if(TRIAL&&TRIAL.short&&innerWidth/Math.max(innerHeight,cover.offsetHeight)>.5) TRIAL=TRIAL.short; /* the cut whose card border fits this screen */
  var FILM=Object.assign({stop:null},TRIAL);
  if(TRIAL)dusk();
  /* is this line too slow for the full-size film (13 MB for 20 s)? Android says so itself; an iPhone does not, so go by how fast this page's own files came. From the phone's own store (nothing fetched): full size. */
  function slowLine(){
    var c=navigator.connection; if(c&&(c.saveData||/2g|3g/.test(c.effectiveType||'')||(c.downlink&&c.downlink<10)))return true;
    if(c&&c.downlink)return false;
    try{
      var bytes=0, ms=0, end=0;
      performance.getEntriesByType('resource').filter(function(r){ return r.transferSize>8000&&r.responseEnd>0; }).sort(function(a,b){ return a.requestStart-b.requestStart; }).forEach(function(r){
        bytes+=r.transferSize; ms+=Math.max(0,r.responseEnd-Math.max(r.requestStart,end)); end=Math.max(end,r.responseEnd); });
      return bytes>100000&&ms>0&&bytes*8/ms/1000<10; /* megabits a second */
    }catch(e){ return false; }
  }
  /* THE 3D FILM IS FETCHED WHOLE BEFORE IT PLAYS (2026-12-24, Sridhar: "zero lag"). Once it starts, nothing depends on the line any more, so it cannot stop half way.
     It starts with the sharpest size the line and the phone can take and steps down (1080, 720, 540 wide) if that would keep the guest waiting; a download that dies is tried again.
     Where a page cannot fetch (a file opened from disk, a very old browser) the video streams as before. */
  var filmIn=!TRIAL, noFilm=false, onFilm=null, dropFilm=function(){};
  function loadFilm(done){
    var A=W.trialFilm, fixed=OPENING!=='live', list=(fixed?[TRIAL]:['3d','3d-light','3d-mini'].map(function(k){ var x=A[k]; return x&&(FILM.w>FILM.h?x.wide:FILM.h/FILM.w<2?x.short:x); }).filter(Boolean)).map(function(x){ return x.src; });
    var size=fixed?[TRIAL.mb]:['3d','3d-light','3d-mini'].map(function(k){ var x=A[k]; x=x&&(FILM.w>FILM.h?x.wide:FILM.h/FILM.w<2?x.short:x); return x&&x.mb; }).filter(Boolean); /* megabytes, beside list */
    var WAIT=[3500,4500], at=0, tries=0, stop=null, over=false, c=navigator.connection;
    function stream(){ if(!over){ over=true; done(FILM.src); } }
    dropFilm=function(){ over=true; if(stop)stop.abort(); };
    if(!window.fetch||!window.AbortController||!window.ReadableStream||!/^https?:$/.test(location.protocol)){ stream(); return; }
    /* a film this phone already has (kept after the last visit, keepFilm below) needs no line at all */
    function stored(none){
      if(!window.caches){ none(); return; }
      var asked=setTimeout(function(){ asked=0; none(); },600); /* never wait on the store */
      caches.open('film').then(function(k){ return Promise.all(list.map(function(u){ return k.match(u); })); }).then(function(r){ r=r.filter(Boolean)[0]; if(!r||!asked)return; clearTimeout(asked); return r.blob(); /* it is here: reading it always beats the line */ }).catch(function(){}).then(function(b){
        if(!asked)return; clearTimeout(asked); asked=0; if(over)return; if(b&&b.size>5e5){ over=true; done(URL.createObjectURL(b)); } else none(); });
    }
    function get(i){
      var ctl=stop=new AbortController(), parts=[], n=0, t0=0, total=0, left=false, last=Date.now();
      function again(j){ if(left||over)return; left=true; clearInterval(dog); ctl.abort(); if(++tries>4){ stream(); return; } get(j); }
      var dog=setInterval(function(){ if(over){ clearInterval(dog); return; } if(!document.hidden&&Date.now()-last>5000)again(Math.min(i+1,list.length-1)); },500); /* nothing has come for five seconds */
      fetch(list[i],{signal:ctl.signal}).then(function(res){
        if(!res.ok||!res.body){ again(Math.min(i+1,list.length-1)); return; }
        total=+res.headers.get('content-length')||0; var rd=res.body.getReader(); t0=last=Date.now();
        return rd.read().then(function step(q){
          if(left||over)return;
          if(q.done){
            if(total&&n<total)throw 0;
            left=over=true; clearInterval(dog); var whole=new Blob(parts,{type:'video/mp4'}); got=[list[i],whole]; done(URL.createObjectURL(whole)); return;
          }
          parts.push(q.value); n+=q.value.length; last=Date.now();
          var ms=last-t0, need=total?ms*total/n:0;
          if(ms>400&&i<list.length-1&&need>WAIT[i]&&n<total*.5){ var j=i+1; while(j<list.length-1&&need*size[j]/size[i]>2*WAIT[j])j++; /* 2027-01-02: a size that would take over twice its limit even at this speed is not tried first: on a slow line that spent over half a second and 80 KB */ again(j); return; }
          if(ms>300&&i<list.length-1&&onFilm&&need-ms>1500&&need*.46<(need-ms)*.6){ again(i+1); return; } /* Enter is already tapped: the next size down (under half as big) would be here much sooner */
          return rd.read().then(step);
        });
      }).catch(function(){ setTimeout(function(){ again(i); },400*(tries+1)); });
    }
    if(!fixed){ if(c&&(c.saveData||/2g/.test(c.effectiveType||'')))at=list.length-1; else if(c&&c.downlink&&slowLine())at=1; } /* an iPhone does not tell, so there the first moments of the download itself decide */
    var mc=navigator.mediaCapabilities, go=function(){ if(go.on||over)return; go.on=true; get(Math.min(at,list.length-1)); };
    stored(function(){
    if(navigator.onLine===false){ over=noFilm=true; if(opened&&!finishing)fallback(); return; } /* no line and no film kept: Enter goes straight to the names (2026-12-28) */
    if(fixed||at||!mc||!mc.decodingInfo){ go(); return; }
    setTimeout(go,250); /* can this phone play the large size smoothly? */
    try{ mc.decodingInfo({type:'file',video:{contentType:'video/mp4; codecs="avc1.640033"',width:FILM.w,height:FILM.h,bitrate:6600000,framerate:60}}).then(function(q){ if(!q.supported||!q.smooth)at=1; go(); },go); }catch(e){ go(); }
    });
  }
  /* once the names are up and all is quiet, keep the film on the phone for the next visit; older films go */
  var got=null, gotDoves=null, dovesSrc='';
  function keepFilm(){
    var put=[got,gotDoves].filter(Boolean), film=got; got=gotDoves=null; if(!put.length||!window.caches)return;
    function stays(q){ return dovesSrc?q.url.slice(-dovesSrc.length)===dovesSrc:/-doves-/.test(q.url); } /* the skip's doves lie in the same store */
    setTimeout(function(){ caches.open('film').then(function(k){
      return (film?k.keys():Promise.resolve([])).then(function(old){ return Promise.all(old.map(function(q){ return stays(q)?0:k.delete(q); })); })
        .then(function(){ return Promise.all(put.map(function(f){ return k.put(f[0],new Response(f[1],{headers:{'content-type':'video/mp4'}})); })); });
    }).catch(function(){}); },4000);
  }
  /* evening on the test film (Sridhar, 2026-12-23: "Dusk falls"): the opening stays ivory and the page below it is a sky that darkens (css/trial.css). Here: which side of dusk the guest is on, for what stays put while the page moves (language button, Safari's bars) */
  function dusk(){
    var root=document.documentElement, meta=$('meta[name="theme-color"]'), queued=false, day=null, low=null;
    if(!root.hasAttribute('data-lamp'))return;
    root.classList.add('dusk');
    function look(){
      queued=false;
      var wide=root.classList.contains('wide-film'), r=$(wide?'.invite-sec':'.together__frame').getBoundingClientRect(), now=wide?r.bottom>210:r.top+r.height*.5>60;
      var dark=!wide&&r.height>0&&r.bottom<innerHeight; /* the words' plum already reaches the foot of the screen */
      if(now===day&&dark===low)return; day=now; low=dark;
      root.classList.toggle('dusk-day',day); root.classList.toggle('dusk-low',low); if(meta)meta.content=day&&!low?'#fbf4e8':'#47213a';
    }
    function ask(){ if(!queued){ queued=true; requestAnimationFrame(look); } }
    look(); addEventListener('scroll',ask,{passive:true}); addEventListener('resize',ask);
  }
  /* the test link times itself, since only a real phone can say how fast it is */
  function trialReport(){
    var t0=0, started=0, waits=0, note=document.createElement('p'); note.className='trial-note';
    function say(s){ note.textContent='Test film '+FILM.mb+' MB \u00b7 '+s; }
    document.body.appendChild(note); note.classList.add('is-away'); /* nothing on the card itself */
    addEventListener('scroll',function(){ note.classList.toggle('is-away',scrollY>120); },{passive:true});
    $('.cover__open').addEventListener('click',function(){ if(!t0){t0=Date.now();say('loading');note.classList.remove('is-away');} });
    gate.addEventListener('playing',function(){ if(filmStarted&&!started){started=Date.now();say('started '+((started-t0)/1000).toFixed(1)+' s after tap');} });
    gate.addEventListener('waiting',function(){ if(started&&!finishing&&!gate.seeking)waits++; });
    gate.addEventListener('pause',function(){ setTimeout(function(){
      if(!finishing)return;
      say(started&&gate.currentTime>=gate.duration-.3 ? ((started-t0)/1000).toFixed(1)+' s \u00b7 '+(waits?waits+(waits>1?' pauses':' pause'):'no pauses') : 'film did not finish');
      var c=document.createElement('small'); c.textContent='Map data \u00a9 OpenStreetMap contributors, Overture Maps, Google; contains modified Copernicus Sentinel data'; note.appendChild(c);
    },0); });
  }
  var openingTimer=0, loadTimer=0, primeAt=0;
  /* Safari tints its bars from the page colour: match the film while it is on screen, then the cream */
  var barsNow='';
  var barsMeta=null;
  function bars(c){
    if(c===barsNow)return; barsNow=c; document.documentElement.style.backgroundColor=c; document.body.style.backgroundColor=c;
    var m=$('meta[name="theme-color"]'); if(!m)return; if(barsMeta===null)barsMeta=m.content; m.content=c||barsMeta; if(!c)barsMeta=null; /* older Safari and Android read it from here */
  }
  /* 2026-12-25 (their iPhone showed a flat beige strip behind the clock above the dark sky): the strip takes the colour of the film's top edge, measured from the film. [from this second of the film, colour]; a handful of steps, Safari eases between them */
  var EDGE=[[0,'#a3bfb7'],[tall?1:1.4,'#d9cbba'],[tall?1.9:1.8,'#503f40'],[tall?2.2:2.05,'#12020d'],[5.9,'#3c281f'],[6.3,'#a38d74'],[7.2,'#ae8d4e'],[9.8,'#b59370'],[11.8,'#a88964'],[13.2,'#9f805e'],[17.2,'#cbb59e'],[17.8,'#fbf4e8']];
  function edge(t){ for(var i=EDGE.length-1;i>0&&t<EDGE[i][0];)i--; bars(EDGE[i][1]); }
  /* where the film's pixels land on screen: 'cover' (phones) fills the screen; 'contain' (a portrait clip on a laptop) shows the whole frame, centred, over a blurred copy.
     Either way the door seam (FILM.x) is shifted onto the screen's centre line (as far as the picture allows). */
  function place(){
    var W=innerWidth, H=Math.max(innerHeight,cover.offsetHeight);
    if(FILM.mode==='contain'){ var sc3=Math.min(W/FILM.w,H/FILM.h); return { W:W, H:H, sc:sc3, left:(W-FILM.w*sc3)/2, top:(H-FILM.h*sc3)/2, contain:true }; }
    var sc2=Math.max(W/FILM.w,H/FILM.h), left=Math.min(0,Math.max(W-FILM.w*sc2,W/2-FILM.x*sc2)); /* cover: never leave a gap */
    return { W:W, H:H, sc:sc2, left:left, top:(H-FILM.h*sc2)/2 };
  }
  /* apply the placement to the video */
  function fit(){
    var g=place(); if(!gate)return;
    if(g.contain){ gate.style.objectFit='contain'; gate.style.objectPosition='50% 50%'; pin.classList.add('is-contained'); }
    else { gate.style.objectFit='cover'; gate.style.objectPosition=(g.W-FILM.w*g.sc)? (g.left/(g.W-FILM.w*g.sc)*100).toFixed(2)+'% 50%' : '50% 50%'; }
    if(still){ still.style.objectFit=gate.style.objectFit; still.style.objectPosition=gate.style.objectPosition; } /* the closed card's picture lies exactly on the film */
  }
  /* the landing page is centred on the screen; the film is cut so its door seam is the centre line too */
  /* ENTER IS ALWAYS ON THE SCREEN (2026-12-31, a guest's S24 Ultra showed none). The card is drawn for the screen with the browser's bars away; many Android browsers keep a bar at the top and another at the bottom,
     and WhatsApp's own browser too, which hid the foot of the card with Enter on it. Measured, not guessed: whatever hangs below what can be seen lifts Enter, to at least 14px above the edge. */
  function seeEnter(){
    if(opened||!landIn)return;
    if(window.visualViewport&&visualViewport.scale>1.01)return; /* pinched in: leave it */
    var hidden=Math.max(0,land.offsetHeight-innerHeight), under=parseFloat(getComputedStyle(landIn).paddingBottom)||0;
    landIn.style.marginBottom=Math.max(0,Math.min(hidden,260)+14-under).toFixed(0)+'px';
  }
  function alignRibbon(){
    if(opened)return;
    seeEnter();
    cover.dataset.hx=innerWidth/2; cover.dataset.hy=innerHeight/2;
    dressCard();
  }
  /* test link, 2026-12-23 (Sridhar): the painted namam (his picture, by thehyden.art) stands between the card's frame and its wax seal, and the invitation is written below the seal */
  var signs=null, twinSign=null, signsY=0;
  /* the painting over the names rests at exactly the height it had on the card, as if it never moved (Sridhar, 2026-12-23) */
  function levelTwin(){
    if(!twinSign)return;
    function at(){ for(var y=0,n=txt;n;n=n.offsetParent)y+=n.offsetTop; return y; }
    /* large text or a short screen: the words grow upwards. Make the names a little smaller until they start below the painting; if that is not enough, the painting gives way instead.
       Always from the fitted size: shrinking what was already shrunk ran the names down to nothing when a phone was turned sideways (2026-12-26). */
    var amp=$('.hero .names .amp'), names=$$('.hero .names .n'), st=twinSign.style, i, y, h;
    names.forEach(function(el){ noTween(el); el.style.fontSize=el.dataset.fit||''; });
    if(amp)amp.style.width='';
    st.width=st.marginLeft=st.visibility='';
    y=at(); h=twinSign.offsetHeight;
    var over=matchMedia('(max-aspect-ratio: 1/1)').matches!==tall; /* turned since the card: its height no longer means anything, so the names give up less */
    for(i=0;i<(over?3:16)&&signsY&&y<signsY+h+6&&names.length&&parseFloat(getComputedStyle(names[0]).fontSize)>28;i++){ /* never below a size that reads */
      names.forEach(function(el){ el.style.fontSize=(parseFloat(getComputedStyle(el).fontSize)*.93).toFixed(2)+'px'; });
      if(amp)amp.style.width=(amp.offsetWidth*.93).toFixed(1)+'px';
      y=at();
    }
    var top=signsY;
    if(signsY&&y<signsY+h+6){ /* still no room at the card's height: just above the words, smaller if it must be, away if there is no room at all */
      var room=y-14;
      if(room<h){ var w=twinSign.offsetWidth*Math.max(0,room)/h; if(room<40)st.visibility='hidden'; else { st.width=w.toFixed(1)+'px'; st.marginLeft=(-w/2).toFixed(1)+'px'; h=room; } }
      top=Math.max(8,y-h-6);
    }
    st.top=(top-y).toFixed(1)+'px';
  }
  function dressCard(){
    if(!TRIAL||opened)return;
    if(!signs){
      signs=new Image(); signs.className='land__signs'; signs.alt='A painted namam, with the divine couple holding hands inside it'; signs.width=480; signs.height=403; signs.src='assets/art/namam-couple-sm.webp'; land.insertBefore(signs,hang);
      var twin=signs.cloneNode(); twin.alt=''; twin.className='hero__sign'; twinSign=twin; txt.appendChild(twin); /* the same painting again above the names; it rides in with them */
      buildWords();
      if(window.ResizeObserver){ new ResizeObserver(layWords).observe(wordsTo); var ro=new ResizeObserver(levelTwin); ro.observe(txt); ro.observe(pin); }
    }
    var g=place(), y=function(v){ return g.top+v*g.sc; }, top=Math.max(0,y(FILM.card[0])), sealTop=y(FILM.card[1]), sealEnd=y(FILM.card[2])-2;
    signsY=top+(tall?(sealTop-top)*.05:Math.max(0,(sealTop-top-signs.offsetHeight)*.5)); /* laptops: halfway between the frame and the seal */ land.style.setProperty('--signs-y',signsY.toFixed(1)+'px'); levelTwin();
    land.style.setProperty('--seal-y',sealEnd.toFixed(1)+'px');
    layWords();
  }
  /* 2026-12-23, Sridhar's pick (B): the invitation is written on the card itself, between the seal and Enter; no card, thread or movement.
     Behind the words lies clean paper cut from the film's own first frame (FILM.paper), softly masked to the words, so no lotus stem or fold runs through them. */
  var words=null, wordsLb=null, wordsTo=null, paper=null;
  function buildWords(){
    hang.insertAdjacentHTML('beforebegin','<img class="land__paper" alt="" src="'+FILM.paper[0]+'">');
    hang.insertAdjacentHTML('beforeend','<span class="land__words"><span class="land__words-lb"></span><span class="land__words-to"></span></span>');
    words=$('.land__words'); wordsLb=$('.land__words-lb'); wordsTo=$('.land__words-to'); paper=$('.land__paper');
    writeWords(isFam(named()));
    if(document.fonts&&document.fonts.ready) document.fonts.ready.then(layWords);
  }
  function writeWords(fam){
    if(!words)return;
    var l=L()[0], n=nameIn(l);
    wordsLb.lang=wordsTo.lang=l; wordsLb.innerHTML=T.tagTop[l];
    wordsTo.innerHTML=!named()?T.tagYou[l]:l==='en'?n+(fam?' &amp; family':''):fill(T[fam?'forFamily':'forName'][l],{name:n});
    layWords();
  }
  /* one line if the name fits inside the gold frame, else two or three; smaller only when the gap between the seal and Enter is short */
  function layWords(){
    if(!words||opened)return;
    var latin=wordsTo.lang==='en', most=(latin?(named()?46:60):30)*(tall?1:Math.max(1,innerHeight/800)), least=latin?31:22, wide=Math.min(320,innerWidth-84);
    /* 2026-12-27: a phone held sideways is short and wide, so a long name takes one wide line in place of two that ran under Enter */
    var low=!tall&&innerHeight<520, spare=low?18:26;
    if(low){ wide=Math.min(520,innerWidth*.7); least=latin?22:15; }
    var end=hang.offsetTop, room=$('.cover__open').offsetTop+landIn.offsetTop-end, st=wordsTo.style, f;
    st.whiteSpace='nowrap'; st.maxWidth='none'; st.fontSize='20px'; words.style.width='max-content';
    f=Math.min(most,20*wide/wordsTo.offsetWidth);
    if(f<least){ st.whiteSpace='normal'; st.maxWidth=wide+'px'; f=latin?38:26; }
    for(;f>(low?11:14);f--){ st.fontSize=f.toFixed(1)+'px'; if(words.offsetHeight<=room-spare&&wordsTo.scrollWidth<=wide+1)break; } /* scrollWidth: one very long word sticks out of its box and was cut off at the card's edge */
    st.overflowWrap=wordsTo.scrollWidth>wide+1?'anywhere':''; /* longer still than the smallest size allows: break it */
    wordsLb.style.display=''; if(low&&words.offsetHeight>room-spare)wordsLb.style.display='none'; /* still no room: the name matters more than the line above it */
    /* 2026-12-31: Enter may be lifted high above a browser's bars. The words never run into it: they close up and lose the line above the name, and where there is no room even for the name, they stand away (it is on the pages after) */
    var min=low?8:12;
    if(words.offsetHeight>room-min-4){
      wordsLb.style.display='none'; st.overflowWrap=''; min=3;
      for(f=parseFloat(st.fontSize);f>13&&(words.offsetHeight>room-6||wordsTo.scrollWidth>wide+1);f--)st.fontSize=(f-1).toFixed(1)+'px';
      if(wordsTo.scrollWidth>wide+1)st.overflowWrap='anywhere';
    }
    words.style.opacity=words.offsetHeight>room-4?'0':'';
    var h=words.offsetHeight, w=Math.max(wordsTo.offsetWidth,wordsLb.offsetWidth), y=Math.max(min,(room-h)*.47);
    words.style.top=y.toFixed(1)+'px';
    var P=FILM.paper, g=place(), u=g.sc*(P[3]?FILM.w/1920:FILM.w/1080), px=g.left+(P[2]||84)*u, py=g.top+P[1]*u;
    paper.style.width=((P[3]||912)*u).toFixed(2)+'px'; paper.style.left=px.toFixed(2)+'px'; paper.style.top=py.toFixed(2)+'px';
    var m='radial-gradient(ellipse '+(w*.5+58).toFixed(0)+'px '+(h*.5+34).toFixed(0)+'px at '+(innerWidth/2-px).toFixed(1)+'px '+(end+y+h/2-py).toFixed(1)+'px, #000 58%, rgba(0,0,0,.55) 76%, transparent 100%)';
    paper.style.webkitMaskImage=m; paper.style.maskImage=m;
  }
  function behind(on){ $$('.page, .lang, .nudge').forEach(function(e){ e.inert=on; }); }
  function open(){
    if(!ready){ /* a personal link whose guest is still being looked up (1 to 3 s): open now, the name is on the pages after the film by then. The words nobody has seen yet stay away: no flash of "for you" */
      wantOpen=true; cover.classList.add('is-early'); apply(null); return;
    }
    if(opened){ if(openTl&&!finishing) openTl.timeScale(2.5); return; } /* a second tap hurries it along */
    opened=true;
    behind(false);
    scrollTo(0,0); /* a refresh can put back the old scroll position: the film is at the top */
    if(API&&gid)fetch(API,post({action:'opened',id:gid})).catch(function(){});
    if(!G||reduce){document.body.classList.remove('is-closed');document.body.classList.add('is-open');afterOpen();return;}
    cover.classList.add('is-going');
    G.set('.names .ch, .names--native .n',{yPercent:60,opacity:0});
    G.set('.hero__text > *:not(.names)',{opacity:0,y:10});
    G.set([cue,veil],{opacity:0});
    /* iPhone: the tap is the one moment Safari lets a video start fetching and decoding, so warm it now (muted play then pause on frame 0) while the ribbon unties; the film then starts from a full buffer, not a cold decoder */
    document.documentElement.classList.remove('card-wait');
    var here=filmIn&&gate.readyState>=(TRIAL?2:4); /* the film is in and its first frame is drawn: play it inside the tap itself */
    if(noFilm){ leave(); fallback(); return; }
    loadTimer=setTimeout(function(){ if(!filmStarted)fallback(); },TRIAL?14000:9000);
    if(here)startFilm();
    else { prime(); nearer(); }
    leave();
    if(!here){ if(filmIn)startFilm(); else onFilm=function(){ onFilm=null; if(finishing)return; prime(); startFilm(); }; } /* the film is not all here yet: the card is already moving, and it opens the moment the film is whole */
  }
  /* before the tap the film is only ever loaded, never played (Sridhar's iPhone, 2026-12-24: Safari carried on a film that had been started and paused, so it ran behind the closed card after a refresh or a return to Safari).
     A seek to the first frame has the phone fetch and draw it. And if anything still sets it going before Enter, it is stopped and put back. */
  function wake1(){ var s=function(){ if(!opened&&gate.currentTime===0)try{gate.currentTime=.001;}catch(e){} }; if(gate.readyState>=1)s(); else gate.addEventListener('loadedmetadata',s,{once:true}); }
  function closed(){ if(!TRIAL||opened||reduce)return; if(!gate.paused)gate.pause(); if(gate.currentTime>.02)try{gate.currentTime=0;}catch(e){} }
  if(gate) ['play','playing','timeupdate'].forEach(function(e){ gate.addEventListener(e,closed); });
  addEventListener('pageshow',closed); document.addEventListener('visibilitychange',closed);
  function prime(){ primeAt=Date.now(); try{ var pp=gate.play(); if(pp&&pp.then)pp.then(function(){ if(!filmStarted){ gate.pause(); rewind(); } }).catch(function(){}); }catch(e){} }
  /* THE TAP ALWAYS ANSWERS AT ONCE (2026-12-24, Sridhar: "that 'for you' thing still remains, or it takes a bit of an engine rev"). Enter goes with the tap. A film that is in starts inside the tap.
     If it is still on its way, the whole card he was looking at (seal, border, painting, words) comes slowly nearer as one piece, never an empty sheet (Sridhar, same day). All of it is the browser's own animation (not GSAP),
     so a phone that is busy starting the film cannot hold it up. tests/enter.js measures it. */
  function leave(){
    var b=$('.cover__open'), o=+getComputedStyle(b).opacity;
    if(b.animate)b.animate([{opacity:o},{opacity:0}],{duration:200,easing:'ease-out',fill:'forwards'}); else b.style.opacity=0;
  }
  /* The closed card's picture lies in .land, over the film: a video that has been told to play before its file is there drops its poster and shows bare paper (iPhone Safari).
     It gives way only once the film has really drawn a frame, which is the same picture at the same size, so the change cannot be seen; the words fade in the same moment. */
  var still=null, parted=false;
  function buildStill(){ still=new Image(); still.className='land__still'; still.alt=''; still.src=FILM.poster; land.insertBefore(still,land.firstChild); }
  function whenDrawn(f){
    var done=false, go=function(){ if(!done){ done=true; f(); } }, t0=Date.now();
    if(gate.requestVideoFrameCallback)gate.requestVideoFrameCallback(go);
    (function look(){ if(done)return; if(gate.currentTime>.06||Date.now()-t0>1500)go(); else setTimeout(look,30); })();
  }
  function part(){
    if(parted||finishing)return; parted=true;
    var ms=TRIAL?340:420;
    if(land.animate){
      if(still)still.animate([{opacity:1},{opacity:0}],{duration:120,fill:'forwards'});
      if(!TRIAL) hang.animate([{transform:getComputedStyle(hang).transform},{transform:'translateY(-'+(hang.offsetHeight+innerHeight*.4)+'px)'}],{duration:ms+130,easing:'cubic-bezier(.5,0,.9,.6)',fill:'forwards'}); /* laptops: the hanging card is drawn up as before */
      land.animate([{opacity:+getComputedStyle(land).opacity},{opacity:0}],{duration:ms,easing:'ease-in-out',fill:'forwards'});
    } else land.style.opacity=0;
    setTimeout(function(){ land.style.display='none'; },ms+80); /* and in any case it is gone */
  }
  /* waiting for the film: the closed card comes slowly nearer, quick at first, then slower and slower; after a second and a half three small dots breathe where Enter was. The film below it moves in step */
  var moving=null;
  function tallness(){ return TRIAL?Math.max(1,pin.offsetHeight/gate.offsetHeight):1; } /* phones: the film grows down under Safari's floating bar as the card opens (css/trial.css, --under) */
  function both(from,to,o){ return [gate,land].map(function(e){ return e.animate([{transform:from},{transform:to}],o); }); }
  function nearer(){
    cover.classList.add('is-loading');
    if(gate.animate)moving=both('scale(1)','scale('+(tallness()+.05).toFixed(4)+')',{duration:9000,easing:'cubic-bezier(.1,.6,.3,1)',fill:'forwards'});
  }
  /* the film is running: from wherever the card has come to, ease to the film's own size */
  function ownSize(){
    cover.classList.remove('is-loading');
    var to=tallness(), was=moving; if(!was&&to===1)return;
    var from=getComputedStyle(gate).transform; gate.style.transform=land.style.transform='scale('+to+')';
    if(!gate.animate)return;
    both(from==='none'?'scale(1)':from,'scale('+to+')',{duration:1400,easing:'ease-in-out'}); if(was)was.forEach(function(a){ a.cancel(); }); moving=null;
  }
  /* a seek costs a phone a moment: the 3D film's first frames are all the same still, so it need not go back over them */
  function rewind(){ if(TRIAL&&gate.currentTime<.12)return; try{gate.currentTime=0;}catch(e){} }
  function startFilm(){
    if(finishing||filmStarted)return;
    if(!(gate.readyState>=2)&&!gate.error){
      /* a slow line: wait for the first frames (the fallback timer stands behind this) */
      var go=function(){ if(gate.readyState>=2){ ['loadeddata','canplay','seeked'].forEach(function(e){gate.removeEventListener(e,go);}); startFilm(); } };
      ['loadeddata','canplay','seeked'].forEach(function(e){gate.addEventListener(e,go);}); gate.addEventListener('error',fallback,{once:true});
      return;
    }
    if(gate.error){fallback();return;}
    if(gate.readyState<4&&!/^blob:/.test(gate.src)&&Date.now()-primeAt<3500){ setTimeout(startFilm,TRIAL?40:120); return; } /* a film that is already whole in the phone's memory (loadFilm) needs no more waiting. Otherwise wait (up to 3.5 s after the tap) until the whole film is buffered, so it never stalls half way */
    clearTimeout(loadTimer);filmStarted=true;
    rewind(); ownSize(); whenDrawn(part);
    gate.playbackRate=W.rate||1; var p=gate.play();if(p&&p.catch)p.catch(fallback);
    watchGate();
    openingTimer=setTimeout(function(){if(!finishing)fallback();},Math.max(20000,((gate.duration||0)+12)*1000)); /* never cut a longer film short */
  }
  /* the film ends on an older, whiter ivory than the page: a faint warm sheet comes up over it as the silk is drawn across, so the silk arrives in the page's own cream (.hero__tint in css/trial.css) */
  var warmNow=0;
  function warmth(t){ var k=Math.min(1,Math.max(0,(t-16.2)/.8)); if(!tint||wordsIn||k===warmNow)return; warmNow=k; tint.style.opacity=(k*.06).toFixed(4); }
  /* the film plays once; as it nears its last frame the names arrive, and it holds there as the hero */
  function filmEnd(){ var d=gate.duration; return FILM.stop!=null?Math.min(FILM.stop,d||1e9):(d||0); }
  var seenT=-1, seenAt=0;
  /* back from another app or a call: the phone has paused the film, so carry on */
  document.addEventListener('visibilitychange',function(){ seenAt=Date.now(); if(!document.hidden&&filmStarted&&!finishing&&gate.paused&&!gate.ended){ var p=gate.play(); if(p&&p.catch)p.catch(function(){}); } });
  function watchGate(){
    if(finishing)return;
    var t=gate.currentTime, end=filmEnd(), left=end-t, at=t*PACE/RATE; /* at = the second of the film as it was made: the same moment on the slower test link */
    if(TRIAL){ /* a film that stands still for two seconds is nudged once a second; after five the names come in anyway */
      if(t!==seenT){ seenT=t; seenAt=Date.now(); }
      else if(left>.1&&Date.now()-seenAt>5000){ fallback(); return; }
      else if(left>.1&&gate.paused&&Date.now()-seenAt>1000&&!watchGate.asked){ watchGate.asked=setTimeout(function(){ watchGate.asked=0; },1000); var q=gate.play(); if(q&&q.catch)q.catch(function(){}); }
    }
    if(!tall&&!TRIAL){ var r=left<.5?Math.max(.45,left/.5):1; if(Math.abs(gate.playbackRate-r)>.04)gate.playbackRate=r; } /* the 3D film: never touch the rate */
    if(TRIAL){ showSkip(at); if(!flying)edge(at); if(!flying||!flock.c.parentNode)warmth(at); }
    if(left<(TRIAL?PULL*RATE/PACE:.9)&&!wordsIn){wordsIn=true;intro();}
    if(left<=.02||gate.ended){gate.pause();settle();return;}
    requestAnimationFrame(watchGate);
  }
  /* THE SKIP (2026-12-25, Sridhar: guests who have seen the film "can skip to when the birds start coming in... play the birds wherever I am once skipped"). A lotus arrow lies low on the film. A tap sends the doves and their silk
     across whatever the film is showing, which carries on beneath them, and the names come in on the silk as they always do. Nothing is jumped over and nothing is fetched at the tap:
     W.doves (js/config.js) is a small video of the doves alone, fetched after the film. A video every phone can play has no transparency, so each of its pictures is two halves, the colours and how solid they are, and a canvas puts them together.
     The arrow only shows once the doves are ready, so a tap can always be answered. */
  var skip=$('.skip'), SKIP=[4,13.2], NAMES_AT=1.62; /* the film's seconds during which the arrow is there; it starts a second before the whole of India is in view (2026-12-27, Sridhar: "1 more second" earlier than 5; before that, 2.1) (from 15.9 the film's own doves fly); seconds into the doves when the names start */
  var flock=null, flying=false, skipOn=false;
  /* the canvas and its drawing program, made while the closed card is up: this is the slow part, and it must never fall on a running film */
  function readyDoves(){
    var d=W.doves&&W.doves[FILM.w>FILM.h?'wide':'tall']; if(flock||!TRIAL||!skip||!d||finishing||wordsIn)return;
    var c=document.createElement('canvas'), v=document.createElement('video'), gl=null, drawn=-1;
    try{ gl=c.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false}); }catch(e){}
    if(!gl)return;
    c.className='doves'; c.setAttribute('aria-hidden','true'); v.className='doves__src'; v.muted=true; v.defaultMuted=true; v.playsInline=true; v.setAttribute('playsinline',''); v.setAttribute('muted',''); v.setAttribute('aria-hidden','true'); v.preload='auto';
    flock={v:v,c:c,ready:false,draw:draw,asked:false,d:d};
    function shader(t,src){ var x=gl.createShader(t); gl.shaderSource(x,src); gl.compileShader(x); return x; }
    var pr=gl.createProgram();
    gl.attachShader(pr,shader(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}'));
    /* half: which way the two halves lie. The edges are held off the seam between them */
    gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 u;uniform sampler2D t;uniform vec2 h;void main(){vec2 q=clamp(u,.002,.998)*(1.-h);float a=clamp((texture2D(t,q+h).r-.012)/.976,0.,1.);gl_FragColor=vec4(min(texture2D(t,q).rgb,vec3(a))*.94+vec3(.9843,.9569,.6026)*.06*a,a);}'));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    var at=gl.getAttribLocation(pr,'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
    gl.uniform2f(gl.getUniformLocation(pr,'h'),d.wide?0:.5,d.wide?.5:0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture()); [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(function(o){ gl.texParameteri(gl.TEXTURE_2D,o[0],o[1]); });
    function draw(){
      if(v.readyState<2||v.currentTime===drawn)return; drawn=v.currentTime;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,v); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    /* everything the tap needs is done beforehand: the canvas is in the page and has drawn once (an empty picture) */
    v.addEventListener('loadedmetadata',function(){ c.width=v.videoWidth/(d.wide?1:2); c.height=v.videoHeight/(d.wide?2:1); gl.viewport(0,0,c.width,c.height); try{ v.currentTime=.001; }catch(e){} flock.ready=!gl.isContextLost()&&!!gl.getProgramParameter(pr,gl.LINK_STATUS); });
    ['loadeddata','seeked'].forEach(function(e){ v.addEventListener(e,function(){ if(!flying)try{ draw(); }catch(x){ flock.ready=false; } }); });
    v.addEventListener('error',function(){ flock.ready=false; }); c.addEventListener('webglcontextlost',function(){ flock.ready=false; });
    gl.getProgramParameter(pr,gl.LINK_STATUS); /* asking makes it finish now */
    veil.insertAdjacentElement('afterend',c); c.insertAdjacentElement('afterend',v);
  }
  function loadDoves(){
    readyDoves(); /* already done, unless Enter was tapped within a blink */
    if(!flock||flock.asked||finishing||wordsIn)return; flock.asked=true;
    var d=flock.d, v=flock.v, u=dovesSrc=Math.min(gate.videoWidth,gate.videoHeight)>=1000?d.src:d.light;
    (window.caches?caches.open('film').then(function(k){ return k.match(u); }).then(function(r){ return r&&r.blob(); }).catch(function(){}):Promise.resolve()).then(function(b){
      return b&&b.size>1e5?b:fetch(u).then(function(r){ if(!r.ok)throw 0; return r.blob(); }).then(function(b){ gotDoves=[u,b]; return b; });
    }).then(function(b){
      if(finishing||wordsIn)return;
      v.src=URL.createObjectURL(b); v.load();
    }).catch(function(){}); /* no doves: no arrow, and the film plays as ever */
  }
  function showSkip(t){
    var on=!!(flock&&flock.ready&&!flying&&!wordsIn&&t>SKIP[0]&&t<SKIP[1]); if(on===skipOn)return;
    skipOn=on; skip.classList.toggle('is-on',on); skip.tabIndex=on?0:-1; skip.setAttribute('aria-hidden',on?'false':'true');
  }
  function fly(){
    if(!skipOn||flying||finishing||wordsIn)return;
    flying=true; showSkip(0); skip.classList.add('is-gone');
    var v=flock.v, c=flock.c, was=-1, since=Date.now(), over=false;
    c.style.transform=gate.style.transform; c.style.objectPosition=gate.style.objectPosition; c.classList.add('is-on');
    function gone(){ if(over)return; over=true; v.pause(); c.remove(); v.remove(); URL.revokeObjectURL(v.src); }
    function broke(){ if(over)return; gone(); if(!wordsIn&&!finishing)try{ gate.currentTime=Math.max(gate.currentTime,filmEnd()-3.4); }catch(e){} } /* the doves would not fly: go to the film's own */
    var p=v.play(); if(p&&p.catch)p.catch(function(){ if(!document.hidden)broke(); });
    (function loop(){
      if(over)return;
      var t=v.currentTime, now=Date.now();
      if(document.hidden||t!==was){ was=t; since=now; } else if(!v.ended&&now-since>1500){ broke(); return; }
      if(v.paused&&!v.ended&&!document.hidden&&now-since>300)v.play().catch(function(){}); /* back from another app */
      try{ flock.draw(); }catch(e){ broke(); return; }
      if(!flock.ready){ broke(); return; }
      if(t>=NAMES_AT&&!wordsIn&&!finishing){ wordsIn=true; intro(); }
      if(t>1.75&&!finishing)bars('#fbf4e8'); /* the silk has reached the top edge */
      if(v.ended){ if(c.animate)c.animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'}); setTimeout(gone,320); return; }
      requestAnimationFrame(loop);
    })();
  }
  if(skip)skip.addEventListener('click',fly);
  if(gate){ /* fetched and made ready while the closed card is being read; if Enter came first, once the film is well under way */
    ['loadedmetadata','loadeddata'].forEach(function(e){ gate.addEventListener(e,function(){ setTimeout(function(){ if(filmIn&&!opened)loadDoves(); },250); }); });
    gate.addEventListener('playing',function(){ if(filmStarted&&filmIn)setTimeout(loadDoves,900); });
    gate.addEventListener('playing',function(){ if(filmStarted&&/^blob:/.test(gate.currentSrc))setTimeout(paintingsAhead,1500); }); /* only once the film is whole on the phone: then the line has nothing else to do for it */
  }
  function settle(){
    if(finishing)return;finishing=true;showSkip(0);clearTimeout(openingTimer);openTl=null;
    if(!wordsIn){wordsIn=true;intro();}
    document.body.classList.remove('is-closed');document.body.classList.add('is-open');
    bars('');
    keepFilm();
    setTimeout(wirePage,TRIAL?1200:350); /* the test film's words are still gliding for a second */
  }
  function fallback(){
    if(finishing)return;finishing=true;showSkip(0);clearTimeout(openingTimer);clearTimeout(loadTimer);dropFilm();cover.classList.remove('is-loading');
    if(openTl)openTl.kill();gate.pause();pin.classList.remove('has-film'); /* the hero then shows the film's last frame as a still (css .hero__still) */
    var tl=openTl=G.timeline();
    tl.to(land,{opacity:0,duration:.65},0)
      .add(function(){document.body.classList.remove('is-closed');},.65)
      .to(cover,{opacity:0,duration:1},.65)
      .add(function(){if(!wordsIn){wordsIn=true;intro();}},.9)
      .add(function(){document.body.classList.add('is-open');bars('');wirePage();filmAway();},1.65);
  }
  /* laptops (2026-12-27, Sridhar: "the scroll does feel heavy on laptops"): once the names stand still, the film, its tint and the skip's unused doves are see-through but still lay on the page as three full-screen sheets. Put them away (css/trial.css, html.film-away) */
  function filmAway(){
    if(tall)return;
    document.documentElement.classList.add('film-away');
    if(flock&&!flying){ flock.ready=false; flock.v.pause(); flock.c.remove(); flock.v.remove(); if(flock.v.src)URL.revokeObjectURL(flock.v.src); }
    /* what moves for ever (the arrow, the wedding card's picture and its sheen) rests while it is off the screen */
    if(window.IntersectionObserver)[pin,$('.days')].forEach(function(n){ new IntersectionObserver(function(es){ n.classList.toggle('is-far',!es[es.length-1].isIntersecting); },{rootMargin:'150px 0px'}).observe(n); });
  }
  if(!G)document.documentElement.classList.remove('hero-wait');
  if(gate&&!reduce){
    if('scrollRestoration' in history)history.scrollRestoration='manual'; scrollTo(0,0); /* the cover sits at the top of the page */
    pin.classList.add('has-film');
    buildStill(); fit();
    gate.poster=FILM.poster; if(!TRIAL)gate.src=FILM.src;
    gate.addEventListener('loadeddata',function(){cover.classList.add('has-gate');},{once:true});
    if(!TRIAL)gate.load();
    else { /* the picture of the closed card first, then the film */
      var card=new Image(), begun=false, begin=function(){ if(begun)return; begun=true; setTimeout(function(){ if(!filmStarted)readyDoves(); },350); loadFilm(function(u){ if(finishing)return; gate.src=u; gate.load(); filmIn=true; if(onFilm)onFilm(); else if(!opened)wake1(); document.dispatchEvent(new Event('film-in')); /* js/music.js: the line is free for the song */ }); };
      card.onload=card.onerror=begin; card.src=FILM.poster; setTimeout(begin,800);
    }
    if(TRIAL)edge(0); else bars('#280019');
    if(TRIAL&&OPENING!=='live')trialReport(); /* the grey note: test links only */
  }
  else if(gate&&TRIAL) $('.hero__still').style.backgroundImage='url('+FILM.poster+')'; /* Reduce Motion: the card itself, still, until Enter */
  alignRibbon();
  /* until Enter, the page behind the card takes no focus: a keyboard's Tab walked into it, scrolled it and left a blank screen for the card */
  if(!opened&&!wantOpen)behind(true);
  $('.cover__open').addEventListener('click',open);
  /* first visit (2026-12-24, Sridhar: "the painting jumps and appears"): the card, the painting, the words and Enter come up together in one soft fade, once all of them are ready to draw.
     html.card-wait is set in index.html's head, which also lifts it by itself after 3 s, so nothing can stay hidden. */
  /* the names, "you" and the signature are all one script face. A phone that failed to fetch it once would show them in the plain serif for the whole visit: ask again */
  function scriptFace(left){
    if(!document.fonts||!window.FontFace)return;
    function again(){ if(left<1)return; setTimeout(function(){
      new FontFace('Great Vibes','url(fonts/great-vibes-latin-400-normal.woff2?again='+left+')').load().then(function(f){ document.fonts.add(f); layWords(); },function(){ left--; again(); });
    },(4-left)*1500); }
    document.fonts.load('40px "Great Vibes"').then(layWords,again);
  }
  scriptFace(3);
  if(TRIAL)(function(){
    var root=document.documentElement, pic=new Image(); pic.src=FILM.poster;
    var ready=[pic,still,signs,paper].filter(Boolean).map(function(i){ return i.decode?i.decode().catch(function(){}):0; });
    if(document.fonts&&document.fonts.ready)ready.push(document.fonts.ready);
    Promise.all(ready).then(function(){ requestAnimationFrame(function(){ root.classList.remove('card-wait'); }); });
  })();
  /* the arrow under the date takes you down to the painting of the two of you */
  if(cue) cue.addEventListener('click',function(){
    var to=$('.today:not([hidden])')||$('.together'); if(!to)return;
    var r=to.getBoundingClientRect(), gap=Math.max(24,(innerHeight-r.height)*.19);
    scrollTo({top:Math.max(0,scrollY+r.top-gap),behavior:reduce?'auto':'smooth'});
  });

  addEventListener('resize',function(){alignRibbon();fit();});
  /* some in-app browsers slide their bars in without saying the page was resized */
  if(window.visualViewport)visualViewport.addEventListener('resize',alignRibbon);
  addEventListener('load',alignRibbon); addEventListener('pageshow',alignRibbon); setTimeout(alignRibbon,1200);
  /* 2026-12-26: a phone turned over (or a window dragged from tall to wide). The film's cut and the card's layout are chosen once, for one shape of screen:
     before Enter the page simply starts again in the right one; after Enter only the words' layout follows the screen. */
  var shape=matchMedia('(max-aspect-ratio: 1/1)'), turned=0;
  function onTurn(){
    clearTimeout(turned);
    turned=setTimeout(function(){
      if(!opened&&!wantOpen&&!window.enterTapped){ if(shape.matches!==tall)location.reload(); return; }
      /* 2026-12-27: in some Android in-app browsers the keyboard shrinks the page, which looks like a turn. While a box is being typed in, keep the layout and keep the box in view */
      var at=document.activeElement;
      if(at&&/^(INPUT|TEXTAREA)$/.test(at.tagName)&&!/^(radio|checkbox)$/.test(at.type)){ at.scrollIntoView({block:'center'}); return; }
      gate.style.transform=land.style.transform=''; /* the film was scaled for the old screen: it left the turned page sliding sideways */
      document.documentElement.classList.toggle('wide-film',!shape.matches); fitLines(); dispatchEvent(new Event('scroll'));
    },250);
  }
  if(TRIAL){ if(shape.addEventListener)shape.addEventListener('change',onTurn); else if(shape.addListener)shape.addListener(onTurn); }
  /* 2026-12-23 (Sridhar's screenshot, "it struggled and broke"): iPhone Safari can move the page under the cover even while it is locked. Scrolled away while the film was still loading or playing,
     the page was never set up: no wreath, no reply pill, no language button, on the film's background colour. So leaving the top finishes the opening at once; before Enter the page stays at the top. */
  if(gate) addEventListener('scroll',function(){
    if(finishing||scrollY<innerHeight*.2)return;
    if(!opened){scrollTo(0,0);return;}
    if(reduce)return;
    if(filmStarted){settle();wirePage();} else fallback();
  },{passive:true});
  /* the words come in slowly, while the film is still gliding to its stop */
  /* 2026-12-23 (Sridhar: "smarter" glimmer): one small glint of light, written through the names the way a pen would: along Sridhar, over the ampersand, along Manasa.
     The letters keep their colour and only catch the light as it passes (.names ::after in style.css). It plays once when the names have settled, and once more each time you come back up to them. */
  var glintTl=null;
  function glint(){
    if(!G||reduce||(glintTl&&glintTl.isActive()))return;
    var words=$$('.hero .names .n'), amp=$('.hero .names .amp .rings'); if(words.length<2)return;
    glintTl=G.timeline();
    words.forEach(function(w,k){
      var ch=w.querySelectorAll('.ch'), bits=ch.length?[].slice.call(ch):[w], box=w.getBoundingClientRect(), em=parseFloat(getComputedStyle(w).fontSize);
      var rg=document.createRange(); rg.selectNodeContents(w); var tr=rg.getBoundingClientRect(), pos={x:tr.left-box.left-em*1.3};
      bits.forEach(function(c){ c.dataset.c=c.textContent; c.style.setProperty('--at',(c.getBoundingClientRect().left-box.left).toFixed(1)+'px'); });
      glintTl.add(function(){ w.classList.add('is-glint'); },k)
        .to(pos,{x:tr.right-box.left+em*.1,duration:1.15,ease:'sine.inOut',onUpdate:function(){ w.style.setProperty('--glint',pos.x.toFixed(1)+'px'); }},k)
        .add(function(){ w.classList.remove('is-glint'); });
    });
    if(amp) glintTl.fromTo(amp,{filter:'brightness(1)'},{filter:'brightness(1.4)',duration:.3,yoyo:true,repeat:1,ease:'sine.inOut',clearProps:'filter'},.8);
  }
  function watchGlint(){
    if(!window.IntersectionObserver)return; var away=false;
    new IntersectionObserver(function(es){ var e=es[es.length-1]; if(!e.isIntersecting)away=true; else if(away&&e.intersectionRatio>.9){ away=false; setTimeout(glint,250); } },{threshold:[0,.95]}).observe($('.hero .names'));
  }
  /* test film: the doves draw the next screen on. All the words come in together on the silk, from the right at the doves' own pace, in one long glide that slows softly to rest:
     no ripple, tilt or bounce (Sridhar, 2026-12-23: the wobble was "slightly cartoonish"). PULL = seconds before the film's end when the silk has opened enough to carry them. */
  var PULL=1.68, PACE=W.pace||1, RATE=W.rate||1; /* below 1 on the slower test link (js/config.js), where the words glide in that much slower too */
  function pullIn(late){
    var D=3.2, words=$('.hero__text'), tl=G.timeline(); tl.timeScale(PACE);
    G.set(veil,{opacity:0}); G.set('.hero__text > *, .names .ch, .names .n, .names .amp, .names .nat',{opacity:1,clearProps:'transform'}); /* no transform left on a letter: iPhone would paint it in its own box and slice what hangs over */
    tl.fromTo(words,{x:innerWidth},{x:0,duration:D,ease:'power3.out',clearProps:'transform'},0)
      .to([gate,tint],{opacity:0,duration:.8,ease:'sine.inOut'},.75) /* the film ends on plain ivory; the page's own ivory takes over in any case, so a phone that stalls near the end never leaves a half-drawn picture behind the names (Sridhar's iPhone, 2026-12-23) */
      .add(function(){ if(!finishing){ gate.pause(); settle(); } },PULL+.6)
      .add(function(){ document.documentElement.classList.remove('hero-wait'); filmAway(); },D)
      .fromTo(cue,{opacity:0},{opacity:1,duration:1.4,ease:'sine.inOut'},D-.5) /* from nothing to full in one go; it bobs only from the moment it starts to show (css/trial.css) */
      .add(function(){ glint(); watchGlint(); },D-.1); /* only once they are still */
    tl.time(Math.max(0,late||0));
  }
  function intro(){
    if(TRIAL&&!gate.error&&pin.classList.contains('has-film')){ pullIn(PULL-(filmEnd()-gate.currentTime)*PACE/RATE); return; }
    var tl=G.timeline({defaults:{ease:'power2.out'}});
    tl.to(veil,{opacity:1,duration:1,ease:'sine.inOut'},0)
      .to(gate,{filter:'blur(14px) brightness(.5) saturate(1.1)',duration:1.6,ease:'sine.inOut'},0)
      .to('.hero__text > *:not(.names)',{opacity:1,y:0,duration:1,stagger:.12},.05)
      .to('.names .ch, .names--native .n',{yPercent:0,opacity:1,duration:1.1,stagger:.04,ease:'power3.out',clearProps:'transform'},.15)
      .fromTo('.names .amp',{opacity:0,scale:.6},{opacity:1,scale:1,duration:.9,ease:'back.out(1.6)'},.5)
      .fromTo('.names .nat',{opacity:0,y:8},{opacity:1,y:0,duration:.9,stagger:.1},.6)
      .add(function(){document.documentElement.classList.remove('hero-wait');},1) /* the words hold their own opacity now; the cue may pulse */
      .fromTo(cue,{opacity:0},{opacity:.7,duration:1},1)
      .add(glint,1.75);
    watchGlint();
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
        /* read first, then write: the other way round the browser had to lay the page out again for every dot */
        var h = rail.getBoundingClientRect().top + rail.offsetHeight * st.progress, lit = dots.map(function (d) { return d.getBoundingClientRect().top <= h + 4; });
        rail.style.setProperty('--p', st.progress.toFixed(3));
        dots.forEach(function (d, i) { d.classList.toggle('is-lit', lit[i]); });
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
    /* one reveal style for all text and pictures: rise 24px and fade in over 1.1s, expo-out (2026-12-21) */
    function rise(t, trig, start, stag) { G.from(t, { opacity: 0, y: 24, duration: 1.1, stagger: stag || 0, ease: 'expo.out', scrollTrigger: { trigger: trig, start: start || 'top 92%' } }); }
    rise('.together__frame', '.together', 'top 85%');
    rise('.flip', '.together', 'top 85%');
    $$('.letter > *').forEach(function (n) { rise(n, n); });
    rise('.wreath', '.countdown', 'top 85%');
    rise('.cd > div', '.cd', 'top 90%', .08);
    rise('.venue > *', '.venue', 'top 95%', .08);
    rise('.reply__card', '.reply', 'top 88%');
    ['.days > .h2', '.presence', '.love', '.sign'].forEach(function (x) { rise(x, x); });
  }

  /* ================================================================ language: a quiet glyph that opens into three languages */
  var langBox = $('.lang'), langCur = $('.lang__cur');
  function langKey() { return 'lang:' + (gid || '_'); }
  /* remembered against the guest's set language; no base while a personal link's guest is still unknown */
  function saveLang(m) { try { localStorage.setItem(langKey(), JSON.stringify({ m: m, base: gid && !guest ? null : homeMode })); } catch (e) {} }
  function savedLang() { try { var s = JSON.parse(localStorage.getItem(langKey())); return s && MODES[s.m] ? s : null; } catch (e) { return null; } }
  function urlLang() { var l = params.get('lang'); if (l === 'hi') l = 'hi-en'; return MODES[l] && l !== 'te-en' ? l : null; } /* ?lang=hi is the natural way to write it. ?lang=te-en (the general invite in both) is the site's own English, so a language picked with the button wins over it */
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
  /* 2026-12-27: the paintings have a second copy in a newer format, about half the size (tools/pictures.py). Asked here once whether this phone can show it; if not, it gets the .webp as before.
     In the evening phones get the garland drawn for the dark page, and only that one (it used to be fetched on top of the day's). */
  var avif = false;
  (function () { var i = new Image(); i.onload = function () { avif = i.naturalWidth > 0; }; i.src = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAIQAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAKW1kYXQSAAoIGAA2iAhoNCAyExxHh4Xd0000wsAAAJA1jjx9F1A='; })();
  function pic(u) {
    var on = document.documentElement.classList;
    if (on.contains('dusk')) u = u.replace(on.contains('wide-film') ? '/wreath2.webp' : /\/wreath2(-wide)?\.webp/, '/wreath2-dusk.webp');
    return avif ? u.replace(/\/(together(?:-sm)?|wreath2(?:-wide|-dusk)?|groom|bride|v-\w+|night-arch|temple-gold-sm)\.webp(?:\?v=\d+)?/g, '/$1.avif') : u;
  }
  /* 2027-01-02 (Sridhar: make it fast): the film is whole before it plays, so the line sits idle while it does. The paintings under the names come then, marked unimportant so the song and the doves go first,
     and are on the phone when the guest scrolls. Only fetched here; wake() below still puts them on the page. Not on data saver. */
  var aheadDone = false;
  function paintingsAhead() {
    var c = navigator.connection; if (awake || aheadDone || (c && c.saveData)) return; aheadDone = true;
    $$('.together__art, .host__temple, .wreath__img, .tl img').forEach(function (n) {
      if (!n.dataset.src) return;
      var i = new Image(), set = n.closest('picture'), wide = set && set.querySelector('source'); i.fetchPriority = 'low';
      if (wide && wide.dataset.srcset && matchMedia(wide.media).matches) i.src = pic(wide.dataset.srcset);
      else if (n.dataset.srcset) { i.sizes = n.getAttribute('sizes'); i.srcset = pic(n.dataset.srcset); }
      else i.src = pic(n.dataset.src);
    });
  }
  function wake() {
    awake = true;
    $$('[data-srcset]').forEach(function (n) { n.srcset = pic(n.dataset.srcset); n.removeAttribute('data-srcset'); });
    $$('[data-src]').forEach(function (n) {
      /* 2026-12-27: a painting that comes after its place is already on the screen fades in once it is ready to draw, instead of popping in (on a slow line). One that is there in time shows no difference */
      if (!reduce && n.decode) { n.classList.add('arrives', 'is-coming'); var here = function () { n.classList.remove('is-coming'); }; n.addEventListener('error', here); n.addEventListener('load', function () { n.decode().then(here, here); setTimeout(here, 1500); }); }
      n.src = pic(n.dataset.src); n.removeAttribute('data-src'); });
    $$('[data-poster]').forEach(function (n) { n.poster = n.dataset.poster; n.removeAttribute('data-poster'); });
  }
  function afterOpen() { wake(); watchScroll(); setTimeout(stowAway, 6000); }
  /* the invite without internet (2026-12-28): once the film is over and all is quiet, sw.js is told what this screen uses and keeps it on the phone. Almost all of it is here already, so it costs next to no data.
     js/config.js  offline: false  switches it off for everyone. On a computer's own test server it stays off unless the address has ?offline */
  function stowAway() {
    var sw = navigator.serviceWorker, here = location.protocol === 'https:' || /[?&]offline/.test(location.search);
    if (!sw || !here) return;
    if (!W.offline) { sw.getRegistration('./').then(function (r) { if (r) r.unregister(); }).catch(function () {}); if (window.caches) caches.delete('invite').catch(function () {}); return; }
    sw.register('sw.js', { updateViaCache: 'none' }).then(function () { return sw.ready; }).then(function (r) {
      var c = navigator.connection, root = document.baseURI.replace(/[^\/]*([?#].*)?$/, ''), all = [];
      if (c && c.saveData) return;
      function add(u) { if (!u) return; u = new URL(u, root).href; if (u.indexOf(root) === 0) all.push(u.slice(root.length).split('?')[0]); }
      performance.getEntriesByType('resource').forEach(function (e) { add(e.name); });
      $$('.page img, .page source').forEach(function (n) { if (n.tagName === 'SOURCE' && !(n.srcset && matchMedia(n.media).matches)) return; add(n.getAttribute('src')); (n.srcset || '').split(',').forEach(function (x) { add(x.trim().split(' ')[0]); }); });
      add(tall ? 'assets/art/wreath2.' + (avif ? 'avif' : 'webp') : ''); add(tall ? 'assets/art/wreath2-dusk.' + (avif ? 'avif' : 'webp') : ''); /* the invite may be opened again at another time of day */
      if (vid.poster) add(vid.poster);
      /* 2026-12-28: a Telugu + English guest reads the site in English, so its Telugu letters were never fetched, and the language button had none without signal */
      if ((named() && named().lang || params.get('lang')) === 'te-en') { add('fonts/sree-krushnadevaraya-telugu-400-normal.woff2'); add('fonts/tiro-telugu-telugu-400-normal.woff2'); }
      r.active.postMessage({ keep: all });
    }).catch(function () {});
  }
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
  function replied() { return answeredAll(rg().rsvp && rg().rsvp.answers); } /* no pill once the reply is in */
  function renderNudge() {
    var P = L()[0];
    $('[data-nudge-q]').innerHTML = '<span lang="' + P + '">' + T.nudgeQ[P] + '</span>';
    $('[data-nudge-go]').textContent = T.nudgeGo[P]; $('[data-nudge-go]').lang = P;
    $('[data-nudge-q]').lang = P;
    if (replied()) nudge.classList.remove('is-on');
  }
  var ticking = false;
  function onScroll() {
    var y = scrollY, r = replySec.getBoundingClientRect(), nearReply = r.top < innerHeight * .9 && r.bottom > 0;
    var past = y > Math.max(innerHeight * .85, hero.offsetHeight - innerHeight + 40), atEnd = innerHeight + y > document.documentElement.scrollHeight - 40;
    /* the pill steps aside while a button sits underneath it, so it never covers something a guest might tap */
    var zone = innerHeight - 96, under = $$('.page .pill, .page .flip, .venue__map, .venue__how summary, .tl__loc, .today__go, .today__how, .mapcredit a, .keep__switch, .keep__p.is-on .photos__btn, .keep__p.is-on .ours__nav').some(function (b) { var q = b.getBoundingClientRect(); return q.bottom > zone && q.top < innerHeight && q.width > 0; });
    var card = $('.host__card').getBoundingClientRect(), onCard = card && card.top < zone && card.bottom > zone - 20;
    nudge.classList.toggle('is-on', past && !nearReply && !atEnd && !under && !onCard && !replied());
    /* 2026-12-16: the language coin stays put all the way down to the timeline, then hides (and returns above it) */
    var dsec = document.querySelector('.days'); langBox.classList.toggle('is-beyond', !!dsec && dsec.getBoundingClientRect().top < innerHeight * .55 && !langBox.classList.contains('is-open'));
    /* 2026-12-16: the first time the piano / photo card comes into view, a quick light runs once round its edge
       (piano: the confetti mix, pink to peach to gold; photo card: gold only) */
    [['.piano', 'is-hint'], ['.keep__p.is-on .photos__card', 'is-run']].forEach(function (h) {
      var e = document.querySelector(h[0]);
      if (e && !e.dataset.hint) { var q = e.getBoundingClientRect(); if (q.top < innerHeight * .75 && q.bottom > innerHeight * .25) { e.dataset.hint = '1'; e.classList.add(h[1]); setTimeout(function () { e.classList.remove(h[1]); }, 2600); } }
    });
    ticking = false;
  }
  function watchScroll() { addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true }); onScroll(); }
  nudge.addEventListener('click', function (e) {
    e.preventDefault();
    replySec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });

  /* ================================================================ a secret: double-tap the rings to slip into the creator */
  (function () {
    var last = 0, going = false, warmed = false;
    /* the creator is fetched from the first tap on: its page, then the very files that page asks for (2026-12-27: they used to be fetched under old names, so nothing was ready when the bloom ended) */
    function warm() {
      if (window.Door && !reduce) setTimeout(Door.warm, 0); /* its petals are painted between the two taps */
      if (warmed || !window.fetch) return; warmed = true;
      fetch('create/').then(function (r) { return r.text(); }).then(function (t) {
        (t.match(/(?:css|js)\/[\w-]+\.min\.(?:css|js)\?v=\d+/g) || []).forEach(function (u) { fetch(u).catch(function () {}); });
      }).catch(function () { warmed = false; });
    }
    function go(ringEl) {
      if (going) return; going = true;
      warm();
      var heard = window.filmSong && !filmSong().done && filmSong().loud > 0;
      document.dispatchEvent(new Event('door')); /* js/music.js fades the song */
      if (reduce || !window.Door) { setTimeout(function () { location.href = 'create/'; }, heard ? 1450 : 0); return; } /* no flower to fade under: the page waits for the song */
      /* the flower out of the rings (js/door.js); the creator page carries on from its last frame */
      Door.bloom(ringEl, function () { document.documentElement.style.background = '#97386a'; location.href = 'create/'; });
      ringEl.style.visibility = 'hidden'; /* the turning copy above the petals stands in for it */
    }
    /* back from the creator, Safari brings this page back just as it was left: under the full flower. Put it away (2026-12-27) */
    addEventListener('pageshow', function (e) {
      if (!e.persisted || !going) return; going = false;
      if (window.Door) Door.clear(); document.documentElement.style.background = '';
      document.dispatchEvent(new Event('door-back'));
      var a = $('.hero .names .amp'); if (a) a.style.visibility = '';
    });
    document.addEventListener('dblclick', function (e) { var a = e.target.closest('.names .amp'); if (a) { e.preventDefault(); go(a); } });
    document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('.names .amp')) warm(); }, { passive: true });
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
    var dx = Math.max(0, Math.min(96, rr.right - 6 - r.right)); /* as far right as the card allows: on laptops that is only a few pixels, so it mostly hops */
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
  /* 2026-12-26 (Sridhar: "Tivoli Gardens not appearing for people specific invites"): a guest whose row has no event ticked (Manasa's tab names its day columns
     differently, so the sheet script read none of them) got an invite with no Wedding, no venue and nothing to reply to. Such a guest is shown the wedding.
     Their reply goes in by name, as from the main link: the script would file a reply for a row with no events as "Not Attending". */
  function listed(g) {
    if (!g || (g.events && g.events.length && !g.unlisted)) return g;
    g.events = ['wedding']; g.unlisted = true;
    if (!g.rsvp) try { g.rsvp = JSON.parse(localStorage.getItem('rsvp:unlisted:' + gid)); } catch (e) {}
    return g;
  }
  function apply(g) {
    listed(g);
    if (g && mine) g.rsvp = mine; /* a lookup made before they replied must not bring the empty form back */
    guest = g;
    homeMode = siteLang(g && MODES[g.lang] ? g.lang : linkGuest ? linkGuest.lang : 'en');
    /* the visitor's own switch wins on later visits, unless the guest's language was since changed in the creator.
       A failed lookup (no guest) keeps the visitor's choice. */
    var saved = savedLang();
    if (saved && g && saved.base && siteLang(saved.base) !== homeMode) saved = null; /* only a tap on the button is ever saved, so one made while the site still opened in Telugu is kept */
    mode = picked || urlLang() || (saved ? saved.m : homeMode);
    if (picked) saveLang(picked); /* switched while the guest was still loading: keep it, against the now-known language */
    render();
    var kept = unsentReply();
    if (kept && !handled && !resending && !form.querySelector('.btn').disabled) restore(kept);
    if (!ready) { ready = true; document.documentElement.classList.remove('wait'); if (wantOpen || window.enterTapped || params.has('open')) open(); }
  }
  var cached = null;
  if (gid) { try { cached = JSON.parse(localStorage.getItem('guest:' + gid)); } catch (e) {} }
  if (!gid) apply(null);
  else if (cached) apply(cached);
  else if (linkGuest) apply(null);
  else if (window.enterTapped) open(); /* tapped before this script came: do not wait for the name either */
  var late = gid && !cached ? setTimeout(function () { if (!ready) apply(null); }, 8000) : 0; /* never leave a guest staring at a blank tag */
  /* what the sheet said: the page is written again with it */
  function found(g) {
    var was = unknown(), sheetHas = g ? g.rsvp || null : g === false ? null : undefined; /* read before listed() adds this phone's own */
    if (g) { gone = false; try { localStorage.setItem('guest:' + gid, JSON.stringify(g)); } catch (e) {} }
    else if (g === false) gone = true;
    if (g || !ready || (was && !unknown())) { apply(g || cached); if (opened && ST) ST.refresh(); } /* the days may be longer now */
    resend(sheetHas);
  }
  function lookUp() { load().then(function (g) { clearTimeout(late); found(g); }); }
  if (gid) {
    lookUp();
    /* still unknown and the line is back, or the guest has come back to the page: ask again */
    var again = function () { if (!document.hidden && unknown() && ready) lookUp(); };
    addEventListener('online', again); document.addEventListener('visibilitychange', again);
  }
  if (!gid) resend();
  function chase() { if (document.hidden || !unsentReply() || handled) return; if (gid) lookUp(); else resend(); }
  addEventListener('online', chase); document.addEventListener('visibilitychange', chase);
})();
