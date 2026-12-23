import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { Foulee } from './foulee';

/**
 * Boire et manger, pour de vrai : la main va chercher l'objet là où il est rangé, le sort, l'ouvre si besoin, l'amène aux lèvres
 * dans le bon sens, la tête accompagne, puis l'objet retourne à sa place.
 * C'est l'objet qui commande : on calcule où il doit être, et la main, le poignet et le coude en découlent.
 */
/** Ce qui s'entend : l'objet touche les lèvres, on avale, on reprend son souffle. */
export type Bruit = 'levres' | 'gorgee' | 'expire';
export interface Tenue { /** Hauteur, sur l'objet, où se referme la main. */ y: number; /** Épaisseur à cet endroit. */ r: number; /** Fermeture des doigts. */ poing: number; /** Bout qui va aux lèvres : hauteur, et écart à l'axe. */ bec: [number, number]; sorte: 'gourde' | 'verre' | 'tube' | 'mordre'; /** Nombre de bouchées. */ fois?: number }
export const TENUES_MAIN: Record<string, Tenue> = {
  gourde: { y: 0.075, r: 0.03, poing: 0.95, bec: [0.207, 0], sorte: 'gourde' }, gobelet: { y: 0.048, r: 0.03, poing: 0.9, bec: [0.09, 0.033], sorte: 'verre' },
  gel: { y: 0.045, r: 0.008, poing: 1.15, bec: [0.114, 0], sorte: 'tube' }, compote: { y: 0.045, r: 0.012, poing: 1.05, bec: [0.121, 0], sorte: 'tube' }, barre: { y: 0.03, r: 0.01, poing: 1.15, bec: [0.122, 0], sorte: 'mordre', fois: 2 },
  tarte: { y: -0.022, r: 0.014, poing: 1.0, bec: [0.074, 0], sorte: 'mordre', fois: 3 }, orange: { y: -0.024, r: 0.01, poing: 1.15, bec: [0.032, 0], sorte: 'mordre', fois: 2 }, raisin: { y: 0.105, r: 0.006, poing: 1.2, bec: [0.03, 0.02], sorte: 'mordre', fois: 3 }, mangue: { y: 0.03, r: 0.036, poing: 0.8, bec: [0.09, 0.0], sorte: 'mordre', fois: 3 },
  cloche: { y: 0.01, r: 0.012, poing: 1.2, bec: [0, 0], sorte: 'mordre' }, telephone: { y: -0.02, r: 0.01, poing: 0.9, bec: [0, 0], sorte: 'mordre' }, boule: { y: 0, r: 0.045, poing: 0.6, bec: [0, 0], sorte: 'mordre' },
};
const MAT = new Matrix4(), S = MathUtils.smootherstep, V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Où l'objet est rangé, dans le repère du coureur : le point que saisit la main, et le sens de l'objet. */
export interface Place { c: Vector3; u: Vector3; dos: boolean }

