/* MUSIC, THE LAST TRY (2026-12-26, Sridhar: "Continuous. Soulful, with weight... A loving soaring feeling that drops like a Pop song into the loving soaring yet on the ground wedding song").
   Loaded only for ?music=6 and 7; the normal invite has no sound and does not ask for this file. Versions 1 to 5 (joined clips, a glimmer, a hum) were turned down the same day: git history has their player.
   One recording: nothing here joins, loops or adds a sound. 6 is the longer cut (Sridhar, same day: it "ends a bit too early... Let it play and fade towards the end more naturally"): the wedding song goes round twice more, then fades slowly to its own ending, 65 s in all. Its drop is at 11.6 s, as Hussain Sagar fills the screen, and its next phrase opens at 17.6 s, as the names come in.
   The tap on Enter wakes the sound (iPhones allow it at no other moment); the song starts from wherever the film is, so a slow line cannot put them out of step.
   The first scroll on the names turns the same song down; it then plays to its own ending. The round button mutes. */
(function () {
  var n = (/[?&]music=([67])(?!\d)/.exec(location.search) || [])[1], AC = window.AudioContext || window.webkitAudioContext;
  if (!n || !AC || !window.fetch) return;
  var DROP = 11.6, NAMES = 17.6, CALM = 0.5; /* the song's seconds; how loud it stays after the first scroll */
  var ctx = new AC(), out = ctx.createGain(), room = ctx.createGain(), song = null, now = null;
  var tapped = false, begun = false, muted = false, piano = false, calm = false, button = null;
  room.connect(out); out.connect(ctx.destination);
  var ready = fetch('assets/music/' + (n === '6' ? '6-long' : n) + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }).then(function (b) { song = b; });
  function glide(gain, to, secs) { var t = ctx.currentTime, v = gain.value; gain.cancelScheduledValues(t); gain.setValueAtTime(v, t); gain.linearRampToValueAtTime(to, t + secs); }
  function level() { glide(out.gain, muted || piano ? 0 : 1, 0.35); }
  function at() { return now ? now.from + ctx.currentTime - now.since : 0; }
  function play(from, rise) {
    if (from >= song.duration - 1) return finish();
    var s = ctx.createBufferSource(), g = ctx.createGain(), old = now;
    s.buffer = song; s.connect(g); g.connect(room);
    if (rise) { g.gain.value = 0; glide(g.gain, 1, rise); }
    if (old) { glide(old.gain, 0, rise); old.src.onended = null; old.src.stop(ctx.currentTime + rise + 0.1); }
    s.onended = finish; s.start(0, from);
    now = { src: s, gain: g.gain, from: from, since: ctx.currentTime };
  }
  function finish() { if (button) button.remove(); button = null; }
  function begin(where) {
    if (begun) return; begun = true;
    ready.then(function () { var t = where(); play(t, t > 0.5 ? 0.4 : 0); }).catch(finish);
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
    ctx.resume(); var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
    makeButton();
    var film = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : document.querySelector('.gate');
    if (!film) { begin(function () { return DROP; }); return; } /* Reduce Motion: the names are up at once, so is the song */
    var on = function () { if (film.currentTime > 0.03 && !film.paused) { film.removeEventListener('timeupdate', on); film.removeEventListener('playing', on); begin(function () { return film.currentTime; }); } };
    film.addEventListener('playing', on); film.addEventListener('timeupdate', on);
    setTimeout(function () { begin(function () { return NAMES; }); }, 14000); /* a film that never ran: the names are up by now */
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('.cover__open')) tap();
    else if (e.target.closest('.skip') && now && at() < DROP - 1.6) play(DROP - 1.6, 0.4); /* the arrow brings the names in 1.6 s later: the drop lands with them */
  }, true);
  /* the first scroll on the names: the same song, further away */
  addEventListener('scroll', function () { if (calm || !now || scrollY < 40) return; calm = true; glide(room.gain, CALM, 6); }, { passive: true });
  /* the little piano has the room to itself while it is open */
  document.addEventListener('click', function () { setTimeout(function () { var open = !!document.querySelector('.ptab[aria-expanded="true"]'); if (open !== piano) { piano = open; level(); } }, 0); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setTimeout(function () { if (piano) { piano = false; level(); } }, 0); });
  document.addEventListener('visibilitychange', function () { if (!tapped) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
  window.wedMusic = { at: at, room: room.gain, out: out.gain, ctx: ctx }; /* for tests */
})();
