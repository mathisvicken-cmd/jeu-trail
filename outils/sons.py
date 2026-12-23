"""Découpe les bruitages BigSoundBank (Joseph Sardin, CC0) pour le jeu.
Usage : python -I outils/sons.py <dossier des NNNN.ogg> . — produit public/sons/*.mp3 et src/affichage/sonsTable.ts
Fichiers d'origine : https://bigsoundbank.com/UPLOAD/ogg/NNNN.ogg
Un bruit court tient plusieurs variantes bout à bout, dans des cases de même durée. Une ambiance garde son passage le plus régulier."""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
SRC, RACINE = sys.argv[1], sys.argv[2]; F = 44100; DEST = os.path.join(RACINE, 'public/sons'); os.makedirs(DEST, exist_ok=True)
def lire(n, canaux=1):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-t', '110', '-i', f'{SRC}/{n}.ogg', '-ac', str(canaux), '-ar', str(F), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, canaux).copy()
def env(x, pas=441):
    n = len(x) // pas; return np.sqrt((x[:n * pas].reshape(n, pas, -1) ** 2).mean((1, 2)) + 1e-12)
def grave(x, f):  # passe-bas (f > 0) ou passe-haut (f < 0), sans dépendance
    X = np.fft.rfft(x, axis=0); q = np.fft.rfftfreq(len(x), 1 / F)[:, None]; g = 1 / np.sqrt(1 + (q / abs(f)) ** 4); return np.fft.irfft(X * (g if f > 0 else 1 - g), len(x), axis=0).astype(np.float32)
def fondu(x, a, b):
    a, b = int(a * F), int(b * F); x[:a] *= np.linspace(0, 1, a)[:, None]; x[-b:] *= np.linspace(1, 0, b)[:, None] ** 1.5; return x
def niveau(x, db):
    e = env(x); e = e[e > e.max() * 0.15]; g = 10 ** (db / 20) / np.sqrt((e ** 2).mean()); return x * min(g, 0.92 / (np.abs(x).max() + 1e-9))
def frappes(n, combien, duree):
    """Les pas d'un enregistrement de marche, un par un : on garde les plus nets et les plus semblables."""
    x = grave(lire(n), -60); e = env(x); c = int(duree * 100 * 0.8); p = [i for i in range(12, len(e) - int(duree * 100) - 2) if e[i] == e[max(0, i - c):i + c].max()]
    if not p: return []
    but = np.percentile([e[i] for i in p], 65); p.sort(key=lambda i: abs(np.log(e[i] / but)) + 1.5 * e[max(0, i - 12):i - 6].mean() / e[i]); l = []
    for i in sorted(p[:combien]):
        d = i
        while d > i - 7 and e[d - 1] > 0.12 * e[i]: d -= 1
        l.append(x[max(0, d - 1) * 441:][:int(duree * F)])
    return l
def coupe(n, duree, debut=None):
    """Un bruit isolé : on part de son attaque la plus franche."""
    x = grave(lire(n), -45); e = env(x); m = e.max()
    d = int(debut * 100) if debut is not None else next(i for i in range(len(e)) if e[i] > 0.12 * m); return x[max(0, d - 2) * 441:][:int(duree * F)]
def fort(n, duree):
    """Le passage le plus sonore d'un long enregistrement."""
    x = lire(n); e = env(x); k = min(int(duree * 100), len(e)); s = np.convolve(e, np.ones(k), 'valid'); return coupe(n, duree, int(s.argmax()) / 100)
def regulier(n, duree):
    x = lire(n, 2); e = env(x); k = min(int(duree * 100), len(e) - 1); best = min(range(0, len(e) - k, 50), key=lambda i: np.log(e[i:i + k] + 1e-6).std() + 0.4 * np.log(e[i:i + k].max() / e[i:i + k].mean())); return x[best * 441:][:k * 441]
