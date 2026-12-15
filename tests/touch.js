/* finger-exact check with real touch events (CDP): the page moves only while the finger moves, 1:1 x gain, and stops dead when it lifts. Usage: node tests/touch.js */
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await c.newPage(); const cd = await c.newCDPSession(p);
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await p.waitForSelector('.cover.has-gate', { state: 'attached', timeout: 20000 });
  await p.evaluate(() => document.querySelector('.cover__open').click()); await p.waitForFunction(() => document.body.classList.contains('is-open'), null, { timeout: 30000 }); await p.waitForTimeout(800);
  const tp = (type, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y }] });
  let fails = 0; const log = (n, ok, t) => { if (!ok) fails++; console.log(n.padEnd(46), t, ok ? 'PASS' : 'FAIL'); };
  async function swipe(y0, y1, steps, dwell) { await tp('touchStart', y0); for (let i = 1; i <= steps; i++) { await tp('touchMove', y0 + (y1 - y0) * i / steps); if (dwell) await p.waitForTimeout(dwell); } await tp('touchEnd'); }
  const st = () => p.evaluate(() => { const c = document.querySelector('.walkcv'); return { y: scrollY, t: window.__walkx != null ? window.__walkx : document.querySelector('video.gate').currentTime }; });
  await swipe(700, 500, 10, 16); await p.waitForTimeout(700); const a = await st(); await p.waitForTimeout(1200); const a2 = await st();
  log('drag 200px up, then lift', a.y >= 250 && a.y - 250 <= 60 && a.t > 0 && a2.y === a.y && Math.abs(a2.t - a.t) < .002, `scrollY ${a.y.toFixed(0)} (want 250 plus a glide of at most 60), after 1.2s ${a2.y.toFixed(0)}, film ${a.t.toFixed(3)} -> ${a2.t.toFixed(3)}`);
  await swipe(500, 700, 8, 16); await p.waitForTimeout(700); const r = await st(); await p.waitForTimeout(1200); const r2 = await st();
  log('reverse 200px down, then lift', r.y >= 0 && r.y <= 60 && r2.y === r.y && Math.abs(r2.t - r.t) < .002, `scrollY ${r.y.toFixed(0)} (want 0), after 1.2s ${r2.y.toFixed(0)}, film ${r.t.toFixed(3)} -> ${r2.t.toFixed(3)}`);
  await swipe(750, 150, 5, 4); await p.waitForTimeout(700); const f = await st(); await p.waitForTimeout(1500); const f2 = await st();
  log('fast flick 600px up, then lift (no fling)', f.y >= 750 && f.y - 750 <= 120 && f2.y === f.y, `scrollY ${f.y.toFixed(0)} (want 750), after 1.5s ${f2.y.toFixed(0)}`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
