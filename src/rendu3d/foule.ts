import { BoxGeometry, BufferAttribute, type BufferGeometry, CanvasTexture, Color, CylinderGeometry, DataTexture, DataUtils, DynamicDrawUsage, Group, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial, NearestFilter, PlaneGeometry, Quaternion, RGBADepthPacking, RGBAFormat, SRGBColorSpace, TextureLoader, Vector2, Vector3, type Camera, type Material, type Texture } from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { avecBrume, airs } from './ciel';
import { GESTES_FOULE, IMAGES, OS_FOULE, RYTHME, type GesteFoule } from './foule-gestes';
import type { Parcours } from './parcours';
import { hasard } from './bruit';

/**
 * La foule des grands moments : des centaines de personnes toutes différentes (seize corps, des habits teints un par un), dessinées par la carte graphique en une trentaine d'ordres.
 * Chaque geste est une boucle enregistrée ; les positions des os de tout le monde tiennent dans une seule image, que la carte lit pour plier chaque corps.
 */
export const GENS = ['femme1', 'femme2', 'femme3', 'femme4', 'fille1', 'fille2', 'garcon1', 'garcon2', 'homme1', 'homme2', 'homme3', 'homme4', 'mamie1', 'mamie2', 'papi1', 'papi2'] as const;
export type Gens = (typeof GENS)[number];
const TIRAGE: Gens[] = ['femme1', 'homme1', 'garcon1', 'femme4', 'homme2', 'fille1', 'mamie1', 'homme4', 'femme2', 'papi1', 'fille2', 'homme3', 'femme3', 'garcon2', 'mamie2', 'papi2', 'femme1', 'homme4', 'femme4', 'homme1', 'fille1', 'garcon1'];
const HAUTS = ['#e4572e', '#f2b632', '#3f8fb5', '#f4efe2', '#7a9a4c', '#c94f6d', '#2f6f6a', '#8a4f7d', '#f1d9a0', '#4a6d8c', '#d9d4c8', '#b33a3a', '#ff8fa3', '#5bb5a2'], BAS = ['#39434d', '#6a5a44', '#53604a', '#2f3338', '#8b7d66', '#3d4f6b', '#77705f'], CHEVEUX = ['#1d1713', '#3a261a', '#6b3d22', '#a8703a', '#d0a765', '#2a1d16', '#7a4a2a'], GRIS = ['#e6e2da', '#cfcac0', '#b7b2a8'];
const OBJET = OS_FOULE.length, NB = OBJET + 1, LARGE = NB * 3, BASSIN = 0.98067;
export interface Spectateur { qui: Gens; x: number; y: number; z: number; cap: number; /** Distance le long du parcours. */ s: number; taille: number; geste: GesteFoule; phase: number; allant: number; haut: Color; bas: Color; cheveux: Color; panneau: number; /** Angle ajouté pour suivre le coureur des yeux. */ tour: number }
/** Ce qu'on lit sur les pancartes. */
export const PANCARTES = ['ALLEZ !', 'PLUS QUE 200 M', 'BRAVO À TOUS', 'SOURIS, TU AS PAYÉ', 'TAPE ICI = TURBO', 'ALLEZ PAPA', 'ALLEZ MAMAN', 'LA SOUPE EST CHAUDE', 'TES CHAUSSURES SONT FIÈRES', 'MÊME PAS MAL', 'COURAGE !', 'ON T’AIME'];

