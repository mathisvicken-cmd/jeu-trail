// Page de contrôle (hors du jeu publié) : planche de gestes et d'équipements, avec les vraies matières.
import { AmbientLight, Color, DirectionalLight, Fog, GridHelper, OrthographicCamera, Scene, TextureLoader, Vector3, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { airs } from './ciel';
import { Coureur, type Allures } from './coureur';
import { DUREES, type Geste } from './gestes';
import { repeter, type Textures } from './terrain';
const q = new URLSearchParams(location.search), femme = q.get('f') === '1', w = 1600, h = 1000, cases = (q.get('g') ?? 'court,lacet,assis,ramper,etirer,plaquer,hanches,scruter').split(','), n = Math.min(8, cases.length), lignes = Math.ceil(cases.length / 8), vues = (q.get('vues') ?? 'profil,dos').split(','), H = +(q.get('h') ?? 1.12), Y = +(q.get('y') ?? 0.95);
const r = new WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h); r.autoClear = false; r.setClearColor('#b8c8cc'); r.clear();
const s = new Scene(); s.fog = new Fog('#fff', 1, 2); airs.uBrume.value = 0; airs.uBas.value = -9999; airs.uHorizon.value = new Color('#b8c8cc'); s.add(new AmbientLight('#fff', 1.6)); const l = new DirectionalLight('#fff', 3); l.position.set(3, 5, 4); s.add(l); const l2 = new DirectionalLight('#fff', 1.6); l2.position.set(-3, 3, -5); s.add(l2, new GridHelper(4, 20, '#678', '#89a'));
const t: Textures = {}, tl = new TextureLoader(); await Promise.all(['peau', 'peau_f', 'yeux', 'cils', 'sourcils', 'sourcils_f', 'cheveux_short02', 'cheveux_short04', 'cheveux_ponytail01', 'cheveux_braid01', 'cheveux_bob01', 'cheveux_afro01', 'chaussure', 'ecorce'].map(async k => { t[k] = repeter(await tl.loadAsync(`./3d/${k}.webp`), k !== 'chaussure'); }));
const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./3d/${femme ? 'female' : 'male'}${q.get('loin') ? '_loin' : ''}.glb`);
const look: Allures = { femme, peau: '#dca37a', tenue: '#e4572e', short: '#22303a', gilet: q.get('gilet') === '0' ? '' : '#1f5560', accent: '#f2b632', chaussures: '#f2b632', cheveux: '#46301f', casquette: q.get('cap') === '1', coiffure: (q.get('ch') ?? (femme ? 'braid01' : 'short02')) as Allures['coiffure'] };
cases.forEach((nom, i) => {
  const c = new Coureur(g.scene, t, look); s.add(c.racine); c.pres.value = 0.01; const [geste, tt] = nom.split('@'), T = +(tt ?? 0.5);
  if (q.get('eq')) c.equiper({ eau: +(q.get('eau') ?? 500), plein: +(q.get('plein') ?? 500), aliments: { compote: 1, gel: 2, barre: 1 }, batons: q.get('bat') !== '0', veste: q.get('veste') !== '0', montre: true, gilet: !!look.gilet, dossard: 118 });
  if (q.get('porte')) c.veste.value = 1; if (q.get('tenir')) { c.tenir('r', q.get('tenir')); c.tendre('r', q.get('tendre') === 'loin' ? new Vector3(-0.2, 1.3, 0.55) : 'bouche'); }
  for (let k = 0; k < 90; k++) { if (geste === 'court') c.avancer(k < 89 ? 1 / 30 : T, { course: 1, vitesse: 3.2, pente: 0, fatigue: 0, mains: 0, virage: +(q.get('vire') ?? 0) }); else if (geste === 'marche') c.avancer(1 / 30, { course: 0, vitesse: 1.3, pente: 0, fatigue: 0, mains: 0 }); else if (geste === 'stable') c.debout(1 / 30, 0, 0); else { const D = DUREES[geste as Geste]; if (D) { c.gester(geste as Geste, k ? 0 : T * D); if (k > 1) c.gester(geste as Geste, 0.0001); } else c.gester(geste as Geste, 1 / 30); } }
  if (q.get('sbat')) c.sortirBatons(true), c.avancer(0.01, { course: 0, vitesse: 1.3, pente: 0.2, fatigue: 0, mains: 0 });
  vues.forEach((v, j) => {
    const L = w / n, HH = h / lignes / vues.length, cam = new OrthographicCamera((-H * L) / HH, (H * L) / HH, H, -H, 0.1, 30), a = { profil: Math.PI / 2, dos: Math.PI, face: 0, troisquart: 0.65, arriere: Math.PI - 0.6 }[v] ?? +v; cam.position.set(Math.sin(a) * 6, Y + +(q.get('haut') ?? 0.6), Math.cos(a) * 6); cam.lookAt(0, Y, 0);
    const x = (i % 8) * L, y = h - (Math.floor(i / 8) * vues.length + j + 1) * HH; r.setViewport(x, y, L, HH); r.setScissor(x, y, L, HH); r.setScissorTest(true); r.render(s, cam);
  });
  s.remove(c.racine);
});
document.title = 'pret';
