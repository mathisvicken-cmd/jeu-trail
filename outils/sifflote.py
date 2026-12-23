"""Le sifflotement du dossard 118 : un petit air inventé, sifflé par calcul (aucun enregistrement). Usage : python outils/sifflote.py  → public/sons/sifflote.mp3
Deux variantes à la suite ; leur durée est notée dans outils/sons.py et src/affichage/sonsTable.ts."""
import os, subprocess, numpy as np
from scipy.signal import butter, sosfilt
F, CASE = 44100, 5.2; R = np.random.default_rng(118); ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# (demi-tons au-dessus de do6, durée en temps, liée à la suivante)
AIRS = [[(7, .5, 0), (9, .5, 0), (12, 1, 1), (9, .5, 0), (7, 1, 0), (4, .5, 1), (5, .5, 0), (7, 1.5, 0), (None, .4, 0), (12, .5, 0), (14, .5, 1), (16, 1.6, 0)],
        [(12, .5, 0), (12, .5, 0), (9, .5, 1), (7, 1, 0), (None, .3, 0), (9, .5, 0), (7, .5, 0), (4, .5, 1), (2, 1, 0), (None, .3, 0), (4, .5, 0), (7, .5, 1), (12, 1.8, 0)]]
def siffler(air, temps=.36):
    f, v = [], []
    for i, (n, d, l) in enumerate(air):
        k = int(d * temps * F * (1 + .06 * R.standard_normal()))
        if n is None: f.append(np.full(k, f[-1][-1])); v.append(np.zeros(k)); continue
        h = 1046.5 * 2 ** ((n + .12 * R.standard_normal()) / 12); x = np.arange(k) / F
        # On attaque la note un peu par en dessous, et le vibrato ne vient que sur les notes longues.
        attaque = h * (1 - .035 * np.exp(-x / .028)); vib = 1 + .010 * np.clip((x - .16) / .2, 0, 1) * np.sin(2 * np.pi * 5.4 * x + R.random() * 6)
        e = np.minimum(1, x / .035) * (1 if l else np.minimum(1, (k / F - x) / .06)); f.append(attaque * vib); v.append(np.clip(e, 0, 1) * (.85 + .15 * R.random()))
    f, v = np.concatenate(f), np.concatenate(v); m = np.ones(500) / 500; f = np.convolve(np.pad(f, 250, 'edge'), m, 'same')[250:-250]; v = np.convolve(v, m, 'same')
    v *= 1 + .06 * np.interp(np.arange(len(v)), np.arange(0, len(v), 1500), R.standard_normal(len(range(0, len(v), 1500))))
    p = 2 * np.pi * np.cumsum(f) / F; son = np.sin(p) + .05 * np.sin(2 * p) + .018 * np.sin(3 * p)
    air_ = sosfilt(butter(2, [1200, 5200], 'band', fs=F, output='sos'), R.standard_normal(len(v)))
    return (son * .5 + air_ * .075) * v
X = np.zeros(int(CASE * F) * 2, np.float32)
for i, a in enumerate(AIRS): x = siffler(a); assert len(x) < CASE * F - 2000, len(x) / F; o = int(i * CASE * F) + 900; X[o:o + len(x)] = x
X *= 10 ** (-24 / 20) / np.sqrt(np.mean(X[np.abs(X) > .01] ** 2))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(F), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', '-map_metadata', '-1', f'{ICI}/public/sons/sifflote.mp3'], input=X.astype(np.float32).tobytes(), check=True)
