import { ACESFilmicToneMapping, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, DoubleSide, DynamicDrawUsage, Fog, Group, InstancedMesh, LineSegments, MathUtils, Matrix4, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Points, Quaternion, Scene, ShaderMaterial, SpotLight, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer, type Object3D, type Texture, type WebGLRenderTarget } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { constructions, objet, type Place } from './batiments';
import { doux, hasard, melanger } from './bruit';
import { airs, AMBIANCES, avecBrume, Ciel, type Ambiance } from './ciel';
import { Coureur, type Allures } from './coureur';
import type { Allure } from './foulee';
import { Parcours, type Troncon } from './parcours';
import { matiereSol, montagnes, repeter, ruban, terrain, Zone, type Memoire, type Textures } from './terrain';
import { foret, Herbe, lumiere, sousBois, type Plantation, type Semence, type Semis } from './vegetation';

export type Qualite = 'legere' | 'normale' | 'belle';
const REGLAGES: Record<Qualite, { pixel: number; ombre: number; herbe: number; large: number; portee: number; fin: boolean; peloton: number; foule: number }> = {
  legere: { pixel: 0.85, ombre: 1024, herbe: 72, large: 84, portee: 0.65, fin: false, peloton: 9, foule: 0.45 },
  normale: { pixel: 1.25, ombre: 2048, herbe: 112, large: 128, portee: 1, fin: true, peloton: 15, foule: 0.75 },
  belle: { pixel: 2, ombre: 4096, herbe: 150, large: 176, portee: 1.4, fin: true, peloton: 22, foule: 1 },
};
const TEXTURES = ['sol_sentier', 'sol_foret', 'sol_pre', 'sol_roche', 'branche', 'herbe', 'ecorce', 'peau', 'peau_f', 'yeux', 'cils', 'sourcils', 'sourcils_f', 'cheveux_short02', 'cheveux_short04', 'cheveux_ponytail01', 'cheveux_braid01', 'cheveux_bob01', 'cheveux_afro01', 'route', 'mur_pierre', 'enduit', 'planches', 'toit'], DONNEES = ['sol_sentier_n', 'sol_foret_n', 'sol_pre_n', 'sol_roche_n', 'chaussure'];
/** Un parcours à mettre en scène : le sentier, ses bornes, ses arches, ses villages, et la densité du peloton. */
export interface Lieu { troncons: Troncon[]; graine?: number; /** Parcours à taille réelle, qui revient au départ. */ boucle?: boolean; bornes: [number, string][]; depart?: number; arrivee?: number; ravitos: number[]; villages: [number, number][]; /** Part du peloton visible autour du coureur, 0 à 1. */ monde: (s: number) => number }
/** Le kilomètre d'essai : montée en forêt, alpage, crête, descente. */
export const KILOMETRE: Troncon[] = [
  { longueur: 90, pente: 0.05, milieu: 'foret', virages: 0.9 }, { longueur: 170, pente: 0.2, milieu: 'foret', virages: 1.3 }, { longueur: 70, pente: 0.1, milieu: 'foret', virages: 1 },
  { longueur: 190, pente: 0.07, milieu: 'alpage', virages: 1.1 }, { longueur: 90, pente: 0.24, milieu: 'alpage', virages: 0.9 }, { longueur: 140, pente: 0.02, milieu: 'crete', virages: 0.7 },
  { longueur: 200, pente: -0.17, milieu: 'alpage', virages: 1.3 }, { longueur: 90, pente: -0.08, milieu: 'foret', virages: 1 },
];
export const ESSAI: Lieu = { troncons: KILOMETRE, bornes: [[40, '7'], [560, '7,5'], [1010, '8']], ravitos: [], villages: [], monde: () => 0.35 };
/** Un lieu du parcours, prêt à montrer : le sol fin autour du sentier, ses arbres, ses pierres, son balisage. */
export interface Fenetre { s: number; zone?: Zone; p: Parcours; sol: Group; arbres: Semence[]; pierres: Semence[]; decor: Group; trait: Mesh | null }
/** Le vol d'un moment à l'autre : `u` va de 0 à 1, on change de lieu à `VOILE`, caché par un nuage. */
export interface Vol { u: number; s1: number; dist: number }
export const VOILE = 0.34;
/** `statique` : le coureur attend debout, sur la ligne ou après l'arrivée. */
export interface Etat { s: number; allure: Allure; statique?: boolean; joie?: number; /** -1 : on se fait doubler. 1 : on remonte. */ elan?: number }
interface Autre { c: Coureur; s: number; v: number; d: number; dVise: number; allure: Allure; la: boolean; attente: number; /** Rejoint l'écart k1 quand le héros arrive en sR, puis suit son allure. */ role?: { sR: number; k0: number; k1: number; s0: number; apres: number; marche: boolean; d: number } }
interface Fixe { c: Coureur; x: number; z: number; cap: number; s: number; joie: number; geste: 'debout' | 'plie' | 'photo'; objet?: Group; jetable: boolean }

const PEAUX = ['#e2ab86', '#8d5a3b', '#f0c3a0', '#dba27c', '#6e4630', '#c78f66'], TENUES = ['#3f8fb5', '#c8553d', '#d9a13a', '#4a6d8c', '#7a9a4c', '#e9e2d2', '#8a4f7d', '#2f6f6a', '#d56a8a', '#50606a'], CHEVEUX = ['#a8703a', '#1d1713', '#6b3d22', '#3a261a', '#c79a5a', '#7a4a2a'];
/** Quelqu'un tiré au sort, toujours le même pour un même numéro. */
export function quidam(k: number, dossard: boolean): Allures {
  const h = (i: number) => hasard(k, i, 400), de = <T,>(l: readonly T[], i: number) => l[Math.floor(h(i) * l.length)], femme = h(1) < 0.45;
  return { femme, peau: de(PEAUX, 2), tenue: TENUES[(k + Math.floor(h(3) * 3)) % TENUES.length], short: de(['#20262c', '#33405c', '#4b5a3a', '#5b5246', '#2c3b40'], 4), gilet: dossard && h(5) < 0.8 ? de(['#22333b', '#c23f2d', '#1f5560', '#4a4f55', '#d8d2c2', '#5a3d6b'], 6) : '', accent: de(['#f0c93a', '#f4efe2', '#e8543a', '#7fc4c9'], 7), chaussures: de(['#e8543a', '#3aa29a', '#f2b632', '#777777', '#4c6fb0'], 8), cheveux: h(13) < 0.12 && !dossard ? '#b9b4ac' : de(CHEVEUX, 9), coiffure: femme ? de(['ponytail01', 'braid01', 'bob01', 'ponytail01'] as const, 10) : de(['short02', 'short04', 'short02', 'afro01'] as const, 10), casquette: h(11) < 0.3 && (femme || h(12) < 0.8), chaussettes: de(['#e9e7e1', '#2b3238', '#e9e7e1', '#d9a13a'], 14) };
}

