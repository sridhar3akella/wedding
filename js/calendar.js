/* The calendar file behind the 'Add to calendar' buttons. js/invite.js chooses which events. Split out of js/invite.js, 2027-01-02. */
(function () {
  'use strict';
  var T = window.T;
  function icsTime(d) { return d.toISOString().replace(/[-:]|\.\d{3}/g, ''); } /* 20270221T051200Z */
  /* evs = the events to put in one file. o = { stamp, venueOf(ev), names: [first, second], whole: 'every date' button } */
  function save(evs, o) {
    var vevent = function (ev) {
      var v = o.venueOf(ev), d = ev.date.replace(/-/g, '');
      var at = function (t) { return new Date(ev.date + 'T' + t + ':00+05:30'); }, utc = function (t) { return icsTime(at(t)); }; /* in UTC, so every calendar places it right */
      var hourOn = function () { return icsTime(new Date(+at(ev.time) + 3600e3)); }; /* no end time set: an hour, not an event of no length */
      var when = ev.time
        ? 'DTSTART:' + utc(ev.time) + '\r\nDTEND:' + (ev.end ? utc(ev.end) : hourOn())
        : 'DTSTART;VALUE=DATE:' + d + '\r\nDTEND;VALUE=DATE:' + String(+d + 1);
      return ['BEGIN:VEVENT', 'UID:' + ev.id + '-2027@manasa-sridhar', 'DTSTAMP:' + o.stamp, when,
        'SUMMARY:' + T[ev.id].en + ' · ' + o.names.join(' & '), 'LOCATION:' + v.en.replace(/,/g, '\\,'), 'DESCRIPTION:' + location.href + (v.map ? '\\n' + v.map : ''), 'END:VEVENT'].join('\r\n');
    };
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//manasa-sridhar//invite//EN'].concat(evs.map(vevent), ['END:VCALENDAR']).join('\r\n') + '\r\n';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); /* a name to read, as for the invites (Sridhar, 2026-12-28): "Haldi at Manasa & Sridhar's Wedding.ics" */
    a.download = (o.whole || evs[0].id === 'wedding' ? '' : T[evs[0].id].en + ' at ') + o.names.join(' & ') + "'s Wedding.ics";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  window.Calendar = { save: save, time: icsTime };
})();
