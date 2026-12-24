import { BoxGeometry, BufferAttribute, ConeGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, TubeGeometry, Vector3, type Texture } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bruit, hasard } from './bruit';
import { avecBrume } from './ciel';
import type { Decor } from './decors';
import { accessoire } from './objets';
import type { Parcours } from './parcours';
import type { Solide } from './solides';
import type { Textures } from './terrain';
import { TRAME } from './vegetation';

type V3 = [number, number, number];
const matiere = (map: Texture | null, couleur = '#ffffff', rug = 0.92) => { const m = new MeshStandardMaterial({ map, color: couleur, roughness: rug, vertexColors: !!map, side: DoubleSide }); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'simple'; return m; };
/** La même matière, qui se dissout entre 44 et 56 m. */
export const PRES = 56;
function dePres(m: MeshStandardMaterial) { const n = m.clone(), k = m.customProgramCacheKey(); n.onBeforeCompile = (s, r) => { m.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('void main() {', `${TRAME}\nvoid main() {`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif(trame()<smoothstep(${PRES - 12}.,${PRES}.,length(vBrume)))discard;`); }; n.customProgramCacheKey = () => k + '-pres'; return n; }
/** Accumule des faces, une maille par matière : tout un village tient en quelques appels d'affichage. */
class Chantier {
  private l = new Map<string, { p: number[]; u: number[]; c: number[]; i: number[] }>();
  private m = new Matrix4(); private fin = '';
  /** Ce qui ne se voit que de près : rangé par carré de 40 m, dessiné seulement quand on y est. */
  detail(f: () => void) { const e = this.m.elements; this.fin = `@${Math.floor(e[12] / 40)},${Math.floor(e[14] / 40)}`; f(); this.fin = ''; }
  poser(x: number, y: number, z: number, cap: number) { this.m.makeRotationY(cap).setPosition(x, y, z); }
  /** Quadrilatère a-b-c-d. `e` : taille de la photo, en mètres. */
  face(k: string, a: V3, b: V3, c: V3, d: V3 | null, coul = '#ffffff', e = 2.4) {
    k += this.fin; let o = this.l.get(k); if (!o) this.l.set(k, o = { p: [], u: [], c: [], i: [] }); const n = o.p.length / 3, A = new Vector3(...a), U = new Vector3(...b).sub(A).normalize(), N = new Vector3().crossVectors(U, new Vector3(...c).sub(A)).normalize(), W = new Vector3().crossVectors(N, U), q = new Color(coul);
    for (const v of d ? [a, b, c, d] : [a, b, c]) { const w = new Vector3(...v), r = w.clone().sub(A); o.u.push((r.dot(U) + a[0] * 0.7 + a[2]) / e, (r.dot(W) + a[1]) / e); w.applyMatrix4(this.m); o.p.push(w.x, w.y, w.z); o.c.push(q.r, q.g, q.b); }
    o.i.push(n, n + 1, n + 2); if (d) o.i.push(n, n + 2, n + 3);
  }
  boite(k: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, coul?: string, e?: number) {
    this.face(k, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], coul, e); this.face(k, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], coul, e); this.face(k, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], coul, e);
    this.face(k, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], coul, e); this.face(k, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], coul, e); this.face(k, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], coul, e);
  }
  finir(t: Textures, toit: string): { g: Group; fins: Mesh[] } {
    const g = new Group(), fins: Mesh[] = [], pres: Record<string, MeshStandardMaterial> = {}; const mats: Record<string, MeshStandardMaterial> = { pierre: matiere(t.mur_pierre), enduit: (() => { const m = matiere(t.enduit); if (!BARDAGE || BARDAGE < 0.4) m.color.setScalar(1.75); return m; })(), bois: matiere(t.planches), toit: matiere(t.toit, toit), vitre: (() => { const m = matiere(null, '#ffffff', 0.05); m.vertexColors = true; m.envMapIntensity = 1.5; m.metalness = 0.35; m.customProgramCacheKey = () => 'uni'; return m; })(), neige: (() => { const m = matiere(null, '#eef3f9', 0.85); m.customProgramCacheKey = () => 'plein'; return m; })(), uni: (() => { const m = matiere(null, '#ffffff', 0.7); m.vertexColors = true; m.customProgramCacheKey = () => 'uni'; return m; })() };
    for (const [k, o] of this.l) { const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(o.p), 3)); b.setAttribute('uv', new BufferAttribute(new Float32Array(o.u), 2)); b.setAttribute('color', new BufferAttribute(new Float32Array(o.c), 3)); b.setIndex(o.i); b.computeVertexNormals(); const [mat, carre] = k.split('@'); const m = new Mesh(b, carre ? (pres[mat] ??= dePres(mats[mat])) : mats[mat]); m.castShadow = !carre; m.receiveShadow = true; g.add(m); if (carre) { b.computeBoundingSphere(); m.visible = false; fins.push(m); } }
    return { g, fins };
  }
}
let CREPIS = ['#ffffff'], BARDAGE = 0.5, NEIGE = 0;
const VOLETS = ['#7c3b2a', '#4a6b58', '#57758c', '#8f6e42', '#6b5240'];
/** Maison de montagne : soubassement de pierre, étage crépi ou bardé, toit d'ardoise débordant. La façade regarde +Z. */
function maison(c: Chantier, k: number, l: number, p: number, etages: number, tout: 'pierre' | '' = '') {
  const a = l / 2, b = p / 2, h0 = 2.7, H = h0 + etages * 2.5, bardage = !tout && hasard(k, 300) < BARDAGE, haut = tout || (bardage ? 'bois' : 'enduit'), ton = tout ? '#ffffff' : bardage ? '#e8c49a' : CREPIS[k % 5], f = a * 0.62, d = 0.95, v = VOLETS[(k * 3) % 5];
  const bas = tout || hasard(k, 301) < (BARDAGE ? 0.65 : 0.2) ? 'pierre' : 'enduit', tb = bas === 'pierre' ? '#f2ece2' : ton;
  const murs = (m: string, t: string, y0: number, y1: number, e = 2.4) => { c.face(m, [-a, y0, b], [a, y0, b], [a, y1, b], [-a, y1, b], t, e); c.face(m, [a, y0, -b], [-a, y0, -b], [-a, y1, -b], [a, y1, -b], t, e); c.face(m, [a, y0, b], [a, y0, -b], [a, y1, -b], [a, y1, b], t, e); c.face(m, [-a, y0, -b], [-a, y0, b], [-a, y1, b], [-a, y1, -b], t, e); };
  murs(bas, tb, -4, h0); if (H > h0) murs(haut, ton, h0, H); c.face(haut, [-a, H, b], [a, H, b], [0, H + f, b], null, ton); c.face(haut, [a, H, -b], [-a, H, -b], [0, H + f, -b], null, ton);
  // Toit : deux pans épais, faîtage dans l'axe de la façade.
  for (const s of [-1, 1]) { const x1 = s * (a + d), y1 = H - (d * f) / a, z = b + d * 0.9, e = 0.2, q = (x: number, y: number, zz: number): V3 => [x, y, zz], A = q(0, H + f, z), B = q(x1, y1, z), C = q(x1, y1, -z), D = q(0, H + f, -z), up = (w: V3): V3 => [w[0], w[1] + e, w[2]]; c.face('toit', up(s > 0 ? A : B), up(s > 0 ? B : A), up(s > 0 ? C : D), up(s > 0 ? D : C), '#ffffff', 2.2); c.face('bois', A, D, C, B, '#8d6f55'); c.face('bois', A, B, up(B), up(A), '#6d5542'); c.face('bois', D, up(D), up(C), C, '#6d5542'); c.face('bois', B, C, up(C), up(B), '#6d5542'); }
  // Un hiver de neige, posé dessus : une couche épaisse, au bord arrondi.
  if (NEIGE) for (const s of [-1, 1]) { const x1 = s * (a + d * 0.94), y1 = H - (d * 0.94 * f) / a + 0.2, z = b + d * 0.84, e = 0.26 + 0.1 * hasard(k, 330), m = s * (a + d) * 0.86, ym = H + f - (Math.abs(m) * f) / a + 0.2 + e, q = (x: number, y: number, zz: number): V3 => [x, y, zz], pan = (p: V3, r: V3, t: V3, u: V3) => (s > 0 ? c.face('neige', p, r, t, u) : c.face('neige', r, p, u, t)); const t0 = H + f + 0.2; pan(q(0, t0 + e * 1.15, z), q(m, ym, z), q(m, ym, -z), q(0, t0 + e * 1.15, -z)); pan(q(m, ym, z), q(x1, y1, z), q(x1, y1, -z), q(m, ym, -z)); c.face('neige', q(0, t0, z), q(x1, y1, z), q(m, ym, z), q(0, t0 + e * 1.15, z)); c.face('neige', q(0, t0, -z), q(x1, y1, -z), q(m, ym, -z), q(0, t0 + e * 1.15, -z)); }
  c.boite('pierre', a * 0.35, H + f * 0.3, -b * 0.4, a * 0.35 + 0.75, H + f + 0.75, -b * 0.4 + 0.75);
  // Ouvertures, sur la façade et les côtés
  const baie = (w: (x: number, y: number, z: number) => V3, x: number, y: number, lg: number, ht: number, porte: boolean) => {
    const r = (x0: number, y0: number, x1: number, y1: number, z: number, m: string, col: string) => { c.face(m, w(x0, y0, z), w(x1, y0, z), w(x1, y1, z), w(x0, y1, z), col, 1.6); };
    const bx = (x0: number, y0: number, x1: number, y1: number, z: number, m: string, col: string) => { r(x0, y0, x1, y1, z, m, col); c.face(m, w(x0, y0, 0), w(x0, y0, z), w(x0, y1, z), w(x0, y1, 0), col, 1.6); c.face(m, w(x1, y0, z), w(x1, y0, 0), w(x1, y1, 0), w(x1, y1, z), col, 1.6); c.face(m, w(x0, y1, z), w(x1, y1, z), w(x1, y1, 0), w(x0, y1, 0), col, 1.6); };
    const x0 = x - lg / 2, x1 = x + lg / 2, yh = y + ht, cadre = (e: number, z: number, m: string, col: string, bas = true) => { bx(x0 - e, y - (bas ? e : 0), x0, yh + e, z, m, col); bx(x1, y - (bas ? e : 0), x1 + e, yh + e, z, m, col); bx(x0, yh, x1, yh + e, z, m, col); if (bas) bx(x0, y - e, x1, y, z, m, col); };
    if (porte) {
      // Une porte pleine en retrait dans son cadre : planches, traverses, petit vitrage, poignée, et la marche usée devant.
      r(x0 - 0.11, y, x1 + 0.11, yh + 0.11, 0.009, 'bois', '#a98563'); r(x0, y, x1, yh, 0.02, 'bois', v); r(x - lg * 0.25, y + ht * 0.655, x + lg * 0.25, y + ht * 0.875, 0.026, 'vitre', '#1c262c'); c.detail(() => { cadre(0.11, 0.09, 'bois', '#a98563', false); for (const u of [0.16, 0.5]) bx(x0 + 0.02, y + ht * u, x1 - 0.02, y + ht * u + 0.11, 0.045, 'bois', v); bx(x - lg * 0.3, y + ht * 0.63, x + lg * 0.3, y + ht * 0.9, 0.04, 'bois', '#a98563'); r(x - lg * 0.25, y + ht * 0.655, x + lg * 0.25, y + ht * 0.875, 0.045, 'vitre', '#1c262c'); r(x - 0.012, y + ht * 0.655, x + 0.012, y + ht * 0.875, 0.05, 'bois', '#a98563');
      bx(x1 - 0.13, y + 0.98, x1 - 0.09, y + 1.12, 0.05, 'uni', '#3a3a38'); bx(x1 - 0.2, y + 1.07, x1 - 0.08, y + 1.095, 0.1, 'uni', '#3a3a38'); }); bx(x0 - 0.25, y - 0.6, x1 + 0.25, y + 0.03, 0.42, 'pierre', '#d8d2c8'); return;
    }
    // La vitre est au fond de l'embrasure, avec ses rideaux ; le bois du cadre et des croisillons ressort.
    const eclaire = NEIGE && hasard(k, x * 11, y * 3) < 0.45, g = 0.05 * hasard(k, x * 5, y * 9); r(x0 - 0.075, y - 0.075, x1 + 0.075, yh + 0.075, 0.009, 'bois', '#b8916b'); c.detail(() => cadre(0.075, 0.08, 'bois', '#b8916b')); r(x0, y, x1, yh, 0.014, eclaire ? 'uni' : 'vitre', eclaire ? '#f0b45c' : '#1a2329');
    if (hasard(k, x * 3, y * 13) < 0.75) c.detail(() => { for (const q of [-1, 1]) { const m = eclaire ? 'uni' : 'vitre', t = eclaire ? '#ffd592' : '#77746c', e = q < 0 ? x0 : x1; for (let i = 0; i < 3; i++) { const a0 = e - q * lg * (0.06 * i), a1 = e - q * lg * (0.06 * (i + 1) - 0.004); c.face(m, w(Math.min(a0, a1), y, 0.017), w(Math.max(a0, a1), y, 0.017), w(Math.max(a0, a1) - q * g, yh, 0.017), w(Math.min(a0, a1) - q * g, yh, 0.017), i % 2 ? t : eclaire ? '#f2c27c' : '#625f58'); } } });
    const cr = '#ded4c2'; r(x - 0.028, y, x + 0.028, yh, 0.022, 'uni', cr); for (const u of [0.34, 0.67]) r(x0, y + ht * u - 0.014, x1, y + ht * u + 0.014, 0.021, 'uni', cr);
    c.detail(() => { bx(x - 0.028, y, x + 0.028, yh, 0.045, 'uni', cr); for (const u of [0.34, 0.67]) for (const q of [0, 1]) bx(q ? x + 0.028 : x0, y + ht * u - 0.014, q ? x1 : x - 0.028, y + ht * u + 0.014, 0.035, 'uni', cr); for (const q of [-1, 1]) bx(q < 0 ? x0 : x1 - 0.035, y, q < 0 ? x0 + 0.035 : x1, yh, 0.04, 'uni', cr); });
    bx(x0 - 0.14, y - 0.15, x1 + 0.14, y - 0.075, 0.15, 'pierre', '#e4ddd0');
    // Volets à lames, rabattus contre le mur.
    for (const q of [-1, 1]) { const l = lg / 2, u0 = q < 0 ? x0 - 0.1 - l : x1 + 0.1, u1 = u0 + l, y0 = y - 0.03, y1 = yh + 0.03, m = 0.05; r(u0, y0, u1, y1, 0.034, 'uni', v); c.detail(() => { bx(u0, y0, u0 + m, y1, 0.085, 'uni', v); bx(u1 - m, y0, u1, y1, 0.085, 'uni', v); for (const t of [0, 0.5, 1]) { const t0 = y0 + (y1 - y0 - 0.07) * t; bx(u0 + m, t0, u1 - m, t0 + 0.07, 0.08, 'uni', v); } r(u0 + m, y0, u1 - m, y1, 0.035, 'uni', '#2a211b'); const n = 14; for (let i = 0; i < n; i++) { const t0 = y0 + 0.05 + ((y1 - y0 - 0.1) * i) / n, h = ((y1 - y0 - 0.1) / n) * 0.8; c.face('uni', w(u0 + m, t0, 0.078), w(u1 - m, t0, 0.078), w(u1 - m, t0 + h, 0.045), w(u0 + m, t0 + h, 0.045), v, 1.6); } }); }
    if (hasard(k, x * 7, y) < 0.6) {
      // Jardinière : du feuillage qui retombe, et des géraniums dessus.
      bx(x0 - 0.02, y - 0.3, x1 + 0.02, y - 0.12, 0.32, 'bois', '#6b4a33'); const H = (i: number, j: number) => hasard(k * 7 + i, x * 9 + j, y * 5), fl = ['#c22a22', '#d9527c', '#e9e4dc'][k % 3]; if (NEIGE) { bx(x0 - 0.02, y - 0.12, x1 + 0.02, y - 0.06, 0.31, 'neige', '#ffffff'); return; }
      c.detail(() => { for (let i = 0; i < 46; i++) { const fleur = i > 27, u = x0 + 0.03 + (lg - 0.06) * H(i, 1), yy = y - 0.16 + (fleur ? 0.08 + 0.12 * H(i, 2) : 0.14 * H(i, 2) - 0.05), z = 0.14 + 0.2 * H(i, 3), e = fleur ? 0.03 + 0.022 * H(i, 4) : 0.045 + 0.03 * H(i, 4), a = H(i, 5) * 6.28, b = (H(i, 6) - 0.5) * 0.09, ca = Math.cos(a) * e, sa = Math.sin(a) * e; c.face('uni', w(u - ca, yy - sa, z - b), w(u + sa, yy - ca, z), w(u + ca, yy + sa, z + b), w(u - sa, yy + ca, z + 0.02), fleur ? fl : ['#4a7034', '#3b5e2b', '#5d8440'][i % 3]); } });
      r(x0 + 0.03, y - 0.14, x1 - 0.03, y - 0.05, 0.1, 'uni', '#446830'); r(x0 + 0.08, y - 0.07, x1 - 0.08, y - 0.01, 0.09, 'uni', fl);
    }
  };
  const av = (x: number, y: number, z: number): V3 => [x, y, b + z], dr = (x: number, y: number, z: number): V3 => [a + z, y, -x], ga = (x: number, y: number, z: number): V3 => [-a - z, y, x];
  baie(av, (hasard(k, 302) - 0.5) * l * 0.3, 0, 1.05, 2.1, true); for (const s of [-1, 1]) baie(av, s * a * 0.68, 0.95, 0.85, 1.15, false);
  for (let e = 0; e < etages; e++) for (const x of l > 8 ? [-0.62, 0, 0.62] : [-0.45, 0.45]) baie(av, x * a, h0 + e * 2.5 + 0.7, 0.8, 1.15, false);
  for (const w of [dr, ga]) for (let e = 0; e <= etages; e++) for (const x of [-0.45, 0.45]) baie(w, x * b, (e ? h0 + (e - 1) * 2.5 + 0.7 : 0.95), 0.75, 1.1, false);
}
function clocher(c: Chantier) {
  const m = (y0: number, y1: number, r: number, k: string) => c.boite(k, -r, y0, -r, r, y1, r, '#fff4e2'); m(-4, 13, 2.1, 'pierre'); m(13, 13.4, 2.4, 'pierre'); m(13.4, 16, 1.95, 'enduit');
  for (const s of [-1, 1]) { c.face('uni', [-0.6, 13.9, s * 1.97], [0.6, 13.9, s * 1.97], [0.6, 15.5, s * 1.97], [-0.6, 15.5, s * 1.97], '#20282d'); c.face('uni', [s * 1.97, 13.9, -0.6], [s * 1.97, 13.9, 0.6], [s * 1.97, 15.5, 0.6], [s * 1.97, 15.5, -0.6], '#20282d'); }
  const r = 2.5, y = 16, h = 24.5; for (const [a, b] of [[[-r, r], [r, r]], [[r, r], [r, -r]], [[r, -r], [-r, -r]], [[-r, -r], [-r, r]]]) c.face('toit', [a[0], y, a[1]], [b[0], y, b[1]], [0, h, 0], null, '#ffffff', 2); c.boite('uni', -0.05, h - 0.2, -0.05, 0.05, h + 1.5, 0.05, '#3b3f42'); c.boite('uni', -0.4, h + 0.8, -0.05, 0.4, h + 0.92, 0.05, '#3b3f42');
}
export function ecriteau(texte: string, l: number, h: number, fond: string, encre: string, bord = ''): MeshStandardMaterial {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / l); const x = c.getContext('2d')!; x.fillStyle = fond; x.fillRect(0, 0, c.width, c.height); if (bord) { x.fillStyle = bord; x.fillRect(0, c.height * 0.86, c.width, c.height * 0.14); }
  x.fillStyle = encre; x.textAlign = 'center'; x.textBaseline = 'middle'; let t = c.height * 0.72; x.font = `700 ${t}px "Barlow Condensed", sans-serif`; t *= Math.min(1, (c.width * 0.9) / x.measureText(texte).width); x.font = `700 ${t}px "Barlow Condensed", sans-serif`; x.fillText(texte, c.width / 2, c.height * (bord ? 0.45 : 0.53));
  const im = new CanvasTexture(c); im.colorSpace = SRGBColorSpace; im.anisotropy = 8; const m = new MeshStandardMaterial({ map: im, roughness: 0.75, side: DoubleSide }); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'simple'; return m;
}
const uni = (c: string, r = 0.7) => { const m = new MeshStandardMaterial({ color: c, roughness: r, side: DoubleSide }); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'plein'; return m; };
export interface Plan { depart?: number; arrivee?: number; ravitos: number[]; villages: [number, number][] }
/** Corps d'un objet, dans son propre repère : demi-largeur, demi-longueur, arrondi, hauteur, et décalage. */
type Forme = [l: number, L: number, r: number, h: number, x?: number, z?: number];
export interface Place { x: number; z: number; cap: number; s: number; joie: number; age: number }

/** Tout ce que les gens ont construit : village, arches, barrières, ravito. Rend aussi les places du public. */
export function constructions(p: Parcours, t: Textures, plan: Plan, dense: number, D: Decor): { groupe: Group; public_: Place[]; solides: Solide[]; /** Le détail des façades, à ne montrer que de près. */ fins: Mesh[]; /** Le haut des cheminées allumées. */ cheminees: { x: number; y: number; z: number; s: number }[] } {
  const cheminees: { x: number; y: number; z: number; s: number }[] = [], fils: { s: number; d: number; k: number }[] = []; let base = 0;
  const groupe = new Group(), c = new Chantier(), public_: Place[] = [], solides: Solide[] = []; let ici = { x: 0, z: 0, cap: 0 }; const plein = (o: { x: number; z: number; cap: number }, ...l: Forme[]) => { for (const f of l) solides.push(solide(o, f)); }; let k = D.graine * 100 - 1100; CREPIS = D.crepi; BARDAGE = D.bardage; NEIGE = D.neige;
  const poser = (s: number, d: number, tour = 0) => { const a = p.point(s, d); let haut = p.sol(a.x, a.z); const milieu = haut; for (const [u, v] of [[-4.5, -4], [4.5, -4], [-4.5, 4], [4.5, 4]]) haut = Math.max(haut, p.sol(a.x + u, a.z + v)); ici = { x: a.x, z: a.z, cap: a.cap + (d > 0 ? -Math.PI / 2 : Math.PI / 2) + tour }; base = milieu + Math.min(1.4, (haut - milieu) * 0.6); c.poser(a.x, base, a.z, ici.cap); };
  const prises: { x: number; z: number; r: number }[] = [], libre = (s: number, d: number, r: number) => { const a = p.point(s, d); if (Math.abs(p.proche(a.x, a.z).d) < Math.abs(d) - 1.2 || prises.some(q => Math.hypot(q.x - a.x, q.z - a.z) < q.r + r)) return false; prises.push({ ...a, r }); return true; };
  for (const [a, b] of plan.villages) {
    const eglise = Math.min(a + (b - a) * 0.62, plan.depart && a < plan.depart ? plan.depart + 130 : b - 130); if (b - a > 80 && libre(eglise, 19, 5)) { poser(eglise, 19); clocher(c); plein(ici, [2.1, 2.1, 0.1, 16]); }
    for (const rang of [0, 1]) for (const cote of [1, -1]) for (let s = a + 4 + 5 * hasard(cote + 2, rang, 310); s < b; s += 3) {
      k++; const l = 7.5 + 4 * hasard(k, 311), pr = 6.5 + 3 * hasard(k, 312), d = cote * ((rang ? 27 : 9.5) + pr / 2 + 5 * hasard(k, 313) ** 2 * (rang + 0.7)); if (hasard(k, 316) < (rang ? 0.5 : 0.25)) { if (!rang && !D.neige && fils.every(o => Math.abs(o.s - s) > 20)) fils.push({ s, d: cote * 10.5, k }); continue; }
      if (!libre(s, d, Math.max(l, pr) * 0.6 + 0.4)) continue; poser(s, d, (hasard(k, 314) - 0.5) * (rang ? 0.9 : 0.16)); maison(c, k, l, pr, 1 + (hasard(k, 315) < 0.45 ? 1 : 0)); plein(ici, [l / 2, pr / 2, 0.1, 6]);
      if (!D.mer && hasard(k, 318) < (rang ? 0.08 : 0.24)) { const e = 1 + (hasard(k, 315) < 0.45 ? 1 : 0), u = l * 0.175 + 0.375, w = 0.375 - pr * 0.2, C = Math.cos(ici.cap), S = Math.sin(ici.cap); cheminees.push({ x: ici.x + u * C + w * S, y: base + 2.7 + e * 2.5 + l * 0.31 + 0.8, z: ici.z - u * S + w * C, s }); }
    }
    // Le public, plus serré près des arches
    for (let s = a + 3; s < b - 2; s += 2.2 / dense) for (const cote of [1, -1]) { k++; const pres = Math.max(plan.depart ? 1 - Math.abs(s - plan.depart - 6) / 26 : 0, plan.arrivee ? 1 - Math.abs(s - plan.arrivee + 5) / 26 : 0); const arche = Math.min(Math.abs(s - (plan.depart ?? 1e9)), Math.abs(s - (plan.arrivee ?? 1e9))); if (Math.min(Math.abs(s - (plan.depart ?? 1e9) - 16) / 34, Math.abs(s - (plan.arrivee ?? 1e9) + 95) / 114) < 1) continue; if (hasard(k, 320) > (b - a > 200 ? 0.13 * Math.max(0, 1 - arche / 170) : 0.12) + 0.75 * Math.max(0, pres)) continue; const q = p.point(s, cote * (4.35 + 0.9 * hasard(k, 321))); public_.push({ x: q.x, z: q.z, cap: q.cap - cote * (Math.PI / 2 + 0.35), s, joie: 0.4 + 0.6 * hasard(k, 322), age: hasard(k, 323) }); }
  }
  // Ravito : la bergerie, un barnum, une table pleine
  const toile = uni('#f4ead2', 0.85);
  for (const s of plan.ravitos) {
    poser(s + 7, 12.5); maison(c, 77, 10, 7, 0, 'pierre'); plein(ici, [5, 3.5, 0.1, 4]); const a = p.point(s, 4.2), y = p.sol(a.x, a.z), g = new Group(); g.position.set(a.x, y, a.z); g.rotation.y = a.cap - Math.PI / 2; plein({ x: a.x, z: a.z, cap: g.rotation.y }, [1.6, 0.4, 0.02, 0.8, 0, 0.75], [0.95, 0.19, 0.02, 0.47, -3.4, 0.6], ...[[-1.9, -1.3], [1.9, -1.3], [-1.9, 1.3], [1.9, 1.3]].map(([x, z]): Forme => [0, 0, 0.05, 2.4, x, z]));
    const pieds = mergeGeometries([[-1.9, -1.3], [1.9, -1.3], [-1.9, 1.3], [1.9, 1.3]].map(([x, z]) => new CylinderGeometry(0.03, 0.03, 2.7, 6).translate(x, 1.15, z))), toit = new BufferGeometry(), P: number[] = [], C: V3[] = [[-2.1, 2.45, -1.5], [2.1, 2.45, -1.5], [2.1, 2.45, 1.5], [-2.1, 2.45, 1.5]]; C.forEach((q, i) => { const n = C[(i + 1) % 4]; P.push(...q, ...n, 0, 3.35, 0, ...q, ...n, n[0], 2.2, n[2], ...q, n[0], 2.2, n[2], q[0], 2.2, q[2]); }); toit.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); toit.computeVertexNormals();
    { const t0 = accessoire('buffet'); t0.position.set(0, 0.02, 0.75); g.add(t0); }
    const pan = new Mesh(new PlaneGeometry(3.4, 0.55), ecriteau('RAVITO', 3.4, 0.55, '#e4572e', '#fff6e2')); pan.position.set(0, 2.42, 1.53);
    for (const [q, m] of [[pieds, uni('#c9c6bd', 0.4)], [toit, toile], [new BoxGeometry(1.9, 0.07, 0.38).translate(-3.4, 0.375, 0.6), new MeshStandardMaterial({ map: t.planches, roughness: 0.9 })], [mergeGeometries([-4.2, -2.6].map(x => new BoxGeometry(0.12, 0.6, 0.34).translate(x, 0.045, 0.6))), uni('#6a4c34')]] as [BufferGeometry, MeshStandardMaterial][]) { m.onBeforeCompile = avecBrume; const o = new Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); }
    g.add(pan); groupe.add(g); [[-0.9, 5.1], [0.7, 5.15]].forEach(([u, d], i) => { const q = p.point(s + u, d); public_.push({ x: q.x, z: q.z, cap: q.cap - Math.PI / 2, s: s + u, joie: 0.25, age: 0.3 + i * 0.5 }); });
  }
  const bati = c.finir(t, D.toit); groupe.add(bati.g);
  for (const [s, mot, coul] of [[plan.depart, 'DÉPART', '#e4572e'], [plan.arrivee, 'ARRIVÉE', '#2a7f86']] as const) {
    if (s === undefined) continue; const a = p.point(s), y = p.sol(a.x, a.z), g = new Group(); g.position.set(a.x, y, a.z); g.rotation.y = a.cap; plein(a, [0, 0, 0.5, 4, -3.5], [0, 0, 0.5, 4, 3.5]);
    // Arche gonflable, avec ses boudins cousus
    const co = new CatmullRomCurve3([[-3.5, -0.7], [-3.5, 1], [-3.45, 2.7], [-3.0, 3.75], [-1.9, 4.2], [0, 4.25], [1.9, 4.2], [3.0, 3.75], [3.45, 2.7], [3.5, 1], [3.5, -0.7]].map(([x, h]) => new Vector3(x, h, 0))), tube = new TubeGeometry(co, 90, 0.46, 18), P = tube.getAttribute('position'); for (let i = 0; i <= 90; i++) { const o = co.getPointAt(i / 90), q = 1 - 0.09 * Math.abs(Math.cos((i / 90) * Math.PI * 15)) ** 8; for (let j = 0; j <= 18; j++) { const n = i * 19 + j; P.setXYZ(n, o.x + (P.getX(n) - o.x) * q, o.y + (P.getY(n) - o.y) * q, P.getZ(n) * q); } } tube.computeVertexNormals();
    const arc = new Mesh(tube, uni(coul, 0.38)); arc.castShadow = arc.receiveShadow = true; g.add(arc); for (const z of [-1, 1]) { const b = new Mesh(new PlaneGeometry(3.9, 0.72), ecriteau(mot, 3.9, 0.72, '#fdf3dc', '#22333b')); b.position.set(0, 4.2, z * 0.5); b.rotation.y = z < 0 ? Math.PI : 0; g.add(b); } groupe.add(g);
    const ligne = new Mesh(new PlaneGeometry(4.8, 0.3, 24, 2).rotateX(-Math.PI / 2), uni('#f4efe2')); const L = ligne.geometry.getAttribute('position'); for (let i = 0; i < L.count; i++) { const wx = a.x + L.getX(i) * Math.cos(a.cap) + L.getZ(i) * Math.sin(a.cap), wz = a.z - L.getX(i) * Math.sin(a.cap) + L.getZ(i) * Math.cos(a.cap); L.setY(i, p.poser(wx, wz) - y + 0.012); } ligne.receiveShadow = true; g.add(ligne);
    // Barrières
    const barre = mergeGeometries([...[0.18, 1.02].map(h => new CylinderGeometry(0.02, 0.02, 2.1, 6).rotateZ(Math.PI / 2).translate(0, h, 0)), ...Array.from({ length: 13 }, (_, i) => new CylinderGeometry(i % 12 ? 0.008 : 0.02, i % 12 ? 0.008 : 0.02, 0.86, 5).translate(-1.05 + i * 0.175, 0.6, 0)), ...[-0.8, 0.8].map(x => new BoxGeometry(0.05, 0.03, 0.55).translate(x, 0.03, 0)), ...[-0.8, 0.8].map(x => new CylinderGeometry(0.018, 0.018, 0.2, 5).translate(x, 0.1, 0))]);
    const places: [number, number][] = []; const but = mot === 'ARRIVÉE', large = but ? 2.95 : 3.7; for (let u = -14; u <= (but ? 60 : 18); u += 2.2) for (const d of [large, -large]) if (Math.abs(u) > 1.4) places.push([s + (but ? -u : u), d]); const im = new InstancedMesh(barre, uni('#aeb4b6', 0.35), places.length), m = new Matrix4(), q = new Quaternion(), Y = new Vector3(0, 1, 0); im.instanceMatrix.needsUpdate = true;
    places.forEach(([u, d], i) => { const b = p.point(u, d); plein(b, [0, 1.05, 0.06, 1]); im.setMatrixAt(i, m.compose(new Vector3(b.x, p.poser(b.x, b.z), b.z), q.setFromAxisAngle(Y, b.cap + Math.PI / 2), new Vector3(1, 1, 1))); }); im.castShadow = true; im.frustumCulled = false; groupe.add(im);
  }
  const linge = etendoirs(p, fils.filter(o => libre(o.s, o.d, 2))); if (linge) { groupe.add(...linge); }
  // Guirlandes de fanions en travers des rues
  const F: number[] = [], K: number[] = [], cq = ['#e4572e', '#f2b632', '#fdf3dc', '#3f8fb5', '#7a9a4c'].map(x => new Color(x));
  for (const [a, b] of plan.villages) for (let s = a + 14; s < b - 4; s += 17) { const u = p.point(s, 6.6), v = p.point(s + 2.5, -6.6), h0 = p.sol(u.x, u.z) + 6.1, h1 = p.sol(v.x, v.z) + 6.1; for (let i = 0; i < 30; i++) { const at = (r: number): V3 => [u.x + (v.x - u.x) * r, h0 + (h1 - h0) * r - 1.15 * 4 * r * (1 - r), u.z + (v.z - u.z) * r], A = at(i / 30), B = at((i + 0.72) / 30), D = at((i + 1) / 30), w = cq[(i + Math.round(s)) % 5]; F.push(...A, ...B, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 0.36, (A[2] + B[2]) / 2, ...A, ...D, D[0], D[1] - 0.018, D[2]); for (let j = 0; j < 6; j++) K.push(...(j < 3 ? [w.r, w.g, w.b] : [0.8, 0.78, 0.7])); } }
  if (F.length) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(F), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(K), 3)); g.computeVertexNormals(); const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide }); m.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTemps,uVent;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat po=float(gl_VertexID%6==2);transformed.x+=po*sin(uTemps*4.+position.x*2.+position.z)*.09*uVent;transformed.z+=po*cos(uTemps*3.3+position.x)*.09*uVent;'); }; m.customProgramCacheKey = () => 'fanions'; const o = new Mesh(g, m); o.castShadow = true; groupe.add(o); }
  return { groupe, public_, solides, fins: bati.fins, cheminees };
}
/** Le linge qui sèche entre deux maisons : deux poteaux, un fil, des draps, des maillots et des chaussettes qui battent au vent. */
function etendoirs(p: Parcours, l: { s: number; d: number; k: number }[]): Mesh[] | null {
  if (!l.length) return null; const P: number[] = [], K: number[] = [], S: number[] = [], bois: BufferGeometry[] = [], cl = ['#f4efe4', '#dfe8ee', '#e4572e', '#3f8fb5', '#f2b632', '#7a9a4c', '#f1d9d2', '#5a6b8c'].map(x => new Color(x));
  for (const o of l) {
    const a = p.point(o.s, o.d), cap = a.cap + (hasard(o.k, 340) - 0.5) * 0.5, dx = Math.sin(cap), dz = Math.cos(cap), L = 4.4, pied = (u: number) => p.sol(a.x + dx * u, a.z + dz * u), h0 = pied(-L / 2), h1 = pied(L / 2), fil = (u: number) => h0 + (h1 - h0) * (u / L + 0.5) + 2.0 - 0.14 * (1 - (2 * u / L) ** 2);
    for (const u of [-L / 2, L / 2]) bois.push(new CylinderGeometry(0.035, 0.045, 2.9, 7).translate(a.x + dx * u, pied(u) + 0.6, a.z + dz * u));
    const tri = (q: [number, number, number][], c: Color) => { for (const [u, v, n] of q) { P.push(a.x + dx * u, fil(u) - v, a.z + dz * u); K.push(c.r * (1 - 0.1 * n), c.g * (1 - 0.1 * n), c.b * (1 - 0.1 * n)); S.push(v); } };
    for (let i = 0; i < 10; i++) { const u = -L / 2 + (i * L) / 10, w = L / 10; tri([[u, 0, 0], [u + w, 0, 0], [u + w, 0.012, 0], [u, 0, 0], [u + w, 0.012, 0], [u, 0.012, 0]], cl[1]); }
    // Ce qui pend : largeur et profil (demi-largeur à chaque hauteur), découpés en petites bandes pour onduler.
    let u = -L / 2 + 0.25; for (let i = 0; u < L / 2 - 0.35; i++) {
      const t = hasard(o.k, i, 341), c = cl[Math.floor(hasard(o.k, i, 342) * cl.length)], [w, h, f] = t < 0.35 ? [1.15, 1.25, () => 1] as const : t < 0.75 ? [0.62, 0.68, (v: number) => (v < 0.3 ? 1 : 0.66)] as const : [0.13, 0.3, () => 1] as const; if (u + w > L / 2 - 0.1) break; const m = u + w / 2, nx = w > 1 ? 6 : 3, ny = 6;
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const pt = (q: number, r: number): [number, number, number] => [m + (q / nx - 0.5) * w * f((y + 0.5) / ny), (r / ny) * h, r / ny]; tri([pt(x, y), pt(x + 1, y + 1), pt(x + 1, y), pt(x, y), pt(x, y + 1), pt(x + 1, y + 1)], c); }
      u += w + 0.09 + 0.14 * hasard(o.k, i, 343);
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(K), 3)); g.setAttribute('aPend', new BufferAttribute(new Float32Array(S), 1)); g.computeVertexNormals();
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide }); m.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPend;uniform float uTemps,uVent;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{float v=aPend*(.06+.10*uVent),o=sin(uTemps*2.3+position.x*3.1+position.z*2.7-aPend*2.6)+.5*sin(uTemps*4.1+position.x*5.3);transformed.x+=v*(o+.8*uVent);transformed.z+=v*.6*o;transformed.y+=.25*v*abs(o);}'); }; m.customProgramCacheKey = () => 'linge';
  const f = new MeshStandardMaterial({ color: '#7d6248', roughness: 0.9 }); f.onBeforeCompile = avecBrume; const draps = new Mesh(g, m), pieux = new Mesh(mergeGeometries(bois), f); for (const o of [draps, pieux]) { o.castShadow = o.receiveShadow = true; } return [draps, pieux];
}
/** Place un corps du repère d'un objet dans le monde. */
export function solide(o: { x: number; z: number; cap: number }, [l, L, r, h, x = 0, z = 0]: Forme, k = 1): Solide { const c = Math.cos(o.cap), s = Math.sin(o.cap); return { x: o.x + (x * c + z * s) * k, z: o.z + (-x * s + z * c) * k, cap: o.cap, l: l * k, L: L * k, r: r * k, h: h * k }; }
/** Le corps de chaque objet posé par une rencontre. Ce qui n'y est pas se traverse (tapis, mare, branche en l'air). */
export const FORMES: Record<string, Forme[]> = {
  rocher: [[0, 0, 0.42, 0.8]], tronc: [[4.4, 0, 0.27, 1, 3.7]], table: [[0.65, 0.35, 0.03, 0.8]], fontaine: [[0.88, 0.58, 0.04, 1.6]], passerelle: [[0, 2.5, 0.06, 1.1, -0.82], [0, 2.5, 0.06, 1.1, 0.82]], cairn: [[0, 0, 0.36, 1.6]], micro: [[0, 0, 0.09, 4]], filet: [[2.4, 0.7, 0.05, 0.2]], cagette: [[0.35, 0.23, 0.03, 0.8]], sismo: [[0.35, 0.23, 0.03, 0.9]], traineau: [[0.32, 1.1, 0.05, 0.9]], bonhomme: [[0, 0, 0.46, 1.6]], luge: [[0.2, 0.52, 0.03, 0.22]], igloo: [[0, 0, 1.66, 2]], balise: [[0, 0, 0.04, 1.2]], barque: [[0.55, 1.6, 0.25, 0.7]], theiere: [[0.24, 0.2, 0.03, 0.75]], commissaire: [[0, 0, 0.24, 0.45]], trepied: [[0, 0, 0.24, 1.45]],
};
/** L'eau du bac : sombre et transparente, des ronds partent d'où tombe le filet. */
function surface(): MeshStandardMaterial { const m = new MeshStandardMaterial({ color: '#28443f', transparent: true, opacity: 0.8, roughness: 0.06, envMapIntensity: 1.2 }); m.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;uniform float uTemps;').replace('#include <color_fragment>', '#include <color_fragment>\nvec2 dj=vE.xz-vec2(0.,.11);float rj=length(dj);{float b=smoothstep(.085,.0,rj)*(.6+.4*sin(uTemps*31.+rj*90.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.92,.94),b*.75);diffuseColor.a=mix(diffuseColor.a,1.,b);}').replace('#include <normal_fragment_maps>', '{float o=cos(rj*62.-uTemps*11.)*exp(-rj*4.2)+.25*sin(vE.x*31.+uTemps*2.3)*sin(vE.z*37.-uTemps*1.9);normal=normalize(normal+(viewMatrix*vec4(dj.x/(rj+.01)*o*.22,0.,dj.y/(rj+.01)*o*.22,0.)).xyz);}'); }; m.customProgramCacheKey = () => 'bac'; return m; }
/** Le filet d'eau : torsadé, à peine blanc. */
function filet(): MeshStandardMaterial { const m = new MeshStandardMaterial({ color: '#dcebef', transparent: true, opacity: 0.55, roughness: 0.04, envMapIntensity: 1.6, side: DoubleSide }); m.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTemps;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{float h=position.y*26.+uTemps*24.;transformed.x+=sin(h)*.0022;transformed.z+=cos(h*1.3)*.0022;}'); }; m.customProgramCacheKey = () => 'filet'; return m; }
/** Objets d'une rencontre : tronc en travers, table de camping, pancarte. */
export function objet(nom: 'tronc' | 'pancarte' | 'fontaine', t: Textures): Group {
  if (nom === 'fontaine') { const c = new Chantier(); c.boite('pierre', -0.85, -0.6, -0.55, 0.85, 1.55, -0.2, '#fff6e6', 1.3); c.boite('pierre', -0.95, 1.55, -0.62, 0.95, 1.72, -0.13, '#ffffff', 1.3); c.boite('pierre', -0.75, -0.6, -0.2, 0.75, 0.46, 0.55, '#fff2dc', 1.3); c.boite('pierre', -0.82, 0.46, -0.2, 0.82, 0.56, -0.12, '#fff', 1.3); c.boite('pierre', -0.82, 0.46, 0.5, 0.82, 0.58, 0.62, '#fff', 1.3); for (const x of [-0.82, 0.7]) c.boite('pierre', x, 0.46, -0.2, x + 0.12, 0.58, 0.6, '#fff', 1.3); const { g } = c.finir(t, '#fff'), eau = new Mesh(new PlaneGeometry(1.4, 0.62, 40, 20).rotateX(-Math.PI / 2).translate(0, 0.53, 0.19), surface()), bec = new Mesh(new CylinderGeometry(0.026, 0.026, 0.3, 10).rotateX(Math.PI / 2).translate(0, 1.08, -0.05), uni('#9b6f35', 0.35)), jet = new Mesh(new CylinderGeometry(0.0085, 0.0125, 0.54, 12, 16, true).translate(0, 0.81, 0.11), filet()); g.add(eau, bec, jet); return g; }
  const g = new Group(), add = (b: BufferGeometry, m: MeshStandardMaterial) => { m.onBeforeCompile = avecBrume; const o = new Mesh(b, m); o.castShadow = o.receiveShadow = true; g.add(o); };
  const ecorce = () => new MeshStandardMaterial({ map: t.ecorce, color: '#c4ab90', roughness: 1 });
  if (nom === 'tronc') {
    // Un mélèze tombé : tronc irrégulier, départs de branches cassées, souche déchiquetée d'un côté, cime de l'autre.
    const L = 9.4, N = 70, A = 26, P: number[] = [], U: number[] = [], I: number[] = [], axe = (u: number) => [L * u - 1.0, 0.92 - 0.42 * u + 0.05 * Math.sin(u * 9), 0.1 * Math.sin(u * 5 + 1)], ray = (u: number, a: number) => (0.31 - 0.17 * u + 0.16 * Math.max(0, 0.09 - u) / 0.09) * (1 + 0.07 * bruit(Math.cos(a) * 2.1 + u * 9, Math.sin(a) * 2.1 + u * 3, 41) + 0.035 * bruit(Math.cos(a) * 7 + u * 30, Math.sin(a) * 7, 42) + (u < 0.09 ? 0.2 * Math.sin(a * 5) * (1 - u / 0.09) : 0));
    for (let i = 0; i <= N; i++) for (let j = 0; j <= A; j++) { const u = i / N, a = (j / A) * Math.PI * 2, [x, y, z] = axe(u), r = ray(u, a); P.push(x, y + Math.cos(a) * r, z + Math.sin(a) * r); U.push(j / A * 2, (u * L) / 1.5); if (i < N && j < A) { const o = i * (A + 1) + j; I.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } }
    const T = new BufferGeometry(); T.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); T.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); T.setIndex(I); T.computeVertexNormals(); const m = ecorce(); m.side = DoubleSide; m.vertexColors = true;
    // La mousse prend sur le dessus, par plaques, et les lichens gris sur les flancs.
    { const N2 = T.getAttribute('normal'), K = new Float32Array(N2.count * 3); for (let i = 0; i < N2.count; i++) { const x = P[i * 3], z = P[i * 3 + 2], u = Math.max(0, N2.getY(i)), n = bruit(x * 1.3, z * 4, 71) * 0.6 + bruit(x * 5, z * 9, 72) * 0.4, mo = Math.min(1, Math.max(0, (u - 0.35 + n * 0.75) * 2.6)) * Math.max(0, 1 - x / 6.5), li = Math.min(1, Math.max(0, bruit(x * 3, P[i * 3 + 1] * 8, 73) * 3 - 0.9)) * 0.5; const c = [1, 1, 1].map((v, q) => v * (1 - li) + [1.25, 1.35, 1.3][q] * li); K.set(c.map((v, q) => v * (1 - mo) + [0.52, 0.78, 0.24][q] * mo), i * 3); } T.setAttribute('color', new BufferAttribute(K, 3)); }
    add(T, m);
    const br: BufferGeometry[] = [], ne: BufferGeometry[] = []; for (let i = 0; i < 26; i++) { const u = 0.2 + 0.78 * hasard(i, 51), a = hasard(i, 52) * 6.28, [x, y, z] = axe(u), h = 0.18 + (u > 0.42 ? 1.5 : 0.35) * hasard(i, 53) ** 1.6, b = new CylinderGeometry(0.007, 0.03 + 0.016 * hasard(i, 54), h, 7, 4), p = b.getAttribute('position'); for (let q = 0; q < p.count; q++) { const v = (p.getY(q) + h / 2) / h; p.setX(q, p.getX(q) + 0.12 * h * v * v); } b.translate(0, h / 2, 0); b.rotateZ(-0.55); b.rotateX(a); b.translate(x, y, z); if (Math.cos(a) * h > 0.5 && x < 1.6) continue; br.push(b); if (u > 0.5) for (let k = 0; k < 7; k++) { const v = 0.35 + 0.1 * k, g2 = new ConeGeometry(0.055, 0.3, 5, 1, true).rotateZ(1.5 + hasard(i, k, 3)).rotateY(k * 2.3); g2.translate(0, v * h, 0); g2.rotateZ(-0.55); g2.rotateX(a); g2.translate(x, y, z); ne.push(g2); } }
    add(mergeGeometries(br), ecorce()); if (ne.length) { const v = new MeshStandardMaterial({ color: '#8d7a35', roughness: 1, side: DoubleSide }); add(mergeGeometries(ne), v); }
    // Bois clair arraché à la souche.
    const ec: BufferGeometry[] = []; for (let i = 0; i < 30; i++) { const a = hasard(i, 61) * 6.28, r = 0.26 * Math.sqrt(hasard(i, 62)), h = 0.18 + 0.4 * hasard(i, 63); ec.push(new ConeGeometry(0.045, h, 5).rotateZ(Math.PI / 2 + 0.25 * (hasard(i, 64) - 0.5)).translate(-1.0 - h * 0.35, 0.92 + Math.cos(a) * r, 0.08 + Math.sin(a) * r)); } add(mergeGeometries(ec), new MeshStandardMaterial({ color: '#c99a62', roughness: 0.95 }));
  }
  if (nom === 'pancarte') { add(new CylinderGeometry(0.016, 0.016, 0.7, 6).translate(0, 1.55, 0.34), uni('#b08a5c')); const p = new Mesh(new PlaneGeometry(0.95, 0.42), ecriteau('COURAJE !', 0.95, 0.42, '#fff8e8', '#c8322a')); p.position.set(0, 2.05, 0.36); p.castShadow = true; g.add(p); }
  return g;
}
