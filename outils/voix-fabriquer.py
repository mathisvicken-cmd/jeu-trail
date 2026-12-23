"""Fabrique les voix du jeu avec Qwen3-TTS (Apache 2.0), sur un ordinateur sans carte graphique. Compter une à deux heures.
  python outils/repliques.py jeu.json                       les textes, avec la voix de chacun
  python outils/voix-fabriquer.py references <dossier> [n]    n essais de voix par personnage (3)
  -> garder un essai par personnage sous le nom <personnage>.wav : hauteur proche de `hauteur`, texte bien dit
  python outils/voix-fabriquer.py etats <dossier des références> [n]   le coureur essoufflé, heureux, blessé, à bout (même personne, n essais)
  -> garder un essai par état sous le nom moiH_souffle.wav, moiF_bout.wav…
  python outils/voix-fabriquer.py repliques jeu.json <dossier des références> <dossier des wav> [ids...]
  python outils/voix.py <dossier des wav> .                 dans le jeu
Pourquoi deux temps : décrire la voix à chaque phrase change de personne à chaque phrase. Ici le modèle « Base » continue l'enregistrement de référence
(même timbre) en suivant une consigne de jeu. Les consignes se donnent en anglais : en français le moteur ne les suit pas.
L'émotion vient de l'enregistrement de référence bien plus que de la consigne : le coureur en a donc un par état (troisième colonne de voix-consignes.txt).
Aucune voix réelle n'est imitée : les références sont inventées à partir d'une description (outils/voix-personnages.json)."""
import json, os, re, sys, time
import numpy as np, soundfile as sf, torch
from qwen_tts import Qwen3TTSModel
ICI = os.path.dirname(os.path.abspath(__file__)); P = json.load(open(ICI + '/voix-personnages.json')); LOT = 8
K = {l.split('|')[0]: (l.strip().split('|')[1:] + ['calme'])[:2] for l in open(ICI + '/voix-consignes.txt') if l.strip()}
charger = lambda nom: Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-' + nom, device_map='cpu', dtype=torch.bfloat16)
ETATS = {  # comment il parle dans cet état, et la phrase qu'il dit pour la référence
    'souffle': ('Running uphill, very out of breath: panting, audible gasps for air between every few words, broken rhythm, breathy weak projection, words pushed out on the exhale.', 'Attends… attends, deux secondes… Ouf… C’est raide… c’est raide, là. Je… je reprends mon souffle… et on y va.'),
    'bout': ('Completely exhausted after hours of running: voice cracked, weak, almost whispering, trembling, long exhausted sighs, on the verge of tears, slow.', 'Non… J’en peux plus, là… J’ai plus rien. Plus rien dans les jambes… Pourquoi je fais ça, moi… pourquoi…'),
    'joie': ('Overjoyed and out of breath: laughing while speaking, voice bright and rising, almost shouting with happiness, spontaneous.', 'Oh là là, mais c’est pas vrai ! C’est pas vrai, regarde ça ! Ah ah ! Allez, allez, on y est, on y est !'),
    'mal': ('In sharp pain, wincing: clenched teeth, groaning, breath caught, tense strained voice.', 'Aïe ! Aïe, aïe, aïe… Ah, la vache… Doucement… doucement… Ah, ça tire, ça tire…')}
def references(dossier, n=3):
    os.makedirs(dossier, exist_ok=True); m = charger('VoiceDesign'); L = sorted([(v, i) for v in P for i in range(int(n))], key=lambda x: len(P[x[0]]['texte']))
    for a in range(0, len(L), LOT):
        l = L[a:a + LOT]; torch.manual_seed(a); w, sr = m.generate_voice_design(text=[P[v]['texte'] for v, _ in l], language=['French'] * len(l), instruct=[P[v]['reference'] + ' French native speaker without foreign accent.' for v, _ in l], max_new_tokens=160)
        for (v, i), x in zip(l, w): sf.write(f'{dossier}/{v}_{i}.wav', x.astype('float32'), sr)
        print(a + len(l), '/', len(L), flush=True)
