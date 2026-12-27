"""The paper of the PDF invite (js/share.js), 2026-12-26: the opening film's card (teal edge, gold line, lotuses pressed into ivory paper), A5.
Writes assets/art/pdf-front.webp (lotus pond), pdf-inside.webp (temple arch) and pdf-plain.webp.
    pip install numpy scipy opencv-python-headless pillow && python3 tools/pdf-card/make.py"""
import os, sys, numpy as np, cv2
from PIL import Image
import draw
from draw import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'art')
W1, W2 = WHITE, BL
at = lambda x, y: np.array([x / 500 - 1.24, 1.754 - y / 500])      # page px (as in js/share.js) to drawing units
MAT = 40                                                             # width of the teal edge, page px

def reset(): col[:] = IV; gold[:] = 0; hgt[:] = 0
def stem(*p, w=.0085):
    q = np.concatenate([bez(*p[i:i + 4], n=160) for i in range(0, len(p) - 3, 3)]); stroke(q, (w * 1.3, w, w * .8), lift=.8)
def flower(o, s, tilt=0):
    o = np.array(o, float)
    for r, A_, w in ((1., (-74, -50, -25, 0, 25, 50, 74), .21), (.86, (-62, -37, -12, 12, 37, 62), .22), (.66, (-46, -22, 0, 22, 46), .21)):
        for a in sorted(A_, key=lambda a: -abs(a)): petal(o, 90 + tilt + a, s * r * (1 - .0016 * abs(a)), s * w, -np.sign(a) * .09 * abs(a) / 70, W1, W2, 2, out=.0022, puff=1.)
def pad(o, rx, ry, rot=0, gap=30):
    th = np.radians(np.linspace(gap / 2, 360 - gap / 2, 200)); wob = 1 + .025 * np.sin(9 * th); c, s = np.cos(np.radians(rot)), np.sin(np.radians(rot)); R = np.array([[c, s], [-s, c]])
    P_ = np.c_[rx * wob * np.cos(th), ry * wob * np.sin(th)] @ R + o; P_ = np.r_[P_, [np.array(o, float)]]; fill(P_, W1, puff=.5); stroke(np.r_[P_, P_[:1]], .003, lift=.5)
    for t in np.radians(np.linspace(gap / 2 + 12, 348 - gap / 2, 13)): stroke(np.linspace(o, np.array([rx * .86 * np.cos(t), ry * .86 * np.sin(t)]) @ R + o, 40), (.005, .0035, .001), lift=.6)
def rect(k): a, b = at(k, k), at(1240 - k, 1754 - k); return np.array([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]], [a[0], a[1]]])
def line(p, w): stroke(densify(p, .004)[0], w)
def frame(): line(rect(MAT), .010); line(rect(MAT + 17), .0034)
def pressed(): gold[:] = 0                                           # what is drawn so far is relief only, no gold

def pond():
    """two groups of lotuses standing in water, low on the page, the middle a little lower"""
    pad((-.66, -1.50), .46, .125, 5); pad((.62, -1.53), .50, .13, -5, 26); pad((.00, -1.40), .24, .062, 4)
    F = -1.80
    stem((-.70, F), (-.69, -1.5), (-.80, -1.3), (-.74, -1.02)); stem((-1.00, F), (-.99, -1.3), (-1.05, -1.0), (-1.00, -.62)); stem((-.36, F), (-.35, -1.6), (-.42, -1.4), (-.38, -1.20))
    stem((.74, F), (.73, -1.6), (.82, -1.4), (.76, -1.10)); stem((1.01, F), (1.02, -1.3), (1.06, -1.1), (1.01, -.74)); stem((.36, F), (.37, -1.6), (.30, -1.45), (.35, -1.27))
    flower((-.72, -1.05), .37, 5); flower((.74, -1.13), .34, -6)
    bud((-1.00, -.645), 87, .19, W1, W2); bud((1.01, -.765), 95, .19, W1, W2); bud((-.38, -1.225), 92, .17, W1, W2); bud((.35, -1.295), 86, .16, W1, W2)
def cut(poly):                                                       # nothing pressed outside poly
    m = np.zeros_like(hgt); s_, q = mask(poly); m[s_] = q; hgt[:] *= m
