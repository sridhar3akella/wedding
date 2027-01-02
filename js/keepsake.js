/* The last section of the invite: the Registry, Photos and Us cards, their slider, and the row of pictures of the two. Split out of js/invite.js, 2027-01-02. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = window.Dom.$, $$ = window.Dom.$$;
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
  window.Keepsake = { links: keepLinks };
})();
