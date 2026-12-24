import { Color, ACESFilmicToneMapping, Box3, BoxGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, SpotLight, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer, type Object3D, type Texture, type WebGLRenderTarget } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { reglages } from '../affichage/reglages';
import { DESSINS, STYLES, styler, type Style } from './style';
import { Finition } from './finition';
import { Foule, peupler } from './foule';
import { constructions, FORMES, objet, PRES, solide, type Place } from './batiments';
import { Solides, type Pierre, type Solide } from './solides';
import { Bete, ROBES, type Espece, type Modele } from './betes';
import { paysDe, type Decor } from './decors';
import { averse, bassin, escalier, etendue, Grains, greve, neige, repere, ruisseau, trace } from './effets';
import type { Equipement } from './equipement';
import { ALLURES, JOUES, POSES, type Geste } from './gestes';
import { chargerMouvements } from './mouvements';
import { salete, TERRE } from './traits';
import { accessoire, OBJETS, scanner, SCANS_DE } from './objets';
import { doux, hasard, melanger } from './bruit';
import { airs, AMBIANCES, avecBrume, Ciel, type Ambiance } from './ciel';
import { Coureur, TERRE_ICI, hiver, type Allures } from './coureur';
import type { Allure } from './foulee';
import { Parcours, type Troncon } from './parcours';
import { CUVES, LITS, DECORS, Plateau, type Attelage, type Main } from './scenes';
import { matiereSol, mer, montagnes, repeter, ruban, terrain, Zone, type Memoire, type Textures } from './terrain';
import { DEGAGER, foret, Herbe, TRAME, lumiere, sousBois, type Plantation, type Semence, type Semis } from './vegetation';

export type Qualite = 'legere' | 'normale' | 'belle';
const REGLAGES: Record<Qualite, { pixel: number; ombre: number; herbe: number; large: number; portee: number; fin: boolean; peloton: number; foule: number }> = {
  legere: { pixel: 0.85, ombre: 1024, herbe: 72, large: 84, portee: 0.65, fin: false, peloton: 9, foule: 0.45 },
  normale: { pixel: 1.25, ombre: 2048, herbe: 112, large: 128, portee: 1, fin: true, peloton: 15, foule: 0.75 },
  belle: { pixel: 2, ombre: 4096, herbe: 150, large: 176, portee: 1.4, fin: true, peloton: 22, foule: 1 },
};
const TEXTURES = ['sol_sentier', 'sol_foret', 'sol_pre', 'sol_roche', 'branche', 'herbe', 'ecorce', 'peau', 'peau_f', 'yeux', 'cils', 'sourcils', 'sourcils_f', 'cheveux_short02', 'cheveux_short04', 'cheveux_ponytail01', 'cheveux_braid01', 'cheveux_bob01', 'cheveux_afro01', 'route', 'mur_pierre', 'enduit', 'planches', 'toit'], DONNEES = ['sol_sentier_n', 'sol_foret_n', 'sol_pre_n', 'sol_roche_n', 'chaussure'];
/** Un parcours à mettre en scène : le sentier, ses bornes, ses arches, ses villages, et la densité du peloton. */
export interface Lieu { pays?: string; troncons: Troncon[]; graine?: number; /** Parcours à taille réelle, qui revient au départ. */ boucle?: boolean; bornes: [number, string][]; depart?: number; arrivee?: number; ravitos: number[]; villages: [number, number][]; /** Part du peloton visible autour du coureur, 0 à 1. */ monde: (s: number) => number }
/** Le kilomètre d'essai : montée en forêt, alpage, crête, descente. */
export const KILOMETRE: Troncon[] = [
  { longueur: 90, pente: 0.05, milieu: 'foret', virages: 0.9 }, { longueur: 170, pente: 0.2, milieu: 'foret', virages: 1.3 }, { longueur: 70, pente: 0.1, milieu: 'foret', virages: 1 },
  { longueur: 190, pente: 0.07, milieu: 'alpage', virages: 1.1 }, { longueur: 90, pente: 0.24, milieu: 'alpage', virages: 0.9 }, { longueur: 140, pente: 0.02, milieu: 'crete', virages: 0.7 },
  { longueur: 200, pente: -0.17, milieu: 'alpage', virages: 1.3 }, { longueur: 90, pente: -0.08, milieu: 'foret', virages: 1 },
];
export const ESSAI: Lieu = { troncons: KILOMETRE, bornes: [[40, '7'], [560, '7,5'], [1010, '8']], ravitos: [], villages: [], monde: () => 0.35 };
/** Un lieu du parcours, prêt à montrer : le sol fin autour du sentier, ses arbres, ses pierres, son balisage. */
export interface Fenetre { s: number; zone?: Zone; p: Parcours; sol: Group; arbres: Semence[]; pierres: Semence[]; decor: Group; trait: Mesh | null }
/** Le vol d'un moment à l'autre : `u` va de 0 à 1. On décolle, on suit tout le sentier en accéléré, on se repose : aucune coupe. */
export interface Vol { u: number; s0: number; s1: number; dist: number; pose: boolean }
/** Ce que fait le coureur à cet instant. `statique` : il attend debout, sur la ligne ou après l'arrivée. */
export interface Etat {
  s: number; allure: Allure; statique?: boolean; joie?: number; /** -1 : on se fait doubler. 1 : on remonte. */ elan?: number;
  /** Allure du peloton, quand elle n'est pas celle du coureur (il s'est arrêté, eux non). */ base?: number;
  /** Écart voulu au milieu du sentier ; sans valeur, il court à sa guise. */ d?: number; geste?: Geste; duree?: number; /** Point regardé : distance et écart. */ vers?: [number, number]; main?: Main | Main[]; /** Temps écoulé et durée, quand il boit ou mange, et le bruit au moment où ça touche les lèvres. */ tMain?: number; dMain?: number; bruit?: string; tape?: boolean; regard?: number; angle?: number; zoom?: number; bas?: number; /** S'assoit là : distance et écart du siège. */ siege?: [number, number]; cadre?: boolean; /** Baisse la tête (rad). */ tete?: number; /** La caméra vise plus haut (m). */ leve?: number;
}
export interface Autre { c: Coureur; s: number; v: number; d: number; dVise: number; ev: number; cap: number; allure: Allure; la: boolean; attente: number; jetable?: boolean; /** Depuis combien de temps il piétine alors qu'il voudrait avancer. */ fige?: number; /** Rejoint l'écart k1 quand le héros arrive en sR, puis suit son allure. */ role?: { sR: number; /** Reste à cet écart k1 jusque-là : il attend la réponse. */ fige?: number; k0: number; k1: number; s0: number; apres: number; marche: boolean; d: number; fin: number; /** Reste à cette distance du héros. */ colle?: number; /** Se tourne vers le héros, à l'arrêt. */ face?: boolean; /** Il boit : secondes écoulées, durée. */ boit?: [number, number]; derive?: { des: number; d: number } } }
export interface Fixe { c: Coureur; x: number; z: number; cap: number; s: number; joie: number; geste: 'debout' | 'plie' | 'photo' | Geste; jetable: boolean; tendu?: boolean; mains?: { l?: [number, number, number]; r?: [number, number, number] }; agite?: 'cloche' | 'tambour' | 'signe' | 'lance'; y?: number; /** Marche ou court jusque-là : distance le long du parcours, écart, vitesse, puis cap relatif au sentier. */ va?: { s: number; d: number; v: number; cap?: number; a: Allure }; /** Tout contre le coureur : ils ne se repoussent plus. */ contre?: boolean; /** Le serre dans ses bras. */ serre?: boolean; /** Penche la tête, regarde de côté. */ regard?: number }
/** Où se posent les mains dans le dos de quelqu'un qu'on serre, tête contre tête du côté droit. */
const SERRER: Record<'l' | 'r', [number, number, number]> = { l: [0, 1.27, 0.41], r: [-0.24, 1.13, 0.39] };
interface Mouvement { t: number; dur: number; maj: (u: number, dt: number) => void }
const tourne = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, vers = (x: number, but: number, r: number, d: number) => x + (but - x) * (1 - Math.exp(-r * d));

const PEAUX = ['#e2ab86', '#8d5a3b', '#f0c3a0', '#dba27c', '#6e4630', '#c78f66'];
export const TENUES = ['#3f8fb5', '#c8553d', '#d9a13a', '#4a6d8c', '#7a9a4c', '#e9e2d2', '#8a4f7d', '#2f6f6a', '#d56a8a', '#50606a'];
const CHEVEUX = ['#a8703a', '#1d1713', '#6b3d22', '#3a261a', '#c79a5a', '#7a4a2a'];
/** Quelqu'un tiré au sort, toujours le même pour un même numéro. */
/** Les cheveux des plus âgés du public. */
const BLANCS = '#d3cec5';
export function quidam(k: number, dossard: boolean): Allures {
  const h = (i: number) => hasard(k, i, 400), de = <T,>(l: readonly T[], i: number) => l[Math.floor(h(i) * l.length)], femme = h(1) < 0.45;
  const t = (i: number) => 1.9 * (h(i) - 0.5);
  return { figure: { traits: [t(20), t(21), t(22), t(23)], barbe: !femme && h(24) < 0.42 ? 0.35 + 0.6 * h(25) : 0, taches: h(26) < 0.14 ? 1 : 0 }, femme, peau: de(PEAUX, 2), tenue: TENUES[(k + Math.floor(h(3) * 3)) % TENUES.length], short: de(['#20262c', '#33405c', '#4b5a3a', '#5b5246', '#2c3b40'], 4), gilet: dossard && h(5) < 0.8 ? de(['#22333b', '#c23f2d', '#1f5560', '#4a4f55', '#d8d2c2', '#5a3d6b'], 6) : '', accent: de(['#f0c93a', '#f4efe2', '#e8543a', '#7fc4c9'], 7), chaussures: de(['#e8543a', '#3aa29a', '#f2b632', '#777777', '#4c6fb0'], 8), cheveux: h(13) < 0.12 && !dossard ? '#b9b4ac' : de(CHEVEUX, 9), coiffure: femme ? de(['ponytail01', 'braid01', 'bob01', 'ponytail01'] as const, 10) : de(['short02', 'short04', 'short02', 'afro01'] as const, 10), casquette: h(11) < 0.3 && (femme || h(12) < 0.8), chaussettes: de(['#e9e7e1', '#2b3238', '#e9e7e1', '#d9a13a'], 14), ...(!dossard && h(15) < 0.62 ? (() => { const p = de(['#3b4a5e', '#4d4a42', '#2f3338', '#6a5a44', '#53604a', '#7a7468'], 16); return { pantalon: p, short: p, manches: h(17) < 0.55 ? de([...TENUES, '#e9e3d4', '#39434d'], 18) : undefined }; })() : {}) };
}

