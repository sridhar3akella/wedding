/* WhatsApp / link-preview images.  node tools/make-previews.js [guests.json]
   No file: only the general preview (assets/share/default.jpg, used by the main link).
   With a guests file ([{ "id": "ab12cd", "name": "Ravi garu", "native": "రవి", "family": true, "lang": "te-en" }, ...]; the creator page's
   "Copy guest list for previews" button makes it): for each guest it writes assets/share/<id>.jpg (1200x630, their name on it), a tiny page
   s/<id>.html (link-preview tags, then sends the visitor on to /?g=<id>) and lists the ids in s/index.json, which the creator page reads to hand out
   the preview link instead of the plain one. Commit and push those files; WhatsApp then shows each guest their own card. Needs Playwright. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SITE = process.env.SITE_URL || 'https://sridhar3akella.github.io/wedding/';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FOR = { en: n => 'For ' + n, te: n => n + ' గారికి', hi: n => n + ' के लिए' };
const FOR_FAM = { en: n => 'For ' + n + ' & family', te: n => n + ' గారి కుటుంబానికి', hi: n => n + ' और परिवार के लिए' };

function cardHtml(g) {
  const lang = g && g.lang ? g.lang.split('-')[0] : 'en', nat = g && g.native && (lang === 'te' ? /[\u0C00-\u0C7F]/ : lang === 'hi' ? /[\u0900-\u097F]/ : /$^/).test(g.native);
  const fam = g && (g.family === true || g.family === 'yes');
  const line = !g || g.from ? 'You are invited' : (fam ? FOR_FAM : FOR)[nat ? lang : 'en'](nat ? g.native : g.name);
  const f = n => 'file://' + path.join(ROOT, 'fonts', n);
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Bodoni;src:url(${f('bodoni-moda-latin-400-italic.woff2')});font-style:italic}
@font-face{font-family:Signature;src:url(${f('great-vibes-latin-400-normal.woff2')})}
@font-face{font-family:Jost;src:url(${f('jost-latin-500-normal.woff2')});font-weight:500}
@font-face{font-family:TeluguD;src:url(${f('tiro-telugu-telugu-400-normal.woff2')})}
@font-face{font-family:HindiD;src:url(${f('tiro-devanagari-hindi-devanagari-400-normal.woff2')})}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:linear-gradient(180deg,#fdf9f2,#f5ecdc);position:relative;overflow:hidden;color:#5c4339;font-family:Bodoni,serif}
.fr{position:absolute;inset:18px;border:2px solid rgba(176,133,58,.55)}.fr2{position:absolute;inset:28px;border:1.5px solid rgba(176,133,58,.28)}
.art{position:absolute;left:78px;top:62px;height:506px;padding:12px;background:#fffaf3;box-shadow:0 12px 30px rgba(92,52,40,.22);outline:1.5px solid rgba(176,133,58,.55);outline-offset:-5px}.art img{height:482px;display:block}
.tx{position:absolute;left:470px;right:60px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center}
.b{font:500 19px Jost;letter-spacing:.3em;color:#9b5877;text-transform:uppercase}
.for{margin-top:30px;font:italic 400 46px/1.25 Bodoni;color:#5c4339;max-width:640px}.for.te{font:400 40px/1.4 TeluguD}.for.hi{font:400 38px/1.4 HindiD}
.nm{margin-top:18px;font:400 82px/1.2 Signature;color:#5c4339;white-space:nowrap}.nm i{font-style:normal;font-size:56px;color:#b0853a;margin:0 24px}
.d{margin-top:22px;font:500 21px Jost;letter-spacing:.28em;color:#2b1a27}.p{margin-top:16px;font:italic 400 30px Bodoni;color:#5c4339}
</style><div class="fr"></div><div class="fr2"></div>
<div class="art"><img src="file://${path.join(ROOT, 'assets/art/kalyanam.webp')}"></div>
<div class="tx"><div class="b">Together with their families</div>
<div class="for ${nat ? lang : ''}">${esc(line)}</div>
<div class="nm">${g && g.from === 'manasa' ? 'Manasa<i>&amp;</i>Sridhar' : 'Sridhar<i>&amp;</i>Manasa'}</div>
<div class="d">20–21 FEBRUARY 2027 · HYDERABAD</div><div class="p">Your presence is our blessing</div></div>`;
}

async function main() {
  const file = process.argv[2], guests = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  fs.mkdirSync(path.join(ROOT, 'assets/share'), { recursive: true }); fs.mkdirSync(path.join(ROOT, 's'), { recursive: true });
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
  const shot = async (g, out) => { const tmp = path.join(ROOT, 'tools', '.card.html'); fs.writeFileSync(tmp, cardHtml(g)); await pg.goto('file://' + tmp); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(150);
    await pg.screenshot({ path: out, type: 'jpeg', quality: 88 }); };
  await shot(null, path.join(ROOT, 'assets/share/default.jpg'));
  await shot({ from: 'manasa', lang: 'en' }, path.join(ROOT, 'assets/share/manasa.jpg')); /* the preview for Manasa's parents' link (manasa/) */
  const idxPath = path.join(ROOT, 's/index.json'); let ids = [];
  try { ids = JSON.parse(fs.readFileSync(idxPath, 'utf8')); } catch (e) {}
  for (const g of guests) {
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(g.id || '')) { console.log('skip (bad id):', g.id); continue; }
    await shot(g, path.join(ROOT, 'assets/share', g.id + '.jpg'));
    const fam = g.family === true || g.family === 'yes', title = 'For ' + g.name + (fam ? ' & family' : '') + ' · Sridhar & Manasa', img = SITE + 'assets/share/' + g.id + '.jpg', to = SITE + '?g=' + g.id;
    fs.writeFileSync(path.join(ROOT, 's', g.id + '.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="20–21 February 2027 · Hyderabad. Your invitation is waiting.">
<meta property="og:type" content="website"><meta property="og:url" content="${esc(SITE + 's/' + g.id + '.html')}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(img)}">
<meta http-equiv="refresh" content="0; url=${esc(to)}"><script>location.replace(${JSON.stringify('../?g=' + g.id)})</script>
</head><body style="background:#fbf6ee;font:18px Georgia,serif;text-align:center;padding:40px"><a href="${esc(to)}">Open your invitation</a></body></html>
`);
    if (ids.indexOf(g.id) < 0) ids.push(g.id);
  }
  fs.writeFileSync(idxPath, JSON.stringify(ids.sort()) + '\n');
  await b.close(); try { fs.unlinkSync(path.join(ROOT, 'tools', '.card.html')); } catch (e) {} console.log('default preview + ' + guests.length + ' guest preview(s) written; s/index.json lists ' + ids.length);
}
main().catch(e => { console.error(e); process.exit(1); });