export class Repas {
  /** L'objet est dans la main. */ enMain = false; /** Taille qu'il en reste, une bouchée après l'autre. */ reste = 1; /** Touche les lèvres. */ aux = 0; private dit = false; private avale = 0; private souffle = false;
  constructor(readonly c: 'l' | 'r', readonly quoi: string, readonly D: number, private place: () => Place | null, private surLevres: (quoi: Bruit) => void) {}
  /** Repères de temps : saisi, ouvert, aux lèvres, quitté les lèvres, rangé. */
  private temps() { const k = Math.min(1, this.D / 3.4), t = TENUES_MAIN[this.quoi], ouvre = t.sorte === 'tube' || this.quoi === 'barre' ? 0.75 : 0, pris = 0.52 * k; return { pris, ouvert: pris + ouvre * k, haut: pris + (ouvre + 0.55) * k, part: this.D - 1.0 * k, range: this.D - 0.42 * k }; }
  /** Pose la main, l'objet et la tête pour l'instant `T`. */
  poser(f: Foulee, T: number): void {
    const q = TENUES_MAIN[this.quoi], x = this.c === 'l' ? 1 : -1, e = f.echelle, t = this.temps(), b = f.bras[this.c], autre = f.bras[this.c === 'l' ? 'r' : 'l'], p0 = this.place() ?? { c: V(0.16 * x, 1.06, 0.4).multiplyScalar(e), u: V(0, 1, 0), dos: false };
    const mange = q.sorte === 'mordre', L = Math.max(0.3, t.part - t.haut), n = mange ? Math.max(1, Math.min(q.fois ?? 1, Math.round(L / 1.15))) : L > 3 ? 2 : 1;
    // `loin` : l'objet s'écarte de la bouche entre deux gorgées ou deux bouchées.
    let loin = 0, gorgee = 0; if (T > t.haut && T < t.part) { const v = ((T - t.haut) / L) * n, i = Math.floor(v), w = v - i, colle = mange ? 0.3 : 0.74; gorgee = w; if (n > 1) loin = S(w, colle, colle + 0.16) * (i < n - 1 ? 1 - S(w, 0.86, 1) : mange ? 1 : 0); if (mange) this.reste = Math.min(this.reste, 1 - (i + (w > 0.24 ? 1 : 0)) / (n + (this.quoi === 'barre' ? 1 : 0.02))); }
    const monte = S(T, t.ouvert, t.haut) * (1 - S(T, t.part, t.range)), pose = S(T, t.pris, t.ouvert > t.pris ? t.pris + 0.32 : t.haut) * (1 - S(T, t.part, t.range)), levres = monte * (1 - loin); this.aux = levres;
    const boit = q.sorte === 'gourde' || q.sorte === 'verre'; if (!this.dit && T > t.haut - 0.06) { this.dit = true; if (!boit) this.surLevres('levres'); }
    // Tant que ça touche les lèvres, on avale toutes les 0,85 s ; puis on reprend son souffle.
    if (boit && T > t.haut + 0.4 && T < t.part && loin < 0.1 && T > this.avale) { this.avale = T + 0.85; this.surLevres('gorgee'); } if (boit && !this.souffle && T > t.part + 0.18) { this.souffle = true; this.surLevres('expire'); }
    // La tête : elle bascule en arrière pour boire, se tend vers ce qu'on mord.
    const bascule = q.sorte === 'gourde' ? 0.36 : q.sorte === 'verre' ? 0.16 + 0.24 * gorgee : q.sorte === 'tube' ? 0.24 : -0.02; f.leve = levres * bascule + (mange && loin > 0.5 ? -0.02 * Math.sin(T * 15) : 0) + (levres > 0.95 && !mange ? 0.022 * Math.sin(T * 9) : 0); f.basculer();
    const B = f.levres(), dir = (y: number, z: number, cx = 0) => V(cx * x * -1, y, z).normalize().applyQuaternion(B.q);
    let u1: Vector3, c1: Vector3;
    if (q.sorte === 'verre') { const a = 0.35 + 0.75 * gorgee; u1 = dir(Math.cos(a), -Math.sin(a), 0.05); const w = dir(-Math.sin(a), -Math.cos(a)); c1 = B.p.clone().addScaledVector(u1, -(q.bec[0] - q.y) * e).addScaledVector(w, -q.bec[1] * e); }
    else if (this.quoi === 'raisin') { u1 = dir(1, -0.1); c1 = B.p.clone().addScaledVector(u1, (q.y - q.bec[0]) * e).add(dir(0, 1).multiplyScalar(0.03 * e)); }
    else { const a = q.sorte === 'gourde' ? -0.12 : q.sorte === 'tube' ? 0.42 : this.quoi === 'tarte' ? 0.12 : 0.62; u1 = dir(Math.sin(a), -Math.cos(a), 0.22); c1 = B.p.clone().addScaledVector(u1, -((q.bec[0] - q.y) * (mange ? Math.max(0.35, this.reste) : 1) - 0.008) * e); }
    // Entre la poche et la bouche : devant la poitrine, le temps d'ouvrir ou de mâcher.
    const cm = f.poitrine(V(0.06 * x, 0.03, 0.3)), um = this.quoi === 'raisin' ? V(0, 1, 0) : V(-0.35 * x, 0.9, -0.12).normalize(), m = Math.max(1 - monte, loin);
    const c2 = c1.clone().lerp(cm, m), u2 = u1.clone().lerp(um, m).normalize(), sort = Math.sin(Math.PI * Math.min(1, pose)) * e; const C = p0.c.clone().lerp(c2, pose).addScaledVector(p0.u, 0.05 * sort).add(V(p0.dos ? 0.2 * x : 0.02 * x, 0, p0.dos ? 0.04 : 0.05).multiplyScalar(sort)), U = p0.u.clone().lerp(u2, pose).normalize();
    this.enMain = T >= t.pris && T < t.range && this.reste > 0.03; const arrive = S(T, 0, t.pris), rend = this.reste > 0.03 ? 1 - S(T, t.range, this.D) : 1 - S(T, t.part - 0.35, this.D - 0.15);
    b.but = C; b.axe = U; b.paume = null; b.rayon = q.r * e; b.poids = Math.min(arrive, rend); b.poing = T < t.pris - 0.12 || T > t.range + 0.05 ? 0.45 : q.poing; b.coude = p0.dos ? V(0.6 * x, -0.15, -0.8).lerp(V(0.6 * x, -0.85, -0.1), pose) : V(0.62 * x, -0.85, -0.1); b.bout = (q.bec[0] - q.y) * e * levres;
    // L'autre main arrache le haut du sachet, puis repart.
    if (t.ouvert > t.pris) { const v = MathUtils.clamp((T - t.pris) / (t.ouvert - t.pris + 0.35), 0, 1), k = S(v, 0.05, 0.45) * (1 - S(v, 0.75, 1)); if (v > 0 && v < 1) { autre.but = C.clone().addScaledVector(U, (q.bec[0] - q.y + 0.004) * e).add(V(-0.16 * x, 0.02, 0.05).multiplyScalar(e * S(v, 0.52, 0.72))); autre.axe = U.clone(); autre.paume = null; autre.rayon = 0.005 * e; autre.poing = 1.1; autre.coude = null; autre.bout = 0; autre.poids = k; } }
  }
}
/** Orientation d'une main dont les doigts partent vers `f` et le pouce vers `t`. */
export function orienter(f: Vector3, t: Vector3, q = new Quaternion()): Quaternion { const m = V(0, 0, 0).crossVectors(f, t).normalize(), a = f, b = V(0, 0, 0).crossVectors(m, a); return q.setFromRotationMatrix(MAT.makeBasis(a, b, m)); }
