import { Bone, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Object3D, SRGBColorSpace, TorusGeometry, Vector2, Vector3 } from 'three';
import { avecBrume } from './ciel';

/** Ce que le coureur porte vraiment : ce que le joueur a mis dans son sac, et ce qu'il en reste. */
export interface Equipement { /** Eau restante et contenance, en mL. */ eau: number; plein: number; aliments: Record<string, number>; batons: boolean; veste: boolean; montre: boolean; gilet: boolean; dossard?: number }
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
const sachet = (l: number, h: number, e: number) => { const b = new BoxGeometry(l, h, e, 4, 6, 2), p = b.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h + 0.5, bout = Math.min(1, Math.min(y, 1 - y) * 5); p.setZ(i, p.getZ(i) * (0.15 + 0.85 * bout)); p.setY(i, p.getY(i) + h / 2); } b.computeVertexNormals(); return b; };
/** Ce qu'on mange : le gel, la gourde de compote, la barre. */
export function aliment(id: string, niveau = 0.75): Group {
  const g = new Group();
  if (id === 'compote') { g.add(maille(sachet(0.062, 0.1, 0.026), partage('compote', () => mat('#7cb342', 0.35))), maille(new CylinderGeometry(0.011, 0.013, 0.024, 10), partage('bec', () => mat('#fdf3dc', 0.4)), 0, 0.112)); g.add(maille(new BoxGeometry(0.064, 0.03, 0.0275), partage('etiq', () => mat('#fff3d0', 0.6)), 0, 0.05)); }
  else if (id === 'barre') { g.add(maille(sachet(0.038, 0.125, 0.02), partage('barre', () => mat('#b5531f', 0.3, { metalness: 0.35 }))), maille(new BoxGeometry(0.04, 0.04, 0.0215), partage('etiq2', () => mat('#f7d774', 0.55)), 0, 0.06)); }
  else if (id === 'gobelet') g.add(maille(tour([[0, 0], [0.026, 0], [0.034, 0.09], [0.032, 0.09], [0.025, 0.006], [0, 0.006]]), partage('gobelet', () => mat('#3f8fb5', 0.45, { side: DoubleSide }))));
  else if (id === 'tarte') { const p = new Group(); p.rotation.set(Math.PI / 2, 0, Math.PI, 'ZXY'); g.add(p); p.add(maille(new CylinderGeometry(0.075, 0.07, 0.025, 3), partage('tarte', () => mat('#d9a25c', 0.8))), maille(new CylinderGeometry(0.068, 0.068, 0.012, 3), partage('myrtille', () => mat('#40285e', 0.35)), 0, 0.018)); }
  else if (id === 'orange') g.add(maille(new CylinderGeometry(0.036, 0.036, 0.02, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2), partage('orange', () => mat('#f28c1e', 0.45))));
  else if (id === 'cloche') g.add(maille(tour([[0.012, 0], [0.05, -0.02], [0.062, -0.12], [0.056, -0.12], [0.045, -0.03], [0.01, -0.01]]), partage('cloche', () => mat('#b98a3a', 0.35, { metalness: 0.8, side: DoubleSide }))));
  else if (id === 'gourde') return flasque(niveau);
  else if (id === 'raisin') for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 0.09 - i * 0.0062, r = 0.026 * (1 - i / 19); g.add(maille(new CapsuleGeometry(0.011, 0.004, 4, 8), partage('raisin', () => mat('#5b2f66', 0.35)), Math.cos(a) * r, y, Math.sin(a) * r)); }
  else if (id === 'mangue') { const m = maille(new CapsuleGeometry(0.038, 0.03, 6, 14), partage('mangue', () => mat('#f0932b', 0.4)), 0, 0.05); m.rotation.z = 0.5; g.add(m); }
  else if (id === 'telephone') g.add(maille(new BoxGeometry(0.075, 0.15, 0.009), partage('tel', () => mat('#1c2024', 0.2))));
  else if (id === 'boule') g.add(maille(new CapsuleGeometry(0.045, 0.01, 6, 10), partage('neige', () => mat('#f4f8fc', 0.9))));
  else g.add(maille(sachet(0.04, 0.115, 0.017), partage('gel', () => mat('#e4572e', 0.22, { metalness: 0.4 }))), maille(new BoxGeometry(0.042, 0.035, 0.0185), partage('etiq3', () => mat('#ffffff', 0.5)), 0, 0.05));
  return g;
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
  for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = ((i / A - 0.5) * l) / 0.155, yy = y + (j / B - 0.5) * h, r = Math.max(corps.rayon(a, yy, 0.02), corps.rayon(a, y, 0.05) * 0.97) + 0.012; P.push(Math.sin(a) * r, yy, Math.cos(a) * r); U.push(i / A, j / B); if (i < A && j < B) { const o = j * (A + 1) + i; I.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } }
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setIndex(I); g.computeVertexNormals(); const m = new Mesh(g, papier(n)); m.castShadow = true; return m;
}
function ceinture(corps: Corps, y: number): Mesh { const N = 40, P: number[] = [], I: number[] = []; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, r = corps.rayon(a, y, 0.035) + 0.009; for (const h of [-0.024, 0.024]) P.push(Math.sin(a) * r, y + h, Math.cos(a) * r); const o = i * 2, q = ((i + 1) % N) * 2; I.push(o, q, o + 1, q, q + 1, o + 1); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return maille(g, partage('ceinture', () => mat('#2b3238', 0.85, { side: DoubleSide }))); }
export function baton(): Group { const g = new Group(); g.add(maille(new CylinderGeometry(0.0075, 0.005, 1.13, 7), partage('tube', () => mat('#d9402a', 0.35, { metalness: 0.4 })), 0, -0.57), maille(new CylinderGeometry(0.013, 0.012, 0.17, 8), partage('poignee', () => mat('#24292d', 0.9)), 0, -0.02), maille(new CylinderGeometry(0.004, 0.022, 0.012, 10), partage('rondelle', () => mat('#24292d', 0.8)), 0, -1.09)); return g; }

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
    const y = 1.03 * f; pose(ceinture(corps, y), 'pelvis', 0, 0, 0); rep.forEach((n, i) => { const a = Math.PI + (nb === 1 ? 0.35 : i ? 0.55 : -0.55), r = corps.rayon(a, y) + 0.034; pose(marque(flasque(n), 'gourde', n), 'pelvis', Math.sin(a) * r, y - 0.075, Math.cos(a) * r, 0.12, a, 0); });
    let k = 0; for (const [id, n] of Object.entries(e.aliments)) for (let i = 0; i < n && k < 5; i++, k++) { const a = [1.0, -1.0, 1.45, -1.45, 0.62][k], r = corps.rayon(a, y) + 0.018; pose(marque(aliment(id), id), 'pelvis', Math.sin(a) * r, y - 0.045, Math.cos(a) * r, 0, a, 0); }
    if (e.batons) for (const s of [0, 1, 2]) { const t = maille(new CylinderGeometry(0.0085, 0.0085, 0.36, 7), partage('tube', () => mat('#d9402a', 0.35, { metalness: 0.4 }))); pose(t, 'pelvis', 0, y + 0.05 + 0.022 * s, corps.face(0, y + 0.05, false) - 0.022, 0, 0, Math.PI / 2); }
    if (e.veste) { const v = maille(new CapsuleGeometry(0.034, 0.15, 6, 12), partage('roulee', () => mat('#2f7fd0', 0.6))); const a = Math.PI - 0.75, r = corps.rayon(a, y) + 0.03; pose(v, 'pelvis', Math.sin(a) * r, y - 0.05, Math.cos(a) * r, 0, a, Math.PI / 2); }
  }
  if (e.montre) { const m = os('lowerarm_l'), h = os('hand_l'), a = new Vector3(), b = new Vector3(); o.worldToLocal(m.getWorldPosition(a)); o.worldToLocal(h.getWorldPosition(b)); const g = new Group(), dir = b.clone().sub(a).normalize(); g.add(maille(new TorusGeometry(0.03, 0.006, 8, 20).scale(1, 0.85, 2), partage('bracelet', () => mat('#1b2126', 0.7)))); g.add(maille(new CylinderGeometry(0.02, 0.02, 0.011, 18).rotateZ(Math.PI / 2), partage('cadran', () => mat('#0f1a1f', 0.25)), 0, 0, 0)); g.children[1].position.set(0.012, 0.028, 0); g.children[1].rotation.z = 1.2; const p = a.lerp(b, 0.9); g.position.copy(p); g.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), dir); o.add(g); g.updateMatrixWorld(true); m.attach(g); l.push(g); }
  if (e.dossard) { const y = 0.985 * f, d = dossard(corps, y, e.dossard); pose(d, 'pelvis', 0, 0, 0); }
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
