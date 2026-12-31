/* 2026-12-15: a tiny five-key piano at the close of the letter (Sridhar: no background audio,
   but a tiiiny piano that plays a beautiful note, with a cute three-note tune).
   The five keys are Sa Re Ga Pa Dha: raga Mohanam, the same five notes as the major pentatonic,
   so any order a guest taps sounds sweet. Sound only ever starts from a tap (iOS needs the gesture).
   The tune is Sa, Ga, Pa: tapping the caption under the keys plays it, and a guest who plays it themselves
   gets a soft high Sa that rings on after it, with a few gold notes floating up.
   Everything lives in this file and css/piano.css. */
/* 2026-12-16: back to the original five keys (Sridhar). Header "add a note to our song"; a round gold button on the right
   plays a Telugu public-domain tune (Annamacharya's Muddugare Yashoda hook) on the five notes; the three gold-bead keys
   (Sa, Ga, Pa) unlock the high Sa with a bloom; ordinary taps get a soft mystical shimmer. */
(function () {
  'use strict';
  var fin = document.querySelector('.fin'), sign = fin && fin.querySelector('.sign');
  if (!fin || !sign) return;

  var LABELS = {
    en: ['Sa', 'Re', 'Ga', 'Pa', 'Dha'],
    te: ['స', 'రి', 'గ', 'ప', 'ద'],
    hi: ['सा', 'रे', 'ग', 'प', 'ध']
  };
  var CAPTION = { en: 'add a note to our song', te: 'మా పాటకు ఒక స్వరం', hi: 'हमारे गीत में एक स्वर' };
  var PLAY = { en: 'Play Muddugare Yashoda', te: 'ముద్దుగారే యశోద వినండి', hi: 'मुद्दुगारे यशोदा सुनिए' };
  /* C5 D5 E5 G5 A5, and the high Sa (C6) that answers the tune */
  var FREQ = [523.25, 587.33, 659.26, 783.99, 880.0], HIGH_SA = 1046.5;
  var TUNE = [0, 2, 3]; /* Sa, Ga, Pa: the unlock */
  /* Muddugare Yashoda (Annamacharya, 15th c., public domain). The hook "mud-du-ga-re ya-sho-da" = Ga Ga Ga Re Ga Re Sa,
     as written on karnatik.com; sung twice, then a rising close on Pa Dha and home to the high Sa. [key, beats] */
  var SONG = [[2, .5], [2, .5], [2, .5], [1, .5], [2, 1], [1, 1], [0, 2],
              [2, .5], [2, .5], [2, .5], [1, .5], [2, 1], [1, 1], [0, 1],
              [2, .5], [3, .5], [4, 1], [3, 1], [2, 1], [1, .5], [0, 3]];
  var BPM = 80;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var box = document.createElement('div');
  box.className = 'piano';
  box.innerHTML =
    '<p class="piano__head"><span class="piano__cap"></span></p>' +
    '<div class="piano__row">' +
      '<div class="piano__case" role="group">' +
        FREQ.map(function (f, i) {
          return '<button type="button" class="piano__key' + (TUNE.indexOf(i) > -1 ? ' piano__key--tune' : '') + '" data-k="' + i + '"><span class="piano__sw"></span></button>';
        }).join('') +
      '</div>' +
      '<button type="button" class="piano__play"><span class="piano__tri" aria-hidden="true"></span></button>' +
    '</div>';
  /* 2026-12-21 (Sridhar): the piano is a hidden tab on the left edge with a music icon. Pressed, a dock slides up from the
     bottom and the page ends later by the same height, so the content is pushed up (and back down on hide). Same keys, same sound. */
  var dock = document.createElement('div'), tab = document.createElement('button'), pad = document.createElement('div');
  dock.className = 'pdock'; dock.id = 'pdock'; dock.setAttribute('aria-hidden', 'true'); dock.inert = true;
  tab.type = 'button'; tab.className = 'ptab'; tab.setAttribute('aria-controls', 'pdock'); tab.setAttribute('aria-expanded', 'false');
  tab.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.6" fill="currentColor"/><circle cx="16.5" cy="16" r="2.6" fill="currentColor"/></svg>';
  pad.className = 'pdock__pad'; pad.setAttribute('aria-hidden', 'true');
  dock.appendChild(box); document.body.appendChild(pad); document.body.appendChild(dock); document.body.appendChild(tab);
  var isOpen = false, raf = 0;
  function setH() { var h = dock.offsetHeight; document.documentElement.style.setProperty('--dock', h + 'px'); return h; }
  function toggle(on) {
    isOpen = on === undefined ? !isOpen : on;
    var de = document.documentElement, atEnd = innerHeight + scrollY >= de.scrollHeight - 4;
    setH();
    document.body.classList.toggle('has-dock', isOpen);
    tab.setAttribute('aria-expanded', String(isOpen)); dock.setAttribute('aria-hidden', String(!isOpen)); dock.inert = !isOpen;
    tab.setAttribute('aria-label', isOpen ? 'Hide the piano' : 'Open the piano');
    if (isOpen) { box.classList.add('is-hint'); unlock(); } else hush();
    /* keep the page end glued to the bottom edge while it grows or shrinks, so it moves up and down with the dock */
    document.dispatchEvent(new Event('piano')); /* the film's song makes way, or comes back (js/music.js): the dock also shuts by itself on a scroll up, with no tap */
    cancelAnimationFrame(raf); var t0 = performance.now();
    (function follow(t) { if (atEnd) scrollTo(0, de.scrollHeight - innerHeight); if (t - t0 < 700) raf = requestAnimationFrame(follow); })(t0);
  }
  tab.setAttribute('aria-label', 'Open the piano');
  /* 2026-12-21 (Sridhar): the tab only appears once the guest has scrolled past the RSVP section, towards the end */
  var rsvp = document.getElementById('rsvp'), shown = false;
  function reveal() {
    var on = !!rsvp && rsvp.getBoundingClientRect().bottom <= innerHeight;
    if (on === shown) return; shown = on;
    tab.classList.toggle('is-away', !on); tab.tabIndex = on ? 0 : -1;
    if (!on && isOpen) toggle(false);
  }
  tab.classList.add('is-away'); tab.tabIndex = -1;
  addEventListener('scroll', reveal, { passive: true }); addEventListener('resize', reveal); setTimeout(reveal, 300);
  tab.addEventListener('click', function () { toggle(); });
  addEventListener('resize', function () { if (isOpen) setH(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen) toggle(false); });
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
  /* 2026-12-23 (Sridhar: no sound on his iPhone at full volume). Two iPhone rules:
     1. Web Audio is silenced by the ring/silent switch unless the page calls itself "playback" (iOS 16.4+). Supersedes the 15 Dec
        choice to leave it silent: the piano only ever sounds when tapped. Handed back to "auto" when the piano is shut.
     2. A finger going DOWN does not count as a gesture, only lifting it does, so resume() on pointerdown alone never starts the
        sound: unlock() runs again on the lift and on the tab that opens the piano. */
  function session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) {} }
  function wake() { if (ctx.state !== 'running') { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); } }
  function unlock() { if (audio()) wake(); }
  function audio() {
    session('playback');
    /* after a call or another app, iOS can leave the old context "interrupted" for good: start a fresh one */
    if (ctx && (ctx.state === 'interrupted' || ctx.state === 'closed')) { try { ctx.close(); } catch (e) {} ctx = null; }
    if (ctx) { wake(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .25;
    out = ctx.createGain(); out.gain.value = .55;
    var tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 5200; tone.Q.value = .4;
    out.connect(tone); tone.connect(comp); comp.connect(ctx.destination);
    /* a small room: a short, dark, stereo tail made from decaying noise */
    var len = Math.round(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = ir.getChannelData(c), lp = 0;
      for (var n = 0; n < len; n++) { lp += ((Math.random() * 2 - 1) - lp) * .32; d[n] = lp * Math.pow(1 - n / len, 3.2); }
    }
    var verb = ctx.createConvolver(); verb.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = .42;
    wet.connect(verb); verb.connect(comp);
    wake();
    return ctx;
  }

  /* partial ratio, level, how fast it fades (s): a bell-ish piano, soft at the top */
  /* a touch of bell and veena: a soft inharmonic partial (2.76) gives the temple-bell ring, a faint octave-below sine warms the body */
  var PARTIALS = [[.5, .13, 2.2], [1, 1, 2.8], [2, .34, 1.5], [2.76, .045, .9], [3, .12, .85], [4.01, .055, .5], [5.03, .024, .35]];
  function note(f, when, vel, dest) {
    var a = audio(); if (!a) return;
    var t = Math.max(a.currentTime, when || 0) + .005, v = (vel || 1) * .26 * Math.pow(523.25 / f, .35);
    var bus = a.createGain(); bus.gain.value = v; if (dest) bus.connect(dest); else { bus.connect(out); bus.connect(wet); }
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
    /* free the voice only after it has finished: a note scheduled seconds ahead must not be cut before it sounds */
    setTimeout(function () { bus.disconnect(); }, Math.max(0, t - a.currentTime) * 1000 + 6000);
  }

  /* ---------- look ---------- */
  var cse = box.querySelector('.piano__case');
  function press(i, ms) {
    var k = keys[i]; k.classList.add('is-down');
    clearTimeout(k._up); k._up = setTimeout(function () { k.classList.remove('is-down'); }, ms || 170);
  }
  function spark(i, cls, glyph, dy) {
    if (still) return;
    var k = keys[i], s = document.createElement('span');
    s.className = 'piano__note ' + cls; s.textContent = glyph;
    s.style.left = (k.offsetLeft + k.offsetWidth / 2) + 'px';
    s.style.setProperty('--dx', (Math.random() * 26 - 13).toFixed(1) + 'px');
    s.style.setProperty('--dy', (dy || -58) + 'px');
    cse.appendChild(s);
    setTimeout(function () { s.remove(); }, 2000);
  }
  function floatNote(i, big) { spark(i, big ? 'piano__note--big' : '', big ? '♫' : '♪'); }
  /* every tap leaves a soft ring of gold light that widens and fades, and one tiny star */
  function halo(i) {
    if (still) return;
    var k = keys[i], h = document.createElement('span');
    h.className = 'piano__halo'; h.style.left = (k.offsetLeft + k.offsetWidth / 2) + 'px';
    cse.appendChild(h); setTimeout(function () { h.remove(); }, 1300);
  }

  /* ---------- play ---------- */
  var heard = [], demo = false;
  /* an ordinary key: the note, then a faint, higher echo of it that dissolves into the hall */
  function strike(i) {
    var a = audio(); if (!a) return;
    note(FREQ[i]); press(i); floatNote(i); halo(i);
    note(FREQ[i] * 2, a.currentTime + .13, .13);
    note(FREQ[i] * 3, a.currentTime + .27, .06);
    setTimeout(function () { spark(i, 'piano__note--star', '✦', -44); }, 130);
    if (demo) return;
    heard.push(i); if (heard.length > 3) heard.shift();
    if (heard.join() === TUNE.join()) { heard = []; bloom(); }
  }
  /* the three gold-bead keys, played in order, unlock ONE fourth note: a soft high Sa that rings on, with a bloom of light and icons */
  function bloom() {
    var a = audio(); if (!a) return;
    note(HIGH_SA, a.currentTime + .42, .75);
    note(FREQ[2], a.currentTime + .42, .22);
    box.classList.add('is-bloom');
    var ring = document.createElement('span'); ring.className = 'piano__burst'; cse.appendChild(ring); setTimeout(function () { ring.remove(); }, 2600);
    setTimeout(function () {
      [0, 2, 3, 4].forEach(function (i, n) {
        setTimeout(function () { halo(i); spark(i, 'piano__note--big', n % 2 ? '\u266B' : '\u266A', -74); spark(i, 'piano__note--star', '\u2726', -92); }, n * 100);
      });
      [3, 2, 0, 4].forEach(function (i, n) { setTimeout(function () { spark(i, 'piano__note--star', '\u2726', -64); }, 480 + n * 120); });
    }, 380);
    setTimeout(function () { box.classList.remove('is-bloom'); }, 3200);
  }

  dock.addEventListener('pointerup', function (e) { if (e.target.closest('button')) unlock(); });
  dock.addEventListener('touchend', function (e) { if (e.target.closest('button')) unlock(); }, { passive: true });

  keys.forEach(function (k, i) {
    k.addEventListener('pointerdown', function (e) { if (e.button > 0) return; e.preventDefault(); k._ptr = true; strike(i); });
    k.addEventListener('click', function () { if (k._ptr) { k._ptr = false; return; } strike(i); }); /* keyboard */
  });

  /* 2026-12-31 (Sridhar): on a laptop, A S D F G play the five keys while the piano is open. Read by where the key sits, so a
     Telugu or Hindi keyboard setting plays too. Left alone: typing in a field, shortcuts such as Ctrl+S, and a held key's repeats. */
  var TYPE = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG'];
  addEventListener('keydown', function (e) {
    var i = TYPE.indexOf(e.code), t = e.target;
    if (i < 0 || !isOpen || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (t.closest && t.closest('input:not([type="radio"]):not([type="checkbox"]), textarea, select, [contenteditable]'))) return;
    e.preventDefault(); strike(i);
  });

  /* the round gold button plays the song through the keys; its own bus fades and cuts it clean when it ends.
     2026-12-23: pressed again (it shows a pause sign), or the piano shut, or the page left, the song stops. */
  var playing = null; /* { bus, timers } while the song runs */
  function finish() {
    playing.timers.forEach(clearTimeout); playing = null; demo = false;
    play.classList.remove('is-playing'); box.classList.remove('is-bloom'); play.setAttribute('aria-label', PLAY[lang()]);
    keys.forEach(function (k) { k.classList.remove('is-down'); });
  }
  function stop() {
    if (!playing) return;
    var bus = playing.bus, t = ctx.currentTime;
    bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + .12);
    setTimeout(function () { try { bus.disconnect(); } catch (e) {} }, 300);
    finish();
  }
  play.addEventListener('click', function () {
    if (playing) { stop(); return; }
    var a = audio(); if (!a) return;
    demo = true; heard = []; play.classList.add('is-playing'); box.classList.add('is-bloom'); play.setAttribute('aria-label', 'Stop');
    var beat = 60 / BPM, t0 = a.currentTime + .15, at = 0, total = 0, timers = [];
    SONG.forEach(function (n) { total += n[1] * beat; });
    var bus = a.createGain(); bus.gain.value = 1; bus.connect(out); bus.connect(wet);
    function later(fn, when) { timers.push(setTimeout(fn, Math.max(0, (when - a.currentTime) * 1000))); }
    SONG.forEach(function (n, idx) {
      var i = n[0], when = t0 + at, last = idx === SONG.length - 1;
      note(FREQ[i], when, last ? 1.05 : 1, bus);
      if (last) { note(HIGH_SA, when + .02, .55, bus); note(FREQ[0] / 2, when, .6, bus); }
      later(function () { press(i, Math.max(240, n[1] * beat * 700)); floatNote(i, last); halo(i); }, when);
      at += n[1] * beat;
    });
    var end = t0 + total + 1.8;
    bus.gain.setValueAtTime(1, end); bus.gain.linearRampToValueAtTime(0, end + .5);
    setTimeout(function () { try { bus.disconnect(); } catch (e) {} }, (end + .7 - a.currentTime) * 1000);
    later(finish, end);
    playing = { bus: bus, timers: timers };
  });
  function hush() { stop(); session('auto'); }
  /* only while the piano is open: shut, it has nothing to stop, and handing the sound back to "auto" left the film's song silent on an iPhone with its silent switch on, after a look at a map or a message (2026-12-31) */
  document.addEventListener('visibilitychange', function () { if (document.hidden && isOpen) hush(); });
})();
