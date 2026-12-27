/* Colour and light (2026-12-21): three small things, all driven from here, all styled in css/theme.css.
   #6 each event has its own colour  (data-ev on the timeline items, set in invite.js)
   #7 the page warms from dawn to lamp-light as you scroll  (--warm 0..1 on <html>, drawn by .warm)
   #8 lamp-lit dark mode after 7 pm, by the guest's own clock only, never the phone's dark setting (Sridhar, 2026-12-25)  (data-lamp on <html>)
   Test: ?lamp=1 forces lamp-lit, ?lamp=0 forces day. */
(function () {
  var root = document.documentElement, q = /[?&]lamp=([01])/.exec(location.search), h = new Date().getHours();
  var lamp = q ? q[1] === '1' : (h >= 19 || h < 5);
  if (lamp) root.setAttribute('data-lamp', '');
  if (lamp && root.hasAttribute('data-opening')) root.classList.add('dusk', 'dusk-day'); /* phones: the opening is ivory at any hour and dusk falls below it (css/trial.css, dusk() in invite.js) */
  var veil = null, ticking = false;
  function warm() {
    ticking = false;
    if (!veil || getComputedStyle(veil).display === 'none') return; /* by day, and on phones, the veil is switched off: nothing to work out */
    var max = root.scrollHeight - innerHeight, p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    veil.style.setProperty('--warm', p.toFixed(3)); /* on the veil itself: set on the page, it made the phone restyle everything on every frame of a scroll (2026-12-24) */
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(warm); } }
  function ready() {
    veil = document.createElement('div'); veil.className = 'warm'; veil.setAttribute('aria-hidden', 'true'); document.body.appendChild(veil);
    warm(); addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready(); /* the script can arrive late, on a second try */
})();