def dire(m, textes, refs, consignes, maxi=230):
    """refs : (onde, fréquence, texte dit[, onde du timbre]). Le modèle poursuit chaque référence, avec sa consigne ; le timbre peut venir d'un autre enregistrement de la même personne."""
    codes = [m.model.speech_tokenizer.encode([x.astype(np.float32)], sr=sr).audio_codes[0] for x, sr, *_ in refs]; base = m.model.tts_model_type == 'base'; spk = [m.create_voice_clone_prompt(ref_audio=((r[3] if len(r) > 3 else r[0]).astype(np.float32), r[1]), ref_text=r[2])[0].ref_spk_embedding for r in refs] if base else [None] * len(refs); n = len(textes)
    if not base: m.model.generate_speaker_prompt = lambda p: [None] * n
    out, _ = m.model.generate(input_ids=m._tokenize_texts([m._build_assistant_text(t) for t in textes]), instruct_ids=[m._tokenize_texts([m._build_instruct_text(c)])[0] for c in consignes], ref_ids=[m._tokenize_texts([m._build_ref_text(r[2])])[0] for r in refs], voice_clone_prompt=dict(ref_code=codes, ref_spk_embedding=spk, x_vector_only_mode=[False] * n, icl_mode=[True] * n), languages=['French'] * n, non_streaming_mode=True, **m._merge_generate_kwargs(max_new_tokens=maxi))
    w, sr = m.model.speech_tokenizer.decode([{'audio_codes': torch.cat([c, o.to(c.device)])} for c, o in zip(codes, out)]); return [x[int(len(c) / (len(c) + len(o)) * len(x)):] for x, c, o in zip(w, codes, out)], sr
def etats(dref, n=3):
    m = charger('VoiceDesign'); L = [(v, e, i) for i in range(int(n)) for e in ETATS for v in ('moiH', 'moiF')]
    for a in range(0, len(L), LOT):
        l = L[a:a + LOT]; torch.manual_seed(500 + a); w, sr = dire(m, [ETATS[e][1] for _, e, _ in l], [(*sf.read(f'{dref}/{v}.wav'), P[v]['texte']) for v, _, _ in l], [P[v]['joue'] + ' French native speaker. ' + ETATS[e][0] for v, e, _ in l], 260)
        for (v, e, i), x in zip(l, w): sf.write(f'{dref}/{v}_{e}_{i}.wav', x.astype('float32'), sr)
def repliques(jeu, dref, dossier, *ids):
    J = json.load(open(jeu)); os.makedirs(dossier, exist_ok=True); m = charger('Base'); t = time.time(); C = lambda k: K[re.sub(r'\.[HF]$', '', k)]; A = {v: (*sf.read(f'{dref}/{v}.wav'), P[v]['texte']) for v in {q['voix'] for q in J.values()}}
    def ref(k): v, e = J[k]['voix'], C(k)[1]; return A[v] if e == 'calme' else (*sf.read(f'{dref}/{v}_{e}.wav'), ETATS[e][1], A[v][0])
    ks = [k for k in sorted(J, key=lambda k: len(J[k]['texte'])) if (not ids or k in ids) and not os.path.exists(f'{dossier}/{k}.wav')]
    for i in range(0, len(ks), LOT):
        l = ks[i:i + LOT]; torch.manual_seed(int(time.time())); w, sr = dire(m, [J[k]['texte'] for k in l], [ref(k) for k in l], [P[J[k]['voix']]['joue'] + ' French native speaker. ' + C(k)[0] + '. Spontaneous, natural.' for k in l])
        for k, x in zip(l, w): sf.write(f'{dossier}/{k}.wav', x.astype('float32'), sr)
        print(i + len(l), '/', len(ks), round(time.time() - t), 's', flush=True)
if __name__ == '__main__': {'references': references, 'repliques': repliques}[sys.argv[1]](*sys.argv[2:])
