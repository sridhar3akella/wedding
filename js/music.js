/* THE FILM'S SONG (live since 2026-12-26, Sridhar: "Lets make it live"). One soulful instrumental, 65 s: a flight that drops into a wedding song at 11.6 s, as Hussain Sagar fills the screen; its next phrase opens at 17.6 s, as the names come in.
   Made with ElevenLabs music through Agensi, whose written OK for a public site Sridhar has. The file is assets/music/song.mp3: take 6 cleaned and remastered (earlier takes: git history).
   The film comes first: the song is fetched only once the film is here ("film-in", js/invite.js), so it never takes any of the film's line. If it arrives late it fades in at the film's own second.
   The tap on Enter wakes the sound (iPhones allow it at no other moment). The first scroll on the names turns the same song down; it then plays to its own ending. The round button mutes and leaves with the song.
   No song on data saver; if anything fails the film and the page carry on silently. */
(function () {
  var AC = window.AudioContext || window.webkitAudioContext, line = navigator.connection;
  if (!AC || !window.fetch || line && line.saveData) return;
  /* TRIAL (2026-12-30, Sridhar), heard only with ?song=test on the address (the older ?song=violin and ?song=flute play it too); guests without that word get the song above.
     The riff of an instrumental "Gehra Hua", from 77.64 s of the recording, 107.7 s, nothing looped or joined: the drums' roll breaks at 16.7 s as the doves start pulling the silk across (Sridhar: "have the beat hit when the birds start pulling"); a smaller hit lands at 12.85 s. It ends in a lull and is only turned down a little on the first scroll. */
  var trial = /[?&]song=(test|violin|flute)\b/.test(location.search);
  var SRC = trial ? 'assets/music/try-riff.mp3?v=2612301430' : 'assets/music/song.mp3?v=2612262315';
  var DROP = trial ? 16.7 : 11.6, SKIPPED = trial ? 0.75 : 1.6 /* from a tap on the skip arrow to the drop */, NAMES = 17.6, CALM = trial ? 0.75 : 0.5; /* the song's seconds; how loud it stays after the first scroll */
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, film = still ? null : document.querySelector('.gate'), ctx, out, room;
  try { ctx = new AC(); out = ctx.createGain(); room = ctx.createGain(); } catch (e) { return; }
  var song = null, now = null, asked = null, tapped = false, begun = false, muted = false, piano = false, calm = false, skipped = false, done = false, button = null;
  room.connect(out); out.connect(ctx.destination);
  function get() {
    return asked = asked || fetch(SRC).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }).then(function (b) { song = b; });
  }
  function warm() { get().catch(finish); }
  if (still) warm(); else document.addEventListener('film-in', warm, { once: true });
  function glide(gain, to, secs) { var t = ctx.currentTime, v = gain.value; gain.cancelScheduledValues(t); gain.setValueAtTime(v, t); gain.linearRampToValueAtTime(to, t + secs); }
  function level() { glide(out.gain, muted || piano ? 0 : 1, 0.35); }
  function at() { return now ? now.from + ctx.currentTime - now.since : 0; }
  function open() { return document.body.classList.contains('is-open'); }
  function play(from, rise) {
    if (from >= song.duration - 1) return finish();
    var s = ctx.createBufferSource(), g = ctx.createGain(), old = now;
    s.buffer = song; s.connect(g); g.connect(room);
    if (rise) { g.gain.value = 0; glide(g.gain, 1, rise); }
    if (old) { glide(old.gain, 0, rise); old.src.onended = null; old.src.stop(ctx.currentTime + rise + 0.1); }
    s.onended = finish; s.start(0, from);
    now = { src: s, gain: g.gain, from: from, since: ctx.currentTime };
  }
  function finish() { /* the song is over, or could not be had */
    if (done) return; done = true; song = now = null;
    if (button) { var b = button; button = null; b.classList.add('is-away'); setTimeout(function () { b.remove(); }, 600); }
    if (tapped && !piano) try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) {}
    ctx.suspend();
  }
  function begin(where) {
    if (begun) return; begun = true;
    get().then(function () { if (done) return; if (scrollY > innerHeight) return finish(); /* far too late: the guest is reading */ if (scrollY > 40) { calm = true; room.gain.value = CALM; } var t = where(); play(t, t > 0.5 ? 0.6 : 0); }).catch(finish);
  }
  /* back from another app, or a sound that woke late: meet the film where it is */
  function meet() {
    if (done || !now || !film || skipped || open() || film.ended || ctx.state !== 'running') return;
    if (Math.abs(film.currentTime - at()) > 0.25) play(film.currentTime, 0.4);
  }
  function makeButton() {
    button = document.createElement('button'); button.type = 'button'; button.className = 'mute'; button.setAttribute('aria-label', 'Mute the music'); button.setAttribute('aria-pressed', 'false');
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.500-4H4z"/><path class="on" d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/><path class="off" d="M16 9.500l5 5M21 9.500l-5 5"/></svg>';
    button.addEventListener('click', function (e) { e.stopPropagation(); muted = !muted; button.setAttribute('aria-pressed', muted ? 'true' : 'false'); ctx.resume(); level(); });
    document.body.appendChild(button);
  }
  function tap() {
    if (tapped || done) return; tapped = true;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} /* so it is heard with the phone's silent switch on, like the little piano */
    ctx.resume(); var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
    makeButton();
    if (!film) { begin(function () { return DROP; }); return; } /* Reduce Motion: the names are up at once, so is the song */
    var on = function () { if (film.currentTime > 0.03 && !film.paused) { film.removeEventListener('timeupdate', on); film.removeEventListener('playing', on); begin(function () { return open() ? NAMES : film.currentTime; }); } };
    film.addEventListener('playing', on); film.addEventListener('timeupdate', on);
    (function wait() { if (begun || done) return; if (open()) begin(function () { return NAMES; }); else setTimeout(wait, 500); })(); /* a film that never ran: the names are up */
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest || done) return;
    if (e.target.closest('.cover__open')) tap();
    else if (tapped && !open() && ctx.state === 'suspended') ctx.resume().then(meet);
    if (e.target.closest('.skip')) { skipped = true; if (now && at() < DROP - SKIPPED) play(DROP - SKIPPED, 0.4); } /* the arrow brings the names in 1.6 s later and the doves pull at 0.75 s: the drop lands with one of them */
  }, true);
  if (window.enterTapped) tap();
  /* the first scroll on the names: the same song, further away */
  addEventListener('scroll', function () { if (calm || !now || scrollY < 40) return; calm = true; glide(room.gain, CALM, 6); }, { passive: true });
  /* the little piano has the room to itself while it is open */
  function room4piano() { setTimeout(function () { var up = !!document.querySelector('.ptab[aria-expanded="true"]'); if (up === piano) return; piano = up; if (!done) { level(); if (!up && tapped) try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} } }, 0); }
  document.addEventListener('click', room4piano); document.addEventListener('keydown', function (e) { if (e.key === 'Escape') room4piano(); });
  document.addEventListener('visibilitychange', function () { if (!tapped || done) return; if (document.hidden) ctx.suspend(); else ctx.resume().then(function () { setTimeout(meet, 500); }); });
  window.filmSong = function () { return { at: at(), loud: room.gain.value * out.gain.value, state: ctx.state, done: done, here: !!song }; }; /* tests/song.js */
})();
