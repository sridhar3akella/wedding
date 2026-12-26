/* MUSIC, ON TRIAL (2026-12-26, Sridhar: a flight over the globe, a few notes as it lands, then a quiet hum). Loaded only for ?music=1 to 5; the normal invite has no sound and does not ask for this file.
   The tap on Enter wakes the sound (iPhones allow it at no other moment); the track starts when the film's first pictures move, so a slow line cannot put them out of step.
   After the track a tanpura loop carries on, very quietly. The round button mutes. A synthesised glimmer opens 4 and 5 as the card parts. Made with ElevenLabs music (orchestra, drums, plucked notes); tanpura and the veena of 1 are synthesised.
   4 and 5 (his pick was 3's flight, "so abrupt once we reach Hussainsagar"): the flight runs on, a rousing melody rises from the lake (film second 11) and is full as the names arrive, then goes round (-full.mp3) until the first scroll, when it gives way to the hum. */
(function () {
  var n = (/[?&]music=([1-5])/.exec(location.search) || [])[1], AC = window.AudioContext || window.webkitAudioContext;
  if (!n || !AC || !window.fetch) return;
  var FULL = { 4: 11.24, 5: 11.28 }[n] || 0; /* 4 and 5: the length of one round of the melody on the names */
  var full = null, calm = false;
  var CYCLE = 6.4, IN = 0.5; /* the hum's length of one round, and where in its file the loop begins */
  var ctx = new AC(), out = ctx.createGain(), bed = ctx.createGain(), song = null, hum = null, src = null, loop = null;
  var tapped = false, begun = false, muted = false, quiet = false, button = null;
  bed.connect(out); out.connect(ctx.destination);
  function get(url) { return fetch(url).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }); }
  var ready = Promise.all([get('assets/music/' + n + '.mp3' + (FULL ? '?g=2' : '')), get('assets/music/' + (FULL ? 3 : n) + '-hum.mp3'), FULL ? get('assets/music/' + n + '-full.mp3?g=2') : null]).then(function (b) { song = b[0]; hum = b[1]; full = b[2]; });
  function level() { var t = ctx.currentTime, v = muted || quiet ? 0 : 1; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(v, t + 0.35); }
  function source(buffer, to) { var s = ctx.createBufferSource(); s.buffer = buffer; s.connect(to); return s; }
  function humAt(when, offset, rise) {
    loop = ctx.createGain(); loop.connect(out);
    loop.gain.setValueAtTime(0, when); loop.gain.linearRampToValueAtTime(1, when + rise);
    var s = source(hum, loop); s.loop = true; s.loopStart = IN; s.loopEnd = IN + CYCLE; s.start(when, offset);
  }
  function fade(gain, from, to, when, secs) { gain.cancelScheduledValues(0); gain.setValueAtTime(from, when); gain.linearRampToValueAtTime(to, when + secs); }
  function fullAt(when, offset, rise) {
    var g = ctx.createGain(); g.connect(bed); fade(g.gain, 0, 1, when, rise);
    var s = source(full, g); s.loop = true; s.loopStart = IN; s.loopEnd = IN + FULL; s.start(when, offset);
    return s;
  }
  var round = null;
  function play(from) {
    var t = ctx.currentTime, end;
    from = Math.min(from, song.duration - 1);
    src = source(song, bed); src.start(t, from);
    end = t + song.duration - from;
    if (full) { /* the song runs straight into the melody's loop: the same notes, so the join is not heard */
      round = fullAt(end - 0.3, FULL - 0.3 + IN, 0.3);
      var g = ctx.createGain(); g.connect(bed); src.disconnect(); src.connect(g); g.gain.setValueAtTime(1, end - 0.3); g.gain.linearRampToValueAtTime(0, end); src.fade = g;
      return;
    }
    humAt(end - 0.3, ((-0.3 % CYCLE) + CYCLE) % CYCLE, 0.3);
    bed.gain.setValueAtTime(1, end - 0.3); bed.gain.linearRampToValueAtTime(0, end);
  }
  /* the first scroll on the names: the melody gives way to the quiet hum */
  function settle() {
    if (calm || !full || !src || scrollY < 40) return; calm = true;
    var t = ctx.currentTime; fade(bed.gain, bed.gain.value, 0, t, 3.5); humAt(t, IN, 3.5);
    src.stop(t + 4); if (round) round.stop(t + 4);
  }
  addEventListener('scroll', settle, { passive: true });
  function begin(video) {
    if (begun || !tapped) return; begun = true;
    ready.then(function () { play(video ? video.currentTime : 0); }, function () { if (button) button.remove(); });
  }
  function makeButton() {
    var css = document.createElement('style');
    css.textContent = '.mute{position:fixed;z-index:60;left:calc(12px + env(safe-area-inset-left));top:calc(12px + env(safe-area-inset-top));width:40px;height:40px;padding:9px;border:1px solid rgba(255,250,240,.6);border-radius:50%;background:rgba(36,12,28,.42);color:#fffaf0;cursor:pointer;-webkit-tap-highlight-color:transparent}.mute svg{display:block;width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}.mute .off,.mute[aria-pressed="true"] .on{display:none}.mute[aria-pressed="true"] .off{display:inline}';
    document.head.appendChild(css);
    button = document.createElement('button'); button.type = 'button'; button.className = 'mute'; button.setAttribute('aria-label', 'Mute the music'); button.setAttribute('aria-pressed', 'false');
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.500-4H4z"/><path class="on" d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/><path class="off" d="M16 9.500l5 5M21 9.500l-5 5"/></svg>';
    button.addEventListener('click', function (e) { e.stopPropagation(); muted = !muted; button.setAttribute('aria-pressed', muted ? 'true' : 'false'); ctx.resume(); level(); });
    document.body.appendChild(button);
  }
  function tap() {
    if (tapped) return; tapped = true;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} /* so it is heard with the phone's silent switch on, like the little piano */
    ctx.resume(); var s = source(ctx.createBuffer(1, 1, 22050), ctx.destination); s.start(0);
    makeButton();
    var film = document.querySelector('.gate:not(.gate--hero)');
    if (!film) { begin(null); return; }
    var on = function () { if (film.currentTime > 0.03 && !film.paused) { film.removeEventListener('timeupdate', on); film.removeEventListener('playing', on); begin(film); } };
    film.addEventListener('playing', on); film.addEventListener('timeupdate', on);
    setTimeout(function () { begin(film); }, 14000); /* a film that never ran: the names are up by now, the music still plays */
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('.cover__open')) tap();
    else if (e.target.closest('.skip') && full && src && !calm) { /* the arrow jumps to the names: the melody comes in there */
      var at = ctx.currentTime; if (round) round.stop(at);
      if (src.fade) fade(src.fade.gain, src.fade.gain.value, 0, at, 1.5); else { var g = ctx.createGain(); g.connect(bed); src.disconnect(); src.connect(g); fade(g.gain, 1, 0, at, 1.5); src.fade = g; }
      src.stop(at + 1.6); round = fullAt(at, IN, 1.5);
    }
    else if (e.target.closest('.skip') && src && loop) { /* the arrow jumps to the names: let the track go and bring the hum in */
      var t = ctx.currentTime; bed.gain.cancelScheduledValues(t); bed.gain.setValueAtTime(1, t); bed.gain.linearRampToValueAtTime(0, t + 3);
      loop.gain.cancelScheduledValues(0); loop.gain.value = 0; loop.disconnect(); humAt(t + 0.5, IN, 3);
    }
  }, true);
  /* the little piano has the room to itself while it is open */
  document.addEventListener('click', function () { setTimeout(function () { var open = !!document.querySelector('.ptab[aria-expanded="true"]'); if (open !== quiet) { quiet = open; level(); } }, 0); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setTimeout(function () { if (quiet) { quiet = false; level(); } }, 0); });
  document.addEventListener('visibilitychange', function () { if (!tapped) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
})();
