import { ACESFilmicToneMapping, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, DynamicDrawUsage, Fog, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Points, Quaternion, Scene, ShaderMaterial, SpotLight, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer, type Object3D, type Texture, type WebGLRenderTarget } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { doux, hasard, melanger } from './bruit';
import { airs, AMBIANCES, avecBrume, Ciel, type Ambiance } from './ciel';
import { Coureur, type Allures } from './coureur';
import type { Allure } from './foulee';
import { Parcours, type Troncon } from './parcours';
import { montagnes, repeter, terrain, type Textures } from './terrain';
import { foret, Herbe, lumiere, sousBois, type Semis } from './vegetation';

export type Qualite = 'legere' | 'normale' | 'belle';
const REGLAGES: Record<Qualite, { pixel: number; ombre: number; herbe: number; pasHerbe: number; portee: number; fin: boolean }> = {
  legere: { pixel: 0.85, ombre: 1024, herbe: 90, pasHerbe: 0.42, portee: 0.6, fin: false },
  normale: { pixel: 1.25, ombre: 2048, herbe: 150, pasHerbe: 0.29, portee: 0.9, fin: true },
  belle: { pixel: 2, ombre: 4096, herbe: 208, pasHerbe: 0.25, portee: 1.3, fin: true },
};
const TEXTURES = ['sol_sentier', 'sol_foret', 'sol_pre', 'sol_roche', 'branche', 'herbe', 'ecorce', 'peau', 'yeux', 'cheveux_short02', 'cheveux_short04', 'cheveux_ponytail01', 'cheveux_afro01'], DONNEES = ['sol_sentier_n', 'sol_foret_n', 'sol_pre_n', 'sol_roche_n', 'chaussure'];
/** Le kilomètre d'essai : montée en forêt, alpage, crête, descente. */
export const KILOMETRE: Troncon[] = [
  { longueur: 90, pente: 0.05, milieu: 'foret', virages: 0.9 }, { longueur: 170, pente: 0.2, milieu: 'foret', virages: 1.3 }, { longueur: 70, pente: 0.1, milieu: 'foret', virages: 1 },
  { longueur: 190, pente: 0.07, milieu: 'alpage', virages: 1.1 }, { longueur: 90, pente: 0.24, milieu: 'alpage', virages: 0.9 }, { longueur: 140, pente: 0.02, milieu: 'crete', virages: 0.7 },
  { longueur: 200, pente: -0.17, milieu: 'alpage', virages: 1.3 }, { longueur: 90, pente: -0.08, milieu: 'foret', virages: 1 },
];
export interface Etat { s: number; allure: Allure }
interface Autre { c: Coureur; s: number; v: number; d: number; allure: Allure }

