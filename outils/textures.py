"""Prépare les textures du jeu. Usage : python outils/textures.py <dossier Poly Haven> <dossier MakeHuman> <sortie>"""
import sys, math, random, glob
import numpy as np
from scipy.ndimage import uniform_filter, label
from PIL import Image, ImageDraw, ImageFilter
PH, MH, OUT = sys.argv[1:4]; random.seed(4)
def sauver(im, n, q=82): im.save(f'{OUT}/{n}.webp', quality=q, method=6)
ouvrir = lambda p, m='RGB': Image.open(p).convert(m)
# Sols et roche
for src, n, sat in (('rocky_trail_02', 'sentier', .75), ('forrest_ground_01', 'foret', .85), ('leafy_grass', 'pre', .95), ('rock_face_03', 'roche', .3)):
    a = np.asarray(ouvrir(f'{PH}/{src}_diff_1k.jpg')).astype(float); g = a.mean(2, keepdims=True); a = g + (a - g) * sat
    # On retire les grandes taches : la répétition se verrait de loin.
    fl = np.asarray(Image.fromarray(a.clip(0, 255).astype(np.uint8)).resize((4, 4), Image.BOX).resize((1024, 1024), Image.BICUBIC)).astype(float); a = a - .8 * (fl - fl.mean((0, 1)))
    sauver(Image.fromarray(a.clip(0, 255).astype(np.uint8)), 'sol_' + n, 78); sauver(ouvrir(f'{PH}/{src}_nor_gl_1k.jpg'), 'sol_' + n + '_n', 80)
sauver(ouvrir(f'{PH}/pine_bark_diff_1k.jpg').resize((256, 512)), 'ecorce')
# Branche de conifère composée à partir des petits rameaux photographiés
d = ouvrir(f'{PH}/fir_tree_01_twig_diff_1k.jpg'); al = ouvrir(f'{PH}/fir_tree_01_twig_alpha_1k.jpg', 'L'); t = d.convert('RGBA'); t.putalpha(al)
def seul(im):
    a = np.array(im); l, n = label(a[..., 3] > 40); t = np.bincount(l.ravel()); t[0] = 0; a[..., 3] = np.where(np.isin(l, np.flatnonzero(t > t.max() * .25)), a[..., 3], 0); return Image.fromarray(a)
rameaux = [seul(t.crop(b)) for b in ((195, 40, 440, 325), (665, 35, 960, 385), (310, 405, 655, 800), (640, 460, 985, 850))]
B = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)); dr = ImageDraw.Draw(B)
def coller(im, x, y, ang, ech):
    w, h = im.size; k = Image.new('RGBA', (w, 2 * h), (0, 0, 0, 0)); k.paste(im, (0, 0)); k = k.resize((int(w * ech), int(2 * h * ech)), Image.LANCZOS).rotate(ang, expand=True, resample=Image.BICUBIC)
    B.alpha_composite(k, (max(0, min(1023 - k.width, int(x - k.width / 2))), max(0, min(1023 - k.height, int(y - k.height / 2)))))
dr.line([(512, 1020), (512, 160)], fill=(70, 52, 36, 255), width=13)
for i in range(13):
    f = i / 12; y = 930 - f * 700; e = 1.12 * (1 - .5 * f) * (.75 + .5 * min(1, f * 4))
    for s in (-1, 1): coller(random.choice(rameaux), 512 + s * 6, y + random.uniform(-14, 14), -s * (62 - 24 * f + random.uniform(-7, 7)), e)
    if i % 2: coller(random.choice(rameaux), 512, y, random.uniform(-16, 16), e * .8)
coller(rameaux[2], 512, 300, 0, .72)
def fond(im, it=24):
    """Étale la couleur sous la transparence, sinon les bords deviennent noirs de loin."""
    a = np.asarray(im).astype(float); m = (a[..., 3:] > 60).astype(float); c = a[..., :3] * m; r, w = c.copy(), m.copy()
    for k in (2, 4, 8, 16, 64):
        fc = uniform_filter(c, (2 * k + 1, 2 * k + 1, 1)); fm = uniform_filter(m, (2 * k + 1, 2 * k + 1, 1))
        v = (w < .5) & (fm > 1e-3); r = np.where(v, fc / np.maximum(fm, 1e-3), r); w = np.where(v, 1, w)
    return Image.fromarray(np.concatenate([r, a[..., 3:]], -1).clip(0, 255).astype(np.uint8))
sauver(fond(B.resize((512, 512), Image.LANCZOS)), 'branche', 84)
# Touffes d'herbe et fleurs : 4 vignettes côte à côte
g = ouvrir(f'{PH}/grass_medium_01_diff_1k.jpg').convert('RGBA'); g.putalpha(ouvrir(f'{PH}/grass_medium_01_alpha_1k.jpg', 'L')); H = Image.new('RGBA', (1024, 256), (0, 0, 0, 0))
def vignette(i, boites, larg, haut):
    c = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
    for bx, x, e in boites: k = g.crop(bx); k = k.resize((int(k.width * e), int(k.height * e * haut)), Image.LANCZOS); c.alpha_composite(k, (max(0, int(128 + x - k.width / 2)), max(0, 256 - k.height)))
    H.alpha_composite(c, (i * 256, 0)); return c
