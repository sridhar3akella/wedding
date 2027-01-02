/* Every test, one command:   npm test   (node tests/all.js, about a quarter of an hour). The guest sheet is never reached.
     npm test -- flows reply       only those
   It runs them one after another (several time things) and ends with one table. A timing test that fails is run once more: a second pass is called flaky, not hidden.
   Not in here: tests/smooth.js (by hand, Sridhar 2026-12-16), tests/newfilm.js (needs a copy of the old site, for a new film), tests/load.js live (the released site). */
const { spawnSync } = require('child_process'), path = require('path');
/* tests/load.js is run and shown but does not decide the result: on this headless Chromium it counts short film pauses on a site nobody has changed (2027-01-02, 2 to 4 of its cases).
   After touching the film or loadFilm(), read its lines. */
const ALL = [['gate', ['--force']], ['guests'], ['links'], ['pdf'], ['enter', [], true], ['closed'], ['skip'], ['song'], ['load']]; /* the gate runs alignment, create, flows, reply, door, offline and visible itself. true = times things */
const only = process.argv.slice(2);
const list = only.length ? only.map(n => ALL.find(t => t[0] === n) || [n]) : ALL;
const rows = [];
for (const [name, args = [], timed] of list) {
  const run = () => { console.log('\n########## tests/' + name + '.js'); return spawnSync('node', [path.join(__dirname, name + '.js'), ...args], { stdio: 'inherit' }).status === 0; };
  const from = Date.now(); let res = run() ? 'PASS' : 'FAIL';
  if (name === 'load') res = res === 'PASS' ? res : 'failed, not counted: see its lines above (timing; it does this on an unchanged site)';
  else if (res === 'FAIL' && timed) res = run() ? 'PASS on the second go (flaky)' : 'FAIL twice';
  rows.push(`${name.padEnd(8)} ${((Date.now() - from) / 1000).toFixed(0).padStart(4)}s  ${res}`);
}
const bad = rows.filter(r => /  FAIL/.test(r)).length;
console.log('\n########## ALL TESTS\n' + rows.join('\n') + (bad ? '\n' + bad + ' FAILED' : '\nALL PASSED'));
process.exit(bad ? 1 : 0);
