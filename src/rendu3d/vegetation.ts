import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshLambertMaterial, MeshStandardMaterial, NoToneMapping, OrthographicCamera, PlaneGeometry, Quaternion, RGBADepthPacking, Scene, SRGBColorSpace, Vector3, Vector4, WebGLRenderTarget, type Material, type Object3D, type WebGLRenderer, type WebGLProgramParametersWithUniforms } from 'three';
import { doux, fbm, hasard, melanger } from './bruit';
import { avecBrume } from './ciel';
import type { Parcours } from './parcours';
import type { Textures, Zone } from './terrain';

/** Vent, commun à toutes les plantes. */
const VENT = `uniform float uTemps,uVent;float rafale(vec2 p){return uVent*(sin(uTemps*1.1+p.x*.11+p.y*.07)*.6+sin(uTemps*2.3+p.x*.31-p.y*.23)*.4);}`;
/**
 * Fondus : une plante n'apparaît jamais d'un coup. Chaque point de l'écran bascule à son tour, selon la distance de la plante.
 * plage = (début et fin d'apparition, début et fin de disparition). Contre l'objectif, on efface aussi.
 */
export const TRAME = `float trame(){return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));}`;
export type Plage = [number, number, number, number];
const FONDU_V = `uniform vec4 uPlage;varying vec2 vFondu;`, CALCUL_V = `{float dF=distance(instanceMatrix[3].xz,cameraPosition.xz);vFondu=vec2(uPlage.y>0.?smoothstep(uPlage.x,uPlage.y,dF):1.,smoothstep(uPlage.z,uPlage.w,dF));}`;
const FONDU_F = `varying vec2 vFondu;${TRAME}`, COUPE_F = `{float tr=trame();if(tr>=vFondu.x||tr<vFondu.y)discard;if(length(vBrume)<2.4&&tr>smoothstep(.7,2.4,length(vBrume)))discard;}`;
/** Ajoute le fondu à une matière instanciée déjà préparée. */
function fondre(m: Material, plage: Plage, cle: string) {
  const avant = m.onBeforeCompile, uPlage = { value: new Vector4(...plage) };
  m.onBeforeCompile = (s, r) => {
    avant.call(m, s, r); s.uniforms.uPlage = uPlage;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${FONDU_V}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${CALCUL_V}`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${FONDU_F}\nvoid main() {`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${COUPE_F}`);
  };
  m.customProgramCacheKey = () => cle; return m;
}
const CONTRE = `uniform vec3 uLumiere;`;
export const lumiere = { uLumiere: { value: new Color() } };

/** Un sapin : tronc et étages de branches photographiées, repliées en gouttière. Les normales partent du tronc : lumière douce. */
function conifere(graine: number, etages: number, par: number, fin: boolean): BufferGeometry {
  const H = 12, P: number[] = [], N: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [];
  const h = (k: number) => hasard(k, graine, 5); let k = 0;
  for (let e = 0; e < etages; e++) {
    const t = (e + 0.5) / etages, y0 = 0.9 + (H - 1.0) * t ** 0.92, n = Math.max(3, Math.round(par * (1 - 0.35 * t)));
    for (let b = 0; b < n; b++) {
      const r = h(k++), r2 = h(k++), r3 = h(k++), L = (0.45 + 2.65 * (1 - t) ** 0.8) * (0.78 + 0.4 * r) * (t < 0.08 ? 0.75 : 1), a = (b / n + r2 * 0.12 + e * 0.381) * Math.PI * 2, mont = melanger(-0.34, 0.75, t ** 1.6) + (r3 - 0.5) * 0.25, y = y0 + (r2 - 0.5) * 0.5;
      const dx = Math.sin(a), dz = Math.cos(a), lx = dz, lz = -dx, W = L * 0.98, o = P.length / 3, seg = fin ? 2 : 1;
      for (let i = 0; i <= seg; i++) for (let j = -1; j <= 1; j += fin ? 1 : 2) {
        const u = i / seg, lo = L * 1.12 * u - L * 0.1, tomb = -0.16 * L * u * u - Math.abs(j) * W * 0.13, w = j * W * 0.5;
        P.push(dx * lo * Math.cos(mont) + lx * w, y + lo * Math.sin(mont) + tomb, dz * lo * Math.cos(mont) + lz * w);
        const nx = dx * 0.75 + lx * j * 0.4, ny = 0.75, nz = dz * 0.75 + lz * j * 0.4, l = Math.hypot(nx, ny, nz); N.push(nx / l, ny / l, nz / l);
        U.push(0.5 + j * 0.5, 0.12 + u * 0.88); C.push((0.22 + 0.78 * u ** 0.8) * melanger(0.72, 1.08, t));
      }
      const c = fin ? 3 : 2; for (let i = 0; i < seg; i++) for (let j = 0; j < c - 1; j++) { const q = o + i * c + j; I.push(q, q + 1, q + c, q + 1, q + c + 1, q + c); }
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setAttribute('aOmbre', new BufferAttribute(new Float32Array(C), 1)); g.setIndex(I); return g;
}
/** Feuillage : la couleur de l'arbre teinte la photo, et la lumière traverse à contre-jour. */
function feuillage(s: WebGLProgramParametersWithUniforms, panneau: boolean) {
  avecBrume(s); Object.assign(s.uniforms, lumiere);
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VENT}attribute float aOmbre;varying float vO;${panneau ? 'varying vec2 vP;' : ''}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=aOmbre;{vec2 o=instanceMatrix[3].xz;float r=rafale(o);${panneau ? '' : 'float b=length(position.xz);transformed.y+=sin(uTemps*2.6+position.x*2.+position.z*1.7+o.x)*.03*b;'}transformed.x+=r*.0011*position.y*position.y;}`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vO;${CONTRE}`)
    .replace('#include <color_fragment>', `{float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb*vColor.rgb*3.2,l*vColor.rgb*7.2,.72)*vO;}`)
    .replace('#include <emissivemap_fragment>', `{vec3 vd=normalize(vBrume);float c=pow(max(dot(vd,uSoleil),0.),5.);totalEmissiveRadiance+=diffuseColor.rgb*uLumiere*(.05+.5*c)*vO;}`);
}
/** Des plantes à semer : matrices et couleurs, bout à bout. */
export interface Semence { m: number[]; c: number[] }
const vide = (n: number): Semence[] => Array.from({ length: n }, () => ({ m: [], c: [] }));
/** Ce qu'il faut pour habiller un lieu : on sème d'avance, en plusieurs fois, puis on installe d'un coup. */
export interface Plantation { groupe: Group; semis: Semis[]; semer(p: Parcours, zone: Zone | undefined, souffler: () => Promise<void>): Promise<Semence[]>; installer(l: Semence[], p: Parcours, zone?: Zone): void }
export interface Niveau { des: number; jusque: number; parts: InstancedMesh[] }
/** Une espèce semée une fois ; à chaque rafraîchissement, chaque plante rejoint le niveau de détail qui convient à sa distance. */
export class Semis {
  private m = new Float32Array(0); private c = new Float32Array(0); n = 0;
  constructor(public niveaux: Niveau[]) {}
  /** Remplace toutes les plantes : on change de lieu. */
  planter(l: Semence) { this.n = l.m.length / 16; this.m = Float32Array.from(l.m); this.c = Float32Array.from(l.c); }
  static maille(g: BufferGeometry, mat: Material, max: number, ombre: boolean): InstancedMesh {
    const o = new InstancedMesh(g, mat, max); o.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3), 3); o.instanceMatrix.setUsage(DynamicDrawUsage); o.instanceColor.setUsage(DynamicDrawUsage); o.frustumCulled = false; o.castShadow = ombre; o.receiveShadow = true; o.count = 0; return o;
  }
  maj(x: number, z: number, dx: number, dz: number) {
    const cpt = this.niveaux.map(() => 0), { m, c } = this, max = Math.max(...this.niveaux.map(v => v.jusque));
    for (let i = 0; i < this.n; i++) {
      const ex = m[i * 16 + 12] - x, ez = m[i * 16 + 14] - z, d = Math.hypot(ex, ez);
      if (d > max || (d > 34 && ex * dx + ez * dz < 0.34 * d)) continue;
      this.niveaux.forEach((v, k) => {
        if (d < v.des - 3 || d > v.jusque + 3) return;
        for (const p of v.parts) { if (cpt[k] >= p.instanceMatrix.count) continue; p.instanceMatrix.array.set(m.subarray(i * 16, i * 16 + 16), cpt[k] * 16); p.instanceColor!.array.set(c.subarray(i * 3, i * 3 + 3), cpt[k] * 3); }
        cpt[k]++;
      });
    }
    this.niveaux.forEach((v, k) => v.parts.forEach(p => { p.count = Math.min(cpt[k], p.instanceMatrix.count); for (const a of [p.instanceMatrix, p.instanceColor!]) { a.clearUpdateRanges(); a.addUpdateRange(0, p.count * a.itemSize); a.needsUpdate = true; } }));
  }
}

/** L'arbre vu de loin : une photo prise au chargement, toujours tournée vers la caméra. */
function photographier(r: WebGLRenderer, g: BufferGeometry, tronc: BufferGeometry, t: Textures): WebGLRenderTarget {
  const rt = new WebGLRenderTarget(256, 512, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, colorSpace: SRGBColorSpace });
  const s = new Scene(), m = new MeshBasicMaterial({ map: t.branche, alphaTest: 0.35, side: DoubleSide, toneMapped: false });
  m.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOmbre;varying float vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=aOmbre;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vO;').replace('#include <color_fragment>', 'diffuseColor.rgb*=.25+.75*vO;'); };
  s.add(new Mesh(g, m), new Mesh(tronc, new MeshBasicMaterial({ color: '#3a2d22', toneMapped: false })));
  const c = new OrthographicCamera(-3.2, 3.2, 12.4, -0.2, 0.1, 40); c.position.set(0, 0, 15);
  const av = r.getRenderTarget(), tm = r.toneMapping, cc = r.getClearColor(new Color()), ca = r.getClearAlpha(); r.toneMapping = NoToneMapping; r.setRenderTarget(rt); r.setClearColor('#000', 0); r.clear(); r.render(s, c); r.setRenderTarget(av); r.toneMapping = tm; r.setClearColor(cc, ca); return rt;
}

export async function foret(p: Parcours, t: Textures, r: WebGLRenderer, portee: number, souffler: () => Promise<void>): Promise<Plantation> {
  const groupe = new Group(), semis: Semis[] = [];
  const tronc = new CylinderGeometry(0.035, 0.19, 11.6, 7, 1, true); tronc.translate(0, 5.5, 0);
  const a = 20 * portee, b = 78 * portee, PRES: Plage = [0, 0, a - 5, a + 3], MOYEN: Plage = [a - 5, a + 3, b - 16, b], LOIN: Plage = [b - 16, b, 1e6, 2e6];
  const bois = (q: Plage) => { const m = new MeshStandardMaterial({ map: t.ecorce, roughness: 1, color: '#b9a48e' }); m.onBeforeCompile = avecBrume; return fondre(m, q, 'tronc'); };
  const vert = (q: Plage) => { const m = new MeshLambertMaterial({ map: t.branche, alphaTest: 0.38, side: DoubleSide }); m.onBeforeCompile = s => feuillage(s, false); return fondre(m, q, 'branche'); };
  const mT = bois(PRES), mT2 = bois(MOYEN), mB = vert(PRES), mB2 = vert(MOYEN);
  const prof = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map: t.branche, alphaTest: 0.38, side: DoubleSide });
  const q = new Quaternion(), Y = new Vector3(0, 1, 0), M = new Matrix4(), V = new Vector3(), W = new Vector3(), grand = p.boucle;
  // Mélèzes dorés par bouquets, sapins sombres ailleurs.
  const teinte = (px: number, pz: number, i: number, j: number, h: number) => { const dore = fbm(px / 45, pz / 45, 2, 70) + (hasard(i, j, 8) - 0.5) * 0.35 > 0.12; return dore ? new Color().setHSL(melanger(0.095, 0.135, h), 0.72, melanger(0.2, 0.27, hasard(i, j, 10))) : new Color().setHSL(melanger(0.22, 0.31, h), 0.34, melanger(0.12, 0.19, hasard(i, j, 10))); };
  const semer = async (p: Parcours, zone: Zone | undefined, souffler: () => Promise<void>) => {
  const listes = vide(3); let x0 = p.x0 + 8, x1 = p.x0 + p.nx * p.maille - 8, z0 = p.z0 + 8, z1 = p.z0 + p.nz * p.maille - 8;
  if (zone) { x0 = z0 = 1e9; x1 = z1 = -1e9; for (let s = zone.de; s <= zone.a; s += 5) { const a = p.point(s); x0 = Math.min(x0, a.x); x1 = Math.max(x1, a.x); z0 = Math.min(z0, a.z); z1 = Math.max(z1, a.z); } const g = (v: number) => Math.floor(v / 3.3) * 3.3; x0 = g(x0 - 172); z0 = g(z0 - 172); x1 += 172; z1 += 172; }
  for (let x = x0; x < x1; x += 3.3) { await souffler(); for (let z = z0; z < z1; z += 3.3) {
    const i = Math.round(x * 10), j = Math.round(z * 10); if (zone) { const D = zone.dist(x, z); if (D > 170 || hasard(i, j, 14) < doux(125, 170, D)) continue; }
    const px = x + (hasard(i, j, 1) - 0.5) * 3, pz = z + (hasard(i, j, 2) - 0.5) * 3, v = p.proche(px, pz), e = Math.abs(v.d);
    if (e > 330 || (e > 70 && hasard(i, j, 3) > 0.42)) continue;
    const d = p.densite(px, pz, v); if (hasard(i, j, 4) > d * (e < 14 ? 0.5 : 0.72)) continue;
    const jeune = hasard(i, j, 6) < (e < 9 ? 0.4 : 0.18), ech = (jeune ? 0.22 + 0.25 * hasard(i, j, 7) : 0.75 + 0.75 * hasard(i, j, 7)) * (e > 70 ? 1.15 : 1); if (!jeune && e < 2.6) continue;
    const h = hasard(i, j, 9), c = teinte(px, pz, i, j, h);
    const l = listes[Math.floor(hasard(i, j, 11) * 3)], large = 0.85 + 0.35 * hasard(i, j, 12);
    l.m.push(...M.compose(V.set(px, p.poser(px, pz) - 0.12, pz), q.setFromAxisAngle(Y, h * 40), W.set(ech * large, ech, ech * large)).elements); l.c.push(c.r, c.g, c.b);
  } }
  return listes; };
  // La forêt lointaine couvre toute la vallée : une image par arbre, semée une fois pour toutes.
  const loin: { x: number; z: number; e: number; l: number; t: number; c: Color; h: number; k: number }[] = [], fixes: InstancedMesh[] = [];
  if (grand) { const pas = 8.2 / Math.sqrt(Math.min(1, portee)); let n = 0; for (let x = p.x0 + 40; x < p.x0 + p.nx * p.maille - 40; x += pas) { if (++n % 6 === 0) await souffler(); for (let z = p.z0 + 40; z < p.z0 + p.nz * p.maille - 40; z += pas) {
    const i = Math.round(x * 10), j = Math.round(z * 10), g = hasard(i, j, 4); if (g > 0.8 || p.loinDuSentier(x, z) > 950) continue; const px = x + (hasard(i, j, 1) - 0.5) * pas, pz = z + (hasard(i, j, 2) - 0.5) * pas, v = p.proche(px, pz); if (Math.abs(v.d) < 5 || g > p.densite(px, pz, v) * 0.85) continue;
    const h = hasard(i, j, 9); loin.push({ x: px, z: pz, e: (0.85 + 0.75 * hasard(i, j, 7)) * 1.15, l: 1 + 0.4 * hasard(i, j, 12), t: hasard(i, j, 14), c: teinte(px, pz, i, j, h), h, k: Math.floor(hasard(i, j, 11) * 3) });
  } } }
  for (let k = 0; k < 3; k++) {
    const pres = conifere(k + 1, 19 + k, 7, true), moyen = conifere(k + 1, 13, 5, false), rt = photographier(r, pres, tronc, t);
    const carte = new PlaneGeometry(6.4, 12.6); carte.translate(0, 6.1, 0); carte.setAttribute('aOmbre', new BufferAttribute(new Float32Array(4).fill(1), 1));
    const panneau = (plage: Plage) => { const mL = new MeshLambertMaterial({ map: rt.texture, alphaTest: 0.3, side: DoubleSide });
    mL.onBeforeCompile = s => {
      feuillage(s, true);
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `vec3 vers=normalize(vec3(cameraPosition.x-instanceMatrix[3].x,0.,cameraPosition.z-instanceMatrix[3].z));vec3 dr=vec3(vers.z,0.,-vers.x);vec3 nMonde=normalize(vers*.55+dr*(position.x/3.2)*.8+vec3(0.,.5,0.));vec3 objectNormal=nMonde;`)
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalize((viewMatrix*vec4(nMonde,0.)).xyz);')
        .replace('#include <project_vertex>', `float ex=length(instanceMatrix[0].xyz),ey=length(instanceMatrix[1].xyz);vec3 pm=instanceMatrix[3].xyz+dr*transformed.x*ex+vec3(0.,transformed.y*ey,0.);vec4 mvPosition=viewMatrix*vec4(pm,1.);gl_Position=projectionMatrix*mvPosition;`)
        .replace("#include <worldpos_vertex>", "vec4 worldPosition=vec4(pm,1.);").replace('#include <shadowmap_vertex>', '');
      // Le bord de la photo est mêlé au noir du fond : on l'en retire, sinon chaque arbre a un liseré sombre.
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb/=clamp(diffuseColor.a,.12,1.);').replace('#include <alphatest_fragment>', 'diffuseColor.a*=1.+.35*log2(max(1.,length(fwidth(vMapUv))*256.));\n#include <alphatest_fragment>');
    };
    fondre(mL, plage, 'lointain'); return mL; };
    const n = grand ? 6000 : 14000, A = Semis.maille(pres, mB, 220, true), B = Semis.maille(tronc, mT, 220, true), C = Semis.maille(moyen, mB2, 900, true), D = Semis.maille(tronc, mT2, 900, false), E = Semis.maille(carte, panneau(LOIN), n, false);
    A.customDepthMaterial = C.customDepthMaterial = prof; E.receiveShadow = false; groupe.add(A, B, C, D, E);
    semis.push(new Semis([{ des: 0, jusque: PRES[3], parts: [A, B] }, { des: MOYEN[0], jusque: MOYEN[3], parts: [C, D] }, { des: LOIN[0], jusque: 1e5, parts: [E] }]));
    if (grand) { const F = Semis.maille(carte, panneau([0, 0, 1e6, 2e6]), Math.max(1, loin.filter(o => o.k === k).length), false); F.receiveShadow = false; groupe.add(F); fixes.push(F); }
  }
  return { groupe, semis, semer, installer: (l, p, zone) => {
    l.forEach((o, k) => semis[k].planter(o)); if (!zone) return; const n = [0, 0, 0];
    for (const o of loin) { const D = zone.dist(o.x, o.z); if (D < 170 && o.t > doux(125, 170, D)) continue; const F = fixes[o.k], i = n[o.k]++; M.compose(V.set(o.x, p.poser(o.x, o.z) - 0.4, o.z), q.setFromAxisAngle(Y, o.h * 40), W.set(o.e * o.l, o.e, o.e * o.l)).toArray(F.instanceMatrix.array, i * 16); o.c.toArray(F.instanceColor!.array, i * 3); }
    fixes.forEach((F, k) => { F.count = n[k]; F.instanceMatrix.needsUpdate = F.instanceColor!.needsUpdate = true; });
  } };
}

/** Rochers, cailloux du sentier et fougères. */
export function sousBois(rochers: Object3D, fougeres: Object3D, portee: number, grand: boolean): Plantation {
  const groupe = new Group(), semis: Semis[] = [], V = new Vector3(), q = new Quaternion(), Y = new Vector3(0, 1, 0);
  const prendre = (o: Object3D, base: boolean) => { const l: Mesh[] = []; o.updateMatrixWorld(true); o.traverse(m => { if ((m as Mesh).isMesh) l.push(m as Mesh); }); return l.map(m => { const g = degeler(m.geometry); g.applyMatrix4(new Matrix4().extractRotation(m.matrixWorld).scale(m.getWorldScale(new Vector3()))); g.computeBoundingBox(); const b = g.boundingBox!, s = 1 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z, b.max.y - b.min.y); g.translate(-(b.min.x + b.max.x) / 2, base ? -b.min.y : -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2); g.scale(s, s, s); return { g, mat: m.material as MeshStandardMaterial }; }); };
  const R = prendre(rochers, false), F = prendre(fougeres, true), blanc = new Color('#fff');
  const M = new Matrix4(), W = new Vector3(), C = new Color(), semer = async (p: Parcours, zone: Zone | undefined, souffler: () => Promise<void>) => {
  const lr = vide(R.length), lf = vide(F.length);
  const rocher = (s: number, d: number, taille: number, k: number) => { const a = p.point(s, d), y = p.poser(a.x, a.z), i = Math.floor(hasard(k, 21) * R.length); q.setFromAxisAngle(V.set(hasard(k, 22) - 0.5, hasard(k, 23) - 0.5, hasard(k, 24) - 0.5).normalize(), hasard(k, 25) * 6.28); lr[i].m.push(...M.compose(V.set(a.x, y + taille * 0.08, a.z), q, W.set(taille, taille * (0.7 + 0.3 * hasard(k, 26)), taille)).elements); const g = 1.25 + 0.6 * hasard(k, 27); lr[i].c.push(g, g, g); };
  let k = zone ? Math.max(0, Math.floor((zone.de - 10) / 0.32)) : 0; const fin = zone ? Math.min(p.longueur, zone.a + 40) : p.longueur;
  for (let s = 1 + k * 0.32; s < fin; s += 0.32) {
    if (k % 24 === 0) await souffler();
    const pi = p.lire(p.pierre, s), cr = Math.max(p.lire(p.crete, s), pi), fo = p.lire(p.foret, s), vi = p.lire(p.village, s); k++; if (vi > 0.3) continue;
    if (hasard(k, 60) < pi) for (let u = 0; u < 5; u++) rocher(s, (hasard(k, 61 + u) < 0.5 ? -1 : 1) * (1.1 + 24 * hasard(k, 66 + u) ** 1.3), 0.18 + 1.1 * hasard(k, 71 + u) ** 2.4, k * 13 + u + 90000);
    if (hasard(k, 30) < 0.5) rocher(s, (hasard(k, 31) - 0.5) * 2.4, 0.035 + 0.1 * hasard(k, 32) ** 3, k * 7);
    if (hasard(k, 33) < 0.32) rocher(s, (hasard(k, 34) < 0.5 ? -1 : 1) * (0.85 + 0.5 * hasard(k, 35)), 0.12 + 0.28 * hasard(k, 36) ** 2, k * 7 + 1);
    if (hasard(k, 37) < 0.07 + 0.28 * cr) rocher(s, (hasard(k, 38) < 0.5 ? -1 : 1) * (1.8 + 26 * hasard(k, 39) ** 1.6), 0.35 + 1.5 * hasard(k, 40) ** 2.6, k * 7 + 2);
    if (hasard(k, 41) < 0.9 * fo) for (let u = 0; u < 2; u++) {
      const d = (hasard(k, 42 + u) < 0.5 ? -1 : 1) * (1.35 + 9 * hasard(k, 44 + u) ** 1.5), a = p.point(s, d); if (fbm(a.x / 7, a.z / 7, 2, 71) < -0.05) continue;
      const i = Math.floor(hasard(k, 46 + u) * F.length), e = 0.45 + 0.45 * hasard(k, 48 + u); lf[i].m.push(...M.compose(V.set(a.x, p.poser(a.x, a.z) - 0.02, a.z), q.setFromAxisAngle(Y, hasard(k, 50 + u) * 6.28), W.set(e, e, e)).elements); C.setHSL(melanger(0.17, 0.27, hasard(k, 52 + u)), 0.35, 0.72); lf[i].c.push(C.r, C.g, C.b);
    }
  }
  return [...lr, ...lf]; };
  R.forEach(o => { const m = o.mat.clone(); m.color = blanc.clone(); m.onBeforeCompile = avecBrume; fondre(m, [0, 0, 80 * portee, 130 * portee], 'roc'); const a = Semis.maille(o.g, m, grand ? 2600 : 6000, true); groupe.add(a); semis.push(new Semis([{ des: 0, jusque: 130 * portee, parts: [a] }])); });
  F.forEach(o => { const m = o.mat.clone(); m.side = DoubleSide; m.transparent = false; m.alphaTest = 0.4; m.onBeforeCompile = avecBrume; fondre(m, [0, 0, 24 * portee, 42 * portee], 'fougere'); const a = Semis.maille(o.g, m, 1600, false); groupe.add(a); semis.push(new Semis([{ des: 0, jusque: 42 * portee, parts: [a] }])); });
  return { groupe, semis, semer, installer: l => l.forEach((o, i) => semis[i].planter(o)) };
}
/** Les modèles allégés ont des coordonnées entières : on repasse en nombres à virgule avant de les transformer. */
function degeler(g: BufferGeometry): BufferGeometry {
  const o = new BufferGeometry(); for (const n of ['position', 'normal', 'uv']) { const a = g.getAttribute(n); if (!a) continue; const k = a.itemSize, f = new Float32Array(a.count * k); for (let i = 0; i < a.count; i++) for (let j = 0; j < k; j++) f[i * k + j] = a.getComponent(i, j); o.setAttribute(n, new BufferAttribute(f, k)); }
  o.setIndex(g.getIndex()); return o;
}

/**
 * Herbe : deux tapis de touffes centrés sur le coureur, un dense et un large, qui se relaient en douceur.
 * Chaque touffe garde toujours la même place dans le monde et pousse depuis le sol quand elle entre dans le cercle.
 */
export class Herbe {
  readonly mesh: Mesh; private a: InstancedBufferAttribute; private b: InstancedBufferAttribute; private cle: Int32Array; private u; readonly rayon: number;
  constructor(private p: Parcours, t: Textures, private n: number, private pas: number, private large: number, trou: [number, number]) {
    const g = new InstancedBufferGeometry(), P: number[] = [], U: number[] = [], I: number[] = [];
    for (const r of trou[1] ? [0.4, 0.4 + Math.PI / 2] : [0, Math.PI / 3, -Math.PI / 3]) { const o = P.length / 3, c = Math.cos(r) * 0.5, s = Math.sin(r) * 0.5; P.push(-c, 0, -s, c, 0, s, -c, 1, -s, c, 1, s); U.push(0, 0, 1, 0, 0, 1, 1, 1); I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(P.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setIndex(I);
    this.a = new InstancedBufferAttribute(new Float32Array(n * n * 4), 4); this.b = new InstancedBufferAttribute(new Float32Array(n * n * 4), 4); this.a.setUsage(DynamicDrawUsage); this.b.setUsage(DynamicDrawUsage); g.setAttribute('aA', this.a); g.setAttribute('aB', this.b); g.instanceCount = n * n;
    this.cle = new Int32Array(n * n * 2).fill(1 << 30); this.rayon = (n * pas) / 2 - 1; this.u = { uCentre: { value: new Vector3() }, uCercle: { value: new Vector4(trou[0], trou[1], this.rayon * 0.62, this.rayon) } };
    const m = new MeshLambertMaterial({ map: t.herbe, alphaTest: 0.32, side: DoubleSide });
    m.onBeforeCompile = s => {
      avecBrume(s); Object.assign(s.uniforms, this.u, lumiere);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VENT}attribute vec4 aA,aB;uniform vec3 uCentre;uniform vec4 uCercle;varying vec3 vT;varying float vH;`)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2((uv.x*.96+.02+aB.y)*.25,uv.y);')
        .replace('#include <begin_vertex>', `float dC=length(aA.xz-uCentre.xz);float bord=(1.-smoothstep(uCercle.z,uCercle.w,dC))*(uCercle.y>0.?smoothstep(uCercle.x,uCercle.y,dC):1.);float e=aB.x*bord;float co=cos(aA.w),si=sin(aA.w);vec3 transformed=vec3(position.x*co-position.z*si,position.y,position.x*si+position.z*co)*vec3(aB.x*(.4+.6*bord)*1.15,e,aB.x*(.4+.6*bord)*1.15)*step(.01,bord);
         float r=rafale(aA.xz)*.5+sin(uTemps*3.7+aA.x*1.9+aA.z*2.3)*.2;transformed.xz+=vec2(.8,.45)*(r+.25)*position.y*position.y*e*.38;transformed+=aA.xyz;vH=position.y;vT=mix(vec3(.58,.86,.27),vec3(1.10,1.02,.42),aB.z);if(aB.w>.5)vT*=vec3(.58,.60,.52);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vT;varying float vH;${CONTRE}${TRAME}`)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{float dO=length(vBrume);if(dO<2.2&&trame()>smoothstep(.6,2.2,dO))discard;}')
        .replace('#include <color_fragment>', `{float mx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));float fl=smoothstep(.38,.6,mx);float l=dot(diffuseColor.rgb,vec3(.35,.55,.1));vec3 h=mix(diffuseColor.rgb*2.6,vec3(l*3.6),.5)*vT*(.62+.85*vH);diffuseColor.rgb=mix(h,diffuseColor.rgb,fl);}`)
        .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        .replace('#include <emissivemap_fragment>', `{vec3 vd=normalize(vBrume);totalEmissiveRadiance+=diffuseColor.rgb*uLumiere*pow(max(dot(vd,uSoleil),0.),4.)*.45*vH;}`);
    };
    m.customProgramCacheKey = () => 'herbe'; this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
  }
  /** Change de lieu : toutes les touffes sont à replacer. */
  deplacer(p: Parcours) { this.p = p; this.cle.fill(1 << 30); }
  /** `max` : nombre de touffes recalculées au plus, pour étaler le travail sur plusieurs images. */
  maj(x: number, z: number, max = 1200) {
    const { n, pas, p } = this, i0 = Math.round(x / pas - n / 2), j0 = Math.round(z / pas - n / 2), A = this.a.array as Float32Array, B = this.b.array as Float32Array; let fait = 0; this.u.uCentre.value.set(x, 0, z);
    for (let j = j0; j < j0 + n && fait < max; j++) for (let i = i0; i < i0 + n; i++) {
      const o = (((j % n) + n) % n) * n + (((i % n) + n) % n); if (this.cle[o * 2] === i && this.cle[o * 2 + 1] === j) continue;
      this.cle[o * 2] = i; this.cle[o * 2 + 1] = j; fait++;
      const px = (i + hasard(i, j, 100)) * pas, pz = (j + hasard(i, j, 101)) * pas, v = p.proche(px, pz), vi = p.lire(p.village, v.s), e = Math.max(0, Math.abs(v.d) - 3.4 * vi), f = p.lire(p.foret, v.s), pi = p.lire(p.pierre, v.s) * doux(60, 25, e), c = Math.max(p.lire(p.crete, v.s), pi), h = hasard(i, j, 102), tache = fbm(px / 5, pz / 5, 2, 103);
      let d = doux(0.72, 1.3, e) * melanger(1, 0.42 + tache * 1.4, f) * melanger(1, 0.7 + tache, c) * (1 - 0.8 * pi); if (h > d) d = 0;
      A[o * 4] = px; A[o * 4 + 1] = d ? p.poser(px, pz) - 0.03 : -1e4; A[o * 4 + 2] = pz; A[o * 4 + 3] = hasard(i, j, 104) * 6.28;
      const taille = this.large * (0.2 + 0.3 * hasard(i, j, 105) ** 1.5) * melanger(0.6, 1, doux(0.8, 2.2, e)) * (1 - 0.3 * f) * (1 - 0.35 * c) * (1 - 0.45 * vi), fleur = f < 0.4 && fbm(px / 6, pz / 6, 2, 106) > 0.12 && hasard(i, j, 107) < 0.2;
      B[o * 4] = d ? taille * (fleur ? 1.15 : 1) : 0; B[o * 4 + 1] = fleur ? 3 : Math.floor(hasard(i, j, 108) * 3); B[o * 4 + 2] = Math.min(1, Math.max(0, 0.5 + 0.8 * fbm(px / 11, pz / 11, 2, 109) + 0.3 * (hasard(i, j, 110) - 0.5) + 0.25 * c)); B[o * 4 + 3] = f > 0.5 ? 1 : 0;
    }
    if (fait) this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
