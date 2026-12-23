"""Fabrique les voix du jeu avec Qwen3-TTS (Apache 2.0), sur un ordinateur sans carte graphique. Compter une à deux heures.
  python outils/repliques.py jeu.json                       les textes, avec la voix de chacun
  python outils/voix-fabriquer.py references <dossier> [n]    n essais de voix par personnage (3)
  -> garder un essai par personnage sous le nom <personnage>.wav : hauteur proche de `hauteur`, texte bien dit
  python outils/voix-fabriquer.py repliques jeu.json <dossier des références> <dossier des wav> [ids...]
  python outils/voix.py <dossier des wav> .                 dans le jeu
Pourquoi deux temps : décrire la voix à chaque phrase change de personne à chaque phrase. Ici le modèle « Base » continue l'enregistrement de référence
(même timbre) en suivant une consigne de jeu. Les consignes se donnent en anglais : en français le moteur ne les suit pas.
Aucune voix réelle n'est imitée : les références sont inventées à partir d'une description (outils/voix-personnages.json)."""
import json, os, re, sys, time
import numpy as np, soundfile as sf, torch
from qwen_tts import Qwen3TTSModel
ICI = os.path.dirname(os.path.abspath(__file__)); P = json.load(open(ICI + '/voix-personnages.json')); LOT = 8
K = dict(l.strip().split('|') for l in open(ICI + '/voix-consignes.txt') if l.strip())
charger = lambda nom: Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-' + nom, device_map='cpu', dtype=torch.bfloat16)
def references(dossier, n=3):
    os.makedirs(dossier, exist_ok=True); m = charger('VoiceDesign'); L = sorted([(v, i) for v in P for i in range(int(n))], key=lambda x: len(P[x[0]]['texte']))
    for a in range(0, len(L), LOT):
        l = L[a:a + LOT]; torch.manual_seed(a); w, sr = m.generate_voice_design(text=[P[v]['texte'] for v, _ in l], language=['French'] * len(l), instruct=[P[v]['reference'] + ' French native speaker without foreign accent.' for v, _ in l], max_new_tokens=160)
        for (v, i), x in zip(l, w): sf.write(f'{dossier}/{v}_{i}.wav', x.astype('float32'), sr)
        print(a + len(l), '/', len(L), flush=True)
def dire(m, textes, refs, consignes, maxi=230):
    """refs : (onde, fréquence, texte dit). Le modèle poursuit chaque référence, avec sa consigne."""
    codes = [m.model.speech_tokenizer.encode([x.astype(np.float32)], sr=sr).audio_codes[0] for x, sr, _ in refs]; spk = [m.create_voice_clone_prompt(ref_audio=(x.astype(np.float32), sr), ref_text=t)[0].ref_spk_embedding for x, sr, t in refs]; n = len(textes)
    out, _ = m.model.generate(input_ids=m._tokenize_texts([m._build_assistant_text(t) for t in textes]), instruct_ids=[m._tokenize_texts([m._build_instruct_text(c)])[0] for c in consignes], ref_ids=[m._tokenize_texts([m._build_ref_text(r[2])])[0] for r in refs], voice_clone_prompt=dict(ref_code=codes, ref_spk_embedding=spk, x_vector_only_mode=[False] * n, icl_mode=[True] * n), languages=['French'] * n, non_streaming_mode=True, **m._merge_generate_kwargs(max_new_tokens=maxi))
    w, sr = m.model.speech_tokenizer.decode([{'audio_codes': torch.cat([c, o.to(c.device)])} for c, o in zip(codes, out)]); return [x[int(len(c) / (len(c) + len(o)) * len(x)):] for x, c, o in zip(w, codes, out)], sr
def repliques(jeu, dref, dossier, *ids):
    J = json.load(open(jeu)); os.makedirs(dossier, exist_ok=True); m = charger('Base'); A = {v: (*sf.read(f'{dref}/{v}.wav'), P[v]['texte']) for v in {q['voix'] for q in J.values()}}; t = time.time()
    ks = [k for k in sorted(J, key=lambda k: len(J[k]['texte'])) if (not ids or k in ids) and not os.path.exists(f'{dossier}/{k}.wav')]
    for i in range(0, len(ks), LOT):
        l = ks[i:i + LOT]; torch.manual_seed(int(time.time())); w, sr = dire(m, [J[k]['texte'] for k in l], [A[J[k]['voix']] for k in l], [P[J[k]['voix']]['joue'] + ' French native speaker. ' + K[re.sub(r'\.[HF]$', '', k)] + '. Spontaneous, natural.' for k in l])
        for k, x in zip(l, w): sf.write(f'{dossier}/{k}.wav', x.astype('float32'), sr)
        print(i + len(l), '/', len(ks), round(time.time() - t), 's', flush=True)
if __name__ == '__main__': {'references': references, 'repliques': repliques}[sys.argv[1]](*sys.argv[2:])
