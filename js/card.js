/* The invite as a picture: the card that goes by the Image button (and its video frames) and the sticker. Drawn on a canvas for one guest.
   g is the guest as js/create.js hands it out (hosted(g): host = whose parents invite, herFirst = whose name comes first). Split out of js/create.js, 2027-01-02. */
(function () {
  'use strict';
  var T = window.T;
  var IMG = {}, fontsReady = null;
  function loadImg(name, ext) { return window.Share.picture(IMG, name, ext); }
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
    var NK = window.Share.brideFirst(g) ? ['bride', 'groom'] : ['groom', 'bride'], only = !two && P !== 'en'; /* Telugu alone: the names in Telugu, as on the site */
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
      var sn = (window.Share.brideFirst(g) ? ['bride', 'groom'] : ['groom', 'bride']).map(function (k) { return T[k][SL]; });
      ctx.fillText(sn[0], 190, 470, 100); ctx.fillText(sn[1], 322, 470, 100);
      ctx.font = '400 30px "Great Vibes"'; ctx.fillText('&', 253, 472); ctx.restore();
      return new Promise(function (res) { c.toBlob(function (b) { res(b && b.type === 'image/webp' ? b : null); }, 'image/webp', .92); })
        .then(function (b) { return b || new Promise(function (res) { c.toBlob(res, 'image/png'); }); });
    });
  }
  window.Card = { ready: ready, draw: drawCard, blob: cardBlob, sticker: stickerBlob, petals: makePetals, step: stepPetals };
})();
