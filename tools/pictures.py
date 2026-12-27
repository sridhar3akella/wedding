#!/usr/bin/env python3
"""Makes the light copies of the paintings that phones and laptops are given (2026-12-27). Needs Pillow 11.3 or newer.
     python3 tools/pictures.py          only what is missing
     python3 tools/pictures.py --all    everything again
   The .webp files stay the originals: the creator, the PDF and older phones use them. After changing one, run this with --all and give the picture a new ?v= where it is asked for."""
import os, sys
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
ART, INTRO, ALL = os.path.join(ROOT, 'art'), os.path.join(ROOT, 'intro'), '--all' in sys.argv

def save(im, path, **o):
    if os.path.exists(path) and not ALL: return
    im.save(path, **o); print(f'{os.path.basename(path):28} {im.size[0]}x{im.size[1]}  {os.path.getsize(path) // 1024} KB')

def art(name): return Image.open(os.path.join(ART, name + '.webp'))
def avif(im, name): save(im, os.path.join(ART, name + '.avif'), quality=72, speed=3)
def webp(im, name, q=90): save(im, os.path.join(ART, name + '.webp'), quality=q, method=6, exact=False)

# the same picture in the newer format (js/invite.js pic() asks for it where the phone can show it)
for n in ['together', 'together-sm', 'wreath2', 'wreath2-wide', 'wreath2-dusk', 'groom', 'bride', 'v-haldi', 'v-puja', 'v-sangeet', 'v-wedding']:
    avif(art(n), n)
# Tivoli by night: the arched window shows about a third of the wide painting. Cut so that css "25% 50%" (phones) still shows exactly the same part, for any window up to 1.1 times as wide as tall; the laptops arch had 27%, which is 38.1% here
C = 800; x = round(.25 * (2172 - C)); arch = art('night').crop((x, 0, x + C, 724)); avif(arch, 'night-arch'); webp(arch, 'night-arch')
# the temple is drawn 128 css px wide, the painted namam 236 at most
t = art('temple-gold').resize((400, 318), Image.LANCZOS); avif(t, 'temple-gold-sm'); webp(t, 'temple-gold-sm')
webp(art('namam-couple-ivory').resize((480, 403), Image.LANCZOS), 'namam-couple-sm')
# the closed card's picture: the first thing every guest downloads
for n in ['trial-3d-v8', 'trial-3d-v8-916', 'trial-3d-v8m', 'trial-3d-v8m-916', 'trial-3d-wide', 'trial-3d-widem']:
    save(Image.open(os.path.join(INTRO, n + '.jpg')).convert('RGB'), os.path.join(INTRO, n + '.webp'), quality=86, method=6)
