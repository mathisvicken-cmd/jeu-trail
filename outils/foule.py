"""Fabrique le public : enfants, adultes et anciens en habits de tous les jours, à partir des ressources CC0 de MakeHuman.
Usage : python outils/foule.py <dossier des ressources> <dossier de sortie>, puis node outils/foule-alleger.mjs <sortie> public/3d/foule
Chaque personne devient un seul maillage et une seule image. COLOR_0 : part teintable du haut (R), du bas (V), des cheveux (B).
"""
import sys, os, glob, json, struct
from multiprocessing import Pool
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coureur as C
from coureur import A, SRC, OUT, OS, GR, BV, BT, BF, BG, Maille, cible, articulation, lire_obj, mhclo, composantes
V_, P_, S_ = 'clothes/', f'{SRC}/pants01/clothes/', f'{SRC}/shirts01/clothes/'
# Case de chaque matière dans l'image de la personne (x, y, largeur, hauteur).
W, H = 768, 576
CASES = {'tete': (0, 0, 336, 336), 'haut': (336, 0, 432, 336), 'bas': (0, 336, 288, 240), 'cheveux': (288, 336, 240, 240), 'corps': (528, 336, 144, 240), 'chaussures': (672, 336, 96, 120), 'chapeau': (672, 456, 96, 120)}
Q = lambda n, *c: (f'{A}/clothes/{n}', c or None)   # vêtement d'origine MakeHuman, et ses morceaux
CREME = '#e9e3d6'
# genre, âge (parts), origine, poids, muscle, taille, sourire, peau, coiffure, haut, bas, chaussures, chapeau, teintable (haut, bas), cheveux
GENS = {
  'homme1': dict(g='male', a={'young': 1}, o='caucasian', p=.5, m=.5, haut=Q('male_casualsuit05', 'haut'), bas=Q('male_casualsuit05', 'bas'), ch='short04', peau='young_caucasian_male', pieds='shoes02', t=(0, 0)),
  'homme2': dict(g='male', a={'young': .7, 'old': .3}, o='african', p=.6, m=.6, haut=Q('male_casualsuit03', 'haut'), bas=(P_ + 'cortu_cargo_pants', None), ch='short02', peau='middleage_african_male', pieds='shoes02', t=(.5, 1)),
  'homme3': dict(g='male', a={'young': .55, 'old': .45}, o='asian', p=.55, m=.45, haut=(S_ + 'namuhekam_male_polo_shirt', None), bas=(P_ + 'toigo_wool_pants', None), ch='short01', peau='middleage_asian_male', pieds='shoes03', t=(1, 1)),
  'homme4': dict(g='male', a={'young': .6, 'old': .4}, o='caucasian', p=.95, m=.5, haut=(S_ + 'elvs_crude_t-shirt_male', None), bas=Q('male_casualsuit02', 'bas'), ch='short03', peau='middleage_caucasian_male', pieds='shoes06', t=(1, 0)),
  'papi1': dict(g='male', a={'old': 1}, o='caucasian', p=.6, m=.3, haut=(S_ + 'toigo_fisherman_sweater', None), bas=(P_ + 'cortu_cargo_pants', None), ch='short03', peau='old_caucasian_male', pieds='shoes03', chapeau=f'{A}/clothes/fedora01', t=(1, 1), blanc=1),
  'papi2': dict(g='male', a={'old': 1}, o='african', p=.45, m=.35, haut=Q('male_casualsuit01', 'haut'), bas=Q('male_casualsuit01', 'bas'), ch='afro01', peau='old_african_male', pieds='shoes03', t=(.6, 0), blanc=1),
  'femme1': dict(g='female', a={'young': 1}, o='caucasian', p=.4, m=.5, haut=(S_ + 'joepal_crude_t-shirt_female', None), bas=Q('female_casualsuit01', 'bas'), ch='long01', peau='young_caucasian_female', pieds='shoes04', t=(1, 0)),
  'femme2': dict(g='female', a={'young': 1}, o='african', p=.5, m=.5, haut=(S_ + 'toigo_camisole_top', None), bas=(P_ + 'cortu_jeans_shorts', None), ch='afro01', peau='young_african_female', pieds='shoes05', t=(.7, 0)),
  'femme3': dict(g='female', a={'young': .6, 'old': .4}, o='asian', p=.45, m=.4, haut=Q('female_elegantsuit01', 'haut'), bas=(P_ + 'toigo_wool_pants', None), ch='bob01', peau='middleage_asian_female', pieds='shoes04', t=(.5, 1)),
  'femme4': dict(g='female', a={'young': .55, 'old': .45}, o='caucasian', p=.85, m=.4, haut=(S_ + 'toigo_fisherman_sweater', None), bas=(P_ + 'toigo_wool_pants', None), ch='bob02', peau='middleage_caucasian_female', pieds='shoes05', t=(1, 1)),
  'mamie1': dict(g='female', a={'old': 1}, o='caucasian', p=.65, m=.3, haut=(S_ + 'namuhekam_male_polo_shirt', None), bas=(P_ + 'toigo_wool_pants', None), ch='bob02', peau='old_caucasian_female', pieds='shoes05', t=(1, .5), blanc=1),
  'mamie2': dict(g='female', a={'old': 1}, o='asian', p=.4, m=.3, haut=(S_ + 'toigo_fisherman_sweater', None), bas=(P_ + 'cortu_cargo_pants', None), ch='short01', peau='old_asian_female', pieds='shoes04', chapeau=f'{SRC}/hats01/clothes/aethelraed_unraed_cloche_hat', t=(1, 1), blanc=1),
  'garcon1': dict(g='male', a={'child': .8, 'baby': .2}, o='caucasian', p=.5, m=.5, haut=(S_ + 'elvs_crude_t-shirt_male', None), bas=(P_ + 'cortu_cargo_pants', None), ch='short01', peau='young_caucasian_male2', pieds='shoes06', t=(1, 1)),
  'garcon2': dict(g='male', a={'child': .95, 'baby': .05}, o='african', p=.45, m=.5, haut=(S_ + 'toigo_fisherman_sweater', None), bas=Q('male_casualsuit04', 'bas'), ch='short02', peau='young_african_male', pieds='shoes06', t=(1, 0)),
  'fille1': dict(g='female', a={'child': .85, 'baby': .15}, o='caucasian', p=.45, m=.5, haut=(S_ + 'elvs_crude_t-shirt_male', None), bas=(P_ + 'cortu_jeans_shorts', None), ch='ponytail01', peau='young_caucasian_female2', pieds='shoes06', t=(1, 0)),
  'fille2': dict(g='female', a={'child': .6, 'baby': .4}, o='asian', p=.5, m=.5, haut=(S_ + 'joepal_crude_t-shirt_female', None), bas=(P_ + 'toigo_wool_pants', None), ch='bob01', peau='young_asian_female', pieds='shoes06', t=(1, 1)),
}
def corps(q):
    V = BV.copy(); g = q['g']; x = q['p']; pw = {'minweight': max(0, 1 - 2 * x), 'averageweight': 1 - abs(2 * x - 1), 'maxweight': max(0, 2 * x - 1)}; m = q['m']; pm = {'minmuscle': max(0, 1 - 2 * m), 'averagemuscle': 1 - abs(2 * m - 1), 'maxmuscle': max(0, 2 * m - 1)}
    for age, a in q['a'].items():
        for u, k in pm.items():
            for v, l in pw.items():
                if a * k * l > 0: cible(f'macrodetails/universal-{g}-{age}-{u}-{v}', a * k * l, V)
        cible(f'macrodetails/{q["o"]}-{g}-{age}', a, V)
    for n, w in (('mouth-corner-puller', .75), ('mouth-open', .4), ('eyebrows-left-up', .5), ('eyebrows-right-up', .5)): cible(f'expression/units/{q["o"]}/{n}', w, V)
    return V
