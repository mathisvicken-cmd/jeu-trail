import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { Batons } from './batons';
import type { Foulee } from './foulee';

/**
 * Boire et manger, pour de vrai : la main va chercher l'objet là où il est rangé, le sort, l'ouvre si besoin, l'amène aux lèvres
 * dans le bon sens, la tête accompagne, puis l'objet retourne à sa place.
 * C'est l'objet qui commande : on calcule où il doit être, et la main, le poignet et le coude en découlent.
 */
/** Ce qui s'entend : l'objet touche les lèvres, on avale, on reprend son souffle. */
export type Bruit = 'levres' | 'gorgee' | 'expire';
export interface Tenue { /** Hauteur, sur l'objet, où se referme la main. */ y: number; /** Épaisseur à cet endroit. */ r: number; /** Fermeture des doigts. */ poing: number; /** Bout qui va aux lèvres : hauteur, et écart à l'axe. */ bec: [number, number]; sorte: 'gourde' | 'verre' | 'tube' | 'mordre'; /** Nombre de bouchées. */ fois?: number; /** Là où s'arrête ce qui se mange (le reste est l'emballage, la peau, la queue). */ bas?: number }
export const TENUES_MAIN: Record<string, Tenue> = {
  gourde: { y: 0.075, r: 0.03, poing: 0.95, bec: [0.207, 0], sorte: 'gourde' }, gobelet: { y: 0.048, r: 0.03, poing: 0.9, bec: [0.09, 0.033], sorte: 'verre' },
  gel: { y: 0.045, r: 0.008, poing: 1.15, bec: [0.114, 0], sorte: 'tube' }, compote: { y: 0.045, r: 0.012, poing: 1.05, bec: [0.121, 0], sorte: 'tube' }, barre: { y: 0.03, r: 0.01, poing: 1.15, bec: [0.133, 0], sorte: 'mordre', fois: 2, bas: 0.07 },
  tarte: { y: -0.022, r: 0.014, poing: 1.0, bec: [0.074, 0], sorte: 'mordre', fois: 3, bas: -0.05 }, orange: { y: -0.024, r: 0.01, poing: 1.15, bec: [0.032, 0], sorte: 'mordre', fois: 2, bas: -0.03 }, raisin: { y: -0.004, r: 0.012, poing: 1.05, bec: [0.086, 0], sorte: 'mordre', fois: 3, bas: 0 }, mangue: { y: 0.03, r: 0.036, poing: 0.8, bec: [0.09, 0.0], sorte: 'mordre', fois: 3, bas: 0 },
  cloche: { y: 0.01, r: 0.012, poing: 1.2, bec: [0, 0], sorte: 'mordre' }, telephone: { y: -0.02, r: 0.01, poing: 0.9, bec: [0, 0], sorte: 'mordre' }, boule: { y: 0, r: 0.045, poing: 0.6, bec: [0, 0], sorte: 'mordre' },
};
const MAT = new Matrix4(), S = MathUtils.smootherstep, V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Où l'objet est rangé, dans le repère du coureur : le point que saisit la main, et le sens de l'objet. */
export interface Place { c: Vector3; /** Direction du pouce au moment de saisir. */ u: Vector3; dos: boolean }

