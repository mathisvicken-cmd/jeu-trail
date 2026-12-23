"""Range les voix du jeu. Usage : python outils/voix.py <dossier des wav> <racine du jeu>
Les wav (un par clé de src/donnees/repliques.json) viennent d'outils/voix-fabriquer.py (Qwen3-TTS, Apache 2.0).
Ici : silences coupés, volume égalisé, mp3 mono léger dans public/voix/, la durée de chaque réplique et l'instant du « Partez »."""
import json, os, subprocess, sys
import numpy as np
SRC, RACINE = sys.argv[1:3]; F = 24000; D = os.path.join(RACINE, 'public/voix'); os.makedirs(D, exist_ok=True); R = json.load(open(os.path.join(RACINE, 'src/donnees/repliques.json'))); TOP = {}; DUREE = {}; TOTAL = 0
# Le coureur garde ses nuances : la troisième colonne des consignes dit son état, donc à quel volume il parle (en décibels).
ETAT = {l.split('|')[0]: l.strip().split('|')[2] for l in open(os.path.join(RACINE, 'outils/voix-consignes.txt')) if l.count('|') > 1}; FORCE = {'calme': -1, 'souffle': -.5, 'joie': 1.5, 'mal': 0, 'bout': -4}
def lire(p, filtre='anull'): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-af', filtre, '-ac', '1', '-ar', str(F), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy()
def prises_d_air(nom, debuts):
    """De vraies inspirations, découpées dans l'enregistrement de halètement du jeu : (début, fin) en secondes."""
    x = lire(os.path.join(RACINE, f'public/sons/{nom}.mp3')); return [x[int(a * F):int(b * F)] for a, b in debuts]
AIR = {'H': prises_d_air('fond-essouffle', [(.74, 1.25), (2.15, 2.68), (3.53, 4.05), (6.37, 6.83), (9.29, 9.77), (13.55, 14.02)]), 'F': prises_d_air('fond-essouffleF', [(2.36, 3.24), (4.44, 5.38), (6.72, 7.64), (9.01, 10.0), (11.39, 12.35)])}
def respirer(x, genre, etat, cle):
    """À la peine ou à bout, il reprend de l'air avant de parler et dans ses silences, sans jamais couvrir un mot."""
    n = F // 100; e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); vide = np.convolve(e < e.max() * .035, np.ones(3), 'same') > 2; voix = np.sqrt((e[e > e.max() * .15] ** 2).mean()); g = 10 ** ((-10 if etat == 'souffle' else -13) / 20) * voix; k = sum(map(ord, cle)); trous = []; d = None
    for i in range(len(vide) + 1):
        v = i < len(vide) and vide[i]
        if v and d is None: d = i
        if not v and d is not None:
            if d > 3 and i < len(vide) and i - d >= 26: trous.append((d * n, i * n))
            d = None
    y = np.concatenate([np.zeros(int(.42 * F), np.float32), x]); dec = len(y) - len(x)
    for j, (a, b) in enumerate([(-dec, 0)] + trous):
        s = AIR[genre][(k + j) % len(AIR[genre])]; l = min(len(s), b - a - int(.05 * F)); m = (len(s) - l) // 2; s = s[m:m + l] * np.sin(np.linspace(0, np.pi, l)) ** .6; z = b - int(.03 * F) - l + dec; y[z:z + l] += s / np.sqrt((s ** 2).mean()) * g
    return y
for f in os.listdir(D):
    if f[:-4] not in R: os.remove(os.path.join(D, f))
AJOUT = '--ajout' in sys.argv  # ne refait que ce qui se trouve dans le dossier ; le reste garde son fichier et sa durée
if AJOUT:
    s = open(os.path.join(RACINE, 'src/affichage/voixTable.ts')).read(); T_ = [json.loads(x[x.index('{'):x.rindex('}') + 1]) for x in s.split('export const ')[1:]]; TOP.update(T_[0]); DUREE.update({k: v for k, v in T_[1].items() if k in R})
for i, r in R.items():
    p = os.path.join(SRC, i + '.wav')
    if not os.path.exists(p):
        if not AJOUT: print('manque', i)
        continue
    filtre = 'highpass=f=70'
    x = lire(p, filtre)
    n = F // 100; e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); plein = np.where(e > max(.004, e.max() * .03))[0]; a = max(0, plein[0] - 5) * n; b = min(len(e), plein[-1] + 14) * n; x = x[a:b]; e = e[a // n:b // n]
    etat = ETAT.get(i[:-2]) if i[-2:] in ('.H', '.F') else None
    fort = e[e > e.max() * .15]; x *= 10 ** ((-19 + (FORCE[etat] if etat else 0)) / 20) / np.sqrt((fort ** 2).mean()); x = np.tanh(x * 1.05) * .95; x[:120] *= np.linspace(0, 1, 120); x[-900:] *= np.linspace(1, 0, 900)
    if etat in ('souffle', 'bout'): x = respirer(x, i[-1], etat, i)
    if i.startswith('parti.'):
        # Les silences entre « trois », « deux », « un » : le départ se donne au bout du dernier grand silence avant le cri.
        creux = e < e.max() * .06; s = []; d = None
        for k, c in enumerate(creux):
            if c and d is None: d = k
            if not c and d is not None:
                if k - d >= 9: s.append((d, k))
                d = None
        print(i, 'silences', [(round(u / 100, 2), round(v / 100, 2)) for u, v in s]); TOP[i] = round((s[2] if len(s) > 2 else s[-1])[1] / 100, 2) if s else 1.5
    DUREE[i] = round(len(x) / F, 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(F), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', os.path.join(D, i + '.mp3')], input=x.astype(np.float32).tobytes(), check=True); TOTAL += os.path.getsize(os.path.join(D, i + '.mp3'))
open(os.path.join(RACINE, 'src/affichage/voixTable.ts'), 'w').write("/** Écrit par outils/voix.py : à quelle seconde le speaker dit « Partez ». */\nexport const TOP: Record<string, number> = " + json.dumps(TOP) + ';\n/** Durée de chaque réplique (s). */\nexport const DUREE: Record<string, number> = ' + json.dumps(DUREE) + ';\n'); print(len(R), 'répliques', round(TOTAL / 1e6, 2), 'Mo')