# nom: (sources, variantes, durée, niveau dB) — « pas » : découpés frappe par frappe
PAS = {'eau': ('0690', 7, .55), 'terre': ('1117', 8, .34), 'gravier': ('0510', 6, .36), 'route': ('0514', 7, .3), 'pave': ('1318', 7, .3), 'neige': ('2890', 8, .4), 'gel': ('0882', 7, .36), 'feuilles': ('2889', 8, .38), 'brindilles': ('1301', 7, .34), 'herbe': ('0854', 8, .34), 'hautes': ('1024', 7, .38), 'eau': ('0690', 7, .45), 'pierre': ('0606', 6, .32), 'bois': ('1845', 7, .34), 'boue': ('0495', 7, .4), 'sable': ('0855', 7, .38)}
COURTS = {  # nom: ([(source, départ ou None ou 'fort')…], durée, dB)
 'plouf': (['1519', '1529', '1530', '1532'], 1.9, -17), 'saut': (['1839', '1841'], .9, -20), 'foule': ([('3519', 'fort'), ('0236', 'fort')], 5, -19), 'bravo': (['0812', '0813'], 5, -19), 'applaudir': ([('3517', 'fort')], 7, -20),
 'rires': (['2092', '1660'], 3.2, -20), 'enfants': (['1148', '1149', '1150'], 4.5, -21), 'tambour': (['2400', '2401'], 3, -19), 'bavarde': ([('1346', 20), ('1346', 90), ('0527', 'fort')], 3.4, -24), 'sifflet': (['1017'], 1.4, -23), 'clarine': (['0292', '0293'], 3.5, -23),
 'zip': (['1861', '0270'], 1, -22), 'gorgee': ([('3247', 2.84), ('3247', 3.68), ('3247', 4.57), ('3247', 5.51), ('3249', 5.17)], .42, -25), 'expire': ([('3247', 7.76), ('3249', 7.9)], .9, -29), 'verser': (['1242'], 3, -24), 'vue': (['2079'], 4, -27), 'tissu': (['0013'], 2, -24), 'velcro': (['0629'], 1.4, -25), 'chien': (['1547', ('0916', 'fort')], 2.2, -20), 'chiens': ([('2954', 'fort')], 6, -21),
 'aie': ([('0486', None)], 1, -22), 'feuilles': (['0137'], 1.6, -23), 'photo': (['2394', '2395'], .5, -22), 'rafale': (['3022'], 2.3, -24), 'souffle': ([('1103', 'fort')], 3.4, -23), 'souffleF': ([('1345', 'fort')], 3.4, -23), 'pierres': ([('1022', 'fort')], 4.5, -20), 'vaches': (['2382', '2383', '2384'], 2.8, -20),
 'croque': (['1113', '3083', '1594'], 1.6, -22), 'croustille': (['0407', ('1430', 'fort')], 1.8, -24), 'chat': (['1889', '1890', '1891'], 1.4, -23), 'goelands': ([('2573', 'fort'), ('2573', 30)], 5, -23), 'chevres': (['0279', '0280', '1380'], 1.3, -21), 'moutons': (['2343', '2345'], 1, -21), 'vagues': ([('2564', 'fort')], 6, -21),
 'sable': (['0855'], .5, -23), 'toux': (['2181', '2182', '1657'], 1.8, -22), 'vapeur': ([('3016', 'fort')], 5, -23), 'gronde': (['3113'], 5, -17), 'tonnerre': (['3114', ('3116', 'fort')], 9, -20), 'neige': ([('3363', 'fort')], 1.2, -22), 'glace': (['2205', '2206', '2207'], 1.2, -20), 'glisse': ([('3363', 3)], 3.5, -22), 'soupir': (['1405'], 1.6, -24),
 'chute': (['2452', '2453', '2454'], 1.4, -17), 'cochon': (['1658', '1659'], 2, -21), 'tape': (['0811'], .4, -19), 'envol': ([('0573', 'fort')], 5, -24), 'atterrir': ([('0572', 'fort')], 4, -25), 'boule': (['2453'], .5, -22), 'gel': (['1221'], .7, -25),
 'depart': (['1997'], .33, -14), 'fanfare': ([('2682', 'fort')], 14, -19), 'corne': (['0972'], 3, -21), 'fete': (['1553', '1554'], 1.3, -22), 'feuArtifice': ([('0831', 'fort')], 8, -21), 'eglise': (['0830'], 7, -24), 'brume': ([('1048', None)], 3.6, -22), 'bateau': (['0261'], 6, -24),
 'oiseau': ([('0222', 'fort'), ('0222', 20), '3474', ('0999', 'fort')], 3.3, -26), 'envolee': (['2891', '2893'], 2, -23), 'corbeau': (['3461', '3462', '2764'], 2, -25), 'hibou': (['1763'], 4, -27), 'buse': (['0956'], 4, -26), 'rafaleVent': ([('0147', 'fort'), ('0904', 'fort')], 7, -24), 'drapeau': ([('1632', 'fort')], 4, -26), 'arbre': (['3594'], 1.6, -23),
 'crayon': (['0613'], .4, -27), 'page': (['2211', '1413', '2214'], 1.1, -25), 'argent': (['0193'], 1.2, -25), 'caisse': (['1417'], 1.2, -28), 'montre': (['2254'], .39, -28), 'gong': (['1482'], 6, -23), 'bol': (['2553'], 7, -25), 'carillon': (['2705'], 4, -25)}
