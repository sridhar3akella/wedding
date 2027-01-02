/* THE FILM'S SONG (live since 2026-12-26, Sridhar: "Lets make it live"). One soulful instrumental, 65 s: a flight that drops into a wedding song at 11.6 s, as Hussain Sagar fills the screen; its next phrase opens at 17.6 s, as the names come in.
   The guests' song is Chanakya (2026-12-31, Sridhar: "Make Chanakya live"; "I've been given the blessing to use it"). assets/music/song-chanakya.mp3 is cut so that its second is the film's: from 0:24.1 of the recording, 9% softer than the test link played it,
   down to 70% after the riff in the lull (film 41 to 44.4 s), slowly out from 61 s and over at 74 s. Those levels are in the file itself, so a scroll no longer turns it down. Take 6 (song.mp3) stays on the site, unused.
   The film comes first: the song is fetched only once the film is here ("film-in", js/invite.js), so it never takes any of the film's line. If it arrives late it fades in at the film's own second.
   The tap on Enter wakes the sound (iPhones allow it at no other moment). The first scroll on the names turns the same song down; it then plays to its own ending. The round button mutes and leaves with the song.
   No song on data saver; if anything fails the film and the page carry on silently. */
(function () {
  var AC = window.AudioContext || window.webkitAudioContext, line = navigator.connection;
  if (!AC || !window.fetch || line && line.saveData) return;
  /* TRIAL (2026-12-30, Sridhar), heard only with ?song=test on the address (the older ?song=violin and ?song=flute play it too); guests without that word get the song above.
     The riff of an instrumental "Gehra Hua", from 76.84 s of the recording, 108.5 s, nothing looped or joined: the drums' roll breaks at 17.5 s, as the silk comes across (Sridhar: "have the beat hit when the birds start pulling", then "move it half a second earlier", then "forward 0.3 seconds", then "has to hit at 17 seconds", then 17.5); a smaller hit lands at 13.67 s. It ends in a lull and is only turned down a little on the first scroll. */
  var trial = /[?&]song=(test|violin|flute)\b/.test(location.search);
  /* the test link's control panel (js/tune.js, 2026-12-30): which song, how fast, and where it sits against the film. The whole recording is on the site, so it can be placed anywhere.
     file: assets/music/<file>.mp3, and for each other speed <file>-90, -95, -105, -110 (made with ffmpeg's rubberband, which keeps the pitch).
     hit: the recording's second of its strong hit. beat: the film second that hit lands on unless changed. end: the recording's second of a lull, where it stops. hush, rise: how it comes in at Enter */
  var SONGS = { /* in the panel's order; the first is what the test link plays until another is picked */
    chanakya: { name: 'Chanakya', file: 'full-chanakya', v: '2612301830', hit: 44.76, beat: 17.6, end: 98.7, hush: 0, rise: 0.4 },
    neeti: { name: 'Neeti Mullai', file: 'full-neeti', v: '2612301900', hit: 9.3, beat: 6.8, end: 108.5, hush: 0, rise: 0.4, keepStart: true, trim: 0.45 }, /* from 0:03 of the recording (Sridhar); the file has its first 0.45 s of silence cut */
    riff: { name: 'Gehra Hua', file: 'full-gh', v: '2612301830', hit: 94.34, beat: 17.5, end: 185.3, hush: 0.6, rise: 0.8 },
    restaurant: { name: 'Restaurant music', file: 'full-restaurant', v: '2612301930', hit: 62.31, beat: 15.2, end: 141, hush: 0, rise: 0.4, keepStart: true } /* from 0:47, "when it becomes beautiful" (Sridhar: 48 s ish) */
  }, SPEEDS = [0.9, 0.95, 1, 1.05, 1.1];
  var pick = 'chanakya', beat = 17.6, speed = 1, hold = false;
  if (trial) try {
    var p0 = localStorage.getItem('trialPick'); /* 'trialSong' was the pick before Chanakya became the default */ if (SONGS.hasOwnProperty(p0)) pick = p0;
    beat = SONGS[pick].beat;
    var kept = (localStorage.getItem('trialMix:' + pick + ':' + beat) || '').split(',');
    var b0 = parseFloat(kept[0] || pick === 'riff' && localStorage.getItem('trialBeat:17.5')), s0 = +kept[1];
    if (b0 > -400 && b0 < 60) beat = b0;
    if (SPEEDS.indexOf(s0) >= 0) speed = s0;
  } catch (e) {}
  function address(id, r) { return 'assets/music/' + SONGS[id].file + (r === 1 ? '' : '-' + Math.round(r * 100)) + '.mp3?v=' + SONGS[id].v; }
  var pace = !trial && window.WED && WED.pace || 1, rate = !trial && window.WED && WED.rate || 1; /* ?slow=5 (js/config.js): the same song stretched to the slower film, pitch kept; every film second below comes that much later. filmAt() = seconds of watching */
  var SRC = trial ? address(pick, speed) : pace === 1 ? 'assets/music/song-chanakya.mp3?v=2612310110' : 'assets/music/song-chanakya-slow.mp3?v=2612311500';
  var HEAD = SRC.replace('.mp3', '-head.mp3'); /* the same song's first 25 s, small enough to come beside the film: so it is ready when the film is (2026-12-30, Sridhar: "Sometimes it plays but way into the intro") */
  var LATE = 0.1; /* 2027-01-02, film version 19: its glide to the garden is 0.1 s slower (Sridhar: "We'll just start the song 0.1 later in the beginning"), so the guests' song comes that much after the film and the drum still lands as before */
  var OFF = trial ? SONGS[pick].hit / speed - beat : -LATE / pace; /* the song's second at the film's first: moves the whole song against the film */
  var DROP = trial ? (beat >= 14 && beat <= 19 ? beat : 17.6) : 17.17 + LATE /* the big drum, as the names come in: the film's second */, SKIPPED = trial ? 1.55 : 1.6 /* from a tap on the skip arrow to the drop */, NAMES = (17.6 + (trial ? 0 : LATE)) / pace, CALM = trial ? 0.75 : 1; /* the film's seconds; how loud it stays after the first scroll (the guests' song carries its own levels) */
  DROP = DROP / pace;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, film = still ? null : document.querySelector('.gate'), ctx, out, room;
  window.songHere = true; /* from here the tap is this script's (index.html wakes the sound only before it) */
  try { ctx = window.enterSound || new AC(); out = ctx.createGain(); room = ctx.createGain(); } catch (e) { return; }
  var song = null, now = null, first = null, asked = null, whole = false, tapped = false, begun = false, muted = false, piano = false, calm = false, skipped = false, done = false, leaving = false, button = null, full = null;
  room.connect(out); out.connect(ctx.destination);
  function fetched(url) { return fetch(url, { priority: 'low' }).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }); }
  function head() { if (trial) return get(); /* a placement can start anywhere in the song: the whole of it */ return first = first || fetched(HEAD).then(function (b) { if (!song) song = b; }, function (e) { first = null; throw e; }); } /* a failed fetch can be asked again */
  function get() {
    return asked = asked || fetched(SRC).then(function (b) { song = full = b; whole = true; if (now && !done) play(at(), 0.3); /* take over from the head, at the same second */ }, function (e) { asked = null; throw e; });
  }
  function warm() { get().catch(function () {}); }
  function early() { head().catch(function () {}); }
  if (document.readyState === 'complete') early(); else addEventListener('load', early, { once: true }); /* the card and its painting come first */
  if (still) warm(); else document.addEventListener('film-in', warm, { once: true });
  function glide(gain, to, secs) { var t = ctx.currentTime, v = gain.value; gain.cancelScheduledValues(t); gain.setValueAtTime(v, t); gain.linearRampToValueAtTime(to, t + secs); }
  function level() { glide(out.gain, muted || piano || hold || leaving ? 0 : 1, 0.35); }
  function at() { return now ? now.from + ctx.currentTime - now.since : 0; }
  function open() { return document.body.classList.contains('is-open'); }
  /* the second of the file where a trial song stops: its lull if that is still a good way off, else the file's end, and never more than two minutes of film */
  function ending(length) { var e = SONGS[pick].end / speed; if (e - OFF < 40) e = length; return Math.min(e, OFF + 120, length); }
  function filmAt() { return film.currentTime / rate; }
  function play(from, rise) {
    var pos = from + OFF; /* from is always the film's second; pos is the song's */
    var last = trial ? ending(song.duration) : song.duration;
    if (pos >= last - 1) return whole ? finish() : more();
    var hush = 0;
    if (trial && !rise && from < 1 && pos > 0.1) { hush = SONGS[pick].hush / speed; rise = SONGS[pick].rise; } /* it starts inside the recording: eased in */
    var s = ctx.createBufferSource(), g = ctx.createGain(), old = now;
    s.buffer = song; s.connect(g); g.connect(room);
    var t0 = ctx.currentTime;
    if (hush) { g.gain.setValueAtTime(0, t0); g.gain.setValueAtTime(0, t0 + hush); g.gain.linearRampToValueAtTime(1, t0 + hush + rise); }
    else if (rise) { g.gain.value = 0; glide(g.gain, 1, rise); }
    if (old) { glide(old.gain, 0, rise); old.src.onended = null; old.src.stop(ctx.currentTime + rise + 0.1); }
    s.onended = whole ? finish : more; s.start(ctx.currentTime + Math.max(0, -pos), Math.max(0, pos));
    if (trial) { /* out at the lull, or two minutes in */
      var stop = t0 + last - pos, down = Math.max(t0 + hush + rise, stop - 2.5);
      g.gain.setValueAtTime(1, down); g.gain.linearRampToValueAtTime(0, stop); s.stop(stop);
    }
    now = { src: s, gain: g.gain, from: from, since: ctx.currentTime };
  }
  function more() { get().catch(finish); } /* the head ran out before the whole song was in */
  function finish() { /* the song is over, or could not be had */
    if (done) return; done = true; song = now = null;
    if (button) { var b = button; button = null; b.classList.add('is-away'); setTimeout(function () { b.remove(); }, 600); }
    if (tapped && !piano) try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) {}
    ctx.suspend();
  }
  function begin(where) {
    if (begun) return; begun = true;
    head().catch(get).then(function () { if (!whole && where() + OFF >= song.duration - 1) return get(); }).then(function () {
      if (done) return; if (scrollY > innerHeight) return finish(); /* far too late: the guest is reading */
      if (scrollY > 40) { calm = true; room.gain.value = CALM; }
      var t = where(); play(t, t > 0.5 ? 0.6 : 0); setTimeout(meet, 600); /* a sound slow to wake falls behind the film: catch up */
    }).catch(finish);
  }
  /* back from another app, or a sound that woke late: meet the film where it is */
  function meet() {
    if (done || !now || !film || skipped || open() || film.ended || ctx.state !== 'running') return;
    if (Math.abs(filmAt() - at()) > 0.25) play(filmAt(), 0.4);
  }
  function makeButton() {
    button = document.createElement('button'); button.type = 'button'; button.className = 'mute'; button.setAttribute('aria-label', 'Mute the music'); button.setAttribute('aria-pressed', 'false');
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.500-4H4z"/><path class="on" d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/><path class="off" d="M16 9.500l5 5M21 9.500l-5 5"/></svg>';
    button.addEventListener('click', function (e) { e.stopPropagation(); if (ctx.state !== 'running') { ctx.resume(); return; } /* silent already: this tap brings the sound back */ muted = !muted; button.setAttribute('aria-pressed', muted ? 'true' : 'false'); ctx.resume(); level(); });
    document.body.appendChild(button);
  }
  function tap() {
    if (tapped || done) return; tapped = true;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} /* so it is heard with the phone's silent switch on, like the little piano */
    ctx.resume(); var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
    head().catch(function () {}); /* tapped before the page was done: ask now */
    makeButton();
    if (!film) { begin(function () { return DROP; }); return; } /* Reduce Motion: the names are up at once, so is the song */
    var on = function () { if (film.currentTime > 0.03 && !film.paused) { film.removeEventListener('timeupdate', on); film.removeEventListener('playing', on); begin(function () { return open() ? NAMES : filmAt(); }); } };
    film.addEventListener('playing', on); film.addEventListener('timeupdate', on);
    (function wait() { if (begun || done) return; if (open()) begin(function () { return NAMES; }); else setTimeout(wait, 500); })(); /* a film that never ran: the names are up */
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest || done) return;
    if (e.target.closest('.cover__open')) tap();
    if (e.target.closest('.skip')) { skipped = true; if (now && at() < DROP - SKIPPED) play(DROP - SKIPPED, 0.4); } /* the arrow brings the names in 1.6 s later and the silk is across at about 1.5 s: the drop lands with one of them */
  }, true);
  if (window.enterTapped) tap();
  /* a sound the phone has put to sleep (another app, a call, a tap that came too early) wakes only inside a touch: any touch will do, before or after the names */
  function rouse() { if (tapped && !done && !document.hidden && ctx.state !== 'running') ctx.resume().then(meet, function () {}); }
  ['touchend', 'click', 'keydown'].forEach(function (e) { document.addEventListener(e, rouse, true); });
  /* the first scroll on the names: the same song, further away */
  addEventListener('scroll', function () { if (calm || !now || scrollY < 40) return; calm = true; glide(room.gain, CALM, 6); }, { passive: true });
  /* on the way to the creator (the double tap on the rings): the song bows out under the flower instead of being chopped off when the page changes (2027-01-02, Sridhar: "Song cuts super weirdly when I go to creator") */
  document.addEventListener('door', function () { leaving = true; if (done) return; var g = out.gain, t = ctx.currentTime, v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.linearRampToValueAtTime(v * 0.3, t + 0.6); g.linearRampToValueAtTime(0, t + 1.4); });
  document.addEventListener('door-back', function () { leaving = false; if (done || !tapped) return; level(); ctx.resume().then(meet, function () {}); }); /* Safari brought the page back as it was left */
  /* the little piano has the room to itself while it is open */
  function room4piano() { setTimeout(function () { var up = !!document.querySelector('.ptab[aria-expanded="true"]'); if (up === piano) return; piano = up; if (!done) { level(); if (!up && tapped) try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} } }, 0); }
  document.addEventListener('piano', room4piano); /* sent by js/piano.js whenever its dock opens or shuts */
  document.addEventListener('visibilitychange', function () { if (!tapped || done) return; if (document.hidden) ctx.suspend(); else ctx.resume().then(function () { setTimeout(meet, 500); }); });
  if (trial) {
    window.songTune = { songs: SONGS, speeds: SPEEDS, song: pick, beat: beat, speed: speed, address: address,
      hold: function (on) { hold = on; level(); }, mine: function () { return get().then(function () { return full; }); } }; /* the panel plays the song already here */
    var tune = document.createElement('script'); tune.src = 'js/tune.js?v=2701021400'; document.head.appendChild(tune);
  }
  window.filmSong = function () { return { at: at(), song: at() + OFF, /* film second, song second */ loud: room.gain.value * out.gain.value, state: ctx.state, done: done, here: !!song }; }; /* tests/song.js */
})();