export class Monde {
  readonly rendu: WebGLRenderer; readonly scene = new Scene(); readonly camera = new PerspectiveCamera(48, 1, 0.12, 16000);
  readonly parcours: Parcours; ambiance: Ambiance = AMBIANCES.soir; heros!: Coureur; ips = 60;
  private ciel = new Ciel(); private soleil = new DirectionalLight(); private frontale = new SpotLight('#eaf2ff', 0, 70, 0.62, 1, 1.25);
  fenetre: Fenetre | null = null; /** Vol en cours entre deux moments. */ vol: Vol | null = null; private terre!: MeshStandardMaterial; private piste: MeshStandardMaterial | null = null; private arbres!: Plantation; private pierres!: Plantation; private memoire: Memoire = new Map();
  private env: WebGLRenderTarget | null = null; private semis: Semis[] = []; private herbes: Herbe[] = []; private autres: Autre[] = []; private fixes: Fixe[] = []; private tirage = 0;
  private poussiere!: Poussiere; private pluie: LineSegments | null = null; private pivot = new Vector3(); private recul = new Vector3(); private vise = new Vector3(); private neuf = true; private neuve = true; private dernier = new Vector3(1e9, 0, 0); private dernierCap = 9; private ecart = 0; private modeles: Record<string, Object3D> = {}; private textures: Textures = {}; private echelle = 1; private lent = 0; private r; private haut = 0; private decal = 0; /** Part de l'écran prise en bas par un panneau : l'image remonte d'autant. */ marge = 0;
  /** Caméra : angle autour du coureur, plongée, éloignement. `but` : ce que demande le joueur. */
  private vue = { a: 0, p: 0, z: 1 }; private but = { a: 0, p: 0, z: 1 }; private repos = 9; private derriere = false; tenue = false;
  constructor(canvas: HTMLCanvasElement, private qualite: Qualite, readonly lieu: Lieu = ESSAI) {
    this.r = REGLAGES[qualite]; this.parcours = new Parcours(lieu.troncons, lieu.graine, lieu.boucle);
    const r = this.rendu = new WebGLRenderer({ canvas, antialias: qualite !== 'legere', powerPreference: 'high-performance' });
    r.toneMapping = ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
    this.scene.fog = new Fog('#fff', 1, 2); this.taille();
  }
  taille() { const c = this.rendu.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; this.rendu.setPixelRatio(Math.min(devicePixelRatio, this.r.pixel) * this.echelle); this.rendu.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  /** `depart` : l'endroit du parcours à montrer en premier. */
  async charger(look: Allures, avance: (part: number, quoi: string) => void, depart = this.lieu.depart ?? 3): Promise<void> {
    const base = './3d/', tl = new TextureLoader(), gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), g = look.femme ? 'female' : 'male', noms = [g, 'male_loin', 'female_loin', 'rochers', 'fougeres'], total = TEXTURES.length + DONNEES.length + noms.length; let n = 0;
    const un = <T>(p: Promise<T>) => p.then(v => { avance(0.5 * (++n / total), 'Chargement des images'); return v; });
    await Promise.all([...[...TEXTURES, ...DONNEES].map(async k => { this.textures[k] = repeter(await un(tl.loadAsync(`${base}${k}.webp`)), TEXTURES.includes(k), this.qualite === 'legere' ? 2 : 8); }), ...noms.map(async k => { this.modeles[k] = (await un(gl.loadAsync(`${base}${k}.glb`))).scene; })]);
    const souffler = (part: number, quoi: string) => { avance(part, quoi); return new Promise<void>(ok => setTimeout(ok, 0)); }, t = this.textures, p = this.parcours, l = this.lieu, R = this.r;
    await souffler(0.52, 'On trace le sentier');
    this.terre = matiereSol(t, R.fin); const vite = tranche(30); await souffler(0.56, 'On soulève les montagnes'); this.scene.add(montagnes(p, t), this.ciel.dome);
    const c = constructions(p, t, l, R.foule); this.scene.add(c.groupe); await souffler(0.6, 'On plante la forêt');
    this.arbres = await foret(p, t, this.rendu, R.portee, vite); this.pierres = sousBois(this.modeles.rochers, this.modeles.fougeres, R.portee, p.boucle); this.semis = [...this.arbres.semis, ...this.pierres.semis];
    const dense = new Herbe(p, t, R.herbe, 0.27, 1, [0, 0]); this.herbes = [dense, new Herbe(p, t, R.large, 0.62, 1.9, [dense.rayon * 0.5, dense.rayon * 0.95])];
    this.scene.add(this.arbres.groupe, this.pierres.groupe, ...this.herbes.map(h => h.mesh)); this.poussiere = new Poussiere(); this.scene.add(this.poussiere.points);
    await souffler(0.68, 'On trace le sentier'); let k = 0; this.installer(await this.preparer(depart, () => (++k % 90 ? vite() : souffler(0.68 + 0.2 * Math.min(1, k / 900), 'On trace le sentier'))));
    const s = this.soleil; s.castShadow = true; s.shadow.mapSize.set(R.ombre, R.ombre); Object.assign(s.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 280 }); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.035; s.shadow.radius = 2.2; this.scene.add(s, s.target, this.frontale, this.frontale.target);
    this.heros = new Coureur(this.modeles[g], t, look); this.heros.pres.value = 1; this.scene.add(this.heros.racine); this.heros.foulee.sol = (x, z) => p.poser(x, z);
    this.heros.foulee.surAppui = cote => { if (airs.uPluie.value > 0.5) return; const r = this.heros.foulee.racine, c = Math.cos(r.rotation.y), si = Math.sin(r.rotation.y), x = r.position.x + cote * 0.06 * c + 0.25 * si, z = r.position.z - cote * 0.06 * si + 0.25 * c; if (p.lire(p.village, p.proche(x, z).s) < 0.4) this.poussiere.souffler(x, p.poser(x, z), z, this.vitesse); };
    await souffler(0.9, 'On installe le public');
    this.public_(c.public_); for (let i = 0; i < R.peloton; i++) this.autres.push(this.coureurAuHasard()); await souffler(0.93, 'On règle la lumière');
    this.regler(this.ambiance); this.repartir(depart); await souffler(0.96, 'Dernier lacet');
    // Première image complète pendant le chargement : rien ne se prépare plus sous les yeux du joueur.
    const e: Etat = { s: depart, allure: { course: 1, vitesse: 3, pente: 0.05, fatigue: 0, mains: 0 } }; this.image(e, 0.016); await this.rendu.compileAsync(this.scene, this.camera).catch(() => {}); this.chauffer(); this.image(e, 0.016); this.couper(depart); avance(1, 'Prêt');
  }
  /** Construit un lieu sans rien montrer. `souffler` rend la main régulièrement : le jeu continue pendant ce temps. */
  async preparer(s: number, souffler: () => Promise<void>): Promise<Fenetre> {
    const p = Object.create(this.parcours) as Parcours; p.surface = null; const zone = p.boucle ? new Zone(p, Math.max(0, s - 60), Math.min(p.longueur, s + 200)) : undefined;
    const sol = await terrain(p, this.terre, souffler, zone, this.memoire), arbres = await this.arbres.semer(p, zone, souffler), pierres = await this.pierres.semer(p, zone, souffler); await souffler();
    const decor = balisage(p, this.textures, this.lieu, zone); await souffler(); return { s, zone, p, sol, arbres, pierres, decor, trait: zone ? await ruban(p, this.piste ??= piste(this.textures), zone, souffler) : null };
  }
  /** Montre un lieu à la place du précédent. */
  installer(f: Fenetre) {
    const a = this.fenetre; if (a) { for (const o of [a.sol, a.decor, a.trait]) { if (!o) continue; this.scene.remove(o); o.traverse(x => { const m = x as Mesh; m.geometry?.dispose(); (m as InstancedMesh).isInstancedMesh && (m as InstancedMesh).dispose(); if (o === a.decor && m.material) { const q = m.material as MeshStandardMaterial; q.map?.isTexture && q.map !== this.textures.ecorce && q.map.dispose(); q.dispose(); } }); } }
    for (const u of this.fixes) if (u.jetable) { this.scene.remove(u.c.racine); if (u.objet) this.scene.remove(u.objet); } this.fixes = this.fixes.filter(u => !u.jetable); if (this.tronc) { this.scene.remove(this.tronc.o); this.tronc = null; }
    this.fenetre = f; this.parcours.surface = f.p.surface; this.scene.add(f.sol, f.decor); if (f.trait) this.scene.add(f.trait);
    this.arbres.installer(f.arbres, this.parcours, f.zone); this.pierres.installer(f.pierres, this.parcours, f.zone); for (const h of this.herbes) h.deplacer(this.parcours); this.dernier.x = 1e9;
  }
  /** Dessine une fois tous les personnages et objets, ombres comprises : sinon la carte graphique les prépare en pleine course et l'image se bloque. */
  private chauffer() {
    const objets = (['tronc', 'table', 'pancarte'] as const).map(k => objet(k, this.textures)), tous = [...this.autres.map(o => o.c), ...this.fixes.map(u => u.c), this.heros], avant: [Object3D, boolean, boolean][] = [], garde = (o: Object3D) => { avant.push([o, o.frustumCulled, o.castShadow]); o.frustumCulled = false; };
    const vus = tous.map(c => [c.racine.visible, c.fondu.value] as const); this.scene.add(...objets);
    for (const c of tous) { c.racine.visible = true; c.fondu.value = 1; c.racine.traverse(garde); c.ombrer(true); } for (const o of objets) o.traverse(garde);
    this.rendu.render(this.scene, this.camera);
    for (const [o, f, c] of avant) { o.frustumCulled = f; o.castShadow = c; } tous.forEach((c, i) => { [c.racine.visible, c.fondu.value] = vus[i]; }); this.scene.remove(...objets);
  }
  private vitesse = 3;
  private creer(l: Allures) { const c = new Coureur(this.modeles[l.femme ? 'female_loin' : 'male_loin'], this.textures, l); c.foulee.sol = (x, z) => this.parcours.poser(x, z); c.fondu.value = 0; c.racine.visible = false; this.scene.add(c.racine); return c; }
  private coureurAuHasard(): Autre { const k = ++this.tirage; return { c: this.creer(quidam(k * 7 + 3, true)), s: 0, v: 1, d: 0.4, dVise: 0.4, la: false, attente: 0, allure: { course: 1, vitesse: 3, pente: 0, fatigue: 0.2 + 0.5 * hasard(k, 500), mains: 0 } }; }
  private public_(l: Place[]) { l.forEach((q, i) => { const c = this.creer(quidam(i * 11 + 900, false)); if (q.age < 0.16) this.enfant(c); this.fixes.push({ c, ...q, geste: 'debout', jetable: false }); }); }
  private enfant(c: Coureur) { c.foulee.racine.scale.setScalar(0.66); const t = c.racine.getObjectByName('head'); t?.scale.setScalar(1.22); }
  /** Place le peloton autour du coureur, par exemple au départ ou après une coupe. */
  private repartir(s: number) {
    const depart = this.lieu.depart, ligne = depart !== undefined && Math.abs(s - depart) < 6, rangs = [[0.1, -1.05], [0.05, 1.1], [1.1, -0.45], [1.2, 0.7], [1, -1.7], [1.15, 1.9], [2.2, 0.15], [2.3, -1.1], [2.25, 1.3], [0.2, -2.15], [-0.1, 2.25], [2.4, -2.2], [2.35, 2.4], [3.2, -0.5], [3.3, 0.75], [-1.3, -2.3], [-1.5, 2.6], [3.25, -1.75], [3.3, 1.9], [-2.6, -2.7], [-2.8, 2.8], [1.4, 2.9]]; this.autres = this.autres.filter(o => { if (o.role) { this.scene.remove(o.c.racine); return false; } return true; });
    // Au départ, le coureur du joueur est au milieu des rangs, et personne ne se tient entre lui et la caméra.
    this.autres.forEach((o, i) => { const k = hasard(++this.tirage, 501); o.la = ligne || i < this.lieu.monde(s) * this.autres.length; o.s = ligne ? s + rangs[i % 22][0] + 0.2 * k : s - 28 + 120 * ((i + k) / Math.max(1, this.lieu.monde(s) * this.autres.length)); o.dVise = o.d = ligne ? rangs[i % 22][1] : this.cote(s); o.v = this.allant(0); o.c.fondu.value = o.la ? 1 : 0; o.attente = 3 * k; if (!ligne && o.s - s < 2.5 && o.s - s > -9) o.s += 12.5; });
  }
  private cote(s: number) { const v = this.parcours.lire(this.parcours.village, s), k = Math.random(); return (Math.random() < 0.5 ? -1 : 1) * (0.28 + 0.2 * k + v * 1.5 * k); }
  private allant(elan: number) { return 1 + (Math.random() < 0.5 - 0.3 * elan ? 1 : -1) * (0.03 + 0.13 * Math.random()); }

  regler(a: Ambiance, pluie = 0, vent = 1) {
    this.ambiance = a; airs.uPluie.value = pluie; airs.uVent.value = vent; const s = this.soleil; this.ciel.regler(a, this.rendu); s.color.set(a.soleil); s.intensity = a.force; this.rendu.toneMappingExposure = a.exposition; lumiere.uLumiere.value.set(a.soleil).multiplyScalar(a.force * 0.32);
    const sc = new Scene(), pm = new PMREMGenerator(this.rendu); sc.add(this.ciel.dome); this.env?.dispose(); this.env = pm.fromScene(sc, 0.02, 0.1, 100); pm.dispose(); this.scene.add(this.ciel.dome); this.scene.environment = this.env.texture; this.scene.environmentIntensity = a.ciel;
    this.frontale.intensity = a.frontale ? 75 : 0; this.frontale.visible = a.frontale; this.dernier.x = 1e9;
    if (pluie && !this.pluie) { this.pluie = averse(); this.scene.add(this.pluie); } if (this.pluie) this.pluie.visible = pluie > 0;
  }

  // --- Caméra du joueur
  /** Tourne autour du coureur (déplacement de la souris, en pixels). */
  tourner(dx: number, dy: number) { this.repos = 0; this.but.a -= dx * 0.0062; this.but.p = MathUtils.clamp(this.but.p + dy * 0.004, -0.5, 1.05); }
  zoomer(k: number) { this.repos = 0; this.but.z = MathUtils.clamp(this.but.z * k, 0.55, 2.3); }
  recentrer() { this.repos = 99; }
  /** Coup d'œil par-dessus l'épaule, tant que la touche est tenue. */
  regarderDerriere(oui: boolean) { this.derriere = oui; if (!oui) this.repos = 99; }
  get libre() { return Math.abs(this.vue.a) > 0.15 || Math.abs(this.vue.p) > 0.15; }

  /** Une image. `dt` : temps réel ; `ralenti` : part de ce temps que vit la scène (0 = figée). */
  image(e: Etat, dt: number, ralenti = 1) {
    const p = this.parcours, a = e.allure, d = Math.min(dt, 0.1), m = d * ralenti; airs.uTemps.value += d * (0.35 + 0.65 * ralenti); this.vitesse = a.vitesse;
    this.peloton(e, m, d);
    const h = p.point(e.s, this.ecart), sol = p.poser(h.x, h.z), solMoyen = (p.poser(...xz(p.point(e.s - 0.4, this.ecart))) + sol + p.poser(...xz(p.point(e.s + 0.4, this.ecart)))) / 3;
    this.heros.placer(h.x, solMoyen, h.z, p.point(e.s + 0.6).cap); if (e.statique) this.heros.debout(d, e.joie ?? 0, 0); else this.heros.avancer(m, a);
    this.fixes = this.fixes.filter(u => {
      const ex = h.x - u.x, ez = h.z - u.z, dist = Math.hypot(ex, ez), but = dist < 85 ? 1 : 0; if (u.jetable && e.s - u.s > 60) { this.scene.remove(u.c.racine); if (u.objet) this.scene.remove(u.objet); return false; }
      u.c.fondu.value = MathUtils.clamp(u.c.fondu.value + (but ? 1 : -1) * d * 1.4, 0, 1); const vu = u.c.fondu.value > 0; u.c.racine.visible = vu; if (!vu) return true; u.c.ombrer(dist < 26);
      u.c.placer(u.x, p.poser(u.x, u.z), u.z, u.cap); let r = Math.atan2(ex, ez) - u.cap; r -= Math.round(r / (2 * Math.PI)) * 2 * Math.PI;
      if (u.geste === 'plie') u.c.plie(d); else u.c.debout(d, u.geste === 'photo' ? 0 : u.joie * doux(42, 20, dist), MathUtils.clamp(r, -1.1, 1.1)); return true;
    });
    this.filmer(e, h, solMoyen, d, dt === 0); const haut = this.vol ? this.survoler(this.vol) : 0; this.poussiere.maj(m); if (this.pluie?.visible) this.pluie.position.copy(this.camera.position);
    // Lumière : la zone d'ombre suit le regard, calée sur ses propres pixels pour que rien ne tremble.
    const v = this.camera.getWorldDirection(new Vector3()), l = Math.hypot(v.x, v.z) || 1, vx = v.x / l, vz = v.z / l, S = airs.uSoleil.value, dr = new Vector3().crossVectors(new Vector3(0, 1, 0), S).normalize(), up = new Vector3().crossVectors(S, dr), g = 68 / this.r.ombre, c = this.soleil.target.position.set(h.x + vx * 13, solMoyen, h.z + vz * 13), u0 = c.dot(dr), u1 = c.dot(up); c.addScaledVector(dr, Math.round(u0 / g) * g - u0).addScaledVector(up, Math.round(u1 / g) * g - u1); this.soleil.position.copy(c).addScaledVector(S, 150);
    if (this.ambiance.frontale) { const f = this.frontale; f.position.set(h.x + Math.sin(h.cap) * 0.3, solMoyen + 1.75, h.z + Math.cos(h.cap) * 0.3); const o = p.point(e.s + 9); f.target.position.set(o.x, p.poser(o.x, o.z), o.z); }
    // Végétation : on ne retrie que lorsque la vue a bougé.
    const cp = this.camera.position, cap = Math.atan2(vx, vz); let dc = Math.abs(cap - this.dernierCap); dc = Math.min(dc, Math.PI * 2 - dc); const saut = this.dernier.x > 1e8;
    if (Math.hypot(cp.x - this.dernier.x, cp.z - this.dernier.z) > 1.5 || dc > 0.12) { this.dernier.copy(cp); this.dernierCap = cap; for (const o of this.semis) o.maj(cp.x, cp.z, vx, vz); }
    for (const o of this.herbes) o.maj(h.x, h.z, saut ? 1e9 : 700);
    // L'œil s'habitue à l'ombre des arbres.
    const but2 = this.ambiance.exposition * (1 + 0.75 * p.lire(p.foret, e.s + 4) * (1 - haut)); this.rendu.toneMappingExposure += (but2 - this.rendu.toneMappingExposure) * (this.neuve ? 1 : 1 - Math.exp(-1.2 * d)); this.neuve = false; this.scene.environmentIntensity = this.ambiance.ciel * (1 + 0.5 * p.lire(p.foret, e.s));
    // Changer la définition efface l'écran : toujours juste avant de dessiner, jamais après. Une image isolée (onglet caché, chargement) ne compte pas.
    if (dt > 0 && dt < 0.25) { this.ips += (1 / dt - this.ips) * 0.04; if (this.ips < 32) this.lent += dt; else this.lent = Math.max(0, this.lent - dt); if (this.lent > 3 && this.echelle > 0.55) { this.lent = 0; this.echelle -= 0.12; this.taille(); } }
    this.rendu.render(this.scene, this.camera);
  }

  /** Les autres coureurs : ils doublent, se font doubler, se rabattent, et n'apparaissent jamais d'un coup. */
  private peloton(e: Etat, m: number, d: number) {
    const p = this.parcours, a = e.allure, place = p.lire(p.village, e.s), but = this.lieu.monde(e.s) * this.r.peloton; let la = 0, vise = 0, passe = this.autres.some(o => o.la && !o.role && o.v > 1 && o.s - e.s < -0.7 && o.s - e.s > -7);
    for (const o of this.autres) if (o.la) la++;
    for (const o of this.autres) {
      let k = o.s - e.s; const c = o.c;
      if (!o.la) {
        c.fondu.value = 0; c.racine.visible = false; o.attente -= m; if (o.attente > 0 || la >= but || e.statique) continue; const arriere = Math.random() < 0.4 - 0.25 * (e.elan ?? 0); o.v = arriere ? 1.05 + 0.13 * Math.random() : 0.84 + 0.12 * Math.random();
        o.s = e.s + (arriere ? -46 : 100 + 25 * Math.random()); if (o.s < 2 || o.s > p.longueur - 6) { o.attente = 2; continue; } o.la = true; la++; o.d = o.dVise = this.cote(o.s); k = o.s - e.s;
      }
      const pe = (p.lire(p.h, o.s + 2) - p.lire(p.h, o.s - 2)) / 4, mou = o.role?.marche, marche = mou || pe > 0.165, l = o.allure; l.pente += (pe - l.pente) * Math.min(1, m * 2); l.course += ((marche ? 0 : 1) - l.course) * Math.min(1, m * 1.5); l.mains += ((pe > 0.18 || mou ? 1 : 0) - l.mains) * Math.min(1, m * 1.5);
      let vit = Math.max(marche ? 0.7 : 1.5, a.vitesse * o.v * (l.course > a.course + 0.3 ? 1.1 : 1)); const r = o.role;
      if (r) { const q = MathUtils.clamp((e.s - r.s0) / Math.max(1, r.sR - r.s0), 0, 1), kv = melanger(r.k0, r.k1, q), au = q < 1 ? 1 : 0; vit = au ? Math.max(0, a.vitesse + (r.k1 - r.k0) / Math.max(1, r.sR - r.s0) * a.vitesse + (kv - k) * 0.8) : a.vitesse * r.apres; o.dVise = r.d; if (e.s > r.sR + 45) { o.role = undefined; o.v = r.apres; } }
      else for (const q of this.autres) if (q !== o && q.la) { const w = q.s - o.s; if (w > 0 && w < 1.5 && Math.abs(q.d - o.d) < 0.45) { vit = Math.min(vit, q.allure.vitesse * (w < 0.9 ? 0.8 : 0.98)); if (place > 0.5) o.dVise = q.d + (q.d > 0 ? -0.9 : 0.9); } }
      // Le couloir entre la caméra et le coureur reste libre : on y passe vite, un seul à la fois, et sur le côté.
      if (!r && !e.statique && k < -0.7 && k > -9) { if (o.v > 1) { if (k < -7) { if (passe) vit = Math.min(vit, a.vitesse); else passe = true; } else { vit *= 1.22; o.dVise = this.ecart + (place > 0.5 ? 1.5 : 0.95); } } else { vit *= 0.72; o.dVise = this.ecart + (place > 0.5 ? 1.9 : 1.05); } }
      // Au contact du héros : chacun son côté.
      if (!e.statique && k > -3.2 && k < 5.5) { const co = o.d + 0.01 >= this.ecart ? 1 : -1; if (!r && k > -0.7 && k < 3) o.dVise = place > 0.5 ? this.ecart + co * 0.95 : co * 0.62; if (Math.abs(o.d) < 0.9) vise = -co * 0.4; if (k > 0 && k < 1 && Math.abs(o.d - this.ecart) < 0.5) vit = Math.max(vit, a.vitesse * 1.02); }
      if (this.tronc && this.tronc.s - o.s < 6 && this.tronc.s - o.s > -1) o.dVise = -1.7; else if (o.dVise === -1.7) o.dVise = -0.4;
      if (e.statique && !(e.joie)) { l.vitesse = 0; c.debout(d, 0, 0.5 * Math.sin(o.s * 3)); } else { l.vitesse += (vit - l.vitesse) * Math.min(1, m * 3); o.s += l.vitesse * m; }
      o.d += MathUtils.clamp(o.dVise - o.d, -0.55, 0.55) * Math.min(1, m * 1.6); k = o.s - e.s;
      const f = Math.min(doux(118, 92, k), doux(-46, -36, k)); c.fondu.value = Math.min(f, c.fondu.value + d * 1.4); if (k > 128 || k < -47 || o.s > p.longueur - 4) { if (o.role) o.role = undefined; o.la = false; o.attente = 1 + 5 * Math.random(); continue; }
      c.racine.visible = c.fondu.value > 0; c.ombrer(Math.abs(k) < 30); const q = p.point(o.s, o.d); c.placer(q.x, p.poser(q.x, q.z), q.z, q.cap + MathUtils.clamp((o.dVise - o.d) * 0.25, -0.15, 0.15)); if (!(e.statique && !e.joie)) c.avancer(m, l);
    }
    // Un tronc en travers : on passe par le bout.
    const t = this.tronc; if (t) { const k = t.s - e.s; if (k < 5 && k > -1.2) vise = -1.75; if (k < -60) { this.scene.remove(t.o); this.tronc = null; } }
    this.ecart += (vise - this.ecart) * (1 - Math.exp(-1.5 * m));
  }

  /** Met en scène une rencontre du jeu, à la distance sR. Celles qui n'ont pas d'image restent racontées par le texte. */
  jouer(id: string, sR: number, s: number) {
    const p = this.parcours, base = (k: number, o: Partial<Allures> = {}): Allures => ({ ...quidam(k, true), ...o });
    const court = (l: Allures, k0: number, k1: number, d: number, apres: number, marche = false) => { const o = this.coureurAuHasard(); this.scene.remove(o.c.racine); o.c = this.creer(l); Object.assign(o, { la: true, s: s + (sR - s < 1 ? k1 : k0), d, dVise: d, v: apres, role: { sR, k0, k1, s0: s, apres, marche, d } }); this.autres.push(o); };
    const fixe = (l: Allures, ds: number, d: number, o: { geste?: Fixe['geste']; joie?: number; petit?: boolean; objet?: Group } = {}) => { const q = p.point(sR + ds, d), c = this.creer(l); if (o.petit) this.enfant(c); const cap = q.cap - Math.sign(d) * (Math.PI / 2 + 0.5); if (o.objet) { o.objet.position.set(q.x, p.poser(q.x, q.z), q.z); o.objet.rotation.y = cap; this.scene.add(o.objet); } this.fixes.push({ c, x: q.x, z: q.z, cap, s: sR, joie: o.joie ?? 0, geste: o.geste ?? 'debout', objet: o.objet, jetable: true }); };
    const v = p.lire(p.village, sR) > 0.5 ? 2.6 : 0, civil = { gilet: '' };
    if (id === 'enfants') for (let i = 0; i < 6; i++) fixe(base(60 + i * 5, { ...civil, tenue: TENUES[(i * 3) % 10] }), 1.5 + i * 0.75, 1.35 + v, { joie: 0.75, petit: true });
    if (id === 'cloche') fixe(base(31, { ...civil, femme: false, coiffure: 'short02', cheveux: '#c9c5bd', tenue: '#8a4f3d', casquette: true, accent: '#4b4f45' }), 4.5, -1.7, { joie: 1 });
    if (id === 'photographe') fixe(base(32, { femme: false, coiffure: 'short04', tenue: '#30363a', gilet: '#6b6a55' }), 5.5, 1.5, { geste: 'plie' });
    if (id === 'blesse') fixe(base(33, { femme: false, coiffure: 'short02', tenue: '#d9a13a' }), 3.6, 1.05, { geste: 'plie' });
    if (id === 'ines') fixe(base(34, { femme: true, coiffure: 'braid01', peau: '#dba27c', cheveux: '#2a1c14', tenue: '#d6508b', ...civil, casquette: false }), 4.5, -1.7 - v * 0.7, { joie: 0.9, objet: objet('pancarte', this.textures) });
    if (id === 'verre') { fixe(base(35, { femme: true, coiffure: 'bob01', cheveux: '#d5d1c9', tenue: '#8a6fb0', ...civil, casquette: false }), 4, 2.75, { joie: 0.2 }); const q = p.point(sR + 4, 1.95), o = objet('table', this.textures); o.position.set(q.x, p.poser(q.x, q.z), q.z); o.rotation.y = q.cap - Math.PI / 2; this.fixes.at(-1)!.objet = o; this.scene.add(o); }
    if (id === 'arbre') { const q = p.point(sR + 5.5), o = objet('tronc', this.textures); o.position.set(q.x, p.poser(q.x, q.z), q.z); o.rotation.y = q.cap + 0.18; this.scene.add(o); this.tronc = { s: sR + 5.5, o }; }
    if (id === 'rival') court(base(41, { femme: false, coiffure: 'afro01', tenue: '#7a9a4c', gilet: '#22333b', chaussettes: '#f7c81e', casquette: false }), -9, 1.6, 0.6, 1.22);
    if (id === 'ananas') court(base(41, { femme: false, coiffure: 'afro01', tenue: '#7a9a4c', gilet: '#22333b', chaussettes: '#f7c81e', casquette: false }), 15, 2.4, 0.6, 0.55, true);
    if (id === 'compagnon') court(base(42, { femme: true, coiffure: 'ponytail01', tenue: '#3f8fb5', casquette: false }), -7, 0.35, 0.72, 1);
    if (id === 'soif') court(base(43, { femme: true, coiffure: 'braid01', tenue: '#e9e2d2', casquette: false }), 12, 1.5, 0.62, 0.82, true);
    if (id === 'debutant') court(base(44, { femme: false, coiffure: 'short04', tenue: '#e9e2d2', short: '#c23f2d', gilet: '', casquette: false }), 10, 1.1, 0.7, 0.85);
    if (id === 'batonscoup') court(base(45), 9, 1.9, 0.12, 0.92);
    if (id === 'train') for (let i = 0; i < 5; i++) court(base(50 + i * 3), 12 + i * 1.5, 2.6 + i * 1.5, 0.05 + 0.04 * i, 1.02);
  }
  private tronc: { s: number; o: Group } | null = null;
  private filmer(e: Etat, h: { x: number; z: number; cap: number }, sol: number, d: number, fige: boolean) {
    const p = this.parcours, a = e.allure, vit = e.statique ? 0 : a.vitesse, rec = 4.1 + 0.22 * vit, b = p.point(e.s - rec, -0.5 + this.ecart * 0.5), v = p.point(e.s + 5.5, 0.1), lisse = (r: number) => (this.neuf ? 1 : 1 - Math.exp(-r * d));
    // Vue de base : derrière lui, dans la trace du sentier. Tout est exprimé autour du coureur, puis tourné selon la souris.
    const solCam = p.poser(b.x, b.z), y = Math.max(solCam + 1.35, melanger(solCam, sol, 0.55) + 1.95 + 0.4 * doux(-0.05, -0.2, a.pente)), piv = new Vector3(h.x, sol + 1.15, h.z);
    this.pivot.lerp(piv, lisse(14)); this.recul.lerp(new Vector3(b.x, y, b.z).sub(piv), lisse(5)); this.vise.lerp(new Vector3(v.x, melanger(sol, p.poser(v.x, v.z), 0.55) + 1.02, v.z).sub(piv), lisse(4)); this.neuf = false;
    // La caméra revient d'elle-même derrière lui quelques secondes après qu'on l'a lâchée.
    if (e.joie && !this.tenue && this.repos > 4) { this.but.a += (2.65 - this.but.a) * (1 - Math.exp(-0.9 * d)); this.but.z += (1.05 - this.but.z) * (1 - Math.exp(-0.9 * d)); } else if (!this.tenue && !fige) this.repos += d; const B = this.but, V = this.vue; if (this.repos > 5 && !this.derriere && !e.joie) { const k = 1 - Math.exp(-1.6 * d); B.a -= Math.round(B.a / (2 * Math.PI)) * 2 * Math.PI * (this.repos > 5 && Math.abs(B.a) > Math.PI ? 1 : 0); if (Math.abs(V.a - B.a) > Math.PI) V.a -= Math.round((V.a - B.a) / (2 * Math.PI)) * 2 * Math.PI; B.a -= B.a * k; B.p -= B.p * k; if (this.repos > 90) { B.z += (1 - B.z) * k; if (Math.abs(B.a) + Math.abs(B.p) < 0.02) this.repos = 9; } }
    const but = this.derriere ? { a: Math.PI * 0.93, p: 0.02, z: B.z } : B, k = 1 - Math.exp(-(this.derriere ? 5 : 11) * Math.max(d, 0.001)); V.a += (but.a - V.a) * k; V.p += (but.p - V.p) * k; V.z += (but.z - V.z) * k;
    const c = Math.cos(V.a), s = Math.sin(V.a), t = (w: Vector3) => new Vector3(w.x * c + w.z * s, w.y, -w.x * s + w.z * c), R = t(this.recul), plat = Math.hypot(R.x, R.z), el = MathUtils.clamp(Math.atan2(R.y, plat) + V.p, -0.35, 1.35), dist = R.length() * V.z, u = 1 / (plat || 1), pos = new Vector3(R.x * u * Math.cos(el) * dist, Math.sin(el) * dist, R.z * u * Math.cos(el) * dist).add(this.pivot);
    // Jamais sous l'herbe ni dans le talus : on garde de l'air sous l'objectif et entre lui et le coureur.
    let mini = -1e9; for (const [q, w] of [[0, 1], [0.3, 0.75], [0.6, 0.45]]) { const x = pos.x + (this.pivot.x - pos.x) * q, z = pos.z + (this.pivot.z - pos.z) * q, g = p.poser(x, z) + 0.75 * w; mini = Math.max(mini, q ? this.pivot.y + (g - this.pivot.y) / (1 - q) : g); }
    const manque = Math.max(0, mini - pos.y); this.haut = manque > this.haut || this.neuve ? manque : this.haut + (manque - this.haut) * (1 - Math.exp(-3 * d)); pos.y += this.haut;
    // Respiration de l'image : à peine perceptible, calée sur la foulée.
    const T = airs.uTemps.value, f = this.heros.foulee.phase * Math.PI * 2, r = e.statique ? 0 : a.course * 0.008, proche = doux(0.1, 0.9, Math.max(Math.abs(V.p), Math.abs(Math.sin(V.a / 2)) * 0.6)), cible = t(this.vise).multiplyScalar(1 - 0.75 * proche).add(this.pivot);
    this.decal += (this.marge * 0.42 - this.decal) * (1 - Math.exp(-3 * d)); if (this.decal > 0.002) { const W = this.rendu.domElement.width, H = this.rendu.domElement.height; this.camera.setViewOffset(W, H, 0, this.decal * H, W, H); } else if (this.camera.view?.enabled) this.camera.clearViewOffset();
    this.camera.position.set(pos.x + 0.02 * Math.sin(T * 0.7), pos.y + r * Math.sin(f * 2), pos.z + 0.02 * Math.cos(T * 0.53)); this.camera.lookAt(cible);
  }
  /** Vol d'un moment à l'autre : on décolle, un nuage passe, on file au-dessus du sentier, puis on se repose derrière le coureur. */
  private survoler(v: Vol) {
    const p = this.parcours, C = this.camera, dir = C.getWorldDirection(new Vector3()), l = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / l, dz = dir.z / l, vers = C.position.clone().addScaledVector(dir, 12);
    if (v.u < VOILE) { const k = doux(0, 1, v.u / VOILE) ** 1.6; C.position.x -= dx * 34 * k; C.position.z -= dz * 34 * k; C.position.y += 50 * k; vers.x += dx * 130 * k; vers.z += dz * 130 * k; vers.y += 14 * k; C.lookAt(vers); return 1; }
    const q = (v.u - VOILE) / (1 - VOILE), D = Math.min(460, v.dist * 0.6), sv = v.s1 - D * (1 - q) ** 1.7, moyen = (s: number) => { const o = new Vector3(); for (let i = -4; i <= 4; i++) { const a = Math.max(0, Math.min(p.longueur - 1, s + i * 16)), w = p.point(a); o.x += w.x / 9; o.z += w.z / 9; o.y += p.lire(p.h, a) / 9; } return o; };
    const pos = moyen(sv - 60), loin = moyen(sv + 170), w = doux(0.55, 1, q); pos.y += 44; loin.y += 4; pos.y = Math.max(pos.y, p.poser(pos.x, pos.z) + 24); pos.lerp(C.position, w); pos.y = Math.max(pos.y, p.poser(pos.x, pos.z) + 1.2); loin.lerp(vers, doux(0.45, 0.95, q)); C.position.copy(pos); C.lookAt(loin); return 1 - w;
  }
  couper(s = this.lieu.depart ?? 3) { this.neuf = this.neuve = true; this.dernier.x = 1e9; this.ecart = 0; this.vue = { a: 0, p: 0, z: 1 }; this.but = { a: 0, p: 0, z: 1 }; for (const u of this.fixes) u.c.fondu.value = 1; this.repartir(s); }
  fermer() { this.scene.traverse(o => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() : []) x.dispose(); }); Object.values(this.textures).forEach((t: Texture) => t.dispose()); this.env?.dispose(); this.ciel.nuages.dispose(); this.rendu.dispose(); }
}
const xz = (q: { x: number; z: number }): [number, number] => [q.x, q.z];

