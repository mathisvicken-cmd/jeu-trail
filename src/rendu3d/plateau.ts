import { ACESFilmicToneMapping, AmbientLight, CanvasTexture, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, RepeatWrapping, Scene, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer, type Camera, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { airs, avecBrume } from './ciel';
import { AVANT, Essayeur, FICHES, NORMAL, type Fiche, type Reglages } from './essayeur';
import { chargerMouvements } from './mouvements';
import { repeter, type Textures } from './terrain';

/** Le studio de l'atelier : un sol quadrillé (un carreau = 50 cm), une lumière douce, un coureur. */
const LOOKS = ['peau', 'peau_f', 'yeux', 'cils', 'sourcils', 'sourcils_f', 'cheveux_short02', 'cheveux_short04', 'cheveux_ponytail01', 'cheveux_braid01', 'cheveux_bob01', 'cheveux_afro01', 'chaussure', 'ecorce'];
export type Vue = 'face' | 'profil' | 'dos' | 'trois-quarts';
export const ANGLES: Record<Vue, number> = { face: 0, profil: -Math.PI / 2, dos: Math.PI, 'trois-quarts': -0.7 };
export class Studio {
  readonly scene = new Scene(); readonly r: WebGLRenderer; private soleil = new DirectionalLight('#fff3dd', 3.1); private sol = new Group(); private t: Textures = {}; private m: Partial<Record<'male' | 'female', Object3D>> = {}; E: Essayeur | null = null;
  constructor(readonly canvas: HTMLCanvasElement) {
    const r = (this.r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })); r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap; r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    const s = this.scene; s.background = new Color('#b9c9cc'); s.fog = new Fog('#fff', 1, 2); airs.uBrume.value = 0; airs.uBas.value = -9999; airs.uHorizon.value = new Color('#b9c9cc');
    const l = this.soleil; l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.012; const k = l.shadow.camera; k.left = k.bottom = -1.7; k.right = k.top = 1.7; k.near = 0.5; k.far = 14; s.add(l, l.target, new HemisphereLight('#dfeefa', '#8d8468', 1.7), new AmbientLight('#fff', 0.35)); const d = new DirectionalLight('#cfe2ff', 0.9); d.position.set(-4, 3, -5); s.add(d);
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#c9c3b2'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#a49d8a'; x.lineWidth = 5; x.strokeRect(0, 0, 256, 256); const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(80, 80); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
    const m = new MeshStandardMaterial({ map: t, roughness: 1 }); m.onBeforeCompile = avecBrume; const p = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), m); p.receiveShadow = true; this.sol.add(p); s.add(this.sol);
  }
  async charger(): Promise<void> {
    const tl = new TextureLoader(), g = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); await Promise.all([chargerMouvements(), ...LOOKS.map(async k => { this.t[k] = repeter(await tl.loadAsync(`./3d/${k}.webp`), k !== 'chaussure'); }), ...(['male', 'female'] as const).map(async n => { this.m[n] = (await g.loadAsync(`./3d/${n}.glb`)).scene; })]);
  }
  /** Met un geste en place, au tout début de l'élan. */
  poser(F: Fiche, r: Reglages): Essayeur { if (this.E) { this.E.c.sortirBatons(false); this.scene.remove(this.E.c.racine); } const E = (this.E = new Essayeur(this.m[r.femme ? 'female' : 'male']!, this.t, F, r)); this.scene.add(E.c.racine); if (F.batons || r.batons) { E.c.sortirBatons(false); E.c.sortirBatons(true); E.pas(1 / 600); } return E; }
  /** Où est le coureur, à hauteur de taille. */ get centre() { const R = this.E!.c.foulee.racine.position; return new Vector3(R.x, R.y + 0.95, R.z); }
  /** Triangles et appels de dessin de la dernière image. */ get poids() { const i = this.r.info.render; return { triangles: i.triangles, appels: i.calls }; }
  dessiner(cam: Camera) {
    const E = this.E!, R = E.c.foulee.racine.position; E.c.racine.updateMatrixWorld(true); this.soleil.position.set(R.x + 2.6, R.y + 5, R.z + 3.4); this.soleil.target.position.copy(R); const q = 0.5; this.sol.position.set(Math.round(R.x / q) * q, Math.round(R.z / q) * q * E.pente, Math.round(R.z / q) * q); this.sol.rotation.x = -Math.atan(E.pente); this.r.render(this.scene, cam);
  }
}
/** Pour les contrôles : une planche d'images, une ligne par vue. `zoom` : demi-hauteur filmée, en mètres. */
export function planche(S: Studio, id: string, r: Partial<Reglages>, o: { vues: (Vue | number)[]; t0?: number; t1?: number; n: number; zoom?: number; y?: number; w: number; h: number; vers?: [number, number]; haut?: number }): void {
  const F = FICHES.find(f => f.id === id)!, E = S.poser(F, { ...NORMAL, ...r }), n = o.n, L = o.vues.length, W = o.w / n, H = o.h / L, z = o.zoom ?? 1.05; S.r.setPixelRatio(1); S.r.setSize(o.w, o.h, false); S.r.setScissorTest(true); const a = o.t0 ?? 0, b = o.t1 ?? F.dur;
  for (let i = 0; i < n; i++) { const t = AVANT + a + ((b - a) * i) / Math.max(1, n - 1); while (E.t < t - 1e-4) E.pas(1 / 60);
    o.vues.forEach((v, j) => { const an = (typeof v === 'number' ? v : ANGLES[v]) + E.cap, C = S.centre; C.y += (o.y ?? 0.95) - 0.95; if (o.vers) C.add(new Vector3(o.vers[0], 0, o.vers[1])); const c = new OrthographicCamera((-z * W) / H, (z * W) / H, z, -z, 0.1, 30); c.position.set(C.x + Math.sin(an) * 6, C.y + (o.haut ?? 0.5), C.z + Math.cos(an) * 6); c.lookAt(C); const y = o.h - (j + 1) * H; S.r.setViewport(i * W, y, W, H); S.r.setScissor(i * W, y, W, H); S.dessiner(c); }); }
  S.r.setScissorTest(false);
}
export { PerspectiveCamera };
