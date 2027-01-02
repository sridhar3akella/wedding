/* Falling petals: a burst on a happy moment (Petals.burst), and a few that lift in while the guest scrolls below the names. Split out of js/invite.js, 2027-01-02. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = window.Dom.$;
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
  window.Petals = { burst: burst };
})();
