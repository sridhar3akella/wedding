/* A secret: double-tap the rings between the names to slip into the creator, under the flower of js/door.js. Split out of js/invite.js, 2027-01-02. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* ================================================================ a secret: double-tap the rings to slip into the creator */
  var last = 0, going = false, warmed = false;
  /* the creator is fetched from the first tap on: its page, then the very files that page asks for (2026-12-27: they used to be fetched under old names, so nothing was ready when the bloom ended) */
  function warm() {
    if (window.Door && !reduce) setTimeout(Door.warm, 0); /* its petals are painted between the two taps */
    if (warmed || !window.fetch) return; warmed = true;
    fetch('create/').then(function (r) { return r.text(); }).then(function (t) {
      (t.match(/(?:css|js)\/[\w-]+\.min\.(?:css|js)\?v=\d+/g) || []).forEach(function (u) { fetch(u).catch(function () {}); });
    }).catch(function () { warmed = false; });
  }
  function go(ringEl) {
    if (going) return; going = true;
    warm();
    var heard = window.filmSong && !filmSong().done && filmSong().loud > 0;
    document.dispatchEvent(new Event('door')); /* js/music.js fades the song */
    if (reduce || !window.Door) { setTimeout(function () { location.href = 'create/'; }, heard ? 1450 : 0); return; } /* no flower to fade under: the page waits for the song */
    /* the flower out of the rings (js/door.js); the creator page carries on from its last frame */
    Door.bloom(ringEl, function () { document.documentElement.style.background = '#97386a'; location.href = 'create/'; });
    ringEl.style.visibility = 'hidden'; /* the turning copy above the petals stands in for it */
  }
  /* back from the creator, Safari brings this page back just as it was left: under the full flower. Put it away (2026-12-27) */
  addEventListener('pageshow', function (e) {
    if (!e.persisted || !going) return; going = false;
    if (window.Door) Door.clear(); document.documentElement.style.background = '';
    document.dispatchEvent(new Event('door-back'));
    var a = $('.hero .names .amp'); if (a) a.style.visibility = '';
  });
  document.addEventListener('dblclick', function (e) { var a = e.target.closest('.names .amp'); if (a) { e.preventDefault(); go(a); } });
  document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('.names .amp')) warm(); }, { passive: true });
  document.addEventListener('touchend', function (e) { /* phones: two quick taps */
    var a = e.target.closest('.names .amp'); if (!a) return;
    var now = Date.now(); if (now - last < 380) { e.preventDefault(); go(a); } last = now;
  }, { passive: false });
})();
