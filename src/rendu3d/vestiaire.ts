import { chargerMouvements } from './mouvements';
import { ACESFilmicToneMapping, DirectionalLight, Fog, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, TextureLoader, WebGLRenderer, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { airs } from './ciel';
import { Coureur, type Allures } from './coureur';
import type { Equipement } from './equipement';
import type { Geste } from './gestes';
import { repeter, type Textures } from './terrain';

/** Lumière de chaque fond : d'où vient le soleil (vu de l'objectif), sa couleur, celle du ciel et du sol. */
const LUMIERES: Record<string, { soleil: [number, number, number]; teinte: string; force: number; ciel: string; sol: string; doux: number; exposition: number }> = {
  melezes: { soleil: [-3.2, 4.2, 3.4], teinte: '#ffdcae', force: 4.4, ciel: '#bcd2ea', sol: '#7a7a4a', doux: 2.1, exposition: 0.95 },
  calanques: { soleil: [-3, 5, 3], teinte: '#fff0d2', force: 4.6, ciel: '#bfdcf4', sol: '#b0a386', doux: 2.2, exposition: 0.92 },
  volcan: { soleil: [3.4, 3.2, 3], teinte: '#ffd3a8', force: 4.2, ciel: '#cfc6dc', sol: '#6a4a40', doux: 1.9, exposition: 0.95 },
  bureau: { soleil: [-3, 4.4, 3.2], teinte: '#ffe6c0', force: 4, ciel: '#c4d6ea', sol: '#7a7a52', doux: 2.1, exposition: 0.95 },
  soiree: { soleil: [-1.2, 2.2, 4.2], teinte: '#ffc58a', force: 3.1, ciel: '#8ba4d4', sol: '#4b5444', doux: 1.9, exposition: 0.98 },
  blanche: { soleil: [3, 2.8, 3.2], teinte: '#ffd2b4', force: 3.6, ciel: '#c9cdee', sol: '#cfd0e2', doux: 2.6, exposition: 0.92 },
};
/** Ce que la caméra regarde : hauteur visée, distance, place à l'écran (0 à gauche, 1 à droite), angle du coureur. */
export type Vue = 'menu' | 'entier' | 'visage' | 'buste' | 'pieds' | 'dos' | 'loin';
const VUES: Record<Vue, { y: number; dist: number; ou: number; tour: number }> = {
  menu: { y: 1.2, dist: 4.1, ou: 0.7, tour: -0.32 }, entier: { y: 1.12, dist: 4.3, ou: 0.22, tour: 0.38 }, visage: { y: 1.52, dist: 1.75, ou: 0.22, tour: 0.42 }, buste: { y: 1.25, dist: 2.25, ou: 0.22, tour: 0.3 }, pieds: { y: 0.42, dist: 2.1, ou: 0.22, tour: 0.75 }, dos: { y: 1.2, dist: 2.7, ou: 0.22, tour: 2.75 }, loin: { y: 1.15, dist: 5.2, ou: 0.14, tour: 0.45 },
};
const COMMUNES = ['yeux', 'cils', 'chaussure'], CORPS = { homme: ['peau', 'sourcils'], femme: ['peau_f', 'sourcils_f'] };
/** Le coureur seul, en 3D, posé dans une image du pays. Sert au menu, au choix du coureur et au sac. */
export class Vestiaire {
  private rendu: WebGLRenderer; private scene = new Scene(); private camera = new PerspectiveCamera(34, 16 / 9, 0.1, 40); private soleil = new DirectionalLight(); private contre = new DirectionalLight('#ffffff', 1.4); private ciel = new HemisphereLight();
  private c: Coureur | null = null; private look = ''; private eq = ''; private t: Textures = {}; private modeles: Record<string, Object3D> = {}; private image = 0; private avant = 0; private clos = false;
  private v = { ...VUES.menu }; private but: Vue = 'menu'; private tourne = 0; private tourneBut = 0; private regard = 0; private regardBut = 0; private geste: { nom: Geste | 'joie' | 'court'; reste: number } | null = null; private repos = 6; private demande = 0; private miroir = 1; pret = false;
  constructor(private canvas: HTMLCanvasElement, private surPret: () => void = () => {}) {
    const r = this.rendu = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); r.toneMapping = ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.setClearColor(0, 0);
    this.scene.fog = new Fog('#fff', 1, 2); const s = this.soleil; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 0.5, far: 20 }); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.012; s.shadow.radius = 3;
    const sol = new Mesh(new PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.42, color: '#1a1a24' })); sol.receiveShadow = true; this.scene.add(sol, s, s.target, this.contre, this.contre.target, this.ciel); this.taille(); this.eclairer('melezes', false);
    addEventListener('resize', this.taille); this.avant = performance.now(); this.image = requestAnimationFrame(this.boucle);
  }
  private taille = () => { const c = this.canvas, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; this.rendu.setPixelRatio(Math.min(devicePixelRatio, 1.6)); this.rendu.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); };
  eclairer(pays: string, miroir: boolean) { const L = LUMIERES[pays] ?? LUMIERES.melezes; this.miroir = miroir ? -1 : 1; this.soleil.userData.p = L.soleil; this.soleil.color.set(L.teinte); this.soleil.intensity = L.force; this.ciel.color.set(L.ciel); this.ciel.groundColor.set(L.sol); this.ciel.intensity = L.doux; this.contre.color.set(L.ciel); this.rendu.toneMappingExposure = L.exposition; }
  cadrer(v: Vue) { if (v !== this.but) { this.but = v; this.tourneBut = 0; if (this.geste?.nom === 'scruter') this.geste.reste = Math.min(this.geste.reste, 0.3); } }
  /** Le joueur fait tourner son coureur à la souris. */
  tourner(dx: number) { this.tourneBut += dx * 0.011; this.repos = 5; }
  regarder(x: number) { this.regardBut = Math.max(-0.7, Math.min(0.7, x)); }
  /** En tenue de ville, c'est quelqu'un qui nous parle : il nous regarde, pas la souris. */ private civil = false;
  /** Bouche ouverte de 0 à 1, pour celui qui parle. */ bouche: () => number = () => 0;
  jouer(nom: Geste | 'joie' | 'court', duree = 2.2) { this.geste = { nom, reste: duree }; this.c?.refaire(); this.repos = 5 + Math.random() * 4; }
  async habiller(look: Allures, eq: Equipement | null) {
    const cle = JSON.stringify(look), ce = JSON.stringify(eq); if (cle === this.look && ce === this.eq) return; const n = ++this.demande, g = look.femme ? 'female' : 'male';
    if (cle !== this.look || !this.c) {
      const tl = new TextureLoader(), noms = [...COMMUNES, ...CORPS[look.femme ? 'femme' : 'homme'], `cheveux_${look.coiffure}`];
      // Le modèle contient toutes les coiffures : une image absente ne sert qu'aux coiffures cachées.
      await Promise.all([chargerMouvements(), ...noms.filter(k => !this.t[k]).map(async k => { this.t[k] = repeter(await tl.loadAsync(`./3d/${k}.webp`), k !== 'chaussure', 8); }), this.modeles[g] ? null : new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./3d/${g}.glb`).then(m => { this.modeles[g] = m.scene; })]);
      if (this.clos || n !== this.demande) return; const vieux = this.c, c = new Coureur(this.modeles[g], this.t, look); c.pres.value = 0.01; this.scene.add(c.racine); c.debout(0.016, 0, 0); this.c = c; this.look = cle; this.eq = ''; this.civil = !!look.pantalon; if (vieux) this.scene.remove(vieux.racine); else c.fondu.value = 0;
    }
    if (ce !== this.eq && this.c) { this.eq = ce; if (!look.pantalon) this.c.equiper(eq ?? { dossard: look.dossard, eau: 0, plein: 0, aliments: {}, batons: false, veste: false, montre: false, gilet: !!look.gilet }); }
    if (!this.pret) { this.pret = true; this.surPret(); }
  }
  private boucle = (t: number) => {
    if (this.clos) return; this.image = requestAnimationFrame(this.boucle); if (document.hidden || !this.c) { this.avant = t; return; }
    const d = Math.min(0.05, (t - this.avant) / 1000); this.avant = t; const c = this.c, B = VUES[this.but], v = this.v, k = 1 - Math.exp(-3.6 * d); v.y += (B.y - v.y) * k; v.dist += (B.dist - v.dist) * k; v.ou += (B.ou - v.ou) * k; v.tour += (B.tour - v.tour) * k; this.tourne += (this.tourneBut - this.tourne) * (1 - Math.exp(-7 * d)); this.regard += (this.regardBut - this.regard) * (1 - Math.exp(-3 * d));
    c.fondu.value = Math.min(1, c.fondu.value + d * 2.2); c.parler(this.bouche()); airs.uTemps.value += d; airs.uBrume.value = 0; airs.uBas.value = -9999; airs.uCible.value.set(0, 0, 0); airs.uPluie.value = 0;
    // Il ne reste jamais figé : de temps en temps, un petit geste.
    if ((this.repos -= d) < 0 && !this.geste) { const l: (Geste | 'joie')[] = this.but === 'visage' || this.but === 'buste' || this.but === 'dos' ? ['hanches'] : ['hanches', 'scruter', 'etirer', 'lacet']; this.jouer(l[Math.floor(Math.random() * (this.but === 'pieds' ? 2 : l.length))], 3.2); }
    const g = this.geste; if (g && (g.reste -= d) < 0) this.geste = null;
    if (!g) c.debout(d, 0, this.civil ? this.regard * 0.2 : this.regard); else if (g.nom === 'joie') c.debout(d, 1, 0); else if (g.nom === 'court') c.avancer(d, { course: 1, vitesse: 3.1, pente: 0, fatigue: 0, mains: 0 }); else c.gester(g.nom, d);
    // L'œil est à 1,45 m, comme dans l'image du fond. Il s'approche ; le fond grossit d'autant (voir --zoom).
    const demi = Math.tan((17 * Math.PI) / 180) * v.dist, x = (v.ou - 0.5) * 2 * demi * this.camera.aspect, oeil = v.dist > 3.4 ? 1.45 : 1.45 + (v.y + 0.12 - 1.45) * Math.min(1, (3.4 - v.dist) / 1.2), S = this.soleil.userData.p as [number, number, number];
    c.placer(0, 0, 0, v.tour + this.tourne); this.camera.position.set(-x, oeil, v.dist); this.camera.lookAt(-x, v.y, 0);
    this.soleil.position.set(S[0] * this.miroir * 1.6, S[1] * 1.6, S[2] * 1.6); this.contre.position.set(-S[0] * this.miroir, 3, -4); this.rendu.render(this.scene, this.camera);
  };
  /** Combien le fond doit grossir pour suivre l'approche. */
  get zoom() { return 1 + Math.max(0, 4.3 - VUES[this.but].dist) * 0.075; }
  fermer() { this.clos = true; cancelAnimationFrame(this.image); removeEventListener('resize', this.taille); this.rendu.dispose(); this.rendu.forceContextLoss(); }
}
