/* Wedding site configuration: one place to change dates, times, venues and the backend URL. */
window.WED = {
  /* Google Apps Script web-app URLs. Empty = demo mode (sample guests, RSVPs kept in this browser). */
  api: {
    staging: 'https://script.google.com/macros/s/AKfycbyD4RJJcVluIMaem2GwuccTS45BQ8ibYNTDNWpqBhPScPsy0C2GeBSPYz0fUZnIt_HA/exec',
    live: 'https://script.google.com/macros/s/AKfycbyD4RJJcVluIMaem2GwuccTS45BQ8ibYNTDNWpqBhPScPsy0C2GeBSPYz0fUZnIt_HA/exec'
  },
  /* which backend to use, decided by the address the site is opened on */
  env: /github\.io$/.test(location.hostname) || /^(localhost|127\.)/.test(location.hostname) ? 'staging' : 'live',

  /* 2026-12-25 (Sridhar's dad: the invite reads as made for the young): the parents' version, an extra page for chosen guests. OFF until that page is written.
     On: the creator shows the "Parents' version" tick, a guest ticked there (or anyone opening ?for=parents) sees whatever in index.html carries data-parents-only.
     Before turning it on, redeploy backend/Code.gs (backend/SETUP.md), or the tick is not saved. */
  parentsPage: false,

  /* 2026-12-17: the ONE entry film (plays once after the tap, holds on its last frame = the hero). To swap in a new clip: replace the file (keep the name, or change src),
     replace its poster (first frame), and set w/h = video size, x/y = the centre between the door handles in video pixels (where the ribbon sits), door = half the doors' width.
     stop = seconds to hold at (null = the film's last frame). Placeholders for now: Sridhar's earlier 1080p doors clips, native size, no crop. */
  entry: {
    tall: { src: 'assets/intro/entry-globe.mp4', poster: 'assets/intro/entry-globe.jpg', w: 1080, h: 1850, x: 540, y: 925, door: 200, stop: null } /* 2026-12-21: Sridhar's snow-globe curtain film (1080x1920, Veo mark cropped off the bottom, audio stripped) */,
    wide: { src: 'assets/intro/entry-globe.mp4', poster: 'assets/intro/entry-globe.jpg', w: 1080, h: 1850, x: 540, y: 925, door: 200, stop: null, mode: 'contain' } /* laptops: the same portrait film, whole frame, centred on its own berry background */
  },

  /* 2026-12-23, evening: LIVE ON PHONES (Sridhar). index.html's head decides who gets it (and how to go back to W.entry); js/invite.js picks 3d (full size) or 3d-light (slow lines).
     A better film takes over by changing the names below. ?intro=3d and ?intro=3d-light still force one and show the grey timing note. Now version 17 (git history has the older ones; same first frame as version 8, whose posters it keeps) in a tall 9:19.5 cut, so the card's border is not cropped on tall iPhones.
     short = the 9:16 cut of the same film, used when the visible screen is wider than 1:2 (iPhone Safari with its bars showing), so the card's top and bottom border show too.
     wide = the same film made for laptops (its own camera, 16:9), used whenever the window is wider than it is tall.
     card = [top of the gold frame, top of the wax seal, bottom of the seal] in video pixels: the symbols and the hanging invite are placed from these.
     paper = clean paper without the lotuses, cut from the film's first frame, and the height it sits at in the 1080-wide film's pixels: it lies behind the invitation's words (wide: then its left edge and width, in the 1920-wide film's pixels). A new film needs new cut-outs. */
  trialFilm: {
    '3d': { src: 'assets/intro/trial-3d-v17-1080.mp4', paper: ['assets/art/paper-tall.webp', 1360], poster: 'assets/intro/trial-3d-v8.jpg', card: [57, 972, 1370], w: 1080, h: 2340, x: 540, y: 1170, door: 200, stop: null, mb: 13.2,
      wide: { src: 'assets/intro/trial-3d-v17-wide-1080.mp4', paper: ['assets/art/paper-wide.webp', 640, 560, 800], poster: 'assets/intro/trial-3d-wide.jpg', card: [87, 430, 653], w: 1920, h: 1080, x: 960, y: 540, door: 200, stop: null, mb: 12.1 },
      short: { src: 'assets/intro/trial-3d-v17-916-1080.mp4', paper: ['assets/art/paper-short.webp', 1150], poster: 'assets/intro/trial-3d-v8-916.jpg', card: [60, 761, 1157], w: 1080, h: 1920, x: 540, y: 960, door: 200, stop: null, mb: 12.7 } },
    '3d-light': { src: 'assets/intro/trial-3d-v17-720.mp4', paper: ['assets/art/paper-tall.webp', 1360], poster: 'assets/intro/trial-3d-v8.jpg', card: [38, 648, 913], w: 720, h: 1560, x: 360, y: 780, door: 133, stop: null, mb: 6.1,
      wide: { src: 'assets/intro/trial-3d-v17-wide-720.mp4', paper: ['assets/art/paper-wide.webp', 640, 560, 800], poster: 'assets/intro/trial-3d-wide.jpg', card: [58, 287, 435], w: 1280, h: 720, x: 640, y: 360, door: 133, stop: null, mb: 5.6 },
      short: { src: 'assets/intro/trial-3d-v17-916-720.mp4', paper: ['assets/art/paper-short.webp', 1150], poster: 'assets/intro/trial-3d-v8-916.jpg', card: [40, 507, 771], w: 720, h: 1280, x: 360, y: 640, door: 133, stop: null, mb: 5.9 } },
    /* very slow lines: 540 wide. The page picks the size by itself (loadFilm() in js/invite.js) */
    '3d-mini': { src: 'assets/intro/trial-3d-v17-540.mp4', w: 540, h: 1170, mb: 2.3, wide: { src: 'assets/intro/trial-3d-v17-wide-540.mp4', w: 960, h: 540, mb: 2.2 }, short: { src: 'assets/intro/trial-3d-v17-916-540.mp4', w: 540, h: 960, mb: 2.2 } }
    /* 2026-12-24: film version 17 is live above (Sridhar: Charminar starts at the same size and ends 5% smaller; its base is warm stone, not white), on laptops too.
       Version 16 of the phone film is still in assets/intro (trial-3d-v16-*): the way back is the name in the six phone lines above. Older films: git history, and their masters are kept with the film's source. */
  },

  /* 2026-12-22: the wedding registry. Paste the registry link (Hazlnut) between the quotes and the "View our registry" button appears. Empty = the card says it is coming soon, with no button. */
  /* 2026-12-23: use the guest /wishlist/ link, never the /hostpage/ one (that one sends visitors to a login page) */
  registry: 'https://hazlnut.in/wishlist/Manasa-sridhar-21022027',

  /* which card the last section opens on: 'registry' for now (nobody has photos yet), 'photos' once the celebrations start. It also moves that card to the left of the slider. */
  keepFirst: 'registry',

  /* guests add event photos here: swap this one URL (e.g. for a Google Photos shared album later). Empty = the Photos card and the slider are hidden. */
  photos: 'https://drive.google.com/drive/folders/11xM8xSYfJVHdqwp6IFBXcC0Fvbf2yInp',

  /* 2026-12-21 jackpot #12: the engagement strip. 3-4 photos only (no how-we-met, no proposal). src = path of a photo (portrait or square, ~1200px wide webp/jpg). Empty src = a quiet 'photo coming soon' frame. */
  story: [{ src: '', alt: 'Sridhar and Manasa at their engagement' }, { src: '', alt: 'The exchange of rings' }, { src: '', alt: 'With family at the engagement' }, { src: '', alt: 'Manasa and Sridhar, engaged' }],

  muhurtham: '2027-02-21T00:00:00+05:30', /* countdown target; set the exact time once fixed */

  venues: {
    tivoli: { en: 'Tivoli Gardens, Secunderabad', te: 'టివోలి గార్డెన్స్, సికింద్రాబాద్', hi: 'टिवोली गार्डन्स, सिकंदराबाद',
              map: 'https://maps.app.goo.gl/ioZYVwXA5nNLcvSe8?g_st=ic' },
    bride:  { en: "Manasa's family home", te: 'మానస గారి ఇంటి వద్ద', hi: 'मानसा के घर पर', map: '' },
    homes:  { en: 'At our family homes', te: 'మా ఇళ్ల వద్ద', hi: 'हमारे घरों पर', map: '' },
    groom:  { en: "Sridhar's family home", te: 'శ్రీధర్ గారి ఇంటి వద్ద', hi: 'श्रीधर के घर पर', map: '' }
  },

  /* order here is the order on the invite. time: 'HH:MM' (24h) or null while not fixed */
  events: [
    { id: 'haldi',   date: '2027-02-20', time: null, end: null, venue: 'home',   icon: 'haldi',   part: 'morning' },
    { id: 'puja',    date: '2027-02-20', time: null, end: null, venue: 'tivoli', icon: 'puja',    part: 'evening' },
    { id: 'sangeet', date: '2027-02-20', time: null, end: null, venue: 'tivoli', icon: 'sangeet', part: 'night' },
    { id: 'wedding', date: '2027-02-21', time: null, end: null, venue: 'tivoli', icon: 'wedding', part: 'morning' }
  ],

  /* demo guests, used only when no backend URL is set */
  demo: {
    demo:  { name: 'Ravi garu & family', native: 'రవి', lang: 'te-en', side: 'groom', events: ['haldi', 'puja', 'sangeet', 'wedding'], max: 4 },
    telugu: { name: 'Lakshmi aunty', native: 'లక్ష్మి', lang: 'te', side: 'bride', events: ['wedding'], max: 2 },
    hindi: { name: 'Arjun & Priya', native: 'अर्जुन और प्रिया', lang: 'hi-en', side: 'groom', events: ['sangeet', 'wedding'], max: 2 },
    english: { name: 'Sam', native: '', lang: 'en', side: 'bride', events: ['puja', 'sangeet', 'wedding'], max: 1 }
  }
};