def image(dossier, mot='diff'):
    l = [p for p in glob.glob(glob.escape(dossier) + '/*.png') + glob.glob(glob.escape(dossier) + '/*.jpg')]; ok = [p for p in l if not any(x in p.lower() for x in ('norm', '_ao', 'height', 'rough'))]; return Image.open(sorted(ok, key=lambda p: 'diff' not in p.lower() and 'color' not in p.lower())[0]).convert('RGBA')
def range_(im, uv, F, case, neutre=False):
    """Découpe dans l'image d'origine ce qui sert vraiment et le pose dans sa case. Rend les nouvelles coordonnées."""
    x, y, w, h = CASES[case]; uv = uv - np.floor(uv[np.unique(F)].min(0) + .02); u = np.c_[uv[:, 0], 1 - uv[:, 1]]; s = u[np.unique(F)]; a, b = np.clip(s.min(0) - .004, 0, 1), np.clip(s.max(0) + .004, 0, 1); b = np.maximum(b, a + .01)
    c = im.crop((int(a[0] * im.width), int(a[1] * im.height), int(np.ceil(b[0] * im.width)), int(np.ceil(b[1] * im.height)))).resize((w, h), Image.LANCZOS)
    if case != 'cheveux': c.putalpha(255)
    if neutre:
        p = np.asarray(c).astype(float); g = p[..., :3].mean(-1); o = p[..., 3] > 128; m = np.percentile(g[o], 70) if case == "cheveux" else np.median(g[g > .35 * g.max()]); g = np.clip(205 * (g / max(20, m)) ** .8, 0, 255); g = np.where(g < 60, 205, g) if case != 'cheveux' else g; p[..., :3] = g[..., None]; c = Image.fromarray(p.astype(np.uint8), 'RGBA')
    m = 1.5; return c, np.c_[(x + m + (u[:, 0] - a[0]) / (b[0] - a[0]) * (w - 2 * m)) / W, (y + m + (u[:, 1] - a[1]) / (b[1] - a[1]) * (h - 2 * m)) / H]
