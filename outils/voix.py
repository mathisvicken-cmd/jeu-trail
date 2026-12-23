"""Range les voix du jeu. Usage : python outils/voix.py <dossier des wav> <racine du jeu>
Les wav (un par clé de src/donnees/repliques.json) viennent d'outils/voix-fabriquer.py (Qwen3-TTS, Apache 2.0).
Ici : silences coupés, volume égalisé, mp3 mono léger dans public/voix/, la durée de chaque réplique et l'instant du « Partez »."""
import json, os, subprocess, sys
import numpy as np
SRC, RACINE = sys.argv[1:3]; F = 24000; D = os.path.join(RACINE, 'public/voix'); os.makedirs(D, exist_ok=True); R = json.load(open(os.path.join(RACINE, 'src/donnees/repliques.json'))); TOP = {}; DUREE = {}; TOTAL = 0
for f in os.listdir(D):
    if f[:-4] not in R: os.remove(os.path.join(D, f))
for i, r in R.items():
    p = os.path.join(SRC, i + '.wav')
    if not os.path.exists(p): print('manque', i); continue
    filtre = 'highpass=f=70'
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-af', filtre, '-ac', '1', '-ar', str(F), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy()
    n = F // 100; e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); plein = np.where(e > max(.004, e.max() * .03))[0]; a = max(0, plein[0] - 5) * n; b = min(len(e), plein[-1] + 14) * n; x = x[a:b]; e = e[a // n:b // n]
    fort = e[e > e.max() * .15]; x *= 10 ** (-19 / 20) / np.sqrt((fort ** 2).mean()); x = np.tanh(x * 1.05) * .95; x[:120] *= np.linspace(0, 1, 120); x[-900:] *= np.linspace(1, 0, 900)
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
