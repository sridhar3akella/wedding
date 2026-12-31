/* WhatsApp / link-preview images.  node tools/make-previews.js [guests.json]
   No file: only the general preview (assets/share/default.jpg, used by the main link).
   With a guests file ([{ "id": "ab12cd", "name": "Ravi garu", "native": "రవి", "family": true, "lang": "te-en" }, ...]; the creator page's
   "Copy guest list for previews" button makes it): for each guest it writes assets/share/<id>.jpg (1080x1080, their name on it), a tiny page
   s/<id>.html (link-preview tags, then sends the visitor on to /?g=<id>) and lists the ids in s/index.json, which the creator page reads to hand out
   the preview link instead of the plain one. Commit and push those files; WhatsApp then shows each guest their own card. Needs Playwright. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SITE = process.env.SITE_URL || 'https://sridhar3akella.github.io/wedding/';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FOR = { en: n => 'For ' + n, te: n => n + ' గారికి', hi: n => n + ' के लिए' };
const FOR_FAM = { en: n => 'For ' + n + ' & family', te: n => n + ' గారి కుటుంబానికి', hi: n => n + ' और परिवार के लिए' };

/* 2026-12-31 (Sridhar: "why not make our website preview exactly like this", with the creator's invite picture): the preview is that picture, made square.
   The picture itself is 4:5 (drawCard in js/create.js), and WhatsApp may cut a tall preview; a square one is shown large and whole. Same pieces, same order; the painting is a little smaller.
   The general previews carry no name line: one picture serves every guest's link. */
const SIDE = 1080;
function cardHtml(g) {
  const lang = g && g.lang ? g.lang.split('-')[0] : 'en', nat = g && g.native && (lang === 'te' ? /[\u0C00-\u0C7F]/ : lang === 'hi' ? /[\u0900-\u097F]/ : /$^/).test(g.native);
  const fam = g && (g.family === true || g.family === 'yes');
  const line = !g || g.from ? '' : (fam ? FOR_FAM : FOR)[nat ? lang : 'en'](nat ? g.native : g.name);
  const f = n => 'file://' + path.join(ROOT, 'fonts', n), art = n => 'file://' + path.join(ROOT, 'assets/art', n);
  const names = g && g.from === 'manasa' ? ['Manasa', 'Sridhar'] : ['Sridhar', 'Manasa'];
  const top = line ? 312 : 236, high = line ? 470 : 540; /* the painting */
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Bodoni;src:url(${f('bodoni-moda-latin-400-italic.woff2')});font-style:italic}
@font-face{font-family:Signature;src:url(${f('great-vibes-latin-400-normal.woff2')})}
@font-face{font-family:Jost;src:url(${f('jost-latin-500-normal.woff2')});font-weight:500}
@font-face{font-family:TeluguD;src:url(${f('tiro-telugu-telugu-400-normal.woff2')})}
@font-face{font-family:HindiD;src:url(${f('tiro-devanagari-hindi-devanagari-400-normal.woff2')})}
*{box-sizing:border-box;margin:0}body{width:${SIDE}px;height:${SIDE}px;position:relative;overflow:hidden;color:#5c4339;font-family:Bodoni,serif;
background:radial-gradient(circle 500px at 540px 500px,rgba(242,221,211,.9),rgba(255,255,255,0)),radial-gradient(circle 350px at 760px 620px,rgba(226,196,134,.35),rgba(255,255,255,0)),radial-gradient(circle 310px at 300px 470px,rgba(110,46,96,.07),rgba(255,255,255,0)),linear-gradient(180deg,#fcf7ec,#f4ead6)}
.fr{position:absolute;inset:30px;border:2px solid rgba(176,133,58,.55)}.fr2{position:absolute;inset:42px;border:1.5px solid rgba(176,133,58,.28)}
.l{position:absolute;left:0;right:0;text-align:center;white-space:nowrap}
.temple{position:absolute;left:465px;top:54px;width:150px}
.b{top:178px;font:500 25px/1.2 Jost;letter-spacing:.28em;padding-left:.28em;color:#9b5877}
.for{top:232px;font:italic 400 52px/1.3 Bodoni}.for.te{font:400 44px/1.5 TeluguD}.for.hi{font:400 42px/1.5 HindiD}
.art{position:absolute;left:0;right:0;top:${top}px;display:flex;justify-content:center}.art img{height:${high}px;display:block;filter:drop-shadow(0 8px 12px rgba(92,52,40,.22))}
.us{position:absolute;width:220px;left:${line ? 700 : 724}px;top:${top + high - 180}px;transform:rotate(-5.7deg);filter:drop-shadow(0 8px 14px rgba(60,30,30,.32))}
.nm{top:780px;height:160px;display:flex;justify-content:center;align-items:center;gap:22px;font:400 128px/1.25 Signature}.nm img{width:74px;margin-top:6px}
.d{top:935px;font:500 25px/1.2 Jost;letter-spacing:.28em;padding-left:.28em;color:#2b1a27}.p{top:980px;font:italic 400 38px/1.3 Bodoni}
</style><div class="fr"></div><div class="fr2"></div>
<img class="temple" src="${art('temple-gold.webp')}">
<div class="l b">Srirastu · Subhamastu · Avighnamastu</div>
${line ? `<div class="l for ${nat ? lang : ''}">${esc(line)}</div>` : ''}
<div class="art"><img src="${art('namam-couple-ivory.webp')}"></div>
<img class="us" src="${art('us-sticker.webp')}">
<div class="l nm"><span>${names[0]}</span><img src="${art('kalash.svg')}"><span>${names[1]}</span></div>
<div class="l d">20 – 21 FEBRUARY 2027 · HYDERABAD</div><div class="l p">Your presence is our blessing</div>`;
}

async function main() {
  const file = process.argv[2], guests = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  fs.mkdirSync(path.join(ROOT, 'assets/share'), { recursive: true }); fs.mkdirSync(path.join(ROOT, 's'), { recursive: true });
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: SIDE, height: SIDE } });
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
<meta property="og:image" content="${esc(img)}"><meta property="og:image:width" content="1080"><meta property="og:image:height" content="1080">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(img)}">
<meta http-equiv="refresh" content="0; url=${esc(to)}"><script>location.replace(${JSON.stringify('../?g=' + g.id)})</script>
</head><body style="background:#fbf4e8;font:18px Georgia,serif;text-align:center;padding:40px"><a href="${esc(to)}">Open your invitation</a></body></html>
`);
    if (ids.indexOf(g.id) < 0) ids.push(g.id);
  }
  fs.writeFileSync(idxPath, JSON.stringify(ids.sort()) + '\n');
  await b.close(); try { fs.unlinkSync(path.join(ROOT, 'tools', '.card.html')); } catch (e) {} console.log('default preview + ' + guests.length + ' guest preview(s) written; s/index.json lists ' + ids.length);
}
main().catch(e => { console.error(e); process.exit(1); });
