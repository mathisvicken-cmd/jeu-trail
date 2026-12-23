/**
 * Ce qui a un corps : troncs, rochers, tables, barques, gens, coureurs, animaux. Rien ne passe au travers.
 * Deux temps : on anticipe (`voie`, `contourner`), on s'écarte avant d'arriver dessus ; et si l'on se touche quand même, `pousser` sépare les corps.
 */
export interface Solide { x: number; z: number; /** Arrondi, ou rayon d'un corps rond. */ r: number; /** Hauteur : ce qu'on enjambe et ce qu'on contourne. */ h: number; /** Demi-largeur, demi-longueur et orientation d'un corps allongé. */ l?: number; L?: number; cap?: number; /** À qui ce corps appartient. */ qui?: object; /** Vitesse (m/s), dans le monde. */ vx?: number; vz?: number }
/** Le sentier, vu par quelqu'un qui le suit. */
export interface Trace { point(s: number, d?: number): { x: number; z: number; cap: number } }
const CASE = 3, cle = (a: number, b: number) => a * 73856 + b;
/** Un caillou sur lequel on peut poser le pied : dôme de rayon r et de hauteur h. */
export interface Pierre { x: number; z: number; r: number; y: number }

export class Solides {
  private grille = new Map<number, Solide[]>(); private cailloux = new Map<number, Pierre[]>(); /** Tout ce qui bouge ou qu'une rencontre a posé : refait à chaque image. */ mobiles: Solide[] = [];
  /** Remplace les arbres et les rochers : on change de lieu. */
  semer(l: Solide[], p: Pierre[]) { this.grille.clear(); this.cailloux.clear(); const range = <T extends { x: number; z: number }>(g: Map<number, T[]>, o: T) => { const k = cle(Math.floor(o.x / CASE), Math.floor(o.z / CASE)), q = g.get(k); if (q) q.push(o); else g.set(k, [o]); }; for (const o of l) range(this.grille, o); for (const o of p) range(this.cailloux, o); }
  /** Un endroit dégagé par une rencontre : plus d'arbre, plus de rocher. */
  retirer(noye: (x: number, z: number) => boolean) { for (const g of [this.grille, this.cailloux] as Map<number, { x: number; z: number }[]>[]) for (const [k, l] of g) if (l.some(o => noye(o.x, o.z))) g.set(k, l.filter(o => !noye(o.x, o.z))); }
  /** Les corps à moins de R mètres (environ). */
  *autour(x: number, z: number, R: number, moi?: object): Generator<Solide> {
    const a0 = Math.floor((x - R) / CASE), a1 = Math.floor((x + R) / CASE), b0 = Math.floor((z - R) / CASE), b1 = Math.floor((z + R) / CASE);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const l = this.grille.get(cle(a, b)); if (l) yield* l; }
    for (const o of this.mobiles) if (o.qui !== moi && Math.abs(o.x - x) < R + (o.L ?? 0) && Math.abs(o.z - z) < R + (o.L ?? 0)) yield o;
  }
  /** Hauteur d'une pierre sous ce point, ou très bas s'il n'y en a pas. */
  pierre(x: number, z: number): number {
    let y = -1e9; const a = Math.floor(x / CASE), b = Math.floor(z / CASE), fx = x / CASE - a, fz = z / CASE - b;
    for (let i = fx < 0.15 ? -1 : 0; i <= (fx > 0.85 ? 1 : 0); i++) for (let j = fz < 0.15 ? -1 : 0; j <= (fz > 0.85 ? 1 : 0); j++) { const l = this.cailloux.get(cle(a + i, b + j)); if (l) for (const o of l) { const q = ((x - o.x) ** 2 + (z - o.z) ** 2) / (o.r * o.r); if (q < 1) y = Math.max(y, o.y - o.r * 0.75 * (1 - Math.sqrt(1 - q * 0.9))); } } return y;
  }
  /** Sépare un corps rond de tout ce qui le touche. `max` : déplacement permis cette image, pour ne jamais sauter. */
  pousser(moi: object, x: number, z: number, r: number, max: number, haut = 0): { x: number; z: number; touche: Solide | null } {
    let px = x, pz = z, touche: Solide | null = null;
    for (let k = 0; k < 3; k++) { let mieux = 0, nx = 0, nz = 0; for (const o of this.autour(px, pz, r + 1.5, moi)) { if (o.h <= haut) continue; const e = ecart(o, px, pz), t = r + o.r - e.d; if (t > mieux + 1e-4) { mieux = t; nx = e.nx; nz = e.nz; touche = o; } } if (!mieux) break; px += nx * mieux; pz += nz * mieux; }
    const d = Math.hypot(px - x, pz - z); if (d > max && d > 0) { px = x + ((px - x) * max) / d; pz = z + ((pz - z) * max) / d; } return { x: px, z: pz, touche };
  }
  /**
   * Pour qui suit le sentier : l'écart à prendre et la vitesse à ne pas dépasser pour ne rien heurter.
   * `d` : écart actuel ; `vise` : écart souhaité ; `v` : vitesse ; `haut` : ce que l'on enjambe en ce moment.
   */
  voie(moi: object, p: Trace, s: number, d: number, vise: number, v: number, r: number, bord = 9, haut = 0): { d: number; v: number } {
    const ici = p.point(s, d), long = Math.min(8, Math.max(1.8, v * 1.7)), L: { a: number; b: number; s0: number; s1: number; c: number; u: number }[] = [];
    for (const o of this.autour(ici.x, ici.z, long + 1, moi)) {
      if (o.h <= haut) continue; let q = p.point(s), ds = (o.x - q.x) * Math.sin(q.cap) + (o.z - q.z) * Math.cos(q.cap); if (ds > long + 2 || ds < -3) continue; if (Math.abs(ds) > 0.6) { q = p.point(s + ds); ds += (o.x - q.x) * Math.sin(q.cap) + (o.z - q.z) * Math.cos(q.cap); }
      const c = (o.x - q.x) * Math.cos(q.cap) - (o.z - q.z) * Math.sin(q.cap), e = (o.cap ?? 0) - q.cap, l = o.l ?? 0, M = o.L ?? 0, tr = Math.abs(l * Math.cos(e)) + Math.abs(M * Math.sin(e)) + o.r + r, av = Math.abs(l * Math.sin(e)) + Math.abs(M * Math.cos(e)) + o.r + r, u = (o.vx ?? 0) * Math.sin(q.cap) + (o.vz ?? 0) * Math.cos(q.cap);
      const libre = ds - av, ferme = v - u; if (ds + av < -0.05 || libre > long) continue; if (libre > 0.25 && (o.vx !== undefined || o.vz !== undefined) && (ferme < 0.12 || libre / ferme > 1.8)) continue; L.push({ a: c - tr - 0.07, b: c + tr + 0.07, s0: libre, s1: ds + av, c, u });
    }
    if (!L.length) return { d: vise, v: Infinity };
    // Les écarts interdits, puis le plus proche écart libre de celui qu'on souhaite.
    const pris = (x: number) => L.some(o => x > o.a + 1e-6 && x < o.b - 1e-6); let but = vise;
    if (pris(vise)) { let mieux = 1e9; for (const o of L) for (const x of [o.a, o.b]) { if (Math.abs(x) > bord || pris(x)) continue; let c = Math.abs(x - vise) + 0.7 * Math.abs(x - d); for (const q of L) if (q.s0 < 0.9 && (d - q.c) * (x - q.c) < 0) c += 6; if (c < mieux) { mieux = c; but = x; } } if (mieux > 1e8) but = d; }
    // À côté d'un corps, on ne change pas de côté.
    for (const o of L) if (o.s0 < 0 && (d - o.c) * (but - o.c) < 0) but = d > o.c ? Math.max(d, o.b) : Math.min(d, o.a);
    let vmax = Infinity; for (const o of L) if (o.s0 > -0.1 && d > o.a + 0.05 && d < o.b - 0.05) { const reste = Math.min(d - o.a, o.b - d), temps = reste / Math.max(0.5, 0.45 * v), arrive = Math.max(0, o.s0) / Math.max(0.2, v - o.u); if (arrive < temps * 1.15) vmax = Math.min(vmax, Math.max(0, o.u) + Math.max(0.25, Math.max(0, o.s0) / Math.max(0.35, temps))); }
    return { d: but, v: vmax };
  }
  /** Pour un animal qui va droit : de combien tourner (rad) pour passer à côté, et à quelle vitesse. */
  contourner(moi: object, x: number, z: number, cap: number, long: number, r: number, cote: number): { d: number; v: number } {
    const si = Math.sin(cap), co = Math.cos(cap); let pres = 1e9, tour = 0, v = Infinity; for (const o of this.autour(x, z, long + 1, moi)) { const dx = o.x - x, dz = o.z - z, R = o.r + r + Math.max(o.l ?? 0, (o.L ?? 0) * 0.8), av = dx * si + dz * co, tr = dx * co - dz * si; if (av < -R * 0.3 || av > long + R || Math.abs(tr) > R) continue; const g = Math.max(0, av - R); if (g >= pres) continue; pres = g; const c = Math.abs(tr) < 0.12 ? cote : -Math.sign(tr), D = Math.max(0.35, Math.hypot(av, tr)); tour = Math.max(-1.5, Math.min(1.5, Math.atan2(tr, Math.max(0.01, av)) + c * Math.asin(Math.min(1, R / D)))); if (g < 0.4) v = 1.2 + 3 * g; } return { d: tour, v };
  }
}
/** Distance et direction d'un point au corps (hors arrondi). */
export function ecart(o: Solide, x: number, z: number): { d: number; nx: number; nz: number } {
  const dx = x - o.x, dz = z - o.z; if (!o.l && !o.L) { const d = Math.hypot(dx, dz); return d > 1e-5 ? { d, nx: dx / d, nz: dz / d } : { d: 0, nx: 1, nz: 0 }; }
  const c = Math.cos(o.cap ?? 0), s = Math.sin(o.cap ?? 0), u = dx * c - dz * s, w = dx * s + dz * c, l = o.l ?? 0, L = o.L ?? 0, qu = Math.max(-l, Math.min(l, u)), qw = Math.max(-L, Math.min(L, w)); let eu = u - qu, ew = w - qw, d = Math.hypot(eu, ew);
  if (d < 1e-5) { const a = l - Math.abs(u), b = L - Math.abs(w); if (a < b) { eu = Math.sign(u) || 1; ew = 0; d = -a; } else { eu = 0; ew = Math.sign(w) || 1; d = -b; } return { d, nx: eu * c + ew * s, nz: -eu * s + ew * c }; } return { d, nx: (eu * c + ew * s) / d, nz: (-eu * s + ew * c) / d };
}
