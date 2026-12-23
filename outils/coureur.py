"""Fabrique les coureurs du jeu (corps, tenue, squelette, poids) à partir des ressources CC0 de MakeHuman.
Usage : python outils/coureur.py <dossier des ressources> <dossier de sortie>
Ressources (https://static.makehumancommunity.org/) : mpfb-2.0.6-rc2.zip dans mpfb/, makehuman_system_assets_cc0.zip dans makehuman_system_assets/.
Repère de sortie : mètres, Y en haut, le coureur regarde vers +Z, sa gauche est vers +X. Tous les os ont une rotation nulle au repos.
"""
import sys, json, gzip, struct, io, os
import numpy as np
from scipy.spatial import cKDTree
SRC, OUT = sys.argv[1], sys.argv[2]
D, A = f'{SRC}/mpfb/mpfb/data', f'{SRC}/makehuman_system_assets'

def lire_obj(p):
    V, T, F, G, g = [], [], [], [], ''
    for l in open(p, encoding='utf8'):
        t = l.split()
        if not t: continue
        if t[0] == 'v': V.append([float(x) for x in t[1:4]])
        elif t[0] == 'vt': T.append([float(x) for x in t[1:3]])
        elif t[0] == 'g': g = t[1] if len(t) > 1 else ''
        elif t[0] == 'f':
            c = [(int(x.split('/')[0]) - 1, int(x.split('/')[1]) - 1 if '/' in x and x.split('/')[1] else 0) for x in t[1:]]
            for i in range(1, len(c) - 1): F.append([c[0], c[i], c[i + 1]]); G.append(g)
    return np.array(V), np.array(T), np.array(F), np.array(G)

BV, BT, BF, BG = lire_obj(f'{D}/3dobjs/base.obj')
def cible(nom, w, V):
    with gzip.open(f'{D}/targets/{nom}.target.gz', 'rt') as f:
        for l in f:
            if l[0] in '#\n': continue
            i, x, y, z = l.split(); V[int(i)] += w * np.array([float(x), float(y), float(z)])

def corps(genre):
    V = BV.copy(); g = genre
    for m, w in (('maxmuscle', .3), ('averagemuscle', .7)):
        for p, q in (('minweight', .62), ('averageweight', .38)):
            cible(f'macrodetails/universal-{g}-young-{m}-{p}', w * q, V)
            cible(f'macrodetails/proportions/{g}-young-{m}-{p}-idealproportions', .1 * w * q, V)
            cible(f'macrodetails/height/{g}-young-{m}-{p}-{"maxheight" if g=="male" else "minheight"}', (.12 if g == 'male' else 0) * w * q, V)
    for r in ('caucasian', 'african', 'asian'): cible(f'macrodetails/{r}-{g}-young', 1 / 3, V)
    return V

RIG = json.load(open(f'{D}/rigs/standard/rig.game_engine.json'))
POIDS = json.load(open(f'{D}/rigs/standard/weights.game_engine.json'))['weights']
GR = json.load(open(f'{D}/mesh_metadata/basemesh_vertex_groups.json'))
OS = ['Root']
while len(OS) < len(RIG): OS += [k for k, b in RIG.items() if b['parent'] in OS and k not in OS]
def cube(V, n): a, b = GR[n][0]; return V[a:b + 1].mean(0)
def articulation(V, os_, bout='head'):
    b = RIG[os_][bout]
    if b['strategy'] == 'CUBE': return cube(V, b['cube_name'])
    if b['strategy'] == 'MEAN': return V[b['vertex_indices']].mean(0)
    if b['strategy'] == 'VERTEX': return V[b['vertex_index']]
    raise ValueError(b['strategy'])
W = np.zeros((len(BV), len(OS)))
for k, l in POIDS.items():
    for i, w in l: W[i, OS.index(k)] = w

