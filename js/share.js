/* What a guest is sent from the creator: the WhatsApp message and the PDF invite (2026-12-25).
   Both list only the events this guest is invited to. Names, dates and venues come from js/config.js and js/i18n.js; the website address is W.site.
   The PDF is drawn on canvases (so Telugu and Hindi are shaped by the browser) and wrapped into a small PDF with tappable links. */
(function () {
  'use strict';
  var W = window.WED, T = window.T;
  var ART = location.href.replace(/create\/.*$/, '').split('?')[0] + 'assets/art/';

  function langsOf(g) { return ({ 'te-en': ['te', 'en'], te: ['te'], 'hi-en': ['hi', 'en'], en: ['en'] })[g.lang] || ['te', 'en']; }
  function isFam(g) { return g.family === true || g.family === 'yes'; }
  /* whose name comes first: Manasa's in her parents' version (g.host, set by the creator) */
  function brideFirst(g) { return g.host === 'manasa'; }
  function couple(g, l) { var a = [T.groom[l], T.bride[l]]; return brideFirst(g) ? a.reverse() : a; }
  function nameIn(g, l) { var re = l === 'te' ? /[\u0C00-\u0C7F]/ : l === 'hi' ? /[\u0900-\u097F]/ : null; return re && g.native && re.test(g.native) ? g.native : g.name; }
  function eventsOf(g) { var ids = g.general ? null : g.events; return W.events.filter(function (e) { return !ids || ids.indexOf(e.id) > -1; }); }
  function venueOf(g, ev) { return W.venues[ev.venue === 'home' ? (g.side === 'bride' ? 'bride' : g.side === 'groom' ? 'groom' : 'homes') : ev.venue]; }
  function days(g) { var out = []; eventsOf(g).forEach(function (e) { var d = out[out.length - 1]; if (!d || d.date !== e.date) out.push(d = { date: e.date, evs: [] }); d.evs.push(e); }); return out; }
  function dayName(date, l, long) { return new Intl.DateTimeFormat(l + '-IN', { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'Asia/Kolkata' }).format(new Date(date + 'T12:00:00+05:30')); }
  function atTivoli(g) { return eventsOf(g).some(function (e) { return e.venue === 'tivoli'; }); }
  function place(g, l) { return atTivoli(g) ? W.venues.tivoli[l] : { en: 'Hyderabad', te: 'హైదరాబాద్', hi: 'हैदराबाद' }[l]; }

  /* ================================================================ the words that are only used here */
  var S = {
    ask:   { en: 'With the blessings of our elders, we invite you to the wedding of',
             te: 'పెద్దల ఆశీస్సులతో మా వివాహం నిశ్చయమైంది. మీరు విచ్చేసి మమ్మల్ని ఆశీర్వదించగలరు.',
             hi: 'बड़ों के आशीर्वाद से हमारा विवाह तय हुआ है। आप पधारकर हमें आशीर्वाद दें।' },
    askFam:{ en: 'With the blessings of our elders, we invite you and your family to the wedding of',
             te: 'పెద్దల ఆశీస్సులతో మా వివాహం నిశ్చయమైంది. మీరు సకుటుంబ సమేతంగా విచ్చేసి మమ్మల్ని ఆశీర్వదించగలరు.',
             hi: 'बड़ों के आशीर्वाद से हमारा विवाह तय हुआ है। आप सपरिवार पधारकर हमें आशीर्वाद दें।' },
    link:  { en: 'Your invitation, with directions and your reply', te: 'శుభలేఖ, దారి, మీ సమాధానం కోసం ఇక్కడ చూడండి', hi: 'निमंत्रण, रास्ता और जवाब देने के लिए यहाँ देखें' },
    open:  { en: 'Open your invitation and reply', te: 'శుభలేఖ తెరిచి, మీ రాక తెలియజేయండి', hi: 'निमंत्रण खोलें और अपना जवाब दें' },
    openAll: { en: 'Open the invitation online', te: 'శుభలేఖ ఆన్‌లైన్‌లో చూడండి', hi: 'निमंत्रण ऑनलाइन देखें' },
    love:  { en: 'With love', te: 'ప్రేమతో', hi: 'सप्रेम' },
    regards: { en: 'With warm regards', te: 'అభిమానంతో', hi: 'सादर' }
  };
  /* a parents' version speaks for that side's parents */
  var HOST = {
    manasa: { en: 'our daughter *Manasa* with *Sridhar*', te: 'మా అమ్మాయి *మానస* వివాహం శ్రీధర్‌తో', hi: 'हमारी बेटी *मानसा* का विवाह *श्रीधर* के साथ' },
    sridhar: { en: 'our son *Sridhar* with *Manasa*', te: 'మా అబ్బాయి *శ్రీధర్* వివాహం మానసతో', hi: 'हमारे बेटे *श्रीधर* का विवाह *मानसा* के साथ' }
  };
  /* the PDF's front page: the parents are named as the ones inviting */
  var COVER = {
    manasa: { en: 'invite you to the wedding of their daughter', te: 'మా కుమార్తె వివాహ మహోత్సవానికి ఆహ్వానం', hi: 'हमारी सुपुत्री के शुभ विवाह का निमंत्रण' },
    sridhar: { en: 'invite you to the wedding of their son', te: 'మా కుమారుని వివాహ మహోత్సవానికి ఆహ్వానం', hi: 'हमारे सुपुत्र के शुभ विवाह का निमंत्रण' }
  };
  function hostAsk(g, l) {
    var who = HOST[g.host][l], fam = isFam(g);
    if (l === 'te') return 'భగవంతుని ఆశీస్సులతో ' + who + ' నిశ్చయమైంది. మీరు ' + (fam ? 'సకుటుంబ సమేతంగా ' : '') + 'విచ్చేసి వధూవరులను ఆశీర్వదించగలరు.';
    if (l === 'hi') return 'ईश्वर की कृपा से ' + who + ' तय हुआ है। आप ' + (fam ? 'सपरिवार ' : '') + 'पधारकर वर-वधू को आशीर्वाद दें।';
    return 'With the grace of God, we are delighted to invite you ' + (fam ? 'and your family ' : '') + 'to the wedding of ' + who + '.';
  }
  function parents(side, l) { return T[side === 'bride' ? 'hostBride' : 'hostGroom'][l].replace('<br>', ' ').replace(/&amp;/g, '&'); }
  function mySide(g) { return g.host === 'manasa' ? 'bride' : 'groom'; }

  /* ================================================================ WhatsApp: *bold* is WhatsApp's own; the guest's language first, then a short English */
  function message(g, link) {
    var L = langsOf(g), P = L[0], two = L.length > 1, fam = isFam(g);
    var names = function (l) { return '*' + couple(g, l).join(' & ') + '*'; };
    var out = [T.blessing[P] + (P === 'hi' ? '' : ' 🙏'), ''], stop = P === 'hi' ? '।' : '.';
    out.push(T[fam ? 'dearFam' : 'dear'][P].replace('{name}', nameIn(g, P)));
    if (g.host) out.push(hostAsk(g, P), '');
    else out.push((fam ? S.askFam : S.ask)[P], names(P), '');
    days(g).forEach(function (d) { out.push('🗓 *' + dayName(d.date, P, true) + '*', d.evs.map(function (e) { return T[e.id][P] + (e.time ? ' · ' + (P === 'en' ? clockTime(e.time, P) : eventWhen(e, P).replace(' · ', ' ')) : ''); }).join('\n')); });
    out.push('📍 ' + place(g, P), '');
    out.push('✨ ' + S.link[P] + ':', link, '');
    if (two) out.push('Dear ' + g.name + (fam ? ' & family' : '') + ', we would be so happy to have you with us' + (g.host ? ' at the wedding of ' + HOST[g.host].en.replace(/\*/g, '') : '') + ', ' + (atTivoli(g) ? 'at ' + W.venues.tivoli.en : 'in Hyderabad') + ', 20–21 February 2027.', '');
    out.push(T.presence[P] + stop, (g.host ? S.regards : S.love)[P] + ',', g.host ? parents(mySide(g), P) : couple(g, P).join(' & '));
    return out.join('\n');
  }

  /* ================================================================ the PDF: three A5 pages */
  var PW = 1240, PH = 1754;
  var C = { ivory: '#fbf6ee', plum: '#5c4339', berry: '#8c2f5b', gold: '#b0853a', goldD: '#8a6526', ink: '#2b1a27', muted: '#6f5b68' };
  var EVC = { haldi: '#8f5d00', puja: '#a3161d', sangeet: '#6b3fa0', wedding: '#8c2f5b' };
  var IMG = {};
  function load(name, ext) {
    return IMG[name] ? Promise.resolve() : new Promise(function (res) { var i = new Image(); i.onload = function () { IMG[name] = i; res(); }; i.onerror = res; i.src = ART + name + '.' + (ext || 'webp'); });
  }
  function ready(g) {
    return Promise.all([
      document.fonts.load('400 60px Bodoni'), document.fonts.load('italic 400 60px Bodoni'), document.fonts.load('400 60px "Great Vibes"'), document.fonts.load('500 30px Jost'),
      document.fonts.load('60px "Telugu Display"', 'తెలుగు'), document.fonts.load('60px "Hindi Display"', 'हिन्दी'),
      load('temple'), load('namam-couple-ivory'), load('together'), load('amp-c', 'svg'), load('v-haldi'), load('v-puja'), load('v-sangeet'), load('v-wedding')
    ]);
  }
  function font(l, px, style) {
    if (l === 'te') return Math.round(px * 1.16) + 'px "Telugu Display"'; /* both scripts draw small for their size */
    if (l === 'hi') return Math.round(px * 1.12) + 'px "Hindi Display"';
    return (style || '400') + ' ' + px + 'px ' + (style === 'label' ? 'Jost' : 'Bodoni');
  }
  /* one line, centred on cx, made smaller if it is wider than max */
  function line(x, s, cx, y, l, px, color, o) {
    o = o || {}; var max = o.max || 960, f = function () { return o.label && l === 'en' ? '500 ' + px + 'px Jost' : font(l, px, o.style); };
    x.save(); x.textAlign = o.align || 'center'; x.fillStyle = color; if (o.track && l === 'en') x.letterSpacing = o.track + 'px';
    x.font = f(); while (x.measureText(s).width > max && px > 16) { px -= 2; x.font = f(); }
    x.fillText(s, cx + (o.track && l === 'en' && !o.align ? o.track / 2 : 0), y); x.restore();
  }
  /* wrapped, centred; returns the y of the last line */
  function para(x, s, y, l, px, color, max, lead, o) {
    x.save(); x.font = font(l, px, (o || {}).style);
    var rows = [], row = '';
    s.split(' ').forEach(function (w) { var t = row ? row + ' ' + w : w; if (x.measureText(t).width > max && row) { rows.push(row); row = w; } else row = t; });
    if (row) rows.push(row); x.restore();
    rows.forEach(function (r, i) { line(x, r, PW / 2, y + i * lead, l, px, color, { style: (o || {}).style, max: max }); });
    return y + (rows.length - 1) * lead;
  }
  function page() {
    var c = document.createElement('canvas'); c.width = PW; c.height = PH; var x = c.getContext('2d');
    x.fillStyle = C.ivory; x.fillRect(0, 0, PW, PH);
    x.strokeStyle = 'rgba(176,133,58,.6)'; x.lineWidth = 2.5; x.strokeRect(40, 40, PW - 80, PH - 80);
    x.strokeStyle = 'rgba(176,133,58,.3)'; x.lineWidth = 1.5; x.strokeRect(54, 54, PW - 108, PH - 108);
    return { c: c, x: x, links: [] };
  }
  /* "Sridhar & Manasa" in the site's script, with its gold ampersand */
  function names(x, g, y, px) {
    var a = couple(g, 'en'), amp = IMG['amp-c']; x.save(); x.font = '400 ' + px + 'px "Great Vibes"';
    var w1 = x.measureText(a[0]).width, w2 = x.measureText(a[1]).width, ah = px * .52, aw = amp ? ah * amp.width / amp.height : 0, gap = px * .24;
    var left = (PW - (w1 + w2 + aw + gap * 2)) / 2; x.fillStyle = C.plum; x.textAlign = 'left';
    x.fillText(a[0], left, y); if (amp) x.drawImage(amp, left + w1 + gap, y - ah - px * .02, aw, ah); x.fillText(a[1], left + w1 + aw + gap * 2, y); x.restore();
  }
  function art(x, name, cx, top, w) { var i = IMG[name]; if (!i) return 0; var h = w * i.height / i.width; x.drawImage(i, cx - w / 2, top, w, h); return h; }

  /* page one, like the printed card: the temple, the blessing, the painted namam with its leaves, the names */
  function cover(g) {
    var p = page(), x = p.x, L = langsOf(g), P = L[0], two = L.length > 1;
    art(x, 'temple', PW / 2, 92, 270);
    line(x, T.blessing[P], PW / 2, 372, P, P === 'en' ? 26 : 34, C.goldD, { label: true, track: 5 });
    if (!g.general) line(x, T[isFam(g) ? 'forFamily' : 'forName'][P].replace('{name}', nameIn(g, P)), PW / 2, 450, P, P === 'en' ? 48 : 44, C.berry, { style: 'italic 400' });
    else line(x, T.families[P], PW / 2, 450, P, P === 'en' ? 40 : 38, C.berry, { style: 'italic 400' });
    if (g.host) {
      art(x, 'namam-couple-ivory', PW / 2, 500, 560); /* 560 x 471 */
      var mine = mySide(g), other = mine === 'bride' ? 'groom' : 'bride';
      var rows = function (side) { return T[side === 'bride' ? 'hostBride' : 'hostGroom'][P].replace(/&amp;/g, '&').split('<br>'); };
      rows(mine).forEach(function (r, j) { line(x, r, PW / 2, 1028 + j * 44, P, 32, C.plum, { max: 900 }); });
      line(x, COVER[g.host][P], PW / 2, 1124, P, 27, C.goldD, { style: 'italic 400', max: 900 });
      names(x, g, 1262, 124);
      if (P !== 'en') line(x, couple(g, P).join('  ◆  '), PW / 2, 1322, P, 32, C.goldD);
      var rel = T[other === 'bride' ? 'hostDaughter' : 'hostSon'][P], p2 = rows(other);
      var who = T[other][P];
      (P === 'en' ? [who + ', ' + rel.toLowerCase()].concat(p2) : p2.concat(rel + ' ' + who)).forEach(function (r, j) { line(x, r, PW / 2, 1382 + j * 38, P, 25, C.plum, { max: 900 }); });
      line(x, T.when[P], PW / 2, 1552, P, 34, C.ink);
      line(x, place(g, P), PW / 2, 1614, P, 30, C.plum);
      return p;
    }
    art(x, 'namam-couple-ivory', PW / 2, 525, 720); /* 720 x 605 */
    names(x, g, 1320, 138);
    if (P !== 'en') line(x, couple(g, P).join('  ◆  '), PW / 2, 1400, P, 38, C.goldD);
    line(x, T.when[P], PW / 2, P === 'en' ? 1455 : 1496, P, 36, C.ink);
    if (two) line(x, T.when.en.toUpperCase(), PW / 2, 1556, 'en', 21, C.muted, { label: true, track: 5 });
    line(x, place(g, P), PW / 2, two ? 1630 : P === 'en' ? 1550 : 1575, P, P === 'en' ? 28 : 30, C.plum);
    return p;
  }
  /* page two: the painting of the two of us, with the words of the invitation */
  function letter(g) {
    var p = page(), x = p.x, L = langsOf(g), P = L[0], fam = isFam(g);
    var dear = g.general ? T.dearAll[P] : T[fam ? 'dearFam' : 'dear'][P].replace('{name}', nameIn(g, P));
    var ask = g.host ? hostAsk(g, P).replace(/\*/g, '') : (g.general || fam ? S.askFam : S.ask)[P];
    art(x, 'together', PW / 2, 150, 1100); /* 1100 x 813 */
    var fade = x.createLinearGradient(0, 865, 0, 965); fade.addColorStop(0, 'rgba(251,246,238,0)'); fade.addColorStop(1, C.ivory); x.fillStyle = fade; x.fillRect(60, 865, 1120, 100);
    line(x, dear, PW / 2, 1070, P, P === 'en' ? 46 : 40, C.berry, { style: 'italic 400' });
    var end = para(x, ask, 1150, P, P === 'en' ? 36 : 34, C.ink, 900, 60);
    names(x, g, end + 180, 118);
    line(x, T.presence[P], PW / 2, 1610, P, P === 'en' ? 34 : 32, C.plum, { style: 'italic 400' });
    return p;
  }

  /* a rounded button that is a real link in the PDF */
  function button(p, label, l, cy, url, solid) {
    var x = p.x, w = 760, h = 92, left = (PW - w) / 2, top = cy - h / 2;
    x.save(); x.beginPath(); if (x.roundRect) x.roundRect(left, top, w, h, h / 2); else x.rect(left, top, w, h);
    if (solid) { x.fillStyle = C.berry; x.fill(); } else { x.strokeStyle = C.berry; x.lineWidth = 2; x.stroke(); }
    x.restore();
    line(x, label, PW / 2, cy + 11, l, 32, solid ? '#fff6ea' : C.berry, { max: w - 60 });
    p.links.push({ url: url, box: [left, top, w, h] });
  }
  /* invited to one event only: its picture large, the words under it */
  function one(p, g, d) {
    var x = p.x, L = langsOf(g), P = L[0], e = d.evs[0], v = venueOf(g, e);
    line(x, dayName(d.date, P, true), PW / 2, 370, P, 44, C.goldD);
    x.fillStyle = 'rgba(176,133,58,.45)'; x.fillRect(PW / 2 - 60, 398, 120, 2);
    var i = IMG['v-' + e.id]; if (i) { var h = Math.min(540, 860 * i.height / i.width), w = h * i.width / i.height; x.drawImage(i, (PW - w) / 2, 455 + (540 - h) / 2, w, h); }
    line(x, T[e.id][P], PW / 2, 1100, P, 72, EVC[e.id], { style: 'italic 400' });
    line(x, eventWhen(e, P), PW / 2, 1168, P, 36, C.muted);
    line(x, v[P], PW / 2, 1230, P, 38, C.ink);
    if (v.map) p.links.push({ url: v.map, box: [PW / 2 - 400, 1190, 800, 52] });
  }
  function celebrations(g, link) {
    var p = page(), x = p.x, L = langsOf(g), P = L[0], two = L.length > 1;
    line(x, T.joinUs[P], PW / 2, 170, P, P === 'en' ? 70 : 60, C.plum, { style: 'italic 400' });
    if (two) line(x, T.joinUs.en.toUpperCase(), PW / 2, 220, 'en', 21, C.goldD, { label: true, track: 6 });
    var D = days(g), n = eventsOf(g).length;
    var row = n > 3 ? 222 : n === 3 ? 260 : 300, head = 100, block = D.length * head + n * row;
    var y;
    if (n === 1) { one(p, g, D[0]); y = 0; }
    else y = 252 + Math.max(0, (1100 - block) / 2);
    if (n > 1) D.forEach(function (d) {
      line(x, dayName(d.date, P, true), PW / 2, y + 62, P, P === 'en' ? 36 : 34, C.goldD, {});
      x.fillStyle = 'rgba(176,133,58,.45)'; x.fillRect(PW / 2 - 60, y + 84, 120, 2);
      y += head;
      d.evs.forEach(function (e, i) {
        var img = IMG['v-' + e.id], flip = (W.events.indexOf(e) % 2) === 1, mid = y + row / 2;
        var iw = 0, ih = 0; if (img) { ih = row - 36; iw = ih * img.width / img.height; if (iw > 400) { iw = 400; ih = iw * img.height / img.width; } x.drawImage(img, (flip ? 850 : 390) - iw / 2, mid - ih / 2, iw, ih); }
        var tx = flip ? 370 : 870, o = { max: 540 };
        var when = eventWhen(e, P);
        line(x, T[e.id][P], tx, mid - 30, P, P === 'en' ? 54 : 48, EVC[e.id], { style: 'italic 400', max: 540 });
        line(x, when + (two ? '  ·  ' + T[e.id].en : ''), tx, mid + 22, P, 30, C.muted, o);
        var v = venueOf(g, e);
        line(x, v[P], tx, mid + 68, P, 30, C.ink, o);
        if (v.map) p.links.push({ url: v.map, box: [tx - 270, mid + 36, 540, 44] });
        y += row;
      });
    });
    if (atTivoli(g)) button(p, T.directions[P] + '  ·  ' + W.venues.tivoli[P].split(',')[0], P, 1426, W.venues.tivoli.map, false);
    button(p, (g.general ? S.openAll : S.open)[P], P, 1536, link, true);
    line(x, link.replace(/^https?:\/\//, '').replace(/&[nmfl]=[^&]*/g, ''), PW / 2, 1616, 'en', 22, C.muted, { label: true });
    p.links.push({ url: link, box: [200, 1592, 840, 36] });
    line(x, T.presence[P], PW / 2, 1668, P, 30, C.plum, { style: 'italic 400' });
    return p;
  }

  /* ---- the smallest PDF that holds one picture a page and its links ---- */
  function bytes(s) { return new TextEncoder().encode(s); }
  function jpeg(c) { var b = atob(c.toDataURL('image/jpeg', .9).split(',')[1]), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function makePdf(pages) {
    var parts = [], len = 0, at = [], n = 2, kids = [], objs = [];
    function put(x) { var b = typeof x === 'string' ? bytes(x) : x; parts.push(b); len += b.length; }
    function obj(id, body, stream) { objs[id] = { body: body, stream: stream }; }
    var k = 420 / PW, H = PH * k, f = function (v) { return v.toFixed(2); };
    pages.forEach(function (p) {
      var id = ++n, content = ++n, img = ++n, annots = [];
      var draw = 'q 420 0 0 ' + f(H) + ' 0 0 cm /I Do Q';
      var data = jpeg(p.c);
      obj(img, '<< /Type /XObject /Subtype /Image /Width ' + PW + ' /Height ' + PH + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + data.length + ' >>', data);
      obj(content, '<< /Length ' + draw.length + ' >>', bytes(draw));
      p.links.forEach(function (l) {
        var a = ++n, b = l.box, url = encodeURI(decodeURI(l.url)).replace(/[()\\]/g, '\\$&');
        obj(a, '<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [' + f(b[0] * k) + ' ' + f(H - (b[1] + b[3]) * k) + ' ' + f((b[0] + b[2]) * k) + ' ' + f(H - b[1] * k) + '] /A << /S /URI /URI (' + url + ') >> >>');
        annots.push(a + ' 0 R');
      });
      obj(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 ' + f(H) + '] /Resources << /XObject << /I ' + img + ' 0 R >> >> /Contents ' + content + ' 0 R /Annots [' + annots.join(' ') + '] >>');
      kids.push(id + ' 0 R');
    });
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + kids.join(' ') + '] >>');
    put('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
    for (var i = 1; i <= n; i++) {
      at[i] = len; put(i + ' 0 obj\n' + objs[i].body + '\n');
      if (objs[i].stream) { put('stream\n'); put(objs[i].stream); put('\nendstream\n'); }
      put('endobj\n');
    }
    var xref = len; put('xref\n0 ' + (n + 1) + '\n0000000000 65535 f \n');
    for (i = 1; i <= n; i++) put(('000000000' + at[i]).slice(-10) + ' 00000 n \n');
    put('trailer\n<< /Size ' + (n + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function pages(g, link) { return ready(g).then(function () { return [cover(g), letter(g), celebrations(g, link)]; }); }

  window.Share = { message: message, pages: pages, pdf: function (g, link) { return pages(g, link).then(makePdf); }, brideFirst: brideFirst };
})();