/** Rend la main dès que `ms` millisecondes de calcul sont passées. `image` : attend l'image suivante, pour ne jamais gêner le jeu. */
export function tranche(ms: number, image = false) { const o = { ms, image }; let t = performance.now(); return Object.assign(async () => { if (performance.now() - t < o.ms) return; await new Promise<void>(ok => { if (o.image) requestAnimationFrame(() => setTimeout(ok, 0)); else setTimeout(ok, 0); }); t = performance.now(); }, { o }); }
/** Matière du sentier vu de loin. */
function piste(t: Textures) { const m = new MeshStandardMaterial({ map: t.sol_sentier, vertexColors: true, roughness: 1, envMapIntensity: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); m.color.setRGB(1.4, 1.27, 1.1); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'simple'; return m; }
/** Rubans de balisage au vent et bornes de distance. */
function balisage(p: Parcours, t: Textures, l: Lieu, zone?: Zone): Group {
  const g = new Group(), bois = new MeshStandardMaterial({ map: t.ecorce, color: '#d8c4a4', roughness: 0.95 }); bois.onBeforeCompile = avecBrume; bois.customProgramCacheKey = () => 'simple';
  const i0 = zone ? Math.max(0, Math.floor((zone.de - 12) / 32)) : 0, n = Math.floor((zone ? Math.min(p.longueur, zone.a) : p.longueur) / 32) - i0, piquets = new InstancedMesh(new CylinderGeometry(0.012, 0.015, 1.05, 6), bois, n), geo = new PlaneGeometry(0.34, 0.2, 8, 1); geo.translate(0.17, 0, 0);
  const tissu = new MeshStandardMaterial({ color: '#ff5a1f', roughness: 0.8, side: DoubleSide }); tissu.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTemps;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=sin(uTemps*7.+position.x*17.+instanceMatrix[3].x)*.12*position.x*2.;transformed.y-=position.x*position.x*.5;'); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', ''); }; tissu.customProgramCacheKey = () => 'ruban';
  const rubans = new InstancedMesh(geo, tissu, n), m = new Matrix4(), q = new Quaternion(), un = new Vector3(1, 1, 1), Y = new Vector3(0, 1, 0);
  for (let k = 0; k < n; k++) { const i = i0 + k, a = p.point(12 + i * 32, (i % 2 ? 1 : -1) * (1.05 + 2.3 * p.lire(p.village, 12 + i * 32))), y = p.poser(a.x, a.z); m.compose(new Vector3(a.x, y + 0.48, a.z), q.setFromAxisAngle(new Vector3(1, 0, 0.4).normalize(), (hasard(i, 200) - 0.5) * 0.16), un); piquets.setMatrixAt(k, m); m.compose(new Vector3(a.x, y + 0.88, a.z), q.setFromAxisAngle(Y, a.cap + 0.6), un); rubans.setMatrixAt(k, m); }
  piquets.castShadow = rubans.castShadow = true; piquets.frustumCulled = rubans.frustumCulled = false; g.add(piquets, rubans);
  for (const [s, texte] of l.bornes) {
    if (zone && (s < zone.de || s > zone.a)) continue;
    const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d')!; x.fillStyle = '#f6efdc'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#e4572e'; x.fillRect(0, 126, 256, 34); x.fillStyle = '#22333b'; x.font = '700 104px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.fillText(texte, 104, 104); x.font = '600 44px "Barlow Condensed", sans-serif'; x.fillText('km', 212, 104);
    const im = new CanvasTexture(c); im.colorSpace = SRGBColorSpace; im.anisotropy = 4; const pan = new MeshStandardMaterial({ map: im, roughness: 0.8 }); pan.onBeforeCompile = avecBrume; pan.customProgramCacheKey = () => 'simple';
    const b = new Group(), po = new Mesh(new CylinderGeometry(0.035, 0.04, 1.3, 8), bois), pl = new Mesh(new BoxGeometry(0.52, 0.33, 0.025), pan), a = p.point(s, 1.35 + 2.1 * p.lire(p.village, s)); po.position.y = 0.6; pl.position.set(0, 1.08, -0.045); po.castShadow = pl.castShadow = true; b.add(po, pl); b.position.set(a.x, p.poser(a.x, a.z), a.z); b.rotation.y = a.cap + 0.18; g.add(b);
  }
  return g;
}

