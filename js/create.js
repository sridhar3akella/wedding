(function () {
  'use strict';

  var W = window.WED, T = window.T;
  var API = W.api[W.env];
  var BASE = location.href.replace(/create\/.*$/, '').split('?')[0]; /* the invite page, wherever the site lives */
  var EV_NAMES = { haldi: 'Haldi', puja: 'Puja', sangeet: 'Sangeet', wedding: 'Wedding' };
  var key = sessionStorage.getItem('wed-key') || '';
  var who = localStorage.getItem('wed-who') || 'Sridhar';
  var guests = [];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(msg) { var t = $('[data-toast]'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 2200); }
  function linkFor(g) { return BASE + '?g=' + g.id; }

  /* ================================================================ backend */
  function demoStore(v) {
    if (v) { localStorage.setItem('demoGuests', JSON.stringify(v)); return v; }
    try { return JSON.parse(localStorage.getItem('demoGuests') || '{}'); } catch (e) { return {}; }
  }
  function api(action, data) {
    data = data || {};
    if (!API) return Promise.resolve(demo(action, data));
    data.action = action; data.key = key; data.by = who;
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json(); });
  }
  function demo(action, d) { /* the same shapes the Apps Script returns, kept in this browser */
    var st = demoStore();
    if (action === 'admin.check') return { ok: true };
    if (action === 'admin.add') {
      var out = (d.guests || []).filter(function (g) { return g.name; }).map(function (g) {
        var id = Math.random().toString(36).slice(2, 9);
        var x = { id: id, name: g.name, native: g.native || '', lang: g.lang, side: g.side, events: g.events.join(','), max: g.max, phone: g.phone || '', created: new Date().toISOString(), createdBy: who, rsvp_status: '' };
        st[id] = x; return x;
      });
      demoStore(st); return { ok: true, guests: out };
    }
    if (action === 'admin.list') {
      return { ok: true, guests: Object.keys(st).map(function (id) {
        var g = st[id], r = null; try { r = JSON.parse(localStorage.getItem('rsvp:' + id)); } catch (e) {}
        if (r) { var yes = Object.keys(r.answers).some(function (k) { return r.answers[k] === 'yes'; });
          g.rsvp_status = yes ? 'Coming' : 'Not coming'; g.rsvp_count = yes ? r.count : 0; g.rsvp_note = r.note;
          Object.keys(r.answers).forEach(function (k) { g[k] = r.answers[k]; }); }
        return g;
      }) };
    }
    if (action === 'admin.delete') { delete st[d.id]; demoStore(st); return { ok: true }; }
    return { ok: false, error: 'demo' };
  }

  /* ================================================================ lock */
  $('[data-demo-hint]').hidden = !!API;
  $$('input[name="who"]').forEach(function (r) { r.checked = r.value === who; });
  function unlock() {
    $('[data-view="lock"]').hidden = true; $('[data-view="app"]').hidden = false;
    refresh();
  }
  $('.lock__form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, btn = $('.btn', f);
    key = f.key.value; who = f.who.value; localStorage.setItem('wed-who', who);
    btn.disabled = true; $('[data-lock-err]').hidden = true;
    api('admin.check').then(function (j) {
      if (j.ok) { sessionStorage.setItem('wed-key', key); unlock(); }
      else $('[data-lock-err]').hidden = false;
    }).catch(function () { $('[data-lock-err]').hidden = false; }).then(function () { btn.disabled = false; });
  });
  if (key) api('admin.check').then(function (j) { if (j.ok) unlock(); }).catch(function () {});
  $('[data-logout]').addEventListener('click', function () { sessionStorage.removeItem('wed-key'); location.reload(); });

  /* ================================================================ tabs */
  function tab(name) {
    $$('.tabs [data-tab]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.tab === name); });
    $$('[data-pane]').forEach(function (p) { p.hidden = p.dataset.pane !== name; });
    if (name === 'list') refresh();
  }
  $$('.tabs [data-tab]').forEach(function (b) { b.addEventListener('click', function () { tab(b.dataset.tab); }); });

  function formGuest(f) {
    return {
      name: (f.name ? f.name.value : '').trim(), native: (f.native ? f.native.value : '').trim(),
      lang: f.lang.value, side: f.side.value, max: +f.max.value || 1, phone: f.phone ? f.phone.value.replace(/[^\d+]/g, '') : '',
      events: $$('input[name="events"]:checked', f).map(function (c) { return c.value; })
    };
  }

  /* ================================================================ add one */
  var current = null;
  $('[data-form="one"]').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, g = formGuest(f), err = $('[data-err]', f), btn = $('.btn', f);
    if (!g.name) return;
    if (!g.events.length) { err.textContent = 'Pick at least one event.'; err.hidden = false; return; }
    err.hidden = true; btn.disabled = true; btn.textContent = 'Creating…';
    api('admin.add', { guests: [g] }).then(function (j) {
      if (!j.ok || !j.guests.length) throw new Error(j.error || 'failed');
      var made = j.guests[0]; made.phone = g.phone; showResult(made); f.reset(); refresh(true);
    }).catch(function (x) { err.textContent = 'Couldn’t create it: ' + x.message; err.hidden = false; })
      .then(function () { btn.disabled = false; btn.textContent = 'Create invite'; });
  });

  function showResult(g) {
    current = norm(g);
    $('[data-form="one"]').hidden = true; $('[data-result]').hidden = false;
    $('[data-r-name]').textContent = g.name;
    $('[data-r-link]').value = linkFor(g);
    $('[data-open]').href = linkFor(g);
    $('[data-r-msg]').value = message(current);
    $('[data-vid-state]').textContent = '';
    ready().then(function () { drawInvite($('[data-preview]').getContext('2d'), current, 99, null); });
    $('[data-result]').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('[data-another]').addEventListener('click', function () { $('[data-result]').hidden = true; $('[data-form="one"]').hidden = false; $('[data-form="one"] input[name="name"]').focus(); });
  $('[data-copy]').addEventListener('click', function () { copy($('[data-r-link]').value); });
  $('[data-share]').addEventListener('click', function () { shareImage(current, $('[data-r-msg]').value); });
  $('[data-dl-img]').addEventListener('click', function () { cardBlob(current).then(function (b) { download(b, fileName(current, 'jpg')); }); });
  $('[data-dl-sticker]').addEventListener('click', function () { stickerBlob(current).then(function (b) { download(b, fileName(current, b.type === 'image/webp' ? 'webp' : 'png')); }); });
  $('[data-dl-video]').addEventListener('click', function () { makeVideo(current, $('[data-preview]')); });

  function norm(g) {
    var o = {}; for (var k in g) o[k] = g[k];
    o.events = Array.isArray(g.events) ? g.events : String(g.events || '').split(',').filter(Boolean);
    return o;
  }
  function fileName(g, ext) { return 'invite-' + String(g.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.' + ext; }
  function copy(text) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast('Copied'); }, function () {
      var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); toast('Copied');
    });
  }
  function download(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  /* the WhatsApp message, in the guest's languages */
  function message(g) {
    var link = linkFor(g), nat = g.native || g.name;
    var te = 'నమస్కారం ' + nat + ' 🙏\nమా వివాహ మహోత్సవానికి మిమ్మల్ని సకుటుంబ సమేతంగా ఆహ్వానిస్తున్నాం. మీ ఆహ్వాన పత్రిక ఇక్కడ:\n' + link;
    var hi = 'नमस्ते ' + nat + ' 🙏\nहमारे विवाह समारोह में आप सपरिवार सादर आमंत्रित हैं। आपका निमंत्रण यहाँ है:\n' + link;
    var en = 'Dear ' + g.name + ',\nWith the blessings of our elders, we would love for you to join us at our wedding in Hyderabad, 20–21 February 2027. Your invitation is here:\n' + link;
    var enShort = 'Dear ' + g.name + ', we would be so happy to have you with us. Your invitation is at the link above.';
    var sign = '\n\nWith love,\nManasa & Sridhar';
    if (g.lang === 'te') return te + '\n\nప్రేమతో,\nమానస & శ్రీధర్';
    if (g.lang === 'te-en') return te + '\n\n' + enShort + sign;
    if (g.lang === 'hi-en') return hi + '\n\n' + enShort + sign;
    return en + sign;
  }

  function shareImage(g, text) {
    cardBlob(g).then(function (blob) {
      var file = new File([blob], fileName(g, 'jpg'), { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file], text: text }).catch(function () {});
      }
      /* desktop: open WhatsApp with the message (attach the downloaded image there) */
      download(blob, fileName(g, 'jpg'));
      var to = String(g.phone || '').replace(/\D/g, ''); if (to.length === 10) to = '91' + to;
      window.open('https://wa.me/' + to + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
      toast('Image downloaded: attach it in WhatsApp');
    });
  }

  /* ================================================================ drawing */
  var fontsReady = null;
  function ready() {
    if (!fontsReady) fontsReady = Promise.all([
      document.fonts.load('500 60px Cormorant'), document.fonts.load('italic 500 60px Cormorant'), document.fonts.load('600 60px Cormorant'),
      document.fonts.load('60px "Tiro Telugu"', 'తెలుగు'), document.fonts.load('60px "Tiro Hindi"', 'हिन्दी')
    ]).catch(function () {});
    return fontsReady;
  }
  var C = { gold: '#d5ab55', gold3: '#f0d48e', cream: '#fff4dc', kum: '#a3161d', tur: '#e7a20f' };
  function fontFor(l, px, style) { return (style || '') + ' ' + px + 'px ' + (l === 'te' ? '"Tiro Telugu"' : l === 'hi' ? '"Tiro Hindi"' : 'Cormorant'); }
  function fitText(ctx, text, maxW, px, l, style) {
    ctx.font = fontFor(l, px, style);
    while (ctx.measureText(text).width > maxW && px > 14) { px -= 2; ctx.font = fontFor(l, px, style); }
    return px;
  }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); }
  function fill(s, v) { return s.replace(/\{name\}/g, v); }

  function drawBg(ctx, w, h) {
    var g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5f1118'); g.addColorStop(.55, '#4a0d12'); g.addColorStop(1, '#360a0e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    var rg = ctx.createRadialGradient(w / 2, h * .33, 10, w / 2, h * .33, w * .8); rg.addColorStop(0, 'rgba(240,212,142,.16)'); rg.addColorStop(1, 'rgba(240,212,142,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.strokeStyle = 'rgba(213,171,85,.10)'; ctx.lineWidth = 1.2;
    for (var y = 0; y < h + 72; y += 72) for (var x = 0; x < w + 72; x += 72) {
      ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.lineTo(x + 30, y); ctx.lineTo(x, y + 30); ctx.lineTo(x - 30, y); ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
  }
  function drawFrame(ctx, w, h) {
    ctx.save(); ctx.strokeStyle = 'rgba(213,171,85,.6)'; ctx.lineWidth = 2.5; ctx.strokeRect(36, 36, w - 72, h - 72);
    ctx.strokeStyle = 'rgba(213,171,85,.3)'; ctx.lineWidth = 1.5; ctx.strokeRect(48, 48, w - 96, h - 96);
    [[36, 36], [w - 36, 36], [36, h - 36], [w - 36, h - 36]].forEach(function (p) { /* turmeric + kumkum on the corners */
      var rg = ctx.createRadialGradient(p[0], p[1], 2, p[0], p[1], 34); rg.addColorStop(0, 'rgba(231,162,15,.95)'); rg.addColorStop(.6, 'rgba(231,162,15,.5)'); rg.addColorStop(1, 'rgba(231,162,15,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(p[0], p[1], 34, 0, 7); ctx.fill();
      ctx.fillStyle = C.kum; ctx.beginPath(); ctx.arc(p[0], p[1], 9, 0, 7); ctx.fill();
    });
    ctx.restore();
  }
  function drawToranam(ctx, w, t) {
    ctx.save();
    var y = function (x) { var u = (x - 36) / (w - 72); return 40 + 36 * 4 * u * (1 - u); };
    ctx.strokeStyle = '#b0832a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(36, 40); ctx.quadraticCurveTo(w / 2, 40 + 72, w - 36, 40); ctx.stroke();
    var step = 46, n = Math.floor((w - 72) / step), off = 36 + ((w - 72) - n * step) / 2 + step / 2;
    for (var i = 0; i < n; i++) {
      var x = off + i * step, yy = y(x);
      ctx.save(); ctx.translate(x, yy);
      if (i % 2 === 0) {
        ctx.rotate(Math.sin(t * 1.3 + i * .7) * .05);
        var L = 74 + (i % 4) * 8, lg = ctx.createLinearGradient(0, 0, 0, L); lg.addColorStop(0, '#3f7a3a'); lg.addColorStop(1, '#1f441d');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.bezierCurveTo(15, L * .25, 15, L * .7, 0, L); ctx.bezierCurveTo(-15, L * .7, -15, L * .25, 0, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(143,181,106,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, L - 6); ctx.stroke();
      } else {
        ctx.translate(0, 15); ctx.fillStyle = '#e9790f';
        for (var k = 0; k < 10; k++) { var a = k / 10 * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * 10, Math.sin(a) * 10, 6.5, 0, 7); ctx.fill(); }
        var mg = ctx.createRadialGradient(-3, -4, 1, 0, 0, 12); mg.addColorStop(0, '#ffc24a'); mg.addColorStop(.6, '#f08419'); mg.addColorStop(1, '#c75a0c');
        ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function petals(ctx, n, r1, r2, wd, rot, fillIt) {
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + rot, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca, mx = ca * (r1 + r2) / 2, my = sa * (r1 + r2) / 2;
      ctx.beginPath(); ctx.moveTo(ca * r1, sa * r1);
      ctx.quadraticCurveTo(mx + px * wd, my + py * wd, ca * r2, sa * r2);
      ctx.quadraticCurveTo(mx - px * wd, my - py * wd, ca * r1, sa * r1);
      if (fillIt) { ctx.fillStyle = 'rgba(213,171,85,.14)'; ctx.fill(); }
      ctx.stroke();
    }
  }
  function drawMandala(ctx, cx, cy, R, rot, alpha) {
    var s = R / 100;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(s, s);
    ctx.strokeStyle = C.gold; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.arc(0, 0, 97, 0, 7); ctx.stroke();
    ctx.fillStyle = C.gold; for (var i = 0; i < 48; i++) { var a = i / 48 * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * 93, Math.sin(a) * 93, .9, 0, 7); ctx.fill(); }
    petals(ctx, 32, 62, 90, 6.5, Math.PI / 32, false);
    petals(ctx, 16, 40, 70, 10, 0, true);
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.stroke();
    ctx.fillStyle = C.gold; for (var j = 0; j < 16; j++) { var b = j / 16 * Math.PI * 2 + Math.PI / 16; ctx.beginPath(); ctx.arc(Math.cos(b) * 44.5, Math.sin(b) * 44.5, 1.3, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  function centered(ctx, text, y, px, l, color, style, maxW, alpha, rise) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    fitText(ctx, text, maxW || 900, px, l, style);
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, 540, y + (rise || 0)); ctx.restore();
  }
  function langsOf(g) { return ({ 'te-en': ['te', 'en'], te: ['te'], 'hi-en': ['hi', 'en'], en: ['en'] })[g.lang] || ['te', 'en']; }

  /* the whole card. t = seconds into the animation (99 = finished still) */
  function drawInvite(ctx, g, t, parts) {
    var w = 1080, h = 1350, L = langsOf(g), P = L[0], two = L.length > 1;
    var nm = function (l) { return l !== 'en' && g.native ? g.native : g.name; };
    ctx.clearRect(0, 0, w, h);
    drawBg(ctx, w, h); drawFrame(ctx, w, h); drawToranam(ctx, w, t);
    var a = function (t0, d) { return ease((t - t0) / (d || .9)); };
    centered(ctx, T.blessing[P], 214, P === 'en' ? 30 : 34, P, C.gold3, P === 'en' ? 'italic 500' : '', 860, a(.1));
    drawMandala(ctx, 540, 440, 175 + 15 * a(0, 1.4), t * .12, a(0, 1.2));
    drawMono(ctx, a(.3), a(0, 1.2));
    var forTxt = fill(T.forName[P], nm(P));
    centered(ctx, forTxt, 742, 56, P, C.cream, P === 'en' ? 'italic 500' : '', 900, a(.8), 14 * (1 - a(.8)));
    if (two) centered(ctx, fill(T.forName.en, g.name), 796, 34, 'en', C.gold, 'italic 500', 900, a(1), 14 * (1 - a(1)));
    /* divider */
    var dv = a(1.5, 1); ctx.save(); ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(540 - 22 - 150 * dv, 860); ctx.lineTo(540 - 22, 860); ctx.moveTo(540 + 22, 860); ctx.lineTo(540 + 22 + 150 * dv, 860); ctx.stroke();
    ctx.globalAlpha = dv; ctx.fillStyle = C.gold; ctx.beginPath(); ctx.moveTo(540, 848); ctx.lineTo(552, 860); ctx.lineTo(540, 872); ctx.lineTo(528, 860); ctx.closePath(); ctx.fill(); ctx.restore();
    centered(ctx, T.bride[P] + ' & ' + T.groom[P], 978, P === 'en' ? 104 : 88, P, C.gold3, P === 'en' ? 'italic 500' : '', 920, a(2), 20 * (1 - a(2)));
    if (two) centered(ctx, 'MANASA  &  SRIDHAR', 1036, 28, 'en', C.gold, '600', 900, a(2.3));
    centered(ctx, T.when[P], 1126, P === 'en' ? 34 : 36, P, C.cream, P === 'en' ? '600' : '', 900, a(2.8));
    if (two) centered(ctx, T.when.en.toUpperCase(), 1172, 22, 'en', C.gold, '600', 900, a(3));
    centered(ctx, T.presence[P], 1262, P === 'en' ? 34 : 32, P, C.gold3, P === 'en' ? 'italic 500' : '', 880, a(3.4));
    if (parts) drawParts(ctx, parts);
  }
  /* M & S in a ring at the heart of the mandala */
  function drawMono(ctx, alpha, ring) {
    ctx.save();
    ctx.globalAlpha = ring; ctx.beginPath(); ctx.arc(540, 440, 66, 0, 7);
    var rg = ctx.createRadialGradient(540, 440, 0, 540, 440, 66); rg.addColorStop(0, '#5a1118'); rg.addColorStop(1, '#4d0e13');
    ctx.fillStyle = rg; ctx.fill(); ctx.strokeStyle = C.gold; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.globalAlpha = alpha; ctx.textAlign = 'center';
    ctx.font = 'italic 500 92px Cormorant'; ctx.fillStyle = C.gold3; ctx.fillText('M', 494, 470); ctx.fillText('S', 590, 470);
    ctx.font = 'italic 500 46px Cormorant'; ctx.fillStyle = C.gold; ctx.fillText('&', 542, 456);
    ctx.restore();
  }

  /* talambralu for the video */
  function spawnParts(n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var r = Math.random(), k = r < .62 ? 0 : r < .85 ? 1 : 2;
      out.push({ x: Math.random() * 1080, y: -40 - Math.random() * 900, vx: (Math.random() - .5) * 2, vy: 3 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - .5) * .2, s: 1.6 + Math.random() * 1.2, k: k,
        c: k === 0 ? (Math.random() < .5 ? '#e9a30f' : '#f2bd3c') : k === 2 ? (Math.random() < .5 ? '#f0861b' : '#d8340f') : '#fffaf0' });
    }
    return out;
  }
  function stepParts(ps) { ps.forEach(function (p) { p.vy = Math.min(p.vy + .25, 11); p.x += p.vx; p.y += p.vy; p.r += p.vr; }); }
  function drawParts(ctx, ps) {
    ps.forEach(function (p) {
      if (p.y < -20 || p.y > 1380) return;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(p.s, p.s); ctx.fillStyle = p.c; ctx.beginPath();
      if (p.k === 0) ctx.ellipse(0, 0, 1.6, 4, 0, 0, 7); else if (p.k === 1) ctx.arc(0, 0, 2.8, 0, 7); else ctx.ellipse(0, 0, 3.4, 6, 0, 0, 7);
      ctx.fill(); ctx.restore();
    });
  }

  function cardBlob(g) {
    return ready().then(function () {
      var c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
      drawInvite(c.getContext('2d'), g, 99, null);
      return new Promise(function (res) { c.toBlob(res, 'image/jpeg', .92); });
    });
  }
  function stickerBlob(g) { /* a round wax-seal sticker, transparent around the edge */
    return ready().then(function () {
      var c = document.createElement('canvas'); c.width = c.height = 512; var ctx = c.getContext('2d');
      ctx.save(); ctx.beginPath(); ctx.arc(256, 256, 248, 0, 7); ctx.clip(); drawBg(ctx, 512, 512); ctx.restore();
      ctx.strokeStyle = C.gold; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(256, 256, 244, 0, 7); ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(256, 256, 228, 0, 7); ctx.stroke();
      drawMandala(ctx, 256, 230, 170, 0, .9);
      ctx.textAlign = 'center'; ctx.fillStyle = C.gold3; ctx.font = 'italic 500 120px Cormorant'; ctx.fillText('M', 184, 268); ctx.fillText('S', 330, 268);
      ctx.font = 'italic 500 60px Cormorant'; ctx.fillStyle = C.gold; ctx.fillText('&', 256, 250);
      var L = langsOf(g)[0], nm = L !== 'en' && g.native ? g.native : g.name;
      fitText(ctx, nm, 300, 40, L, L === 'en' ? 'italic 500' : ''); ctx.fillStyle = C.cream; ctx.fillText(nm, 256, 430);
      return new Promise(function (res) { c.toBlob(function (b) { res(b && b.type === 'image/webp' ? b : null); }, 'image/webp', .92); })
        .then(function (b) { return b || new Promise(function (res) { c.toBlob(res, 'image/png'); }); });
    });
  }

  /* records the card animating in, with talambralu, about 7 seconds */
  var recording = false;
  function makeVideo(g, canvas) {
    if (recording) return;
    if (!window.MediaRecorder || !canvas.captureStream) { toast('This browser can’t record video'); return; }
    var type = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0];
    if (!type) { toast('This browser can’t record video'); return; }
    recording = true; var st = $('[data-vid-state]'); st.textContent = '· recording…';
    ready().then(function () {
      var ctx = canvas.getContext('2d'), stream = canvas.captureStream(30), chunks = [];
      var rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6e6 });
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      var parts = [], t0 = performance.now(), dur = 7.2, showered = false;
      rec.onstop = function () {
        recording = false;
        var mp4 = type.indexOf('mp4') > -1, blob = new Blob(chunks, { type: mp4 ? 'video/mp4' : 'video/webm' });
        var name = fileName(g, mp4 ? 'mp4' : 'webm'), file = new File([blob], name, { type: blob.type });
        st.textContent = mp4 ? '· ready' : '· saved as WebM (WhatsApp prefers MP4: try Chrome or Safari)';
        drawInvite(ctx, g, 99, null);
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], text: $('[data-r-msg]').value }).catch(function () { download(blob, name); });
        } else download(blob, name);
      };
      rec.start();
      (function frame() {
        var t = (performance.now() - t0) / 1000;
        if (t > 2 && !showered) { parts = spawnParts(170); showered = true; }
        stepParts(parts); drawInvite(ctx, g, t, parts);
        if (t < dur) requestAnimationFrame(frame); else rec.stop();
      })();
    });
  }

  /* ================================================================ bulk */
  var lastBulk = [];
  $('[data-form="bulk"]').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, base = formGuest(f), err = $('[data-err]', f), btn = $('.btn', f);
    var list = f.lines.value.split(/\r?\n/).map(function (line) {
      var p = line.split(/\s*[|\t]\s*/).map(function (s) { return s.trim(); });
      if (!p[0]) return null;
      return { name: p[0], native: p[1] || '', max: +p[2] || base.max, lang: base.lang, side: base.side, events: base.events };
    }).filter(Boolean);
    if (!list.length) return;
    if (!base.events.length) { err.textContent = 'Pick at least one event.'; err.hidden = false; return; }
    err.hidden = true; btn.disabled = true; btn.textContent = 'Creating ' + list.length + '…';
    api('admin.add', { guests: list }).then(function (j) {
      if (!j.ok) throw new Error(j.error || 'failed');
      lastBulk = j.guests.map(norm);
      $('[data-bulk-out]').hidden = false;
      $('[data-bulk-title]').textContent = lastBulk.length + ' invites ready';
      $('[data-bulk-list]').innerHTML = lastBulk.map(function (g) { return '<li><b>' + esc(g.name) + '</b> · <a href="' + linkFor(g) + '" target="_blank" rel="noopener">' + linkFor(g) + '</a></li>'; }).join('');
      f.lines.value = ''; refresh(true);
    }).catch(function (x) { err.textContent = 'Couldn’t create them: ' + x.message; err.hidden = false; })
      .then(function () { btn.disabled = false; btn.textContent = 'Create all invites'; });
  });
  $('[data-bulk-copy]').addEventListener('click', function () { copy(lastBulk.map(function (g) { return g.name + ': ' + linkFor(g); }).join('\n')); });
  $('[data-bulk-zip]').addEventListener('click', function () {
    if (!window.JSZip) return;
    var b = this; b.disabled = true; b.textContent = 'Drawing 0 / ' + lastBulk.length;
    var zip = new JSZip(), i = 0;
    (function next() {
      if (i >= lastBulk.length) {
        zip.file('links.txt', lastBulk.map(function (g) { return g.name + '\t' + linkFor(g) + '\n\n' + message(g); }).join('\n\n----\n\n'));
        return zip.generateAsync({ type: 'blob' }).then(function (z) { download(z, 'invites.zip'); b.disabled = false; b.textContent = 'Download all images (.zip)'; });
      }
      var g = lastBulk[i++];
      cardBlob(g).then(function (bl) { zip.file(fileName(g, 'jpg'), bl); b.textContent = 'Drawing ' + i + ' / ' + lastBulk.length; next(); });
    })();
  });

  /* ================================================================ guest list */
  function refresh(quiet) {
    return api('admin.list').then(function (j) {
      if (!j.ok) { if (!quiet) toast('Couldn’t load guests'); return; }
      guests = j.guests.map(norm).reverse();
      $('[data-count]').textContent = guests.length;
      renderStats(); renderRows();
    }).catch(function () { if (!quiet) toast('Couldn’t load guests'); });
  }
  function renderStats() {
    var coming = guests.filter(function (g) { return g.rsvp_status === 'Coming'; });
    var heads = function (ev) { return coming.reduce(function (s, g) { return s + (g[ev] === 'yes' ? (+g.rsvp_count || 1) : 0); }, 0); };
    var waiting = guests.filter(function (g) { return !g.rsvp_status; }).length;
    var cells = [['Invites sent', guests.length], ['Replied', guests.length - waiting], ['Waiting', waiting]]
      .concat(W.events.map(function (e) { return [EV_NAMES[e.id] + ': people coming', heads(e.id)]; }));
    $('[data-stats]').innerHTML = cells.map(function (c) { return '<div class="stat"><b>' + c[1] + '</b><span>' + c[0] + '</span></div>'; }).join('');
  }
  function renderRows() {
    var q = ($('[data-search]').value || '').toLowerCase(), f = $('[data-filter] input:checked').value;
    var list = guests.filter(function (g) {
      return (!q || (g.name + ' ' + g.native).toLowerCase().indexOf(q) > -1) && (f === 'all' || (g.rsvp_status || '') === f);
    });
    $('[data-empty]').hidden = list.length > 0;
    $('[data-rows]').innerHTML = list.map(function (g) {
      var st = g.rsvp_status === 'Coming' ? '<span class="st st--yes">Coming · ' + (g.rsvp_count || 1) + '</span>'
        : g.rsvp_status === 'Not coming' ? '<span class="st st--no">Not coming</span>' : '<span class="st st--wait">Waiting</span>';
      var evs = g.events.map(function (e) { var a = g[e]; return EV_NAMES[e] + (a === 'yes' ? ' ✓' : a === 'no' ? ' ✗' : ''); }).join(', ');
      return '<tr><td><b>' + esc(g.name) + '</b>' + (g.native ? '<small>' + esc(g.native) + '</small>' : '') + '<small>' + (g.side === 'bride' ? 'Manasa’s side' : 'Sridhar’s side') + ' · up to ' + (g.max || 1) + (g.opened_at ? ' · opened' : '') + '</small></td>' +
        '<td>' + evs + '</td><td>' + st + (g.rsvp_note ? '<small>“' + esc(g.rsvp_note) + '”</small>' : '') + '</td>' +
        '<td><div class="row-acts"><button class="pill" data-act="copy" data-id="' + g.id + '">Copy link</button><button class="pill" data-act="share" data-id="' + g.id + '">Share</button><button class="pill" data-act="del" data-id="' + g.id + '">Delete</button></div></td></tr>';
    }).join('');
  }
  $('[data-search]').addEventListener('input', renderRows);
  $$('[data-filter] input').forEach(function (r) { r.addEventListener('change', renderRows); });
  $('[data-refresh]').addEventListener('click', function () { refresh().then(function () { toast('Up to date'); }); });
  $('[data-rows]').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var g = guests.filter(function (x) { return x.id === b.dataset.id; })[0]; if (!g) return;
    if (b.dataset.act === 'copy') copy(linkFor(g));
    if (b.dataset.act === 'share') { tab('add'); showResult(g); }
    if (b.dataset.act === 'del' && confirm('Delete the invite for ' + g.name + '? Their link will stop working.')) {
      api('admin.delete', { id: g.id }).then(function () { toast('Deleted'); refresh(true); });
    }
  });
})();
