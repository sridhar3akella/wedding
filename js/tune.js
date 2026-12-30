/* TRIAL ONLY (2026-12-30): the song's control panel on the test link. Loaded by js/music.js only with ?song=test, so guests never fetch it.
   A pill at the top opens a screen that replays the film from just before the venue with the song, and sets the song, the second its beat hits and its speed.
   Each song keeps its own beat and speed on the phone. Done starts the invite again with what was chosen. */
(function () {
  var T = window.songTune, AC = window.AudioContext || window.webkitAudioContext; if (!T || !AC) return;
  var FROM = 14, css = document.createElement('style');
  css.textContent = '.tune-pill{position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top,0px));translate:-50% 0;z-index:400;border:0;border-radius:999px;padding:9px 16px;font:500 13px/1 -apple-system,system-ui,sans-serif;background:#5a1f45;color:#fff;white-space:nowrap}' +
    '.tune{position:fixed;inset:0;z-index:401;background:#1d1017;color:#fff;display:flex;flex-direction:column;align-items:center;gap:12px;padding:12px 14px calc(14px + env(safe-area-inset-bottom,0px));font:500 15px/1.3 -apple-system,system-ui,sans-serif}' +
    '.tune video{flex:1;min-height:0;width:100%;object-fit:contain}.tune button,.tune select{border:0;border-radius:999px;padding:13px 18px;font:600 16px/1 -apple-system,system-ui,sans-serif;background:#fbf4e8;color:#3b1a30;touch-action:manipulation}' +
    '.tune button:disabled{opacity:.45}.tune__row{display:grid;grid-template-columns:64px 62px 92px 62px;gap:10px;align-items:center;width:100%;max-width:330px;justify-content:center}' +
    '.tune__row span{font-size:13px;opacity:.75}.tune__row button{padding:13px 0;font-size:20px}.tune__row select{grid-column:2/5;width:100%;text-align:center}' +
    '.tune output{text-align:center;font-size:24px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}.tune__end{display:flex;gap:12px}';
  document.head.appendChild(css);
  var at = { song: T.song, beat: T.beat, speed: T.speed };
  var pill = document.createElement('button'); pill.type = 'button'; pill.className = 'tune-pill';
  pill.textContent = 'Controls \u00b7 ' + T.songs[at.song].name + ' \u00b7 ' + at.beat.toFixed(1) + ' s \u00b7 ' + at.speed.toFixed(2) + '\u00d7'; document.body.appendChild(pill);
  var box = null, ctx, v, play, beatOut, speedOut, src = null, buf = null, got = {}, film = false, stopper = 0;
  function el(tag, props, parent) { var n = document.createElement(tag); for (var k in props) n[k] = props[k]; if (parent) parent.appendChild(n); return n; }
  function quiet() { clearTimeout(stopper); if (src) { try { src.stop(); } catch (e) {} src = null; } }
  function offset() { return T.songs[at.song].built / at.speed - at.beat; }
  function sound() { /* the song at the film's second */
    quiet(); if (!buf || v.paused) return;
    var pos = v.currentTime + offset(); src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
    src.start(ctx.currentTime + Math.max(0, -pos), Math.max(0, pos));
    stopper = setTimeout(function () { quiet(); v.pause(); }, (FROM + 9 - v.currentTime) * 1000); /* a few seconds past the names */
  }
  function ready() { play.disabled = !(buf && film); play.textContent = play.disabled ? 'Loading\u2026' : '\u25b6 Play from the venue'; }
  function replay() { if (play.disabled) return; ctx.resume(); quiet(); v.pause(); v.currentTime = FROM; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  function load(then) { /* the chosen song at the chosen speed */
    var url = T.address(at.song, at.speed), mine = box; buf = null; quiet(); ready();
    got[url] = got[url] || fetch(url).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); });
    got[url].then(function (b) { if (box !== mine || url !== T.address(at.song, at.speed)) return; buf = b; ready(); if (then) then(); },
      function () { delete got[url]; if (box === mine) play.textContent = 'The song did not load. Close and try again.'; });
  }
  function keep() { try { localStorage.setItem('trialSong', at.song); localStorage.setItem('trialMix:' + at.song + ':' + T.songs[at.song].built, at.beat + ',' + at.speed); } catch (e) {} }
  function show() { beatOut.textContent = at.beat.toFixed(1) + ' s'; speedOut.textContent = at.speed.toFixed(2) + '\u00d7'; }
  function beat(by) { at.beat = Math.min(19, Math.max(15, Math.round((at.beat + by) * 10) / 10)); keep(); show(); replay(); }
  function speed(by) { var i = T.speeds.indexOf(at.speed) + by; if (i < 0 || i >= T.speeds.length) return; at.speed = T.speeds[i]; keep(); show(); v.pause(); ctx.resume(); load(replay); }
  function choose(id) {
    at.song = id; at.beat = T.songs[id].built; at.speed = 1;
    try { var k = (localStorage.getItem('trialMix:' + id + ':' + at.beat) || '').split(','); if (+k[0]) at.beat = +k[0]; if (T.speeds.indexOf(+k[1]) >= 0) at.speed = +k[1]; } catch (e) {}
    keep(); show(); v.pause(); load(replay);
  }
  function close() {
    quiet(); ctx.close(); URL.revokeObjectURL(v.src); box.remove(); box = null;
    if (at.song !== T.song || at.beat !== T.beat || at.speed !== T.speed) location.reload(); else T.hold(false);
  }
  function stepper(name, row, minus, plus, less, more) {
    el('span', { textContent: name }, row);
    el('button', { type: 'button', textContent: '\u2212' }, row).addEventListener('click', minus);
    var out = el('output', {}, row), b = el('button', { type: 'button', textContent: '+' }, row);
    b.addEventListener('click', plus); b.previousSibling.previousSibling.setAttribute('aria-label', less); b.setAttribute('aria-label', more);
    return out;
  }
  pill.addEventListener('click', function (e) {
    e.stopPropagation(); if (box) return;
    T.hold(true);
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (x) {}
    ctx = new AC(); ctx.resume(); got = {}; film = false;
    box = el('div', { className: 'tune' }); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Song controls');
    v = el('video', { muted: true, playsInline: true, preload: 'auto' }, box); v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.addEventListener('playing', sound);
    var song = el('div', { className: 'tune__row' }, box); el('span', { textContent: 'Song' }, song);
    var list = el('select', {}, song); list.setAttribute('aria-label', 'Song');
    for (var id in T.songs) el('option', { value: id, textContent: T.songs[id].name, selected: id === at.song }, list);
    list.addEventListener('change', function () { ctx.resume(); choose(list.value); });
    beatOut = stepper('Beat at', el('div', { className: 'tune__row' }, box), function () { beat(-0.1); }, function () { beat(0.1); }, 'Beat earlier', 'Beat later');
    speedOut = stepper('Speed', el('div', { className: 'tune__row' }, box), function () { speed(-1); }, function () { speed(1); }, 'Slower', 'Faster');
    var end = el('div', { className: 'tune__end' }, box);
    play = el('button', { type: 'button' }, end); play.addEventListener('click', replay);
    el('button', { type: 'button', textContent: 'Done' }, end).addEventListener('click', close);
    box.addEventListener('click', function (x) { x.stopPropagation(); });
    document.body.appendChild(box); show(); load();
    var mine = box;
    /* the film is taken whole, so a jump to the venue is exact on every phone */
    fetch('assets/intro/trial-3d-v18-' + (innerWidth > innerHeight ? 'wide-' : '') + '720.mp4').then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      if (box !== mine) return;
      v.addEventListener('loadeddata', function () { v.currentTime = FROM; film = true; ready(); }, { once: true }); v.src = URL.createObjectURL(b); v.load();
    }).catch(function () { if (box === mine) play.textContent = 'The film did not load. Close and try again.'; });
  });
})();