/** Petite poussière soulevée à chaque appui. */
class Poussiere {
  readonly points: Points; private n = 90; private i = 0; private p = new Float32Array(this.n * 3); private v = new Float32Array(this.n * 3); private a = new Float32Array(this.n * 2).fill(9);
  constructor() {
    const g = new BufferGeometry(), at = (x: Float32Array, k: number) => { const b = new BufferAttribute(x, k); b.setUsage(DynamicDrawUsage); return b; }; g.setAttribute('position', at(this.p, 3)); g.setAttribute('aVie', at(this.a, 2));
    this.points = new Points(g, new ShaderMaterial({ uniforms: { ...lumiere, ...airs }, transparent: true, depthWrite: false, vertexShader: 'attribute vec2 aVie;varying float v;void main(){v=aVie.x;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=v<1.?(60.+260.*v)*aVie.y/-p.z:0.;}', fragmentShader: 'varying float v;uniform vec3 uLumiere,uHorizon;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,d)*(1.-v)*(1.-v)*.20*smoothstep(0.,.08,v);gl_FragColor=vec4(vec3(.62,.50,.36)*(uLumiere*.55+uHorizon*.5),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.points.frustumCulled = false;
  }
  souffler(x: number, y: number, z: number, vit: number) { for (let k = 0; k < Math.min(6, 1 + vit * 1.4); k++) { const i = this.i = (this.i + 1) % this.n; this.p.set([x + (Math.random() - 0.5) * 0.14, y + 0.03, z + (Math.random() - 0.5) * 0.14], i * 3); this.v.set([(Math.random() - 0.5) * 0.7, 0.25 + Math.random() * 0.5, (Math.random() - 0.5) * 0.7], i * 3); this.a.set([0, 0.5 + Math.random() * 0.8], i * 2); } }
  maj(d: number) { for (let i = 0; i < this.n; i++) { if (this.a[i * 2] > 1) continue; this.a[i * 2] += d * 1.25; for (let c = 0; c < 3; c++) { this.p[i * 3 + c] += this.v[i * 3 + c] * d; this.v[i * 3 + c] *= 1 - 2.4 * d; } } const g = this.points.geometry; g.getAttribute('position').needsUpdate = g.getAttribute('aVie').needsUpdate = true; }
}

/** Averse : des traits qui tombent dans une boîte autour de l'objectif, sans fin. */
function averse(): LineSegments {
  const n = 2600, g = new BufferGeometry(), P = new Float32Array(n * 6), B = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const q = [Math.random(), Math.random(), Math.random()]; P.set([...q, ...q], i * 6); B[i * 2 + 1] = 1; }
  g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('aBout', new BufferAttribute(B, 1));
  const m = new ShaderMaterial({ uniforms: { ...airs }, transparent: true, depthWrite: false, vertexShader: 'attribute float aBout;uniform float uTemps,uVent;varying float vA;void main(){vec3 t=vec3(24.,14.,24.),v=vec3(1.6*uVent,-9.5,.8*uVent);vec3 q=mod(position*t+v*uTemps*(.85+.3*fract(position.x*91.))-cameraPosition,t)-t*.5;vA=smoothstep(12.,5.,length(q.xz))*smoothstep(.6,1.6,length(q.xz))*(1.-aBout*.8);q-=v*.032*aBout;gl_Position=projectionMatrix*viewMatrix*vec4(q+cameraPosition,1.);}', fragmentShader: 'uniform vec3 uHorizon;varying float vA;void main(){gl_FragColor=vec4(uHorizon*1.15,vA*.42);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const l = new LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 20; return l;
}
