/* Wedding site configuration: one place to change dates, times, venues and the backend URL. */
window.WED = {
  /* The invite's public address: every guest link in the creator, the WhatsApp message and the PDF use it. Change it here when the site gets its own domain
     (the link-preview picture tags at the top of index.html, and SITE_URL in tools/make-previews.js, carry the address too). */
  site: 'https://sridhar3akella.github.io/wedding/',

  /* Google Apps Script web-app URLs. Empty = demo mode (sample guests, RSVPs kept in this browser). */
  api: {
    staging: 'https://script.google.com/macros/s/AKfycbyD4RJJcVluIMaem2GwuccTS45BQ8ibYNTDNWpqBhPScPsy0C2GeBSPYz0fUZnIt_HA/exec',
    live: 'https://script.google.com/macros/s/AKfycbyD4RJJcVluIMaem2GwuccTS45BQ8ibYNTDNWpqBhPScPsy0C2GeBSPYz0fUZnIt_HA/exec'
  },
  /* which backend to use, decided by the address the site is opened on */
  env: /github\.io$/.test(location.hostname) || /^(localhost|127\.)/.test(location.hostname) ? 'staging' : 'live',

  /* 2026-12-23, evening: LIVE ON PHONES (Sridhar). every screen gets it; js/invite.js picks 3d (full size) or 3d-light (slow lines).
     A better film takes over by changing the names below. ?intro=3d and ?intro=3d-light still force one and show the grey timing note. Now version 17 (git history has the older ones; same first frame as version 8, whose posters it keeps) in a tall 9:19.5 cut, so the card's border is not cropped on tall iPhones.
     short = the 9:16 cut of the same film, used when the visible screen is wider than 1:2 (iPhone Safari with its bars showing), so the card's top and bottom border show too.
     wide = the same film made for laptops (its own camera, 16:9), used whenever the window is wider than it is tall.
     card = [top of the gold frame, top of the wax seal, bottom of the seal] in video pixels: the symbols and the hanging invite are placed from these.
     paper = clean paper without the lotuses, cut from the film's first frame, and the height it sits at in the 1080-wide film's pixels: it lies behind the invitation's words (wide: then its left edge and width, in the 1920-wide film's pixels). A new film needs new cut-outs. */
  trialFilm: {
    '3d': { src: 'assets/intro/trial-3d-v20-1080.mp4', paper: ['assets/art/paper-tall.webp', 1360], poster: 'assets/intro/trial-3d-v8.webp', card: [57, 972, 1370], w: 1080, h: 2340, x: 540, y: 1170, door: 200, stop: null, mb: 14.3,
      wide: { src: 'assets/intro/trial-3d-v20-wide-1080.mp4', paper: ['assets/art/paper-wide.webp', 640, 560, 800], poster: 'assets/intro/trial-3d-wide.webp', card: [87, 430, 653], w: 1920, h: 1080, x: 960, y: 540, door: 200, stop: null, mb: 13.3 },
      short: { src: 'assets/intro/trial-3d-v20-916-1080.mp4', paper: ['assets/art/paper-short.webp', 1150], poster: 'assets/intro/trial-3d-v8-916.webp', card: [60, 761, 1157], w: 1080, h: 1920, x: 540, y: 960, door: 200, stop: null, mb: 13.4 } },
    '3d-light': { src: 'assets/intro/trial-3d-v20-720.mp4', paper: ['assets/art/paper-tall.webp', 1360], poster: 'assets/intro/trial-3d-v8.webp', card: [38, 648, 913], w: 720, h: 1560, x: 360, y: 780, door: 133, stop: null, mb: 6.6,
      wide: { src: 'assets/intro/trial-3d-v20-wide-720.mp4', paper: ['assets/art/paper-wide.webp', 640, 560, 800], poster: 'assets/intro/trial-3d-wide.webp', card: [58, 287, 435], w: 1280, h: 720, x: 640, y: 360, door: 133, stop: null, mb: 6.1 },
      short: { src: 'assets/intro/trial-3d-v20-916-720.mp4', paper: ['assets/art/paper-short.webp', 1150], poster: 'assets/intro/trial-3d-v8-916.webp', card: [40, 507, 771], w: 720, h: 1280, x: 360, y: 640, door: 133, stop: null, mb: 6.3 } },
    /* very slow lines: 540 wide. The page picks the size by itself (loadFilm() in js/invite.js) */
    '3d-mini': { src: 'assets/intro/trial-3d-v20-540.mp4', w: 540, h: 1170, mb: 2.3, wide: { src: 'assets/intro/trial-3d-v20-wide-540.mp4', w: 960, h: 540, mb: 2.2 }, short: { src: 'assets/intro/trial-3d-v20-916-540.mp4', w: 540, h: 960, mb: 2.3 } }
    /* 2027-01-02: film version 20 (version 19 left a dark patch round the lake; now only the lamps change). Version 19 was (Sridhar: less haze, softer Charminar shadow, the glide 10% slower). 0.1 s longer than 18: the fastest part of the lake-to-garden glide is slower, and the song starts that much later (LATE in js/music.js). Made from the version 18 films with no new 3D render (v19.py in the film's source). */
    /* 2026-12-26: film version 18 (Sridhar: "one final rendering"): windows and roofs on the houses round Tivoli Gardens, Charminar's roof court, tidier high-rises, and 60 pictures a second in the two large sizes (30 in the small one). Same length and timing as version 17. */
    /* 2026-12-24: film version 17 came before (Sridhar: Charminar starts at the same size and ends 5% smaller; its base is warm stone, not white), on laptops too.
       Older films: git history, and their masters are kept with the film's source. */
  },

  /* 2026-12-25 (Sridhar): the lotus arrow on the film. A tap plays these doves over whatever the film is showing (fly() in js/invite.js). They are the film's own doves and silk, with no names on them, so every film shares them.
     Each picture is two halves, colours and how solid they are: side by side, or one above the other (wide). light = for the smaller films. Made by skip.py in the film's source. */
  doves: {
    tall: { src: 'assets/intro/trial-3d-doves-v17-tall-810.mp4', light: 'assets/intro/trial-3d-doves-v17-tall-540.mp4' },
    wide: { src: 'assets/intro/trial-3d-doves-v17-wide-900.mp4', light: 'assets/intro/trial-3d-doves-v17-wide-540.mp4', wide: true }
  },

  /* 2026-12-25 (Sridhar: her name first everywhere on her parents' side): guests of Manasa's parents (?from=manasa) get the same film with "Manasa & Sridhar" on the wax seal.
     Each pair = a piece of a file name above and what replaces it. A new film needs its Manasa-first cut too (only the seal's face is rendered again; see the film's source notes). */
  herFilm: [['-v20-', '-v20m-'], ['trial-3d-v8', 'trial-3d-v8m'], ['trial-3d-wide.webp', 'trial-3d-widem.webp']],

  /* 2026-12-28 (Sridhar: "Do 2"): the invite opens without internet after a first visit (sw.js). false = switched off for everyone: npm run build, push, and each phone drops its kept copy on its next visit with signal. */
  offline: true,

  /* 2026-12-22: the wedding registry. Paste the registry link (Hazlnut) between the quotes and the "View our registry" button appears. Empty = the card says it is coming soon, with no button. */
  /* 2026-12-23: use the guest /wishlist/ link, never the /hostpage/ one (that one sends visitors to a login page) */
  registry: 'https://hazlnut.in/wishlist/Manasa-sridhar-21022027',

  /* which card the last section opens on, and so sits first: 'ours' (the Us photographs, Sridhar 2026-12-25), 'registry' or 'photos' (guests' uploads, once the celebrations start). */
  keepFirst: 'ours',

  /* guests add event photos here: swap this one URL (e.g. for a Google Photos shared album later). Empty = the Photos card and the slider are hidden. */
  photos: 'https://drive.google.com/drive/folders/11xM8xSYfJVHdqwp6IFBXcC0Fvbf2yInp',

  /* 2026-12-21 jackpot #12: the engagement strip. 3-4 photos only (no how-we-met, no proposal). src = path of a photo (portrait or square, ~1200px wide webp/jpg). Empty src = a quiet 'photo coming soon' frame. */
  story: [{ src: '', alt: 'Sridhar and Manasa at their engagement' }, { src: '', alt: 'The exchange of rings' }, { src: '', alt: 'With family at the engagement' }, { src: '', alt: 'Manasa and Sridhar, engaged' }],

  muhurtham: '2027-02-21T10:42:00+05:30', /* countdown target: the muhurtham */

  venues: {
    tivoli: { en: 'Tivoli Gardens, Secunderabad', te: 'టివోలి గార్డెన్స్, సికింద్రాబాద్', hi: 'टिवोली गार्डन्स, सिकंदराबाद',
              map: 'https://maps.app.goo.gl/ioZYVwXA5nNLcvSe8?g_st=ic' },
    bride:  { en: "Manasa's family home", te: 'మానస గారి ఇంటి వద్ద', hi: 'मानसा के घर पर', map: '' },
    homes:  { en: 'At our family homes', te: 'మా ఇళ్ల వద్ద', hi: 'हमारे घरों पर', map: '' },
    groom:  { en: "Sridhar's family home", te: 'శ్రీధర్ గారి ఇంటి వద్ద', hi: 'श्रीधर के घर पर', map: '' }
  },

  /* order here is the order on the invite. time: 'HH:MM' (24h) or null while not fixed */
  /* venue 'home' = at each family's own home: not on the joint invite from both families, whose guests are asked to what the two families hold together */
  events: [
    { id: 'haldi',   date: '2027-02-20', time: '05:45', end: null, venue: 'home',   icon: 'haldi',   part: 'morning' },
    { id: 'puja',    date: '2027-02-20', time: '17:00', end: null, venue: 'tivoli', icon: 'puja',    part: 'evening' },
    { id: 'sangeet', date: '2027-02-20', time: '19:30', end: null, venue: 'tivoli', icon: 'sangeet', part: 'night' },
    { id: 'wedding', date: '2027-02-21', time: '10:42', end: null, venue: 'tivoli', icon: 'wedding', part: 'morning' }
  ],

  /* demo guests, used only when no backend URL is set */
  demo: {
    demo:  { name: 'Ravi garu & family', native: 'రవి', lang: 'te-en', side: 'groom', events: ['haldi', 'puja', 'sangeet', 'wedding'], max: 4 },
    telugu: { name: 'Lakshmi aunty', native: 'లక్ష్మి', lang: 'te', side: 'bride', events: ['wedding'], max: 2 },
    hindi: { name: 'Arjun & Priya', native: 'अर्जुन और प्रिया', lang: 'hi-en', side: 'groom', events: ['sangeet', 'wedding'], max: 2 },
    english: { name: 'Sam', native: '', lang: 'en', side: 'bride', events: ['puja', 'sangeet', 'wedding'], max: 1 }
  }
};
/* TEST LINK ONLY (2026-12-31, a friend of Sridhar's: "incredible, but slightly overstimulating"): ?slow=5 plays the film and its song 5% slower; without that word nothing changes.
   pace = how fast it all runs. rate = the speed the video itself is played at: 0.95 is the preview (today's film, played slower); 1 once the test has its own film files. The song is its own file (rubberband, same pitch). */
window.WED.pace = window.WED.rate = /[?&]slow=5\b/.test(location.search) ? 0.95 : 1;
