/* Packs the readable files in css/ and js/ into the few small ones the pages ask for (2026-12-27).
     npm run build            after any change in css/ or js/
     node tools/build.js --check    only says whether the packed files are up to date (tests/gate.js runs this: a push with old ones fails)
   Edit css/*.css and js/*.js, never the .min files. The ?v= numbers in index.html and create/index.html are written here, from what is in the file: nothing to count up by hand.
   Squeezing needs esbuild (npm install). Without it the files are only joined: the site works the same, a little heavier. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), CHECK = process.argv.includes('--check');
const PACKS = {
  'css/site.min.css': ['css/style.css', 'css/piano.css', 'css/theme.css', 'css/sections.css', 'css/keep.css', 'css/trial.css'],
  'js/site.min.js': ['js/theme.js', 'js/config.js', 'js/dom.js', 'js/i18n.js', 'js/calendar.js', 'js/petals.js', 'js/keepsake.js', 'js/vendor/gsap.min.js', 'js/vendor/ScrollTrigger.min.js', 'js/music.js', 'js/door.js', 'js/rings.js', 'js/invite.js', 'js/piano.js'],
  'js/door.min.js': ['js/door.js'],
  'css/maker.min.css': ['css/style.css', 'css/create.css'],
  'js/maker.min.js': ['js/config.js', 'js/dom.js', 'js/i18n.js', 'js/share.js', 'js/card.js', 'js/lines.js', 'js/create.js']
};
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), sha = s => crypto.createHash('sha1').update(s).digest('hex');
let esbuild = null; try { esbuild = require('esbuild'); } catch (e) {}
let stale = 0; const built = {};
/* 2026-12-31 (a guest saw no Enter): browsers from before 2022-23 (old Android phones' Chrome and Samsung Internet, old iPhones) do not know lvh, svh or dvh and drop the whole line, which left the closed card with no height:
   nothing on it, no Enter. Every such line gets a plain vh copy before it, which newer browsers overrule with the real one. */
const oldToo = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([{;]\s*)([a-z-]+)(\s*:)([^;{}()]*(?:\([^;{}]*?)*?)(?=[;}])/g, (m, a, prop, c, val) => /\d(lvh|svh|dvh)\b/.test(val) && !prop.startsWith('--') ? a + prop + c + val.replace(/(\d)(lvh|svh|dvh)\b/g, '$1vh') + ';' + prop + c + val : m);
for (const [out, from] of Object.entries(PACKS)) {
  const mark = '/*! packed by tools/build.js from ' + from.map(f => path.basename(f)).join(', ') + ' | ' + sha(from.map(read).join('\0') + (out.endsWith('.css') ? oldToo.toString() : '')).slice(0, 16) + ' */';
  let old = ''; try { old = read(out); } catch (e) {}
  if (old.startsWith(mark)) { built[out] = old; continue; }
  if (CHECK) { stale++; console.log(out + ' is older than its sources'); continue; }
  const js = out.endsWith('.js');
  const body = from.map(f => { const s = js ? read(f) : oldToo(read(f)); if (!esbuild) return s; return /\/vendor\//.test(f) ? s.replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '') : esbuild.transformSync(s, { loader: js ? 'js' : 'css', minify: true, charset: 'utf8', legalComments: 'none', target: js ? 'es2018' : undefined }).code; }).join(js ? ';\n' : '\n');
  fs.writeFileSync(path.join(ROOT, out), built[out] = mark + '\n' + body); console.log(out.padEnd(20) + (Buffer.byteLength(body) / 1024).toFixed(0) + ' KB' + (esbuild ? '' : ' (not squeezed: npm install first)'));
}
for (const page of ['index.html', 'create/index.html']) {
  const s = read(page), n = s.replace(/((?:\.\.\/)?((?:css|js)\/[\w-]+\.min\.(?:css|js)))\?v=\d+/g, (m, url, f) => built[f] ? url + '?v=' + parseInt(sha(built[f]).slice(0, 10), 16) : m);
  if (n === s) continue;
  if (CHECK) { stale++; console.log(page + ' asks for an old version number'); } else fs.writeFileSync(path.join(ROOT, page), n);
}
/* the invite without internet (2026-12-28): sw.js gets the list of files a phone may keep, each with its own fingerprint, and index.html the list's number, so a changed picture, letter or script is never shown from an old copy */
{
  const has = d => fs.readdirSync(path.join(ROOT, d)).map(f => d + '/' + f), art = /^assets\/art\/(amp-c\.svg|cue-lotus\.svg|skip-lotus\.svg|kalash\.svg|(bride|groom|night-arch|temple-gold-sm|together|together-sm|v-\w+|wreath2|wreath2-dusk|wreath2-wide)\.(avif|webp)|(namam-couple-sm|paper-tall|paper-short|paper-wide|us-blessing|us-engagement-sq)\.webp|us-3\.mp4|us-poster\.jpg)$/;
  const list = ['css/site.min.css', 'js/site.min.js', 'assets/favicon.svg', 'assets/music/song-chanakya.mp3', 'assets/music/song-chanakya-head.mp3', ...has('fonts').filter(f => /\.woff2$/.test(f) && !/cormorant/.test(f)), ...has('assets/art').filter(f => art.test(f)), ...has('assets/intro').filter(f => /\.webp$/.test(f))].sort();
  const files = {}; for (const f of list) files[f] = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 16);
  const on = /^\s*offline: true,/m.test(read('js/config.js')), number = sha(on + JSON.stringify(files)).slice(0, 12);
  for (const [f, n] of [
    ['sw.js', read('sw.js').replace(/(\/\*<files>\*\/)[\s\S]*?(\/\*<\/files>\*\/)/, (m, a, z) => `${a}\nconst ON = ${on}, VERSION = '${number}', FILES = ${JSON.stringify(files, null, 1)};\n${z}`)],
    ['index.html', read('index.html').replace(/ data-files="\w*"/, ` data-files="${number}"`)]
  ]) { if (n === read(f)) continue; if (CHECK) { stale++; console.log(f + ' lists old files'); } else fs.writeFileSync(path.join(ROOT, f), n); }
}
if (CHECK) { console.log(stale ? 'PACKED FILES: OLD. Run  npm run build' : 'PACKED FILES: up to date'); process.exit(stale ? 1 : 0); }