export class Monde {
  readonly rendu: WebGLRenderer; readonly scene = new Scene(); readonly camera = new PerspectiveCamera(48, 1, 0.2, 16000);
  readonly parcours: Parcours; ambiance: Ambiance = AMBIANCES.soir; heros!: Coureur; ips = 60;
  private ciel = new Ciel(); private soleil = new DirectionalLight(); private frontale = new SpotLight('#eaf2ff', 0, 70, 0.62, 1, 1.25);
  private env: WebGLRenderTarget | null = null; private semis: Semis[] = []; private herbe!: Herbe; private autres: Autre[] = []; private public_: { c: Coureur; x: number; z: number; cap: number }[] = [];
  private poussiere!: Poussiere; private camPos = new Vector3(); private camVise = new Vector3(); private neuf = true; private neuve = true; private dernier = new Vector3(1e9, 0, 0); private dernierCap = 9; private ecart = 0; private modeles: Record<string, Object3D> = {}; private textures: Textures = {}; private echelle = 1; private lent = 0; private r;
  constructor(canvas: HTMLCanvasElement, private qualite: Qualite, troncons = KILOMETRE) {
    this.r = REGLAGES[qualite]; this.parcours = new Parcours(troncons);
    const r = this.rendu = new WebGLRenderer({ canvas, antialias: qualite !== 'legere', powerPreference: 'high-performance' });
    r.toneMapping = ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
    this.scene.fog = new Fog('#fff', 1, 2); this.taille();
  }
  taille() { const c = this.rendu.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; this.rendu.setPixelRatio(Math.min(devicePixelRatio, this.r.pixel) * this.echelle); this.rendu.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  async charger(look: Allures, avance: (part: number, quoi: string) => void): Promise<void> {
    const base = './3d/', tl = new TextureLoader(), gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), g = look.femme ? 'female' : 'male', noms = [g, 'male_loin', 'female_loin', 'rochers', 'fougeres'], total = TEXTURES.length + DONNEES.length + noms.length; let n = 0;
    const un = <T>(p: Promise<T>) => p.then(v => { avance(0.55 * (++n / total), 'Chargement des images'); return v; });
    await Promise.all([...[...TEXTURES, ...DONNEES].map(async k => { this.textures[k] = repeter(await un(tl.loadAsync(`${base}${k}.webp`)), TEXTURES.includes(k), this.qualite === 'legere' ? 2 : 8); }), ...noms.map(async k => { this.modeles[k] = (await un(gl.loadAsync(`${base}${k}.glb`))).scene; })]);
    const souffler = (part: number, quoi: string) => { avance(part, quoi); return new Promise<void>(ok => setTimeout(ok, 0)); }, t = this.textures, p = this.parcours;
    await souffler(0.58, 'On trace le sentier');
    let k = 0; this.scene.add(await terrain(p, t, this.r.fin, () => souffler(0.58 + 0.2 * Math.min(1, ++k / 16), 'On soulève les montagnes')));
    this.scene.add(montagnes(p, t), this.ciel.dome); await souffler(0.82, 'On plante la forêt');
    const f = foret(p, t, this.rendu); await souffler(0.92, 'On sème les cailloux'); const b = sousBois(p, this.modeles.rochers, this.modeles.fougeres);
    this.semis = [...f.semis, ...b.semis]; this.herbe = new Herbe(p, t, this.r.herbe, this.r.pasHerbe); this.scene.add(f.groupe, b.groupe, this.herbe.mesh, balisage(p, t)); this.poussiere = new Poussiere(); this.scene.add(this.poussiere.points);
    const s = this.soleil; s.castShadow = true; s.shadow.mapSize.set(this.r.ombre, this.r.ombre); Object.assign(s.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 260 }); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.035; s.shadow.radius = 2.2; this.scene.add(s, s.target, this.frontale, this.frontale.target);
    this.heros = new Coureur(this.modeles[g], t, look); this.scene.add(this.heros.racine); this.heros.foulee.sol = (x, z) => p.sol(x, z);
    this.heros.foulee.surAppui = cote => { const r = this.heros.foulee.racine, c = Math.cos(r.rotation.y), si = Math.sin(r.rotation.y), x = r.position.x + cote * 0.06 * c + 0.25 * si, z = r.position.z - cote * 0.06 * si + 0.25 * c; this.poussiere.souffler(x, p.sol(x, z), z, this.vitesse); };
    this.peupler(t); this.regler(this.ambiance); await souffler(0.97, 'Dernier lacet');
    this.image({ s: 3, allure: { course: 1, vitesse: 3, pente: 0.05, fatigue: 0, mains: 0 } }, 0.016); avance(1, 'Prêt');
  }
  private vitesse = 3;
  private peupler(t: Textures) {
    const p = this.parcours, L: Allures[] = [
      { femme: true, peau: '#e2ab86', tenue: '#3f8fb5', short: '#20262c', gilet: '#22333b', accent: '#f0c93a', chaussures: '#e8543a', cheveux: '#a8703a', coiffure: 'ponytail01', casquette: false },
      { femme: false, peau: '#8d5a3b', tenue: '#e9e2d2', short: '#33405c', gilet: '#c23f2d', accent: '#f4efe2', chaussures: '#3aa29a', cheveux: '#1d1713', coiffure: 'afro01', casquette: false },
      { femme: true, peau: '#f0c3a0', tenue: '#d9a13a', short: '#4b5a3a', gilet: '', accent: '#ffffff', chaussures: '#777777', cheveux: '#6b3d22', coiffure: 'short04', casquette: false },
      { femme: false, peau: '#dba27c', tenue: '#4a6d8c', short: '#5b5246', gilet: '', accent: '#ffffff', chaussures: '#55483c', cheveux: '#9a948c', coiffure: 'short02', casquette: false }];
    const faire = (l: Allures) => { const c = new Coureur(this.modeles[l.femme ? 'female_loin' : 'male_loin'], t, l); c.foulee.sol = (x, z) => p.sol(x, z); this.scene.add(c.racine); return c; };
    this.autres = [{ c: faire(L[0]), s: 24, v: 0.93, d: 0.32, allure: { course: 1, vitesse: 3, pente: 0, fatigue: 0.3, mains: 0 } }, { c: faire(L[1]), s: 95, v: 0.9, d: 0.35, allure: { course: 1, vitesse: 3, pente: 0, fatigue: 0.55, mains: 0 } }];
    for (const [i, s, d] of [[2, 372, 1.75], [3, 374, 2.0], [0, 512, -1.7], [3, 806, 1.8], [2, 807.5, 1.7]]) { const a = p.point(s, d), l = { ...L[i], gilet: '', tenue: ['#3f8fb5', '#c8553d', '#d9a13a', '#4a6d8c', '#7a9a4c'][this.public_.length % 5] }; this.public_.push({ c: faire(l), x: a.x, z: a.z, cap: a.cap + Math.PI + (d > 0 ? 0.75 : -0.75) }); }
  }
  regler(a: Ambiance) {
    this.ambiance = a; const v = this.ciel.regler(a, this.rendu), s = this.soleil; s.color.set(a.soleil); s.intensity = a.force; this.rendu.toneMappingExposure = a.exposition; lumiere.uLumiere.value.set(a.soleil).multiplyScalar(a.force * 0.32);
    const sc = new Scene(), pm = new PMREMGenerator(this.rendu); sc.add(this.ciel.dome); this.env?.dispose(); this.env = pm.fromScene(sc, 0.02, 0.1, 100); pm.dispose(); this.scene.add(this.ciel.dome); this.scene.environment = this.env.texture; this.scene.environmentIntensity = a.ciel;
    this.frontale.intensity = a.frontale ? 75 : 0; this.frontale.visible = a.frontale; void v; this.dernier.x = 1e9;
  }
  /** Une image. `e.s` : distance sur le sentier ; l'allure vient de la simulation. */
  image(e: Etat, dt: number) {
    const p = this.parcours, a = e.allure, d = Math.min(dt, 0.1); airs.uTemps.value += d; this.vitesse = a.vitesse;
    // Il s'écarte pour doubler.
    let vise = 0; for (const o of this.autres) { const k = o.s - e.s; if (k > -2.5 && k < 9) vise = -0.42; } this.ecart += (vise - this.ecart) * (1 - Math.exp(-1.3 * d));
    const h = p.point(e.s, this.ecart), sol = p.sol(h.x, h.z), solMoyen = (p.sol(...xz(p.point(e.s - 0.4, this.ecart))) + sol + p.sol(...xz(p.point(e.s + 0.4, this.ecart)))) / 3;
    this.heros.placer(h.x, solMoyen, h.z, p.point(e.s + 0.6).cap); this.heros.avancer(d, a);
    for (const o of this.autres) {
      const pe = (p.lire(p.h, o.s + 2) - p.lire(p.h, o.s - 2)) / 4, but = pe > 0.17 ? 0 : 1; o.allure.pente += (pe - o.allure.pente) * d * 2; o.allure.course += (but - o.allure.course) * d * 1.5; o.allure.mains += ((pe > 0.18 ? 1 : 0) - o.allure.mains) * d * 1.5;
      o.allure.vitesse = Math.max(0.8, a.vitesse * o.v * (o.allure.course > a.course + 0.3 ? 1.25 : 1)); o.s += o.allure.vitesse * d; if (o.s < e.s - 14) o.s = e.s + 85 + 30 * Math.random(); if (o.s > p.longueur - 3) o.s = 1;
      const q = p.point(o.s, o.d), vu = o.s > e.s - 12 && o.s < e.s + 170; o.c.racine.visible = vu; if (!vu) continue; o.c.placer(q.x, p.sol(q.x, q.z), q.z, q.cap); o.c.avancer(d, o.allure);
    }
    for (const u of this.public_) { const ex = h.x - u.x, ez = h.z - u.z, dist = Math.hypot(ex, ez), vu = dist < 130; u.c.racine.visible = vu; if (!vu) continue; u.c.placer(u.x, p.sol(u.x, u.z), u.z, u.cap); let r = Math.atan2(ex, ez) - u.cap; r -= Math.round(r / (2 * Math.PI)) * 2 * Math.PI; u.c.foulee.debout(d, doux(45, 24, dist), MathUtils.clamp(r, -1.1, 1.1)); }
    this.filmer(e, solMoyen, d); this.poussiere.maj(d);
    const s = airs.uSoleil.value, but = p.point(e.s + 14), c = this.soleil.target.position.set(but.x, p.sol(but.x, but.z), but.z), g = 60 / this.r.ombre * 8; c.set(Math.round(c.x / g) * g, Math.round(c.y / g) * g, Math.round(c.z / g) * g); this.soleil.position.copy(c).addScaledVector(s, 130);
    if (this.ambiance.frontale) { const f = this.frontale; f.position.set(h.x + Math.sin(h.cap) * 0.3, solMoyen + 1.75, h.z + Math.cos(h.cap) * 0.3); const o = p.point(e.s + 9); f.target.position.set(o.x, p.sol(o.x, o.z), o.z); }
    // Végétation : on ne retrie que lorsque la vue a bougé.
    const cp = this.camera.position; let dc = Math.abs(h.cap - this.dernierCap); dc = Math.min(dc, 7 - dc);
    if (Math.hypot(cp.x - this.dernier.x, cp.z - this.dernier.z) > 2 || dc > 0.09) { this.dernier.copy(cp); this.dernierCap = h.cap; const v = this.camera.getWorldDirection(new Vector3()), l = Math.hypot(v.x, v.z); for (const o of this.semis) o.maj(cp.x, cp.z, v.x / l, v.z / l, this.r.portee); const n = this.r.herbe * this.r.pasHerbe * 0.5 - 6; this.herbe.maj(cp.x + (v.x / l) * n, cp.z + (v.z / l) * n); }
    // L'œil s'habitue à l'ombre des arbres.
    const but2 = this.ambiance.exposition * (1 + 0.75 * p.lire(p.foret, e.s + 4)); this.rendu.toneMappingExposure += (but2 - this.rendu.toneMappingExposure) * (dt > 0.03 || this.neuve ? 1 : 1 - Math.exp(-1.2 * d)); this.neuve = false; this.scene.environmentIntensity = this.ambiance.ciel * (1 + 0.5 * p.lire(p.foret, e.s));
    this.rendu.render(this.scene, this.camera);
    if (dt > 0) { this.ips += (1 / dt - this.ips) * 0.04; if (this.ips < 32) this.lent += dt; else this.lent = Math.max(0, this.lent - dt); if (this.lent > 3 && this.echelle > 0.55) { this.lent = 0; this.echelle -= 0.12; this.taille(); } }
  }
  private filmer(e: Etat, sol: number, d: number) {
    const p = this.parcours, a = e.allure, rec = 4.1 + 0.22 * a.vitesse, b = p.point(e.s - rec, -0.5 + this.ecart * 0.5), v = p.point(e.s + 5.5, 0.1);
    const solCam = p.sol(b.x, b.z), y = Math.max(solCam + 1.35, melanger(solCam, sol, 0.55) + 1.95 + 0.4 * doux(-0.05, -0.2, a.pente)), pos = new Vector3(b.x, y, b.z), cible = new Vector3(v.x, melanger(sol, p.sol(v.x, v.z), 0.55) + 1.02, v.z);
    if (this.neuf) { this.camPos.copy(pos); this.camVise.copy(cible); this.neuf = false; }
    this.camPos.lerp(pos, 1 - Math.exp(-6 * d)); this.camVise.lerp(cible, 1 - Math.exp(-4 * d));
    // Respiration de l'image : à peine perceptible, calée sur la foulée.
    const t = airs.uTemps.value, f = this.heros.foulee.phase * Math.PI * 2, k = a.course * 0.008; this.camera.position.set(this.camPos.x + 0.02 * Math.sin(t * 0.7), this.camPos.y + k * Math.sin(f * 2), this.camPos.z + 0.02 * Math.cos(t * 0.53)); this.camera.lookAt(this.camVise);
  }
  couper() { this.neuf = this.neuve = true; this.dernier.x = 1e9; this.autres.forEach((o, i) => (o.s = [24, 95][i])); }
  fermer() { this.scene.traverse(o => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() : []) x.dispose(); }); Object.values(this.textures).forEach((t: Texture) => t.dispose()); this.env?.dispose(); this.rendu.dispose(); }
}
const xz = (q: { x: number; z: number }): [number, number] => [q.x, q.z];

