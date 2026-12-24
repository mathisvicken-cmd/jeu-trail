import { Bone, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, Group, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { hasard } from './bruit';
import { avecBrume } from './ciel';
import { Atelier } from './objets';

/** Ce que le coureur porte vraiment : ce que le joueur a mis dans son sac, et ce qu'il en reste. */
export interface Equipement { /** Eau restante et contenance, en mL. */ eau: number; plein: number; aliments: Record<string, number>; batons: boolean; veste: boolean; montre: boolean; gilet: boolean; dossard?: number; /** Celle de l'arrivée, autour du cou. */ medaille?: boolean }
export const mat = (color: string, roughness = 0.6, o: ConstructorParameters<typeof MeshStandardMaterial>[0] = {}) => { const m = new MeshStandardMaterial({ color, roughness, ...o }); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'objet'; return m; };
const M: Record<string, MeshStandardMaterial> = {};
const partage = (k: string, f: () => MeshStandardMaterial) => (M[k] ??= f());
const maille = (g: BufferGeometry, m: MeshStandardMaterial, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const tour = (l: [number, number][], n = 16) => new LatheGeometry(l.map(([r, y]) => new Vector2(r, y)), n);

/** Flasque souple de 500 mL : elle se vide et se ratatine. */
export function flasque(niveau: number): Group {
  const g = new Group(), k = 0.5 + 0.5 * Math.min(1, niveau * 1.4), corps: [number, number][] = [[0, 0], [0.024, 0.003], [0.033, 0.02], [0.035, 0.07], [0.033, 0.115], [0.022, 0.14], [0.017, 0.148]];
  const peau = new Mesh(tour(corps), partage('flasque', () => mat('#e6f3f8', 0.12, { transparent: true, opacity: 0.42, depthWrite: false }))); peau.scale.set(0.55 + 0.45 * k, 1, 0.45 + 0.55 * k); peau.renderOrder = 3; g.add(peau);
  if (niveau > 0.02) { const h = 0.008 + 0.128 * Math.min(1, niveau), e = maille(tour([[0, 0.004], [0.022, 0.006], [0.031, 0.02], [0.0325, Math.min(0.07, h)], [0.031, h], [0, h]]), partage('eau', () => mat('#2f9fe0', 0.08, { emissive: '#0d4a78', emissiveIntensity: 0.35 }))); e.scale.copy(peau.scale); g.add(e); }
  g.add(maille(tour([[0, 0.146], [0.021, 0.146], [0.021, 0.166], [0.012, 0.17], [0, 0.17]]), partage('bouchon', () => mat('#f2b632', 0.45))), maille(tour([[0, 0.168], [0.008, 0.168], [0.007, 0.192], [0.01, 0.196], [0.008, 0.21], [0, 0.212]], 10), partage('tetine', () => mat('#2a6f9e', 0.35))));
  return g;
}
/** Emballage souple : deux feuilles soudées, gonflées au milieu, gaufrées aux bouts et un peu froissées. */
function sachet(l: number, h: number, e: number, k = 1): BufferGeometry {
  const N = 14, M = 26, P: number[] = [], U: number[] = [], I: number[] = []; for (const f of [1, -1]) for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / M, x = 2 * u - 1, y = 2 * v - 1, soude = Math.min(1, Math.max(0, (1 - Math.abs(y)) * 7 - 0.55)), gonfle = Math.sqrt(Math.max(0, 1 - x * x)) * soude ** 0.6, pli = 0.0011 * Math.sin(x * 9 + y * 13 + k) * Math.sin(y * 17 - x * 5 + k * 3) * gonfle, gaufre = soude < 0.02 ? 0.0005 * Math.sin(v * h * 3200) : 0; P.push((x * l * 0.5) * (1 - 0.07 * gonfle * (1 - Math.abs(y))), v * h, f * (gonfle * e * 0.5 + 0.0006 + pli + gaufre)); U.push(f > 0 ? u * 0.5 : 0.5 + (1 - u) * 0.5, v); if (i < N && j < M) { const o = (f > 0 ? 0 : (N + 1) * (M + 1)) + j * (N + 1) + i, q = o + N + 1; if (f > 0) I.push(o, o + 1, q, o + 1, q + 1, q); else I.push(o, q, o + 1, o + 1, q, q + 1); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** L'étiquette imprimée : recto à gauche, verso à droite. Marques inventées. */
function etiquette(id: string, fond: string, fond2: string, encre: string, nom: string, gout: string, poids: string): MeshStandardMaterial {
  return partage(`imp-${id}`, () => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d')!, d = x.createLinearGradient(0, 0, 0, 512); d.addColorStop(0, fond); d.addColorStop(1, fond2); x.fillStyle = d; x.fillRect(0, 0, 512, 512); x.textAlign = 'center';
    // Les cimes, en bas, puis le nom en long.
    for (const [o, a] of [[0.25, 0], [0.4, 40]]) { x.fillStyle = `rgba(255,255,255,${o})`; for (const X of [0, 256]) { x.beginPath(); x.moveTo(X, 512); for (let i = 0; i <= 8; i++) x.lineTo(X + i * 32, 400 + a - (i % 2 ? 60 : 0) - 14 * Math.sin(i * 2.3)); x.lineTo(X + 256, 512); x.fill(); } }
    x.save(); x.translate(148, 262); x.rotate(-Math.PI / 2); x.fillStyle = encre; x.font = '800 92px "Barlow Condensed", sans-serif'; x.fillText(nom, 0, 0); x.font = '600 34px "Barlow Condensed", sans-serif'; x.fillText(gout, 0, 46); x.restore();
    x.fillStyle = encre; x.font = '600 24px "Barlow Condensed", sans-serif'; x.fillText(poids, 128, 470); x.fillStyle = 'rgba(255,255,255,.88)'; x.fillRect(300, 120, 170, 210); x.fillStyle = '#23282c'; for (let i = 0; i < 9; i++) x.fillRect(312, 136 + i * 13, 146 - ((i * 37) % 60), 5); for (let i = 0; i < 26; i++) x.fillRect(318 + i * 5, 266, 1 + ((i * 7) % 3), 48);
    x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, 0, 512, 26); x.fillRect(0, 486, 512, 26); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; const m = mat('#ffffff', 0.3, { map: t, metalness: 0.28, side: DoubleSide }); m.customProgramCacheKey = () => 'papier'; return m; });
}
const FAITS = new Map<string, Group>();
/** Ce qu'on mange ou qu'on tient. Chaque forme n'est modelée qu'une fois. */
export function aliment(id: string, niveau = 0.75): Group { if (id === 'gourde') return flasque(niveau); let g = FAITS.get(id); if (!g) FAITS.set(id, (g = modeler(id))); return g.clone(true); }
function modeler(id: string): Group {
  const g = new Group(), w = new Atelier(), S = (r: number, n = 14) => new SphereGeometry(r, n, Math.round(n * 0.7));
  switch (id) {
    case 'compote': g.add(maille(sachet(0.066, 0.104, 0.027, 2), etiquette('compote', '#9ccc4a', '#5c9a2e', '#ffffff', 'VERGER', 'pomme · poire', '90 g'))); g.add(w.l_([[0.0052, 0], [0.0052, 0.02], [0.004, 0.02]], '#f3eee2', 'peint', 0, 0.098, 0).l_([[0.0095, 0], [0.0105, 0.002], [0.0105, 0.013], [0.009, 0.015], [0, 0.0155]], '#e8772e', 'peint', 0, 0.109, 0).fini()); return g;
    case 'barre': // Ouverte : l'emballage retroussé, la barre de céréales qui dépasse.
      g.add(maille(sachet(0.042, 0.088, 0.021, 5), etiquette('barre', '#8a4a22', '#5a2d14', '#ffe9c2', 'CAIRN', 'noisette · miel', '45 g'))); w.a(new RoundedBoxGeometry(0.031, 0.062, 0.015, 3, 0.004), '#a3683a', 'pierre', 0, 0.102, 0); for (let i = 0; i < 46; i++) { const a = hasard(i, 1), b = hasard(i, 2), c = i % 2 ? 1 : -1; w.a(S(0.0036 + 0.002 * hasard(i, 3), 8).scale(1.3, 0.8, 0.6), ['#d8a665', '#7a4524', '#e8c48a', '#5e3018'][i % 4], 'peint', (a - 0.5) * 0.028, 0.077 + b * 0.055, c * 0.0075, 0, 0, a * 6); } for (let i = 0; i < 7; i++) { const a = i * 0.9; w.a(new RoundedBoxGeometry(0.012, 0.014, 0.0008, 1, 0.0003), '#c9ced1', 'metal', Math.sin(a) * 0.018, 0.084, Math.cos(a) * 0.0105, 0.5 * Math.cos(a), a, 0); } g.add(w.fini()); return g;
    case 'gobelet': w.l_([[0, 0.004], [0.0255, 0], [0.0265, 0.002], [0.0335, 0.088], [0.0352, 0.09], [0.0348, 0.093], [0.0325, 0.091], [0.0255, 0.008], [0, 0.007]], '#e4572e', 'peau', 0, 0, 0, 0, 0, 0, 32).a(new CylinderGeometry(0.0312, 0.0312, 0.0012, 28), '#bfe0ea', 'verre', 0, 0.07, 0); for (const y of [0.03, 0.058]) w.a(new TorusGeometry(0.0262 + y * 0.088, 0.0006, 6, 32), '#ffd9c8', 'peau', 0, y, 0, Math.PI / 2); g.add(w.fini()); return g;
    case 'tarte': { const p = new Group(); p.rotation.set(Math.PI / 2, 0, Math.PI, 'ZXY'); p.position.y = 0.01; g.add(p); const A = 0.95; w.a(new CylinderGeometry(0.115, 0.108, 0.02, 14, 1, false, Math.PI - A / 2, A), '#d09a55', 'neige', 0, 0, 0.055); for (let i = 0; i < 9; i++) { const a = Math.PI - A / 2 + ((i + 0.5) / 9) * A; w.a(S(0.0085, 10), i % 2 ? '#c4823a' : '#dba55e', 'neige', Math.sin(a) * 0.112, 0.013, 0.055 + Math.cos(a) * 0.112); } for (let i = 0; i < 60; i++) { const a = Math.PI + (hasard(i, 1) - 0.5) * A * 0.92, r = 0.104 * Math.sqrt(hasard(i, 2)); w.a(S(0.0072, 9), ['#2b1f4a', '#3a2a5e', '#241a3c', '#4b2f5c'][i % 4], 'peau', Math.sin(a) * r, 0.0135, 0.055 + Math.cos(a) * r); } p.add(w.fini()); return g; }
    case 'orange': { const q = (r: number, m: string, c: string, e: number) => w.a(new SphereGeometry(r, 24, 12, 0, Math.PI * 0.5).rotateY(-Math.PI * 0.75).scale(1, 0.98, 1).translate(0, 0, e), c, m as 'peau'); q(0.038, 'pierre', '#ee8a1c', 0); q(0.0365, 'peint', '#fbe6c0', 0.0008); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = -1.15 + i * 0.575, f = new SphereGeometry(0.0145, 12, 8).scale(1.1, 0.62, 0.3); w.a(f, i % 2 ? '#f59a2a' : '#f2881c', 'peau', s * 0.0125 * Math.cos(a), 0.0195 * Math.sin(a) * 1.25, -0.0125 * Math.cos(a) * 1.0, 0, s * 0.785, a * 0.9); } g.add(w.fini()); return g; }
    case 'cloche': w.l_([[0, 0.006], [0.02, 0.004], [0.036, -0.008], [0.044, -0.05], [0.057, -0.112], [0.063, -0.124], [0.059, -0.125], [0.052, -0.11], [0.04, -0.05], [0.03, -0.012]], '#b0823a', 'laiton', 0, 0, 0, 0, 0, 0, 34).a(new TorusGeometry(0.0505, 0.0018, 6, 34), '#8f6526', 'laiton', 0, -0.082, 0, Math.PI / 2).t([0, -0.02, 0], [0.006, -0.118, 0.004], 0.003, 0.003, '#4c4a48', 'metal').a(S(0.0105), '#4c4a48', 'metal', 0.006, -0.12, 0.004).f([[-0.02, 0.002, 0], [-0.034, 0.05, 0], [0, 0.066, 0], [0.034, 0.05, 0], [0.02, 0.002, 0]], 0.0095, '#5a3520', 'tissu', 24, 8); g.add(w.fini()); return g;
    // Un grappillon, la queue dans la main : on mord dans les grains du dessus.
    case 'raisin': for (let i = 0; i < 40; i++) { const u = i / 40, a = i * 2.4, r = 0.027 * (0.45 + 0.75 * Math.sin(Math.PI * (0.16 + 0.72 * u))) * (0.55 + 0.45 * hasard(i, 4)); w.a(S(0.0098 + 0.0012 * hasard(i, 5), 12), ['#4a2a54', '#5b3566', '#3b2146', '#6b4274'][i % 4], 'peau', Math.cos(a) * r, 0.012 + u * 0.066, Math.sin(a) * r); } w.f([[0, 0.03, 0], [0.002, 0, 0.002], [0.004, -0.03, 0]], 0.0024, '#76803c', 'bois', 10, 6); g.add(w.fini()); return g;
    case 'mangue': { const f = S(0.036, 26), p = f.getAttribute('position'), v = new Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const t = v.y / 0.036; p.setXYZ(i, v.x * 0.92 + 0.007 * t * t, v.y * 1.32, v.z * 0.8); } f.computeVertexNormals(); w.a(f, '#e58a2c', 'peau', 0, 0.045, 0, 0, 0, 0.3).a(new CylinderGeometry(0.022, 0.026, 0.004, 22).scale(1, 1, 0.8), '#f7bf3a', 'peau', 0.026, 0.074, 0, 0, 0, -0.95).t([-0.01, 0.092, 0], [-0.013, 0.1, 0], 0.002, 0.0015, '#6b5230'); g.add(w.fini()); return g; }
    case 'telephone': w.a(new RoundedBoxGeometry(0.073, 0.15, 0.0085, 4, 0.004), '#23272b', 'metal').a(new RoundedBoxGeometry(0.068, 0.144, 0.0008, 3, 0.0003), '#0c1116', 'verre', 0, 0, 0.0043).a(new RoundedBoxGeometry(0.026, 0.026, 0.002, 3, 0.0008), '#15181b', 'peint', 0.019, 0.055, -0.0048); for (const y of [0.049, 0.061]) w.a(new CylinderGeometry(0.0046, 0.0046, 0.0012, 18), '#0a0f16', 'verre', 0.014, y, -0.0062, Math.PI / 2); g.add(w.fini()); return g;
    case 'boule': { const f = S(0.045, 22), p = f.getAttribute('position'); for (let i = 0; i < p.count; i++) { const k = 1 + 0.07 * Math.sin(p.getX(i) * 130 + 1) * Math.sin(p.getY(i) * 110) + 0.05 * Math.sin(p.getZ(i) * 160); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } f.computeVertexNormals(); g.add(w.a(f, '#f4f8fc', 'neige').fini()); return g; }
    default: // Le gel, le haut arraché.
      g.add(maille(sachet(0.044, 0.112, 0.015, 9), etiquette('gel', '#f4792e', '#c8321f', '#ffffff', 'CIME', 'citron · sel', '32 g'))); g.add(w.l_([[0.006, 0], [0.0045, 0.012], [0.0038, 0.012]], '#e9ecee', 'metal', 0, 0.106, 0).fini()); return g;
  }
}
/** Points du corps au repos, pour poser les objets à même la poitrine, le ventre ou la taille. */
export class Corps {
  constructor(private p: Float32Array) {}
  static lire(l: { maille: Mesh; repos: Matrix4 }[]): Corps { const p: number[] = [], v = new Vector3(); for (const { maille, repos } of l) { const a = maille.geometry.getAttribute('position'); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(repos); p.push(v.x, v.y, v.z); } } return new Corps(new Float32Array(p)); }
  /** Avancée de la surface devant (ou derrière) en (x, y). */
  face(x: number, y: number, devant = true, r = 0.03) { let m = -1; for (let i = 0; i < this.p.length; i += 3) if (Math.abs(this.p[i] - x) < r && Math.abs(this.p[i + 1] - y) < r) m = Math.max(m, devant ? this.p[i + 2] : -this.p[i + 2]); return devant ? m : -m; }
  /** Tour de taille : rayon dans une direction, à une hauteur donnée. */
  rayon(a: number, y: number, h = 0.03) { const s = Math.sin(a), c = Math.cos(a); let m = 0.08; for (let i = 0; i < this.p.length; i += 3) { if (Math.abs(this.p[i + 1] - y) > h || Math.abs(this.p[i]) > 0.24) continue; const x = this.p[i], z = this.p[i + 2], u = x * s + z * c; if (u > m && Math.abs(x * c - z * s) < 0.035) m = u; } return m; }
}
const numero = new Map<number, MeshStandardMaterial>();
function papier(n: number) {
  let m = numero.get(n); if (m) return m; const c = document.createElement('canvas'); c.width = 256; c.height = 192; const x = c.getContext('2d')!; x.fillStyle = '#fbf7ec'; x.fillRect(0, 0, 256, 192); x.fillStyle = '#e4572e'; x.fillRect(0, 0, 256, 38); x.fillStyle = '#fff'; x.font = '700 26px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.fillText('ENCORE UN COL', 128, 28); x.fillStyle = '#1d2a31'; x.font = '700 128px "Barlow Condensed", sans-serif'; x.fillText(String(n), 128, 158);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; m = mat('#ffffff', 0.75, { map: t, side: DoubleSide }); m.customProgramCacheKey = () => 'papier'; numero.set(n, m); return m;
}
/** Dossard qui épouse le haut du short et le ventre. */
export function dossard(corps: Corps, y: number, n: number): Mesh {
  const A = 8, B = 5, l = 0.2, h = 0.15, g = new BufferGeometry(), P: number[] = [], U: number[] = [], I: number[] = [];
  for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = ((i / A - 0.5) * l) / 0.155, yy = y + (j / B - 0.5) * h, r = Math.max(corps.rayon(a, yy, 0.02), corps.rayon(a, y, 0.05) * 0.97) + 0.022; P.push(Math.sin(a) * r, yy, Math.cos(a) * r); U.push(i / A, j / B); if (i < A && j < B) { const o = j * (A + 1) + i; I.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } }
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setIndex(I); g.computeVertexNormals(); const m = new Mesh(g, papier(n)); m.castShadow = true; return m;
}
function ceinture(corps: Corps, y: number): Mesh { const N = 40, P: number[] = [], I: number[] = []; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, r = corps.rayon(a, y, 0.035) + 0.009; for (const h of [-0.024, 0.024]) P.push(Math.sin(a) * r, y + h, Math.cos(a) * r); const o = i * 2, q = ((i + 1) % N) * 2; I.push(o, q, o + 1, q, q + 1, o + 1); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return maille(g, partage('ceinture', () => mat('#2b3238', 0.85, { side: DoubleSide }))); }
/** La médaille elle-même : un col et son lacet, frappés dans le laiton. L'origine est à l'anneau, le disque pend dessous. */
export function medaille(): Group {
  const g = new Group(), or = partage('medaille', () => mat('#c89a3e', 0.32, { metalness: 0.85 })), sombre = partage('medailleF', () => mat('#8a6424', 0.5, { metalness: 0.7 })), R = 0.034;
  const d = maille(new CylinderGeometry(R, R, 0.0045, 40), or, 0, -R - 0.004), f = maille(new CylinderGeometry(R * 0.86, R * 0.86, 0.0052, 40), sombre, 0, -R - 0.004); d.rotation.x = f.rotation.x = Math.PI / 2; g.add(d, f);
  // Le relief : trois cimes et un chemin.
  const cime = (x: number, h: number, l: number) => { const b = new BufferGeometry(), z = 0.0027; b.setAttribute('position', new BufferAttribute(new Float32Array([x - l, -R - 0.022, z, x + l, -R - 0.022, z, x, -R - 0.022 + h, z + 0.0016]), 3)); b.computeVertexNormals(); return maille(b, or); }; g.add(cime(-0.011, 0.021, 0.012), cime(0.011, 0.024, 0.013), cime(0, 0.033, 0.014), maille(new TorusGeometry(0.0048, 0.0011, 8, 18), or, 0, 0.001)); return g;
}
/** Un ruban plat qui suit une suite de points ; `n` : ce que regarde sa face en chaque point. */
export function ruban(P: Vector3[], N: Vector3[], large = 0.021): Mesh {
  const V: number[] = [], C: number[] = [], I: number[] = [], t = new Vector3(), w = new Vector3(), bandes: [number, string][] = [[-1, '#d9402a'], [-0.34, '#d9402a'], [-0.34, '#f4efe2'], [0.34, '#f4efe2'], [0.34, '#22506b'], [1, '#22506b']], c = new Color();
  P.forEach((p, i) => { t.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); w.crossVectors(N[i], t).normalize(); bandes.forEach(([u, x], j) => { V.push(p.x + (w.x * u * large) / 2, p.y + (w.y * u * large) / 2, p.z + (w.z * u * large) / 2); c.set(x); C.push(c.r, c.g, c.b); if (i < P.length - 1 && j % 2 === 0) { const a = i * 6 + j, b = a + 6; I.push(a, a + 1, b, a + 1, b + 1, b); } }); });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(V), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals(); return maille(g, partage('ruban', () => { const m = mat('#ffffff', 0.7, { side: DoubleSide, vertexColors: true }); m.customProgramCacheKey = () => 'ruban'; return m; }));
}
/** Autour du cou : le ruban suit la nuque, les épaules et la poitrine, la médaille repose sur le sternum. */
function collier(corps: Corps, f: number): Group {
  const g = new Group(), bas = 1.2 * f, P: Vector3[] = [], N: Vector3[] = [], M = 40; let ch = 0; for (let k = -1; k <= 1; k++) ch = Math.max(ch, corps.face(k * 0.03, bas, true, 0.03));
  const face = (x: number, y: number) => { const z = corps.face(x, y, true, 0.028); return z > 0 ? z : 0.05; };
  for (let i = 0; i <= M; i++) {
    const u = (i / M) * 2 - 1, c = Math.sign(u) || 1, a = Math.abs(u); // 0 : la nuque ; 1 : l'anneau.
    if (a < 0.3) { const q = (a / 0.3) * Math.PI * 0.5; P.push(new Vector3(c * 0.078 * f * Math.sin(q), (1.475 + 0.012 * Math.sin(q)) * f, -0.062 * f * Math.cos(q) + 0.0 * f)); N.push(new Vector3(c * Math.sin(q), 0.5, -Math.cos(q)).normalize()); }
    else { const q = (a - 0.3) / 0.7, x = c * (0.078 * (1 - q) + 0.004) * f, y = (1.487 - 0.02 * q) * f + (bas - 1.467 * f) * q ** 1.05, z = Math.max(face(x, Math.min(y, 1.42 * f)) * Math.min(1, q * 5.5), 0) + 0.009 + 0.006 * q; P.push(new Vector3(x, y, z)); N.push(new Vector3(c * 0.15 * (1 - q), 0.5 * (1 - Math.min(1, q * 3)), 1).normalize()); }
  }
  g.add(ruban(P, N)); const m = medaille(); m.position.set(0, bas - 0.004, ch + 0.02); m.rotation.x = 0.06; g.add(m); return g;
}
/** Du creux de la main à la pointe (m). */ export const LONG_BATON = 1.0;
/** Bâton de trail : poignée en mousse, dragonne, brins de carbone, rondelle et pointe. L'origine est au creux de la main, la pointe en bas. */
export function baton(): Group {
  const g = new Group(), L = LONG_BATON, noir = partage('poignee', () => mat('#24292d', 0.92)), brin = partage('brin', () => mat('#1b1f23', 0.32, { metalness: 0.25 })), rouge = partage('tube', () => mat('#d9402a', 0.35, { metalness: 0.4 })), alu = partage('alu', () => mat('#b9bfc4', 0.3, { metalness: 0.8 }));
  g.add(maille(tour([[0, -0.115], [0.011, -0.115], [0.0125, -0.09], [0.0118, -0.03], [0.0135, 0.0], [0.012, 0.03], [0.0145, 0.052], [0.0165, 0.062], [0.013, 0.073], [0, 0.076]], 12), noir), maille(new CylinderGeometry(0.0082, 0.0078, 0.32, 10), rouge, 0, -0.26), maille(new CylinderGeometry(0.0072, 0.0068, 0.3, 10), brin, 0, -0.565), maille(new CylinderGeometry(0.0062, 0.005, 0.26, 10), rouge, 0, -0.84));
  for (const y of [-0.42, -0.71]) g.add(maille(new CylinderGeometry(0.0095, 0.0095, 0.03, 10), alu, 0, y)); g.add(maille(tour([[0.004, 0.012], [0.024, 0.0], [0.026, -0.004], [0.004, 0.002]], 14), noir, 0, -L + 0.055), maille(new CylinderGeometry(0.0045, 0.0015, 0.05, 8), alu, 0, -L + 0.025));
  const s = maille(new TorusGeometry(0.05, 0.0045, 5, 20).scale(0.55, 1, 1.4), partage('dragonne', () => mat('#3a4147', 0.95)), 0.004, 0.018); s.rotation.y = Math.PI / 2; g.add(s); return g;
}