A, C, E, F = (190, 770, 505, 905), (590, 770, 830, 890), (240, 905, 540, 1018), (580, 890, 840, 1010)
vignette(0, [(A, 0, .78), (C, -30, .8)], 1, 1.7); vignette(1, [(C, 0, 1.0), (F, 20, .85)], 1, 1.8); vignette(2, [(A, -12, .7), (F, 26, .8)], 1, 1.9); vignette(3, [(F, 0, .95), (C, 0, .85)], 1, 1.5)
dh = ImageDraw.Draw(H)
for k in range(7):
    x = 768 + 26 + random.random() * 204; y = 28 + random.random() * 120; co = random.choice([(250, 248, 240), (250, 248, 240), (246, 205, 60), (170, 130, 215)])
    dh.line([(x + random.uniform(-10, 10), 250), (x, y)], fill=(86, 112, 44, 255), width=3)
    for a in range(7): dh.ellipse([x + 5 * math.cos(a * .9) - 4, y + 4 * math.sin(a * .9) - 3, x + 5 * math.cos(a * .9) + 4, y + 4 * math.sin(a * .9) + 3], fill=co + (255,))
    dh.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(225, 160, 40, 255))
sauver(fond(H), 'herbe', 84)
# Peau : seul le détail est gardé, la couleur vient du jeu
A_ = f'{MH}/makehuman_system_assets'
for src, n in (('young_caucasian_male/young_lightskinned_male', 'peau'), ('young_caucasian_female/young_lightskinned_female', 'peau_f')):
    a = np.asarray(ouvrir(f'{A_}/skins/{src}_diffuse.png').resize((1024, 1024), Image.LANCZOS)).astype(float).copy(); a[640:, 985:] = np.median(a[:200, :1000], (0, 1)); med = np.median(a[60:560, 160:560].reshape(-1, 3), 0)
    sauver(Image.fromarray((a / med * 200).clip(0, 255).astype(np.uint8)), n, 82)
for src, n in (('eyebrows/eyebrow001/eyebrow001', 'sourcils'), ('eyebrows/eyebrow006/eyebrow006', 'sourcils_f'), ('eyelashes/eyelashes01/eyelashes01', 'cils')):
    al = Image.open(f'{A_}/{src}.png').convert('RGBA').resize((256, 256), Image.LANCZOS).getchannel('A'); im = Image.new('RGBA', (256, 256), (30, 22, 18, 0)); im.putalpha(al); im.save(f'{OUT}/{n}.webp', quality=85, method=6, exact=True)
# Village
for src, n in (('broken_wall', 'mur_pierre'), ('weathered_brown_planks', 'planches'), ('grey_roof_01', 'toit'), ('white_plaster_02', 'enduit'), ('asphalt_04', 'route')): sauver(ouvrir(f'{PH}/{src}_diff_1k.jpg').resize((512, 512), Image.LANCZOS), n, 80)
# Chaussure : médiane pour effacer les marques, puis rouge = clarté, vert = partie colorée, bleu = semelle
im = ouvrir(f'{A_}/clothes/shoes06/shoes06_diffuse.png'); m = np.asarray(im.filter(ImageFilter.MedianFilter(17))).astype(float); o = np.asarray(im).astype(float); lac = np.zeros((1024, 1024)); ImageDraw.Draw(li := Image.new('L', (1024, 1024))).ellipse([440, 420, 640, 760], fill=255); lac = np.asarray(li.filter(ImageFilter.GaussianBlur(20)))[..., None] / 255.
x = m * (1 - lac) + o * lac; bleu = ((x[..., 2] - x[..., 0]) / 70).clip(0, 1); lum = x.mean(2); sem = np.zeros((1024, 1024)); sem[:250] = 1
lum = np.where(bleu > .4, (lum / 80 * 170), lum * .95 + 30)
sauver(Image.fromarray(np.dstack([lum, bleu * 255 * (1 - sem), sem * 255]).clip(0, 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS), 'chaussure', 88)
for n in ('short02', 'short04', 'ponytail01', 'afro01', 'braid01', 'bob01'):
    im = Image.open(glob.glob(f'{A_}/hair/{n}/*diffuse*.png')[0]).convert('RGBA'); W = im.width; ImageDraw.Draw(im).rectangle([int(W * .84), 0, W, int(W * .02)], fill=(0, 0, 0, 0)); ImageDraw.Draw(im).rectangle([int(W * .84), int(W * .975), W, W], fill=(0, 0, 0, 0))
    if n in ('braid01', 'bob01'): ImageDraw.Draw(im).rectangle([0, 0, int(W * .2), int(W * .025)], fill=(0, 0, 0, 0))
    a = np.asarray(im.resize((512, 512), Image.LANCZOS)).astype(float); l = a[..., :3].mean(2); v = a[..., 3] > 100; l = l / np.median(l[v]) * 120
    sauver(Image.fromarray(np.dstack([l, l, l, a[..., 3]]).clip(0, 255).astype(np.uint8)), 'cheveux_' + n, 84)
sauver(ouvrir(glob.glob(f'{A_}/eyes/**/brown_eye.png', recursive=True)[0]).resize((256, 256), Image.LANCZOS), 'yeux', 86)
