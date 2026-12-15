/* 2026-12-15: a tiny five-key piano at the close of the letter (Sridhar: no background audio,
   but a tiiiny piano that plays a beautiful note, with a cute three-note tune).
   The five keys are Sa Re Ga Pa Dha: raga Mohanam, the same five notes as the major pentatonic,
   so any order a guest taps sounds sweet. Sound only ever starts from a tap (iOS needs the gesture).
   The tune is Sa, Ga, Pa: tapping the caption under the keys plays it, and a guest who plays it themselves
   gets a soft high Sa that rings on after it, with a few gold notes floating up.
   Everything lives in this file and css/piano.css. */
(function () {
  'use strict';
  var fin = document.querySelector('.fin'), sign = fin && fin.querySelector('.sign');
  if (!fin || !sign) return;

  var LABELS = {
    en: ['Sa', 'Re', 'Ga', 'Pa', 'Dha'],
    te: ['స', 'రి', 'గ', 'ప', 'ద'],
    hi: ['सा', 'रे', 'ग', 'प', 'ध']
  };
  var CAPTION = { en: 'play us a little tune', te: 'మా కోసం ఒక చిన్న రాగం', hi: 'हमारे लिए एक छोटी धुन' };
  var PLAY = { en: 'Play the tune', te: 'రాగం వినండి', hi: 'धुन सुनिए' };
  /* C5 D5 E5 G5 A5, and the high Sa (C6) that answers the tune */
  var FREQ = [523.25, 587.33, 659.26, 783.99, 880.0], HIGH_SA = 1046.5;
  var TUNE = [0, 2, 3]; /* Sa, Ga, Pa */
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var box = document.createElement('div');
  box.className = 'piano';
  box.innerHTML =
      '<div class="piano__case" role="group">' +
        FREQ.map(function (f, i) {
          return '<button type="button" class="piano__key' + (TUNE.indexOf(i) > -1 ? ' piano__key--tune' : '') + '" data-k="' + i + '"><span class="piano__sw"></span></button>';
        }).join('') +
      '</div>' +
    '<button type="button" class="piano__play"><span class="piano__tri" aria-hidden="true"></span><span class="piano__cap"></span></button>';
  sign.insertAdjacentElement('afterend', box);
  var keys = [].slice.call(box.querySelectorAll('.piano__key')), play = box.querySelector('.piano__play'), cap = box.querySelector('.piano__cap');

  function lang() { var l = document.documentElement.lang; return LABELS[l] ? l : 'en'; }
  function label() {
    var l = lang();
    cap.textContent = CAPTION[l]; cap.lang = l;
    play.setAttribute('aria-label', PLAY[l]);
    box.querySelector('.piano__case').setAttribute('aria-label', CAPTION[l]);
    keys.forEach(function (k, i) { var s = k.firstChild; s.textContent = LABELS[l][i]; s.lang = l; k.setAttribute('aria-label', LABELS.en[i]); });
  }
  label();
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  /* ---------- sound: a warm, soft-hammered tone, synthesised (no files to load) ---------- */
  var ctx, out, wet;
  function audio() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .25;
    out = ctx.createGain(); out.gain.value = .55;
    var tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 4200; tone.Q.value = .4;
    out.connect(tone); tone.connect(comp); comp.connect(ctx.destination);
    /* a small room: a short, dark, stereo tail made from decaying noise */
    var len = Math.round(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = ir.getChannelData(c), lp = 0;
      for (var n = 0; n < len; n++) { lp += ((Math.random() * 2 - 1) - lp) * .32; d[n] = lp * Math.pow(1 - n / len, 3.2); }
    }
    var verb = ctx.createConvolver(); verb.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = .34;
    wet.connect(verb); verb.connect(comp);
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }

  /* partial ratio, level, how fast it fades (s): a bell-ish piano, soft at the top */
  var PARTIALS = [[1, 1, 2.6], [2, .32, 1.3], [3, .11, .8], [4.01, .05, .5], [5.03, .022, .35]];
  function note(f, when, vel) {
    var a = audio(); if (!a) return;
    var t = Math.max(a.currentTime, when || 0) + .005, v = (vel || 1) * .26 * Math.pow(523.25 / f, .35);
    var bus = a.createGain(); bus.gain.value = v; bus.connect(out); bus.connect(wet);
    PARTIALS.forEach(function (p, i) {
      var o = a.createOscillator(), g = a.createGain();
      o.type = 'sine'; o.frequency.value = f * p[0];
      if (i === 0) o.detune.value = 2;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(p[1], t + .006 + i * .002);
      g.gain.setTargetAtTime(p[1] * .55, t + .03, .05);
      g.gain.setTargetAtTime(0, t + .09, p[2] / 3.2);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + p[2] * 1.6 + .2);
    });
    /* a second voice a few cents apart: the slow shimmer of two strings */
    var o2 = a.createOscillator(), g2 = a.createGain();
    o2.frequency.value = f; o2.detune.value = -4;
    g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(.38, t + .012); g2.gain.setTargetAtTime(0, t + .06, .75);
    o2.connect(g2); g2.connect(bus); o2.start(t); o2.stop(t + 4.4);
    /* the felt of the hammer: a tiny breath of filtered noise */
    var nb = a.createBuffer(1, Math.round(a.sampleRate * .03), a.sampleRate), nd = nb.getChannelData(0);
    for (var k = 0; k < nd.length; k++) nd[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / nd.length, 2);
    var ns = a.createBufferSource(), nf = a.createBiquadFilter(), ng = a.createGain();
    ns.buffer = nb; nf.type = 'bandpass'; nf.frequency.value = f * 2; nf.Q.value = 1.2; ng.gain.value = .09;
    ns.connect(nf); nf.connect(ng); ng.connect(bus); ns.start(t);
    setTimeout(function () { bus.disconnect(); }, 5200);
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
    box.querySelector('.piano__case').appendChild(s);
    setTimeout(function () { s.remove(); }, 1700);
  }

  /* ---------- play ---------- */
  var heard = [], demo = false;
  function strike(i) {
    note(FREQ[i]); press(i); floatNote(i);
    if (demo) return;
    heard.push(i); if (heard.length > 3) heard.shift();
    if (heard.join() === TUNE.join()) { heard = []; bloom(); }
  }
  function bloom() { /* the guest played the tune: a high Sa answers, softly */
    var a = audio(); if (!a) return;
    note(HIGH_SA, a.currentTime + .42, .7);
    note(FREQ[2], a.currentTime + .42, .25);
    box.classList.add('is-bloom');
    setTimeout(function () { [0, 2, 3, 4].forEach(function (i, n) { setTimeout(function () { floatNote(i, true); }, n * 90); }); }, 380);
    setTimeout(function () { box.classList.remove('is-bloom'); }, 2200);
  }

  keys.forEach(function (k, i) {
    k.addEventListener('pointerdown', function (e) { if (e.button > 0) return; e.preventDefault(); k._ptr = true; strike(i); });
    k.addEventListener('click', function () { if (k._ptr) { k._ptr = false; return; } strike(i); }); /* keyboard */
  });
  play.addEventListener('click', function () {
    var a = audio(); if (!a || demo) return;
    demo = true; heard = [];
    var t0 = a.currentTime + .05, gap = .42;
    TUNE.forEach(function (i, n) {
      note(FREQ[i], t0 + n * gap);
      setTimeout(function () { press(i, 260); floatNote(i); }, n * gap * 1000 + 50);
    });
    setTimeout(function () { demo = false; }, TUNE.length * gap * 1000 + 200);
  });
})();