def mhclo(p, V):
    """Ajuste un vêtement au corps : chaque point suit trois points du corps, plus un décalage mis à l'échelle."""
    ech, refs, sup, mode = np.ones(3), [], set(), ''
    for l in open(p, encoding='utf8'):
        t = l.split()
        if not t or t[0][0] == '#': continue
        if t[0] in ('x_scale', 'y_scale', 'z_scale'):
            k = 'xyz'.index(t[0][0]); ech[k] = abs(V[int(t[1])][k] - V[int(t[2])][k]) / float(t[3])
        elif t[0] == 'verts': mode = 'v'
        elif t[0] == 'delete_verts': mode = 'd'
        elif mode == 'v' and (t[0].lstrip('-').isdigit()):
            refs.append([float(x) for x in t] if len(t) == 9 else [float(t[0])] * 3 + [1, 0, 0, 0, 0, 0])
        elif mode == 'd':
            i = 0
            while i < len(t):
                if i + 2 < len(t) and t[i + 1] == '-': sup.update(range(int(t[i]), int(t[i + 2]) + 1)); i += 3
                else: sup.add(int(t[i])); i += 1
    R = np.array(refs); I = R[:, :3].astype(int); w = R[:, 3:6]
    return (V[I] * w[..., None]).sum(1) + R[:, 6:9] * ech, (W[I] * w[..., None]).sum(1), sup

def composantes(F, n):
    P = np.arange(n)
    def f(x):
        while P[x] != x: P[x] = P[P[x]]; x = P[x]
        return x
    for a, b, c in F: P[f(b)] = f(a); P[f(c)] = f(a)
    return np.array([f(i) for i in range(n)])

class Maille:
    """Sommets déjà dédoublés aux coutures de texture : un indice = une position + une coordonnée de texture."""
    def __init__(s, V, T, F, w):
        u, inv = np.unique(F.reshape(-1, 2), axis=0, return_inverse=True)
        s.src = u[:, 0]; s.v = V[u[:, 0]]; s.uv = T[u[:, 1]] if len(T) else np.zeros((len(u), 2)); s.w = w[u[:, 0]]
        s.f = inv.reshape(-1, 3); s.c = np.ones((len(u), 3))
    def soude(s):
        """Indice de position commun aux sommets confondus, pour des normales lisses par-dessus les coutures."""
        return np.unique(np.round(s.v, 5), axis=0, return_inverse=True)[1].reshape(-1)
    def normales(s):
        k = s.soude(); N = np.zeros((k.max() + 1, 3)); p = s.v[s.f]
        n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
        for j in range(3): np.add.at(N, k[s.f[:, j]], n)
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        return N[k]
    def garder(s, masque):
        s.f = s.f[masque]; u, inv = np.unique(s.f, return_inverse=True); s.f = inv.reshape(-1, 3)
        for a in ('v', 'uv', 'w', 'c', 'src'): setattr(s, a, getattr(s, a)[u])
    def _ajoute(s, paires, t):
        a, b = paires[:, 0], paires[:, 1]; t = np.asarray(t)[:, None]; n = len(s.v)
        for q in ('v', 'uv', 'w', 'c'): x = getattr(s, q); setattr(s, q, np.vstack([x, x[a] * (1 - t) + x[b] * t]))
        s.src = np.concatenate([s.src, s.src[a]]); return n
    def subdivise(s):
        e = np.sort(np.vstack([s.f[:, [0, 1]], s.f[:, [1, 2]], s.f[:, [2, 0]]]), axis=1)
        u, inv = np.unique(e, axis=0, return_inverse=True); n = s._ajoute(u, np.full(len(u), .5)); m = inv.reshape(3, -1).T + n
        a, b, c = s.f.T; x, y, z = m.T
        s.f = np.vstack([np.c_[a, x, z], np.c_[x, b, y], np.c_[z, y, c], np.c_[x, y, z]])
    def coupe(s, d):
        """Ne garde que d > 0, avec un bord net : les triangles à cheval sont recoupés sur la ligne d = 0."""
        nouv, cr = [], {}; L = []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in cr: cr[k] = len(s.v) + len(L); L.append((k[0], k[1], d[k[0]] / (d[k[0]] - d[k[1]])))
            return cr[k]
        for t in s.f:
            p = d[t] > 0; n = p.sum()
            if n == 3: nouv.append(t)
            elif n:
                i = int(np.argmax(p)) if n == 1 else (int(np.argmin(p)) + 1) % 3
                a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]
                if n == 1: nouv.append([a, mid(a, b), mid(a, c)])
                else: x, y = mid(b, c), mid(a, c); nouv += [[a, b, x], [a, x, y]]
        if L: L = np.array(L); s._ajoute(L[:, :2].astype(int), L[:, 2])
        s.f = np.array(nouv); d = np.concatenate([d, np.zeros(len(L))]); u = np.unique(s.f); s.garder(np.ones(len(s.f), bool)); return d[u]

