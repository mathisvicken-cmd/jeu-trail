import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector3, type Texture } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hasard } from './bruit';
import { avecBrume } from './ciel';
import type { Decor } from './decors';
import type { Parcours } from './parcours';
import type { Solide } from './solides';
import type { Textures } from './terrain';

type V3 = [number, number, number];
const matiere = (map: Texture | null, couleur = '#ffffff', rug = 0.92) => { const m = new MeshStandardMaterial({ map, color: couleur, roughness: rug, vertexColors: !!map, side: DoubleSide }); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'simple'; return m; };
/** Accumule des faces, une maille par matière : tout un village tient en quelques appels d'affichage. */
class Chantier {
  private l = new Map<string, { p: number[]; u: number[]; c: number[]; i: number[] }>();
  private m = new Matrix4();
  poser(x: number, y: number, z: number, cap: number) { this.m.makeRotationY(cap).setPosition(x, y, z); }
  /** Quadrilatère a-b-c-d. `e` : taille de la photo, en mètres. */
  face(k: string, a: V3, b: V3, c: V3, d: V3 | null, coul = '#ffffff', e = 2.4) {
    let o = this.l.get(k); if (!o) this.l.set(k, o = { p: [], u: [], c: [], i: [] }); const n = o.p.length / 3, A = new Vector3(...a), U = new Vector3(...b).sub(A).normalize(), N = new Vector3().crossVectors(U, new Vector3(...c).sub(A)).normalize(), W = new Vector3().crossVectors(N, U), q = new Color(coul);
    for (const v of d ? [a, b, c, d] : [a, b, c]) { const w = new Vector3(...v), r = w.clone().sub(A); o.u.push((r.dot(U) + a[0] * 0.7 + a[2]) / e, (r.dot(W) + a[1]) / e); w.applyMatrix4(this.m); o.p.push(w.x, w.y, w.z); o.c.push(q.r, q.g, q.b); }
    o.i.push(n, n + 1, n + 2); if (d) o.i.push(n, n + 2, n + 3);
  }
  boite(k: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, coul?: string, e?: number) {
    this.face(k, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], coul, e); this.face(k, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], coul, e); this.face(k, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], coul, e);
    this.face(k, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], coul, e); this.face(k, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], coul, e); this.face(k, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], coul, e);
  }
  finir(t: Textures, toit: string): Group {
    const g = new Group(); const mats: Record<string, MeshStandardMaterial> = { pierre: matiere(t.mur_pierre), enduit: (() => { const m = matiere(t.enduit); if (!BARDAGE || BARDAGE < 0.4) m.color.setScalar(1.75); return m; })(), bois: matiere(t.planches), toit: matiere(t.toit, toit), neige: (() => { const m = matiere(null, '#eef3f9', 0.85); m.customProgramCacheKey = () => 'plein'; return m; })(), uni: (() => { const m = matiere(null, '#ffffff', 0.7); m.vertexColors = true; m.customProgramCacheKey = () => 'uni'; return m; })() };
    for (const [k, o] of this.l) { const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(o.p), 3)); b.setAttribute('uv', new BufferAttribute(new Float32Array(o.u), 2)); b.setAttribute('color', new BufferAttribute(new Float32Array(o.c), 3)); b.setIndex(o.i); b.computeVertexNormals(); const m = new Mesh(b, mats[k]); m.castShadow = m.receiveShadow = true; g.add(m); }
    return g;
  }
}
let CREPIS = ['#ffffff'], BARDAGE = 0.5, NEIGE = 0;
const VOLETS = ['#7c3b2a', '#3d6152', '#4a6b8a', '#8a6a3a', '#5a4636'];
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
    bx(x - lg / 2 - 0.09, y - 0.08, x + lg / 2 + 0.09, y + ht + 0.12, 0.05, 'bois', '#c9a27c'); if (porte) { r(x - lg / 2, y, x + lg / 2, y + ht, 0.07, 'bois', v); r(x - lg * 0.28, y + ht * 0.6, x + lg * 0.28, y + ht * 0.88, 0.08, 'uni', '#25323a'); return; }
    r(x - lg / 2, y, x + lg / 2, y + ht, 0.06, 'uni', NEIGE && hasard(k, x * 11, y * 3) < 0.45 ? '#f0b45c' : '#22303a'); r(x - 0.03, y, x + 0.03, y + ht, 0.075, 'uni', '#e9e0d0'); r(x - lg / 2, y + ht * 0.62, x + lg / 2, y + ht * 0.62 + 0.05, 0.075, 'uni', '#e9e0d0');
    for (const s of [-1, 1]) bx(x + s * (lg / 2 + 0.12) + (s < 0 ? -lg / 2 : 0), y - 0.03, x + s * (lg / 2 + 0.12) + (s < 0 ? 0 : lg / 2), y + ht + 0.03, 0.09, 'bois', v);
    if (hasard(k, x * 7, y) < 0.6) { bx(x - lg / 2, y - 0.3, x + lg / 2, y - 0.1, 0.28, 'bois', '#6b4a33'); for (let i = 0; i < 7; i++) { const u = x - lg / 2 + 0.09 + (i * (lg - 0.18)) / 6, g = 0.09 + 0.05 * hasard(k, i, 9), yy = y - 0.08 + 0.05 * hasard(k, i, 8), q = hasard(k, i, 7) < 0.3 ? '#4e7a35' : ['#d8342c', '#e85d8a', '#f0f0f0'][k % 3]; c.face('uni', w(u - g, yy, 0.16), w(u + g, yy, 0.2), w(u + g * 0.6, yy + g * 1.7, 0.24), w(u - g * 0.6, yy + g * 1.7, 0.2), q); } }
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
export function constructions(p: Parcours, t: Textures, plan: Plan, dense: number, D: Decor): { groupe: Group; public_: Place[]; solides: Solide[] } {
  const groupe = new Group(), c = new Chantier(), public_: Place[] = [], solides: Solide[] = []; let ici = { x: 0, z: 0, cap: 0 }; const plein = (o: { x: number; z: number; cap: number }, ...l: Forme[]) => { for (const f of l) solides.push(solide(o, f)); }; let k = D.graine * 100 - 1100; CREPIS = D.crepi; BARDAGE = D.bardage; NEIGE = D.neige;
  const poser = (s: number, d: number, tour = 0) => { const a = p.point(s, d); let haut = p.sol(a.x, a.z); const milieu = haut; for (const [u, v] of [[-4.5, -4], [4.5, -4], [-4.5, 4], [4.5, 4]]) haut = Math.max(haut, p.sol(a.x + u, a.z + v)); ici = { x: a.x, z: a.z, cap: a.cap + (d > 0 ? -Math.PI / 2 : Math.PI / 2) + tour }; c.poser(a.x, milieu + Math.min(1.4, (haut - milieu) * 0.6), a.z, ici.cap); };
  const prises: { x: number; z: number; r: number }[] = [], libre = (s: number, d: number, r: number) => { const a = p.point(s, d); if (Math.abs(p.proche(a.x, a.z).d) < Math.abs(d) - 1.2 || prises.some(q => Math.hypot(q.x - a.x, q.z - a.z) < q.r + r)) return false; prises.push({ ...a, r }); return true; };
  for (const [a, b] of plan.villages) {
    const eglise = Math.min(a + (b - a) * 0.62, plan.depart && a < plan.depart ? plan.depart + 130 : b - 130); if (b - a > 80 && libre(eglise, 19, 5)) { poser(eglise, 19); clocher(c); plein(ici, [2.1, 2.1, 0.1, 16]); }
    for (const rang of [0, 1]) for (const cote of [1, -1]) for (let s = a + 4 + 5 * hasard(cote + 2, rang, 310); s < b; s += 3) {
      k++; const l = 7.5 + 4 * hasard(k, 311), pr = 6.5 + 3 * hasard(k, 312), d = cote * ((rang ? 27 : 9.5) + pr / 2 + 5 * hasard(k, 313) ** 2 * (rang + 0.7)); if (hasard(k, 316) < (rang ? 0.5 : 0.25)) continue;
      if (!libre(s, d, Math.max(l, pr) * 0.6 + 0.4)) continue; poser(s, d, (hasard(k, 314) - 0.5) * (rang ? 0.9 : 0.16)); maison(c, k, l, pr, 1 + (hasard(k, 315) < 0.45 ? 1 : 0)); plein(ici, [l / 2, pr / 2, 0.1, 6]);
    }
    // Le public, plus serré près des arches
    for (let s = a + 3; s < b - 2; s += 2.2 / dense) for (const cote of [1, -1]) { k++; const pres = Math.max(plan.depart ? 1 - Math.abs(s - plan.depart - 6) / 26 : 0, plan.arrivee ? 1 - Math.abs(s - plan.arrivee + 5) / 26 : 0); const arche = Math.min(Math.abs(s - (plan.depart ?? 1e9)), Math.abs(s - (plan.arrivee ?? 1e9))); if (hasard(k, 320) > (b - a > 200 ? 0.13 * Math.max(0, 1 - arche / 170) : 0.12) + 0.75 * Math.max(0, pres)) continue; const q = p.point(s, cote * (4.35 + 0.9 * hasard(k, 321))); public_.push({ x: q.x, z: q.z, cap: q.cap - cote * (Math.PI / 2 + 0.35), s, joie: 0.4 + 0.6 * hasard(k, 322), age: hasard(k, 323) }); }
  }
  // Ravito : la bergerie, un barnum, une table pleine
  const toile = uni('#f4ead2', 0.85), orange = uni('#f08a24', 0.55), bleu = uni('#3f8fb5', 0.5);
  for (const s of plan.ravitos) {
    poser(s + 7, 12.5); maison(c, 77, 10, 7, 0, 'pierre'); plein(ici, [5, 3.5, 0.1, 4]); const a = p.point(s, 4.2), y = p.sol(a.x, a.z), g = new Group(); g.position.set(a.x, y, a.z); g.rotation.y = a.cap - Math.PI / 2; plein({ x: a.x, z: a.z, cap: g.rotation.y }, [1.6, 0.4, 0.02, 0.8, 0, 0.75], [0.95, 0.19, 0.02, 0.47, -3.4, 0.6], ...[[-1.9, -1.3], [1.9, -1.3], [-1.9, 1.3], [1.9, 1.3]].map(([x, z]): Forme => [0, 0, 0.05, 2.4, x, z]));
    const pieds = mergeGeometries([[-1.9, -1.3], [1.9, -1.3], [-1.9, 1.3], [1.9, 1.3]].map(([x, z]) => new CylinderGeometry(0.03, 0.03, 2.7, 6).translate(x, 1.15, z))), toit = new BufferGeometry(), P: number[] = [], C: V3[] = [[-2.1, 2.45, -1.5], [2.1, 2.45, -1.5], [2.1, 2.45, 1.5], [-2.1, 2.45, 1.5]]; C.forEach((q, i) => { const n = C[(i + 1) % 4]; P.push(...q, ...n, 0, 3.35, 0, ...q, ...n, n[0], 2.2, n[2], ...q, n[0], 2.2, n[2], q[0], 2.2, q[2]); }); toit.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); toit.computeVertexNormals();
    const nappe = new BoxGeometry(3.2, 0.78, 0.8).translate(0, 0.42, 0.75), gob: BufferGeometry[] = [], fruits: BufferGeometry[] = []; for (let i = 0; i < 26; i++) (i % 3 ? gob : fruits).push((i % 3 ? new CylinderGeometry(0.036, 0.028, 0.1, 8).translate(0, 0.05, 0) : new SphereGeometry(0.045, 8, 6).translate(0, 0.045, 0)).translate(-1.45 + (i * 2.9) / 25, 0.81, 0.55 + 0.42 * hasard(i, 330)));
    const pan = new Mesh(new PlaneGeometry(3.4, 0.55), ecriteau('RAVITO', 3.4, 0.55, '#e4572e', '#fff6e2')); pan.position.set(0, 2.42, 1.53);
    for (const [q, m] of [[pieds, uni('#c9c6bd', 0.4)], [toit, toile], [nappe, uni('#e9dfc8', 0.9)], [mergeGeometries(gob), bleu], [mergeGeometries(fruits), orange], [new BoxGeometry(1.9, 0.07, 0.38).translate(-3.4, 0.44, 0.6), new MeshStandardMaterial({ map: t.planches, roughness: 0.9 })], [mergeGeometries([-4.2, -2.6].map(x => new BoxGeometry(0.12, 0.6, 0.34).translate(x, 0.12, 0.6))), uni('#6a4c34')]] as [BufferGeometry, MeshStandardMaterial][]) { m.onBeforeCompile = avecBrume; const o = new Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); }
    g.add(pan); groupe.add(g); [[-0.9, 5.1], [0.7, 5.15]].forEach(([u, d], i) => { const q = p.point(s + u, d); public_.push({ x: q.x, z: q.z, cap: q.cap - Math.PI / 2, s: s + u, joie: 0.25, age: 0.3 + i * 0.5 }); });
  }
  groupe.add(c.finir(t, D.toit));
  for (const [s, mot, coul] of [[plan.depart, 'DÉPART', '#e4572e'], [plan.arrivee, 'ARRIVÉE', '#2a7f86']] as const) {
    if (s === undefined) continue; const a = p.point(s), y = p.sol(a.x, a.z), g = new Group(); g.position.set(a.x, y, a.z); g.rotation.y = a.cap; plein(a, [0, 0, 0.5, 4, -3.5], [0, 0, 0.5, 4, 3.5]);
    // Arche gonflable, avec ses boudins cousus
    const co = new CatmullRomCurve3([[-3.5, -0.7], [-3.5, 1], [-3.45, 2.7], [-3.0, 3.75], [-1.9, 4.2], [0, 4.25], [1.9, 4.2], [3.0, 3.75], [3.45, 2.7], [3.5, 1], [3.5, -0.7]].map(([x, h]) => new Vector3(x, h, 0))), tube = new TubeGeometry(co, 90, 0.46, 18), P = tube.getAttribute('position'); for (let i = 0; i <= 90; i++) { const o = co.getPointAt(i / 90), q = 1 - 0.09 * Math.abs(Math.cos((i / 90) * Math.PI * 15)) ** 8; for (let j = 0; j <= 18; j++) { const n = i * 19 + j; P.setXYZ(n, o.x + (P.getX(n) - o.x) * q, o.y + (P.getY(n) - o.y) * q, P.getZ(n) * q); } } tube.computeVertexNormals();
    const arc = new Mesh(tube, uni(coul, 0.38)); arc.castShadow = arc.receiveShadow = true; g.add(arc); for (const z of [-1, 1]) { const b = new Mesh(new PlaneGeometry(3.9, 0.72), ecriteau(mot, 3.9, 0.72, '#fdf3dc', '#22333b')); b.position.set(0, 4.2, z * 0.5); b.rotation.y = z < 0 ? Math.PI : 0; g.add(b); } groupe.add(g);
    const ligne = new Mesh(new PlaneGeometry(4.8, 0.3, 24, 2).rotateX(-Math.PI / 2), uni('#f4efe2')); const L = ligne.geometry.getAttribute('position'); for (let i = 0; i < L.count; i++) { const wx = a.x + L.getX(i) * Math.cos(a.cap) + L.getZ(i) * Math.sin(a.cap), wz = a.z - L.getX(i) * Math.sin(a.cap) + L.getZ(i) * Math.cos(a.cap); L.setY(i, p.poser(wx, wz) - y + 0.012); } ligne.receiveShadow = true; g.add(ligne);
    // Barrières
    const barre = mergeGeometries([...[0.18, 1.02].map(h => new CylinderGeometry(0.02, 0.02, 2.1, 6).rotateZ(Math.PI / 2).translate(0, h, 0)), ...Array.from({ length: 13 }, (_, i) => new CylinderGeometry(i % 12 ? 0.008 : 0.02, i % 12 ? 0.008 : 0.02, 0.86, 5).translate(-1.05 + i * 0.175, 0.6, 0)), ...[-0.8, 0.8].map(x => new BoxGeometry(0.05, 0.03, 0.55).translate(x, 0.03, 0)), ...[-0.8, 0.8].map(x => new CylinderGeometry(0.018, 0.018, 0.2, 5).translate(x, 0.1, 0))]);
    const places: [number, number][] = []; for (let u = -14; u <= 18; u += 2.2) for (const d of [3.7, -3.7]) if (Math.abs(u) > 1.4) places.push([s + (mot === 'DÉPART' ? u : -u), d]); const im = new InstancedMesh(barre, uni('#aeb4b6', 0.35), places.length), m = new Matrix4(), q = new Quaternion(), Y = new Vector3(0, 1, 0); im.instanceMatrix.needsUpdate = true;
    places.forEach(([u, d], i) => { const b = p.point(u, d); plein(b, [0, 1.05, 0.06, 1]); im.setMatrixAt(i, m.compose(new Vector3(b.x, p.poser(b.x, b.z), b.z), q.setFromAxisAngle(Y, b.cap + Math.PI / 2), new Vector3(1, 1, 1))); }); im.castShadow = true; im.frustumCulled = false; groupe.add(im);
  }
  // Guirlandes de fanions en travers des rues
  const F: number[] = [], K: number[] = [], cq = ['#e4572e', '#f2b632', '#fdf3dc', '#3f8fb5', '#7a9a4c'].map(x => new Color(x));
  for (const [a, b] of plan.villages) for (let s = a + 14; s < b - 4; s += 17) { const u = p.point(s, 6.6), v = p.point(s + 2.5, -6.6), h0 = p.sol(u.x, u.z) + 6.1, h1 = p.sol(v.x, v.z) + 6.1; for (let i = 0; i < 30; i++) { const at = (r: number): V3 => [u.x + (v.x - u.x) * r, h0 + (h1 - h0) * r - 1.15 * 4 * r * (1 - r), u.z + (v.z - u.z) * r], A = at(i / 30), B = at((i + 0.72) / 30), D = at((i + 1) / 30), w = cq[(i + Math.round(s)) % 5]; F.push(...A, ...B, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 0.36, (A[2] + B[2]) / 2, ...A, ...D, D[0], D[1] - 0.018, D[2]); for (let j = 0; j < 6; j++) K.push(...(j < 3 ? [w.r, w.g, w.b] : [0.8, 0.78, 0.7])); } }
  if (F.length) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(F), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(K), 3)); g.computeVertexNormals(); const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide }); m.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTemps,uVent;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat po=float(gl_VertexID%6==2);transformed.x+=po*sin(uTemps*4.+position.x*2.+position.z)*.09*uVent;transformed.z+=po*cos(uTemps*3.3+position.x)*.09*uVent;'); }; m.customProgramCacheKey = () => 'fanions'; const o = new Mesh(g, m); o.castShadow = true; groupe.add(o); }
  return { groupe, public_, solides };
}
/** Place un corps du repère d'un objet dans le monde. */
export function solide(o: { x: number; z: number; cap: number }, [l, L, r, h, x = 0, z = 0]: Forme, k = 1): Solide { const c = Math.cos(o.cap), s = Math.sin(o.cap); return { x: o.x + (x * c + z * s) * k, z: o.z + (-x * s + z * c) * k, cap: o.cap, l: l * k, L: L * k, r: r * k, h: h * k }; }
/** Le corps de chaque objet posé par une rencontre. Ce qui n'y est pas se traverse (tapis, mare, branche en l'air). */
export const FORMES: Record<string, Forme[]> = {
  rocher: [[0, 0, 0.42, 0.8]], tronc: [[4.4, 0, 0.27, 1, 3.7]], table: [[0.65, 0.35, 0.03, 0.8]], fontaine: [[0.88, 0.58, 0.04, 1.6]], passerelle: [[0, 2.5, 0.06, 1.1, -0.82], [0, 2.5, 0.06, 1.1, 0.82]], cairn: [[0, 0, 0.36, 1.6]], micro: [[0, 0, 0.09, 4]], filet: [[2.4, 0.7, 0.05, 0.2]], cagette: [[0.35, 0.23, 0.03, 0.8]], sismo: [[0.35, 0.23, 0.03, 0.9]], traineau: [[0.32, 1.1, 0.05, 0.9]], bonhomme: [[0, 0, 0.46, 1.6]], luge: [[0.2, 0.52, 0.03, 0.22]], igloo: [[0, 0, 1.66, 2]], balise: [[0, 0, 0.04, 1.2]], barque: [[0.55, 1.6, 0.25, 0.7]], theiere: [[0.24, 0.2, 0.03, 0.75]], commissaire: [[0, 0, 0.24, 0.45]], trepied: [[0, 0, 0.24, 1.45]],
};
/** Objets d'une rencontre : tronc en travers, table de camping, pancarte. */
export function objet(nom: 'tronc' | 'table' | 'pancarte' | 'fontaine', t: Textures): Group {
  if (nom === 'fontaine') { const c = new Chantier(); c.boite('pierre', -0.85, -0.6, -0.55, 0.85, 1.55, -0.2, '#fff6e6', 1.3); c.boite('pierre', -0.95, 1.55, -0.62, 0.95, 1.72, -0.13, '#ffffff', 1.3); c.boite('pierre', -0.75, -0.6, -0.2, 0.75, 0.46, 0.55, '#fff2dc', 1.3); c.boite('pierre', -0.82, 0.46, -0.2, 0.82, 0.56, -0.12, '#fff', 1.3); c.boite('pierre', -0.82, 0.46, 0.5, 0.82, 0.58, 0.62, '#fff', 1.3); for (const x of [-0.82, 0.7]) c.boite('pierre', x, 0.46, -0.2, x + 0.12, 0.58, 0.6, '#fff', 1.3); const g = c.finir(t, '#fff'), eau = new Mesh(new PlaneGeometry(1.4, 0.62).rotateX(-Math.PI / 2).translate(0, 0.53, 0.19), uni('#4d9fb5', 0.08)), bec = new Mesh(new CylinderGeometry(0.026, 0.026, 0.3, 10).rotateX(Math.PI / 2).translate(0, 1.08, -0.05), uni('#9b6f35', 0.35)), jet = new Mesh(new CylinderGeometry(0.012, 0.02, 0.54, 8, 1, true).translate(0, 0.81, 0.11), uni('#d9f0f7', 0.05)); g.add(eau, bec, jet); return g; }
  const g = new Group(), add = (b: BufferGeometry, m: MeshStandardMaterial) => { m.onBeforeCompile = avecBrume; const o = new Mesh(b, m); o.castShadow = o.receiveShadow = true; g.add(o); };
  const ecorce = () => new MeshStandardMaterial({ map: t.ecorce, color: '#c4ab90', roughness: 1 });
  if (nom === 'tronc') { add(new CylinderGeometry(0.2, 0.3, 9, 14, 6).rotateZ(Math.PI / 2 + 0.05).translate(3.7, 0.78, 0), ecorce()); add(mergeGeometries([[2.4, 0.5], [3.6, -0.7], [5.2, 0.9], [6.8, -0.4]].map(([x, r]) => new CylinderGeometry(0.02, 0.05, 1.1, 6).translate(0, 0.55, 0).rotateX(r).translate(x, 0.75, 0))), ecorce()); }
  if (nom === 'pancarte') { add(new CylinderGeometry(0.016, 0.016, 0.7, 6).translate(0, 1.55, 0.34), uni('#b08a5c')); const p = new Mesh(new PlaneGeometry(0.95, 0.42), ecriteau('COURAJE !', 0.95, 0.42, '#fff8e8', '#c8322a')); p.position.set(0, 2.05, 0.36); p.castShadow = true; g.add(p); }
  if (nom === 'table') { add(new BoxGeometry(1.3, 0.04, 0.7).translate(0, 0.74, 0), uni('#f3f0e6')); add(mergeGeometries([[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]].map(([x, z]) => new CylinderGeometry(0.015, 0.015, 0.8, 6).translate(x, 0.36, z))), uni('#9aa0a2', 0.4)); add(new CylinderGeometry(0.16, 0.14, 0.05, 20).translate(-0.3, 0.79, 0), uni('#4b2a4f', 0.5)); add(mergeGeometries([0.15, 0.27, 0.39, 0.5].map((x, i) => new CylinderGeometry(0.034, 0.027, 0.1, 10).translate(x, 0.81, i % 2 ? 0.1 : -0.08))), uni('#d2436b', 0.35)); add(new CylinderGeometry(0.02, 0.02, 2.4, 8).translate(0, 1.2, -0.45), uni('#d8d3c6')); add(new CylinderGeometry(0.03, 1.25, 0.42, 10, 1, true).translate(0, 2.35, -0.45), uni('#e8a02c', 0.85)); }
  return g;
}
