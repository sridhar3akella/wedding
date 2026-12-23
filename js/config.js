/* Wedding site configuration: one place to change dates, times, venues and the backend URL. */
window.WED = {
  /* Google Apps Script web-app URLs. Empty = demo mode (sample guests, RSVPs kept in this browser). */
  api: {
    staging: 'https://script.google.com/macros/s/AKfycbyD4RJJcVluIMaem2GwuccTS45BQ8ibYNTDNWpqBhPScPsy0C2GeBSPYz0fUZnIt_HA/exec',
    live: 'https://script.google.com/macros/s/AKfycbyD4RJJcVluIMaem2GwuccTS45BQ8ibYNTDNWpqBhPScPsy0C2GeBSPYz0fUZnIt_HA/exec'
  },
  /* which backend to use, decided by the address the site is opened on */
  env: /github\.io$/.test(location.hostname) || /^(localhost|127\.)/.test(location.hostname) ? 'staging' : 'live',

  /* 2026-12-17: the ONE entry film (plays once after the tap, holds on its last frame = the hero). To swap in a new clip: replace the file (keep the name, or change src),
     replace its poster (first frame), and set w/h = video size, x/y = the centre between the door handles in video pixels (where the ribbon sits), door = half the doors' width.
     stop = seconds to hold at (null = the film's last frame). Placeholders for now: Sridhar's earlier 1080p doors clips, native size, no crop. */
  entry: {
    tall: { src: 'assets/intro/entry-globe.mp4', poster: 'assets/intro/entry-globe.jpg', w: 1080, h: 1850, x: 540, y: 925, door: 200, stop: null } /* 2026-12-21: Sridhar's snow-globe curtain film (1080x1920, Veo mark cropped off the bottom, audio stripped) */,
    wide: { src: 'assets/intro/entry-globe.mp4', poster: 'assets/intro/entry-globe.jpg', w: 1080, h: 1850, x: 540, y: 925, door: 200, stop: null, mode: 'contain' } /* laptops: the same portrait film, whole frame, centred on its own berry background */
  },

  quote: 0,
  seqWalk: true, /* phones: the walk is a canvas frame sequence; false = the old paused-video seek path */ /* the verse written on the ivory after the film: 0 Mangalyam (the sacred thread), 1 Rigveda (one heart), 2 Saptapadi (seven steps) */

  /* 2026-12-22: the wedding registry. Paste the registry link (Hazlnut) between the quotes and the "View our registry" button appears. Empty = the card says it is coming soon, with no button. */
  /* 2026-12-23: the /hostpage/ link sends signed-out visitors to Hazlnut's login page, so it is parked here until the guest link arrives:
     https://hazlnut.in/hostpage/ab2d2790-e86f-4f04-9fb0-dfe081e20af5 */
  registry: '',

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
    homes:  { en: 'At our family homes', te: 'మా ఇళ్లలో', hi: 'हमारे घरों पर', map: '' },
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