def faire(nom):
    q = GENS[nom]; V = corps(q); sol = V[GR['joint-ground'][0][0]:GR['joint-ground'][0][1] + 1].mean(0)[1]; J = {k: articulation(V, k) for k in OS}; J['Root'] = np.array([0, sol, 0])
    atlas = Image.new('RGBA', (W, H)); P, sup = [], set()
    def ajoute(m, case, im, c=(0, 0, 0), neutre=False):
        i, uv = range_(im, m.uv, m.f, case, neutre); atlas.paste(i, CASES[case][:2]); m.uv = uv; m.c = np.tile(np.array(c, float), (len(m.v), 1)); P.append((case, m))
    def vet(chemin, part=None, vid=True):
        o = glob.glob(glob.escape(chemin) + '/*.obj')[0]; OV, OT, OF, _ = lire_obj(o); v, w, s = mhclo(glob.glob(glob.escape(chemin) + '/*.mhclo')[0], V)
        if part:   # Haut et bas d'un même costume : chaque morceau va du côté où il est le plus.
            c = composantes(OF[..., 0], len(OV)); y = v[:, 1]; mi = J['pelvis'][1] + .2; g = {k: (y[c == k].mean() > mi) for k in set(c[OF[:, 0, 0]])}; t = np.array([g[k] for k in c[OF[:, 0, 0]]]) if len(set(g.values())) > 1 else y[OF[..., 0]].mean(1) > mi - .6; OF = OF[t == (part[0] == 'haut')]
        if vid: sup.update(s)
        m = Maille(v, OT, OF, w); return m
    th, tb = q['t']; hd, hp = q['haut']; bd, bp = q['bas']; bas = vet(bd, bp); haut = vet(hd, hp); N = haut.normales(); yb = haut.v[:, 1].min(); haut.v += N * (.06 + .16 * (1 - C.pas(yb, yb + 1.6, haut.v[:, 1])))[:, None]
    ajoute(bas, 'bas', image(bd), (0, tb, 0), tb >= 1); ajoute(haut, 'haut', image(hd), (th, 0, 0), th >= 1)
    d = f'{A}/clothes/{q["pieds"]}'; ajoute(vet(d), 'chaussures', image(d))
    d = f'{A}/hair/{q["ch"]}'; im = image(d); ch = vet(d, vid=False)
    if q.get('chapeau'):   # Sous un chapeau, les cheveux s'arrêtent au bord.
        c = vet(q['chapeau'], vid=False); c.v += c.normales() * .04; bord = c.v[:, 1].min(); ch.garder(ch.v[ch.f].max(1)[:, 1] < bord + .28); ajoute(c, 'chapeau', image(q['chapeau']))
    ajoute(ch, 'cheveux', im, (0, 0, 1), True)
    # La peau visible : la tête a sa case, le reste du corps une petite. Les yeux sont peints avec la tête.
    cache = np.zeros(len(V), bool); cache[[i for i in sup if i < len(V)]] = True; b = BF[np.char.equal(BG.astype(str), 'body')]; b = b[~cache[b[..., 0]].all(1)]; peau = image(f'{A}/skins/{q["peau"]}'); peau.putalpha(255)
    # La peau juste sous un habit ne se voit pas : on l'enlève, sinon elle perce au coude ou au genou.
    for t in (haut, bas):
        n = t.normales(); dt, it = C.cKDTree(t.v).query(V); cache |= (dt < .55) & (((t.v[it] - V) * n[it]).sum(1) > -.02) & (V[:, 1] < J['neck_01'][1])
    b = b[~cache[b[..., 0]].all(1)]
    ub = BT[b[..., 1]].mean(1); tete = (ub[:, 0] > .645) & (ub[:, 1] > .16)
    # Du corps on ne garde que ce qui peut se voir (cou, bras, mains, jambes) : le tronc, sous les habits, devient une couleur unie.
    lisse = np.asarray(peau.convert('RGB')).astype(float); hh, ww = lisse.shape[:2]; ton = np.median(lisse[int(.3 * hh):int(.4 * hh), int(.25 * ww):int(.4 * ww)].reshape(-1, 3), 0); yy, xx = np.mgrid[0:hh, 0:ww]; k = np.clip(np.minimum.reduce([(yy / hh - .1) / .05, (.86 - yy / hh) / .03, (xx / ww - .08) / .04, (.62 - xx / ww) / .02]), 0, 1)[..., None]; tronc = Image.fromarray((lisse * (1 - k) + ton * k).astype(np.uint8)).convert('RGBA')
    for case, f in (('tete', b[tete]), ('corps', b[~tete])):
        if len(f): ajoute(Maille(V, BT, f, C.W), case, peau if case == 'tete' else tronc)
    y = Maille(*(lambda o: (mhclo(f'{A}/eyes/low-poly/low-poly.mhclo', V)[0], o[1], o[2], mhclo(f'{A}/eyes/low-poly/low-poly.mhclo', V)[1]))(lire_obj(f'{A}/eyes/low-poly/low-poly.obj')))
    ex = (0, 296); ie = Image.open(sorted(glob.glob(f'{A}/eyes/materials/*brown*eye.png') or glob.glob(f'{A}/eyes/materials/*.png'))[0]).convert('RGBA').resize((40, 40)); ie.putalpha(255); atlas.paste(ie, (ex[0], ex[1])); u = np.c_[y.uv[:, 0], 1 - y.uv[:, 1]]; y.uv = np.c_[(ex[0] + 1 + u[:, 0] * 38) / W, (ex[1] + 1 + u[:, 1] * 38) / H]; y.c = np.zeros((len(y.v), 3)); P.append(('yeux', y))
    # Les doigts suivent la main, la nuque suit le cou : 22 os suffisent.
    G = [o for o in OS if not any(x in o for x in ('thumb', 'index', 'middle', 'ring', 'pinky'))]; vers = np.array([G.index(o) if o in G else G.index('hand_' + o[-1]) for o in OS])
    M = {}
    for case, m in P:
        w = np.zeros((len(m.v), len(G)))
        for i, j in enumerate(vers): w[:, j] += m.w[:, i]
        m.w = w; m.uv = np.c_[m.uv[:, 0], 1 - m.uv[:, 1]]; M[case] = m
    ecrire(nom, J, G, M, sol); atlas.save(f'{OUT}/{nom}.png'); return nom, round((V[:13380, 1].max() - sol) * .1, 2), {k: len(m.f) for k, m in M.items()}