LONGS = {  # ambiances en boucle : source, durée, dB, filtre
 'village': ('2968', 22, -31, 0), 'marche': ('0527', 22, -30, 0), 'foret': ('0905', 24, -31, 0), 'sousbois': ('1348', 24, -31, 0), 'campagne': ('1911', 24, -31, 0), 'alpage': ('0010', 24, -32, 0), 'troupeau': ('3220', 22, -31, 0), 'vent': ('0146', 22, -30, 0), 'crete': ('0904', 24, -29, 0), 'siffle': ('0147', 22, -32, 0), 'mats': ('2443', 22, -32, 0), 'mer': ('0265', 22, -29, 0), 'ressac': ('2564', 24, -29, 0), 'port': ('2571', 24, -30, 0),
 'cigales': ('3002', 20, -34, 0), 'grillons': ('1020', 18, -36, 0), 'grenouilles': ('0997', 22, -35, 0), 'soir': ('3203', 24, -32, 0), 'nuit': ('1400', 14, -34, 0), 'pluie': ('1289', 20, -29, 0), 'averse': ('2679', 18, -28, 0), 'ruisseau': ('1354', 18, -27, 0), 'torrent': ('0213', 18, -27, 0), 'public': ('3515', 24, -27, 0), 'coeur': ('1929', 14, -24, 180), 'essouffle': ('1103', 16, -27, 0), 'essouffleF': ('1345', 18, -27, 0), 'lave': ('0904', 20, -30, 260), 'neigeTombe': ('1450', 20, -33, 0), 'grelots': ('0585', 14, -27, 0), 'bouillon': ('0150', 14, -31, 0)}
def ecrire(nom, x, debit):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(F), '-ac', str(x.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', debit, '-map_metadata', '-1', f'{DEST}/{nom}.mp3'], input=np.clip(x, -1, 1).astype(np.float32).tobytes()); assert p.returncode == 0
T = {}
def cases(nom, l, duree, db, debit='80k', sortie=.06):
    case = round(duree + .08, 2); X = np.zeros((int(case * F) * len(l), 1), np.float32)
    for i, x in enumerate(l): x = niveau(fondu(x.copy(), .004, min(sortie, len(x) / F / 3)), db); o = int(i * case * F) + int(.03 * F); X[o:o + len(x)] = x[:len(X) - o]
    ecrire(nom, X, debit); T[nom] = [len(l), case]
def pas(o): n, (s, k, d) = o; cases('patauge' if n == 'eau' else 'pas-' + n, frappes(s, k, d), d, -21 if n == 'eau' else -23, '64k', .12)
def court(o):
    n, (l, d, db) = o; r = []
    for s in l: s, a = s if isinstance(s, tuple) else (s, None); r.append(fort(s, d) if a == 'fort' else coupe(s, d, a))
    cases(n, r, d, db, '80k', .5 if d > 1.5 else .08)
def long(o): n, (s, d, db, f) = o; x = regulier(s, d); x = grave(x, f) if f else x; ecrire('fond-' + n, niveau(x, db), '72k'); T['fond-' + n] = [0, round(len(x) / F, 2)]
with ThreadPoolExecutor(4) as E:
    for f, t in ((pas, PAS), (court, COURTS), (long, LONGS)): list(E.map(f, t.items()))
T['sifflote'] = [2, 5.2]  # fabriqué à part, par outils/sifflote.py
T |= {'fond-clameur': [0, 24], 'fond-cloches': [0, 24], 'cris': [6, 3.6]}  # fabriqués à part, par outils/clameur.py
T = dict(sorted(T.items()))
open(os.path.join(RACINE, 'src/affichage/sonsTable.ts'), 'w').write('/** Écrit par outils/sons.py. Chaque son : nombre de variantes (0 : ambiance en boucle), durée d’une case en secondes. */\nexport const SONS: Record<string, [number, number]> = ' + json.dumps(T, ensure_ascii=False) + ';\n')
