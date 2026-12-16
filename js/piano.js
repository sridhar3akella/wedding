/* 2026-12-16: the tiny piano under the signature, now a full sargam octave: Sa Re Ga Ma Pa Dha Ni Sa'.
   Sound only ever starts from a tap (iOS needs the gesture); no background audio (Sridhar's rule).
   Keys: gold beads mark Sa, Ga, Pa and the high Sa (the sweetest notes). The round gold button on the
   right of the piano plays one wedding-feel melody through the keys, and the keys light as it plays.
   Everything lives in this file and css/piano.css. */
(function () {
  'use strict';
  var fin = document.querySelector('.fin'), sign = fin && fin.querySelector('.sign');
  if (!fin || !sign) return;

  var LABELS = {
    en: ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni', 'Sa'],
    te: ['స', 'రి', 'గ', 'మ', 'ప', 'ద', 'ని', 'స'],
    hi: ['सा', 'रे', 'ग', 'म', 'प', 'ध', 'नि', 'सा']
  };
  var HEAD = { en: 'add a note to our song', te: 'మా పాటకు ఒక స్వరం', hi: 'हमारे गीत में एक स्वर' };
  var PLAY = { en: 'Play Muddugare Yashoda', te: 'ముద్దుగారే యశోద వినండి', hi: 'मुद्दुगारे यशोदा सुनिए' };
  /* C major, the sargam octave: C5 D5 E5 F5 G5 A5 B5 C6 */
  var FREQ = [523.25, 587.33, 659.26, 698.46, 783.99, 880.0, 987.77, 1046.5];
  var BEAD = [0, 2, 4, 7]; /* Sa, Ga, Pa, Sa': the sweetest notes carry a gold bead */
  /* Muddugare Yashoda, Annamacharya's kriti (15th century, public domain), raga Kurinji = the major scale.
     The hook, "mud-du-ga-re ya-sho-da" = Ga Ga Ga Re Ga Re Sa, as written on karnatik.com; sung twice, then home to Sa'. [key, beats] */
  var TUNE = [[2, .5], [2, .5], [2, .5], [1, .5], [2, 1], [1, 1], [0, 2],
              [2, .5], [2, .5], [2, .5], [1, .5], [2, 1], [1, 1], [0, 1], [7, 3]];
  var BPM = 84;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var box = document.createElement('div');
  box.className = 'piano';
  box.innerHTML =
      '<p class="piano__head"><span class="piano__head-t"></span></p>' +
      '<div class="piano__case" role="group">' +
        '<div class="piano__keys">' +
        FREQ.map(function (f, i) {
          return '<button type="button" class="piano__key' + (BEAD.indexOf(i) > -1 ? ' piano__key--tune' : '') + '" data-k="' + i + '"><span class="piano__sw"></span></button>';
        }).join('') +
        '</div>' +
        '<button type="button" class="piano__play"><span class="piano__tri" aria-hidden="true"></span></button>' +
      '</div>';
  sign.insertAdjacentElement('afterend', box);
  var keys = [].slice.call(box.querySelectorAll('.piano__key')), play = box.querySelector('.piano__play'), head = box.querySelector('.piano__head-t'), kb = box.querySelector('.piano__keys');

  function lang() { var l = document.documentElement.lang; return LABELS[l] ? l : 'en'; }
  function label() {
    var l = lang();
    head.textContent = HEAD[l]; head.lang = l;
    play.setAttribute('aria-label', PLAY[l]);
    box.querySelector('.piano__case').setAttribute('aria-label', HEAD[l]);
    keys.forEach(function (k, i) { var s = k.firstChild; s.textContent = LABELS[l][i]; s.lang = l; k.setAttribute('aria-label', LABELS.en[i]); });
  }
  label();
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  /* ---------- sound: a soft-hammered grand, synthesised (no files to load) ---------- */
  var ctx, out, wet;
  function audio() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .005; comp.release.value = .3;
    out = ctx.createGain(); out.gain.value = .6;
    var tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 7000; tone.Q.value = .3;
    out.connect(tone); tone.connect(comp); comp.connect(ctx.destination);
    /* a warm hall: a 3.4s stereo tail of dark decaying noise, with a little pre-delay */
    var len = Math.round(ctx.sampleRate * 3.4), pre = Math.round(ctx.sampleRate * .018), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = ir.getChannelData(c), lp = 0;
      for (var n = pre; n < len; n++) { var x = (n - pre) / (len - pre); lp += ((Math.random() * 2 - 1) - lp) * (.5 - .4 * x); d[n] = lp * Math.pow(1 - x, 2.6) * 1.6; }
    }
    var verb = ctx.createConvolver(); verb.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = .5;
    wet.connect(verb); verb.connect(comp);
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }

  /* partial ratio (slightly stretched, like real strings), level, fade seconds */
  var PARTIALS = [[1, 1, 3.2], [2.003, .42, 2], [3.008, .2, 1.3], [4.016, .1, .9], [5.03, .05, .6], [6.05, .025, .4], [8.1, .01, .25]];
  function note(f, when, vel, dur, dest) {
    var a = audio(); if (!a) return;
    var t = Math.max(a.currentTime, when || 0) + .005, v = (vel || 1) * .22 * Math.pow(523.25 / f, .3) * (.94 + Math.random() * .12);
    var hold = dur || 0;
    var bus = a.createGain(), sink = dest || out, wsink = dest || wet; bus.gain.value = v;
    /* a pianist's touch: bright at the strike, mellowing as it rings */
    var br = a.createBiquadFilter(); br.type = 'lowpass'; br.Q.value = .5;
    br.frequency.setValueAtTime(Math.min(f * 9, 9000), t); br.frequency.setTargetAtTime(f * 2.4, t + .02, .45);
    var pan = a.createStereoPanner ? a.createStereoPanner() : null;
    if (pan) { pan.pan.value = Math.max(-.45, Math.min(.45, (Math.log(f / 740) / Math.LN2) * .6)); bus.connect(br); br.connect(pan); pan.connect(sink); pan.connect(wsink); }
    else { bus.connect(br); br.connect(sink); br.connect(wsink); }
    PARTIALS.forEach(function (p, i) {
      var o = a.createOscillator(), g = a.createGain(), life = p[2] * (hold ? 1 + hold * .12 : 1);
      o.type = 'sine'; o.frequency.value = f * p[0];
      o.detune.value = (Math.random() - .5) * 6;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(p[1], t + .005 + i * .0015);
      g.gain.setTargetAtTime(p[1] * .5, t + .02, .06);
      g.gain.setTargetAtTime(0, t + .1, life / 3.4);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + life * 1.7 + .2);
    });
    /* the pair of strings, a few cents apart: the slow shimmer of a real piano */
    [-5, 4].forEach(function (cents, j) {
      var o = a.createOscillator(), g = a.createGain();
      o.frequency.value = f; o.detune.value = cents;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .01); g.gain.setTargetAtTime(0, t + .08, .9 + j * .25);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 5.5);
    });
    /* the felt of the hammer */
    var nb = a.createBuffer(1, Math.round(a.sampleRate * .035), a.sampleRate), nd = nb.getChannelData(0);
    for (var k = 0; k < nd.length; k++) nd[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / nd.length, 2);
    var ns = a.createBufferSource(), nf = a.createBiquadFilter(), ng = a.createGain();
    ns.buffer = nb; nf.type = 'bandpass'; nf.frequency.value = f * 2.2; nf.Q.value = 1; ng.gain.value = .1;
    ns.connect(nf); nf.connect(ng); ng.connect(bus); ns.start(t);
    setTimeout(function () { bus.disconnect(); }, 7000);
  }
  /* a soft low Sa, held under the tune like a tanpura */
  function drone(when, secs, dest) {
    var a = audio(); if (!a) return;
    var t = Math.max(a.currentTime, when || 0);
    [[261.63, .05], [392.0, .028], [523.25, .016]].forEach(function (p) {
      var o = a.createOscillator(), g = a.createGain();
      o.type = 'triangle'; o.frequency.value = p[0];
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p[1], t + 1.2);
      g.gain.setValueAtTime(p[1], t + secs - .2); g.gain.linearRampToValueAtTime(0, t + secs + 2.2);
      o.connect(g); g.connect(dest || out); o.start(t); o.stop(t + secs + 2.4);
    });
  }

  /* ---------- look ---------- */
  function press(i, ms) {
    var k = keys[i]; k.classList.add('is-down');
    clearTimeout(k._up); k._up = setTimeout(function () { k.classList.remove('is-down'); }, ms || 170);
  }
  function floatNote(i, big) {
    if (still) return;
    var k = keys[i], s = document.createElement('span');
    s.className = 'piano__note' + (big ? ' piano__note--big' : '');
    s.textContent = big ? '♫' : '♪';
    s.style.left = (k.offsetLeft + k.offsetWidth / 2) + 'px';
    s.style.setProperty('--dx', (Math.random() * 16 - 8).toFixed(1) + 'px');
    kb.appendChild(s);
    setTimeout(function () { s.remove(); }, 1700);
  }

  /* ---------- play ---------- */
  function strike(i) { note(FREQ[i]); press(i); floatNote(i); }

  var playing = false;
  play.addEventListener('click', function () {
    var a = audio(); if (!a || playing) return;
    playing = true; play.classList.add('is-playing'); box.classList.add('is-bloom');
    var beat = 60 / BPM, t0 = a.currentTime + .15, at = 0, total = 0;
    TUNE.forEach(function (n) { total += n[1] * beat; });
    /* the whole tune goes through its own bus, so it can be faded out and cut cleanly when it ends */
    var bus = a.createGain(); bus.gain.value = 1; bus.connect(out); bus.connect(wet);
    drone(t0, total, bus);
    TUNE.forEach(function (n, idx) {
      var i = n[0], when = t0 + at, last = idx === TUNE.length - 1;
      note(FREQ[i], when, last ? 1.05 : 1, n[1], bus);
      if (last) note(FREQ[0] / 2, when, .7, 0, bus);
      setTimeout(function () { press(i, Math.max(240, n[1] * beat * 700)); floatNote(i, last); }, Math.max(0, (when - a.currentTime) * 1000));
      at += n[1] * beat;
    });
    var end = t0 + total + 1.6; /* let the last Sa ring for a moment, then fade it to silence */
    bus.gain.setValueAtTime(1, end); bus.gain.linearRampToValueAtTime(0, end + .5);
    setTimeout(function () { try { bus.disconnect(); } catch (e) {} }, (end + .7 - a.currentTime) * 1000);
    setTimeout(function () { playing = false; play.classList.remove('is-playing'); box.classList.remove('is-bloom'); keys.forEach(function (k) { k.classList.remove('is-down'); }); }, (end - a.currentTime) * 1000);
  });

  keys.forEach(function (k, i) {
    k.addEventListener('pointerdown', function (e) { if (e.button > 0) return; e.preventDefault(); k._ptr = true; strike(i); });
    k.addEventListener('click', function () { if (k._ptr) { k._ptr = false; return; } strike(i); }); /* keyboard */
  });
})();