/** Des cartons peints à la main : chaque lettre un peu de travers. */
function cartons(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d')!, fonds = ['#f6f1e4', '#c79f6b', '#ffe27a', '#f6f1e4', '#cfe6ee', '#c79f6b'], encres = ['#c8321e', '#1b2b33', '#1c5fa0', '#22713a', '#7a2f7d'];
  PANCARTES.forEach((t, i) => {
    const X = (i % 3) * 341.3, Y = Math.floor(i / 3) * 256, W = 341.3, H = 256; x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.fillStyle = fonds[i % 6]; x.fillRect(X, Y, W, H); x.globalAlpha = 0.07; x.fillStyle = '#4a3a20'; for (let k = 0; k < 26; k++) x.fillRect(X, Y + hasard(i, k, 710) * H, W, 1 + 3 * hasard(i, k, 711)); x.globalAlpha = 1;
    const mots = t.split(' '), L: string[] = []; for (const m of mots) { const a = L.at(-1); if (a && (a + ' ' + m).length <= (t.length > 16 ? 12 : 9)) L[L.length - 1] = a + ' ' + m; else L.push(m); } let h = Math.min(120, (H * 0.8) / L.length); x.font = `700 ${h}px "Barlow Condensed", sans-serif`; h *= Math.min(1, (W * 0.84) / Math.max(...L.map(l => x.measureText(l).width * 1.05))); x.font = `700 ${h}px "Barlow Condensed", sans-serif`; x.textBaseline = 'middle'; x.lineWidth = h * 0.05; x.lineJoin = 'round';
    L.forEach((l, j) => { const w = x.measureText(l).width * 1.05; let u = X + (W - w) / 2; [...l].forEach((ch, k) => { const e = x.measureText(ch).width; x.save(); x.translate(u + e / 2, Y + H / 2 + (j - (L.length - 1) / 2) * h * 0.98 + (hasard(i, j * 20 + k, 712) - 0.5) * h * 0.1); x.rotate((hasard(i, j * 20 + k, 713) - 0.5) * 0.16); x.fillStyle = x.strokeStyle = encres[(i + (i % 4 === 2 ? k : j)) % 5]; x.fillText(ch, -e / 2, 0); x.strokeText(ch, -e / 2, 0); x.restore(); u += e * 1.05; }); }); x.restore();
  });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Tient tout entier à l'objet porté : un seul os. */
const porte = (g: BufferGeometry) => { const n = g.getAttribute('position').count, i = new Uint8Array(n * 4), w = new Float32Array(n * 4); for (let k = 0; k < n; k++) { i[k * 4] = OBJET; w[k * 4] = 1; } g.setAttribute('skinIndex', new BufferAttribute(i, 4)); g.setAttribute('skinWeight', new BufferAttribute(w, 4)); return g; };
const teinter = (g: BufferGeometry, c: string) => { const k = new Color(c), n = g.getAttribute('position').count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new BufferAttribute(a, 3)); return g; };

const TETE = `#include <common>
attribute vec4 iJeu;attribute float iRang;attribute vec4 skinIndex;attribute vec4 skinWeight;uniform highp sampler2D uOs;uniform float uTempsF;
mat4 osF(float b,float t){int x=int(iJeu.x)*${LARGE}+int(b+.5)*3;float f=mod(t,${IMAGES}.);int i=int(f),j=(i+1)%${IMAGES};float u=f-float(i);int r=int(iRang)*${IMAGES};
vec4 a=mix(texelFetch(uOs,ivec2(x,r+i),0),texelFetch(uOs,ivec2(x,r+j),0),u),c=mix(texelFetch(uOs,ivec2(x+1,r+i),0),texelFetch(uOs,ivec2(x+1,r+j),0),u),d=mix(texelFetch(uOs,ivec2(x+2,r+i),0),texelFetch(uOs,ivec2(x+2,r+j),0),u);
return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}
mat4 plierF(){float t=(uTempsF*iJeu.z+iJeu.y)*${RYTHME}.;mat4 m=osF(skinIndex.x,t)*skinWeight.x;if(skinWeight.y>.01)m+=osF(skinIndex.y,t)*skinWeight.y;if(skinWeight.z>.01)m+=osF(skinIndex.z,t)*skinWeight.z;if(skinWeight.w>.01)m+=osF(skinIndex.w,t)*skinWeight.w;return m;}`;

