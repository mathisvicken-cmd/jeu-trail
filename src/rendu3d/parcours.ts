import { bruit, cretes, doux, fbm, hasard, melanger } from './bruit';
import type { Decor } from './decors';
export type Milieu = 'village' | 'foret' | 'pierrier' | 'alpage' | 'crete';
export interface Troncon { longueur: number; /** Pente constante, ou fonction de la distance dans le tronçon. */ pente: number | ((x: number) => number); milieu: Milieu; virages: number }
export interface Cuve { nom: string; s: number; x: number; z: number; c: number; si: number; /** Écart au sentier, demi-longueur, demi-largeur. */ d: number; ru: number; rd: number; /** Niveau de l'eau sous le sentier, profondeur, largeur du raccord avec le terrain. */ sous: number; prof: number; marge: number; /** Hauteur de la paroi du côté opposé au sentier. */ mur?: number; niveau: number }
const PAS = 1;
/**
 * Un sentier et la montagne autour. Tout vient de `sol(x, z)` : le maillage, les arbres et les pieds du coureur
 * lisent la même hauteur, donc rien ne flotte et rien ne s'enfonce.
 * `boucle` : parcours à taille réelle, qui revient à son point de départ. La maille du relief est plus large et la montagne plus vaste.
 */
export class Parcours {
  readonly n: number; readonly longueur: number;
  readonly x: Float32Array; readonly z: Float32Array; readonly h: Float32Array; readonly cap: Float32Array;
  readonly foret: Float32Array; readonly crete: Float32Array; readonly devers: Float32Array; readonly village: Float32Array; readonly pierre: Float32Array;
  /** Fond de vallée, sous le terrain et au pied des montagnes. */ readonly bas: number;
  /** Hauteur de la surface réellement affichée. Tout ce qui touche le sol doit passer par elle. */ surface: ((x: number, z: number) => number) | null = null;
  readonly x0: number; readonly z0: number; readonly nx: number; readonly nz: number;
  /** Côté d'une case du relief. */ readonly maille: number; /** Milieu de la boucle et distance au bord. */ readonly rayon: number; /** Niveau du fond de vallée. */ fond: number;
  private base: Float32Array; private pres: Int32Array; /** Distance au sentier, lue sur la grille : elle ne saute jamais. */ private large: Float32Array | null = null;
  /** Niveau de la mer, ou très bas s'il n'y en a pas. */ niveau = -1e9; private mer: { angle: number; ouvert: number; ile: boolean } | null = null; private cone: { x: number; z: number; r: number; h: number } | null = null; private hautMonts = 1;
  constructor(troncons: Troncon[], public graine = 7, readonly boucle = false, decor?: Decor) {
    const CELLULE = this.maille = boucle ? 12 : 3, MARGE = boucle ? 1300 : 400;
    this.longueur = troncons.reduce((a, t) => a + t.longueur, 0); const n = this.n = Math.floor(this.longueur / PAS) + 1;
    const f = () => new Float32Array(n);
    this.x = f(); this.z = f(); this.h = f(); this.cap = f(); this.foret = f(); this.crete = f(); this.devers = f(); this.village = f(); this.pierre = f();
    const pente = f(), vir = f(); let i = 0, d = 0;
    for (const t of troncons) { const deb = d; d += t.longueur; for (; i < n && i * PAS <= d; i++) { pente[i] = typeof t.pente === 'number' ? t.pente : t.pente(i * PAS - deb); this.village[i] = t.milieu === 'village' ? 1 : 0; this.pierre[i] = t.milieu === 'pierrier' ? 1 : 0; vir[i] = t.virages; this.foret[i] = t.milieu === 'foret' ? 1 : 0; this.crete[i] = t.milieu === 'crete' ? 1 : 0; } }
    // Les changements de pente et de milieu s'étalent sur quelques dizaines de mètres.
    const lisser = (a: Float32Array, r: number) => { for (let k = 0; k < 3; k++) { const c = a.slice(); let s = 0; for (let j = -r; j <= r; j++) s += c[Math.max(0, Math.min(n - 1, j))]; for (let j = 0; j < n; j++) { a[j] = s / (2 * r + 1); s += c[Math.min(n - 1, j + r + 1)] - c[Math.max(0, j - r)]; } } };
    lisser(pente, 4); lisser(vir, 12); lisser(this.village, 7); lisser(this.pierre, 12); lisser(this.foret, 14); lisser(this.crete, 16);
    // Une boucle tourne d'un tour complet ; deux réglages du cap la ramènent à côté du départ sans changer sa longueur.
    let x = 0, z = 0, h = 0, ka = 0, kb = 0; const L = this.longueur, tour = (s: number) => (s / L) * Math.PI * 2;
    const serpente = (s: number) => bruit(s / 62, 3.3, graine) * 0.75 + bruit(s / 27, 9.1, graine + 1) * 0.42, capDe = (j: number) => { const s = j * PAS; return boucle ? tour(s) + ka * Math.cos(tour(s)) + kb * Math.sin(tour(s)) + 1.2 * Math.tanh((serpente(s) + 0.7 * bruit(s / 190, 6.1, graine + 5)) * vir[j]) : serpente(s) * vir[j]; };
    if (boucle) for (let k = 0; k < 12; k++) { let ex = 0, ez = 0; for (let j = 0; j < n; j++) { const c = capDe(j); ex += Math.sin(c); ez += Math.cos(c); } ka += (2 * (-85 - ex)) / L; kb -= (2 * (-60 - ez)) / L; }
    for (let j = 0; j < n; j++) {
      const s = j * PAS, c = capDe(j);
      this.x[j] = x; this.z[j] = z; this.h[j] = h; this.cap[j] = c;
      this.devers[j] = (1 - 0.8 * this.village[j]) * (0.24 * bruit(s / 150, 1.7, graine + 2) + 0.12 * Math.sign(bruit(s / 150, 1.7, graine + 2)));
      x += Math.sin(c) * PAS; z += Math.cos(c) * PAS; h += (pente[j] + 0.035 * bruit(s / 9, 5.5, graine + 3)) * PAS;
    }
    lisser(this.devers, 14);
    const plusBas = this.h.reduce((a, b) => Math.min(a, b)); this.bas = plusBas - 150; this.fond = boucle ? plusBas - 45 : this.bas;
    const min = (a: Float32Array) => a.reduce((p, q) => Math.min(p, q)), max = (a: Float32Array) => a.reduce((p, q) => Math.max(p, q));
    // La boucle est centrée sur l'origine : les calculs de la carte graphique restent précis.
    if (boucle) { const mx = (min(this.x) + max(this.x)) / 2, mz = (min(this.z) + max(this.z)) / 2; for (let j = 0; j < n; j++) { this.x[j] -= mx; this.z[j] -= mz; } }
    this.rayon = Math.max(max(this.x) - min(this.x), max(this.z) - min(this.z)) / 2;
    if (decor) { this.hautMonts = decor.monts.haut; if (decor.mer) { const m = decor.mer, j = Math.floor((m.vers ?? 0) * (n - 1)); this.niveau = plusBas - m.sous; this.fond = this.niveau - 30; this.mer = { angle: Math.atan2(this.x[j], this.z[j]), ouvert: m.ouvert ?? 0, ile: !!m.ile }; } if (decor.volcan) { const v = decor.volcan, l = Math.hypot(v.x, v.z), D = this.rayon + v.r * 0.62; this.cone = { x: (v.x / l) * D, z: (v.z / l) * D, r: v.r, h: v.h }; } }
    this.x0 = min(this.x) - MARGE; this.z0 = min(this.z) - MARGE;
    const nx = this.nx = Math.ceil((max(this.x) + MARGE - this.x0) / CELLULE) + 1, nz = this.nz = Math.ceil((max(this.z) + MARGE - this.z0) / CELLULE) + 1;
    // Grille large : hauteur moyenne du sentier alentour, plus le profil de travers, le tout adouci.
    const g = this.base = new Float32Array(nx * nz); this.pres = new Int32Array(nx * nz); if (boucle) this.large = new Float32Array(nx * nz);
    const saut = boucle ? 16 : 5, mou = boucle ? 220 : 30, exact = (px: number, pz: number): [number, number, number] => { let sw = 0, sh = 0, best = 1e18, bi = 0; for (let j = 0; j < n; j += saut) { const dx = px - this.x[j], dz = pz - this.z[j], q = dx * dx + dz * dz, w = 1 / ((q + mou) * (q + mou)); sw += w; sh += w * this.h[j]; if (q < best) { best = q; bi = j; } } 
      // Le point le plus proche se cherche ensuite au mètre : sinon, dans un virage, on se trompe de côté et le relief fait une marche.
      if (boucle && best < 1e5) for (const pas of [5, 1]) for (;;) { let mieux = false; for (const k of [bi - pas, bi + pas]) { if (k < 0 || k >= n) continue; const q = (px - this.x[k]) ** 2 + (pz - this.z[k]) ** 2; if (q < best) { best = q; bi = k; mieux = true; break; } } if (!mieux) break; }
      return [sh / sw, best, bi]; };
    // À taille réelle, on calcule d'abord une case sur quatre ; seules celles qui bordent le sentier ont droit au calcul complet.
    const F = 4, ax = Math.ceil(nx / F) + 1, gros: [number, number, number][] = []; if (boucle) for (let b = 0; b < Math.ceil(nz / F) + 1; b++) for (let a = 0; a < ax; a++) gros.push(exact(this.x0 + a * F * CELLULE, this.z0 + b * F * CELLULE));
    // Loin du sentier, le relief est adouci : sans cela, chaque virage tracerait un pli jusqu'à l'horizon.
    const doucement = Float32Array.from(gros, (v, i) => { const px = this.x0 + (i % ax) * F * CELLULE, pz = this.z0 + Math.floor(i / ax) * F * CELLULE; return v[0] + this.travers(v[2], this.cote(px, pz, v[2]) * Math.sqrt(v[1])); });
    for (let k = 0; k < 6; k++) { const c = doucement.slice(); for (let i = 0; i < c.length; i++) { const a = i % ax, l = [a ? i - 1 : i, a < ax - 1 ? i + 1 : i, i >= ax ? i - ax : i, i + ax < c.length ? i + ax : i]; doucement[i] = (c[i] * 2 + l.reduce((q, o) => q + c[o], 0)) / 6; } }
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
      const px = this.x0 + a * CELLULE, pz = this.z0 + b * CELLULE; let v: [number, number, number];
      if (boucle) {
        const A = Math.floor(a / F), B = Math.floor(b / F), o = B * ax + A, G = [o, o + 1, o + ax, o + ax + 1], fx = a / F - A, fz = b / F - B, m = G.reduce((p, q) => (gros[q][1] < gros[p][1] ? q : p)), pres = gros[m][1] < 330 * 330; v = pres ? exact(px, pz) : gros[m];
        this.large![b * nx + a] = pres ? Math.sqrt(v[1]) : melanger(melanger(Math.sqrt(gros[G[0]][1]), Math.sqrt(gros[G[1]][1]), fx), melanger(Math.sqrt(gros[G[2]][1]), Math.sqrt(gros[G[3]][1]), fx), fz);
        const bi = this.pres[b * nx + a] = v[2], loin = melanger(melanger(doucement[G[0]], doucement[G[1]], fx), melanger(doucement[G[2]], doucement[G[3]], fx), fz), e = pres ? Math.sqrt(v[1]) : 1e9;
        g[b * nx + a] = pres ? melanger(v[0] + this.travers(bi, this.cote(px, pz, bi) * e), loin, doux(34, 150, e)) : loin; continue;
      }
      v = exact(px, pz); const bi = v[2]; this.pres[b * nx + a] = bi; const e = Math.sqrt(v[1]), c = this.cote(px, pz, bi) * e;
      g[b * nx + a] = v[0] + this.travers(bi, c);
    }
    for (let k = 0; k < (boucle ? 3 : 4); k++) { const c = g.slice(); for (let b = 1; b < nz - 1; b++) for (let a = 1; a < nx - 1; a++) { const o = b * nx + a; g[o] = (c[o] * 2 + c[o - 1] + c[o + 1] + c[o - nx] + c[o + nx]) / 6; } }
  }
  /** Relief lointain. Le bord du terrain descend le rejoindre : pas de tranche visible entre les deux. */
  montagne(px: number, pz: number): number {
    const y = this.relief(px, pz); let q = this.mer?.ile ? this.niveau - 45 : this.mer ? melanger(y, this.niveau - 45, this.large_(px, pz, this.rayon + 150)) : y;
    const c = this.cone; if (c) { const dx = px - c.x, dz = pz - c.z, d = Math.hypot(dx, dz) / c.r, a = Math.atan2(dx, dz); if (d < 1.25) { const u = Math.max(0, 1 - d), rav = 1 - 0.13 * Math.abs(bruit(a * 5, d * 2.4, 88)) * doux(0.05, 0.4, d); q = Math.max(q, this.niveau - 45 + (c.h + 45) * (u ** 1.55 * rav + 0.10 * fbm(px / 420, pz / 420, 4, 89) * u) - c.h * 0.16 * doux(0.075, 0.02, d)); } }
    return q;
  }
  /** Part de mer dans cette direction, au-delà du rayon `r0`. */
  private large_(px: number, pz: number, r0: number) { const m = this.mer!; let e = Math.atan2(px, pz) - m.angle; e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI; const r = Math.hypot(px, pz); return doux(m.ouvert + 0.28, m.ouvert - 0.12, Math.abs(e) + 0.22 * fbm(px / 700, pz / 700, 3, 87)) * doux(r0 - 40, r0 + 40, r); }
  private relief(px: number, pz: number): number {
    const x = px - this.x0 - (this.nx * this.maille) / 2, z = pz - this.z0 - (this.nz * this.maille) / 2, r = Math.max(0, Math.hypot(x, z) - (this.boucle ? this.rayon - 500 : 0));
    const wx = 260 * fbm(x / 900, z / 900, 3, 77), wz = 260 * fbm(x / 900 + 9, z / 900, 3, 78), loin = doux(1300, 4000, r), masse = 0.62 + 0.75 * fbm(x / 3600 + 4, z / 3600, 2, 80);
    return this.fond - 25 + 30 * fbm(x / 400, z / 400, 3, 81) * doux(500, 1500, r) + 2500 * this.hautMonts * loin * Math.max(0.25, masse) * cretes((x + wx) / 2900 + 8.2, (z + wz) / 2900 + 1.4, 9, 82) ** 1.25 + 150 * loin * cretes((x + wx) / 420, (z + wz) / 420, 4, 95) + 380 * doux(800, 2200, r) * cretes((x + wx) / 800, (z + wz) / 800, 6, 90) * (1 - loin * 0.5);
  }
  /** Hauteur où poser un pied, une touffe, un rocher : celle du sol affiché. */
  /** Endroits dégagés par une rencontre : ovales le long du sentier. */
  readonly vides: { x: number; z: number; c: number; si: number; ru: number; rd: number; s: number }[] = [];
  /** Cuvettes creusées pour une rencontre : une crique, un lac. L'eau y est de niveau, le terrain descend dedans. */
  readonly cuves: Cuve[] = [];
  creuser(nom: string, s: number, o: { d: number; ru: number; rd: number; sous: number; prof: number; marge: number; mur?: number }): void { if (this.cuves.some(c => c.nom === nom && Math.abs(c.s - s) < 1)) return; const q = this.point(s, o.d); this.cuves.push({ ...o, nom, s, x: q.x, z: q.z, c: Math.cos(q.cap), si: Math.sin(q.cap), niveau: this.lire(this.h, s) - o.sous }); }
  /** Lits de ruisseau qui coupent le sentier : un petit ravin qui suit la pente du terrain. */
  readonly lits: { nom: string; s: number; x: number; z: number; c: number; si: number; large: number; demi: number; prof: number }[] = [];
  raviner(nom: string, s: number, large: number, demi: number, prof = 0.42): void { if (this.lits.some(l => l.nom === nom && Math.abs(l.s - s) < 1)) return; const q = this.point(s); this.lits.push({ nom, s, x: q.x, z: q.z, c: Math.cos(q.cap), si: Math.sin(q.cap), large, demi, prof }); }
  /** Écart au fil de l'eau, dans le repère d'un lit : le long du sentier, puis en travers. */
  static fil(d: number): number { return Math.sin(d * 0.35) * 0.9 * Math.min(1, Math.abs(d) / 4); }
  /** De combien le terrain est creusé ici. */
  ravin(px: number, pz: number): number { let k = 0; for (const o of this.lits) { const ex = px - o.x, ez = pz - o.z; if (ex * ex + ez * ez > (o.demi + 4) ** 2) continue; const v = ex * o.c - ez * o.si, u = ex * o.si + ez * o.c - Parcours.fil(v), l = o.large * (0.5 + 0.1 * fbm(v / 2, o.s, 2, 31)), t = Math.abs(u) - l + 0.12 * fbm(px / 1.1, pz / 1.1, 2, 74); k = Math.max(k, o.prof * doux(0.42, -0.5, t) * doux(o.demi + 1.5, o.demi - 2.5, Math.abs(v)) * (0.86 + 0.28 * fbm(px / 0.8, pz / 0.8, 2, 75))); } return k; }
  private cuvette(px: number, pz: number, y: number): number {
    for (const o of this.cuves) {
      const ex = px - o.x, ez = pz - o.z, m = Math.min(o.ru, o.rd), g = Math.max(o.ru, o.rd) + o.marge + (o.mur ? 9 : 4); if (ex * ex + ez * ez > g * g) continue;
      const u = (ex * o.si + ez * o.c) / o.ru, v = (ex * o.c - ez * o.si) / o.rd, t = (Math.hypot(u, v) - 1 + 0.1 * fbm(px / 3.1, pz / 3.1, 2, 71)) * m; if (t > o.marge + (o.mur ? 7 : 2)) continue;
      const w = t < 0 ? o.niveau - o.prof * doux(0, m * 0.75, -t) : o.niveau + 0.16 * t; const b = w + 0.05 * fbm(px / 1.3, pz / 1.3, 2, 72); y = melanger(b, y, y < b ? doux(1.4, o.marge + 1.8, t) : doux(0, o.marge, t));
      // La paroi : elle s'élève derrière l'eau, s'éboule sur les côtés, et rejoint le relief.
      if (o.mur) { const f = doux(-0.15, 0.55, (v * Math.sign(o.d)) / Math.max(0.2, Math.hypot(u, v))), h = o.niveau + o.mur * (0.75 + 0.5 * fbm(px / 2.6, pz / 2.6, 3, 73)) * doux(0.1, 2.1, t); y = Math.max(y, melanger(y, h, f * doux(6.8, 3.6, t))); }
    } return y;
  }
  noye(x: number, z: number): boolean { for (const o of this.vides) { const ex = x - o.x, ez = z - o.z, u = (ex * o.si + ez * o.c) / o.ru, v = (ex * o.c - ez * o.si) / o.rd; if (u * u + v * v < 1) return true; } return false; }
  poser(px: number, pz: number): number { return this.surface ? this.surface(px, pz) : this.sol(px, pz); }
  private cote(px: number, pz: number, j: number) { return (px - this.x[j]) * Math.cos(this.cap[j]) - (pz - this.z[j]) * Math.sin(this.cap[j]) > 0 ? 1 : -1; }
  private travers(j: number, d: number) {
    const c = this.crete[j], a = Math.abs(d);
    return melanger(this.devers[j] * (0.55 + 0.45 * this.foret[j]) * 130 * Math.tanh(d / 130), -0.62 * (this.boucle ? 170 * Math.tanh((Math.sqrt(a * a + 36) - 6) / 170) : Math.sqrt(a * a + 36) - 6), c);
  }
  /** Valeur d'un tableau du sentier à la distance s. */
  lire(t: Float32Array, s: number) { const q = Math.min(this.n - 1.001, Math.max(0, s / PAS)), i = Math.floor(q); return melanger(t[i], t[i + 1], q - i); }
  point(s: number, d = 0) { const c = this.lire(this.cap, s); return { x: this.lire(this.x, s) + Math.cos(c) * d, z: this.lire(this.z, s) - Math.sin(c) * d, cap: c }; }
  /** Position (distance s, écart d) la plus proche sur le sentier. d > 0 : à gauche du coureur. */
  proche(px: number, pz: number): { s: number; d: number } {
    const a = Math.max(0, Math.min(this.nx - 1, Math.round((px - this.x0) / this.maille))), b = Math.max(0, Math.min(this.nz - 1, Math.round((pz - this.z0) / this.maille)));
    let j = this.pres[b * this.nx + a], q = (px - this.x[j]) ** 2 + (pz - this.z[j]) ** 2;
    for (const pas of [4, 1]) for (;;) { let mieux = false; for (const v of [-pas, pas]) { const k = j + v; if (k < 0 || k >= this.n) continue; const e = (px - this.x[k]) ** 2 + (pz - this.z[k]) ** 2; if (e < q) { q = e; j = k; mieux = true; break; } } if (!mieux) break; }
    const c = this.cap[j], dx = px - this.x[j], dz = pz - this.z[j], long = dx * Math.sin(c) + dz * Math.cos(c), lat = dx * Math.cos(c) - dz * Math.sin(c);
    return { s: j * PAS + Math.max(-1, Math.min(1, long)), d: Math.abs(long) > 1.5 ? Math.sign(lat || 1) * Math.sqrt(q) : lat };
  }
  sol(px: number, pz: number, p = this.proche(px, pz)): number {
    const fx = Math.max(0, Math.min(this.nx - 1.001, (px - this.x0) / this.maille)), fz = Math.max(0, Math.min(this.nz - 1.001, (pz - this.z0) / this.maille)), a = Math.floor(fx), b = Math.floor(fz), o = b * this.nx + a, g = this.base;
    const large = melanger(melanger(g[o], g[o + 1], fx - a), melanger(g[o + this.nx], g[o + this.nx + 1], fx - a), fz - b);
    const e = Math.abs(p.d), j = Math.round(p.s), loin = doux(5, this.boucle ? 34 : 20, e), pres = this.lire(this.h, p.s) + this.travers(Math.min(this.n - 1, Math.max(0, j)), p.d);
    const vi = this.lire(this.village, p.s), bord = doux(0.7 + 2.4 * vi, 1.9 + 5 * vi, e), calme = 1 - 0.85 * vi * doux(40, 14, e);
    let y = melanger(pres, large, loin);
    y += calme * (bord * (0.16 + 0.2 * fbm(px / 2.3, pz / 2.3, 3, 20)) + doux(2, 9, e) * 1.0 * fbm(px / 11, pz / 11, 3, 30) + doux(8, 45, e) * 7 * fbm(px / 55, pz / 55, 4, 40));
    if (this.large) { const w = this.large, E = melanger(melanger(w[o], w[o + 1], fx - a), melanger(w[o + this.nx], w[o + this.nx + 1], fx - a), fz - b); y += doux(70, 420, E) * 46 * fbm(px / 430, pz / 430, 4, 45); if (E > 300) y = melanger(y, this.montagne(px, pz) - 12, doux(300, 1150, E + 160 * fbm(px / 300, pz / 300, 3, 44)));
      // La mer : falaise ou grève, à quelques dizaines de mètres du sentier, du côté du large.
      if (this.mer?.ouvert) { const j = Math.min(this.n - 1, Math.max(0, Math.round(p.s))), k = doux(34 + 14 * fbm(px / 40, pz / 40, 3, 85), 74 + 26 * fbm(px / 60, pz / 60, 3, 86), E) * this.large_(px, pz, Math.hypot(this.x[j], this.z[j]) - 30); if (k > 0) y = melanger(y, this.niveau - 24, k); } }
    else if (e > 165) y = melanger(y, this.montagne(px, pz) - 7, doux(165, 380, e + 60 * fbm(px / 90, pz / 90, 3, 44)));
    // Le sentier lui-même : légèrement creusé, jamais tout à fait plat.
    if (this.cuves.length) y = this.cuvette(px, pz, y); if (this.lits.length) y -= this.ravin(px, pz);
    return y - 0.05 * (1 - bord) * (1 - e * e * 0.3) + 0.022 * bruit(px * 1.7, pz * 1.7, 50) + 0.03 * bruit(px * 0.6, pz * 0.6, 51);
  }
  /** Distance au sentier, approchée et rapide. */
  loinDuSentier(px: number, pz: number) { const w = this.large; if (!w) return Math.abs(this.proche(px, pz).d); const a = Math.max(0, Math.min(this.nx - 1, Math.round((px - this.x0) / this.maille))), b = Math.max(0, Math.min(this.nz - 1, Math.round((pz - this.z0) / this.maille))); return w[b * this.nx + a]; }
  /** Part de forêt en un point : des clairières, et une lisière irrégulière. */
  densite(px: number, pz: number, p = this.proche(px, pz)): number {
    const j = Math.min(this.n - 1, Math.max(0, Math.round(p.s))), e = Math.abs(p.d);
    const bois = this.foret[j] * (0.86 + 0.5 * fbm(px / 38, pz / 38, 2, 60)), ailleurs = doux(38, 90, e) * doux(-0.12, 0.22, fbm(px / 60, pz / 60, 3, 61)) * (1 - 0.85 * this.crete[j]) * (1 - 0.7 * this.pierre[j]);
    const vi = this.village[j]; if (vi > 0.05 && e < 46) return 0;
    return Math.max(bois, ailleurs * (1 - this.foret[j])) * doux(2.0, 4.2, e + 0.8 * (hasard(px * 3, pz * 3, 62) - 0.5));
  }
}