def lisse(m, it=8, l=.5, pts=None):
    k = m.soude(); n = k.max() + 1; P = np.zeros((n, 3)); P[k] = m.v
    e = np.unique(np.sort(np.vstack([k[m.f[:, [0, 1]]], k[m.f[:, [1, 2]]], k[m.f[:, [2, 0]]]]), axis=1), axis=0)
    for _ in range(it):
        S = np.zeros((n, 3)); c = np.zeros(n); np.add.at(S, e[:, 0], P[e[:, 1]]); np.add.at(S, e[:, 1], P[e[:, 0]]); np.add.at(c, e[:, 0], 1); np.add.at(c, e[:, 1], 1)
        P += l * (S / np.maximum(c, 1)[:, None] - P)
    m.v = P[k]
pas = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def fabriquer(genre):
    V = corps(genre); sol = V[GR['joint-ground'][0][0]:GR['joint-ground'][0][1] + 1].mean(0)[1]
    J = {k: articulation(V, k) for k in OS}; J['Root'] = np.array([0, sol, 0]); J['bout'] = articulation(V, 'head', 'tail')
    M, sup = {}, set()
    def vet(chemin, compo=None, vid=True):
        n = chemin.split('/')[-1]; OV, OT, OF, _ = lire_obj(f'{A}/{chemin}/{n}.obj'); P, w, s = mhclo(f'{A}/{chemin}/{n}.mhclo', V)
        if compo is not None:
            c = composantes(OF[..., 0], len(OV)); r = sorted(set(c[OF[:, 0, 0]]), key=lambda x: -(c == x).sum()); g = [r[i] for i in compo]
            OF = OF[np.isin(c[OF[:, 0, 0]], g)]
        if vid: sup.update(s)
        return Maille(P, OT, OF, w)
    # Tee-shirt et short (le short vient d'un pantalon coupé à mi-cuisse et élargi)
    haut = vet('clothes/male_casualsuit04', [1]) if genre == 'male' else vet('clothes/female_casualsuit02', [1])
    bas = vet('clothes/male_casualsuit04', [0], vid=False)
    genou, hanche = J['calf_l'][1], J['thigh_l'][1]
    ourlet = genou + (hanche - genou) * (.38 if genre == 'male' else .57)
    bas.subdivise(); bas.garder(bas.v[bas.f].mean(1)[:, 1] > genou + .4); lisse(bas, 4); N = bas.normales()
    cote = np.sign(bas.v[:, 0]); axe = np.where(cote[:, None] > 0, J['thigh_l'], J['thigh_r']); ax2 = np.where(cote[:, None] > 0, J['calf_l'], J['calf_r'])
    t = np.clip((axe[:, 1] - bas.v[:, 1]) / (axe[:, 1] - ax2[:, 1]), 0, 1)[:, None]; r = bas.v - (axe + (ax2 - axe) * t); r[:, 1] = 0
    dehors = pas(-.2, .5, r[:, 0] * cote)[:, None]
    bas.v += r * ((.02 if genre == 'male' else .0) + (.24 if genre == 'male' else .16) * pas(.05, .55, t)) * (.35 + .65 * dehors) + N * .03
    ceinture = pas(J['pelvis'][1] - .1, J['pelvis'][1] + .5, bas.v[:, 1]); N = bas.normales(); bas.v -= N * .13 * ceinture[:, None]
    lisse(bas, 3); bas.coupe(bas.v[:, 1] - ourlet)
    # Le tee-shirt retombe librement par-dessus le short
    b0 = haut.v[:, 1].min(); bh = 1 - pas(b0, b0 + 1.5, haut.v[:, 1]); haut.v += haut.normales() * (.05 + (.13 if genre == 'male' else .25) * bh)[:, None]
    if genre == 'female': haut.v[:, 1] -= .55 * bh
    haut.v[:, 1] = np.where(haut.v[:, 1] < haut.v[:, 1].min() + .12, haut.v[:, 1].min(), haut.v[:, 1])
    # Coureuse : débardeur de course, épaules nues, un peu cintré
    if genre == 'female':
        haut.subdivise(); e0 = abs(J['upperarm_l'][0]); hy = J['upperarm_l'][1]; ax = np.abs(haut.v[:, 0])
        haut.coupe(e0 * (.97 - .16 * pas(hy - 1.6, hy + .1, haut.v[:, 1]) + .12 * pas(hy - 1.4, hy - 2.2, haut.v[:, 1])) - ax)
        taille = np.exp(-((haut.v[:, 1] - J['spine_02'][1]) / .8) ** 2); haut.v[:, 0] *= 1 - .05 * taille
    # Gilet de trail : découpé dans une copie lissée du tee-shirt, épaissi, bombé dans le dos
    g = Maille.__new__(Maille); g.__dict__.update({k: v.copy() for k, v in haut.__dict__.items()})
    g.garder(np.abs(g.v[g.f].mean(1)[:, 0]) < abs(J['upperarm_l'][0]) * 1.02); lisse(g, 10); g.subdivise(); g.subdivise(); lisse(g, 6)
    x, y, z = np.abs(g.v[:, 0]), g.v[:, 1], g.v[:, 2]; yb, yh = J['spine_01'][1], J['upperarm_l'][1]; h = (y - yb) / (yh - yb); zc = J['spine_03'][2]
    ep = abs(J['upperarm_l'][0]); dos = z < zc - .15
    H = yh - yb
    bande = lambda v, a, b: np.minimum(v - a, b - v)
    col = x - ep * (.30 * pas(.72, .98, h) - .06)                        # échancrure du cou
    sangle = np.minimum(bande(x, .22 * ep, .66 * ep), 9)                 # bretelles
    devant = np.minimum(sangle, (h - .18) * H)
    arriere = np.minimum(np.minimum((h - .12) * H, ep * (.88 - .22 * pas(.62, .92, h)) - x), np.where(h > .7, x - ep * (.30 * pas(.80, 1.0, h) - .06), 9))
    aile = np.minimum(bande(h * H, .24 * H, .56 * H), x - .30 * ep)      # flancs
    d = np.where(dos, np.maximum(arriere, aile), np.maximum(devant, aile))
    k = g.soude(); 
    for _ in range(9):
        S = np.zeros(k.max() + 1); c = np.zeros(k.max() + 1); np.add.at(S, k[g.f], d[g.f].mean(1)[:, None].repeat(3, 1)); np.add.at(c, k[g.f], 1); d = (S / np.maximum(c, 1))[k]
    d = g.coupe(d); N = g.normales(); x, y, z = np.abs(g.v[:, 0]), g.v[:, 1], g.v[:, 2]; h = (y - yb) / H
    bord = np.sqrt(np.clip(1 - (1 - np.clip(d / .16, 0, 1)) ** 2, 0, 1)); dz = pas(zc - .1, zc - .7, z)
    poche = dz * pas(.17, .34, h) * (1 - pas(.80, 1.0, h)) * (1 - pas(.42 * ep, .74 * ep, x))
    basp = dz * bande(h, .16, .44).clip(0) / .14
    e = .035 + bord * (.10 + .50 * poche + .16 * np.clip(basp, 0, 1)); N[:, 1] *= 1 - .6 * dz; g.v += N * e[:, None]
    # Jamais sous le tissu : on repousse ce qui s'enfonce dans le tee-shirt
    fin = Maille.__new__(Maille); fin.__dict__.update({k: v.copy() for k, v in haut.__dict__.items()}); fin.subdivise(); fin.subdivise(); fn = fin.normales()
    for _ in range(2):
        _, i = cKDTree(fin.v).query(g.v); s = ((g.v - fin.v[i]) * fn[i]).sum(1); g.v += fn[i] * np.clip(.02 + .13 * bord - s, 0, .6)[:, None]
    lisse(g, 1)
    g.w = (lambda s: s / s.sum(1, keepdims=True))(g.w * np.array([0 if o.startswith(('upperarm', 'lowerarm', 'neck', 'head')) else 1 for o in OS]) + 1e-9)
    teinte = np.clip(poche * 1.6, 0, 1); g.c = np.c_[teinte, np.clip(bord, 0, 1), h.clip(0, 1)]   # R : toile de couleur, V : bord, B : hauteur
    M['haut'], M['short'], M['gilet'] = haut, bas, g
    s6 = vet('clothes/shoes06'); c = composantes(s6.soude()[s6.f], len(s6.v))[s6.soude()]
    # Chaussettes : les deux morceaux qui montent plus haut que la cheville
    top = {k: s6.v[c == k][:, 1].max() for k in set(c)}; lim = J['foot_l'][1] + .7; ch = np.array([top[k] > lim for k in c])
    so = Maille.__new__(Maille); so.__dict__.update({k: v.copy() for k, v in s6.__dict__.items()}); so.garder(ch[so.f[:, 0]]); s6.garder(~ch[s6.f[:, 0]])
    so.coupe(J['foot_l'][1] + .95 - so.v[:, 1]); M['chaussettes'], M['chaussures'] = so, s6
    yeux = vet('eyes/low-poly', vid=False); M['yeux'] = yeux
    for n in (['short02', 'short04', 'afro01'] if genre == 'male' else ['ponytail01', 'braid01', 'bob01', 'afro01']): M['cheveux_' + n] = vet('hair/' + n, vid=False)
    M['sourcils'] = vet('eyebrows/' + ('eyebrow001' if genre == 'male' else 'eyebrow006'), vid=False); M['cils'] = vet('eyelashes/eyelashes01', vid=False)
    # Peau visible seulement
    b = BF[np.char.equal(BG.astype(str), 'body')]
    # Le bas des jambes et les bras restent visibles : on n'enlève que ce qui est caché par le haut, le short et les chaussures.
    cache = np.zeros(len(V), bool); cache[[i for i in sup if i < len(V)]] = True
    jambe = (V[:, 1] < ourlet + 1.1) & (V[:, 1] > J['foot_l'][1] + .5) & (np.abs(V[:, 0]) < abs(J['hand_l'][0]) - .1); cache[jambe] = False
    if genre == 'female': cache[W[:, [i for i, o in enumerate(OS) if o.startswith(('upperarm', 'lowerarm', 'clavicle', 'neck'))]].sum(1) > .22] = False
    # Au bord des emmanchures et du col, la peau continue sous le tissu : sinon on voit au travers du corps quand le bras se lève.
    kh = haut.soude(); ar = np.sort(np.vstack([kh[haut.f[:, [0, 1]]], kh[haut.f[:, [1, 2]]], kh[haut.f[:, [2, 0]]]]), axis=1); ua, na = np.unique(ar, axis=0, return_counts=True); P1 = np.zeros((kh.max() + 1, 3)); P1[kh] = haut.v; bords = P1[np.unique(ua[na == 1])]; bords = bords[bords[:, 1] > J['spine_02'][1] + .3]
    db, _ = cKDTree(bords).query(V); buste = (V[:, 1] > J['spine_02'][1]) & (V[:, 1] < J['head'][1]) & cache; montre = buste & (db < 1.1) & (genre == 'female'); cache[montre] = False
    dt, it = cKDTree(haut.v).query(V); Nb = Maille(V, BT, BF[np.char.equal(BG.astype(str), 'body')], W); nb = np.zeros_like(V); nb[Nb.src] = Nb.normales(); V = V - nb * (montre & (dt < .6) & (db > .12))[:, None] * .07
    cache |= (V[:, 1] < J['thigh_l'][1] + .9) & (V[:, 1] > ourlet + 1.1) & (np.abs(V[:, 0]) < abs(J['hand_l'][0]) - .6)
    peau = Maille(V, BT, b[~cache[b[..., 0]].all(1)], W); M['peau'] = peau
    # Casquette : une coque sur le crâne, plus une visière
    crane = Maille(V, BT, b, W); tete = J['bout']; cy = V[:, 1].max(); front = V[(np.abs(V[:, 0]) < .2) & (V[:, 1] > cy - 1.2)][:, 2].max()
    crane.garder((crane.v[crane.f].mean(1)[:, 1] > cy - 1.5)); crane.subdivise(); lisse(crane, 6)
    zf = crane.v[:, 2]; ligne = cy - .98 + .10 * pas(-.5, 1.2, zf); crane.coupe(crane.v[:, 1] - ligne); N = crane.normales(); crane.v += N * .13; lisse(crane, 5)
    ov = crane.v; bas_y = ov[:, 1].min(); F0 = ov[np.abs(ov[:, 0]) < .12][:, 2].max(); vis_v, vis_f = [], []
    n1, n2 = 14, 5; la = .66
    for i in range(n1 + 1):
        a = (i / n1 * 2 - 1); X = a * la
        near = ov[(ov[:, 2] > 0) & (np.abs(ov[:, 0] - X) < .1) & (ov[:, 1] < bas_y + .3)]; z0 = near[:, 2].max() if len(near) else F0 - a * a * .5
        for j in range(n2 + 1): q = j / n2; vis_v.append([X * (1 - .06 * q), bas_y + .10 - .10 * a * a - .16 * q * q, z0 - .03 + q * .68 * np.sqrt(max(0, 1 - a * a * .85))])
    for i in range(n1):
        for j in range(n2): p = i * (n2 + 1) + j; vis_f += [[p, p + 1, p + n2 + 2], [p, p + n2 + 2, p + n2 + 1]]
    vv = np.array(vis_v); vf = np.array(vis_f); nv = len(vv); vv = np.vstack([vv, vv + [0, .035, 0]]); vf = np.vstack([vf[:, ::-1], vf + nv])
    vw = np.zeros((len(vv), len(OS))); vw[:, OS.index('head')] = 1; k0 = len(crane.v)
    crane.v = np.vstack([crane.v, vv]); crane.f = np.vstack([crane.f, vf + k0]); crane.w = np.vstack([crane.w * 0 + vw[:1], vw]); crane.uv = np.vstack([crane.uv, np.zeros((len(vv), 2))]); crane.c = np.ones((len(crane.v), 3)); crane.src = np.zeros(len(crane.v), int)
    M['casquette'] = crane
    for n, m in M.items():
        if n in ('haut', 'short', 'chaussures', 'chaussettes'): pass
    return V, J, M, sol

