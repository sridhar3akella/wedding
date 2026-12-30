/* TRIAL ONLY (2026-12-30): earlier / later buttons for the beat, on the test link. Loaded by js/music.js only with ?song=test, so guests never fetch it.
   A pill at the top opens a small screen that replays the film from just before the birds with the song, moves the beat by 0.1 s and shows the second it lands on. The number is kept on the phone and the test link plays with it. */
(function () {
  var T = window.songTune, AC = window.AudioContext || window.webkitAudioContext; if (!T || !AC) return;
  var FROM = 14, css = document.createElement('style');
  css.textContent = '.tune-pill{position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top,0px));translate:-50% 0;z-index:400;border:0;border-radius:999px;padding:9px 16px;font:500 13px/1 -apple-system,system-ui,sans-serif;background:#5a1f45;color:#fff;white-space:nowrap}' +
    '.tune{position:fixed;inset:0;z-index:401;background:#1d1017;color:#fff;display:flex;flex-direction:column;align-items:center;gap:14px;padding:14px 14px calc(18px + env(safe-area-inset-bottom,0px));font:500 15px/1.3 -apple-system,system-ui,sans-serif}' +
    '.tune video{flex:1;min-height:0;width:100%;object-fit:contain}.tune button{border:0;border-radius:999px;padding:14px 18px;font:600 16px/1 -apple-system,system-ui,sans-serif;background:#fbf4e8;color:#3b1a30;touch-action:manipulation}' +
    '.tune button:disabled{opacity:.5}.tune__row{display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap}.tune output{min-width:120px;text-align:center;font-size:30px;font-weight:600;font-variant-numeric:tabular-nums}';
  document.head.appendChild(css);
  var pill = document.createElement('button'); pill.type = 'button'; pill.className = 'tune-pill'; document.body.appendChild(pill);
  function label() { pill.textContent = 'Beat ' + T.beat().toFixed(1) + ' s \u00b7 tune'; }
  label();
  var box = null, ctx = null, buf = null, src = null, v = null, out = null, play = null, stopper = 0;
  function quiet() { clearTimeout(stopper); if (src) { try { src.stop(); } catch (e) {} src = null; } }
  function sound() { /* the song at the film's second */
    quiet(); if (!buf || v.paused && !v.ended) return;
    var pos = v.currentTime + T.built - T.beat(); src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
    src.start(ctx.currentTime + Math.max(0, -pos), Math.max(0, pos));
    stopper = setTimeout(function () { quiet(); v.pause(); }, (FROM + 9 - v.currentTime) * 1000); /* a few seconds past the names */
  }
  function replay() { ctx.resume(); quiet(); v.pause(); v.currentTime = FROM; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  function move(by) { T.set(Math.min(19, Math.max(15, Math.round((T.beat() + by) * 10) / 10))); out.textContent = T.beat().toFixed(1) + ' s'; label(); replay(); }
  function close() { quiet(); ctx.close(); URL.revokeObjectURL(v.src); box.remove(); box = null; T.hold(false); }
  function button(text, fn, row) { var b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', fn); row.appendChild(b); return b; }
  pill.addEventListener('click', function (e) {
    e.stopPropagation(); if (box) return;
    T.hold(true);
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (x) {}
    ctx = new AC(); ctx.resume();
    box = document.createElement('div'); box.className = 'tune'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Tune the beat');
    v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = 'auto';
        v.addEventListener('playing', sound);
    var top = document.createElement('div'); top.textContent = 'When should the beat hit?';
    var row = document.createElement('div'); row.className = 'tune__row';
    var row2 = document.createElement('div'); row2.className = 'tune__row';
    box.appendChild(top); box.appendChild(v); box.appendChild(row); box.appendChild(row2);
    button('\u2212 Earlier', function () { move(-0.1); }, row);
    out = document.createElement('output'); out.textContent = T.beat().toFixed(1) + ' s'; row.appendChild(out);
    button('Later +', function () { move(0.1); }, row);
    play = button('Loading\u2026', replay, row2); play.disabled = true;
    button('Done', close, row2);
    box.addEventListener('click', function (x) { x.stopPropagation(); });
    document.body.appendChild(box);
    var mine = box;
    function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r; }); }
    /* the film is taken whole, so a jump to the venue is exact on every phone */
    var film = get('assets/intro/trial-3d-v18-' + (innerWidth > innerHeight ? 'wide-' : '') + '720.mp4').then(function (r) { return r.blob(); }).then(function (b) { return new Promise(function (ok, no) { if (box !== mine) return; v.addEventListener('loadeddata', function () { v.currentTime = FROM; ok(); }, { once: true }); v.addEventListener('error', no); v.src = URL.createObjectURL(b); v.load(); }); });
    Promise.all([get(T.src).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }), film])
      .then(function (b) { if (box !== mine) return; buf = b[0]; play.disabled = false; play.textContent = '\u25b6 Play from the venue'; })
      .catch(function () { if (box === mine) play.textContent = 'It did not load. Close and try again.'; });
  });
})();