interface Lot { mesh: InstancedMesh; jeu: InstancedBufferAttribute; rang: InstancedBufferAttribute; teintes: InstancedBufferAttribute[]; n: number }
export class Foule {
  readonly groupe = new Group(); gens: Spectateur[] = []; private lots: Record<string, Lot> = {}; private os!: DataTexture; private temps = { value: 0 };
  private constructor() { this.groupe.name = 'foule'; }
  static async charger(gl: GLTFLoader, base: string, capacite = 420): Promise<Foule> {
    const F = new Foule(), tl = new TextureLoader(), [g, b, ...im] = await Promise.all([gl.loadAsync(`${base}foule/foule.glb`), fetch(`${base}foule/gestes.bin`).then(r => r.arrayBuffer()), ...GENS.map(n => tl.loadAsync(`${base}foule/${n}.webp`))]) as [Awaited<ReturnType<GLTFLoader['loadAsync']>>, ArrayBuffer, ...Texture[]];
    const os = (g.scene.userData.os ?? g.userData?.os) as Record<string, [string, number, number, number][]>; F.plier(new Int16Array(b), os); g.scene.updateMatrixWorld(true);
    const geo = new Map<string, BufferGeometry>(); g.scene.traverse(o => { const m = o as Mesh; if (m.isMesh) geo.set(m.name.replace(/[^a-z0-9]/g, ''), pleine(m)); });
    GENS.forEach((n, k) => { const t = im[k]; t.colorSpace = SRGBColorSpace; t.flipY = false; t.anisotropy = 4; const m = F.matiere(new MeshStandardMaterial({ map: t, alphaTest: 0.45, roughness: 0.82, side: 2 }), true); const o = F.ombre(t); for (const l of [0, 1]) F.lots[`${n}.${l}`] = F.lot(rangee(geo.get(`${n}${l}`)!, os[n]), m, o, l ? capacite : 60); });
    // Pancarte, cloche, téléphone : tenus par la main, dessinés d'un coup pour toute la foule.
    const ca = cartons(), pan = new PlaneGeometry(0.62, 0.47, 1, 1).translate(0, 0.52, 0.016), dos = new PlaneGeometry(0.62, 0.47).rotateY(Math.PI).translate(0, 0.52, 0.004); { const u = dos.getAttribute('uv'); for (let i = 0; i < 4; i++) u.setXY(i, 0.02, 0.98); }
    F.lots.pancarte = F.lot(porte(teinter(mergeGeometries([pan, dos]), '#fff')), F.matiere(new MeshStandardMaterial({ map: ca, vertexColors: true, roughness: 0.9 }), false, true), F.ombre(null), 60);
    F.lots.manche = F.lot(porte(teinter(new BoxGeometry(0.026, 1.02, 0.014).translate(0, 0.02, 0), '#b98d5a')), F.matiere(new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), false), F.ombre(null), 60);
    F.lots.cloche = F.lot(porte(mergeGeometries([teinter(new LatheGeometry([[0.001, 0.088], [0.017, 0.086], [0.026, 0.072], [0.031, 0.03], [0.041, 0]].map(([x, y]) => new Vector2(x, y)), 14).translate(0, 0.055, 0).toNonIndexed(), '#a8772c'), teinter(new CylinderGeometry(0.014, 0.014, 0.11, 8).toNonIndexed(), '#4a2f20')])), F.matiere(new MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.7, side: 2 }), false), F.ombre(null), 60);
    F.lots.telephone = F.lot(porte(mergeGeometries([teinter(new BoxGeometry(0.155, 0.075, 0.009), '#15181b'), teinter(new PlaneGeometry(0.145, 0.066).rotateY(Math.PI).translate(0, 0, -0.0052), '#9fc4d6').index ? teinter(new BoxGeometry(0.145, 0.066, 0.001).translate(0, 0, -0.005), '#a9cbdc') : teinter(new BoxGeometry(0.145, 0.066, 0.001).translate(0, 0, -0.005), '#a9cbdc')])), F.matiere(new MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }), false), F.ombre(null), 60);
    return F;
  }
  /** Calcule une fois pour toutes la place de chaque os, pour chaque corps, chaque geste et chaque image. */
  private plier(b: Int16Array, os: Record<string, [string, number, number, number][]>) {
    const G = GESTES_FOULE.length, w = LARGE * G, h = IMAGES * GENS.length, D = new Uint16Array(w * h * 4), H = DataUtils.toHalfFloat, parent = OS_FOULE.map((_, i) => PARENTS[OS_FOULE[i]] === undefined ? -1 : OS_FOULE.indexOf(PARENTS[OS_FOULE[i]] as never)), Q = OS_FOULE.map(() => new Quaternion()), P = OS_FOULE.map(() => new Vector3()), v = new Vector3(), m = new Matrix4(), pas = OS_FOULE.length * 4 + 3, q = new Quaternion(), un = new Vector3(1, 1, 1);
    GENS.forEach((n, g) => {
      const J = OS_FOULE.map(o => { const e = os[n].find(x => x[0] === o)!; return new Vector3(e[1], e[2], e[3]); }), k = J[1].y / BASSIN, md = OS_FOULE.indexOf('hand_r'), mg = OS_FOULE.indexOf('hand_l'), paume = J[md].clone().sub(J[OS_FOULE.indexOf('lowerarm_r')]).normalize().multiplyScalar(0.085 * k);
      for (let a = 0; a < G; a++) for (let i = 0; i < IMAGES; i++) {
        const o = (a * IMAGES + i) * pas, ligne = (g * IMAGES + i) * w, ecrire = (j: number, qq: Quaternion, p: Vector3, repos: Vector3 | null) => { m.compose(p, qq, un); const e = m.elements, r = repos ?? v.set(0, 0, 0); for (let l = 0; l < 3; l++) { const c = (ligne + a * LARGE + j * 3 + l) * 4; D[c] = H(e[l]); D[c + 1] = H(e[l + 4]); D[c + 2] = H(e[l + 8]); D[c + 3] = H(e[l + 12] - e[l] * r.x - e[l + 4] * r.y - e[l + 8] * r.z); } };
        for (let j = 0; j < OS_FOULE.length; j++) { q.set(b[o + j * 4], b[o + j * 4 + 1], b[o + j * 4 + 2], b[o + j * 4 + 3]).normalize(); const p = parent[j]; if (p < 0) { Q[j].copy(q); P[j].set(0, 0, 0); } else { Q[j].multiplyQuaternions(Q[p], q); if (j === 1) P[j].set(b[o + pas - 3], b[o + pas - 2], b[o + pas - 1]).multiplyScalar((2 * k) / 32767); else P[j].copy(J[j]).sub(J[p]).applyQuaternion(Q[p]).add(P[p]); } ecrire(j, Q[j], P[j], J[j]); }
        const quoi = GESTES_FOULE[a], main = P[md].clone().add(paume.clone().applyQuaternion(Q[md])); if (quoi === 'filmer') ecrire(OBJET, q.identity(), main.add(P[mg]).add(new Vector3(-paume.x, paume.y, paume.z).applyQuaternion(Q[mg])).multiplyScalar(0.5), null); else if (quoi === 'cloche') { const x = main.x - P[1].x + 0.33; ecrire(OBJET, q.setFromAxisAngle(v.set(0, 0, 1), Math.PI + 9 * Math.sin((i / IMAGES) * 2 * Math.PI * 10) * 0.07 + x * 0.2), main, null); } else ecrire(OBJET, q.setFromAxisAngle(v.set(0, 0, 1), 0.07 * Math.sin((i / IMAGES) * 2 * Math.PI * 2 + 1)), main, null);
      }
    });
    const t = (this.os = new DataTexture(D, w, h, RGBAFormat, HalfFloatType)); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true;
  }
  private cable(s: { uniforms: Record<string, unknown>; vertexShader: string }) { s.uniforms.uOs = { value: this.os }; s.uniforms.uTempsF = this.temps; }
  private matiere(m: MeshStandardMaterial, teintes: boolean, carton = false): Material {
    m.onBeforeCompile = s => { avecBrume(s); this.cable(s); s.vertexShader = s.vertexShader.replace('#include <common>', TETE + '\nattribute vec3 iHaut,iBas,iCheveux;varying vec3 vTeinte;' + (teintes ? 'attribute vec3 color;' : '')).replace('#include <beginnormal_vertex>', `mat4 pl=plierF();vec3 objectNormal=mat3(pl)*normal;${teintes ? 'vTeinte=mix(vec3(1.),iHaut,color.r)*mix(vec3(1.),iBas,color.g)*mix(vec3(1.),iCheveux,color.b);' : 'vTeinte=vec3(1.);'}`).replace('#include <begin_vertex>', 'vec3 transformed=(pl*vec4(position,1.)).xyz;'); if (carton) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2((uv.x+mod(iHaut.x,3.))/3.,1.-(1.-uv.y+floor(iHaut.x/3.+.01))/4.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTeinte;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vTeinte;'); };
    m.customProgramCacheKey = () => `foule${teintes}${carton}`; return m;
  }
  private ombre(t: Texture | null): MeshDepthMaterial { const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map: t, alphaTest: t ? 0.45 : 0, side: 2 }); m.onBeforeCompile = s => { this.cable(s as never); s.vertexShader = s.vertexShader.replace('#include <common>', TETE).replace('#include <begin_vertex>', 'vec3 transformed=(plierF()*vec4(position,1.)).xyz;'); }; m.customProgramCacheKey = () => `fouleOmbre${!!t}`; return m; }
  private lot(g: BufferGeometry, m: Material, o: MeshDepthMaterial, max: number): Lot {
    const mesh = new InstancedMesh(g, m, max), att = (n: number) => { const a = new InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(DynamicDrawUsage); return a; }, jeu = att(4), rang = att(1), teintes = [att(3), att(3), att(3)]; g.setAttribute('iJeu', jeu); g.setAttribute('iRang', rang); ['iHaut', 'iBas', 'iCheveux'].forEach((k, i) => g.setAttribute(k, teintes[i])); mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.customDepthMaterial = o; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; this.groupe.add(mesh); return { mesh, jeu, rang, teintes, n: 0 };
  }
  /** Quelqu'un de plus. Sans précision, un passant tiré au sort. */
  ajouter(k: number, x: number, y: number, z: number, cap: number, s: number, o: Partial<Spectateur> = {}): Spectateur {
    const h = (i: number) => hasard(k, i, 700), de = <T,>(l: readonly T[], i: number) => l[Math.floor(h(i) * l.length) % l.length], qui = o.qui ?? TIRAGE[(k * 7 + Math.floor(h(1) * 5)) % TIRAGE.length], vieux = /mamie|papi/.test(qui), enfant = /fille|garcon/.test(qui), t = h(2);
    const geste: GesteFoule = o.geste ?? (vieux ? (t < 0.5 ? 'applaudir' : t < 0.68 ? 'saluer' : t < 0.8 ? 'cloche' : t < 0.9 ? 'filmer' : 'regarder') : enfant ? (t < 0.3 ? 'main' : t < 0.6 ? 'sauter' : t < 0.78 ? 'saluer' : t < 0.88 ? 'pancarte' : 'applaudirHaut') : t < 0.24 ? 'applaudir' : t < 0.38 ? 'applaudirHaut' : t < 0.48 ? 'sauter' : t < 0.58 ? 'poings' : t < 0.67 ? 'crier' : t < 0.76 ? 'cloche' : t < 0.85 ? 'pancarte' : t < 0.92 ? 'filmer' : 'saluer');
    const c = new Color(), e: Spectateur = { qui, x, y, z, cap, s, taille: 0.95 + 0.11 * h(3), geste, phase: 9 * h(4), allant: 0.88 + 0.26 * h(5), haut: c.clone().set(de(HAUTS, 6)).multiplyScalar(1.18), bas: c.clone().set(de(BAS, 7)).multiplyScalar(1.3), cheveux: c.clone().set(vieux ? de(GRIS, 8) : /2|3/.test(qui) && qui !== 'fille1' ? de(['#1d1713', '#2a1d16', '#3a261a'], 8) : de(CHEVEUX, 8)).multiplyScalar(1.6), panneau: (k * 5 + Math.floor(h(9) * 3)) % PANCARTES.length, tour: 0, ...o }; this.gens.push(e); return e;
  }
  /** Choisit qui dessiner et avec quel détail, d'après la caméra ; ceux qui sont près du coureur se tournent vers lui. */
  maj(dt: number, h: { x: number; z: number }, cam: Camera, pres = 13, loin = 105): void {
    this.temps.value = airs.uTemps.value; for (const k in this.lots) this.lots[k].n = 0; const p = cam.position, d = cam.getWorldDirection(new Vector3()), n = Math.hypot(d.x, d.z) || 1, dx = d.x / n, dz = d.z / n, M = Math.PI * 2;
    for (const g of this.gens) {
      const x = g.x - p.x, z = g.z - p.z, r = Math.hypot(x, z), a = x * dx + z * dz; if (r > loin || (a < -3 && r > 7) || (r > 12 && a < r * 0.35)) continue;
      const ex = h.x - g.x, ez = h.z - g.z, e = Math.hypot(ex, ez); let b = Math.atan2(ex, ez) - g.cap; b -= Math.round(b / M) * M; const vise = e < 24 ? Math.max(-0.95, Math.min(0.95, b)) * Math.min(1, (24 - e) / 8) : 0; g.tour += (vise - g.tour) * (1 - Math.exp(-3 * dt)); const fin = r < pres;
      this.poser(this.lots[`${g.qui}.${fin && this.lots[`${g.qui}.0`].n < 60 ? 0 : 1}`], g); if (g.geste === 'pancarte' && r < 80) { this.poser(this.lots.pancarte, g, true); this.poser(this.lots.manche, g); } else if (g.geste === 'cloche' && r < 30) this.poser(this.lots.cloche, g); else if (g.geste === 'filmer' && r < 30) this.poser(this.lots.telephone, g);
    }
    for (const k in this.lots) { const l = this.lots[k]; l.mesh.count = l.n; l.mesh.visible = l.n > 0; if (l.n) { for (const a of [l.mesh.instanceMatrix, l.jeu, l.rang, ...l.teintes]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.n * a.itemSize); a.needsUpdate = true; } } }
  }
  private poser(l: Lot, g: Spectateur, carton = false) {
    const i = l.n; if (i >= l.jeu.count) return; l.n++; const a = g.cap + g.tour, c = Math.cos(a) * g.taille, s = Math.sin(a) * g.taille, m = l.mesh.instanceMatrix.array as Float32Array, o = i * 16; m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = g.taille; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = s; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0; m[o + 12] = g.x; m[o + 13] = g.y; m[o + 14] = g.z; m[o + 15] = 1;
    l.jeu.setXYZW(i, GESTES_FOULE.indexOf(g.geste), g.phase, g.allant, 0); l.rang.setX(i, GENS.indexOf(g.qui)); const [H, B, C] = l.teintes; if (carton) H.setXYZ(i, g.panneau, 0, 0); else H.setXYZ(i, g.haut.r, g.haut.g, g.haut.b); B.setXYZ(i, g.bas.r, g.bas.g, g.bas.b); C.setXYZ(i, g.cheveux.r, g.cheveux.g, g.cheveux.b);
  }
  /** Tout le monde sous les yeux de la carte graphique une fois, pendant le chargement. */
  chauffer() { for (const k in this.lots) { const l = this.lots[k]; if (!l.mesh.visible && this.gens[0]) { this.poser(l, this.gens[0]); l.mesh.count = 1; l.mesh.visible = true; } } }
}
const PARENTS: Partial<Record<string, string>> = { pelvis: 'Root', spine_01: 'pelvis', spine_02: 'spine_01', spine_03: 'spine_02', neck_01: 'spine_03', head: 'neck_01', clavicle_l: 'spine_03', upperarm_l: 'clavicle_l', lowerarm_l: 'upperarm_l', hand_l: 'lowerarm_l', clavicle_r: 'spine_03', upperarm_r: 'clavicle_r', lowerarm_r: 'upperarm_r', hand_r: 'lowerarm_r', thigh_l: 'pelvis', calf_l: 'thigh_l', foot_l: 'calf_l', ball_l: 'foot_l', thigh_r: 'pelvis', calf_r: 'thigh_r', foot_r: 'calf_r', ball_r: 'foot_r' };
/** Rend une géométrie en mètres, sans l'échelle que la compression met dans le nœud. */
function pleine(m: Mesh): BufferGeometry { const g = m.geometry, P = g.getAttribute('position'), a = new Float32Array(P.count * 3), v = new Vector3(); for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray(a, i * 3); g.setAttribute('position', new BufferAttribute(a, 3)); return g; }
/** Les os du fichier sont rangés autrement que ceux des gestes. */
function rangee(g: BufferGeometry, os: [string, number, number, number][]): BufferGeometry { const I = g.getAttribute('skinIndex'), a = new Uint8Array(I.count * 4), t = os.map(o => Math.max(0, (OS_FOULE as readonly string[]).indexOf(o[0]))); for (let i = 0; i < I.count; i++) { a[i * 4] = t[I.getX(i)]; a[i * 4 + 1] = t[I.getY(i)]; a[i * 4 + 2] = t[I.getZ(i)]; a[i * 4 + 3] = t[I.getW(i)]; } g.setAttribute('skinIndex', new BufferAttribute(a, 4)); return g; }

