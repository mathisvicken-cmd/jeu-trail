import { chargerVisages } from './visage';
import { Quaternion, Vector3 } from 'three';
import { TABLE, type Cycles } from './mouvementsTable';

/**
 * De vrais mouvements humains, enregistrés sur des personnes équipées de capteurs (sources dans CREDITS.md), ramenés à notre squelette.
 * Deux familles : des foulées qui bouclent (32 images par cycle, pied gauche posé à 0, droit à 16) et des gestes (30 images par seconde).
 * Chaque os est donné par son orientation dans le repère du coureur, par rapport à une pose bras en croix ; les longueurs, en longueurs de jambe.
 */
export const IMAGES = 32, IPS = 30, HAUT = 14, TOUT = 22;
/** Rang des os. */
export const O = { bassin: 0, dos1: 1, dos2: 2, dos3: 3, cou: 4, tete: 5, cl: { l: 6, r: 10 }, bras: { l: 7, r: 11 }, avant: { l: 8, r: 12 }, main: { l: 9, r: 13 }, cuisse: { l: 14, r: 18 }, mollet: { l: 15, r: 19 }, pied: { l: 16, r: 20 }, orteil: { l: 17, r: 21 } } as const;
export type Style = 'course' | 'vite' | 'lente' | 'fatigue' | 'marche' | 'lasse' | 'cote' | 'accroupi' | 'boite';
const LC = HAUT * 4 + 11, LG = TOUT * 4 + 9;
let D: Float32Array | null = null, enCours: Promise<void> | null = null; const MIROIR = new Map<string, Float32Array>();
/** Une pose lue dans un geste. */
export interface PoseLue { q: Quaternion[]; /** Milieu des hanches : côté, hauteur (0 = jambes tendues), avant. */ b: Vector3; l: Vector3; r: Vector3 }

export function recevoir(b: ArrayBuffer): void { const s = new Int16Array(b), n = s.length, d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = s[i]; D = d; MIROIR.clear(); for (const k in TABLE.cycles) MIROIR.set(k, miroir(TABLE.cycles[k])); }
/** À charger avant le premier personnage. */
export function chargerMouvements(base = './3d/'): Promise<void> { return (enCours ??= Promise.all([fetch(base + 'mouvements.bin'), chargerVisages(base)]).then(([r]) => r).then(r => { if (!r.ok) throw new Error('mouvements'); return r.arrayBuffer(); }).then(recevoir).catch(e => { enCours = null; throw e; })); }
/** La même foulée vue dans une glace : gauche et droite échangées, un demi-cycle plus tard. */
function miroir(c: Cycles): Float32Array {
  const m = new Float32Array(c.n * IMAGES * LC), os = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 6, 7, 8, 9];
  for (let k = 0; k < c.n; k++) for (let i = 0; i < IMAGES; i++) {
    const a = c.o + (k * IMAGES + ((i + IMAGES / 2) % IMAGES)) * LC, b = (k * IMAGES + i) * LC, d = D!, s = HAUT * 4;
    for (let j = 0; j < HAUT; j++) { const u = a + os[j] * 4, v = b + j * 4; m[v] = d[u]; m[v + 1] = -d[u + 1]; m[v + 2] = -d[u + 2]; m[v + 3] = d[u + 3]; }
    m[b + s] = -d[a + s]; m[b + s + 1] = d[a + s + 1]; m[b + s + 2] = d[a + s + 2];
    for (const [x, y] of [[3, 7], [7, 3]]) { m[b + s + x] = -d[a + s + y]; m[b + s + x + 1] = d[a + s + y + 1]; m[b + s + x + 2] = d[a + s + y + 2]; m[b + s + x + 3] = d[a + s + y + 3]; }
  } return m;
}
/** Somme pondérée d'orientations voisines, remise à la longueur 1. */
class Somme { q = new Float32Array(HAUT * 4); s = new Float32Array(11); raz() { this.q.fill(0); this.s.fill(0); } }

