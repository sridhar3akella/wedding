/* TRIAL ONLY (2026-12-30): the song's controls on the test link. Loaded by js/music.js only with ?song=test, so guests never fetch it.
   A pill at the top opens a screen with the film, the songs, one strip of the song to drag under the film, where the song starts, its speed, Play and Done.
   Each song keeps its own on the phone. Done starts the invite again with what was chosen. Sridhar: "Little confusing. Simplify it", so nothing else goes on it unasked. */
(function () {
  var T = window.songTune, AC = window.AudioContext || window.webkitAudioContext; if (!T || !AC) return;
  var TO = 26, HI = 27, FRAMES = 20, FROM = 9, LO = 6; /* the film seconds played, those the two strips show, and the frames in tune-strip.jpg */
  var MARKS = [[14.1, 'Venue'], [17.6, 'Names']];
  var css = document.createElement('style');
  css.textContent = '.tune-pill{position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top,0px));translate:-50% 0;z-index:400;border:0;border-radius:999px;padding:9px 16px;font:500 13px/1 -apple-system,system-ui,sans-serif;background:#5a1f45;color:#fff;white-space:nowrap}' +
    '.tune{position:fixed;inset:0;z-index:401;background:#1d1017;color:#fff;overflow-y:auto;display:flex;flex-direction:column;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top,0px)) 12px calc(10px + env(safe-area-inset-bottom,0px));font:500 14px/1.3 -apple-system,system-ui,sans-serif;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}' +
    '.tune__screen{position:relative;flex:1;min-height:110px;width:100%}.tune__screen>*{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.tune__screen img{opacity:0;transition:opacity .5s;pointer-events:none}.tune__screen.is-names img{opacity:1}.tune>*:not(.tune__screen){width:100%;max-width:640px;flex:none}' +
    '.tune button{border:0;border-radius:999px;padding:11px 16px;font:600 15px/1 -apple-system,system-ui,sans-serif;background:#fbf4e8;color:#3b1a30;touch-action:manipulation}.tune button:disabled{opacity:.45}' +
    '.tune__songs{display:grid;grid-template-columns:1fr 1fr;gap:6px 8px;max-width:340px!important}.tune__songs button{background:#3a2431;color:#fbf4e8;white-space:nowrap}.tune__songs button[aria-pressed=true]{background:#fbf4e8;color:#3b1a30}' +
    '.tune__lanes canvas{display:block;width:100%;border-radius:8px;touch-action:none}.tune__film{height:52px;background:#2b1a24}.tune__wave{height:72px;margin-top:4px;background:#3a2431;cursor:grab}' +
    '.tune__step{display:grid;grid-template-columns:1fr 56px 96px 56px;align-items:center;max-width:340px!important;text-align:center}.tune__step span{text-align:left;opacity:.75}' +
    '.tune__step button{padding:0;height:40px;font-size:20px}.tune__step output{font-size:19px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '.tune__end{display:flex;gap:12px;justify-content:center}' +
    '@media (max-height:520px){.tune{gap:4px}.tune__songs{grid-template-columns:repeat(4,auto);max-width:640px!important}.tune__film{height:32px}.tune__wave{height:40px}.tune button{padding:8px 14px}.tune__step button{padding:0;height:32px}}';
  document.head.appendChild(css);
  var at = { song: T.song, beat: T.beat, speed: T.speed };
  var pill = document.createElement('button'); pill.type = 'button'; pill.className = 'tune-pill';
  pill.textContent = 'Song: ' + T.songs[at.song].name + ' \u00b7 change'; document.body.appendChild(pill);
  var strip = new Image(); strip.onload = function () { if (box) draw(); };
  var box = null, screen, ctx, v, play, startOut, speedOut, filmLane, waveLane, chips = {}, got = 0;
  var src = null, buf = null, url = '', low = null, film = false, on = false, since = 0, head = FROM, frame = 0;
  function el(tag, props, parent) { var n = document.createElement(tag); for (var k in props) n[k] = props[k]; if (parent) parent.appendChild(n); return n; }
  function song() { return T.songs[at.song]; }
  function offset() { return song().hit / at.speed - at.beat; } /* the file's second at the film's first */
  function clock(t) { t = Math.round(t * 10) / 10; return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60).toFixed(1); }
  function startsAt() { var o = offset(); return o > -0.05 ? clock(Math.max(0, o) * at.speed + (song().trim || 0)) : 'in ' + (-o).toFixed(1) + ' s'; } /* the recording's time at Enter; "in 3.0 s": quiet first */
  function frameUp() { var comes = -offset(), early = comes > 0 && comes < 9; FROM = early ? Math.max(0, comes - 1.5) : 9; LO = early ? 0 : 6; } /* a song that comes in early is shown and played from before it does */
  function quiet() { if (src) { try { src.stop(); } catch (e) {} src = null; } }
  function stop() { on = false; cancelAnimationFrame(frame); quiet(); v.pause(); ready(); draw(); }
  function sound() { /* the song at the film's second */
    quiet(); if (!buf || v.paused || on) return;
    var t = v.currentTime, pos = t + offset(); since = ctx.currentTime - t; on = true;
    if (pos < buf.duration) { src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); src.start(ctx.currentTime + Math.max(0, -pos), Math.max(0, pos)); }
    ready(); run();
  }
  function run() { /* the line across both strips; past the film's end the names stay and the song goes on */
    if (!on) return; head = ctx.currentTime - since;
    if (head >= TO) return stop();
    draw(); frame = requestAnimationFrame(run);
  }
  function ready() { play.disabled = !(buf && film); play.textContent = play.disabled ? 'Loading' + (!buf && got ? ' ' + got + '%' : '\u2026') : on ? '\u25a0 Stop' : '\u25b6 Play'; }
  function replay() {
    if (!(buf && film)) return; ctx.resume(); on = false; cancelAnimationFrame(frame); quiet(); v.pause(); frameUp(); head = FROM;
    v.currentTime = FROM; var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  /* what is drawn: how loud the song is, mostly its low end (the drums), in the file's own seconds */
  function peaks(b, step) {
    var d = b.getChannelData(0), n = Math.round(b.sampleRate * step), count = Math.ceil(d.length / n), out = new Float32Array(count), k = 1 - Math.exp(-2 * Math.PI * 300 / b.sampleRate), y = 0, max = 1e-6, i, j;
    for (i = 0; i < count; i++) {
      var l = 0, end = Math.min(d.length, (i + 1) * n);
      for (j = i * n; j < end; j++) { y += k * (d[j] - y); l += y * y; }
      out[i] = Math.sqrt(l / n); if (out[i] > max) max = out[i];
    }
    for (i = 0; i < count; i++) out[i] /= max;
    return { step: step, v: out };
  }
  function paint(c) { var r = c.getBoundingClientRect(), k = window.devicePixelRatio || 1; if (c.width !== Math.round(r.width * k)) { c.width = Math.round(r.width * k); c.height = Math.round(r.height * k); } var g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, r.width, r.height); return { g: g, w: r.width, h: r.height }; }
  function line(p, x, colour, wide) { p.g.fillStyle = colour; p.g.fillRect(x - wide / 2, 0, wide, p.h); }
  function draw() {
    if (!box) return;
    var f = paint(filmLane), w = paint(waveLane), pps = f.w / (HI - LO), x = function (t) { return (t - LO) * pps; }, t, i;
    if (strip.complete && strip.width) {
      var tile = strip.width / FRAMES;
      for (t = LO; t < HI; t++) f.g.drawImage(strip, tile * Math.min(t, FRAMES - 2), 0, tile, strip.height, x(t), 0, pps + 0.5, f.h);
    }
    f.g.font = w.g.font = '600 11px -apple-system,system-ui,sans-serif';
    MARKS.forEach(function (m, n) { line(f, x(m[0]), '#ffd98a', 1.5); line(w, x(m[0]), 'rgba(255,217,138,.6)', 1.5); var tw = f.g.measureText(m[1]).width + 8, lx = n ? x(m[0]) + 1 : x(m[0]) - tw - 1; f.g.fillStyle = 'rgba(29,16,23,.85)'; f.g.fillRect(lx, 2, tw, 15); f.g.fillStyle = '#ffd98a'; f.g.fillText(m[1], lx + 4, 13); });
    if (low) {
      var o = offset(), mid = w.h / 2;
      for (var px = 0; px < w.w; px += 3) {
        var from = Math.floor((LO + px / pps + o) / low.step), to = Math.ceil((LO + (px + 3) / pps + o) / low.step), L = 0;
        for (i = Math.max(0, from); i < to && i < low.v.length; i++) if (low.v[i] > L) L = low.v[i];
        if (L) { w.g.fillStyle = '#f29ac1'; var h = Math.max(1, L * mid * 0.8); w.g.fillRect(px, mid - h, 2, h * 2); }
      }
    }
    w.g.fillStyle = '#fbf4e8'; w.g.fillText(low ? '\u25c0  drag the song  \u25b6' : 'Loading the song\u2026', 8, w.h - 6);
    if (on) { line(f, x(head), '#fff', 2); line(w, x(head), '#fff', 2); }
    screen.classList.toggle('is-names', head >= 17.6);
    startOut.textContent = startsAt(); speedOut.textContent = at.speed.toFixed(2) + '\u00d7';
  }
  function arrive(want) { /* the song's file, saying how far it has come */
    return fetch(want).then(function (r) {
      if (!r.ok) throw 0; var total = +r.headers.get('content-length');
      if (!total || !r.body || !r.body.getReader) return r.arrayBuffer();
      var read = r.body.getReader(), parts = [], n = 0;
      return (function more() { return read.read().then(function (c) {
        if (c.done) return new Blob(parts).arrayBuffer();
        parts.push(c.value); n += c.value.length; if (want === url && box) { got = Math.min(99, Math.round(n / total * 100)); ready(); } return more();
      }); })();
    }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); });
  }
  function load(then) { /* the chosen song at the chosen speed; only one is held in memory */
    var want = T.address(at.song, at.speed), mine = box; url = want; buf = low = null; got = 0; quiet(); frameUp(); ready(); draw();
    (at.song === T.song && at.speed === T.speed ? T.mine() : arrive(want)).then(function (b) {
      if (box !== mine || url !== want) return; buf = b; low = peaks(b, 0.03); ready(); draw(); if (then) then();
    }).catch(function () { if (box === mine && url === want) play.textContent = 'The song did not load. Close and try again.'; });
  }
  function keep() { try { localStorage.setItem('trialPick', at.song); localStorage.setItem('trialMix:' + at.song + ':' + song().beat, at.beat + ',' + at.speed); } catch (e) {} }
  function place(b) { /* the song moved: anywhere that leaves something of it under the film */
    var H = song().hit / at.speed, length = buf ? buf.duration : H + 60;
    at.beat = Math.round(Math.min(H + 15, Math.max(H - length + 15, b)) * 10) / 10; keep(); draw();
  }
  function nudge(by) { if (on) stop(); place(at.beat - by / at.speed); } /* a later start in the recording is an earlier beat */
  function speed(by) {
    var i = T.speeds.indexOf(at.speed) + by; if (i < 0 || i >= T.speeds.length) return; stop();
    var H = song().hit, was = at.speed, o = offset(); at.speed = T.speeds[i];
    at.beat = Math.round((H / at.speed - (o > 0 ? o * was / at.speed : o)) * 10) / 10; /* it starts where it did */
    keep(); ctx.resume(); load(replay);
  }
  function choose(id) {
    if (id === at.song) return; stop();
    at.song = id; at.beat = T.songs[id].beat; at.speed = 1;
    try { var k = (localStorage.getItem('trialMix:' + id + ':' + at.beat) || '').split(','); if (!isNaN(parseFloat(k[0]))) at.beat = parseFloat(k[0]); if (T.speeds.indexOf(+k[1]) >= 0) at.speed = +k[1]; } catch (e) {}
    for (var c in chips) chips[c].setAttribute('aria-pressed', c === id);
    keep(); ctx.resume(); load(replay);
  }
  function close() {
    on = false; cancelAnimationFrame(frame); quiet(); ctx.close(); URL.revokeObjectURL(v.src); box.remove(); box = null; buf = low = null; removeEventListener('resize', draw);
    if (at.song !== T.song || at.beat !== T.beat || at.speed !== T.speed) location.reload(); else T.hold(false);
  }
  function stepper(name, minus, plus, less, more) { /* held down, it goes on, and faster */
    var s = el('div', { className: 'tune__step' }, box); el('span', { textContent: name }, s);
    var m = el('button', { type: 'button', textContent: '\u2212' }, s), out = el('output', {}, s), p = el('button', { type: 'button', textContent: '+' }, s);
    m.setAttribute('aria-label', less); p.setAttribute('aria-label', more); m.addEventListener('click', minus); p.addEventListener('click', plus); return out;
  }
  function held(b, step) { /* one tap: 0.1 s. Held: on and on, a second at a time after a moment; then it plays */
    var wait = 0, n = 0, long = false;
    function go() { n++; long = true; step(n > 10 ? 1 : 0.1); wait = setTimeout(go, 120); }
    function up() { clearTimeout(wait); if (long) { long = false; ctx.resume(); replay(); } }
    b.addEventListener('pointerdown', function () { n = 0; long = false; wait = setTimeout(go, 450); });
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    var last = 0; b.addEventListener('pointerup', function () { last = n; });
    b.addEventListener('click', function () { if (last) { last = 0; return; } step(0.1); ctx.resume(); replay(); });
  }
  function drag(c, start, move) { /* a finger on a strip */
    var id = null, x0 = 0, b0 = 0, moved = false;
    c.addEventListener('pointerdown', function (e) { if (!buf || id !== null) return; id = e.pointerId; x0 = e.clientX; if (on) stop(); b0 = at.beat; moved = false; try { c.setPointerCapture(id); } catch (x) {} if (start) { start(e); b0 = at.beat; moved = true; } });
    c.addEventListener('pointermove', function (e) { if (e.pointerId !== id) return; if (Math.abs(e.clientX - x0) > 2) moved = true; if (moved) move(e, e.clientX - x0, b0); });
    function up(e) { if (e.pointerId !== id) return; id = null; if (moved) { ctx.resume(); replay(); } }
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }
  pill.addEventListener('click', function (e) {
    e.stopPropagation(); if (box) return;
    T.hold(true);
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (x) {}
    ctx = new AC(); ctx.resume(); film = on = false;
    box = el('div', { className: 'tune' }); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Song controls');
    screen = el('div', { className: 'tune__screen' }, box);
    v = el('video', { muted: true, playsInline: true, preload: 'auto' }, screen); v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.addEventListener('playing', sound);
    el('img', { src: 'assets/intro/tune-names-' + (innerWidth > innerHeight ? 'wide' : 'tall') + '.jpg', alt: 'Sridhar and Manasa' }, screen); /* the names are the page's own words over the film, so the film alone ends on white: a picture of them */
    var songs = el('div', { className: 'tune__songs' }, box); chips = {};
    Object.keys(T.songs).forEach(function (id) { var c = chips[id] = el('button', { type: 'button', textContent: T.songs[id].name }, songs); c.setAttribute('aria-pressed', id === at.song); c.addEventListener('click', function () { choose(id); }); });
    var lanes = el('div', { className: 'tune__lanes' }, box);
    filmLane = el('canvas', { className: 'tune__film' }, lanes);
    waveLane = el('canvas', { className: 'tune__wave' }, lanes); waveLane.setAttribute('aria-label', 'Drag the song against the film');
    drag(waveLane, null, function (ev, dx, b0) { place(b0 + dx / waveLane.getBoundingClientRect().width * (HI - LO)); });
    var row = el('div', { className: 'tune__step' }, box); el('span', { textContent: 'Starts at' }, row);
    var back = el('button', { type: 'button', textContent: '\u2212' }, row); startOut = el('output', {}, row); var on1 = el('button', { type: 'button', textContent: '+' }, row);
    back.setAttribute('aria-label', 'Start earlier'); on1.setAttribute('aria-label', 'Start later'); held(back, function (d) { nudge(-d); }); held(on1, function (d) { nudge(d); });
    speedOut = stepper('Speed', function () { speed(-1); }, function () { speed(1); }, 'Slower', 'Faster');
    var end = el('div', { className: 'tune__end' }, box);
    play = el('button', { type: 'button' }, end); play.addEventListener('click', function () { if (on) stop(); else replay(); });
    el('button', { type: 'button', textContent: 'Done' }, end).addEventListener('click', close);
    box.addEventListener('click', function (x) { x.stopPropagation(); });
    document.body.appendChild(box); addEventListener('resize', draw); if (!strip.src) strip.src = 'assets/intro/tune-strip.jpg'; load();
    var mine = box;
    /* the film is taken whole, so a jump to the venue is exact on every phone */
    fetch('assets/intro/trial-3d-v18-' + (innerWidth > innerHeight ? 'wide-' : '') + '720.mp4').then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      if (box !== mine) return;
      v.addEventListener('loadeddata', function () { v.currentTime = FROM; film = true; ready(); }, { once: true }); v.src = URL.createObjectURL(b); v.load();
    }).catch(function () { if (box === mine) play.textContent = 'The film did not load. Close and try again.'; });
  });
})();