/** Un aller sans à-coup, de 0 à 1 : vitesse et élan nuls aux deux bouts. */
const va = (T: number, a: number, b: number) => S(T, a, b), droit = (T: number, a: number, b: number) => MathUtils.clamp((T - a) / (b - a), 0, 1);
export class Repas {
  /** L'objet est dans la main. */ enMain = false; /** Part qu'il en reste, une bouchée après l'autre. */ reste = 1; /** Touche les lèvres, 0 à 1. */ aux = 0; /** Ouverture de la bouche : elle s'ouvre pour mordre, puis elle mâche. */ bouche = 0; private dit = false; private avale = 0; private souffle = false;
  constructor(readonly c: 'l' | 'r', readonly quoi: string, readonly D: number, private place: () => Place | null, private surLevres: (quoi: Bruit) => void, private batons: Batons | null = null) {}
  /** Bâtons en main : il passe le sien dans l'autre main avant de se servir, et le reprend après. */ passage = 0; lache = false; private get passe() { return this.batons ? 0.62 : 0; }
  /** Tout est mangé : rien à ranger, la main redescend. */ private get fini() { return TENUES_MAIN[this.quoi].sorte === 'mordre' && this.quoi !== 'barre'; }
  /** Repères de temps : la main arrive, l'objet est ouvert, touche les lèvres, les quitte, est rangé, la main est revenue. */
  private derriere = 0; private temps() { const D = this.D - 2 * this.passe, k = Math.min(1, D / 4.2), t = TENUES_MAIN[this.quoi], ouvre = t.sorte === 'tube' || this.quoi === 'barre' ? 0.8 : 0, pris = 0.62 * k; return { pris, ouvert: pris + ouvre * k, haut: pris + (ouvre + 0.72 + 0.32 * this.derriere) * k, part: D - (this.fini ? 0.85 : 1.3 + 0.3 * this.derriere) * k, range: D - (this.fini ? 0.85 : 0.56) * k }; }
  /** Pose la main, l'objet et la tête pour l'instant `T`. */
  poser(f: Foulee, T: number): void {
    const pa = this.passe, D = this.D - 2 * pa, T0 = T; T -= pa;
    const x = this.c === 'l' ? 1 : -1, lieu = this.place(); if (lieu) this.derriere = lieu.dos ? 1 : 0; const q = TENUES_MAIN[this.quoi], e = f.echelle, t = this.temps(), b = f.bras[this.c], autre = f.bras[this.c === 'l' ? 'r' : 'l'], p0 = lieu ?? { c: f.poitrine(V(0.17 * x, -0.12, 0.34)), u: V(0, 1, 0), dos: false };
    const mange = q.sorte === 'mordre', L = Math.max(0.3, t.part - t.haut), n = mange ? Math.max(1, Math.min(q.fois ?? 1, Math.round(L / 1.0))) : L > 3 ? 2 : 1;
    // `loin` : l'objet s'écarte de la bouche entre deux gorgées ou deux bouchées. La dernière bouchée emporte le reste.
    let loin = 0, gorgee = 0, mache = 0; if (T > t.haut) { const v = Math.min(n - 1e-6, ((T - t.haut) / L) * n), i = Math.floor(v), w = v - i, colle = mange ? 0.26 : 0.74, der = i === n - 1; gorgee = T < t.part ? w : 1; if (n > 1) loin = va(w, colle, colle + 0.3) * (der ? (mange && !this.fini ? 1 : 0) : 1 - va(w, 0.72, 1)); if (mange) { mache = va(w, 0.24, 0.4); this.reste = Math.min(this.reste, 1 - (i + (w > 0.2 ? 1 : 0)) / (n + (this.fini ? 0 : 1.4))); if (T > t.part) this.reste = Math.min(this.reste, this.fini ? 0 : 1); } }
    const monte = va(T, t.ouvert, t.haut) * (this.fini ? 1 : 1 - va(T, t.part, t.range)), pose = va(T, t.pris, t.ouvert > t.pris ? t.pris + 0.5 : t.haut) * (this.fini ? 1 : 1 - va(T, t.part, t.range)), levres = monte * (1 - loin); this.aux = this.reste > 0.01 ? levres : 0;
    const boit = q.sorte === 'gourde' || q.sorte === 'verre'; if (!this.dit && T > t.haut - 0.06) { this.dit = true; if (!boit) this.surLevres('levres'); }
    // Tant que ça touche les lèvres, on avale toutes les 0,85 s ; puis on reprend son souffle.
    if (boit && T > t.haut + 0.4 && T < t.part && loin < 0.1 && T > this.avale) { this.avale = T + 0.85; this.surLevres('gorgee'); } if (boit && !this.souffle && T > t.part + 0.18) { this.souffle = true; this.surLevres('expire'); }
    const arrivee = va(T, t.haut - 0.3, t.haut - 0.04); this.bouche = T > t.part + 0.1 && !mange ? 0.4 * va(T, t.part + 0.1, t.part + 0.35) * (1 - va(T, t.range, D)) : mange ? (mache > 0.02 ? 0.16 * mache * (0.5 + 0.5 * Math.sin(T * 13)) * (1 - va(T, D - 0.5, D)) : 0.5 * Math.max(arrivee * (T < t.haut + 0.1 ? 1 : 0), levres > 0.6 ? 0.8 : 0)) : 0.14 * arrivee * (T < t.part ? 1 : 0);
    // La tête : elle se relève juste ce qu'il faut pour boire ; pour manger, elle vient à la rencontre de la bouchée.
    const B0 = f.levres(), face = V(0, 0, 1).applyQuaternion(B0.q), pitch = Math.asin(MathUtils.clamp(face.y, -1, 1)), vise = q.sorte === 'gourde' ? 0.3 : q.sorte === 'verre' ? 0.02 + 0.24 * gorgee : q.sorte === 'tube' ? 0.12 : -0.06; f.leve = levres * MathUtils.clamp(vise - pitch, -0.25, 0.75) + (levres > 0.95 && boit ? 0.012 * Math.sin(T * 7.4) : 0); f.basculer();
    const B = f.levres(), dir = (y: number, z: number, cx = 0) => V(-cx * x, y, z).normalize().applyQuaternion(B.q);
    // Où l'objet touche les lèvres, et dans quel sens il est. `u1` va de la main vers la bouche.
    let u1: Vector3, bec = q.bec[0] - q.y, c1: Vector3;
    if (q.sorte === 'verre') { const a = 0.3 + 0.62 * gorgee; u1 = dir(Math.cos(a), -Math.sin(a), 0.05); const w = dir(-Math.sin(a), -Math.cos(a)); c1 = B.p.clone().addScaledVector(u1, -bec * e).addScaledVector(w, -q.bec[1] * e); }
    else { // La gourde monte, fond en l'air ; le tube et la barre arrivent d'en dessous.
      const a = q.sorte === 'gourde' ? -0.42 : q.sorte === 'tube' ? 0.3 : this.quoi === 'tarte' ? 0.05 : 0.5; u1 = dir(Math.sin(a), -Math.cos(a), q.sorte === 'gourde' ? 0.14 : 0.3); if (mange) bec = (q.bas ?? 0) + (q.bec[0] - (q.bas ?? 0)) * Math.max(0.4, this.reste) - q.y; c1 = B.p.clone().addScaledVector(u1, -(bec - (mange ? 0.012 : 0.006)) * e); }
    // Entre la poche et la bouche : devant la poitrine, le temps d'ouvrir ou de mâcher.
    const cm = f.poitrine(V(0.1 * x, 0.0, 0.31)), um = V(-0.42 * x, 0.86, -0.1).normalize(), entre = c1.clone().lerp(cm, MathUtils.lerp(0.5, 1, this.fini ? 0 : T < t.haut ? 1 : va(T, t.part, t.part + 0.4))), m = Math.max(1 - monte, loin), c2 = c1.clone().lerp(entre, m), u2 = u1.clone().lerp(um, Math.max(1 - monte, loin * 0.5)).normalize();
    // On sort l'objet de sa poche dans son axe, en l'écartant du corps ; on le range par le même chemin.
    const sort = Math.sin(Math.PI * Math.min(1, pose)) * e, C = p0.c.clone().lerp(c2, pose).addScaledVector(p0.u, 0.06 * sort).add(V(p0.dos ? 0.2 * x : 0.03 * x, 0, p0.dos ? 0.04 : 0.09).multiplyScalar(sort)), U = p0.u.clone().lerp(u2, pose).normalize();
    this.enMain = T >= t.pris && T < t.range && this.reste > 0.01; b.but = C; b.axe = U; b.paume = null; b.rayon = q.r * e; const lib = this.fini ? t.part - (L / n) * 0.6 : t.range; b.poids = droit(T, 0, t.pris) * (1 - droit(T, lib, this.fini ? Math.min(D, lib + 1.1) : D)); b.poing = T < t.pris - 0.12 || T > t.range + 0.05 || this.reste < 0.01 ? 0.45 : q.poing; b.coude = V(0.55 * x, -0.8, p0.dos ? -0.7 * (1 - pose) : 0.15); b.bout = bec * e * levres; b.souple = MathUtils.lerp(0.95, 0.34, va(pose, 0, 0.7));
    if (this.batons) {
      // La main tient d'abord son bâton, le donne à l'autre, se sert, puis vient le reprendre.
      const g = this.batons.prise(this.c), a = this.batons.prise(this.c === 'l' ? 'r' : 'l'), k = va(b.poids, 0, 1); this.passage = va(T0, 0, pa * 0.86) * (1 - va(T0, this.D - pa * 0.86, this.D)); this.lache = T0 > pa * 0.8 && T0 < this.D - pa * 0.8; a.m.add(V(0.03 * x, 0, 0));
      const m = g.m.lerp(a.m, this.passage), u = g.u.lerp(a.u, this.passage); { const devant = f.poitrine(V(0.1 * x, -0.12, 0.4)), arc = Math.sqrt(Math.max(0, Math.sin(Math.PI * this.passage))); m.z += Math.max(0, devant.z - m.z) * arc; m.y += Math.max(0, devant.y - m.y) * 0.5 * arc; } b.but = m.lerp(C, k); if (p0.dos) m.add(V(0.34 * x, 0.02, 0.06).multiplyScalar(e * Math.sin(Math.PI * k))); b.axe = u.lerp(U, k).normalize(); b.rayon = MathUtils.lerp(0.013, q.r, k) * e; b.souple = MathUtils.lerp(0.8, b.souple, k); b.poids = 1; if (k < 0.15) b.poing = this.lache ? 0.5 : 0.95; return;
    }
    // L'autre main arrache le haut du sachet, puis repart.
    if (t.ouvert > t.pris) { const v = MathUtils.clamp((T - t.pris + 0.02) / (t.ouvert - t.pris + 0.6), 0, 1), k = va(v, 0, 0.42) * (1 - va(v, 0.6, 1)); if (v > 0 && v < 1) { autre.but = C.clone().addScaledVector(U, (q.bec[0] - q.y + 0.004) * e).add(V(-0.13 * x, 0.02, 0.05).multiplyScalar(e * va(v, 0.42, 0.66))); autre.axe = V(0.5 * x, 0.75, 0.3).normalize(); autre.paume = null; autre.rayon = 0.005 * e; autre.poing = 1.1; autre.coude = null; autre.bout = 0; autre.souple = 0.7; autre.poids = k; this.aide = true; } else if (v >= 1 && this.aide) { this.aide = false; autre.poids = 0; autre.axe = null; autre.poing = null; } }
  }
  /** Part de l'objet encore dans sa poche : il glisse dans la main sans sauter. */
  loge(T: number): number { T -= this.passe; const t = this.temps(); return 1 - va(T, t.pris, t.pris + 0.32) + (this.fini ? 0 : va(T, t.range - 0.32, t.range)); }
  /** L'autre main aide à ouvrir. */ aide = false;
  /** Jusqu'où va ce qu'il en reste, le long de l'objet. */
  bout(q = TENUES_MAIN[this.quoi]): number { return q.bas === undefined ? q.bec[0] : q.bas + (q.bec[0] - q.bas) * this.reste; }
}
/** Orientation d'une main dont les doigts partent vers `f` et le pouce vers `t`. */
export function orienter(f: Vector3, t: Vector3, q = new Quaternion()): Quaternion { const m = V(0, 0, 0).crossVectors(f, t).normalize(), a = f, b = V(0, 0, 0).crossVectors(m, a); return q.setFromRotationMatrix(MAT.makeBasis(a, b, m)); }