def glb(genre, J, M, sol, chemin):
    ech = .1; B = bytearray(); vues, acc, prim, mats, noeuds = [], [], [], [], []
    def tampon(a, cible_=None):
        while len(B) % 4: B.append(0)
        vues.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': a.nbytes, **({'target': cible_} if cible_ else {})}); B.extend(a.tobytes()); return len(vues) - 1
    def acces(a, ct, ty, **k): acc.append({'bufferView': tampon(a, k.pop('cible', None)), 'componentType': ct, 'count': len(a), 'type': ty, **k}); return len(acc) - 1
    noms = [o for o in OS]
    for o in noms:
        p = RIG[o]['parent']; t = (J[o] - (J[p] if p else np.array([0, sol, 0]))) * ech
        noeuds.append({'name': o, 'translation': [round(float(x), 5) for x in t], 'children': [noms.index(q) for q in noms if RIG[q]['parent'] == o]})
        if not noeuds[-1]['children']: del noeuds[-1]['children']
    ib = np.array([np.r_[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -(J[o] - [0, sol, 0]) * ech, 1] for o in noms], np.float32); aib = acces(ib, 5126, 'MAT4')
    mailles = []
    for n, m in M.items():
        N = m.normales().astype(np.float32); P = ((m.v - [0, sol, 0]) * ech).astype(np.float32)
        o = np.argsort(-m.w, axis=1)[:, :4]; w = np.take_along_axis(m.w, o, 1).clip(0); w /= w.sum(1, keepdims=True) + 1e-9
        uv = np.c_[m.uv[:, 0], 1 - m.uv[:, 1]].astype(np.float32); o = np.where(w > 0, o, 0)
        at = {'POSITION': acces(P, 5126, 'VEC3', cible=34962, min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': acces(N, 5126, 'VEC3', cible=34962), 'TEXCOORD_0': acces(uv, 5126, 'VEC2', cible=34962),
              'JOINTS_0': acces(o.astype(np.uint16), 5123, 'VEC4', cible=34962), 'WEIGHTS_0': acces(w.astype(np.float32), 5126, 'VEC4', cible=34962)}
        if n == 'gilet': at['COLOR_0'] = acces(m.c.astype(np.float32), 5126, 'VEC3', cible=34962)
        mats.append({'name': n, 'doubleSided': True}); mailles.append({'name': n, 'primitives': [{'attributes': at, 'indices': acces(m.f.astype(np.uint32).reshape(-1), 5125, 'SCALAR', cible=34963), 'material': len(mats) - 1}]})
        noeuds.append({'name': n, 'mesh': len(mailles) - 1, 'skin': 0}); print(genre, n, len(m.v), len(m.f))
    j = {'asset': {'version': '2.0', 'generator': 'outils/coureur.py'}, 'scene': 0, 'scenes': [{'nodes': [0] + list(range(len(noms), len(noeuds)))}], 'nodes': noeuds, 'meshes': mailles, 'materials': mats,
         'skins': [{'joints': list(range(len(noms))), 'inverseBindMatrices': aib, 'skeleton': 0}], 'accessors': acc, 'bufferViews': vues}
    while len(B) % 4: B.append(0)
    j['buffers'] = [{'byteLength': len(B)}]; s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    open(chemin, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(B)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))

if __name__ == '__main__':
  os.makedirs(OUT, exist_ok=True)
  for g in ('male', 'female'):
    V, J, M, sol = fabriquer(g); print(g, 'taille', (V[:13380, 1].max() - sol) * .1); glb(g, J, M, sol, f'{OUT}/{g}.glb')
