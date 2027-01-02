/* Reading what is typed in "Add many": one guest a line. Nothing here touches the page or the sheet. Split out of js/create.js, 2027-01-02. */
(function () {
  'use strict';
  /* a name that already says family is not given "& family" as well */
  function saysFamily(s) { return /family|కుటుంబ|परिवार/i.test(s); }
  /* a line is a name, then anything else about them: a WhatsApp number (before or after the name), their name in Telugu or Hindi, how many people (split by | , or a tab) */
  var PHONE = /(?:\+\s?\d{1,3}|\(?\d{2,})\)?(?:[\s().-]{0,2}\d+)*/g;
  /* 2026-12-31 (Sridhar: every bug fixed): "Ravi 4 98480 12345" is four people and a number, not "Ravi 4", and "Ravi 12 98480 12345" must never become one long wrong number.
     A count is read only beside a whole Indian mobile, written the usual ways. Where the small number could as well be a country code (1 917…, 44 7911…), the line is handed back to be asked about, never guessed */
  var MOBILE = '(?:(?:\\+\\s?91|0091|91|0)[\\s-]*)?[6-9](?:\\d{9}|\\d{4}[\\s-]\\d{5}|\\d{2}[\\s-]\\d{3}[\\s-]\\d{4}|\\d{3}[\\s-]\\d{6}|\\d{3}[\\s-]\\d{3}[\\s-]\\d{3})';
  var BEFORE = new RegExp('(^|\\s)(\\(\\d{1,2}\\)|\\d{1,2})\\s+(?=(' + MOBILE + ')(?!\\d))'), AFTER = new RegExp('((?:^|\\s)' + MOBILE + ')\\s+(\\(\\d{1,2}\\)|\\d{1,2})(?![\\d)])(?!\\s+[\\d+(])');
  function takeCount(part) {
    var out = { part: part, count: 0, ask: false }, m = BEFORE.exec(part);
    if (m && !/(?:^|\s)(?:flat|no\.?|sector|block|phase|plot|room|house|door|road|street|lane)\s*$/i.test(part.slice(0, m.index))) {
      var n = +m[2].replace(/\D/g, ''), sure = m[2].charAt(0) === '(' || /^(\+|00|91|0)/.test(m[3]) && m[3].replace(/\D/g, '').length > 10;
      if (m[2] === '00' || m[2] === '91') return out; /* the number's own start */
      if (m[2] === '0') { out.part = part.slice(0, m.index) + m[1] + part.slice(m.index + m[0].length); return out; } /* the 0 dialled before a mobile, typed apart */
      if (n >= 1 && n <= 30 && (sure || [1, 7, 20, 27, 30].indexOf(n) < 0)) { out.count = n; out.part = part.slice(0, m.index) + m[1] + part.slice(m.index + m[0].length); }
      else if (!sure) out.ask = true;
      return out;
    }
    m = AFTER.exec(part);
    if (m) { var k = +m[2].replace(/\D/g, ''); if (k >= 1 && k <= 30) { out.count = k; out.part = part.slice(0, m.index) + m[1] + part.slice(m.index + m[0].length); } else out.ask = true; return out; }
    /* 1 202 555 0123, 7 495 123 4567: a country code typed without its +, which would be read as an Indian number */
    if (/(?:^|\s)[17]\s+\d{3}[\s-]\d{3}[\s-]\d{4}(?!\d)/.test(part)) out.ask = true;
    return out;
  }
  function parseLine(line, base) {
    /* a number copied from Contacts or WhatsApp carries invisible direction marks and odd hyphens; a pasted list carries its bullets and numbering */
    line = line.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/[\u2010-\u2012]/g, '-').trim().replace(/^(?:\d{1,3}[.)](?!\d)|[-•*▪●])\s*/, '');
    var phone = '', max = base.max, words = [], ask = false, whole = line;
    line.split(/\s*[|,;\t]\s*|(?:(?<=\d)|(?<=\d ))\/\s*(?=[\d+(])/).forEach(function (part) {
      var c = takeCount(part.trim()); part = c.part; if (c.count) max = c.count; if (c.ask) ask = true;
      var rest = part.replace(PHONE, function (run) {
        var n = run.replace(/\D/g, '').length; if (n < 10) return run;
        if (!phone) phone = n > 15 ? run.replace(/\D/g, '').slice(0, 10) : run;
        return ' ';
      });
      if (rest !== part) rest = rest.replace(/\(\s*\)/g, ' ').replace(/(?:^|\s)(?:ph|phone|mob|mobile|whatsapp)\b[.:]?\s*$/i, '').replace(/^[\s:/–-]+|[\s:/(–-]+$/g, '');
      rest = rest.replace(/\s+/g, ' ').trim();
      if (/^\d{1,2}$/.test(rest)) max = Math.min(30, +rest) || base.max;
      else if (rest) words.push(rest);
    });
    var name = words.shift() || '', native = '';
    words.forEach(function (x) { if (!native && /[\u0900-\u097F\u0C00-\u0C7F]/.test(x)) native = x; else name += ', ' + x; /* nothing typed is dropped unseen */ });
    if (!name) return null;
    return { name: name, native: native, phone: phone.replace(/[^\d+]/g, '').replace(/^00/, '+'), max: max, lang: base.lang, side: base.side, events: base.events, group: base.group,
      family: base.family && !saysFamily(name + ' ' + native), ask: ask ? whole : '' };
  }
  window.Lines = { parse: parseLine, saysFamily: saysFamily };
})();
