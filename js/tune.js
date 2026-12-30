/* TRIAL ONLY (2026-12-30): the song's control panel on the test link. Loaded by js/music.js only with ?song=test, so guests never fetch it.
   A pill at the top opens a screen that replays the film around the venue with the song, and sets the song, its speed and where it sits against the film:
   by the beat buttons (the second its strong hit lands, 0.1 at a time) or freely, by dragging the song under the film with a finger. Both move the same number.
   Each song keeps its own on the phone. Done starts the invite again with what was chosen. */
(function () {
  var T = window.songTune, AC = window.AudioContext || window.webkitAudioContext; if (!T || !AC) return;
  var TO = 26, HI = 27, FRAMES = 20, FROM = 9, LO = 6; /* the film seconds played, those the two strips show, and the frames in tune-strip.jpg */
  var MARKS = [[14.1, 'Venue'], [16.2, 'Doves'], [17.6, 'Names']];
  var css = document.createElement('style');
  css.textContent = '.tune-pill{position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top,0px));translate:-50% 0;z-index:400;border:0;border-radius:999px;padding:9px 16px;font:500 13px/1 -apple-system,system-ui,sans-serif;background:#5a1f45;color:#fff;white-space:nowrap}' +
    '.tune{position:fixed;inset:0;z-index:401;background:#1d1017;color:#fff;overflow-y:auto;display:flex;flex-direction:column;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top,0px)) 12px calc(10px + env(safe-area-inset-bottom,0px));font:500 14px/1.3 -apple-system,system-ui,sans-serif;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}' +
    '.tune video{flex:1;min-height:110px;width:100%;object-fit:contain}.tune>*:not(video){width:100%;max-width:640px;flex:none}' +
    '.tune button{border:0;border-radius:999px;padding:11px 16px;font:600 15px/1 -apple-system,system-ui,sans-serif;background:#fbf4e8;color:#3b1a30;touch-action:manipulation}.tune button:disabled{opacity:.45}' +
    '.tune__songs{display:flex;gap:8px;overflow-x:auto;justify-content:safe center}.tune__songs button{background:#3a2431;color:#fbf4e8;white-space:nowrap}.tune__songs button[aria-pressed=true]{background:#fbf4e8;color:#3b1a30}' +
    '.tune__lanes canvas,.tune__all{display:block;width:100%;border-radius:8px;touch-action:none}.tune__film{height:52px;background:#2b1a24}.tune__wave{height:64px;margin-top:4px;background:#3a2431;cursor:grab}.tune__all{height:30px;margin-top:6px;background:#2b1a24}' +
    '.tune__note{font-size:12px;opacity:.75;text-align:center}.tune__steps{display:flex;gap:10px;justify-content:center}' +
    '.tune__step{display:grid;grid-template-columns:40px 1fr 40px;align-items:center;flex:1;max-width:210px;text-align:center}.tune__step span{grid-column:1/4;font-size:12px;opacity:.75;margin-bottom:3px}' +
    '.tune__step button{padding:0;height:40px;font-size:20px}.tune__step output{font-size:19px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '.tune__end{display:flex;gap:12px;justify-content:center}' +
    '@media (max-height:520px){.tune{gap:4px}.tune__film{height:32px}.tune__wave{height:40px}.tune__all{height:20px}.tune__note+.tune__note{display:none}.tune button{padding:8px 14px}.tune__step span{display:none}.tune__step button{padding:0;height:32px}}';
  document.head.appendChild(css);
  var at = { song: T.song, beat: T.beat, speed: T.speed };
  function shown() { return at.beat >= 0 && at.beat <= HI ? at.beat.toFixed(1) + ' s' : 'free'; } /* dragged far from the hit, its second means nothing */
  function label() { return T.songs[at.song].name + ' \u00b7 ' + shown() + ' \u00b7 ' + at.speed.toFixed(2) + '\u00d7'; }
  var pill = document.createElement('button'); pill.type = 'button'; pill.className = 'tune-pill';
  pill.textContent = 'Controls \u00b7 ' + label(); document.body.appendChild(pill);
  var strip = new Image(); strip.onload = function () { if (box) draw(); };
  var box = null, ctx, v, play, beatOut, speedOut, note, filmLane, waveLane, allLane, chips = {};
  var src = null, buf = null, url = '', low = null, all = null, film = false, on = false, since = 0, head = FROM, frame = 0;
  function el(tag, props, parent) { var n = document.createElement(tag); for (var k in props) n[k] = props[k]; if (parent) parent.appendChild(n); return n; }
  function song() { return T.songs[at.song]; }
  function offset() { return song().hit / at.speed - at.beat; } /* the file's second at the film's first */
  function clock(t) { return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60).toFixed(1); }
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
  function ready() { play.disabled = !(buf && film); play.textContent = play.disabled ? 'Loading\u2026' : on ? '\u25a0 Stop' : FROM < 9 ? '\u25b6 Play from the start' : '\u25b6 Play around the venue'; }
  function replay() {
    if (!(buf && film)) return; ctx.resume(); on = false; cancelAnimationFrame(frame); quiet(); v.pause(); frameUp(); head = FROM;
    v.currentTime = FROM; var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  /* what is drawn: the low end of the song (the drums) bright over its whole loudness, in the file's own seconds */
  function peaks(b, step) {
    var d = b.getChannelData(0), n = Math.round(b.sampleRate * step), count = Math.ceil(d.length / n), lo = new Float32Array(count), full = new Float32Array(count), k = 1 - Math.exp(-2 * Math.PI * 140 / b.sampleRate), y = 0, max = 1e-6, mlo = 1e-6, i, j;
    for (i = 0; i < count; i++) {
      var s = 0, l = 0, end = Math.min(d.length, (i + 1) * n);
      for (j = i * n; j < end; j++) { y += k * (d[j] - y); l += y * y; s += d[j] * d[j]; }
      full[i] = Math.sqrt(s / n); lo[i] = Math.sqrt(l / n); if (full[i] > max) max = full[i]; if (lo[i] > mlo) mlo = lo[i];
    }
    for (i = 0; i < count; i++) { full[i] /= max; lo[i] /= mlo; }
    return { step: step, lo: lo, full: full };
  }
  function paint(c) { var r = c.getBoundingClientRect(), k = window.devicePixelRatio || 1; if (c.width !== Math.round(r.width * k)) { c.width = Math.round(r.width * k); c.height = Math.round(r.height * k); } var g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, r.width, r.height); return { g: g, w: r.width, h: r.height }; }
  function line(p, x, colour, wide) { p.g.fillStyle = colour; p.g.fillRect(x - wide / 2, 0, wide, p.h); }
  function draw() {
    if (!box) return;
    var f = paint(filmLane), w = paint(waveLane), a = paint(allLane), pps = f.w / (HI - LO), x = function (t) { return (t - LO) * pps; }, t, i;
    if (strip.complete && strip.width) {
      var tile = strip.width / FRAMES;
      for (t = LO; t < HI; t++) f.g.drawImage(strip, tile * Math.min(t, FRAMES - 2), 0, tile, strip.height, x(t), 0, pps + 0.5, f.h);
    }
    f.g.font = '600 11px -apple-system,system-ui,sans-serif';
    MARKS.forEach(function (m, n) { line(f, x(m[0]), '#ffd98a', 1.5); line(w, x(m[0]), 'rgba(255,217,138,.5)', 1.5); var tw = f.g.measureText(m[1]).width + 8, lx = n ? x(m[0]) + 1 : x(m[0]) - tw - 1; f.g.fillStyle = 'rgba(29,16,23,.85)'; f.g.fillRect(lx, n === 2 ? f.h - 17 : 2, tw, 15); f.g.fillStyle = '#ffd98a'; f.g.fillText(m[1], lx + 4, n === 2 ? f.h - 6 : 13); });
    if (low) {
      var o = offset(), mid = w.h / 2;
      for (var px = 0; px < w.w; px += 2) {
        var from = Math.floor((LO + px / pps + o) / low.step), to = Math.ceil((LO + (px + 2) / pps + o) / low.step), L = 0, F = 0;
        for (i = Math.max(0, from); i < to && i < low.full.length; i++) { if (low.lo[i] > L) L = low.lo[i]; if (low.full[i] > F) F = low.full[i]; }
        if (F) { w.g.fillStyle = 'rgba(251,244,232,.3)'; w.g.fillRect(px, mid - F * mid * 0.95, 1.5, F * mid * 1.9); w.g.fillStyle = '#f29ac1'; var h = Math.pow(L, 1.5) * mid * 0.95; w.g.fillRect(px, mid - h, 1.5, h * 2); }
      }
      var top = 0; for (i = 0; i < all.full.length; i++) if (all.full[i] > top) top = all.full[i];
      for (px = 0; px < a.w; px += 2) { var v0 = all.full[Math.floor(px / a.w * all.full.length)] / (top || 1); a.g.fillStyle = 'rgba(251,244,232,.55)'; a.g.fillRect(px, a.h / 2 - v0 * a.h * 0.45, 1.5, v0 * a.h * 0.9); }
      var k = a.w / buf.duration; a.g.strokeStyle = '#ffd98a'; a.g.lineWidth = 2; a.g.strokeRect((LO + o) * k, 1, (HI - LO) * k, a.h - 2); /* the part under the film */
      line(a, (song().hit / at.speed) * k, '#f29ac1', 2);
    }
    if (low && at.beat > LO && at.beat < HI) { w.g.fillStyle = '#f29ac1'; w.g.font = '600 11px -apple-system,system-ui,sans-serif'; line(w, x(at.beat), '#f29ac1', 1.5); w.g.fillText('Beat', x(at.beat) + 4, 12); }
    if (on) { line(f, x(head), '#fff', 2); line(w, x(head), '#fff', 2); }
    beatOut.textContent = shown(); speedOut.textContent = at.speed.toFixed(2) + '\u00d7';
    note.textContent = offset() >= 0 ? 'At Enter the song starts from ' + clock(offset() * at.speed) + ' of the recording' : 'At Enter: ' + (-offset()).toFixed(1) + ' s of quiet, then the song from its start';
  }
  function load(then) { /* the chosen song at the chosen speed; only one is held in memory */
    var want = T.address(at.song, at.speed), mine = box; url = want; buf = low = null; quiet(); frameUp(); ready(); draw();
    fetch(want).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }).then(function (b) {
      if (box !== mine || url !== want) return; buf = b; low = peaks(b, 0.03); all = peaks(b, 0.5); ready(); draw(); if (then) then();
    }).catch(function () { if (box === mine && url === want) play.textContent = 'The song did not load. Close and try again.'; });
  }
  function keep() { try { localStorage.setItem('trialPick', at.song); localStorage.setItem('trialMix:' + at.song + ':' + song().beat, at.beat + ',' + at.speed); } catch (e) {} }
  function place(b) { /* the song moved: anywhere that leaves something of it under the film */
    var H = song().hit / at.speed, length = buf ? buf.duration : H + 60;
    at.beat = Math.round(Math.min(H + 15, Math.max(H - length + 15, b)) * 10) / 10; keep(); draw();
  }
  function nudge(by) { if (on) stop(); place(at.beat + by); replay(); }
  function speed(by) { var i = T.speeds.indexOf(at.speed) + by; if (i < 0 || i >= T.speeds.length) return; stop(); var was = at.speed; at.speed = T.speeds[i];
    var H = song().hit, starts = at.beat - H / was; /* a song that comes in after Enter keeps coming in then; else what sounds at the names stays there */
    at.beat = Math.round((starts > 0 ? starts + H / at.speed : 17.6 - (17.6 - at.beat) * was / at.speed) * 10) / 10; keep(); ctx.resume(); load(replay); }
  function choose(id) {
    if (id === at.song) return; stop();
    at.song = id; at.beat = T.songs[id].beat; at.speed = 1;
    try { var k = (localStorage.getItem('trialMix:' + id + ':' + at.beat) || '').split(','); if (!isNaN(parseFloat(k[0]))) at.beat = parseFloat(k[0]); if (T.speeds.indexOf(+k[1]) >= 0) at.speed = +k[1]; } catch (e) {}
    for (var c in chips) chips[c].setAttribute('aria-pressed', c === id);
    keep(); ctx.resume(); load(replay);
  }
  function close() {
    on = false; cancelAnimationFrame(frame); quiet(); ctx.close(); URL.revokeObjectURL(v.src); box.remove(); box = null; buf = low = all = null; removeEventListener('resize', draw);
    if (at.song !== T.song || at.beat !== T.beat || at.speed !== T.speed) location.reload(); else T.hold(false);
  }
  function stepper(name, row, minus, plus, less, more) {
    var s = el('div', { className: 'tune__step' }, row); el('span', { textContent: name }, s);
    var m = el('button', { type: 'button', textContent: '\u2212' }, s), out = el('output', {}, s), p = el('button', { type: 'button', textContent: '+' }, s);
    m.setAttribute('aria-label', less); p.setAttribute('aria-label', more); m.addEventListener('click', minus); p.addEventListener('click', plus); return out;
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
    v = el('video', { muted: true, playsInline: true, preload: 'auto' }, box); v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.addEventListener('playing', sound);
    var songs = el('div', { className: 'tune__songs' }, box); chips = {};
    Object.keys(T.songs).forEach(function (id) { var c = chips[id] = el('button', { type: 'button', textContent: T.songs[id].name }, songs); c.setAttribute('aria-pressed', id === at.song); c.addEventListener('click', function () { choose(id); }); });
    var lanes = el('div', { className: 'tune__lanes' }, box);
    filmLane = el('canvas', { className: 'tune__film' }, lanes);
    waveLane = el('canvas', { className: 'tune__wave' }, lanes); waveLane.setAttribute('aria-label', 'Drag the song against the film');
    allLane = el('canvas', { className: 'tune__all' }, lanes); allLane.setAttribute('aria-label', 'The whole song: tap or drag to jump');
    drag(waveLane, null, function (ev, dx, b0) { place(b0 + dx / waveLane.getBoundingClientRect().width * (HI - LO)); });
    var jump = function (ev) { var r = allLane.getBoundingClientRect(), pos = (ev.clientX - r.left) / r.width * buf.duration; place(song().hit / at.speed - (pos - 16.5)); };
    drag(allLane, jump, jump);
    note = el('div', { className: 'tune__note' }, box);
    el('div', { className: 'tune__note', textContent: 'Drag the song to move it. The thin bar below is all of it.' }, box);
    var steps = el('div', { className: 'tune__steps' }, box);
    beatOut = stepper('Beat at', steps, function () { nudge(-0.1); }, function () { nudge(0.1); }, 'Beat earlier', 'Beat later');
    speedOut = stepper('Speed', steps, function () { speed(-1); }, function () { speed(1); }, 'Slower', 'Faster');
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
