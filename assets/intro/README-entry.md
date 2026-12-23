# Entry film (2026-12-17)
Files: entry-tall.mp4 / .jpg (phones, cover-fit), entry-wide.mp4 / .jpg (laptops). Config: W.entry in js/config.js.
Current: Sridhar's Veo 1080x1920, 8 s. Source encode: H.264 crf 20, maxrate 7M, keyframe every 12 frames, faststart, no audio, Veo corner mark painted out.
- tall = padded 100px on the right (mirrored) so the door seam (x=590) is the centre line at any phone/tablet size; the pad is never visible on phones.
- wide = the same clip unpadded, mode 'contain': full height, centred, over a tiny canvas copy scaled up as a soft backdrop (cheap; a second video or CSS blur dropped a third of the laptop frames).
Swap: replace the mp4 + jpg (poster = frame 0), set w/h/x/y/door in W.entry. x is the door seam in video pixels; for a 16:9 clip use mode 'cover' (remove mode) and x = w/2.

## Update 2026-12-17 (later)
Laptops now use Sridhar's own 16:9 Flow clip: assets/intro/entry-wide-16x9.mp4 (1920x1080 + 56px mirrored pad on the right so the door seam, x=988, is the centre line; Veo mark painted out). Phones keep entry-tall.mp4. The older entry-wide.mp4 (portrait copy) and the 'frame'/'contain' laptop modes are superseded and left in place. For a 16:9 clip use no mode (cover) and x = w/2.
Clip replaced later the same day (Sridhar sent the right 16:9 take); same treatment.

## Update 2026-12-17 (evening): no mirrored padding any more
Sridhar saw distortion on the right of the phone film (the paint-out of the Veo mark). Both files are now plain crops, no padding, no delogo: phone entry-tall.mp4 = x 184..996 of the 1080x1920 clip (812x1920, seam x=406); laptop entry-wide-16x9.mp4 = x 112..1864 of the 1920x1080 clip (1752x1080, seam x=876). The seam is the centre line and the Veo mark is outside the crop. Costs about 1.09x extra scale on a 390 phone, 1.1x at 1920x1080.

## Update 2026-12-23
The older entry films named above were deleted with Sridhar's OK (git history has them). The current film is entry-globe.mp4 / .jpg, with entry-globe-end.jpg as its last frame.