const marque = (g: Group, id: string, niveau = 1) => { g.userData.id = id; g.userData.niveau = niveau; return g; };
/** Range tout sur le corps au repos. `os` : l'os qui portera l'objet. Rend ce qu'il faut retirer pour rééquiper. */
export function equiper(o: Object3D, corps: Corps, e: Equipement, haut: number): Object3D[] {
  const f = haut / 0.93, l: Object3D[] = [], os = (n: string) => o.getObjectByName(n) as Bone;
  const pose = (x: Object3D, b: string, px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0) => { x.position.set(px, py, pz); x.rotation.set(rx, ry, rz); o.add(x); x.updateMatrixWorld(true); os(b).attach(x); l.push(x); };
  o.updateMatrixWorld(true);
  const nb = Math.max(1, Math.ceil(e.plein / 500)), part = Math.max(0, e.eau), rep = Array.from({ length: Math.min(2, nb) }, (_, i) => { const c = nb === 1 ? 500 : e.plein / nb; return nb === 1 ? part / 500 : Math.min(1, Math.max(0, part / 2 / Math.min(500, c)) * (i ? 1 : 1)); });
  if (e.gilet) {
    // Une flasque de chaque côté de la poitrine, tétine vers le haut.
    rep.forEach((n, i) => { const x = (i ? -1 : 1) * 0.088 * f, y = 1.19 * f, z0 = corps.face(x, y + 0.02), z1 = corps.face(x, y + 0.13); pose(marque(flasque(n), 'gourde', n), 'spine_03', x, y - 0.01, z0 + 0.016, Math.atan2(z1 - z0, 0.11) * 0.9, 0, (i ? 1 : -1) * 0.05); });
    const places: [number, number, number][] = [[0.125, 1.115, 0.12], [-0.125, 1.115, -0.12], [0.075, 1.1, 0], [-0.075, 1.1, 0], [0.15, 1.16, 0.3], [-0.15, 1.16, -0.3]]; let k = nb === 1 ? 1 : 0; const pris = new Set<number>(); if (nb === 1) { const x = -0.088 * f, y = 1.225 * f; places.unshift([x / f, y / f, 0.04]); k = 0; }
    for (const [id, n] of Object.entries(e.aliments)) for (let i = 0; i < n && k < places.length; i++, k++) { pris.add(k); const [x, y, r] = places[k], z = corps.face(x * f, y * f + 0.05); pose(marque(aliment(id), id), 'spine_02', x * f, y * f, z + 0.008, 0.04, x * 2.4, -r); }
    if (e.batons) for (const s of [0, 1, 2]) { const t = maille(new CylinderGeometry(0.0085, 0.0085, 0.36, 7), partage('tube', () => mat('#d9402a', 0.35, { metalness: 0.4 }))); const y = (1.13 + 0.024 * s) * f; pose(t, 'spine_02', 0, y, corps.face(0, y, false) - 0.007, 0, 0, Math.PI / 2 + 0.03); }
    if (e.veste) { const v = maille(new CapsuleGeometry(0.036, 0.17, 6, 12), partage('roulee', () => mat('#2f7fd0', 0.6))); const y = 1.225 * f; pose(v, 'spine_03', 0, y, corps.face(0, y, false) - 0.022, 0, 0, Math.PI / 2); }
  } else {
    const y = 1.03 * f; pose(ceinture(corps, y), 'pelvis', 0, 0, 0); rep.forEach((n, i) => { const a = (nb === 1 || i ? -1 : 1) * 2.15, r = corps.rayon(a, y) + 0.034; pose(marque(flasque(n), 'gourde', n), 'pelvis', Math.sin(a) * r, y - 0.075, Math.cos(a) * r, 0.12, a, a > 0 ? -0.3 : 0.3); });
    let k = 0; for (const [id, n] of Object.entries(e.aliments)) for (let i = 0; i < n && k < 5; i++, k++) { const a = [-0.72, -1.15, 0.72, 1.15, 1.6][k], r = corps.rayon(a, y) + 0.011; pose(marque(aliment(id), id), 'pelvis', Math.sin(a) * r, y - 0.045, Math.cos(a) * r, 0, a, 0); }
    if (e.batons) for (const s of [0, 1, 2]) { const t = maille(new CylinderGeometry(0.0085, 0.0085, 0.36, 7), partage('tube', () => mat('#d9402a', 0.35, { metalness: 0.4 }))); pose(t, 'pelvis', 0, y + 0.05 + 0.022 * s, corps.face(0, y + 0.05, false) - 0.022, 0, 0, Math.PI / 2); }
    if (e.veste) { const v = maille(new CapsuleGeometry(0.034, 0.15, 6, 12), partage('roulee', () => mat('#2f7fd0', 0.6))); const a = Math.PI - 0.75, r = corps.rayon(a, y) + 0.03; pose(v, 'pelvis', Math.sin(a) * r, y - 0.05, Math.cos(a) * r, 0, a, Math.PI / 2); }
  }
  if (e.montre) { const m = os('lowerarm_l'), h = os('hand_l'), a = new Vector3(), b = new Vector3(); o.worldToLocal(m.getWorldPosition(a)); o.worldToLocal(h.getWorldPosition(b)); const g = new Group(), dir = b.clone().sub(a).normalize(); g.add(maille(new TorusGeometry(0.03, 0.006, 8, 20).scale(1, 0.85, 2), partage('bracelet', () => mat('#1b2126', 0.7)))); g.add(maille(new CylinderGeometry(0.02, 0.02, 0.011, 18).rotateZ(Math.PI / 2), partage('cadran', () => mat('#0f1a1f', 0.25)), 0, 0, 0)); g.children[1].position.set(0.012, 0.028, 0); g.children[1].rotation.z = 1.2; const p = a.lerp(b, 0.9); g.position.copy(p); g.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), dir); o.add(g); g.updateMatrixWorld(true); m.attach(g); l.push(g); }
  if (e.medaille) pose(collier(corps, f), 'spine_03', 0, 0, 0);
  if (e.dossard) { const y = 1.03 * f, d = dossard(corps, y, e.dossard); d.userData.dossard = y + 0.075; d.userData.avant = corps.face(0, y + 0.075); pose(d, 'spine_01', 0, 0, 0); }
  return l;
}
/** Casquette de trail : calotte à panneaux cousus, bandeau, bouton et visière bombée, ajustée au crâne. */
export function casquette(tete: { haut: number; large: number; long: number; z: number }, couleur: string): Group {
  const g = new Group(), a = tete.large + 0.013, c = tete.long + 0.014, b = 0.098, A = 60, B = 14, P: number[] = [], K: number[] = [], I: number[] = [], base = tete.haut - 0.083;
  const bord = (az: number) => base + 0.004 * Math.cos(az), rang = (az: number, e: number): [number, number, number] => { const co = Math.cos(e) ** 0.72, y = bord(az) + b * Math.sin(e) ** 0.92; return [Math.sin(az) * a * co, y, tete.z + Math.cos(az) * c * co]; };
  for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const az = (i / A) * Math.PI * 2, e = (j / B) * (Math.PI / 2 - 0.02); P.push(...rang(az, e)); const couture = Math.abs(((az / (Math.PI / 3)) % 1) - 0.5) > 0.47 ? 0.72 : 1, devant = Math.cos(az) > 0.5 ? 1.12 : 0.92; const k = j === 0 ? 0.7 : couture * devant; K.push(k, k, k); if (i < A && j < B) { const o = j * (A + 1) + i; I.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } }
  const dome = new BufferGeometry(); dome.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); dome.setAttribute('color', new BufferAttribute(new Float32Array(K), 3)); dome.setIndex(I); dome.computeVertexNormals();
  // Visière : une feuille épaisse qui part du bord et plonge un peu sur les côtés.
  const V: number[] = [], W: number[] = [], J: number[] = [], n = 24, m = 8; for (const f of [0, 1]) for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, az = u * 1.02, r = j / m, [x, y, z] = rang(az, 0), L = 0.078 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)) * r; V.push(x * (1 + 0.05 * r), y + 0.004 - 0.30 * L - 0.012 * u * u * r + (f ? -0.0035 : 0), z + L); const k = f ? 0.55 : 1.02 - 0.12 * (Math.abs(r - 0.82) < 0.07 ? 1 : 0); W.push(k, k, k); if (i < n && j < m) { const o = f * (m + 1) * (n + 1) + j * (n + 1) + i, q = o + n + 1; if (f) J.push(o, o + 1, q, o + 1, q + 1, q); else J.push(o, q, o + 1, o + 1, q, q + 1); if (j === m - 1 && !f) { const d = (m + 1) * (n + 1); J.push(q, q + d, q + 1, q + 1, q + d, q + d + 1); } } }
  const vis = new BufferGeometry(); vis.setAttribute('position', new BufferAttribute(new Float32Array(V), 3)); vis.setAttribute('color', new BufferAttribute(new Float32Array(W), 3)); vis.setIndex(J); vis.computeVertexNormals();
  const tissu = mat(couleur, 0.82, { vertexColors: true, side: DoubleSide }); tissu.customProgramCacheKey = () => 'casquette'; g.add(maille(dome, tissu), maille(vis, tissu), maille(new CapsuleGeometry(0.006, 0.002, 4, 8), tissu.clone(), 0, base + b, tete.z)); (g.children[2] as Mesh<BufferGeometry, MeshStandardMaterial>).material.vertexColors = false; (g.children[2] as Mesh<BufferGeometry, MeshStandardMaterial>).material.onBeforeCompile = avecBrume; return g;
}