def archway(k):
    """the site's arch card: a broad temple arch, k page px inside the gold frame"""
    l, r, top, bot, sp = 40 + k, 1200 - k, 40 + k, 1714 - k, 40 + k + (420 - k * .35)
    th = np.linspace(np.pi, 0, 361); c = np.c_[(l + r) / 2 + (r - l) / 2 * np.cos(th), sp - (sp - top) * np.sin(th)]
    return np.array([at(x, y) for x, y in np.r_[[[l, bot]], c, [[r, bot], [l, bot]]]])
def net():
    """the film's brocade: small lotuses in an ogee net, pressed into the corners outside the arch"""
    for j in range(-2, 16):
        for i in range(-8, 9):
            o = np.array([i * .20 + (j % 2) * .10, 1.72 - j * .14])
            for sg in (-1, 1): stroke(bez(o + [0, -.07], o + [sg * .015, -.01], o + [sg * .095, -.015], o + [sg * .10, .07], n=60), .0042, lift=.8)
            for a in (-60, -30, 30, 60, 0): petal(o + [0, .038], 90 + a, .058 - .00016 * abs(a), .014, 0, W1, W2, 0, out=.0016, puff=.9)

def noise(s, seed=0): n = cv2.GaussianBlur(np.random.default_rng(seed).standard_normal((H, W)).astype(np.float32), (0, 0), s); return n / n.std()
def shade(h, k): gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8; return (gx * .55 + gy * .84) * k   # light from the upper left
def save(name, tint=None):
    h = cv2.GaussianBlur(hgt, (0, 0), 1.5); g = cv2.GaussianBlur(gold, (0, 0), .55)[..., None]
    paper = np.zeros((H, W, 3), np.float32); paper[:] = hexl('#fbf5ea')
    if tint is not None: paper[:] = paper * (1 - tint[..., None]) + hexl('#f3e8d6') * tint[..., None]
    lum = 1 + (noise(1.6, 1) * .0035 + noise(7, 2) * .003); rel = np.clip(shade(h, 2.5), -.34, .10)
    ao = np.clip(cv2.GaussianBlur(h, (0, 0), 7) - h, 0, 1) * .10
    img = paper * (lum - ao)[..., None]; img = np.where(rel[..., None] < 0, img * (1 + rel[..., None] * np.array([.80, .95, 1.10], np.float32)), img + rel[..., None] * 90)
    # the teal edge, with the card's soft shadow on it
    m = np.zeros((H, W), np.float32); k = round(MAT * 1.5); m[k:H - k, k:W - k] = 1
    sh = cv2.GaussianBlur(np.roll(m, (7, 5), (0, 1)), (0, 0), 9); teal = hexl('#a6c9bc') * (1 + noise(1.8, 3) * .010 + noise(9, 4) * .006 - .20 * sh)[..., None]
    img = img * m[..., None] + teal * (1 - m[..., None])
    # gold: warm bands of light along the diagonal, a bright upper edge
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); t = .5 + .5 * np.sin((xx * .8 + yy) / 520 * 2 * np.pi + .6); t = t ** 1.6
    foil = hexl('#96702c') * (1 - t[..., None]) + hexl('#d9b565') * t[..., None]; foil = foil * (1 - np.clip(shade(cv2.GaussianBlur(gold, (0, 0), 1.2), 1.), -.22, .22)[..., None] * -1)
    img = img * (1 - g) + foil * g
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, name + '.webp'), quality=82, method=6); print(name, os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'KB')

if __name__ == '__main__':
    want = sys.argv[1:] or ['front', 'inside', 'plain']
    if 'front' in want: reset(); pond(); pressed(); cut(rect(MAT + 17)); frame(); save('pdf-front')
    if 'inside' in want:
        reset(); net(); pressed(); keep = hgt.copy(); hgt[:] = 0; s_, q = mask(archway(17)); a = np.zeros_like(hgt); a[s_] = q
        hgt[:] = keep * (1 - a); cut(rect(MAT + 17)); line(archway(17), .0085); line(rect(MAT), .010); save('pdf-inside', 1 - a)
    if 'plain' in want: reset(); frame(); save('pdf-plain')
