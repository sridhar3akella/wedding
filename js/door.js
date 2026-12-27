/* The secret door (2026-12-28, Sridhar: "The petals all get lost and don't look good"): a double tap on the rings opens one large flower out of them, petal by petal, until it fills the screen; the creator page
   comes up under that same flower, which then lets go: the outer petals part, the inner ones tumble down over the page.
   One drawing, two pages. Every petal's place is worked out from the clock alone (T: since the tap, u: since it let go), so the creator page can carry on from the very frame the invite left off on.
   In js/site.min.js for the invite, and by itself (js/door.min.js) in the head of create/index.html, where it draws before the page's first paint. */
(function () {
  var TAU = Math.PI * 2, KEY = 'door', LEAVE = 1.6, RINGS = 11, N = 11, STEP = 1.36, SPR = 384;
  /* heart to edge, each: base, body, tip. The site's own gold, peach, rose and berry */
  var TINTS = [['#d98a3c', '#f9cf7e', '#fff0c4'], ['#dc7a52', '#fbb987', '#ffe6c6'], ['#cf5f63', '#f99f86', '#ffd9c4'], ['#b94a70', '#ee8a97', '#fdcfcd'], ['#9c3a68', '#d9739a', '#f6bccb'], ['#87305f', '#c4628f', '#ecaac3'], ['#742450', '#ac4a7b', '#dc91b2']];
  var LOOSE = [['#e9a48f', '#fde0d2', '#fffaf3'], ['#d9718f', '#f9c1cd', '#fff0ee'], ['#d99a3a', '#fbdc8c', '#fff6d6']];
  var cv, x, dpr, W, H, O, far, petals, loose, dust, sprites = {}, raf = 0, last = 0, T = 0, u = -1, onLeave = null, left = false, ring = null, rough = 0, seen = 0, spent = 0;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function out(v) { v = 1 - clamp(v); return 1 - v * v * v; }
  function soft(v) { v = clamp(v); return v * v * (3 - 2 * v); }
  function dice(s) { return function () { s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* one petal, painted once: a broad rose petal standing on its base, 1 unit tall, with its own shade under it so each one stands clear of the next */
  function sprite(name, C, v, S) {
    S = S || SPR; var k = name + v + '-' + S, c = sprites[k]; if (c) return c;
    c = sprites[k] = document.createElement('canvas'); c.width = c.height = S; var g = c.getContext('2d'), q = S / 1.24, d = v ? .05 : -.04;
    g.setTransform(q, 0, 0, q, S / 2, S * 1.1 / 1.24); /* base at 0,0, tip near 0,-1 */
    function shape() { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(.2, -.08, .5, -.36, .49, -.66); g.bezierCurveTo(.48, -.9, .27, -1.01, .08 + d, -.955); g.quadraticCurveTo(d, -.93, -.08 + d, -.965); g.bezierCurveTo(-.3, -1.01, -.49, -.88, -.49, -.63); g.bezierCurveTo(-.49, -.34, -.2, -.08, 0, 0); }
    g.save(); g.shadowColor = 'rgba(74,14,48,.5)'; g.shadowBlur = S * .035; g.shadowOffsetY = S * .006; shape(); g.fillStyle = C[1]; g.fill(); g.restore();
    g.save(); shape(); g.clip();
    var a = g.createRadialGradient(0, -.02, .05, 0, -.1, .98); a.addColorStop(0, C[0]); a.addColorStop(.3, C[0]); a.addColorStop(.66, C[1]); a.addColorStop(1, C[2]); g.fillStyle = a; g.fillRect(-1, -1.2, 2, 1.4);
    /* veins, fanning from the base */
    g.lineWidth = .005; for (var i = -4; i <= 4; i++) { g.strokeStyle = i % 2 ? 'rgba(255,255,255,.13)' : 'rgba(96,20,60,.10)'; g.beginPath(); g.moveTo(i * .008, -.05); g.quadraticCurveTo(i * .1, -.45, i * .105 + d * .5, -.97); g.stroke(); }
    /* light from the left, a cupped middle, a turned right side */
    a = g.createLinearGradient(-.5, 0, .5, 0); a.addColorStop(0, 'rgba(255,255,255,.3)'); a.addColorStop(.3, 'rgba(255,255,255,0)'); a.addColorStop(.62, 'rgba(90,20,55,0)'); a.addColorStop(1, 'rgba(90,20,55,.2)'); g.fillStyle = a; g.fillRect(-1, -1.2, 2, 1.4);
    a = g.createRadialGradient(-.1, -.7, 0, -.1, -.7, .34); a.addColorStop(0, 'rgba(255,255,255,.2)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(-1, -1.2, 2, 1.4);
    /* the lip: a fine lit edge */
    g.lineWidth = .022; g.strokeStyle = 'rgba(255,250,240,.5)'; shape(); g.stroke(); g.restore();
    return c;
  }
  function warm() { for (var i = 0; i < TINTS.length; i++) for (var v = 0; v < 2; v++) { if (i) sprite('t' + i, TINTS[i], v); if (i < 4) sprite('t' + i, TINTS[i], v, 160); } for (i = 0; i < LOOSE.length; i++) sprite('l' + i, LOOSE[i], 0, 128); }

  function plan(seed) {
    var r = dice(seed), j, i; petals = []; loose = []; dust = [];
    var R0 = far * 1.42 / Math.pow(STEP, RINGS - 1);
    for (j = RINGS - 1; j >= 0; j--) for (i = 0; i < N; i++) { /* the outermost first: it lies underneath */
      var f = j / (RINGS - 1) * (TINTS.length - 1) + (r() - .5) * .7;
      petals.push({ j: j, a: (i + (j % 2) * .5) / N * TAU + j * .13 + (r() - .5) * .1, R: R0 * Math.pow(STEP, j) * (.95 + r() * .1), d: (RINGS - 1 - j) * .05 + r() * (j > 7 ? .015 : .05), k: 't' + Math.max(0, Math.min(TINTS.length - 1, Math.round(f))), c: Math.max(0, Math.min(TINTS.length - 1, Math.round(f))), v: r() < .5 ? 0 : 1, S: j < 5 ? 160 : 0, r1: r(), r2: r(), r3: r() });
    }
    for (i = 0; i < 26; i++) loose.push({ a: i * 2.39996 + r() * .5, d: .02 + r() * .5, s: (.34 + .66 * Math.sqrt((i + .5) / 26)) * far * .82, z: 22 + r() * 26, c: i % 5 === 4 ? 2 : i % 2, w: r() * TAU, r1: r(), r2: r(), r3: r() });
    for (i = 0; i < 26; i++) dust.push({ a: i * 2.39996, s: Math.sqrt((i + .5) / 26), r1: r(), r2: r() });
  }
  function size() {
    var b = cv.getBoundingClientRect(); W = b.width || innerWidth; H = b.height || innerHeight; dpr = Math.min(devicePixelRatio || 1, W * H > 9e5 ? 1.25 : 1.5, rough || 9); /* soft, moving petals: finer than this shows no difference and costs a phone twice the work */
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    far = Math.hypot(Math.max(O.x, W - O.x), Math.max(O.y, H - O.y));
  }
  function sheet(px, py, seed) {
    cv = document.createElement('canvas'); cv.className = 'door'; cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;height:100lvh;z-index:100;pointer-events:none';
    (document.body || document.documentElement).appendChild(cv); x = cv.getContext('2d'); O = { x: px, y: py }; size(); plan(seed);
  }
  function put(s, px, py, a, sx, sy, cut) { /* a petal with its base at px,py, pointing along a; cut: how much of it, from the base, lies hidden under the next ring and need not be drawn */
    var c = Math.cos(a + Math.PI / 2), n = Math.sin(a + Math.PI / 2), D = dpr; x.setTransform(c * sx * D, n * sx * D, -n * sy * D, c * sy * D, px * D, py * D); if (cut > .1) x.drawImage(s, 0, 0, s.width, s.width * (1.1 - cut) / 1.24, -.62, -1.1, 1.24, 1.1 - cut); else x.drawImage(s, -.62, -1.1, 1.24, 1.24);
  }

  function draw() {
    var i, p, spin = .06 * T, go = u > 0 ? u : 0; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, cv.width, cv.height);
    var tips = []; for (i = 0; i < petals.length; i++) { p = petals[i]; tips[p.j] = Math.min(tips[p.j] || 1e9, p.R * out(Math.pow(clamp((T - p.d) / 1.2), 1.3))); }
    for (i = 0; i < petals.length; i++) { p = petals[i];
      var e = out(Math.pow(clamp((T - p.d) / 1.2), 1.3)); if (e <= 0) continue;
      var b = p.j ? .1 : 0, a = p.a + spin - (1 - e) * 1.25, R = p.R * e * (1 + .008 * Math.sin(T * 1.5 + p.j)), wide = R * .8 * (.4 + .6 * e), c = Math.cos(a), n = Math.sin(a);
      if (!go) { put(sprite(p.k, TINTS[p.c], p.v, p.S), O.x + c * R * b, O.y + n * R * b, a, wide, R * .9, p.j ? (tips[p.j - 1] * .56 / R - .1) / .9 : 0); continue; }
      if (p.j > 4) { /* the big ones part: outwards and round, the way they came */
        var q = clamp((go - p.r1 * .16) / 1.25); if (q >= 1) continue; q = q * q * (1.6 - .6 * q);
        var far2 = far * (1.35 + .3 * p.r2) * q; a += q * (.35 + .4 * p.r3); c = Math.cos(a); n = Math.sin(a);
        put(sprite(p.k, TINTS[p.c], p.v, p.S), O.x + c * (R * .1 + far2), O.y + n * (R * .1 + far2), a + q * (p.r2 - .5), wide * (1 - .25 * q), R * .9, p.j > 5 && go < .3 ? ((tips[p.j - 1] * .56 / R - .1) / .9) * (1 - go / .3) : 0); continue;
      }
      /* the heart of the flower comes loose and falls (its smallest petals only melt away, or the page would be full of crumbs) */
      if (p.j === 0) { x.globalAlpha = 1 - soft(go / .3); if (x.globalAlpha > 0) put(sprite(p.k, TINTS[p.c], p.v, p.S), O.x, O.y, a, wide, R * .9); x.globalAlpha = 1; continue; }
      fall(sprite(p.k, TINTS[p.c], p.v, p.S), O.x + c * R * .1, O.y + n * R * .1, a, wide, R * .9, go - .05 - (4 - p.j) * .04 - p.r1 * .2, far * (.22 + .5 * p.r2), p, 1);
    }
    /* gold at the very middle, as the rings settle into it */
    var h = out((T - .95) / .6); if (h > 0) for (i = 0; i < dust.length; i++) { p = dust[i];
      var m = far * .021, g2 = go ? 1 - Math.exp(-2.2 * go) : 0, rr = m * p.s * h + g2 * far * (.2 + .55 * p.r1), da = p.a + spin, al = go ? 1 - clamp((go - .5 - p.r2 * .7) / .7) : h; if (al <= 0) continue;
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.globalAlpha = al; x.fillStyle = p.r1 < .5 ? '#fff3c9' : '#eebb55'; x.beginPath(); x.arc(O.x + Math.cos(da) * rr, O.y + Math.sin(da) * rr + 70 * go * go * p.r2, m * (.085 + .09 * p.r2) * (go ? .8 : 1), 0, TAU); x.fill(); }
    x.globalAlpha = 1;
    /* pale petals that fly ahead of the flower and float in front of it */
    for (i = 0; i < loose.length; i++) { p = loose[i]; var t = T - p.d; if (t <= 0) continue;
      var o = 1 - Math.exp(-2.3 * t), aa = p.a + spin * 1.5 + (1 - o) * -.9, s = p.s * o, z = p.z * (.45 + .55 * o) * (W > 700 ? 1.35 : 1);
      var turn = Math.cos(p.w + t * (1.6 + p.r1)); turn = (turn < 0 ? -1 : 1) * (.35 + .65 * Math.abs(turn));
      fall(sprite('l' + p.c, LOOSE[p.c], 0, 128), O.x + Math.cos(aa) * s, O.y + Math.sin(aa) * s, p.w + t * (p.r2 - .5) * 1.8, z * turn, z, go - p.r3 * .25, far * .16, p, 0);
    }
  }
  function fall(s, px, py, a, w, h, t, reach, p, flip) {
    if (t > 0) {
      var o = 1 - Math.exp(-2.4 * t), dx = px - O.x, dy = py - O.y, l = Math.hypot(dx, dy) || 1, big = Math.min(1, 74 / h); /* no petal lands on the page larger than a petal */
      px += dx / l * reach * o + Math.sin(t * 2.4 + p.r3 * TAU) * 16 * t; py += dy / l * reach * o + (260 + 170 * p.r1) * t * t * (1 - .12 * t);
      a += (p.r2 - .5) * 4.5 * t; if (flip) w *= .3 + .7 * Math.abs(Math.cos(t * (2 + 1.5 * p.r1))); var k = 1 + (big - 1) * soft(t / .7); w *= k; h *= k;
      if (py - h > H + 20) return; var al = 1 - clamp((t - 1.7) / .5); if (al <= 0) return; x.globalAlpha = al;
    }
    put(s, px, py, a, w, h); x.globalAlpha = 1;
  }

  function tick(now) {
    var was = last, dt = last ? Math.min(.08, Math.max(0, now - last) / 1000) : 1 / 60; last = now; T += dt; if (u >= 0) u += dt; /* a slow phone sees every step, a little later, never a jump */
    if (was && !left && ++seen > 2) { spent = Math.min(spent || 1e4, now - was); if (seen === 6) { var r2 = spent > 80 ? .6 : spent > 40 ? 1 : 9; seen = 2; spent = 0; /* the quickest of four frames: one hiccup does not count */ if (r2 < (rough || 9)) { rough = r2; size(); } } } /* a phone that cannot keep up gets a softer flower, not a stuttering one */
    draw();
    if (ring) { var r = soft(T / 1.15), f = 1 - soft((T - 1.05) / .4); ring.style.transform = 'rotate(' + (360 * r).toFixed(1) + 'deg) scale(' + (1 + .5 * soft(T / .6) - .9 * soft((T - 1) / .45)).toFixed(3) + ')'; ring.style.opacity = f.toFixed(3); }
    if (!left && onLeave && T >= LEAVE) { left = true; save(); onLeave(); }
    if (u > 2.7) { clear(); return; }
    raf = requestAnimationFrame(tick);
  }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ x: O.x, y: O.y, T: T, s: seed, r: rough })); } catch (e) {} }
  function clear() { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; if (cv) cv.remove(); if (ring) ring.remove(); cv = ring = null; onLeave = null; left = false; u = -1; T = 0; seen = spent = 0; }

  var seed = 7;
  window.Door = {
    warm: warm, clear: clear,
    bloom: function (el, leave) {
      clear(); var pic = el.querySelector('img') || el, r = pic.getBoundingClientRect(); sheet(r.left + r.width / 2, r.top + r.height / 2, seed);
      ring = pic.cloneNode(true); ring.style.cssText = 'position:fixed;margin:0;max-width:none;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;z-index:101;pointer-events:none;filter:drop-shadow(0 0 5px rgba(255,236,190,.75)) drop-shadow(0 1px 2px rgba(80,20,50,.6))'; document.body.appendChild(ring);
      onLeave = leave; raf = requestAnimationFrame(tick);
    }
  };
  addEventListener('pagehide', function () { if (left && cv) save(); });

  /* the other side: the creator page opens under the same flower */
  if (document.documentElement.hasAttribute('data-door')) {
    var from = null; try { from = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) {}
    if (!from || !(from.T > 0) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.documentElement.classList.add('through'); T = from.T; rough = from.r || 0; sheet(from.x, from.y, from.s); draw(); raf = requestAnimationFrame(tick);
    var open = function () { if (u < 0) u = 0; };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', open); else open();
    setTimeout(open, 4000); /* a page that never finishes loading is still uncovered */
  }
})();