/** Installe la foule d'une arrivée : clairsemée à 200 m, serrée sur trois rangs près de la ligne ; un peu de monde aussi au départ. */
export function peupler(F: Foule, p: Parcours, plan: { depart?: number; arrivee?: number }, dense: number): void {
  let k = 0; const mettre = (s: number, d: number, o?: Partial<Spectateur>) => { const q = p.point(s, d), cote = Math.sign(d); F.ajouter(k, q.x, p.sol(q.x, q.z), q.z, q.cap - cote * (Math.PI / 2 + 0.3 - 0.45 * hasard(k, 1, 720)), s, o); }, prise = p.lire(p.village, 0) >= 0;
  if (!prise) return; const a = plan.arrivee;
  if (a !== undefined) for (const cote of [1, -1]) for (let r = 0; r < 3; r++) for (let s = a - 205; s < a + 13; s += 0.62) {
    k++; const u = a - s, bord = u < 62 ? 3.38 : 2.75, part = (u > 60 ? 0.96 - 0.0038 * (u - 60) : 1.05) * [1, 0.8, u < 110 ? 0.62 : 0.2][r] * (0.35 + 0.65 * dense); if (hasard(k, 2, 720) > part || (Math.abs(u) < 1.1 && r < 2)) continue;
    // Les enfants se glissent devant, les grands restent derrière.
    const x = hasard(k, 3, 720), qui: Partial<Spectateur> = r === 0 && x < 0.45 ? { qui: (['garcon1', 'fille1', 'garcon2', 'fille2'] as const)[Math.floor(x * 8.8) % 4] } : r > 0 && x < 0.9 ? { qui: (['homme1', 'femme1', 'homme2', 'homme4', 'femme4', 'papi1', 'femme2', 'homme3', 'papi2', 'femme3', 'mamie1'] as const)[Math.floor(x * 12.2) % 11] } : {}; mettre(s + 0.3 * (hasard(k, 4, 720) - 0.5), cote * (bord + r * 0.62 + 0.16 * hasard(k, 5, 720)), qui);
  }
  // Derrière la ligne : ceux qui attendent quelqu'un, par petits groupes, sans barrière.
  if (a !== undefined) for (const cote of [1, -1]) for (let r = 0; r < 2; r++) for (let s = a + 14.5; s < a + 36; s += 0.72) { k++; if (hasard(k, 2, 722) > 0.62 * (0.35 + 0.65 * dense)) continue; mettre(s + 0.4 * (hasard(k, 4, 722) - 0.5), cote * (4.3 + r * 0.8 + 0.35 * hasard(k, 5, 722))); }
  if (plan.depart !== undefined) for (const cote of [1, -1]) for (let s = plan.depart - 12; s < plan.depart + 48; s += 0.8) { k++; const r = hasard(k, 6, 720) < 0.3 ? 1 : 0; if (hasard(k, 2, 721) < 0.72 * dense * (1 - Math.max(0, s - plan.depart - 14) / 40) && Math.abs(s - plan.depart) > 1.2) mettre(s, cote * (4.15 + r * 0.7 + 0.25 * hasard(k, 5, 721))); }
}