const lieu_ = (l: Lieu) => l.pays ?? 'melezes';
/** Le style demandé dans l'adresse (?style=encre) passe devant le réglage. */
const choisi = (): Style => { const d = new URLSearchParams(location.search).get('style'); return STYLES.find(s => s.id === (d ?? reglages.style))?.id ?? 'gouache'; };
export class Monde {
  readonly rendu: WebGLRenderer; readonly scene = new Scene(); readonly camera = new PerspectiveCamera(48, 1, 0.12, 16000);
  readonly parcours: Parcours; readonly decor: Decor; ambiance: Ambiance = AMBIANCES.soir; heros!: Coureur; /** Les centaines de gens du départ et de l'arrivée. */ foule: Foule | null = null; ips = 60;
  private ciel = new Ciel(); private soleil = new DirectionalLight(); private frontale = new SpotLight('#eaf2ff', 0, 70, 0.62, 1, 1.25);
  fenetre: Fenetre | null = null; /** Vol en cours entre deux moments. */ vol: Vol | null = null; private terre!: MeshStandardMaterial; private piste: MeshStandardMaterial | null = null; private arbres!: Plantation; private pierres!: Plantation; private memoire: Memoire = new Map();
  /** Tout ce que posent les rencontres. */ fixes: Fixe[] = []; autres: Autre[] = []; readonly mouvements: Mouvement[] = []; readonly attelages: Attelage[] = []; obstacles: { s: number; d: number }[] = []; /** Tout ce qui a un corps. */ readonly solides = new Solides(); private batis: Solide[] = []; private fins: Mesh[] = []; private corps: { g: Object3D; nom: string; saut: boolean }[] = []; /** Vitesse que l'obstacle devant permet encore au coureur. */ vmax = Infinity; private poses: { g: Object3D; s: number }[] = []; private reliefs: { x: number; z: number; c: number; si: number; s: number; demi: number; large: number; h: number; rond: boolean }[] = []; private troupe: Bete[] = []; private libres: { s: number; d: number; e: Espece; b: Bete | null }[] = []; private animaux: Partial<Record<string, Modele>> = {}; private sources: { x: number; y: number; z: number; s: number; teinte: string; n: number; taille: number; a: number; reste: number }[] = []; readonly plateaux: Record<string, Plateau> = {};
  /** Écoute : le son joué, son volume et sa place, de -1 (gauche) à 1. */ entendre: ((nom: string, volume: number, place: number) => void) | null = null; /** Un pied se pose. */ pas: ((cote: number) => void) | null = null;
  /** Une phrase au milieu de l'image. */ titre = ''; /** Il fait assez froid pour voir son souffle. */ froid = false; private expire = 0; sHeros = 0; private cap = 0; private ev = 0; private vitesse = 3; private mise = { a: 0, z: 1 }; private bas = 0; private assise = new Vector3(); private secousse = 0; private vent = 1; /** Rafales : multiplie le vent. */ souffle = 1; private brume = { k: 1, jusque: -1 }; private suivi: { g: Object3D; t: number } | null = null; private jets: { quoi: 'eau' | 'neige' | 'cendre'; t: number }[] = []; private repere = repere(); private vueLibre = { c: new Vector3(), d: new Vector3(0, 0, 1), pret: false }; private tenu: Record<'l' | 'r', string | null> = { l: null, r: null }; private tMain = 0;
  private env: WebGLRenderTarget | null = null; private semis: Semis[] = []; private herbes: Herbe[] = []; private tirage = 0;
  private grains!: Grains; private pluie: Object3D | null = null; private pivot = new Vector3(); private recul = new Vector3(); private vise = new Vector3(); private neuf = true; private neuve = true; private dernier = new Vector3(1e9, 0, 0); private dernierCap = 9; private ecart = 0; private modeles: Record<string, Object3D> = {}; readonly textures: Textures = {}; private echelle = 1; private lent = 0; private r; private haut = 0; private decal = 0; /** Part de l'écran prise en bas par un panneau : l'image remonte d'autant. */ marge = 0;
  /** Caméra : angle autour du coureur, plongée, éloignement. `but` : ce que demande le joueur. */
  private vue = { a: 0, p: 0, z: 1 }; private but = { a: 0, p: 0, z: 1 }; private repos = 9; private derriere = false; tenue = false;
  constructor(canvas: HTMLCanvasElement, private qualite: Qualite, readonly lieu: Lieu = ESSAI) {
    const style = choisi(); styler(style); this.r = REGLAGES[qualite]; this.decor = paysDe(lieu.pays ?? 'melezes'); hiver.value = this.decor.neige ? 1 : 0; this.parcours = new Parcours(lieu.troncons, lieu.graine, lieu.boucle, this.decor);
    const r = this.rendu = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); if (qualite !== 'legere') this.finition = new Finition(r, DESSINS[style]);
    r.toneMapping = ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
    this.scene.fog = new Fog('#fff', 1, 2); this.taille();
  }
  private finition: Finition | null = null; private dessiner() { const o = this.camera.position; for (const f of this.fins) { const b = f.geometry.boundingSphere!; f.visible = b.center.distanceTo(o) < b.radius + PRES; } if (this.finition) this.finition.rendre(this.scene, this.camera); else this.rendu.render(this.scene, this.camera); }
  taille() { const c = this.rendu.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; this.rendu.setPixelRatio(Math.min(devicePixelRatio, this.r.pixel) * this.echelle); this.rendu.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  /** `depart` : l'endroit du parcours à montrer en premier. */
  async charger(look: Allures, avance: (part: number, quoi: string) => void, depart = this.lieu.depart ?? 3): Promise<void> {
    const base = './3d/', tl = new TextureLoader(), gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), g = look.femme ? 'female' : 'male', noms = [g, 'male_loin', 'female_loin', 'rochers', 'fougeres'], D = this.decor, scans = SCANS_DE[lieu_(this.lieu)] ?? [], betes = [...new Set([...D.betes, ...D.libres.map(q => q[0])].map(e => ROBES[e].modele).filter(Boolean))], total = TEXTURES.length + DONNEES.length + noms.length + betes.length + scans.length + 1; let n = 0; const ou = (k: string) => (D.photos.includes(k.replace(/_n$/, '')) ? `${base}${D.dossier}/` : base);
    const un = <T>(p: Promise<T>) => p.then(v => { avance(0.5 * (++n / total), 'Chargement des images'); return v; });
    await Promise.all([un(chargerMouvements(base)), ...[...TEXTURES, ...DONNEES].map(async k => { this.textures[k] = repeter(await un(tl.loadAsync(`${ou(k)}${k}.webp`)), TEXTURES.includes(k), this.qualite === 'legere' ? 2 : 8); }), ...noms.map(async k => { this.modeles[k] = (await un(gl.loadAsync(`${base}${k}.glb`))).scene; }), ...betes.map(async k => { this.animaux[k] = await un(gl.loadAsync(`${base}betes/${k}.glb`)); }), ...scans.map(async k => { const o = (await un(gl.loadAsync(`${base}objets/${k}.glb`))).scene; o.updateMatrixWorld(true); const b = new Box3().setFromObject(o, true), e = new Group(), i = new Group(); i.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); i.add(o); e.add(i); e.userData.haut = b.max.y - b.min.y; e.traverse(q => { const m = (q as Mesh).material as MeshStandardMaterial | undefined; if (m) { m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'scan'; } }); scanner(k, e); })]);
    const souffler = (part: number, quoi: string) => { avance(part, quoi); return new Promise<void>(ok => setTimeout(ok, 0)); }, t = this.textures, p = this.parcours, l = this.lieu, R = this.r;
    await souffler(0.52, 'On trace le sentier');
    this.terre = matiereSol(t, R.fin, D); const vite = tranche(30); await souffler(0.56, 'On soulève les montagnes'); this.scene.add(montagnes(p, t, D), this.ciel.dome, this.repere); if (D.mer) this.scene.add(mer(p, D));
    const c = constructions(p, t, l, R.foule, D); this.scene.add(c.groupe); this.batis = c.solides; this.fins = c.fins; this.cheminees = c.cheminees; await souffler(0.6, 'On plante la forêt');
    this.arbres = await foret(p, t, this.rendu, R.portee, vite, D); this.pierres = sousBois(this.modeles.rochers, this.modeles.fougeres, R.portee, p.boucle, D, t); this.semis = [...this.arbres.semis, ...this.pierres.semis];
    const dense = new Herbe(p, t, R.herbe, 0.27, 1, [0, 0], D); this.herbes = [dense, new Herbe(p, t, R.large, 0.62, 1.9, [dense.rayon * 0.5, dense.rayon * 0.95], D)];
    this.scene.add(this.arbres.groupe, this.pierres.groupe, ...this.herbes.map(h => h.mesh)); this.grains = new Grains(); this.scene.add(this.grains.points); this.semer_();
    await souffler(0.68, 'On trace le sentier'); let k = 0; this.installer(await this.preparer(depart, () => (++k % 90 ? vite() : souffler(0.68 + 0.2 * Math.min(1, k / 900), 'On trace le sentier'))));
    const s = this.soleil; s.castShadow = true; s.shadow.mapSize.set(R.ombre, R.ombre); Object.assign(s.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 280 }); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.035; s.shadow.radius = 2.2; this.scene.add(s, s.target, this.frontale, this.frontale.target);
    this.heros = new Coureur(this.modeles[g], t, look); this.heros.pres.value = 1; this.scene.add(this.heros.racine); salete.value = 0; TERRE_ICI.value.set(TERRE[this.lieu.pays ?? 'melezes'] ?? TERRE.melezes); this.heros.foulee.sol = this.appui; this.heros.foulee.base = (x, z) => this.hauteur(x, z);
    this.heros.foulee.surAppui = cote => { if (this.vol && this.vol.u > 0.15) return; const m = this.mouille(this.heros.foulee.racine.position.x, this.heros.foulee.racine.position.z); if (m > 0.03) { const q = this.heros.foulee.racine.position; this.gerbe(q.x, q.z, '#e2f2f4', 9, 1 + 0.25 * this.vitesse, q.y + m, 0.55); this.son('patauge'); return; } this.pas?.(cote); if (airs.uPluie.value > 0.5) return; const r = this.heros.foulee.racine, c = Math.cos(r.rotation.y), si = Math.sin(r.rotation.y), x = r.position.x + cote * 0.06 * c + 0.25 * si, z = r.position.z - cote * 0.06 * si + 0.25 * c; if (p.lire(p.village, this.sHeros) < 0.4 || D.neige) this.gerbe(x, z, D.poussiere, D.neige ? 5 : Math.min(6, 1 + this.vitesse * 1.4), 0.6, undefined, D.neige ? 0.45 : 0.2); };
    await souffler(0.9, 'On installe le public');
    this.foule = await Foule.charger(gl, base); peupler(this.foule, p, l, R.foule); this.scene.add(this.foule.groupe);
    this.public_(c.public_); for (let i = 0; i < R.peloton; i++) this.autres.push(this.coureurAuHasard(undefined)); await souffler(0.93, 'On règle la lumière');
    this.regler(this.ambiance); this.repartir(depart); await souffler(0.96, 'Dernier lacet');
    // Première image complète pendant le chargement : rien ne se prépare plus sous les yeux du joueur.
    const e: Etat = { s: depart, allure: { course: 1, vitesse: 3, pente: 0.05, fatigue: 0, mains: 0 } }; this.image(e, 0.016); await this.rendu.compileAsync(this.scene, this.camera).catch(() => {}); this.chauffer(); this.image(e, 0.016); this.couper(depart); avance(1, 'Prêt');
  }
  /** Construit un lieu sans rien montrer. `souffler` rend la main régulièrement : le jeu continue pendant ce temps. */
  async preparer(s: number, souffler: () => Promise<void>): Promise<Fenetre> {
    const p = Object.create(this.parcours) as Parcours; p.surface = null; const zone = p.boucle ? new Zone(p, Math.max(0, s - 60), Math.min(p.longueur, s + 200)) : undefined;
    const sol = await terrain(p, this.terre, souffler, zone, this.memoire), arbres = await this.arbres.semer(p, zone, souffler), pierres = await this.pierres.semer(p, zone, souffler); await souffler();
    const decor = balisage(p, this.textures, this.lieu, zone); await souffler(); return { s, zone, p, sol, arbres, pierres, decor, trait: zone ? await ruban(p, this.piste ??= piste(this.textures, this.decor), zone, souffler) : null };
  }
  /** Montre un lieu à la place du précédent. */
  installer(f: Fenetre) {
    const a = this.fenetre; if (a) { for (const o of [a.sol, a.decor, a.trait]) { if (!o) continue; this.scene.remove(o); o.traverse(x => { const m = x as Mesh; m.geometry?.dispose(); (m as InstancedMesh).isInstancedMesh && (m as InstancedMesh).dispose(); if (o === a.decor && m.material) { const q = m.material as MeshStandardMaterial; q.map?.isTexture && q.map !== this.textures.ecorce && q.map.dispose(); q.dispose(); } }); } }
    this.ranger(true);
    this.fenetre = f; this.parcours.surface = f.p.surface; this.scene.add(f.sol, f.decor); if (f.trait) this.scene.add(f.trait);
    this.arbres.installer(f.arbres, this.parcours, f.zone); this.pierres.installer(f.pierres, this.parcours, f.zone); this.solidifier(f); for (const h of this.herbes) h.deplacer(this.parcours); this.dernier.x = 1e9;
  }
  /** Troncs, rochers et murs de ce lieu ; les petites pierres, elles, servent d'appui aux pieds. */
  private solidifier(f: Fenetre) {
    const l: Solide[] = [...this.batis], q: Pierre[] = [], pres = (x: number, z: number) => this.parcours.loinDuSentier(x, z) < 40, ech = (m: number[], i: number) => Math.hypot(m[i], m[i + 1], m[i + 2]);
    for (const o of f.arbres) for (let i = 0; i < o.m.length; i += 16) { const x = o.m[i + 12], z = o.m[i + 14]; if (!pres(x, z)) continue; const e = ech(o.m, i), h = ech(o.m, i + 4); l.push({ x, z, r: h < 0.55 * this.decor.taille ? Math.min(0.55, 1.5 * e) : Math.max(0.12, 0.2 * e) + (this.decor.arbre === 'conifere' ? 0.5 : 0), h: 3 }); }
    f.pierres.forEach((o, k) => { const n = this.pierres.roches ?? 0; if (k >= n && k < f.pierres.length - 1) return; for (let i = 0; i < o.m.length; i += 16) { const x = o.m[i + 12], y = o.m[i + 13], z = o.m[i + 14]; if (!pres(x, z)) continue; const e = ech(o.m, i); if (k >= n) l.push({ x, z, r: 0.3 * e, h: 0.5 * e }); else if (e < 0.4) { if (e > 0.05) q.push({ x, z, r: 0.44 * e, y: y + 0.27 * e }); } else l.push({ x, z, r: 0.4 * e, h: 0.36 * e }); } });
    this.solides.semer(l, q);
  }
  /** Où sont, à cet instant, tous les corps qui bougent ou qu'une rencontre a posés. */
  private situer(e: Etat, h: { x: number; z: number }) {
    const l: Solide[] = [], S = Math.sin(this.cap), C = Math.cos(this.cap), v = e.statique ? 0 : this.vitesse; l.push({ x: h.x, z: h.z, r: 0.24, h: 1.7, qui: this.heros, vx: v * S, vz: v * C });
    for (const o of this.autres) if (o.la && o.c.fondu.value > 0.3) { const r = o.c.foulee.racine, w = o.allure.vitesse; l.push({ x: r.position.x, z: r.position.z, r: 0.24, h: 1.7, qui: o, vx: w * Math.sin(o.cap), vz: w * Math.cos(o.cap) }); }
    for (const u of this.fixes) if (!u.contre && Math.abs(u.x - h.x) < 45 && Math.abs(u.z - h.z) < 45) l.push({ x: u.x, z: u.z, r: u.geste === 'terre' || u.geste === 'assis' ? 0.4 : u.c.foulee.racine.scale.x < 0.8 ? 0.18 : 0.24, h: u.geste === 'terre' ? 0.5 : 1.6, qui: u });
    for (const b of this.troupe) if (!b.vole && !b.appui) l.push({ x: b.x, z: b.z, r: b.large, L: Math.max(0, b.long - b.large), cap: b.cap, h: 0.6, qui: b, vx: b.vitesse * Math.sin(b.cap), vz: b.vitesse * Math.cos(b.cap) });
    for (const o of this.corps) if (o.g !== this.suivi?.g) for (const f of FORMES[o.nom] ?? []) l.push({ ...solide({ x: o.g.position.x, z: o.g.position.z, cap: o.g.rotation.y }, f, o.nom === 'rocher' ? o.g.scale.x : 1), qui: o.saut ? this.heros : undefined });
    this.solides.mobiles = l;
  }
  /** Le coureur le plus proche, s'il est à portée de voix : son volume, et le côté d'où il parle. */
  voisin(): { v: number; place: number; femme: boolean; c: Coureur } | null {
    const h = this.heros.foulee.racine.position; let m = 9, a: Autre | null = null; for (const o of this.autres) if (o.la && o.c.fondu.value > 0.5) { const r = o.c.foulee.racine.position, d = Math.hypot(r.x - h.x, r.z - h.z); if (d < m) { m = d; a = o; } }
    if (!a) return null; const p = a.c.foulee.racine.position.clone().project(this.camera); return { v: 0.9 - 0.05 * m, place: Math.max(-0.8, Math.min(0.8, p.z < 1 ? p.x : -p.x)) * 0.8, femme: a.c.look.femme, c: a.c };
  }
  /** Quelqu'un du public, tout près, un peu devant : lui, ou elle, ou un enfant. */
  badaud(): { qui: 'gamin' | 'publicF' | 'publicH' | 'mamie' | 'papi'; x: number; z: number; c: Coureur | null } | null {
    const h = this.heros.foulee.racine.position, s = Math.sin(this.cap), k = Math.cos(this.cap); let m = 14, a: { x: number; z: number; qui: string } | null = null;
    for (const f of this.foule?.gens ?? []) { const dx = f.x - h.x, dz = f.z - h.z, d = Math.hypot(dx, dz); if (d < m && dx * s + dz * k > 1) { m = d; a = f; } }
    return a && { qui: /mamie|papi/.test(a.qui) ? (a.qui.slice(0, -1) as 'mamie' | 'papi') : /garcon|fille/.test(a.qui) ? 'gamin' : a.qui.startsWith('femme') ? 'publicF' : 'publicH', x: a.x, z: a.z, c: null };
  }
  /** D'où vient une voix : plus faible de loin, et du côté où se tient la personne à l'image. */
  voixDe(x: number, z: number): { v: number; place: number } {
    const h = this.heros.foulee.racine.position, d = Math.hypot(x - h.x, z - h.z), p = new Vector3(x, h.y + 1.5, z).applyMatrix4(this.camera.matrixWorldInverse), g = Math.hypot(p.x, p.z); return { v: MathUtils.clamp(1.06 / (1 + (d / 17) ** 1.7), 0.32, 1), place: g > 0.4 ? MathUtils.clamp((p.x / g) * 0.75, -0.75, 0.75) : 0 };
  }
  /** Dessine une fois tous les personnages et objets, ombres comprises : sinon la carte graphique les prépare en pleine course et l'image se bloque. */
  private chauffer() {
    const p0 = this.parcours, s0 = this.lieu.depart ?? 3, objets: Object3D[] = [...(['tronc', 'pancarte', 'fontaine'] as const).map(k => objet(k, this.textures)), ...OBJETS.map(k => accessoire(k)), this.bloc(0), ruisseau(p0, s0, 2, 4), etendue(p0, s0, 4, 2, 2, '#fff', true), etendue(p0, s0, 4, 2, 2, '#fff', false), trace(p0, this.textures, s0, [[0, 1], [4, 3]]), ...(this.lieu.pays === 'calanques' || this.lieu.pays === 'volcan' ? (() => { const q = p0.point(s0, 4), o = { nom: '', s: s0, d: 4, ru: 2, rd: 2, sous: 0, prof: 1, marge: 1, niveau: p0.poser(q.x, q.z), x: q.x, z: q.z, c: Math.cos(q.cap), si: Math.sin(q.cap) }; return [bassin(p0, o, '#fff', '#fff', 1), greve(p0, this.textures, o, [1, 1, 1])]; })() : []), ...this.decor.betes.flatMap((e, i) => this.bete(e, i)?.racine ?? [])], tous = [...this.autres.map(o => o.c), ...this.fixes.map(u => u.c), this.heros], avant: [Object3D, boolean, boolean][] = [], garde = (o: Object3D) => { avant.push([o, o.frustumCulled, o.castShadow]); o.frustumCulled = false; };
    const vus = tous.map(c => [c.racine.visible, c.fondu.value] as const); this.scene.add(...objets);
    for (const c of tous) { c.racine.visible = true; c.fondu.value = 1; c.racine.traverse(garde); c.ombrer(true); } for (const o of objets) o.traverse(garde);
    this.foule?.chauffer(); this.dessiner();
    for (const [o, f, c] of avant) { o.frustumCulled = f; o.castShadow = c; } tous.forEach((c, i) => { [c.racine.visible, c.fondu.value] = vus[i]; }); this.scene.remove(...objets); for (const b of this.troupe.splice(0)) b.liberer(); for (const o of objets) this.jeter(o);
  }
  creer(l: Allures) { const c = new Coureur(this.modeles[l.femme ? 'female_loin' : 'male_loin'], this.textures, l); c.foulee.sol = this.appui; c.foulee.base = (x, z) => this.hauteur(x, z); c.fondu.value = 0; c.racine.visible = false; this.scene.add(c.racine); return c; }
  coureurAuHasard(l?: Allures): Autre { const k = ++this.tirage; return { c: this.creer(l ?? { ...quidam(k * 7 + 3, true), dossard: (n => (n === 118 ? 240 : n))(10 + ((k * 37) % 229)) }), s: 0, v: 1, d: 0.4, dVise: 0.4, ev: 0, cap: 9, la: false, attente: 0, allure: { course: 1, vitesse: 3, pente: 0, fatigue: 0.2 + 0.5 * hasard(k, 500), mains: 0 } }; }
  private public_(l: Place[]) { l.forEach((q, i) => { const l = quidam(i * 11 + 900, false), c = this.creer(q.age > 0.86 ? { ...l, cheveux: BLANCS, coiffure: l.femme ? 'bob01' : 'short02', casquette: false } : l); if (q.age < 0.16) this.enfant(c); this.fixes.push({ c, ...q, geste: 'debout', jetable: false }); }); }
  enfant(c: Coureur) { c.foulee.racine.scale.setScalar(0.66); const t = c.racine.getObjectByName('head'); t?.scale.setScalar(1.22); }
  /** Place le peloton autour du coureur, par exemple au départ ou après une coupe. */
  repartir(s: number) {
    const depart = this.lieu.depart, ligne = depart !== undefined && Math.abs(s - depart) < 6, rangs = [[0.1, -1.05], [0.05, 1.1], [1.1, -0.45], [1.2, 0.7], [1, -1.7], [1.15, 1.9], [2.2, 0.15], [2.3, -1.1], [2.25, 1.3], [0.2, -2.15], [-0.1, 2.25], [2.4, -2.2], [2.35, 2.4], [3.2, -0.5], [3.3, 0.75], [-1.3, -2.3], [-1.5, 2.6], [3.25, -1.75], [3.3, 1.9], [-2.6, -2.7], [-2.8, 2.8], [1.4, 2.9]]; this.autres = this.autres.filter(o => { if (o.role) { this.scene.remove(o.c.racine); o.c.sortirBatons(false); return false; } return true; });
    // Au départ, tout le monde est derrière la ligne : le premier rang s'arrête à un bon mètre. Le coureur du joueur est au milieu des rangs, et personne ne se tient entre lui et la caméra.
    this.autres.forEach((o, i) => { const k = hasard(++this.tirage, 501); o.la = ligne || i < this.lieu.monde(s) * this.autres.length; o.s = ligne ? depart! - 4.6 + rangs[i % 22][0] + 0.2 * k : s - 28 + 120 * ((i + k) / Math.max(1, this.lieu.monde(s) * this.autres.length)); o.ev = 0; o.cap = 9; o.dVise = o.d = ligne ? rangs[i % 22][1] : this.cote(s); o.v = this.allant(0); o.c.fondu.value = o.la ? 1 : 0; o.attente = 3 * k; if (!ligne && o.s - s < 2.5 && o.s - s > -9) o.s += 12.5; });
  }
  private cote(s: number) { const v = this.parcours.lire(this.parcours.village, s), k = Math.random(); return (Math.random() < 0.5 ? -1 : 1) * (0.28 + 0.2 * k + v * 1.5 * k); }
  private allant(elan: number) { return 1 + (Math.random() < 0.5 - 0.3 * elan ? 1 : -1) * (0.03 + 0.13 * Math.random()); }

  regler(a: Ambiance, pluie = 0, vent = 1) {
    this.ambiance = a; airs.uPluie.value = pluie; airs.uVent.value = this.vent = vent; const s = this.soleil; if (this.decor.neige) this.ciel.reflet.value.setRGB(0.7, 0.76, 0.86); else if (this.lieu.pays === 'calanques') this.ciel.reflet.value.setRGB(0.5, 0.46, 0.38); this.ciel.regler(a, this.rendu); s.color.set(a.soleil); s.intensity = a.force; this.rendu.toneMappingExposure = a.exposition; lumiere.uLumiere.value.set(a.soleil).multiplyScalar(a.force * 0.32);
    const sc = new Scene(), pm = new PMREMGenerator(this.rendu); sc.add(this.ciel.dome); this.env?.dispose(); this.env = pm.fromScene(sc, 0.02, 0.1, 100); pm.dispose(); this.scene.add(this.ciel.dome); this.scene.environment = this.env.texture; this.scene.environmentIntensity = a.ciel;
    this.frontale.intensity = a.frontale ? 75 : 0; this.frontale.visible = a.frontale; this.dernier.x = 1e9;
    const tombe = pluie > 0 || !!this.decor.flocons; if (this.decor.flocons) airs.uPluie.value = 0; if (tombe && !this.pluie) { this.pluie = this.decor.flocons ? neige() : averse(); if (!pluie && this.decor.flocons) (this.pluie as unknown as { geometry: { setDrawRange(a: number, b: number): void } }).geometry.setDrawRange(0, 420); this.scene.add(this.pluie); } if (this.pluie) this.pluie.visible = tombe;
  }

  // --- Caméra du joueur
  /** Tourne autour du coureur (déplacement de la souris, en pixels). */
  tourner(dx: number, dy: number) { this.repos = 0; this.but.a -= dx * 0.0062; this.but.p = MathUtils.clamp(this.but.p + dy * 0.004, -0.5, 1.05); }
  zoomer(k: number) { this.repos = 0; this.but.z = MathUtils.clamp(this.but.z * k, 0.55, 2.3); }
  recentrer() { this.repos = 99; }
  /** Coup d'œil par-dessus l'épaule, tant que la touche est tenue. */
  regarderDerriere(oui: boolean) { this.derriere = oui; if (!oui) this.repos = 99; }
  /** Le ruban passe autour du cou du héros. */
  decorer() { this.medaille = true; this.equiperHeros(); } private medaille = false;
  get libre() { return Math.abs(this.vue.a) > 0.15 || Math.abs(this.vue.p) > 0.15; }

  /** Une image. `dt` : temps réel ; `ralenti` : part de ce temps que vit la scène (0 = figée). */
  image(e: Etat, dt: number, ralenti = 1) {
    const p = this.parcours, a = e.allure, d = Math.min(dt, 0.1), m = d * ralenti, vol = this.vol, haut0 = vol ? doux(0, 0.2, vol.u) * doux(1, 0.8, vol.u) : 0; airs.uTemps.value += d * (0.35 + 0.65 * ralenti); this.vitesse = e.geste && e.statique ? 0 : a.vitesse; this.sHeros = e.s;
    airs.uVent.value = vers(airs.uVent.value, this.vent * this.souffle, 0.8, d); airs.uBrume.value = this.ambiance.brume * (this.brumeK = vers(this.brumeK, e.s < this.brume.jusque && !vol ? this.brume.k : 1, 0.5, d)); if (e.s > this.brume.jusque) this.souffle = vers(this.souffle, 1, 0.1, d); this.secousse = Math.max(0, this.secousse - m);
    if (!vol || vol.u > 0.86) this.peloton(e, m, d); else for (const o of this.autres) { o.c.fondu.value = Math.max(0, o.c.fondu.value - d * 1.6); o.c.racine.visible = o.c.fondu.value > 0; }
    // Le coureur : il glisse vers l'écart voulu en se tournant vers où il va, comme on contourne une flaque.
    const arret = !!e.geste && a.vitesse < 0.1, v = e.statique ? 0 : a.vitesse, mx = Math.max(arret ? 0.04 : 0.12, 0.6 * v), saute = e.geste && ENJAMBE[e.geste] || 0; let but = e.d ?? this.libre_; this.vmax = Infinity;
    if (!vol && !e.statique && !arret) { this.situer(e, p.point(e.s, this.ecart)); const q = this.solides.voie(this.heros, p, e.s, this.ecart, but, Math.max(1.2, v), 0.24, 9, saute); if (q.d !== but || q.v < 1e3) { but = q.d; this.vmax = q.v; } }
    const ac = e.d === undefined && this.vmax > 1e3 ? 3 * (but - this.ecart) - 3.5 * this.ev : 7.5 * (but - this.ecart) - 5.2 * this.ev; this.ev = MathUtils.clamp(this.ev + ac * m, -mx, mx); this.ecart += this.ev * m;
    if (!vol && !e.statique && !arret && m > 0) { const w = p.point(e.s, this.ecart), q = this.solides.pousser(this.heros, w.x, w.z, 0.22, 2.4 * m, saute); if (q.touche) { const dd = (q.x - w.x) * Math.cos(w.cap) - (q.z - w.z) * Math.sin(w.cap); this.ecart += dd; if (dd * this.ev < 0) this.ev *= 0.5; } }
    const h = p.point(e.s, this.ecart), sol = this.hauteur(h.x, h.z), solMoyen = e.geste ? sol : (this.hauteur(...xz(p.point(e.s - 0.4, this.ecart))) + sol + this.hauteur(...xz(p.point(e.s + 0.4, this.ecart)))) / 3;
    const cible = e.vers && v < 0.6 ? (() => { const w = p.point(...e.vers); return Math.atan2(w.x - h.x, w.z - h.z); })() : p.point(e.s + 0.6).cap + (v > 0.3 ? Math.atan2(this.ev, Math.max(0.8, v)) : 0), dc = tourne(cible - this.cap), tr = this.neuf ? dc : MathUtils.clamp(dc * (1 - Math.exp(-(v < 0.6 ? 4.5 : 9) * m)), -4 * m, 4 * m); this.cap += tr; a.virage = m > 0 && !this.neuf && v > 0.6 ? vers(a.virage ?? 0, tr / m, 6, m) : 0;
    { const w = e.siege && p.point(...e.siege), r = 1 - Math.exp(-3.4 * m); this.assise.x += ((w ? w.x - h.x : 0) - this.assise.x) * r; this.assise.z += ((w ? w.z - h.z : 0) - this.assise.z) * r; }
    this.heros.placer(h.x + this.assise.x, solMoyen - this.bas, h.z + this.assise.z, this.cap); this.heros.foulee.nuque = vers(this.heros.foulee.nuque, e.tete ?? 0, 5, m); this.bras(e, m); if (e.geste) this.heros.gester(e.geste, m, e.duree, a); else if (e.statique) this.heros.debout(d, e.joie ?? 0, 0); else if (a.vitesse < 0.12) this.heros.debout(m, 0, e.regard ?? 0); else this.heros.avancer(m, a);
    { const pt = (p.lire(p.h, e.s + 3) - p.lire(p.h, e.s - 2)) / 5, pe = !e.statique && !vol && !e.geste && !!this.charge?.batons && (this.batons ? pt > 0.03 : pt > 0.09 && a.course < 0.4); if (pe !== this.batons && !e.main) { this.batons = pe; this.heros.sortirBatons(pe); this.equiperHeros(); } }
    if (this.suivi) { const q = this.suivi; q.t -= m; if (e.geste === 'luge') { q.g.position.set(h.x, solMoyen + 0.02, h.z); q.g.rotation.set(0, this.cap, 0); } if (q.t < 0) this.suivi = null; }
    if (!vol || vol.u > 0.88 || vol.u < 0.1) this.vivre(m); this.ranger();
    if (!vol || vol.u > 0.8 || vol.u < 0.15) { this.foule?.maj(m, h, this.camera); } if (this.foule) this.foule.groupe.visible = !vol || vol.u > 0.8 || vol.u < 0.15;
    this.fixes.forEach((u, i) => {
      const ex = h.x - u.x, ez = h.z - u.z, dist = Math.hypot(ex, ez), la = dist < 85 && (!vol || vol.u > 0.8 || vol.u < 0.15);
      u.c.fondu.value = MathUtils.clamp(u.c.fondu.value + (la ? 1 : -1) * d * 1.4, 0, 1); const vu = u.c.fondu.value > 0; u.c.racine.visible = vu; if (!vu) return; u.c.ombrer(dist < 26);
      const va = u.va; if (va) { const w = p.point(va.s, va.d), dx = w.x - u.x, dz = w.z - u.z, D = Math.hypot(dx, dz); if (D < 0.06) { va.a.vitesse = 0; u.cap += tourne(w.cap + (va.cap ?? 0) - u.cap) * (1 - Math.exp(-6 * m)); } else { const vit = Math.min(va.v, Math.sqrt(5 * D) + 0.15); va.a.vitesse += (vit - va.a.vitesse) * (1 - Math.exp(-5 * m)); va.a.course = va.a.vitesse > 1.9 ? 1 : 0; const l = Math.min(D, va.a.vitesse * m) / D; u.x += dx * l; u.z += dz * l; u.cap += tourne(Math.atan2(dx, dz) - u.cap) * (1 - Math.exp(-8 * m)); } }
      u.c.placer(u.x, this.hauteur(u.x, u.z) + (u.y ?? 0), u.z, u.cap); const r = tourne(Math.atan2(ex, ez) - u.cap); if (u.jetable) this.mimer(u, i);
      if (va && va.a.vitesse > 0.12) u.c.avancer(m, va.a); else if (u.geste === 'plie') u.c.plie(d); else if (u.geste !== 'debout' && (u.geste in JOUES || u.geste in POSES || u.geste in ALLURES)) u.c.gester(u.geste as Geste, d); else u.c.debout(d, u.geste === 'photo' ? 0 : u.joie * doux(42, 20, dist), MathUtils.clamp(r, -1.1, 1.1));
    });
    this.filmer(e, h, solMoyen, d, dt === 0); const haut = vol ? this.survoler(vol, h, solMoyen, d) : 0; if (haut > 0.02) airs.uCible.value.set(0, 0, 0); if (!vol) this.repere.visible = false; this.grains.maj(m); if (this.pluie?.visible) { this.pluie.position.copy(this.camera.position); }
    // Lumière : la zone d'ombre suit le regard, calée sur ses propres pixels pour que rien ne tremble.
    const w = this.camera.getWorldDirection(new Vector3()), l = Math.hypot(w.x, w.z) || 1, vx = w.x / l, vz = w.z / l, S = airs.uSoleil.value, dr = new Vector3().crossVectors(new Vector3(0, 1, 0), S).normalize(), up = new Vector3().crossVectors(S, dr), g = 68 / this.r.ombre, c = this.soleil.target.position.set(h.x + vx * 13 * (1 - haut), solMoyen, h.z + vz * 13 * (1 - haut)), u0 = c.dot(dr), u1 = c.dot(up); c.addScaledVector(dr, Math.round(u0 / g) * g - u0).addScaledVector(up, Math.round(u1 / g) * g - u1); this.soleil.position.copy(c).addScaledVector(S, 150);
    if (this.ambiance.frontale) { const f = this.frontale; const T = this.heros.foulee.racine.getObjectByName('head'); if (T) T.getWorldPosition(f.position); else f.position.set(h.x, solMoyen + 1.6, h.z); f.position.x += Math.sin(h.cap) * 0.26; f.position.z += Math.cos(h.cap) * 0.26; f.position.y += 0.12; const o = p.point(e.s + 9); f.target.position.set(o.x, p.poser(o.x, o.z), o.z); }
    // Végétation : on ne retrie que lorsque la vue a bougé. En vol, de loin en loin.
    const cp = this.camera.position, cap = Math.atan2(vx, vz); let dcv = Math.abs(cap - this.dernierCap); dcv = Math.min(dcv, Math.PI * 2 - dcv); const saut = this.dernier.x > 1e8;
    if (Math.hypot(cp.x - this.dernier.x, cp.z - this.dernier.z) > (haut > 0.6 ? 14 : 1.5) || dcv > (haut > 0.6 ? 0.3 : 0.12)) { this.dernier.copy(cp); this.dernierCap = cap; for (const o of this.semis) o.maj(cp.x, cp.z, vx, vz); }
    // L'herbe de l'arrivée pousse pendant qu'on est encore en l'air.
    if (!vol || vol.u < 0.12) for (const o of this.herbes) o.maj(h.x, h.z, saut ? 1e9 : 700); else if (vol.pose) { const q = p.point(vol.u > 0.88 ? e.s : vol.s1 - 12); for (const o of this.herbes) o.maj(q.x, q.z, 1500); }
    // L'œil s'habitue à l'ombre des arbres.
    const but2 = this.ambiance.exposition * (1 + 0.5 * p.lire(p.foret, e.s + 4) * (1 - haut) * (this.decor.neige ? 0.8 : 1)); this.rendu.toneMappingExposure += (but2 - this.rendu.toneMappingExposure) * (this.neuve ? 1 : 1 - Math.exp(-1.2 * d)); this.neuve = false; this.scene.environmentIntensity = this.ambiance.ciel * (1 + 0.15 * p.lire(p.foret, e.s) * (1 - haut0));
    // Changer la définition efface l'écran : toujours juste avant de dessiner, jamais après. Une image isolée (onglet caché, chargement) ne compte pas.
    if (dt > 0 && dt < 0.25) { this.ips += (1 / dt - this.ips) * 0.04; if (this.ips < 32) this.lent += dt; else this.lent = Math.max(0, this.lent - dt); if (this.lent > 3 && this.finition?.creux && this.echelle < 0.8) { this.lent = 0; this.finition.creux = false; } else if (this.lent > 3 && this.echelle > 0.55) { this.lent = 0; this.echelle -= 0.12; this.taille(); } }
    this.dessiner();
  }
  private brumeK = 1; private mire = 0; private duo = new Vector3(); private libre_ = 0;

  /** Les autres coureurs : ils doublent, se font doubler, se rabattent, et n'apparaissent jamais d'un coup. */
  private peloton(e: Etat, m: number, d: number) {
    // Arrêté près d'un bénévole, d'une table, d'un animal : de quel côté est son dos ?
    let dos = 0; if (!e.statique && e.allure.vitesse < 0.7) { const ici = this.parcours.point(e.s, this.ecart); let pres = 3; for (const o of this.solides.mobiles) if (o.qui !== this.heros && !this.autres.includes(o.qui as Autre)) { const dx = o.x - ici.x, dz = o.z - ici.z, l = Math.hypot(dx, dz) - (o.L ?? 0); if (l < pres) { pres = l; dos = dx * Math.cos(ici.cap) - dz * Math.sin(ici.cap) > 0 ? -1 : 1; } } }
    const p = this.parcours, a = e.allure, place = p.lire(p.village, e.s), but = this.lieu.monde(e.s) * this.r.peloton, base = e.base ?? a.vitesse; const lent = m < d * 0.5; let la = 0, sortis = false, vise = 0, passe = this.autres.some(o => o.la && !o.role && o.v > 1 && o.s - e.s < -0.7 && o.s - e.s > -7);
    for (const o of this.autres) if (o.la) la++;
    for (const o of this.autres) {
      let k = o.s - e.s; const c = o.c;
      if (!o.la) {
        c.fondu.value = 0; c.racine.visible = false; o.attente -= m; if (o.attente > 0 || la >= but || e.statique) continue; const arriere = Math.random() < 0.4 - 0.25 * (e.elan ?? 0); o.v = arriere ? 1.05 + 0.13 * Math.random() : 0.84 + 0.12 * Math.random();
        o.s = e.s + (arriere ? -46 : 100 + 25 * Math.random()); if (o.s < 2 || o.s > p.longueur - 6) { o.attente = 2; continue; } o.la = true; la++; o.ev = 0; o.cap = 9; o.d = o.dVise = this.cote(o.s); k = o.s - e.s;
      }
      const pe = (p.lire(p.h, o.s + 2) - p.lire(p.h, o.s - 2)) / 4, mou = o.role?.marche, marche = mou || pe > 0.165, l = o.allure; l.pente += (pe - l.pente) * Math.min(1, m * 2); l.course += ((marche ? 0 : 1) - l.course) * Math.min(1, m * 1.5); l.mains += ((pe > 0.18 || mou ? 1 : 0) - l.mains) * Math.min(1, m * 1.5);
      let vit = Math.max(marche ? 0.7 : 1.5, base * o.v * (l.course > a.course + 0.3 ? 1.1 : 1)); const r = o.role;
      if (r) {
        const q = MathUtils.clamp((e.s - r.s0) / Math.max(1, r.sR - r.s0), 0, 1), kv = melanger(r.k0, r.k1, q), der = r.derive; vit = r.colle !== undefined && e.s >= r.sR ? Math.max(0, a.vitesse + (r.colle - k) * 1.3) : q >= 1 && r.fige !== undefined && e.s < r.fige ? Math.max(0, a.vitesse + (r.k1 - k) * 1.3) : q < 1 ? Math.max(0, a.vitesse + ((r.k1 - r.k0) / Math.max(1, r.sR - r.s0)) * a.vitesse + (kv - k) * 0.8) : base * r.apres;
        o.dVise = der && o.s > der.des ? r.d + der.d * doux(0, 26, o.s - der.des) : r.d; if (e.s > r.fin) { o.role = undefined; o.v = MathUtils.clamp(r.apres, 0.8, 1.2); if (Math.abs(o.dVise) > 1.2) o.dVise = 0.6 * Math.sign(o.dVise); }
      }
      else for (const q of this.autres) if (q !== o && q.la) { const w = q.s - o.s; if (w > 0 && w < 1.5 && Math.abs(q.d - o.d) < 0.45) { vit = Math.min(vit, q.allure.vitesse * (w < 0.9 ? 0.8 : 0.98)); if (place > 0.5) o.dVise = q.d + (q.d > 0 ? -0.9 : 0.9); } }
      // Deux personnes qui se parlent : on les contourne, on ne passe pas entre elles.
      if (!r && e.vers && a.vitesse < 0.5 && k > -14 && k < 2.5) o.dVise = this.dHeros - Math.sign(e.vers[1] - this.dHeros || 1) * 1.5;
      // Le couloir entre la caméra et le coureur reste libre : on y passe vite, un seul à la fois, et sur le côté.
      if (!r && !e.statique && k < -0.7 && k > -9) { if (o.v > 1) { if (k < -7) { if (passe) vit = Math.min(vit, a.vitesse); else passe = true; } else { vit *= 1.22; o.dVise = this.ecart + (place > 0.5 ? 1.5 : 0.95); } } else { vit *= 0.72; o.dVise = this.ecart + (place > 0.5 ? 1.9 : 1.05); } }
      // Au contact du héros : chacun son côté.
      if (!e.statique && k > -3.2 && k < 5.5) { const co = o.d + 0.01 >= this.ecart ? 1 : -1; if (!r && k > -0.7 && k < 3) o.dVise = place > 0.5 ? this.ecart + co * 0.95 : co * 0.62; if (Math.abs(o.d) < 0.9) vise = -co * 0.4; if (k > 0 && k < 1 && Math.abs(o.d - this.ecart) < 0.5) vit = Math.max(vit, a.vitesse * 1.02); }
      // Le héros est arrêté avec quelqu'un : les autres passent dans son dos, jamais entre les deux.
      if (dos && !r && k > -10 && k < 1.5) o.dVise = this.ecart + dos * 1.35;
      for (const x of this.obstacles) if (x.s - o.s < 9 && x.s - o.s > -1.5) o.dVise = x.d;
      let vise_ = o.dVise; const bouge = !(e.statique && !e.joie); if (bouge && c.fondu.value > 0.05 && Math.abs(k) < 60) { const q = this.solides.voie(o, p, o.s, o.d, vise_, Math.max(1, l.vitesse), 0.24, 7); vise_ = q.d; vit = Math.min(vit, q.v); }
      if (e.statique && !e.joie) { l.vitesse = 0; c.debout(d, 0, 0.5 * Math.sin(o.s * 3)); } else { l.vitesse += (vit - l.vitesse) * Math.min(1, m * 3); o.s += l.vitesse * m; }
      o.fige = bouge && l.vitesse < 0.4 && Math.abs(k) < 12 && !r ? (o.fige ?? 0) + m : 0;
      // Écart au sentier : on glisse vers le bord voulu sans jamais marcher de côté, et le corps se tourne vers où il va.
      const ac = 5 * (vise_ - o.d) - 4.4 * o.ev, mx = 0.55 * Math.max(l.vitesse, (o.fige ?? 0) > 0.2 ? 1.1 : 0); o.ev = MathUtils.clamp(o.ev + ac * m, -mx, mx); o.d += o.ev * m; if (bouge && m > 0 && Math.abs(k) < 60) { const w = p.point(o.s, o.d), t = this.solides.pousser(o, w.x, w.z, 0.22, 1.4 * m); if (t.touche) { const ex = t.x - w.x, ez = t.z - w.z; o.d += ex * Math.cos(w.cap) - ez * Math.sin(w.cap); o.s += ex * Math.sin(w.cap) + ez * Math.cos(w.cap); } } k = o.s - e.s;
      const f = Math.min(doux(118, 92, k), doux(-46, -36, k)); const gene = (lent && !r && k < -0.5 && k > -9) || o.fige > 1.3; if (gene && o.fige > 1.3 && c.fondu.value < 0.02) { o.la = false; o.fige = 0; o.attente = 2 + 4 * Math.random(); c.racine.visible = false; continue; } c.fondu.value = gene ? Math.max(0, c.fondu.value - d * 2.4) : Math.min(f, c.fondu.value + d * 1.4); if (k > 128 || k < -47 || o.s > p.longueur - 4) { if (o.role) o.role = undefined; o.la = false; o.attente = 1 + 5 * Math.random(); sortis ||= !!o.jetable; continue; }
      c.racine.visible = c.fondu.value > 0; c.ombrer(Math.abs(k) < 30); const q = p.point(o.s, o.d); const cv = q.cap + Math.atan2(o.ev, Math.max(0.6, l.vitesse)), dc = r?.face && l.vitesse < 0.3 ? 0 : tourne(cv - o.cap), tr = o.cap > 8 ? dc : dc * (1 - Math.exp(-7 * m)); o.cap = o.cap > 8 ? cv : o.cap + tr; l.virage = m > 0 && Math.abs(tr) < 0.2 ? vers(l.virage ?? 0, tr / m, 5, m) : 0; if (r?.face && l.vitesse < 0.3) { const h = this.heros.foulee.racine.position; o.cap += tourne(Math.atan2(h.x - q.x, h.z - q.z) - o.cap) * (1 - Math.exp(-5 * m)); } c.placer(q.x, this.hauteur(q.x, q.z), q.z, o.cap); if (r?.boit) { const b = r.boit; b[0] += m; if (b[0] >= b[1]) { r.boit = undefined; c.finirRepas(); } else if (b[0] > 0) c.consommer('r', 'gourde', b[0], b[1], g => this.son(g === 'levres' ? 'gel' : g, q.x, q.z)); } if (!(e.statique && !e.joie)) { if (l.vitesse < 0.12) c.debout(m, 0, 0); else c.avancer(m, l); }
    }
    this.libre_ = vise; if (sortis) this.autres = this.autres.filter(o => { if (o.la || !o.jetable) return true; this.scene.remove(o.c.racine); o.c.sortirBatons(false); return false; });
  }

  // --- Ce que posent les rencontres
  /** Installe le décor d'une rencontre, vue d'ici. */
  jouer(id: string, sR: number, s: number) { const p = (this.plateaux[id] = new Plateau(this, id, sR, s)); DECORS[id]?.(p); return p; }
  /** `nom` : la forme qui lui donne un corps. `saut` : le coureur peut lui passer dessus ou dessous, c'est l'épreuve. */
  poser(g: Object3D, s: number, nom = '', saut = false) { this.scene.add(g); this.poses.push({ g, s }); if (nom) this.corps.push({ g, nom, saut }); }
  /** Libère les formes propres à cet objet ; ses matières sont partagées ou refaites à la demande. */
  private jeter(o: Object3D) { o.removeFromParent(); o.traverse(x => { const m = x as Mesh; if (m.isMesh && !(m as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh) m.geometry.dispose(); }); }
  relever(s: number, d: number, demi: number, large: number, h: number, rond: boolean) { const q = this.parcours.point(s, d); this.reliefs.push({ x: q.x, z: q.z, c: Math.cos(q.cap), si: Math.sin(q.cap), s, demi, large, h, rond }); }
  /** Hauteur sous un pied : le sol, plus le pont ou la pierre qu'on y a posés. */
  hauteur(x: number, z: number): number {
    let y = this.parcours.poser(x, z); for (const r of this.reliefs) { const dx = x - r.x, dz = z - r.z; if (dx * dx + dz * dz > 16) continue; const u = Math.abs(dx * r.si + dz * r.c), v = Math.abs(dx * r.c - dz * r.si), q = r.rond ? doux(r.demi, r.demi * 0.72, Math.hypot(u, v)) : u < r.demi + 0.35 && v < r.large ? doux(r.demi + 0.35, r.demi, u) : 0; if (q) y = Math.max(y, this.parcours.poser(r.x, r.z) + (r.h - 0) * q + (y - this.parcours.poser(r.x, r.z)) * (1 - q)); } return y;
  }
  /** Où se pose un pied : comme `hauteur`, plus les cailloux du chemin. */
  private appui = (x: number, z: number) => Math.max(this.hauteur(x, z), this.solides.pierre(x, z));
  /** Un vrai bloc de pierre photographié, d'environ un mètre. */
  bloc(k: number): Group { const l: Mesh[] = []; this.modeles.rochers.traverse(o => { if ((o as Mesh).isMesh) l.push(o as Mesh); }); const g = new Group(), o = l[Math.abs(Math.round(k)) % l.length], m = new Mesh(o.geometry.clone(), this.pierre ??= (() => { const q = (o.material as MeshStandardMaterial).clone(), r = this.decor.rocher; q.color.setRGB(r[0] * 1.5, r[1] * 1.5, r[2] * 1.5); q.onBeforeCompile = s => { avecBrume(s); s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 uCible;${TRAME}\nvoid main() {`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${DEGAGER}`); }; q.customProgramCacheKey = () => 'bloc'; return q; })()); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!, t = b.getSize(new Vector3()); m.scale.setScalar(1 / Math.max(t.x, t.y, t.z)); m.position.y = -b.min.y * m.scale.y; m.castShadow = m.receiveShadow = true; g.add(m); return g; }
  private pierre: MeshStandardMaterial | null = null;
  bete(e: Espece, k: number): Bete | null { const m = this.animaux[ROBES[e].modele]; if (!m && ROBES[e].modele) return null; const b = new Bete(m, e, k); this.scene.add(b.racine); this.troupe.push(b); b.s = this.sHeros; return b; }
  retirer(f: Fixe) { this.scene.remove(f.c.racine); this.fixes = this.fixes.filter(u => u !== f); }
  /** Plus tard, au rythme du jeu : une pause suspend l'attente. */
  apres(s: number, f: () => void) { this.mouvements.push({ t: -s, dur: 0.01, maj: u => { if (u >= 1) f(); } }); }
  son(nom: string, x?: number, z?: number) {
    if (!this.entendre) return; if (x === undefined || z === undefined) { this.entendre(nom, 1, 0); return; } const c = this.camera.position, dx = x - c.x, dz = z - c.z, l = Math.hypot(dx, dz), v = this.camera.getWorldDirection(new Vector3()), pl = (dx * -v.z + dz * v.x) / Math.max(1, l) / (Math.hypot(v.x, v.z) || 1); this.entendre(nom, Math.min(1, 7 / Math.max(5, l)), MathUtils.clamp(pl * 0.8, -1, 1));
  }
  gerbe(x: number, z: number, teinte: string, n: number, force: number, y?: number, opaque = 0.5) {
    const y0 = y ?? this.hauteur(x, z), o = { teinte, taille: 0.07 + 0.05 * force, opaque, vie: 0.7 + 0.2 * force, poids: 1.2 + force * 1.6, enfle: 2.4 }; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random(); this.grains.jeter(x + Math.cos(a) * 0.08, y0 + 0.03, z + Math.sin(a) * 0.08, Math.cos(a) * r * force, (0.3 + Math.random()) * force, Math.sin(a) * r * force, o); }
  }
  eau(s: number, large: number, demi: number) { this.vider(s, 0, large * 0.62, demi); const g = ruisseau(this.parcours, s, large, demi), q = this.parcours.point(s); this.poser(g, s); this.son('ruisseau', q.x, q.z); }
  /** Retire herbe, buissons, cailloux et arbres d'un ovale. */
  vider(s: number, d: number, ru: number, rd: number) { const q = this.parcours.point(s, d), P = this.parcours; P.vides.push({ x: q.x, z: q.z, c: Math.cos(q.cap), si: Math.sin(q.cap), ru, rd, s: s + ru }); for (const h of this.herbes) h.refaire(q.x, q.z, Math.max(ru, rd) + 1); for (const o of this.semis) o.retirer(P); this.solides.retirer((x, z) => P.noye(x, z)); }
  /** Un arbre planté exprès, à la teinte des arbres sombres du pays. */
  arbre(s: number, d: number, taille: number) { const q = this.parcours.point(s, d), f = this.decor.vert, c = new Color().setHSL((f[0] + f[1]) / 2, f[2], f[3]); this.arbres?.semis[0].ajouter(new Matrix4().makeScale(taille, taille, taille).setPosition(q.x, this.parcours.poser(q.x, q.z) - 0.1, q.z).toArray(), [c.r, c.g, c.b]); this.dernier.set(1e9, 0, 0); }
  marches(s: number, n: number, pas: number) { this.vider(s + (n * pas) / 2, 0, (n * pas) / 2 + 1, 1.5); this.poser(escalier(this.parcours, s, n, pas, this.decor.pierre), s + n * pas); }
  mare(s: number, d: number, ru: number, rd: number, couleur: string, glace = false) { this.vider(s, d, ru * 1.02, rd * 1.02); this.poser(etendue(this.parcours, s, d, ru, rd, couleur, glace), s + ru); }
  /** Profondeur d'eau à cet endroit. */
  mouille(x: number, z: number): number { for (const o of this.parcours.cuves) { if (!o.prof) continue; const ex = x - o.x, ez = z - o.z, u = (ex * o.si + ez * o.c) / o.ru, v = (ex * o.c - ez * o.si) / o.rd; if (u * u + v * v < 1.5) return o.niveau - this.parcours.poser(x, z); } const k = this.parcours.lits.length ? this.parcours.ravin(x, z) : 0; return k > 0.22 ? k - 0.17 : 0; }
  /** Creuse d'avance le lieu d'une rencontre qui en a besoin. */
  creuser(id: string, sR: number) { const c = CUVES[id], l = LITS[id]; if (c) this.parcours.creuser(id, sR + c.ds, c); if (l) this.parcours.raviner(id, sR + l[0], l[1], l[2]); }
  /** L'eau et la grève d'une cuvette creusée d'avance. */
  remplir(nom: string, peu: string, fond: string, houle: number, plage?: [number, number, number]) { const o = this.parcours.cuves.find(c => c.nom === nom); if (!o) return null; this.vider(o.s, o.d, o.ru * 1.3, o.rd + Math.min(o.marge, 1.4)); if (plage) this.poser(greve(this.parcours, this.textures, o, plage), o.s + o.ru); this.poser(bassin(this.parcours, o, peu, fond, houle), o.s + o.ru); return o; }
  trace(s: number, pts: number[][]) { this.poser(trace(this.parcours, this.textures, s, pts), s + 40); }
  /** Fumée, vapeur ou cendre qui monte d'un point. */
  private cheminees: { x: number; y: number; z: number; s: number; reste?: number }[] = [];
  source(s: number, d: number, teinte: string, n: number, taille: number, a: number) { const q = this.parcours.point(s, d); this.sources.push({ x: q.x, y: this.parcours.poser(q.x, q.z), z: q.z, s, teinte, n, taille, a, reste: 0 }); }
  brumer(k: number, apres: number) { this.brume = { k, jusque: this.sHeros + 95 + apres }; }
  trembler(t: number) { this.secousse = Math.max(this.secousse, t); if (t > 1) this.son('gronde'); }
  enfiler(t: number) { this.apres(t, () => { this.heros.veste.value = 1; this.vestePortee = true; this.equiperHeros(); }); }
  donnerVeste() { this.vestePortee = true; this.heros.veste.value = 0; this.equiperHeros(); }
  private vestePortee = false; private charge: Equipement | null = null;
  /** Ce que porte le coureur : flasques, gels, bâtons, veste roulée, montre. */
  equiperHeros(e: Equipement | null = this.charge) { this.charge = e; if (e) this.heros.equiper({ ...e, veste: e.veste && !this.vestePortee, batons: e.batons && !this.batons, medaille: this.medaille }); }
  private batons = false;
  arroser(t: number) { this.jets.push({ quoi: 'eau', t }); } poudrer(t: number) { this.jets.push({ quoi: 'neige', t }); } cendrer(t: number) { this.jets.push({ quoi: 'cendre', t }); }
  avalanche(s: number, d: number, n: number) { const q = this.parcours.point(s, d), y = this.parcours.poser(q.x, q.z) + 2.3; for (let i = 0; i < n; i++) this.grains.jeter(q.x + (Math.random() - 0.5) * 1.5, y + Math.random() * 0.8, q.z + (Math.random() - 0.5) * 1.5, 0, -0.5 * Math.random(), 0, { teinte: '#f7fafc', taille: 0.1 + 0.14 * Math.random(), opaque: 0.75, vie: 1.1 + Math.random() * 0.6, poids: 2.6, enfle: 0.8 }); }
  /** Le coureur emporte un objet sous lui (la luge). */
  porter(g: Object3D, t: number) { this.suivi = { g, t }; }
  get dHeros() { return this.ecart; } get allantHeros() { return this.vitesse; }
  /** Oublie les rencontres passées, ou toutes quand on change de lieu. */
  private ranger(tout = false) {
    const fini = (s: number, k = 55) => tout || s < this.sHeros - k;
    this.fixes = this.fixes.filter(u => { if (!u.jetable || !fini(u.s)) return true; this.scene.remove(u.c.racine); return false; });
    for (let i = this.parcours.vides.length - 1; i >= 0; i--) if (fini(this.parcours.vides[i].s)) this.parcours.vides.splice(i, 1); this.poses = this.poses.filter(o => { if (!fini(o.s)) return true; this.jeter(o.g); return false; }); this.reliefs = this.reliefs.filter(o => !fini(o.s)); this.obstacles = this.obstacles.filter(o => !fini(o.s)); if (this.corps.some(o => !o.g.parent)) this.corps = this.corps.filter(o => o.g.parent); this.sources = this.sources.filter(o => !fini(o.s, 25));
    for (let i = this.attelages.length - 1; i >= 0; i--) if (tout || this.attelages[i].s < this.sHeros - 60) this.attelages.splice(i, 1);
    this.troupe = this.troupe.filter(b => { if (!fini(b.s)) return true; const l = this.libres.find(q => q.b === b); if (l) l.b = null; b.liberer(); return false; }); if (tout) { this.mouvements.length = 0; this.jets.length = 0; this.suivi = null; this.souffle = 1; this.brume = { k: 1, jusque: -1 }; }
  }
  /** Les animaux qu'on croise sans histoire : ils broutent près du sentier, ou planent au-dessus. */
  private semer_() {
    const p = this.parcours; if (!p.boucle) return; let k = 0; for (const [e, n, ou] of this.decor.libres) for (let g = 0; g < Math.ceil(n / 3); g++) for (let essai = 0; essai < 12; essai++) {
      const s = 200 + hasard(++k, 1, 61) * (p.longueur - 500); if (p.lire(p.village, s) > 0.02 || p.lire(p.foret, s) > 0.12 || (ou === 'crete') !== p.lire(p.crete, s) > 0.4) continue; const cote = hasard(k, 2, 61) < 0.5 ? -1 : 1, d0 = 11 + 14 * hasard(k, 3, 61); for (let i = 0; i < (e === 'aigle' ? 1 + (k % 2) : 3 + Math.floor(3 * hasard(k, 4, 61))); i++) this.libres.push({ s: s + (hasard(k, i, 62) - 0.5) * 26, d: cote * (d0 + 13 * hasard(k, i, 63)), e, b: null }); break;
    }
  }
  private vivre(m: number) {
    for (const l of this.libres) if (!l.b && l.s > this.sHeros - 20 && l.s < this.sHeros + 135) { const q = this.parcours.point(l.s, l.d); if (this.parcours.poser(q.x, q.z) < this.parcours.niveau + 1) { l.s = -1e9; continue; } l.b = this.bete(l.e, Math.round(l.s)); if (!l.b) { l.s = -1e9; continue; } l.b.placer(q.x, q.z, l.s * 1.7).s = l.s; if (l.b.vole) { l.b.cercle = { x: q.x, z: q.z, r: l.e === 'aigle' ? 24 + Math.abs(l.d) * 0.6 : 11 + Math.abs(l.d) * 0.5, t: l.s }; l.b.altitude = this.parcours.poser(q.x, q.z) + (l.e === 'aigle' ? 26 : 10) + Math.abs(l.d) * 0.4; } break; }
    for (const b of this.troupe) { if (!b.vole && !b.but && !b.suit && this.libres.some(l => l.b === b) && Math.random() < m * 0.05) { const a = Math.random() * 6.28; b.but = { x: b.x + Math.cos(a) * 3, z: b.z + Math.sin(a) * 3, v: 0.6 }; } b.maj(m, (x, z) => this.hauteur(x, z), this.solides); }
    for (let i = this.mouvements.length - 1; i >= 0; i--) { const q = this.mouvements[i]; q.t += m; if (q.t < 0) continue; const u = Math.min(1, q.t / q.dur); q.maj(u, m); if (u >= 1) this.mouvements.splice(this.mouvements.indexOf(q), 1); }
    // Les cheminées des maisons proches : un filet qui monte et que le vent couche.
    for (const o of this.cheminees) { if (Math.abs(o.s - this.sHeros - 30) > 75) continue; o.reste = (o.reste ?? 0) + 4.5 * m; while (o.reste > 1) { o.reste--; this.grains.jeter(o.x + (Math.random() - 0.5) * 0.3, o.y, o.z + (Math.random() - 0.5) * 0.3, airs.uVent.value * 0.7 + (Math.random() - 0.5) * 0.2, 1.1 + 0.4 * Math.random(), (Math.random() - 0.5) * 0.3, { teinte: '#e6e8ea', taille: 0.5, opaque: 0.5, vie: 5.5, poids: -2.1, enfle: 4.5 }); } }
    for (const o of this.sources) { if (o.s > this.sHeros + 110) continue; o.reste += o.n * m; while (o.reste > 1) { o.reste--; const a = Math.random() * 6.28; this.grains.jeter(o.x + Math.cos(a) * 0.3 * o.taille, o.y + 0.05, o.z + Math.sin(a) * 0.3 * o.taille, airs.uVent.value * 0.5 + (Math.random() - 0.5) * 0.5, 0.5 + 0.9 * o.taille * Math.random(), (Math.random() - 0.5) * 0.6, { teinte: o.teinte, taille: 0.35 * o.taille, opaque: 0.24 * o.a, vie: 2.6, poids: -0.25, enfle: 5 }); } }
    // Par temps froid, on voit son souffle : une petite nuée à chaque expiration.
    if (this.froid && m > 0) { const f = this.heros.foulee, ess = f.essouffle; this.expire += m * (0.24 + 0.73 * ess); if (this.expire >= 1) { this.expire -= 1; const T = f.racine.getObjectByName('head'); if (T) { const w = T.getWorldPosition(new Vector3()), c = f.racine.rotation.y, sx = Math.sin(c), sz = Math.cos(c), v = this.vitesse * 0.75; for (let i = 0; i < 5; i++) { const r = () => Math.random() - 0.5; this.grains.jeter(w.x + sx * (0.15 + 0.03 * i), w.y + 0.055, w.z + sz * (0.15 + 0.03 * i), sx * (v + 0.5 + 0.2 * i) + r() * 0.2, 0.12 + 0.1 * Math.random(), sz * (v + 0.5 + 0.2 * i) + r() * 0.2, { teinte: '#f3f6f8', taille: 0.055 + 0.05 * ess, opaque: 0.13 + 0.1 * ess, vie: 0.75, poids: -0.1 }); } } } }
    const R = this.heros.foulee.racine, av = new Vector3(Math.sin(this.cap), 0, Math.cos(this.cap)); this.jets = this.jets.filter(j => { j.t -= m; const n = m > 0 ? 1 + Math.floor(m * 90 * Math.random()) : 0; for (let i = 0; i < n; i++) { const r = () => Math.random() - 0.5; if (j.quoi === 'eau') this.grains.jeter(R.position.x + av.x * 0.3 + r() * 0.2, R.position.y + 1.5 + r() * 0.2, R.position.z + av.z * 0.3 + r() * 0.2, r() * 1.4, 0.8 * Math.random(), r() * 1.4, { teinte: '#cfe8f2', taille: 0.035, opaque: 0.8, vie: 0.7, poids: 6 }); else { const nei = j.quoi === 'neige', k = Math.min(1, this.vitesse / 4); this.grains.jeter(R.position.x + r() * 0.5, R.position.y + 0.08, R.position.z + r() * 0.5, -av.x * k + r() * 1.6, 0.4 + 1.3 * Math.random() * k, -av.z * k + r() * 1.6, { teinte: nei ? '#f4f8fc' : this.decor.poussiere, taille: nei ? 0.13 : 0.16, opaque: nei ? 0.5 : 0.3, vie: 1, poids: nei ? 2.4 : 0.6, enfle: 3 }); } } return j.t > 0; });
    for (const a of this.attelages) { const q = a.v ? (a.s -= a.v * m) : (a.s = Math.min(a.s, this.sHeros + 34 + Math.max(0, a.g.userData.sR - this.sHeros) * 1.4)), pose = (o: Object3D | Fixe, ds: number, d: number) => { const w = this.parcours.point(q + ds, d), y = this.parcours.poser(w.x, w.z); if ('c' in o) { o.x = w.x; o.z = w.z; o.cap = w.cap + Math.PI; o.s = q; } else { o.position.set(w.x, y + 0.02, w.z); o.rotation.y = w.cap + Math.PI; } }; pose(a.g, 0, 1.7); pose(a.f, 1.2, 1.7); a.l.forEach((b, i) => { if (!b) return; const w = this.parcours.point(q - 3 - Math.floor(i / 2) * 1.3, 1.35 + (i % 2) * 0.7); const v = a.v || (this.sHeros < a.g.userData.sR ? this.vitesse * 1.4 : 0); b.mener(w.x, w.z, w.cap + Math.PI, v); b.s = q; }); if (a.v && m) this.gerbe(a.g.position.x, a.g.position.z, '#f4f8fc', 1, 0.9); }
  }
  /** Bras des gens au bord du chemin : ils tendent la main, frappent un tambour, secouent une cloche. */
  private mimer(u: Fixe, i: number) {
    const T = airs.uTemps.value + i * 0.37, V = (a: [number, number, number]) => new Vector3(...a), g = u.agite; let l = u.mains?.l ? V(u.mains.l) : null, r = u.mains?.r ? V(u.mains.r) : null;
    let po: Vector3 | undefined; if (u.tendu) { r = new Vector3(-0.12, 1.42 + 0.03 * Math.sin(T * 5), 0.56); po = new Vector3(0.35, 0.35, 0.87); } if (g === 'cloche') { r = new Vector3(-0.3 + 0.08 * Math.sin(T * 11), 1.5 + 0.09 * Math.sin(T * 11), 0.32); } if (g === 'signe') r = new Vector3(-0.38 + 0.16 * Math.sin(T * 6), 1.78, 0.18); if (g === 'tambour') { const b = T * 8.6; l = new Vector3(0.13, 1.0 + 0.16 * Math.abs(Math.sin(b)), 0.42); r = new Vector3(-0.13, 1.0 + 0.16 * Math.abs(Math.cos(b)), 0.42); }
    if (u.serre) { u.c.tendre('l', V(SERRER.l), { paume: V([0, 0, -1]) }); u.c.tendre('r', V(SERRER.r), { paume: V([0, 0, -1]) }); return; }
    u.c.tendre('l', l, g === 'tambour' ? { paume: new Vector3(0, -1, 0) } : {}); u.c.tendre('r', r, po ? { paume: po } : g === 'signe' ? { paume: new Vector3(0.25 * Math.sin(T * 6), 0, 1).normalize() } : g === 'tambour' ? { paume: new Vector3(0, -1, 0) } : {});
  }
  /** Bras du coureur : boire, saluer, taper dans les mains tendues. */
  private bras(e: Etat, m: number) {
    const h = this.heros, l = !e.main ? [] : Array.isArray(e.main[0]) ? (e.main as Main[]) : [e.main as Main], T = (this.tMain += m); const libre = { l: true, r: true }; let mange = false;
    for (const [c, ou, objet] of l) {
      libre[c] = false; const x = c === 'l' ? 1 : -1;
      if (ou === 'bouche') { mange = true; this.tenu[c] = null; libre.l = libre.r = false; h.consommer(c, objet ?? 'gourde', e.tMain ?? T, e.dMain ?? 4, q => this.son(q === 'levres' ? e.bruit ?? 'gel' : q)); continue; }
      if (this.tenu[c] !== (objet ?? null)) h.tenir(c, (this.tenu[c] = objet ?? null));
      if (ou === 'haut') h.tendre(c, new Vector3((0.36 + 0.13 * Math.sin(T * 7)) * x, 1.86, 0.2), { paume: new Vector3(-0.15 * x + 0.25 * Math.sin(T * 7) * x, 0.05, 1).normalize() }); else if (ou === 'pouce') h.tendre(c, new Vector3(0.2 * x, 1.32, 0.46), { axe: new Vector3(0, 1, 0), poing: 1.25 }); else if (ou === 'serrer') h.tendre(c, new Vector3(...SERRER[c]), { paume: new Vector3(0, 0, -1) }); else h.tendre(c, new Vector3(...ou));
    }
    if (!mange) h.finirRepas();
    if (e.tape) {
      let mieux: Fixe | null = null, D = 1.05; const R = h.foulee.racine.position; for (const u of this.fixes) if (u.tendu) { const d = Math.hypot(u.x - R.x, u.z - R.z), k = u.s - e.s; if (k > -0.35 && k < 0.95 && d - k * 0.3 < D + 0.9) { mieux ??= u; if (Math.abs(k - 0.15) < Math.abs(mieux.s - e.s - 0.15)) mieux = u; } }
      if (mieux) { const w = mieux.c.foulee.racine.getObjectByName('middle_01_r')!.getWorldPosition(new Vector3()), dx = w.x - R.x, dz = w.z - R.z, c = Math.cos(this.cap), s = Math.sin(this.cap); libre.l = false; h.tendre('l', new Vector3(dx * c - dz * s, w.y - R.y + 0.02, dx * s + dz * c - 0.03), { paume: new Vector3(0.35, 0.1, 1).normalize() }); if (mieux.s - e.s < 0.28 && mieux.joie < 1) { mieux.joie = 1; mieux.tendu = false; this.son('tape', mieux.x, mieux.z); } }
    }
    for (const c of ['l', 'r'] as const) if (libre[c]) { h.tendre(c, null); if (this.tenu[c]) h.tenir(c, (this.tenu[c] = null)); }
  }
  private leve = 0;
  private filmer(e: Etat, h: { x: number; z: number; cap: number }, sol: number, d: number, fige: boolean) {
    const p = this.parcours, a = e.allure, vit = e.statique ? 0 : a.vitesse, rec = 4.1 + 0.22 * vit, de = this.ecart * (0.5 + 0.42 * doux(1, 2.6, Math.abs(this.ecart))), b = p.point(e.s - rec, -0.5 + de), v = p.point(e.s + 5.5, 0.1 + de * doux(1, 2.6, Math.abs(this.ecart))), lisse = (r: number) => (this.neuf ? 1 : 1 - Math.exp(-r * d));
    // Vue de base : derrière lui, dans la trace du sentier. Tout est exprimé autour du coureur, puis tourné selon la souris.
    const M = this.mise, V0 = this.vue; let vise = this.repos > 0.05 || !this.tenue ? (e.angle ?? 0) : 0; if (e.vers && !e.cadre) { const w = p.point(...e.vers), th = tourne(Math.atan2(w.x - h.x, w.z - h.z) - p.point(e.s).cap), o = [0.8, -0.8].map(q => tourne(th + q - Math.PI)); vise = Math.abs(o[0]) < Math.abs(o[1]) ? o[0] : o[1]; } M.a = vers(M.a, vise, vise ? 1.7 : 1.3, d); M.z = vers(M.z, e.zoom ?? 1, 1.6, d); this.bas = vers(this.bas, e.bas ?? 0, 2, d); if (this.neuf) { M.a = 0; M.z = 1; } const lib = 1 - 0.9 * doux(0.15, 0.6, Math.abs(V0.a)), solCam = p.poser(b.x, b.z), y = Math.max(solCam + 1.35, melanger(solCam, sol, 0.55) + 1.95 + 0.4 * doux(-0.05, -0.2, a.pente)), piv = new Vector3(h.x, sol + 1.15, h.z);
    this.pivot.lerp(piv, lisse(14)); this.recul.lerp(new Vector3(b.x, y, b.z).sub(piv), lisse(5)); this.vise.lerp(new Vector3(v.x, melanger(sol, p.poser(v.x, v.z), 0.55) + 1.02, v.z).sub(piv), lisse(4)); this.neuf = false;
    // La caméra revient d'elle-même derrière lui quelques secondes après qu'on l'a lâchée.
    if (e.joie && !this.tenue && this.repos > 4) { this.but.a += (2.65 - this.but.a) * (1 - Math.exp(-0.9 * d)); this.but.z += (1.05 - this.but.z) * (1 - Math.exp(-0.9 * d)); } else if (!this.tenue && !fige) this.repos += d; const B = this.but, V = this.vue; if (this.repos > 5 && !this.derriere && !e.joie) { const k = 1 - Math.exp(-1.6 * d); B.a -= Math.round(B.a / (2 * Math.PI)) * 2 * Math.PI * (this.repos > 5 && Math.abs(B.a) > Math.PI ? 1 : 0); if (Math.abs(V.a - B.a) > Math.PI) V.a -= Math.round((V.a - B.a) / (2 * Math.PI)) * 2 * Math.PI; B.a -= B.a * k; B.p -= B.p * k; if (this.repos > 90) { B.z += (1 - B.z) * k; if (Math.abs(B.a) + Math.abs(B.p) < 0.02) this.repos = 9; } }
    const but = this.derriere ? { a: Math.PI * 0.93, p: 0.02, z: B.z } : B, k = 1 - Math.exp(-(this.derriere ? 5 : 11) * Math.max(d, 0.001)); V.a += (but.a - V.a) * k; V.p += (but.p - V.p) * k; V.z += (but.z - V.z) * k;
    const A = V.a + M.a * lib, c = Math.cos(A), s = Math.sin(A), t = (w: Vector3) => new Vector3(w.x * c + w.z * s, w.y, -w.x * s + w.z * c), R = t(this.recul), plat = Math.hypot(R.x, R.z), el = MathUtils.clamp(Math.atan2(R.y, plat) + V.p, -0.35, 1.35), dist = R.length() * V.z * M.z, u = 1 / (plat || 1), pos = new Vector3(R.x * u * Math.cos(el) * dist, Math.sin(el) * dist, R.z * u * Math.cos(el) * dist).add(this.pivot);
    // Jamais sous l'herbe ni dans le talus : on garde de l'air sous l'objectif et entre lui et le coureur.
    let mini = -1e9; for (const [q, w] of [[0, 1], [0.3, 0.75], [0.6, 0.45]]) { const x = pos.x + (this.pivot.x - pos.x) * q, z = pos.z + (this.pivot.z - pos.z) * q, g = p.poser(x, z) + 0.75 * w; mini = Math.max(mini, q ? this.pivot.y + (g - this.pivot.y) / (1 - q) : g); }
    const manque = Math.max(0, mini - pos.y); this.haut = manque > this.haut || this.neuve ? manque : this.haut + (manque - this.haut) * (1 - Math.exp(-3 * d)); pos.y += this.haut;
    // Respiration de l'image : à peine perceptible, calée sur la foulée.
    const T = airs.uTemps.value, f = this.heros.foulee.phase * Math.PI * 2, r = e.statique ? 0 : a.course * 0.008, proche = doux(0.1, 0.9, Math.max(Math.abs(V.p), Math.abs(Math.sin(A / 2)) * 0.6)), cible = t(this.vise).multiplyScalar(1 - 0.75 * proche).add(this.pivot); this.mire = vers(this.mire, e.vers ? 1 : 0, 2.2, d); if (e.vers) { const w = p.point(...e.vers), l = Math.min(1, 2.2 / (Math.hypot(w.x - h.x, w.z - h.z) || 1)) * 0.42; this.duo.set((w.x - h.x) * l, -0.22 + (this.leve = vers(this.leve, e.leve ?? 0, 2.2, d)), (w.z - h.z) * l); } cible.lerp(this.duo.clone().add(this.pivot), this.mire * lib);
    this.decal += (this.marge * 0.42 - this.decal) * (1 - Math.exp(-3 * d)); if (this.decal > 0.002) { const W = this.rendu.domElement.width, H = this.rendu.domElement.height; this.camera.setViewOffset(W, H, 0, this.decal * H, W, H); } else if (this.camera.view?.enabled) this.camera.clearViewOffset();
    this.camera.position.set(pos.x + 0.02 * Math.sin(T * 0.7), pos.y + r * Math.sin(f * 2), pos.z + 0.02 * Math.cos(T * 0.53)); this.camera.lookAt(cible); airs.uCible.value.copy(this.heros.foulee.racine.position).setY(this.heros.foulee.racine.position.y + 1.05).sub(this.camera.position); if (this.secousse > 0) { const q = Math.min(1, this.secousse) * 0.011; this.camera.rotation.x += q * (Math.sin(T * 61) + Math.sin(T * 37)); this.camera.rotation.z += q * 0.7 * Math.sin(T * 53); this.camera.position.y += q * 1.4 * Math.sin(T * 47); }
  }
  /**
   * Vol d'un moment à l'autre. Une seule prise de vue : on s'élève au-dessus du coureur, on suit tout le sentier pendant qu'il file en accéléré,
   * puis on redescend derrière lui. La caméra vise la moyenne du sentier, pas chaque virage : le mouvement reste doux.
   */
  private survoler(v: Vol, h: { x: number; z: number }, sol: number, d: number) {
    const p = this.parcours, C = this.camera, L = this.vueLibre, u = v.u, s = this.sHeros, k = doux(0, 0.24, u) * (1 - doux(0.74, 1, u)), vie = Math.min(1, Math.sin(Math.PI * MathUtils.clamp((u - 0.05) / 0.9, 0, 1)) * 1.5), W = MathUtils.clamp(v.dist * 0.12, 40, 330) * vie + 18;
    const moyen = (c: number, l: number) => { const o = new Vector3(); for (let i = -4; i <= 4; i++) { const a = MathUtils.clamp(c + (i / 4) * l, 0, p.longueur - 1), w = p.point(a); o.x += w.x / 9; o.z += w.z / 9; o.y += p.lire(p.h, a) / 9; } return o; };
    const av = moyen(s + W * 1.3, W * 0.8).sub(moyen(s - W * 0.9, W * 0.8)); av.y = 0; if (av.lengthSq() < 1) av.copy(L.d); av.normalize(); const centre = moyen(s, W * 0.6).lerp(new Vector3(h.x, sol, h.z), 0.45);
    if (!L.pret) { const w = C.getWorldDirection(new Vector3()); w.y = 0; L.d.copy(w.normalize()); L.c.set(h.x, sol, h.z); L.pret = true; } const r = 1 - Math.exp(-2.2 * d); L.d.lerp(av, r).normalize(); L.c.lerp(centre, 1 - Math.exp(-4.5 * d));
    const H = 26 + 0.36 * W, pos = L.c.clone().addScaledVector(L.d, -(30 + 0.62 * W)); pos.y = L.c.y + H; for (const q of [0, 0.3, 0.6]) { const x = pos.x + (L.c.x - pos.x) * q, z = pos.z + (L.c.z - pos.z) * q; pos.y = Math.max(pos.y, p.poser(x, z) + 22 * (1 - q)); }
    const but = L.c.clone().addScaledVector(L.d, 0.25 * W), dir = C.getWorldDirection(new Vector3()), loin = C.position.distanceTo(new Vector3(h.x, sol, h.z)) + 3, vue = C.position.clone().addScaledVector(dir, loin), e = k * k * (3 - 2 * k);
    C.position.lerp(pos, e); C.position.y = Math.max(C.position.y, p.poser(C.position.x, C.position.z) + 1.2 + 6 * e); C.lookAt(vue.lerp(but, doux(0, 1, k)));
    const R = this.repere, dist = C.position.distanceTo(new Vector3(h.x, sol, h.z)), g = dist * 0.03; R.visible = dist > 14; R.scale.setScalar(g); R.position.set(h.x, sol + 1.9 * (1 - e), h.z); (R.children[0] as Mesh<never, import('three').MeshBasicMaterial>).material.opacity = doux(14, 40, dist); if (u >= 1) L.pret = false; return e;
  }
  couper(s = this.lieu.depart ?? 3) { this.neuf = this.neuve = true; this.dernier.x = 1e9; this.ecart = this.ev = 0; this.cap = this.parcours.point(s).cap; this.mise = { a: 0, z: 1 }; this.vue = { a: 0, p: 0, z: 1 }; this.but = { a: 0, p: 0, z: 1 }; for (const u of this.fixes) u.c.fondu.value = 1; this.repartir(s); }
  fermer() { this.finition?.liberer(); this.scene.traverse(o => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() : []) x.dispose(); }); Object.values(this.textures).forEach((t: Texture) => t.dispose()); this.env?.dispose(); this.ciel.nuages.dispose(); this.rendu.dispose(); }
}
/** Ce que chaque geste permet de franchir (m). */
const ENJAMBE: Partial<Record<Geste, number>> = { sauter: 1.05, franchir: 1.05, ramper: 1.05, bond: 0.5, luge: 0.3, glisser: 0.3 };
const xz = (q: { x: number; z: number }): [number, number] => [q.x, q.z];

/** Rend la main dès que `ms` millisecondes de calcul sont passées. `image` : attend l'image suivante, pour ne jamais gêner le jeu. */
export function tranche(ms: number, image = false) { const o = { ms, image }; let t = performance.now(); return Object.assign(async () => { if (performance.now() - t < o.ms) return; await new Promise<void>(ok => { if (o.image) requestAnimationFrame(() => setTimeout(ok, 0)); else setTimeout(ok, 0); }); t = performance.now(); }, { o }); }
/** Matière du sentier vu de loin. */
function piste(t: Textures, D: Decor) { const m = new MeshStandardMaterial({ map: t.sol_sentier, vertexColors: true, roughness: 1, envMapIntensity: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); m.color.setRGB(1.18 * D.sentier[0], 1.2 * D.sentier[1], 1.25 * D.sentier[2]); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'simple'; return m; }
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
