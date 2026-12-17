# Entry film (2026-12-17)
Files: entry-tall.mp4 / .jpg (phones, cover-fit), entry-wide.mp4 / .jpg (laptops). Config: W.entry in js/config.js.
Current: Sridhar's Veo 1080x1920, 8 s. Source encode: H.264 crf 20, maxrate 7M, keyframe every 12 frames, faststart, no audio, Veo corner mark painted out.
- tall = padded 100px on the right (mirrored) so the door seam (x=590) is the centre line at any phone/tablet size; the pad is never visible on phones.
- wide = the same clip unpadded, mode 'contain': full height, centred, over a tiny canvas copy scaled up as a soft backdrop (cheap; a second video or CSS blur dropped a third of the laptop frames).
Swap: replace the mp4 + jpg (poster = frame 0), set w/h/x/y/door in W.entry. x is the door seam in video pixels; for a 16:9 clip use mode 'cover' (remove mode) and x = w/2.