/** Rubans de balisage au vent et bornes de distance. */
function balisage(p: Parcours, t: Textures): Group {
  const g = new Group(), bois = new MeshStandardMaterial({ map: t.ecorce, color: '#d8c4a4', roughness: 0.95 }); bois.onBeforeCompile = avecBrume; bois.customProgramCacheKey = () => 'simple';
  const n = Math.floor(p.longueur / 32), piquets = new InstancedMesh(new CylinderGeometry(0.012, 0.015, 1.05, 6), bois, n), geo = new PlaneGeometry(0.34, 0.2, 8, 1); geo.translate(0.17, 0, 0);
  const tissu = new MeshStandardMaterial({ color: '#ff5a1f', roughness: 0.8, side: DoubleSide }); tissu.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTemps;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=sin(uTemps*7.+position.x*17.+instanceMatrix[3].x)*.12*position.x*2.;transformed.y-=position.x*position.x*.5;'); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', ''); }; tissu.customProgramCacheKey = () => 'ruban';
  const rubans = new InstancedMesh(geo, tissu, n), m = new Matrix4(), q = new Quaternion(), un = new Vector3(1, 1, 1), Y = new Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) { const a = p.point(12 + i * 32, (i % 2 ? 1 : -1) * 1.05), y = p.sol(a.x, a.z); m.compose(new Vector3(a.x, y + 0.48, a.z), q.setFromAxisAngle(new Vector3(1, 0, 0.4).normalize(), (hasard(i, 200) - 0.5) * 0.16), un); piquets.setMatrixAt(i, m); m.compose(new Vector3(a.x, y + 0.88, a.z), q.setFromAxisAngle(Y, a.cap + 0.6), un); rubans.setMatrixAt(i, m); }
  piquets.castShadow = rubans.castShadow = true; piquets.frustumCulled = rubans.frustumCulled = false; g.add(piquets, rubans);
  for (const [s, texte] of [[40, '7'], [560, '7,5'], [1010, '8']] as const) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d')!; x.fillStyle = '#f6efdc'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#e4572e'; x.fillRect(0, 126, 256, 34); x.fillStyle = '#22333b'; x.font = '700 104px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.fillText(texte, 104, 104); x.font = '600 44px "Barlow Condensed", sans-serif'; x.fillText('km', 212, 104);
    const im = new CanvasTexture(c); im.colorSpace = SRGBColorSpace; im.anisotropy = 4; const pan = new MeshStandardMaterial({ map: im, roughness: 0.8 }); pan.onBeforeCompile = avecBrume; pan.customProgramCacheKey = () => 'simple';
    const b = new Group(), po = new Mesh(new CylinderGeometry(0.035, 0.04, 1.3, 8), bois), pl = new Mesh(new BoxGeometry(0.52, 0.33, 0.025), pan), a = p.point(s, 1.35); po.position.y = 0.6; pl.position.set(0, 1.08, -0.045); po.castShadow = pl.castShadow = true; b.add(po, pl); b.position.set(a.x, p.sol(a.x, a.z), a.z); b.rotation.y = a.cap + 0.18; g.add(b);
  }
  return g;
}

