/* A made-up "Our_Wedding" sheet in memory, with backend/Code.gs (the real sheet script) running against it. Shared by tests/create.js and tests/flows.js.
   Nothing here can reach the real sheet. The passphrase is 'test' until setKey() changes it. */
const vm = require('vm');
const HEAD = days => ['Guest / Family Name', 'Name in Telugu / Hindi', '& Family', 'Invite Language', 'Group', 'Phone', 'Total Pax', 'Engagement', 'Home Functions', ...days, 'Invite Sent', 'Opened', 'RSVP', 'Replied', 'Coming (pax)', 'Haldi', 'Puja', 'Sangeet', 'Wedding', 'Wants to Help', 'Message To', 'Message', 'Maybe Because', 'Invite Link', 'Invite Code', 'Added By', 'Notes'];
const TABS = { 'Guests - Sridhar': HEAD(['Wedding Day 1', 'Sat Evening', 'Wedding Day 2']), 'Guests - Manasa': HEAD(['20th Evening', '21st Morning Breakfast', '21st Afternoon Lunch']) };

function makeSheet(name, head, room) {
  const rows = [['Guest List'], [], head.slice()], there = ['Test Old'];
  rows.push([...there]); for (let i = 0; i < room; i++) rows.push([]); if (room) rows.push(['Test Last']);
  const max = 1000, blank = v => v === undefined || v === '';
  const at = (r, c) => (rows[r - 1] || [])[c - 1] === undefined ? '' : rows[r - 1][c - 1];
  const put = (r, c, v) => { if (r > max) throw new Error('out of bounds'); while (rows.length < r) rows.push([]); rows[r - 1][c - 1] = v; };
  return {
    rows, getName: () => name, getMaxRows: () => max, getLastColumn: () => head.length,
    insertColumnAfter: c => { rows.forEach(r => { if (r.length > c) r.splice(c, 0, undefined); }); head.splice(c, 0, ''); },
    getLastRow: () => { for (let r = rows.length; r; r--) if (rows[r - 1].some(v => !blank(v))) return r; return 0; },
    appendRow: a => rows.push(a.slice()),
    getDataRange: () => ({ getValues: () => Array.from({ length: rows.length }, (_, i) => Array.from({ length: rows[0].length }, (_, j) => at(i + 1, j + 1))) }),
    getRange: (r, c, nr = 1, nc = 1) => { const grid = f => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => f(r + i, c + j)));
      return { getValues: () => grid(at), getFormulas: () => grid(() => ''), setValue(v) { put(r, c, v); return this; }, setFormula: v => put(r, c, v), clearContent() { grid((y, x) => put(y, x, '')); return this; }, setNote() { return this; }, setDataValidation() { return this; } }; }
  };
}
function script(code, room) {
  let key = 'test';
  const sheets = {}; for (const n in TABS) sheets[n] = makeSheet(n, TABS[n], room);
  sheets['Website RSVPs'] = makeSheet('Website RSVPs', [], 0);
  const rule = { requireValueInList: () => rule, build: () => rule };
  const ctx = {
    Logger: { log() {} },
    SpreadsheetApp: { flush() {}, getActiveSpreadsheet:() => ({ getSheetByName: n => sheets[n] || null }), newDataValidation: () => rule },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => k === 'ADMIN_KEY' ? key : null }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: {}, createTextOutput: s => ({ setMimeType: () => s }) }, Utilities: { sleep() {} }
  };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  return { sheets, setKey: k => { key = k; }, setup: () => ctx.setup(), post: body => ctx.doPost({ postData: { contents: body } }), guest: id => JSON.parse(ctx.doGet({ parameter: { action: 'guest', id } })),
    /* every named row the test made, as name -> the row's cells by header */
    made: () => Object.keys(TABS).flatMap(n => sheets[n].rows.slice(3).filter(r => r[0] && !/^Test (Old|Last)$/.test(r[0])).map(r => ({ tab: n, ...Object.fromEntries(TABS[n].map((h, i) => [h, r[i] === undefined ? '' : r[i]])) }))) };
}

module.exports = { HEAD, TABS, makeSheet, script };
