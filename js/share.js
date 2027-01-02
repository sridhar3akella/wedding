/* What a guest is sent from the creator: the WhatsApp message and the PDF invite (2026-12-25).
   Both list only the events this guest is invited to. Names, dates and venues come from js/config.js and js/i18n.js; the website address is W.site.
   The PDF is drawn on canvases (so Telugu and Hindi are shaped by the browser) and wrapped into a small PDF with tappable links. */
(function () {
  'use strict';
  var W = window.WED, T = window.T;
  var ART = location.href.replace(/create\/.*$/, '').split('?')[0] + 'assets/art/';

  /* 2026-12-28 (Sridhar: "the Telugu + English invites are mostly in Telugu"; saying every line twice was turned down): Telugu + English is the English invite, with Telugu where it is a blessing or a title,
     never a translation of a line beside it: the blessing that opens it, the names under the script ones, శుభ వివాహం over the letter, వేడుకలు over the celebrations, and the closing blessing with its sign-off */
  function touch(g) { return g.lang === 'te-en'; }
  function langsOf(g) { return ({ 'te-en': ['en'], te: ['te'], 'hi-en': ['hi', 'en'], en: ['en'] })[g.lang] || ['en']; }
  /* whose name comes first: a parents' version always follows the parents who are inviting (g.host, set by the creator), whoever first added the guest */
  function brideFirst(g) { return g.host ? g.host === 'manasa' : !!g.herFirst; }
  function couple(g, l) { var a = [T.groom[l], T.bride[l]]; return brideFirst(g) ? a.reverse() : a; }
  /* who the invite is for, in language l: { name, fam }. A name that already says "family" is not given a second one, and in Telugu "గారు" is not doubled */
  var FAMILY = /\s*(?:(?:&|\+|\band\b|और)\s*)?(?:\bfamily|కుటుంబం|परिवार)\s*$/i;
  function who(g, l) {
    var re = l === 'te' ? /[\u0C00-\u0C7F]/ : l === 'hi' ? /[\u0900-\u097F]/ : null, name = String((re && g.native && re.test(g.native) ? g.native : g.name) || '').trim();
    var fam = g.family === true || g.family === 'yes', says = FAMILY.test(name), bare = name.replace(FAMILY, '').trim();
    if (l === 'en') return { name: name, fam: fam && !says };
    if (says && bare) { name = bare; fam = true; }
    if (l === 'te') name = name.replace(/\s*(?:గారికి|గారు|గారి|\bgaru)\s*$/i, '') || name;
    return { name: name, fam: fam };
  }
  /* 2026-12-28 (Sridhar: "Invite for Lakshmi" or "A Wedding Invite for Lakshmi & Family", "across everything"): the name every file goes out under, and the PDF's own title. In English in every language, the guest's name as it was typed.
     what = 'Invite' or 'Sticker'. No name (the general PDF): from the couple. Only what a phone or a computer refuses in a file name is taken out; & and the joiners inside Telugu and Hindi words stay. */
  function plain(s) {
    s = String(s || '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
      .replace(/"/g, '\'').replace(/\b([sdwc])\/(?=o\b)/gi, '$1-').replace(/\s*[\/\\|:]+\s*/g, ', ').replace(/[*?<>]+/g, '').replace(/\s+/g, ' ').replace(/^[\s.,-]+|[\s,-]+$/g, '');
    /* a phone allows 255 bytes in a name, and a Telugu or Hindi letter takes three: a very long list of people ends after a whole word */
    var fits = function (v) { return Array.from(v).length <= 80 && bytes(v).length <= 150; };
    if (!fits(s)) { var a = Array.from(s); while (!fits(a.join(''))) a.pop(); s = a.join(''); s = (s.indexOf(' ') > 0 ? s.replace(/\s\S*$/, '') : s).replace(/(?:[\s,&+-]|\sand)+$/i, ''); }
    return s;
  }
  function title(g, what) {
    var AND = /\s*(?:&|\+|\band\b)\s*family\s*$/i, w = who(g, 'en'), raw = w.name || String(g.native || '').trim(), n = plain(raw.replace(AND, ''));
    return ('A Wedding ' + (what || 'Invite') + (n ? ' for ' + n + (w.fam || AND.test(raw) ? ' & Family' : '') : ' from ' + couple(g, 'en').join(' & '))).replace(/[\s.]+$/, '');
  }
  function eventsOf(g) { var ids = g.general && !(g.events && g.events.length) ? null : g.events && g.events.length ? g.events : ['wedding']; /* no event ticked: the wedding, as on the site (js/invite.js listed) */ return W.events.filter(function (e) { return !ids || ids.indexOf(e.id) > -1; }); }
  /* a general invite has no side of its own: it names the home its link shows (js/invite.js venueOf): Manasa's for any invite from her side (2027-01-02, Sridhar), his parents' version his */
  function venueOf(g, ev) { var s = g.side || (g.host === 'manasa' || g.herFirst ? 'bride' : g.host === 'sridhar' ? 'groom' : ''); return W.venues[ev.venue === 'home' ? (s === 'bride' ? 'bride' : s === 'groom' ? 'groom' : 'homes') : ev.venue]; }
  function days(g) { var out = []; eventsOf(g).forEach(function (e) { var d = out[out.length - 1]; if (!d || d.date !== e.date) out.push(d = { date: e.date, evs: [] }); d.evs.push(e); }); return out; }
  function dayName(date, l, long) { return new Intl.DateTimeFormat(l + '-IN', { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'Asia/Kolkata' }).format(new Date(date + 'T12:00:00+05:30')); }
  function atTivoli(g) { return eventsOf(g).some(function (e) { return e.venue === 'tivoli'; }); }
  function place(g, l) { return atTivoli(g) ? W.venues.tivoli[l] : { en: 'Hyderabad', te: 'హైదరాబాద్', hi: 'हैदराबाद' }[l]; }

  /* ================================================================ the words that are only used here */
  var S = {
    ask:   { en: 'With the blessings of our elders, we invite you to the wedding of',
             te: 'పెద్దల ఆశీస్సులతో మా వివాహం నిశ్చయమైంది. మీరు విచ్చేసి మమ్మల్ని ఆశీర్వదించగలరు.',
             hi: 'बड़ों के आशीर्वाद से हमारा विवाह तय हुआ है। आप पधारकर हमें आशीर्वाद दें।' },
    link:  { en: 'We made this invitation for you. Open the link, and RSVP!', te: 'ఈ శుభలేఖ మీ కోసమే చేశాం. లింక్ తెరిచి, RSVP చేయండి!', hi: 'यह निमंत्रण हमने आपके लिए बनाया है। लिंक खोलिए और RSVP कीजिए!' }, /* Sridhar's words, 2027-01-02 */
    linkHers: { en: 'We made this invitation for you. Open the link:', te: 'ఈ శుభలేఖ మీ కోసమే చేశాం. లింక్ తెరవండి:', hi: 'यह निमंत्रण हमने आपके लिए बनाया है। लिंक खोलिए:' }, /* Manasa's side's named guests, Sridhar 2027-01-02; general invites keep the line above */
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
  /* no "and your family" in the asking itself (Sridhar, 2026-12-26), as on the site's arch card: a family is already greeted as one */
  function hostAsk(g, l) {
    var who = g.host === 'both' ? BOTH[l] : HOST[g.host][l];
    if (l === 'te') return who + ' నిశ్చయమైంది. మీరు విచ్చేయగలరు.';
    if (l === 'hi') return who + ' तय हुआ है। आप अवश्य पधारें।';
    return 'We are delighted to invite you to the wedding of ' + who + '.';
  }
  var BOTH = { en: 'our children, *Sridhar* and *Manasa*', te: 'మా పిల్లలు *శ్రీధర్ & మానసల* వివాహం', hi: 'हमारे बच्चों *श्रीधर* और *मानसा* का विवाह' };
  /* 2026-12-28 (Sridhar: "Sri and Srimati can be in Telugu"): on Telugu + English invites, before the names in English */
  function titled(g, s) { return touch(g) ? s.replace(/\bSri(?= )/g, 'శ్రీ').replace(/\bSmt(?= )/g, 'శ్రీమతి') : s; }
  function parents(side, l) { return T[side === 'bride' ? 'hostBride' : 'hostGroom'][l].replace('<br>', ' ').replace(/&amp;/g, '&'); }
  function mySide(g) { return g.host === 'manasa' ? 'bride' : 'groom'; }

  /* ================================================================ WhatsApp: *bold* is WhatsApp's own; in the guest's first language only, no English repeat under the link (Sridhar, 2026-12-27) */
  function message(g, link) {
    var P = langsOf(g)[0], w = who(g, P);
    var names = function (l) { return '*' + couple(g, l).join(' & ') + '*'; };
    var out = [T.blessing[touch(g) ? 'te' : P] + (P === 'hi' ? '' : ' 🙏'), ''];
    out.push(g.general ? T.dearAll[P] : T[w.fam ? 'dearFam' : 'dear'][P].replace('{name}', w.name));
    if (g.host) out.push(hostAsk(g, P), '');
    else out.push(S.ask[P], names(P), '');
    out.push('✨ ' + (!g.general && g.side === 'bride' ? S.linkHers : S.link)[P], link, '');
    days(g).forEach(function (d) { out.push('🗓 *' + dayName(d.date, P, true) + '*', d.evs.map(function (e) { return T[e.id][P] + (e.time ? ' · ' + (P === 'en' ? clockTime(e.time, P) : eventWhen(e, P).replace(' · ', ' ')) : '') + (e.venue === 'home' ? ' · ' + venueOf(g, e)[P] : ''); /* the Haldi is at home, not where the pin below says */ }).join('\n')); });
    out.push('📍 ' + place(g, P), '');
    out.push((g.host ? S.regards : S.love)[P] + ',', /* no "Your presence is our blessing" in the message, so the link stands out (Sridhar, 2027-01-02) */ g.host === 'both' ? titled(g, parents('groom', P)) + '\n' + titled(g, parents('bride', P)) : g.host ? titled(g, parents(mySide(g), P)) : couple(g, P).join(' & '));
    return out.join('\n');
  }

  /* ================================================================ the PDF: a four-sided A5 card (2026-12-26, Sridhar: "a digital invite card")
     front, the invitation under a temple arch, the celebrations, the back. The paper (teal edge, gold line, pressed lotuses) is the opening film's card: assets/art/pdf-*.webp, made by tools/pdf-card/make.py.
     Everything is placed in page units of 1240 x 1754 and drawn SS times larger, so the letters stay sharp when a phone zooms in. */
  var PW = 1240, PH = 1754, SS = 1.5, MID = PW / 2;
  var C = { plum: '#5c4339', berry: '#8c2f5b', goldD: '#86621f', ink: '#2b1a27', muted: '#6f5b68', rule: 'rgba(160,118,46,.75)' };
  var EVC = { haldi: '#8f5d00', puja: '#a3161d', sangeet: '#6b3fa0', wedding: '#8c2f5b' };
  var IMG = {};
  /* one picture from assets/art into a store, once. A picture that does not come leaves its place empty, and is asked for again next time */
  function picture(store, name, ext) {
    return store[name] ? Promise.resolve() : new Promise(function (res) { var i = new Image(); i.onload = function () { store[name] = i; res(); }; i.onerror = res; i.src = ART + name + '.' + (ext || 'webp'); });
  }
  function load(name, ext) { return picture(IMG, name, ext); }
  function ready(g) {
    var f = function (s, t) { return document.fonts.load(s, t); };
    return Promise.all([
      f('400 60px Bodoni'), f('italic 400 60px Bodoni'), f('400 60px "Great Vibes"'), f('500 30px Jost'),
      f('60px "Telugu Display"', 'తెలుగు'), f('60px "Telugu Text"', 'తెలుగు'), f('60px "Hindi Display"', 'हिन्दी'), f('60px "Hindi Text"', 'हिन्दी'),
      load('pdf-front'), load('pdf-inside'), load('pdf-plain'),
      load('temple-gold'), load('namam-couple-ivory'), load('together'), load('amp-c', 'svg'), load('v-haldi'), load('v-puja'), load('v-sangeet'), load('v-wedding')
    ]);
  }
  /* kinds of lettering: head = the display hands, label = small spaced capitals (English), it = italic (English), text = the reading face.
     Bodoni comes first in the Telugu and Hindi reading faces: those fonts have no figures or "&", and the browser would put its own there. */
  /* 2026-12-28: a name typed only in Telugu or Hindi on an English line (or the other script's) takes the card's own faces, not whatever the phone has */
  var ALSO = ', "Telugu Display", "Hindi Display"';
  function font(l, px, kind) {
    if (l === 'en') return (kind === 'label' ? '500 ' + px + 'px Jost' : (kind === 'it' ? 'italic ' : '') + '400 ' + px + 'px Bodoni') + ALSO;
    var te = l === 'te';
    return (kind === 'head' ? Math.round(px * (te ? 1.16 : 1.08)) + 'px "Bodoni", "' + (te ? 'Telugu' : 'Hindi') + ' Display"' : px + 'px "Bodoni", "' + (te ? 'Telugu' : 'Hindi') + ' Text"') + ALSO;
  }
  /* one line, centred on cx, made smaller if it is wider than o.max */
  function line(x, s, cx, y, l, px, color, o) {
    o = o || {}; var max = o.max || 960; x.save(); x.textAlign = 'center'; x.fillStyle = color;
    if (l === 'en' && o.kind === 'label') x.letterSpacing = (o.track == null ? 5 : o.track) + 'px';
    x.font = font(l, px, o.kind); while (x.measureText(s).width > max && px > 16) { px -= 1; x.font = font(l, px, o.kind); }
    x.fillText(s, cx + (parseFloat(x.letterSpacing) || 0) / 2, y); x.restore(); return px;
  }
  function wrap(x, s, l, px, kind, max) {
    x.save(); x.font = font(l, px, kind); var fit = function (m) { var rows = [], row = ''; s.split(' ').forEach(function (w) { var t = row ? row + ' ' + w : w; if (x.measureText(t).width > m && row) { rows.push(row); row = w; } else row = t; }); rows.push(row); return rows; };
    var rows = fit(max), n = rows.length, m = max; while (n > 1 && m > max * .5 && fit(m - 20).length === n) m -= 20; /* lines of even length, no lone last word */
    rows = fit(m); x.restore(); return rows;
  }
  /* a parents' line: the Sri and Smt a size smaller, in gold, as on the site's arch card */
  function honoured(x, s, y, l, px) {
    var re = /(Sri|Smt|శ్రీమతి|శ్రీ|श्रीमती|श्री)(?= )/, parts = s.split(re), small = Math.round(px * (l === 'en' ? .78 : .84));
    var f = function (i) { return i % 2 ? (l === 'en' && /[\u0C00-\u0C7F]/.test(parts[i]) ? font('te', Math.round(px * .88), 'head') : font(l, small, 'it')) : font(l, px); }, w = 0; x.save(); x.textAlign = 'left';
    parts.forEach(function (p, i) { x.font = f(i); w += x.measureText(p).width; }); var left = MID - w / 2;
    parts.forEach(function (p, i) { x.font = f(i); x.fillStyle = i % 2 ? C.goldD : C.plum; x.fillText(p, left, i % 2 && l === 'en' && /[\u0C00-\u0C7F]/.test(p) ? y - px * .05 : y); /* శ్రీ hangs below the line: lifted a hair beside English names */ left += x.measureText(p).width; }); x.restore();
  }
  /* a thin gold rule with a diamond in the middle */
  function rule(x, cx, y, half) {
    [-1, 1].forEach(function (d) { var gr = x.createLinearGradient(cx + d * 16, 0, cx + d * half, 0); gr.addColorStop(0, C.rule); gr.addColorStop(1, 'rgba(160,118,46,0)'); x.fillStyle = gr; x.fillRect(d < 0 ? cx - half : cx + 16, y - 1, half - 16, 2); });
    x.save(); x.translate(cx, y); x.rotate(Math.PI / 4); x.fillStyle = C.goldD; x.fillRect(-5, -5, 10, 10); x.restore();
  }
  function page(paper) {
    var c = document.createElement('canvas'); c.width = PW * SS; c.height = PH * SS; var x = c.getContext('2d'); x.scale(SS, SS); x.imageSmoothingQuality = 'high';
    x.fillStyle = '#fbf4e8'; x.fillRect(0, 0, PW, PH); if (IMG[paper]) x.drawImage(IMG[paper], 0, 0, PW, PH);
    return { c: c, x: x, links: [] };
  }
  function art(x, name, cx, top, w) { var i = IMG[name]; if (!i) return 0; var h = w * i.height / i.width; x.drawImage(i, cx - w / 2, top, w, h); return h; }
  function amp(x, cx, mid, h) { var i = IMG['amp-c'], w = i ? h * i.width / i.height : 0; if (i) x.drawImage(i, cx - w / 2, mid - h / 2, w, h); }
  /* "Sridhar & Manasa" in the site's script, with its gold ampersand */
  function names(x, g, y, px) {
    var L = langsOf(g), l = L.length === 1 ? L[0] : 'en', a = couple(g, l), i = IMG['amp-c']; x.save();
    var set = function (s) { x.font = l === 'en' ? '400 ' + s + 'px "Great Vibes"' : font(l, Math.round(s * .66), 'head'); }; set(px);
    while (x.measureText(a[0]).width + x.measureText(a[1]).width + px * 1.3 > 960 && px > 60) set(px -= 4);
    var w1 = x.measureText(a[0]).width, w2 = x.measureText(a[1]).width, ah = px * .52, aw = i ? ah * i.width / i.height : 0, gap = px * .24;
    var left = (PW - (w1 + w2 + aw + gap * 2)) / 2; x.fillStyle = C.plum; x.textAlign = 'left';
    x.fillText(a[0], left, y); if (i) x.drawImage(i, left + w1 + gap, y - ah - px * .02, aw, ah); x.fillText(a[1], left + w1 + aw + gap * 2, y); x.restore();
  }
  /* blocks one under another, the whole stack centred between top and bottom: [gap before, height, draw(top)] */
  function stack(items, top, bottom) {
    var sum = items.reduce(function (n, b, i) { return n + (i ? b[0] : 0) + b[1]; }, 0), room = bottom - top, k = 1;
    var gaps = items.reduce(function (n, b, i) { return n + (i ? b[0] : 0); }, 0);
    if (sum > room) k = Math.max(.4, 1 - (sum - room) / gaps); else k = Math.min(1.3, 1 + (room - sum) / gaps); /* the gaps give a little, both ways */
    var y = top + Math.max(0, (room - (sum - gaps + gaps * k)) / 2);
    items.forEach(function (b, i) { if (i) y += b[0] * k; b[2](y); y += b[1]; });
  }
  function textBlock(x, s, gap, l, px, color, o) { return [gap, px, function (y) { line(x, s, MID, y + px * .82, l, px, color, o); }]; }

  /* the front: the blessing, the painted namam with its leaves, the names, the date, over the lotus pond */
  function cover(g) {
    var p = page('pdf-front'), x = p.x, P = langsOf(g)[0], en = P === 'en', when = T.when[P].split('\u00b7')[0].trim();
    if (touch(g)) line(x, T.blessing.te, MID, 170, 'te', 48, C.goldD, { kind: 'head', max: 940 });
    else line(x, T.blessing[P], MID, 172, P, en ? 25 : 35, C.goldD, { kind: 'label', max: 900 });
    line(x, g.general ? T.families[P] : T[who(g, P).fam ? 'forFamily' : 'forName'][P].replace('{name}', who(g, P).name), MID, 268, P, en ? 48 : 44, C.berry, { kind: en ? 'it' : 'head', max: 940 });
    art(x, 'namam-couple-ivory', MID, 336, 640); /* 640 x 538 */
    var low = touch(g) ? 26 : 0; /* the names once more in Telugu, small under the script ones */
    names(x, g, 1052 - low / 2, 146);
    if (low) line(x, couple(g, 'te').join('  &  '), MID, 1112, 'te', 40, C.goldD, { kind: 'head' });
    rule(x, MID, 1136 + low, 190);
    line(x, when, MID, 1216 + low, P, en ? 48 : 46, C.plum);
    line(x, en ? place(g, P).toUpperCase() : place(g, P), MID, 1280 + low, P, en ? 24 : 35, C.goldD, { kind: 'label', track: 4, max: 700 });
    return p;
  }
  /* inside: who invites whom, under the site's temple arch. Each name and each family once, both families set alike */
  function letter(g) {
    var p = page('pdf-inside'), x = p.x, P = langsOf(g)[0], en = P === 'en', B = [];
    var dear = g.general ? T.dearAll[P] : T[who(g, P).fam ? 'dearFam' : 'dear'][P].replace('{name}', who(g, P).name);
    var order = brideFirst(g) ? ['bride', 'groom'] : ['groom', 'bride'];
    var rows = function (side) { return titled(g, T[side === 'bride' ? 'hostBride' : 'hostGroom'][P].replace(/&amp;/g, '&')).split('<br>'); };
    var add = function (gap, h, draw) { B.push([gap, h, draw]); }, text = function (s, gap, px, color, o, l) { B.push(textBlock(x, s, gap, l || P, px, color, o)); };
    var family = function (side, gap, px) { rows(side).forEach(function (r, i) { add(i ? px * .55 : gap, px, function (y) { honoured(x, r, y + px * .82, P, px); }); }); };
    var name = function (side, gap) {
      if (en) add(gap, 104, function (y) { x.save(); x.font = '400 142px "Great Vibes"'; x.textAlign = 'center'; x.fillStyle = C.plum; x.fillText(T[side].en, MID, y + 98); x.restore(); });
      else add(gap, 92, function (y) { line(x, T[side][P], MID, y + 78, P, 88, C.plum, { kind: 'head' }); });
    };
    var related = function (side) { /* "Daughter of" goes above the parents in English, "గార్ల కుమార్తె" and "की सुपुत्री" below them */
      var rel = T[side === 'bride' ? 'hostDaughter' : 'hostSon'][P];
      if (en) text(rel.toUpperCase(), 32, 22, C.goldD, { kind: 'label', track: 4 });
      family(side, en ? 20 : 30, en ? 37 : 38); if (!en) text(rel, 20, 33, C.goldD);
    };
    var ampersand = function (gap) { add(gap, 46, function (y) { amp(x, MID, y + 23, 46); [-1, 1].forEach(function (d) { var gr = x.createLinearGradient(MID + d * 52, 0, MID + d * 190, 0); gr.addColorStop(0, C.rule); gr.addColorStop(1, 'rgba(160,118,46,0)'); x.fillStyle = gr; x.fillRect(d < 0 ? MID - 190 : MID + 52, y + 22, 138, 2); }); }); };
    art(x, 'temple-gold', MID, 118, 250); /* 250 x 199 */
    if (touch(g)) text(T.wedding.te, 0, 84, C.goldD, { kind: 'head' }, 'te');
    text(dear, touch(g) ? 46 : 0, en ? 48 : 43, C.berry, { kind: en ? 'it' : 'head', max: 920 });
    var both = g.host === 'both';
    if (g.host) family(order[0], 42, en ? 44 : 43);
    if (both) { text(T.hostAnd[P], 24, en ? 32 : 31, C.goldD, { kind: en ? 'it' : '' }); family(order[1], 24, en ? 44 : 43); } /* both families invite, each set alike */
    var ask = both ? T.hostInviteBoth[P] : g.host ? T[order[0] === 'bride' ? 'hostInviteBride' : 'hostInviteGroom'][P] : S.ask[P], apx = 38;
    wrap(x, ask, P, apx, en ? 'it' : '', g.host ? 860 : 900).forEach(function (r, i) { text(r, i ? 24 : g.host ? 30 : 36, apx, C.muted, { kind: en ? 'it' : '' }); });
    name(order[0], 44); if (!g.host) related(order[0]);
    ampersand(38);
    name(order[1], en ? 22 : 28); if (!both) related(order[1]);
    add(48, 10, function (y) { rule(x, MID, y + 5, 170); });
    text(T.when[P].split('\u00b7')[0].trim(), 40, en ? 46 : 44, C.plum);
    text(en ? place(g, P).toUpperCase() : place(g, P), 24, en ? 24 : 35, C.goldD, { kind: 'label', track: 4 });
    stack(B, 362, 1642);
    return p;
  }

  /* a rounded button that is a real link in the PDF */
  function button(p, label, l, cy, url, solid) {
    var x = p.x, w = solid ? 760 : 660, h = solid ? 96 : 80, left = MID - w / 2, top = cy - h / 2;
    x.save(); x.beginPath(); if (x.roundRect) x.roundRect(left, top, w, h, h / 2); else x.rect(left, top, w, h);
    if (solid) { x.fillStyle = C.berry; x.fill(); } else { x.strokeStyle = C.berry; x.lineWidth = 2; x.stroke(); }
    x.restore();
    line(x, label, MID, cy + 11, l, solid ? 34 : 30, solid ? '#fff6ea' : C.berry, { max: w - 70 });
    p.links.push({ url: url, box: [left, top, w, h] });
  }
  /* invited to one event only: its picture large, the words under it */
  function one(p, g, d) {
    var x = p.x, P = langsOf(g)[0], en = P === 'en', e = d.evs[0], v = venueOf(g, e);
    line(x, dayName(d.date, P, true), MID, 400, P, 44, C.goldD);
    var i = IMG['v-' + e.id]; if (i) { var h = Math.min(600, 860 * i.height / i.width), w = h * i.width / i.height; x.drawImage(i, MID - w / 2, 480 + (600 - h) / 2, w, h); }
    line(x, T[e.id][P], MID, 1200, P, en ? 84 : 76, EVC[e.id], { kind: en ? 'it' : 'head' });
    line(x, eventWhen(e, P), MID, 1280, P, 38, C.muted);
    line(x, v[P], MID, 1346, P, 38, C.ink);
    if (v.map) p.links.push({ url: v.map, box: [MID - 400, 1306, 800, 56] });
  }
  function celebrations(g) {
    var p = page('pdf-plain'), x = p.x, L = langsOf(g), P = L[0], en = P === 'en', two = L.length > 1;
    if (touch(g)) line(x, T.joinUs.te, MID, 184, 'te', 78, C.goldD, { kind: 'head' });
    else line(x, T.joinUs[P], MID, 184, P, en ? 70 : 60, C.plum, { kind: en ? 'it' : 'head' });
    if (two) line(x, T.joinUs.en.toUpperCase(), MID, 234, 'en', 20, C.goldD, { kind: 'label', track: 6 });
    rule(x, MID, two ? 274 : 238, 200);
    var D = days(g), n = eventsOf(g).length, map = atTivoli(g), top = two ? 296 : 262, bottom = map ? 1516 : 1640;
    var row = n > 3 ? 250 : n === 3 ? 300 : 370, head = 104, y = top + Math.max(0, (bottom - top - D.length * head - n * row) / 2);
    if (n === 1) one(p, g, D[0]);
    else D.forEach(function (d) {
      line(x, dayName(d.date, P, true), MID, y + 70, P, 38, C.goldD); y += head;
      d.evs.forEach(function (e) {
        var img = IMG['v-' + e.id], flip = (W.events.indexOf(e) % 2) === 1, mid = y + row / 2, v = venueOf(g, e), tx = flip ? 360 : 880;
        if (img) { var ih = row - 32, iw = ih * img.width / img.height; if (iw > 400) { iw = 400; ih = iw * img.height / img.width; } x.drawImage(img, (flip ? 865 : 375) - iw / 2, mid - ih / 2, iw, ih); }
        line(x, T[e.id][P], tx, mid - (two ? 44 : 28), P, en ? 58 : 50, EVC[e.id], { kind: en ? 'it' : 'head', max: 500 });
        if (two) line(x, T[e.id].en.toUpperCase(), tx, mid - 6, 'en', 20, C.muted, { kind: 'label', track: 4 });
        line(x, eventWhen(e, P), tx, mid + (two ? 42 : 26), P, 34, C.ink, { max: 520 });
        line(x, v[P], tx, mid + (two ? 92 : 76), P, 32, C.muted, { max: 520 });
        if (v.map) p.links.push({ url: v.map, box: [tx - 250, mid + (two ? 56 : 42), 500, 44] });
        y += row;
      });
    });
    if (map) button(p, T.directions[P] + '  \u00b7  ' + W.venues.tivoli[P].split(',')[0], P, 1588, W.venues.tivoli.map, false);
    return p;
  }
  /* the back: the painting of the two of us, the thank-you, and the way in to the website */
  function back(g, link) {
    var p = page('pdf-plain'), x = p.x, P = langsOf(g)[0], en = P === 'en';
    var i = IMG.together, t = document.createElement('canvas'), tx = t.getContext('2d'), w = 1040, h = i ? Math.round(w * i.height / i.width) : 0; /* 1040 x 769, its foot fading into the paper */
    if (i) {
      t.width = w * SS; t.height = h * SS; tx.imageSmoothingQuality = 'high'; tx.drawImage(i, 0, 0, t.width, t.height);
      var fade = tx.createLinearGradient(0, t.height * .84, 0, t.height); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000'); tx.globalCompositeOperation = 'destination-out'; tx.fillStyle = fade; tx.fillRect(0, 0, t.width, t.height);
      x.drawImage(t, MID - w / 2, 200, w, h);
    }
    if (touch(g)) line(x, T.presence.te, MID, 1104, 'te', 66, C.plum, { kind: 'head', max: 980 });
    else line(x, T.presence[P], MID, 1102, P, en ? 54 : 48, C.plum, { kind: en ? 'it' : 'head', max: 980 });
    rule(x, MID, 1164, 190);
    if (touch(g)) line(x, T.withLove.te, MID, 1244, 'te', 42, C.goldD, { max: 900 });
    else line(x, T.withLove[P], MID, 1242, P, 38, C.goldD, { max: 900 });
    button(p, (g.general ? S.openAll : S.open)[P], P, 1440, link, true);
    line(x, link.replace(/^https?:\/\//, '').replace(/\?lang=.*$|&[nmfl]=[^&]*/g, ''), MID, 1532, 'en', 24, C.muted, { kind: 'label', track: .5 });
    p.links.push({ url: link, box: [200, 1506, 840, 38] });
    return p;
  }

  /* ---- the smallest PDF that holds one picture a page and its links ---- */
  function bytes(s) { return new TextEncoder().encode(s); }
  function jpeg(c) { var b = atob(c.toDataURL('image/jpeg', .88).split(',')[1]), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function makePdf(pages, name) {
    var parts = [], len = 0, at = [], n = 2, kids = [], objs = [];
    function put(x) { var b = typeof x === 'string' ? bytes(x) : x; parts.push(b); len += b.length; }
    function obj(id, body, stream) { objs[id] = { body: body, stream: stream }; }
    var k = 420 / PW, H = PH * k, f = function (v) { return v.toFixed(2); };
    pages.forEach(function (p) {
      var id = ++n, content = ++n, img = ++n, annots = [];
      var draw = 'q 420 0 0 ' + f(H) + ' 0 0 cm /I Do Q';
      var data = jpeg(p.c);
      obj(img, '<< /Type /XObject /Subtype /Image /Width ' + p.c.width + ' /Height ' + p.c.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + data.length + ' >>', data);
      obj(content, '<< /Length ' + draw.length + ' >>', bytes(draw));
      p.links.forEach(function (l) {
        var a = ++n, b = l.box, url = l.url.replace(/[^\x21-\x7e]+/g, encodeURIComponent).replace(/[()\\]/g, '\\$&');
        obj(a, '<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [' + f(b[0] * k) + ' ' + f(H - (b[1] + b[3]) * k) + ' ' + f((b[0] + b[2]) * k) + ' ' + f(H - b[1] * k) + '] /A << /S /URI /URI (' + url + ') >> >>');
        annots.push(a + ' 0 R');
      });
      obj(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 ' + f(H) + '] /Resources << /XObject << /I ' + img + ' 0 R >> >> /Contents ' + content + ' 0 R /Annots [' + annots.join(' ') + '] >>');
      kids.push(id + ' 0 R');
    });
    /* the title a PDF reader shows on its bar, the same words as the file's name */
    var info = ++n, hex = 'FEFF'; for (var c = 0; c < name.length; c++) hex += ('000' + name.charCodeAt(c).toString(16)).slice(-4).toUpperCase();
    obj(info, '<< /Title <' + hex + '> >>');
    obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>'); obj(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + kids.join(' ') + '] >>');
    put('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
    for (var i = 1; i <= n; i++) {
      at[i] = len; put(i + ' 0 obj\n' + objs[i].body + '\n');
      if (objs[i].stream) { put('stream\n'); put(objs[i].stream); put('\nendstream\n'); }
      put('endobj\n');
    }
    var xref = len; put('xref\n0 ' + (n + 1) + '\n0000000000 65535 f \n');
    for (i = 1; i <= n; i++) put(('000000000' + at[i]).slice(-10) + ' 00000 n \n');
    put('trailer\n<< /Size ' + (n + 1) + ' /Root 1 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function pages(g, link) { return ready(g).then(function () { return [cover(g), letter(g), celebrations(g), back(g, link)]; }); }

  window.Share = { message: message, who: who, pages: pages, pdf: function (g, link) { return pages(g, link).then(function (p) { return makePdf(p, title(g)); }); }, title: title, brideFirst: brideFirst, picture: picture, langsOf: langsOf, touch: touch };
})();