/** Petite poussière soulevée à chaque appui. */
class Poussiere {
  readonly points: Points; private n = 90; private i = 0; private p = new Float32Array(this.n * 3); private v = new Float32Array(this.n * 3); private a = new Float32Array(this.n * 2).fill(9);
  constructor() {
    const g = new BufferGeometry(), at = (x: Float32Array, k: number) => { const b = new BufferAttribute(x, k); b.setUsage(DynamicDrawUsage); return b; }; g.setAttribute('position', at(this.p, 3)); g.setAttribute('aVie', at(this.a, 2));
    this.points = new Points(g, new ShaderMaterial({ uniforms: { ...lumiere, ...airs }, transparent: true, depthWrite: false, vertexShader: 'attribute vec2 aVie;varying float v;void main(){v=aVie.x;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=v<1.?(60.+260.*v)*aVie.y/-p.z:0.;}', fragmentShader: 'varying float v;uniform vec3 uLumiere,uHorizon;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,d)*(1.-v)*(1.-v)*.20*smoothstep(0.,.08,v);gl_FragColor=vec4(vec3(.62,.50,.36)*(uLumiere*.55+uHorizon*.5),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.points.frustumCulled = false; void Color;
  }
  souffler(x: number, y: number, z: number, vit: number) { for (let k = 0; k < Math.min(6, 1 + vit * 1.4); k++) { const i = this.i = (this.i + 1) % this.n; this.p.set([x + (Math.random() - 0.5) * 0.14, y + 0.03, z + (Math.random() - 0.5) * 0.14], i * 3); this.v.set([(Math.random() - 0.5) * 0.7, 0.25 + Math.random() * 0.5, (Math.random() - 0.5) * 0.7], i * 3); this.a.set([0, 0.5 + Math.random() * 0.8], i * 2); } }
  maj(d: number) { for (let i = 0; i < this.n; i++) { if (this.a[i * 2] > 1) continue; this.a[i * 2] += d * 1.25; for (let c = 0; c < 3; c++) { this.p[i * 3 + c] += this.v[i * 3 + c] * d; this.v[i * 3 + c] *= 1 - 2.4 * d; } } const g = this.points.geometry; g.getAttribute('position').needsUpdate = g.getAttribute('aVie').needsUpdate = true; }
}
