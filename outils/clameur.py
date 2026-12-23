"""La clameur d'une arrivée : une centaine de personnes, faites d'enregistrements CC0 (BigSoundBank, Joseph Sardin) superposés.
Usage : python -I outils/clameur.py <dossier des NNNN.ogg> . — produit public/sons/fond-clameur.mp3, fond-cloches.mp3 et cris.mp3
Chaque groupe est décalé, légèrement plus grave ou plus aigu, et placé à gauche ou à droite : aucune boucle ne se reconnaît."""
import subprocess, sys, os
import numpy as np
SRC, RACINE = sys.argv[1], sys.argv[2]; F = 44100; D = 24; R = np.random.default_rng(7)
def lire(n):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-t', '90', '-i', f'{SRC}/{n}.ogg', '-ac', '1', '-ar', str(F), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; x = np.frombuffer(b, np.float32).copy(); X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / F); return np.fft.irfft(X * (1 - 1 / np.sqrt(1 + (q / 110) ** 4)), len(x)).astype(np.float32)
def ton(x, k): i = np.arange(0, len(x) - 1, k); return np.interp(i, np.arange(len(x)), x).astype(np.float32)
def plein(x, d):
    """Le passage le plus nourri, sans silence, de `d` secondes au plus."""
    n = F // 10; e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); k = min(int(d * 10), len(e)); s = np.convolve(e, np.ones(k), 'valid'); a = int(s.argmax()) * n; return x[a:a + k * n]
def poser(Y, x, t, g, pan):
    """Pose un son dans la boucle ; ce qui dépasse revient au début."""
    x = x / np.sqrt((x ** 2).mean() + 1e-9) * g; m = min(int(.4 * F), len(x) // 4); x[:m] *= np.linspace(0, 1, m); x[-m:] *= np.linspace(1, 0, m); i = (np.arange(len(x)) + int(t * F)) % len(Y); np.add.at(Y[:, 0], i, x * np.sqrt((1 - pan) / 2)); np.add.at(Y[:, 1], i, x * np.sqrt((1 + pan) / 2))
def ecrire(nom, Y, db, debit='96k'):
    Y = Y * 10 ** (db / 20) / np.sqrt((Y ** 2).mean()); Y = np.tanh(Y * 1.1) / 1.1
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(F), '-ac', str(Y.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', debit, '-map_metadata', '-1', f'{RACINE}/public/sons/{nom}.mp3'], input=Y.astype(np.float32).tobytes(), check=True); print(nom, round(len(Y) / F, 1), 's')
gens = {n: lire(n) for n in ['3519', '0236', '0812', '0813', '3517', '1148', '1149', '1150', '1553', '1554']}
Y = np.zeros((D * F, 2), np.float32)
for i in range(34):  # adultes : cris, bravos, applaudissements, chacun à sa hauteur
    n = ['0812', '0813', '3519', '0236', '3517'][i % 5]; x = plein(gens[n], 6 + 5 * R.random()); poser(Y, ton(x, .88 + .27 * R.random()), D * R.random(), .5 + .5 * R.random(), R.uniform(-.95, .95))
for i in range(10): poser(Y, ton(plein(gens[['1148', '1149', '1150'][i % 3]], 5), .92 + .2 * R.random()), D * R.random(), .3 + .25 * R.random(), R.uniform(-.95, .95))  # enfants
for i in range(5): poser(Y, ton(plein(gens[['1553', '1554'][i % 2]], 1.6), .95 + .15 * R.random()), D * R.random(), .35, R.uniform(-.9, .9))  # crécelles et langues de belle-mère
ecrire('fond-clameur', Y, -21)
C = np.zeros((D * F, 2), np.float32); cl = [plein(lire(n), 5) for n in ['0292', '0293']]
for i in range(26): poser(C, ton(cl[i % 2], .8 + .55 * R.random()), D * R.random(), .3 + .7 * R.random(), R.uniform(-.95, .95))
ecrire('fond-cloches', C, -27)
K = np.zeros((int(6 * 3.6 * F), 1), np.float32)  # six cris proches, un par case
for i, n in enumerate(['0812', '0813', '3519', '0236', '0812', '0813']):
    x = ton(gens[n], 1 + .08 * (i - 2)); e = F // 10; m = np.sqrt((x[:len(x) // e * e].reshape(-1, e) ** 2).mean(1)); a = int(np.argsort(m)[-1 - i * 9]) * e; x = x[max(0, a - F):][:int(3.4 * F)]; x = x / (np.abs(x).max() + 1e-6); b = int(.05 * F); x[:b] *= np.linspace(0, 1, b); b = int(1.2 * F); x[-b:] *= np.linspace(1, 0, b); o = int(i * 3.6 * F); K[o:o + len(x), 0] = x
ecrire('cris', K, -19)
