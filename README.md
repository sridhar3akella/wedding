# Manasa & Sridhar · wedding invitation

A personal, multilingual (Telugu, Hindi, English) wedding invitation with RSVPs.
Static site on GitHub Pages; guests and RSVPs live in a Google Sheet.

- After any change in `css/` or `js/`: `npm run build` (packs them into the `.min` files the pages load)
- `index.html`, `css/style.css`, `js/invite.js`: the invitation guests see (`?g=<guest id>`). Beside it: `js/keepsake.js` (Registry, Photos, Us), `js/petals.js`, `js/calendar.js`, `js/rings.js` (the rings into the creator), `js/dom.js` (helpers shared with the creator). The order they load in is in `tools/build.js`
- `js/config.js`: dates, times, venues, backend URLs (staging and live)
- `js/i18n.js`: every line of text in English, Telugu and Hindi
- `create/`, `js/create.js` (with `js/card.js`: the invite picture and sticker; `js/lines.js`: reading "Add many"; `js/share.js`: message and PDF), `css/create.css`: the invite creator for Manasa and Sridhar (passphrase-locked): add or edit guests, groups, sent tracking, WhatsApp image/video/sticker, RSVP list
- `assets/art/`: the paintings and the clip of the two of them
- `backend/Code.gs`: the Google Apps Script behind the Sheet; `backend/SETUP.md` explains the one-time setup
- `fonts/`: Bodoni Moda, Great Vibes, Jost and the Telugu and Hindi faces (SIL Open Font License, fonts/LICENSES.txt)

Demo invites (no backend set): `?g=demo`, `?g=telugu`, `?g=hindi`, `?g=english`.
