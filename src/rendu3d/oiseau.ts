import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, MathUtils, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { avecBrume } from './ciel';

/**
 * L'oiseau est modelé plume par plume et volé à la main : il avance bec en avant, penche dans son virage comme le veut
 * sa vitesse, plane longtemps puis donne quelques coups d'aile. Le corps regarde vers +Z, son aile gauche est vers +X.
 */
export type Volant = 'aigle' | 'goeland';
interface Plumage { /** Demi-envergure et longueur du corps (m). */ demi: number; long: number; poignet: number; corde: number; doigts: number; pointe: number; dessus: string; dessous: string; remige: string; bout: string; corps: string; ventre: string; tete: string; queue: string; bandeQueue: string; bec: string; croisiere: number; /** Battements par seconde. */ coup: number; dieder: number }
const ESPECES: Record<Volant, Plumage> = {
  aigle: { demi: 0.96, long: 0.82, poignet: 0.5, corde: 0.4, doigts: 7, pointe: 0.03, dessus: '#4d3726', dessous: '#3e2b1d', remige: '#4a3524', bout: '#241a14', corps: '#4a3220', ventre: '#3b281b', tete: '#a9763c', queue: '#54402e', bandeQueue: '#241a14', bec: '#3b3936', croisiere: 9.5, coup: 2.3, dieder: 0.13 },
  goeland: { demi: 0.63, long: 0.56, poignet: 0.44, corde: 0.15, doigts: 6, pointe: 0.2, dessus: '#8d979f', dessous: '#eceeed', remige: '#a4adb4', bout: '#1d1f22', corps: '#f3f3ef', ventre: '#f6f6f2', tete: '#fafaf6', queue: '#f8f8f4', bandeQueue: '#f8f8f4', bec: '#e9b22e', croisiere: 7.5, coup: 3.1, dieder: 0.05 },
};
const plein = (g: BufferGeometry, c: string) => { const n = g.getAttribute('position').count, k = new Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const nappe = (P: number[], C: number[], I: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
/** Une plume : lame bombée, effilée, qui part de (x, z) dans la direction `a` (0 = vers l'arrière, positif = vers le bout de l'aile). */
function plume(x: number, z: number, y: number, a: number, l: number, w: number, c0: string, c1: string, rond = 0.6, tache = 0.62): BufferGeometry {
  const P: number[] = [], C: number[] = [], I: number[] = [], N = 9, A = new Color(c0), B = new Color(c1), dx = Math.sin(a), dz = -Math.cos(a), k = new Color();
  for (let i = 0; i <= N; i++) { const t = i / N, e = w * 0.5 * Math.min(1, 0.55 + t * 2) * Math.pow(Math.max(0, 1 - Math.pow(t, 3 + 4 * rond)), 0.5); for (let j = -1; j <= 1; j++) { P.push(x + dx * l * t - dz * e * j, y - 0.05 * l * t * t - (j ? 0.0018 : 0), z + dz * l * t + dx * e * j); k.copy(A).lerp(B, MathUtils.smoothstep(t, tache - 0.12, tache + 0.12)).multiplyScalar(j ? 1 : 0.82); C.push(k.r, k.g, k.b); } if (i < N) { const o = i * 3; I.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5); } }
  return nappe(P, C, I);
}
/** L'aile gauche à plat : x le long de l'envergure, z vers l'avant. */
function aile(p: Plumage): BufferGeometry {
  const L = p.demi, W = p.poignet, l: BufferGeometry[] = [], avant = (u: number) => (u < W ? 0.16 * p.corde + 0.42 * p.corde * Math.sin((u / W) * 1.45) : 0.58 * p.corde - (0.3 + p.pointe * 5) * p.corde * ((u - W) / (1 - W)) ** 1.6), dos = (u: number) => p.corde * (0.72 - 0.42 * Math.max(0, (u - W * 0.8) / (1 - W * 0.8)));
  // Secondaires, puis primaires : du corps vers le bout, chacune passe sous la précédente.
  const S = 13; for (let i = 0; i < S; i++) { const u = 0.05 + (W - 0.02) * (i / (S - 1)); l.push(plume(u * L, avant(u) - dos(u) * 0.55, -0.004 - i * 0.0004, 0.04 + 0.1 * (i / S), p.corde * (0.74 - 0.08 * (i / S)), p.demi * 0.07, p.remige, p.pointe > 0.1 ? p.dessous : p.bout, 0.75, 0.86)); }
  const D = p.doigts + 3; for (let i = 0; i < D; i++) { const t = i / (D - 1), u = W + (0.86 - W) * t * 0.8 + 0.02, a = 0.2 + (p.pointe > 0.1 ? 1.16 : 1.22) * t ** 0.85, long = p.pointe > 0.1 ? L * (0.22 + 0.24 * t) : L * (0.36 + 0.12 * Math.sin(t * 2.6)); l.push(plume(u * L, avant(u) - dos(u) * 0.4, -0.006 - i * 0.0006, a, long, p.demi * (p.pointe > 0.1 ? 0.075 : 0.062), p.remige, p.bout, p.pointe > 0.1 ? 0.2 : 0.35, p.pointe > 0.1 ? 0.95 - 0.55 * t : 0.42)); }
  // Le bras : un vrai profil, épais au bord d'attaque, dessus et dessous de couleurs différentes, avec les rangs de couvertures.
  const U = 26, V = 9, su = new Color(p.dessus), so = new Color(p.dessous), k = new Color();
  for (const f of [1, -1]) { const P: number[] = [], C: number[] = [], I: number[] = []; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const u = (i / U) * 0.9, v = j / V, c = dos(u) * (1 - 0.35 * MathUtils.smoothstep(u, 0.75, 0.9)), e = p.corde * 0.085 * (1 - 0.72 * u) * Math.sqrt(v) * (1 - v) * 2.6; P.push(u * L, f > 0 ? e + 0.003 : -e * 0.35 - 0.012 * (1 - Math.abs(2 * v - 1)) * 0.3, avant(u) - v * c - (v > 0.9 ? 0.012 * Math.sin(i * 2.4) : 0)); const rang = Math.floor(v * 4 + 0.25 * Math.sin(i * 2.4)); k.copy(f > 0 ? su : so).multiplyScalar(0.86 + 0.09 * (rang % 2) + 0.1 * Math.abs(Math.sin(i * 1.7 + rang))); if (u > 0.72 && p.pointe > 0.1 && f > 0) k.lerp(new Color(p.bout), MathUtils.smoothstep(u, 0.72, 0.86)); C.push(k.r, k.g, k.b); if (i < U && j < V) { const o = i * (V + 1) + j; if (f > 0) I.push(o, o + V + 1, o + 1, o + 1, o + V + 1, o + V + 2); else I.push(o, o + 1, o + V + 1, o + 1, o + V + 2, o + V + 1); } } l.push(nappe(P, C, I)); }
  return mergeGeometries(l);
}
/** Le corps, du bec à la queue, en anneaux. */
function corps(p: Plumage): BufferGeometry {
  const L = p.long, g = p.pointe > 0.1, R: [number, number, number, number][] = g ? [[0.5, 0.012, 0.012, 0.02], [0.47, 0.034, 0.036, 0.018], [0.42, 0.046, 0.05, 0.016], [0.36, 0.048, 0.05, 0.01], [0.28, 0.06, 0.06, 0.002], [0.16, 0.084, 0.082, -0.004], [0.02, 0.09, 0.086, -0.004], [-0.12, 0.074, 0.07, 0.002], [-0.24, 0.046, 0.042, 0.01], [-0.32, 0.024, 0.018, 0.014], [-0.36, 0.004, 0.004, 0.014]] : [[0.5, 0.01, 0.012, 0.012], [0.47, 0.034, 0.036, 0.012], [0.42, 0.046, 0.05, 0.012], [0.35, 0.054, 0.056, 0.008], [0.26, 0.078, 0.072, 0.002], [0.14, 0.104, 0.094, -0.004], [0, 0.108, 0.096, -0.004], [-0.14, 0.088, 0.076, 0.002], [-0.25, 0.056, 0.046, 0.008], [-0.33, 0.03, 0.02, 0.012], [-0.37, 0.004, 0.004, 0.012]];
  const P: number[] = [], C: number[] = [], I: number[] = [], A = 18, k = new Color(), dos = new Color(p.corps), ve = new Color(p.ventre), te = new Color(p.tete); R.forEach(([z, w, h, y], i) => { for (let j = 0; j <= A; j++) { const a = (j / A) * Math.PI * 2; P.push(Math.cos(a) * w * L, (y + Math.sin(a) * h) * L, z * L); k.copy(Math.sin(a) > -0.1 ? dos : ve).lerp(te, MathUtils.smoothstep(z, 0.26, 0.36)).multiplyScalar(0.9 + 0.16 * Math.abs(Math.sin(i * 3.1 + j * 2.3))); C.push(k.r, k.g, k.b); if (i < R.length - 1 && j < A) { const o = i * (A + 1) + j; I.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } } });
  const l = [nappe(P, C, I)];
  // Bec crochu, œil, pattes repliées sous la queue.
  const B: number[] = [], K: number[] = [], J: number[] = [], bec = new Color(p.bec), cire = new Color('#e3b23a'), lb = g ? 0.1 : 0.085; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const t = i / 8, a = (j / 8) * Math.PI * 2, r = (g ? 0.017 : 0.024) * (1 - t ** 2.2) + 0.0015; B.push(Math.cos(a) * r * L * 0.7, (0.013 + Math.sin(a) * r - 0.022 * t ** 3 * (g ? 0.7 : 1.3)) * L, (0.485 + lb * t) * L); k.copy(g ? bec : t < 0.35 ? cire : bec); if (g && t > 0.68 && Math.sin(a) < 0) k.set('#b8301f'); K.push(k.r, k.g, k.b); if (i < 8 && j < 8) { const o = i * 9 + j; J.push(o, o + 9, o + 1, o + 1, o + 9, o + 10); } } l.push(nappe(B, K, J));
  for (const s of [-1, 1]) l.push(plein(new SphereGeometry(0.0085 * L, 8, 6).translate(s * 0.036 * L, 0.03 * L, 0.45 * L), '#14110f'), plein(new SphereGeometry(0.013 * L, 8, 6).scale(1, 1, 3.6).translate(s * 0.024 * L, -0.052 * L, -0.24 * L), g ? '#d9a93a' : '#d8b04a'));
  // Queue en éventail.
  const Q = 11; for (let i = 0; i < Q; i++) { const a = (i / (Q - 1) - 0.5) * (g ? 0.62 : 0.95); l.push(plume(Math.sin(a) * 0.03 * L, -0.26 * L, 0.012 * L - Math.abs(i - 5) * 0.0011, a, L * (g ? 0.27 : 0.31), L * 0.075, p.queue, p.bandeQueue, 0.9, 0.78)); }
  return mergeGeometries(l);
}
const formes = new Map<Volant, { corps: BufferGeometry; aile: BufferGeometry }>(); let matiere: MeshStandardMaterial | null = null;