def ecrire(nom, J, G, M, sol):
    B = bytearray(); vues, acc, noeuds, mailles = [], [], [], []
    def acces(a, ct, ty, **k):
        while len(B) % 4: B.append(0)
        vues.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': a.nbytes}); B.extend(a.tobytes()); acc.append({'bufferView': len(vues) - 1, 'componentType': ct, 'count': len(a), 'type': ty, **k}); return len(acc) - 1
    for n, m in M.items():
        N = m.normales().astype(np.float32); P = ((m.v - [0, sol, 0]) * .1).astype(np.float32); o = np.argsort(-m.w, axis=1)[:, :4]; w = np.take_along_axis(m.w, o, 1).clip(0); w /= w.sum(1, keepdims=True) + 1e-9; o = np.where(w > 0, o, 0)
        at = {'POSITION': acces(P, 5126, 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': acces(N, 5126, 'VEC3'), 'TEXCOORD_0': acces(np.c_[m.uv[:, 0], 1 - m.uv[:, 1]].astype(np.float32), 5126, 'VEC2'), 'JOINTS_0': acces(o.astype(np.uint16), 5123, 'VEC4'), 'WEIGHTS_0': acces(w.astype(np.float32), 5126, 'VEC4'), 'COLOR_0': acces(m.c.astype(np.float32), 5126, 'VEC3')}
        mailles.append({'name': n, 'primitives': [{'attributes': at, 'indices': acces(m.f.astype(np.uint32).reshape(-1), 5125, 'SCALAR'), 'material': 0}]}); noeuds.append({'name': n, 'mesh': len(mailles) - 1})
    os_ = [[o, *[round(float(x) * .1, 4) for x in J[o] - [0, sol, 0]]] for o in G]
    j = {'asset': {'version': '2.0', 'generator': 'outils/foule.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(noeuds))), 'extras': {'os': os_}}], 'nodes': noeuds, 'meshes': mailles, 'materials': [{'name': nom, 'doubleSided': True}], 'accessors': acc, 'bufferViews': vues}
    while len(B) % 4: B.append(0)
    j['buffers'] = [{'byteLength': len(B)}]; s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    open(f'{OUT}/{nom}.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(B)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with Pool(4) as p:
        for r in p.imap(faire, sys.argv[3:] or list(GENS)): print(*r, flush=True)
