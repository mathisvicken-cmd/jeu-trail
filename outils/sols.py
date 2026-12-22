"""Sols propres à chaque pays. Usage : python outils/sols.py <dossier des textures Poly Haven> <sortie 3d>"""
import sys, os
import numpy as np
from PIL import Image
PH, OUT = sys.argv[1:3]
# source, dossier, nom, part de couleur gardée, luminosité moyenne visée (0 à 255)
L = [('rocks_ground_09', 'calanques', 'sentier', .8, 150), ('withered_grass', 'calanques', 'pre', .8, 104), ('forrest_sand_01', 'calanques', 'foret', .9, 100), ('rock_pitted_mossy', 'calanques', 'roche', .3, 128),
     ('terrain_red_01', 'volcan', 'sentier', .7, 84), ('burned_ground_01', 'volcan', 'pre', .7, 78), ('lichen_rock', 'volcan', 'roche', .5, 92), ('rock_ground_02', 'volcan', 'foret', .8, 88),
     ('snow_floor', 'blanche', 'sentier', .3, 188), ('snow_02', 'blanche', 'pre', .35, 212), ('snow_03', 'blanche', 'foret', .5, 184), ('rock_face_03', 'blanche', 'roche', .15, 120)]
for src, d, n, sat, clair in L:
    os.makedirs(f'{OUT}/{d}', exist_ok=True); a = np.asarray(Image.open(f'{PH}/{src}_diff.jpg').convert('RGB').resize((1024, 1024))).astype(float); g = a.mean(2, keepdims=True); a = g + (a - g) * sat
    fl = np.asarray(Image.fromarray(a.clip(0, 255).astype(np.uint8)).resize((4, 4), Image.BOX).resize((1024, 1024), Image.BICUBIC)).astype(float); a = a - .8 * (fl - fl.mean((0, 1))); a *= clair / a.mean()
    if d == 'blanche' and n == 'pre': a = np.maximum(a, 188 + (a - 188) * .25)
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(f'{OUT}/{d}/sol_{n}.webp', quality=70, method=6)
    Image.open(f'{PH}/{src}_nor.jpg').convert('RGB').resize((768, 768), Image.LANCZOS).save(f'{OUT}/{d}/sol_{n}_n.webp', quality=74, method=6)
