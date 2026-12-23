"""Fabrique les bruits des boutons : de petits coups sur du bois, courts et doux, tous de la même famille.
Usage : python outils/boutons.py . — produit public/sons/ui-*.mp3 (synthèse pure, aucun enregistrement)."""
import json, os, subprocess, sys
import numpy as np
F = 44100; DEST = os.path.join(sys.argv[1], 'public/sons'); H = np.random.default_rng(7); T = {}
def bois(f, duree, clair=1.0, corps=1.0, attaque=.0012):
    """Une lame de bois frappée du bout du doigt : trois modes qui s'éteignent vite, et le choc du doigt."""
    t = np.arange(int(duree * F)) / F; x = np.zeros(len(t))
    for r, a, d in ((1, 1, .055), (2.76, .34 * clair, .022), (5.4, .13 * clair, .010)): x += a * np.sin(2 * np.pi * f * r * t * (1 - .012 * np.minimum(1, t / .05))) * np.exp(-t / (d * corps))
    b = H.normal(size=len(t)); b = np.convolve(b, np.ones(9) / 9, 'same') * np.exp(-t / .0028) * .5; x += b; x *= np.minimum(1, t / attaque); x[-600:] *= np.linspace(1, 0, 600); return x
def poser(l, duree):
    x = np.zeros(int(duree * F))
    for d, v, y in l: i = int(d * F); y = y[:len(x) - i]; x[i:i + len(y)] += v * y
    return x
def piece(x):
    """Un peu d'air autour : quelques échos très courts, sinon le son paraît collé à l'oreille."""
    y = x.copy()
    for d, v in ((.011, .16), (.019, .11), (.031, .07), (.047, .04)): i = int(d * F); y[i:] += v * x[:-i]
    return y
def ecrire(nom, variantes, db):
    # Quinze millièmes d'avance : certains navigateurs mangent le tout début d'un mp3.
    av = int(.015 * F); case = max(len(v) for v in variantes) + av + int(.05 * F); X = np.concatenate([np.pad(piece(v), (av, case - len(v) - av)) for v in variantes]); X *= 10 ** (db / 20) / np.abs(X).max(); X = np.pad(X, (0, 1200))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(F), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', f'{DEST}/{nom}.mp3'], input=X.astype(np.float32).tobytes(), check=True); T[nom] = [len(variantes), round(case / F, 3)]
# Un bouton simple : un toc. Une carte choisie : un toc plus grave, plus rond. Un grand bouton : deux tocs qui montent. Un lien : un tic. Le survol : presque rien.
ecrire('ui-touche', [bois(f, .2, .8) for f in (415, 440, 392)], -13)
ecrire('ui-carte', [poser([(0, 1, bois(f, .24, .55, 1.3)), (.004, .35, bois(f * 1.5, .1, .5))], .26) for f in (262, 247, 277)], -11)
ecrire('ui-valide', [poser([(0, .75, bois(330, .2, .6, 1.1)), (.085, 1, bois(494, .3, .7, 1.5))], .42)], -11)
ecrire('ui-lien', [bois(f, .12, .9, .6) for f in (587, 622)], -17)
ecrire('ui-survol', [bois(f, .08, .3, .4, .003) for f in (330, 349, 311)], -29)
open(os.path.join(sys.argv[1], 'src/affichage/boutonsTable.ts'), 'w').write('/** Écrit par outils/boutons.py. Chaque bruit : nombre de variantes, durée d’une case en secondes. */\nexport const BOUTONS: Record<string, [number, number]> = ' + json.dumps(T) + ';\n')
