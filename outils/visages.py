"""Les expressions du visage : cligner, sourire, grimace d'effort, détresse, surprise.
Usage : python outils/visages.py <dossier des ressources MakeHuman> <dossier de sortie>   (mêmes ressources CC0 qu'outils/coureur.py)
Le corps du jeu vient de MakeHuman : ses propres « unités d'expression » s'y appliquent telles quelles. On garde, pour chaque point du visage,
sa place au repos et son déplacement dans chaque expression ; le jeu les rapproche des points du modèle allégé.
Sortie visages.bin : pour chaque sexe, un entier (nombre de points), puis les points : 3 places (dixièmes de mm) et 5 × 3 déplacements (centièmes de mm)."""
import sys, os, struct
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coureur as C
EXPR = [
    {'eye-left-closure': 1, 'eye-right-closure': 1},
    {'mouth-corner-puller': 1, 'mouth-elevation': .25, 'eye-left-slit': .35, 'eye-right-slit': .35},
    {'mouth-upward-retraction': .75, 'mouth-retraction': .5, 'eyebrows-left-down': .9, 'eyebrows-right-down': .9, 'eye-left-slit': .75, 'eye-right-slit': .75, 'nose-left-elevation': .8, 'nose-right-elevation': .8, 'neck-platysma': .4},
    {'eyebrows-left-inner-up': 1, 'eyebrows-right-inner-up': 1, 'mouth-depression': .8, 'eye-left-slit': .45, 'eye-right-slit': .45},
    {'eyebrows-left-up': .9, 'eyebrows-right-up': .9, 'eye-left-opened-up': .7, 'eye-right-opened-up': .7, 'mouth-parling': .4},
]
B = bytearray()
for genre in ('male', 'female'):
    V = C.corps(genre); sol = V[C.GR['joint-ground'][0][0]:C.GR['joint-ground'][0][1] + 1].mean(0)[1]; Vs = []
    for e in EXPR:
        W = V.copy()
        for n, w in e.items():
            for r in ('caucasian', 'african', 'asian'): C.cible(f'expression/units/{r}/{n}', w / 3, W)
        Vs.append(W)
    P, D = [V], [np.stack([W - V for W in Vs], 1)]
    for p in ('eyebrows/' + ('eyebrow001' if genre == 'male' else 'eyebrow006'), 'eyelashes/eyelashes01'):
        f = f"{C.A}/{p}/{p.split('/')[-1]}.mhclo"; a = C.mhclo(f, V)[0]; P.append(a); D.append(np.stack([C.mhclo(f, W)[0] - a for W in Vs], 1))
    P, D = np.vstack(P), np.vstack(D); k = np.abs(D).max((1, 2)) > .002; P, D = (P[k] - [0, sol, 0]) * .1, D[k] * .1
    q = np.hstack([np.round(P * 1e4), np.round(D.reshape(len(D), -1) * 1e5)]).clip(-32767, 32767).astype('<i2'); print(genre, len(q), 'points, déplacement max', np.abs(D).max((0, 2)).round(4)); B += struct.pack('<i', len(q)) + q.tobytes()
open(os.path.join(sys.argv[2], 'visages.bin'), 'wb').write(B); print(len(B), 'octets')
