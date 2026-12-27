/* Packs the readable files in css/ and js/ into the few small ones the pages ask for (2026-12-27).
     npm run build            after any change in css/ or js/
     node tools/build.js --check    only says whether the packed files are up to date (tests/gate.js runs this: a push with old ones fails)
   Edit css/*.css and js/*.js, never the .min files. The ?v= numbers in index.html and create/index.html are written here, from what is in the file: nothing to count up by hand.
   Squeezing needs esbuild (npm install). Without it the files are only joined: the site works the same, a little heavier. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), CHECK = process.argv.includes('--check');
const PACKS = {
  'css/site.min.css': ['css/style.css', 'css/piano.css', 'css/theme.css', 'css/sections.css', 'css/keep.css', 'css/trial.css'],
  'js/site.min.js': ['js/theme.js', 'js/config.js', 'js/i18n.js', 'js/vendor/gsap.min.js', 'js/vendor/ScrollTrigger.min.js', 'js/music.js', 'js/door.js', 'js/invite.js', 'js/piano.js'],
  'js/door.min.js': ['js/door.js'],
  'css/maker.min.css': ['css/style.css', 'css/create.css'],
  'js/maker.min.js': ['js/config.js', 'js/i18n.js', 'js/share.js', 'js/create.js']
};
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), sha = s => crypto.createHash('sha1').update(s).digest('hex');
let esbuild = null; try { esbuild = require('esbuild'); } catch (e) {}
let stale = 0; const built = {};
for (const [out, from] of Object.entries(PACKS)) {
  const mark = '/*! packed by tools/build.js from ' + from.map(f => path.basename(f)).join(', ') + ' | ' + sha(from.map(read).join('\0')).slice(0, 16) + ' */';
  let old = ''; try { old = read(out); } catch (e) {}
  if (old.startsWith(mark)) { built[out] = old; continue; }
  if (CHECK) { stale++; console.log(out + ' is older than its sources'); continue; }
  const js = out.endsWith('.js');
  const body = from.map(f => { const s = read(f); if (!esbuild) return s; return /\/vendor\//.test(f) ? s.replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '') : esbuild.transformSync(s, { loader: js ? 'js' : 'css', minify: true, charset: 'utf8', legalComments: 'none', target: js ? 'es2018' : undefined }).code; }).join(js ? ';\n' : '\n');
  fs.writeFileSync(path.join(ROOT, out), built[out] = mark + '\n' + body); console.log(out.padEnd(20) + (Buffer.byteLength(body) / 1024).toFixed(0) + ' KB' + (esbuild ? '' : ' (not squeezed: npm install first)'));
}
for (const page of ['index.html', 'create/index.html']) {
  const s = read(page), n = s.replace(/((?:\.\.\/)?((?:css|js)\/[\w-]+\.min\.(?:css|js)))\?v=\d+/g, (m, url, f) => built[f] ? url + '?v=' + parseInt(sha(built[f]).slice(0, 10), 16) : m);
  if (n === s) continue;
  if (CHECK) { stale++; console.log(page + ' asks for an old version number'); } else fs.writeFileSync(path.join(ROOT, page), n);
}
if (CHECK) { console.log(stale ? 'PACKED FILES: OLD. Run  npm run build' : 'PACKED FILES: up to date'); process.exit(stale ? 1 : 0); }
