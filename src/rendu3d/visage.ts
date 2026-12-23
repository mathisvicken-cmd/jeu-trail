import { BufferAttribute, type BufferGeometry, type Matrix4, Vector3 } from 'three';
/**
 * Le visage bouge : il cligne, sourit, grimace dans l'effort, s'éteint quand il n'a plus rien, s'étonne.
 * Les déplacements viennent des expressions d'origine du corps (outils/visages.py) ; ici, chaque point du modèle allégé prend celui du point le plus proche.
 */
export type Mine = 'cligne' | 'sourire' | 'effort' | 'vide' | 'surprise';
export const MINES: Mine[] = ['cligne', 'sourire', 'effort', 'vide', 'surprise'];
let T: Int16Array[] | null = null, enCours: Promise<void> | null = null; const L = 18;
export const recevoirVisages = (b: ArrayBuffer) => { T = []; for (let o = 0; o < b.byteLength;) { const n = new DataView(b).getInt32(o, true); T.push(new Int16Array(b, o + 4, n * L)); o += 4 + n * L * 2; } };
export function chargerVisages(base = './3d/'): Promise<void> { return (enCours ??= fetch(base + 'visages.bin').then(r => { if (!r.ok) throw new Error('visages'); return r.arrayBuffer(); }).then(recevoirVisages).catch(() => { enCours = null; })); }
/** Pose `aMine0` à `aMine4` sur une maille de la tête. Rend faux si le visage n'est pas chargé : il reste alors immobile. */
export function visage(g: BufferGeometry, repos: Matrix4, femme: boolean): boolean {
  if (g.getAttribute('aMine0')) return true; if (!T) return false; const t = T[femme ? 1 : 0], C = 60, cle = (x: number, y: number, z: number) => `${x},${y},${z}`, cases = new Map<string, number[]>();
  for (let i = 0; i < t.length; i += L) { const k = cle(Math.floor(t[i] / C), Math.floor(t[i + 1] / C), Math.floor(t[i + 2] / C)), l = cases.get(k); if (l) l.push(i); else cases.set(k, [i]); }
  const P = g.getAttribute('position'), n = P.count, v = new Vector3(), A = MINES.map(() => new Float32Array(n * 3)); let bouge = 0;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(repos).multiplyScalar(1e4); const x = Math.floor(v.x / C), y = Math.floor(v.y / C), z = Math.floor(v.z / C); let m = C * C, b = -1;
    for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (let d = -1; d < 2; d++) for (const j of cases.get(cle(x + a, y + c, z + d)) ?? []) { const e = (t[j] - v.x) ** 2 + (t[j + 1] - v.y) ** 2 + (t[j + 2] - v.z) ** 2; if (e < m) { m = e; b = j; } }
    if (b >= 0) { bouge++; for (let k = 0; k < 5; k++) for (let c = 0; c < 3; c++) A[k][i * 3 + c] = t[b + 3 + k * 3 + c] * 1e-5; }
  }
  if (!bouge) return false; A.forEach((a, k) => g.setAttribute('aMine' + k, new BufferAttribute(a, 3))); return true;
}
/** À glisser dans le nuanceur ; `uInverse` ramène du repère debout à celui de la maille. */
export const VISAGE = { tete: 'attribute vec3 aMine0,aMine1,aMine2,aMine3,aMine4;uniform float uMine[5];', corps: 'transformed+=(uInverse*vec4(aMine0*uMine[0]+aMine1*uMine[1]+aMine2*uMine[2]+aMine3*uMine[3]+aMine4*uMine[4],0.)).xyz;' };
/** Ce que le visage raconte : une humeur voulue par la scène, ou à défaut ce que l'effort en fait. Les yeux clignent tout seuls. */
export class Visage {
  readonly poids = { value: [0, 0, 0, 0, 0] }; /** Mines demandées ; vide = le visage suit l'effort. */ voulu: Partial<Record<Mine, number>> | null = null; private t = Math.random() * 3; private prochain = 1 + 3 * Math.random(); private vie = Math.random() * 9;
  maj(dt: number, effort: number, fatigue: number, sourire = 0): void {
    this.t += dt; this.vie += dt; const p = this.poids.value, w = this.voulu, souffle = 0.12 * Math.sin(this.vie * 1.9) + 0.08 * Math.sin(this.vie * 0.7);
    const but = [0, w ? w.sourire ?? 0 : sourire + 0.1 * (1 - fatigue) * (1 - effort), w ? w.effort ?? 0 : Math.max(0, Math.min(0.85, 0.1 + 0.75 * effort * (0.45 + 0.55 * fatigue) + souffle * effort)), w ? w.vide ?? 0 : Math.max(0, Math.min(0.8, (fatigue - 0.5) * 1.5)), w ? w.surprise ?? 0 : 0], k = 1 - Math.exp(-6 * dt); for (let i = 1; i < 5; i++) p[i] += (but[i] - p[i]) * k;
    // Un clignement : fermer vite, rouvrir un peu moins vite ; parfois deux de suite.
    if (this.t > this.prochain) { const u = this.t - this.prochain; p[0] = u < 0.07 ? u / 0.07 : Math.max(0, 1 - (u - 0.07) / 0.13); if (u > 0.21) { this.t = 0; this.prochain = Math.random() < 0.15 ? 0.12 : 1.6 + 3.4 * Math.random(); } } else p[0] = 0; p[0] = Math.max(p[0], w?.cligne ?? 0);
    // Les paupières ne se ferment pas deux fois : ce que la grimace plisse déjà compte dans le clignement.
    p[0] *= 1 - 0.55 * Math.min(1, p[2] + 0.5 * p[3] + 0.35 * p[1]);
  }
}
