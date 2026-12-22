import { bruit, doux, fbm, hasard, melanger } from './bruit';
export type Milieu = 'foret' | 'alpage' | 'crete';
export interface Troncon { longueur: number; pente: number; milieu: Milieu; virages: number }
const PAS = 1, CELLULE = 3, MARGE = 330;
/**
 * Un sentier et la montagne autour. Tout vient de `sol(x, z)` : le maillage, les arbres et les pieds du coureur
 * lisent la même hauteur, donc rien ne flotte et rien ne s'enfonce.
 */
export class Parcours {
  readonly n: number; readonly longueur: number;
  readonly x: Float32Array; readonly z: Float32Array; readonly h: Float32Array; readonly cap: Float32Array;
  readonly foret: Float32Array; readonly crete: Float32Array; readonly devers: Float32Array;
  readonly x0: number; readonly z0: number; readonly nx: number; readonly nz: number;
  private base: Float32Array; private pres: Int32Array;
  constructor(troncons: Troncon[], public graine = 7) {
    this.longueur = troncons.reduce((a, t) => a + t.longueur, 0); const n = this.n = Math.floor(this.longueur / PAS) + 1;
    const f = () => new Float32Array(n);
    this.x = f(); this.z = f(); this.h = f(); this.cap = f(); this.foret = f(); this.crete = f(); this.devers = f();
    const pente = f(), vir = f(); let i = 0, d = 0;
    for (const t of troncons) { d += t.longueur; for (; i < n && i * PAS <= d; i++) { pente[i] = t.pente; vir[i] = t.virages; this.foret[i] = t.milieu === 'foret' ? 1 : 0; this.crete[i] = t.milieu === 'crete' ? 1 : 0; } }
    // Les changements de pente et de milieu s'étalent sur quelques dizaines de mètres.
    const lisser = (a: Float32Array, r: number) => { for (let k = 0; k < 3; k++) { const c = a.slice(); let s = 0; for (let j = -r; j <= r; j++) s += c[Math.max(0, Math.min(n - 1, j))]; for (let j = 0; j < n; j++) { a[j] = s / (2 * r + 1); s += c[Math.min(n - 1, j + r + 1)] - c[Math.max(0, j - r)]; } } };
    lisser(pente, 9); lisser(vir, 12); lisser(this.foret, 14); lisser(this.crete, 16);
    let x = 0, z = 0, h = 0;
    for (let j = 0; j < n; j++) {
      const s = j * PAS, c = (bruit(s / 62, 3.3, graine) * 0.75 + bruit(s / 27, 9.1, graine + 1) * 0.42) * vir[j];
      this.x[j] = x; this.z[j] = z; this.h[j] = h; this.cap[j] = c;
      this.devers[j] = 0.24 * bruit(s / 150, 1.7, graine + 2) + 0.12 * Math.sign(bruit(s / 150, 1.7, graine + 2));
      x += Math.sin(c) * PAS; z += Math.cos(c) * PAS; h += (pente[j] + 0.035 * bruit(s / 9, 5.5, graine + 3)) * PAS;
    }
    lisser(this.devers, 14);
    const min = (a: Float32Array) => a.reduce((p, q) => Math.min(p, q)), max = (a: Float32Array) => a.reduce((p, q) => Math.max(p, q));
    this.x0 = min(this.x) - MARGE; this.z0 = min(this.z) - MARGE;
    const nx = this.nx = Math.ceil((max(this.x) + MARGE - this.x0) / CELLULE) + 1, nz = this.nz = Math.ceil((max(this.z) + MARGE - this.z0) / CELLULE) + 1;
    // Grille large : hauteur moyenne du sentier alentour, plus le profil de travers, le tout adouci.
    const g = this.base = new Float32Array(nx * nz); this.pres = new Int32Array(nx * nz);
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
      const px = this.x0 + a * CELLULE, pz = this.z0 + b * CELLULE; let sw = 0, sh = 0, best = 1e18, bi = 0;
      for (let j = 0; j < n; j += 5) { const dx = px - this.x[j], dz = pz - this.z[j], q = dx * dx + dz * dz, w = 1 / ((q + 30) * (q + 30)); sw += w; sh += w * this.h[j]; if (q < best) { best = q; bi = j; } }
      this.pres[b * nx + a] = bi; const e = Math.sqrt(best), c = this.cote(px, pz, bi) * e;
      g[b * nx + a] = sh / sw + this.travers(bi, c) - 210 * doux(150, 330, e + 90 * fbm(px / 90, pz / 90, 3, 44));
    }
    for (let k = 0; k < 4; k++) { const c = g.slice(); for (let b = 1; b < nz - 1; b++) for (let a = 1; a < nx - 1; a++) { const o = b * nx + a; g[o] = (c[o] * 2 + c[o - 1] + c[o + 1] + c[o - nx] + c[o + nx]) / 6; } }
  }
  private cote(px: number, pz: number, j: number) { return (px - this.x[j]) * Math.cos(this.cap[j]) - (pz - this.z[j]) * Math.sin(this.cap[j]) > 0 ? 1 : -1; }
  private travers(j: number, d: number) {
    const c = this.crete[j], a = Math.abs(d);
    return melanger(this.devers[j] * (0.55 + 0.45 * this.foret[j]) * 130 * Math.tanh(d / 130), -0.62 * (Math.sqrt(a * a + 36) - 6), c);
  }
  /** Valeur d'un tableau du sentier à la distance s. */
  lire(t: Float32Array, s: number) { const q = Math.min(this.n - 1.001, Math.max(0, s / PAS)), i = Math.floor(q); return melanger(t[i], t[i + 1], q - i); }
  point(s: number, d = 0) { const c = this.lire(this.cap, s); return { x: this.lire(this.x, s) + Math.cos(c) * d, z: this.lire(this.z, s) - Math.sin(c) * d, cap: c }; }
  /** Position (distance s, écart d) la plus proche sur le sentier. d > 0 : à gauche du coureur. */
  proche(px: number, pz: number): { s: number; d: number } {
    const a = Math.max(0, Math.min(this.nx - 1, Math.round((px - this.x0) / CELLULE))), b = Math.max(0, Math.min(this.nz - 1, Math.round((pz - this.z0) / CELLULE)));
    let j = this.pres[b * this.nx + a], q = (px - this.x[j]) ** 2 + (pz - this.z[j]) ** 2;
    for (const pas of [4, 1]) for (;;) { let mieux = false; for (const v of [-pas, pas]) { const k = j + v; if (k < 0 || k >= this.n) continue; const e = (px - this.x[k]) ** 2 + (pz - this.z[k]) ** 2; if (e < q) { q = e; j = k; mieux = true; break; } } if (!mieux) break; }
    const c = this.cap[j], dx = px - this.x[j], dz = pz - this.z[j], long = dx * Math.sin(c) + dz * Math.cos(c), lat = dx * Math.cos(c) - dz * Math.sin(c);
    return { s: j * PAS + Math.max(-1, Math.min(1, long)), d: Math.abs(long) > 1.5 ? Math.sign(lat || 1) * Math.sqrt(q) : lat };
  }
  sol(px: number, pz: number, p = this.proche(px, pz)): number {
    const fx = Math.max(0, Math.min(this.nx - 1.001, (px - this.x0) / CELLULE)), fz = Math.max(0, Math.min(this.nz - 1.001, (pz - this.z0) / CELLULE)), a = Math.floor(fx), b = Math.floor(fz), o = b * this.nx + a, g = this.base;
    const large = melanger(melanger(g[o], g[o + 1], fx - a), melanger(g[o + this.nx], g[o + this.nx + 1], fx - a), fz - b);
    const e = Math.abs(p.d), j = Math.round(p.s), loin = doux(5, 20, e), pres = this.lire(this.h, p.s) + this.travers(Math.min(this.n - 1, Math.max(0, j)), p.d);
    const bord = doux(0.7, 1.9, e);
    let y = melanger(pres, large, loin);
    y += bord * (0.16 + 0.2 * fbm(px / 2.3, pz / 2.3, 3, 20)) + doux(2, 9, e) * 1.0 * fbm(px / 11, pz / 11, 3, 30) + doux(8, 45, e) * 7 * fbm(px / 55, pz / 55, 4, 40);
    // Le sentier lui-même : légèrement creusé, jamais tout à fait plat.
    return y - 0.05 * (1 - bord) * (1 - e * e * 0.3) + 0.022 * bruit(px * 1.7, pz * 1.7, 50) + 0.03 * bruit(px * 0.6, pz * 0.6, 51);
  }
  /** Part de forêt en un point : des clairières, et une lisière irrégulière. */
  densite(px: number, pz: number, p = this.proche(px, pz)): number {
    const j = Math.min(this.n - 1, Math.max(0, Math.round(p.s))), e = Math.abs(p.d);
    const bois = this.foret[j] * (0.86 + 0.5 * fbm(px / 38, pz / 38, 2, 60)), ailleurs = doux(38, 90, e) * doux(-0.12, 0.22, fbm(px / 60, pz / 60, 3, 61)) * (1 - 0.85 * this.crete[j]);
    return Math.max(bois, ailleurs * (1 - this.foret[j])) * doux(2.0, 4.2, e + 0.8 * (hasard(px * 3, pz * 3, 62) - 0.5));
  }
}