export class Oiseau {
  readonly groupe = new Group(); readonly croisiere: number; private readonly p: Plumage; private readonly ailes: { m: Mesh; s: number }[] = []; private readonly repos: Float32Array; private t = Math.random() * 60; private phase = 0; private force = 0; private reste = 3; private bat = false;
  constructor(e: Volant) {
    const p = (this.p = ESPECES[e]); this.croisiere = p.croisiere; let f = formes.get(e); if (!f) formes.set(e, (f = { corps: corps(p), aile: aile(p) }));
    if (!matiere) { matiere = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: DoubleSide, envMapIntensity: 0.9 }); matiere.onBeforeCompile = avecBrume; matiere.customProgramCacheKey = () => 'plume'; }
    const c = new Mesh(f.corps, matiere); c.castShadow = true; this.groupe.add(c); this.repos = f.aile.getAttribute('position').array as Float32Array;
    for (const s of [1, -1]) { const m = new Mesh(f.aile.clone(), matiere); if (s < 0) m.scale.x = -1; m.castShadow = true; m.frustumCulled = false; m.position.set(s * p.long * 0.045, p.long * 0.045, p.long * 0.12); this.groupe.add(m); this.ailes.push({ m, s }); } this.maj(0, 0, false);
  }
  /** `effort` : il monte ou se retient dans un virage serré, il doit donc battre. */
  maj(dt: number, roulis: number, effort: boolean) {
    const p = this.p; this.t += dt; this.reste -= dt; if (this.reste < 0) { this.bat = !this.bat; this.reste = this.bat ? (2.5 + 3 * Math.random()) / p.coup : 3 + 5 * Math.random(); }
    const veut = this.bat || effort ? 1 : 0; this.force += (veut - this.force) * (1 - Math.exp(-5 * dt)); this.phase += dt * p.coup * Math.PI * 2 * (0.85 + 0.15 * this.force);
    // Descente franche ailes ouvertes, remontée plus rapide, poignet plié et main qui traîne.
    const c = this.phase + 0.35 * Math.sin(this.phase), s = Math.sin(c), monte = Math.max(0, Math.cos(c)), f = this.force, epaule = p.dieder + f * (0.12 + 0.62 * s) + (1 - f) * 0.02 * Math.sin(this.t * 1.7), main = (p.pointe > 0.1 ? -0.16 : 0.1) * (1 - f) + f * (-0.12 - 0.62 * monte + 0.3 * Math.max(0, -Math.cos(c))), pli = 0.16 * (1 - f) * (p.pointe > 0.1 ? 1 : 0.2) + f * (0.12 + 0.62 * monte), W = p.poignet * p.demi;
    for (const a of this.ailes) {
      const P = a.m.geometry.getAttribute('position'), o = P.array as Float32Array, r = this.repos, e0 = epaule - a.s * 0.05 * roulis;
      for (let i = 0; i < r.length; i += 3) { const x = r[i], y = r[i + 1], z = r[i + 2], u = MathUtils.smoothstep(x, W * 0.72, W * 1.28), q = u * pli, dx = x - W, X = u ? W + dx * Math.cos(q) + z * Math.sin(q) * 0.5 : x, Z = u ? z - Math.max(0, dx) * Math.sin(q) : z, bout = Math.max(0, x / p.demi - 0.6), ang = e0 + main * u + 0.5 * bout * bout * (f * -Math.cos(c) * 1.4 + (p.pointe > 0.1 ? 0.1 : 1.6)), in_ = Math.min(X, W), hors = X - in_, tw = -0.18 * f * Math.cos(c) * u * z; o[i] = Math.cos(e0) * in_ + Math.cos(ang) * hors - Math.sin(ang) * y; o[i + 1] = Math.sin(e0) * in_ + Math.sin(ang) * hors + Math.cos(ang) * y + tw; o[i + 2] = Z; }
      P.needsUpdate = true; a.m.geometry.computeVertexNormals();
    }
    this.groupe.position.y = -0.045 * p.demi * f * s; this.groupe.rotation.x = -0.04 * f * Math.cos(c);
  }
  liberer() { for (const a of this.ailes) a.m.geometry.dispose(); }
}