/** Ce que chaque personnage joue : quelle foulée, et laquelle avant, pour passer de l'une à l'autre sans rien voir. */
export class Allant {
  private de: Record<string, [number, number]> = {}; private avant = 0; private fondu = 1; private S = new Somme();
  readonly q = Array.from({ length: HAUT }, () => new Quaternion());
  bassin = new Vector3(); appui = 0.33; T = 0.75; v = 3.5; dv = 0.2; pied = { l: { x: 0, y: 0, z: 0, i: 0, x0: 0 }, r: { x: 0, y: 0, z: 0, i: 0, x0: 0 } };
  private lire(k: string, n: number, i: number, poids: number, quoi: 'haut' | 'pied', c = 0) {
    const t = TABLE.cycles[k], m = n >= t.n, d = m ? MIROIR.get(k)! : D!, o = (m ? 0 : t.o) + (m ? n - t.n : n) * IMAGES * LC; i = ((i % IMAGES) + IMAGES) % IMAGES; const i0 = Math.floor(i) % IMAGES, f = i - Math.floor(i), a = o + i0 * LC, b = o + ((i0 + 1) % IMAGES) * LC, s = HAUT * 4, S = this.S;
    if (quoi === 'haut') {
      for (let j = 0; j < s; j += 4) { const Q = S.q, sg = Q[j] * d[a + j] + Q[j + 1] * d[a + j + 1] + Q[j + 2] * d[a + j + 2] + Q[j + 3] * d[a + j + 3] < 0 ? -1 : 1, sb = d[a + j] * d[b + j] + d[a + j + 1] * d[b + j + 1] + d[a + j + 2] * d[b + j + 2] + d[a + j + 3] * d[b + j + 3] < 0 ? -1 : 1, x = (poids * (1 - f) * sg) / 32767, y = (poids * f * sg * sb) / 32767; for (let e = 0; e < 4; e++) Q[j + e] += d[a + j + e] * x + d[b + j + e] * y; }
      for (let e = 0; e < 3; e++) S.s[e] += (poids * (d[a + s + e] * (1 - f) + d[b + s + e] * f)) / 8192;
    } else for (let e = c; e < c + 4; e++) S.s[e] += (poids * (d[a + s + e] * (1 - f) + d[b + s + e] * f)) / 8192;
  }
  /** Mélange les styles demandés, à cet instant du cycle. */
  poser(phase: number, poids: Partial<Record<Style, number>>, appui: (a: number) => number) {
    const S = this.S, l = Object.entries(poids).filter(x => x[1]! > 0.004) as [Style, number][], total = l.reduce((s, x) => s + x[1], 0);
    if (phase < this.avant - 0.5) { this.fondu = 0; for (const k in this.de) { const n = TABLE.cycles[k].n, fige = k === 'boite' || k === 'accroupi', [x] = this.de[k]; let y = Math.floor(Math.random() * n * (fige ? 1 : 2)); if (y === x) y = (y + 1) % n; this.de[k] = [y, x]; } } this.avant = phase; this.fondu = Math.max(this.fondu, Math.min(1, phase / 0.45)); const f = this.fondu * this.fondu * (3 - 2 * this.fondu);
    S.raz(); this.appui = this.T = this.v = this.dv = 0;
    for (const [k, p] of l) { const c = TABLE.cycles[k], w = p / total; this.appui += w * c.ap; this.T += w * c.T; this.v += w * c.v; this.dv += w * c.dv; const [a, b] = (this.de[k] ??= [Math.floor(Math.random() * c.n), Math.floor(Math.random() * c.n)]); this.lire(k, a, phase * IMAGES, w * f, 'haut'); if (f < 1) this.lire(k, b, phase * IMAGES, w * (1 - f), 'haut'); }
    for (let j = 0; j < HAUT; j++) this.q[j].fromArray(S.q, j * 4).normalize(); this.bassin.set(S.s[0], S.s[1], S.s[2]); this.appui = appui(this.appui);
    // Les jambes : l'appui et l'envol sont calés sur ceux du jeu, chacun de son côté.
    for (const c of ['l', 'r'] as const) {
      const dec = c === 'l' ? 0 : 0.5, i = c === 'l' ? 3 : 7, u = (phase + dec) % 1, A = this.appui, P = this.pied[c];
      const en = (x: number) => { S.s[i] = S.s[i + 1] = S.s[i + 2] = S.s[i + 3] = 0; for (const [k, p] of l) { const ap = TABLE.cycles[k].ap, y = x < A ? (x / A) * ap : ap + ((x - A) / (1 - A)) * (1 - ap), w = p / total, [a, b] = this.de[k], g = (y + dec) * IMAGES; this.lire(k, a, g, w * f, 'pied', i); if (f < 1) this.lire(k, b, g, w * (1 - f), 'pied', i); } return [S.s[i], S.s[i + 1], S.s[i + 2], S.s[i + 3]] as const; };
      P.x0 = en(A * 0.5)[0]; this.aux[c] = { fin: en(A), deb: en(0.9999), mi: en(A * 0.5), a: en }; [P.x, P.y, P.z, P.i] = en(u);
    }
  }
  aux = {} as Record<'l' | 'r', { fin: readonly [number, number, number, number]; deb: readonly [number, number, number, number]; mi: readonly [number, number, number, number]; a: (x: number) => readonly [number, number, number, number] }>;
}

export const dureePrise = (k: string) => (TABLE.gestes[k].n - 1) / IPS;
/** Instant à lire dans une prise au bout de `t` secondes : l'entrée une fois, puis le passage qui tient, en aller-retour adouci. */
export function instant(k: string, t: number): number {
  const g = TABLE.gestes[k], fin = (g.n - 1) / IPS; if (!g.b) return Math.min(t, fin); const [a, b] = g.b; if (t < b) return t; const L = b - a, x = ((t - b) / L) % 2, y = x < 1 ? 1 - x : x - 1, m = Math.min(0.25, 0.25 / L); /* on ralentit au bord au lieu de rebondir */ const e = y < m ? y * y / (2 * m) + m / 2 : y > 1 - m ? 1 - m / 2 - (1 - y) ** 2 / (2 * m) : y; return a + ((e - m / 2) / (1 - m)) * L;
}
const vide = (): PoseLue => ({ q: Array.from({ length: TOUT }, () => new Quaternion()), b: new Vector3(), l: new Vector3(), r: new Vector3() }), QB = new Quaternion();
export function lirePrise(k: string, t: number, sortie: PoseLue = vide()): PoseLue {
  const g = TABLE.gestes[k], x = Math.min(g.n - 1.0001, Math.max(0, t * IPS)), i = Math.floor(x), f = x - i, a = g.o + i * LG, b = Math.min(g.o + (g.n - 1) * LG, a + LG), d = D!, s = TOUT * 4;
  for (let j = 0; j < TOUT; j++) sortie.q[j].set(d[a + j * 4], d[a + j * 4 + 1], d[a + j * 4 + 2], d[a + j * 4 + 3]).normalize().slerp(QB.set(d[b + j * 4], d[b + j * 4 + 1], d[b + j * 4 + 2], d[b + j * 4 + 3]).normalize(), f);
  [sortie.b, sortie.l, sortie.r].forEach((v, j) => { const e = (n: number) => (d[a + s + j * 3 + n] * (1 - f) + d[b + s + j * 3 + n] * f) / 8192; v.set(e(0), e(1), e(2)); }); return sortie;
}
