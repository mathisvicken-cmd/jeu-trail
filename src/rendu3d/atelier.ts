// Page de contrôle (hors du jeu publié) : planche de poses du coureur, vue de dos et de profil.
import { AmbientLight, Color, DirectionalLight, GridHelper, Group, Mesh, MeshStandardMaterial, OrthographicCamera, Scene, SkinnedMesh, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { cadence, Foulee, type Allure } from './foulee';
const q = new URLSearchParams(location.search), n = 8, w = 1600, h = 1000;
const r = new WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h);
const s = new Scene(); s.background = new Color('#b8c8cc'); s.add(new AmbientLight('#fff', 1.4)); const l = new DirectionalLight('#fff', 3); l.position.set(3, 5, -4); s.add(l);
const COUL: Record<string, string> = { peau: '#c98d6b', haut: '#e4552f', short: '#26333b', gilet: '#1c5a66', chaussettes: '#eee', chaussures: '#f3b32f', casquette: '#fff', yeux: '#fff' };
const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(q.get('glb') ?? '/3d/male.glb');
const a: Allure = { course: +(q.get('course') ?? 1), vitesse: +(q.get('v') ?? 3.2), pente: +(q.get('pente') ?? 0), fatigue: +(q.get('fat') ?? 0), mains: +(q.get('mains') ?? 0) };
const cheveux = q.get('cheveux') ?? 'short02', cap = q.get('cap') === '1';
g.scene.traverse(o => { const m = o as Mesh; if (!m.isMesh) return; m.frustumCulled = false; m.visible = m.name.startsWith('cheveux') ? m.name === 'cheveux_' + cheveux && !cap : m.name !== 'casquette' || cap; m.material = new MeshStandardMaterial({ color: COUL[m.name] ?? '#43301f', roughness: 0.8, side: 2, vertexColors: false }); });
const f = new Foulee(g.scene); f.sol = (_x, z) => z * a.pente;
const groupe = new Group(); groupe.add(g.scene); s.add(groupe);
const sol = new GridHelper(4, 20, '#678', '#89a'); sol.rotation.x = -Math.atan(a.pente); s.add(sol);
r.autoClear = false; r.clear();
const T = a.vitesse / cadence(a), H = 1.12;
for (let i = 0; i < n; i++) for (let v = 0; v < 2; v++) {
  f.pose(i / n, a, T);
  const cam = new OrthographicCamera(-H * (w / n) / (h / 2), H * (w / n) / (h / 2), H, -H, 0.1, 20);
  if (v) { cam.position.set(6, 0.95, 0); cam.lookAt(0, 0.95, 0); } else { cam.position.set(0, 1.9, -6); cam.lookAt(0, 0.9, 0); }
  r.setViewport(i * w / n, v ? 0 : h / 2, w / n, h / 2); r.setScissor(i * w / n, v ? 0 : h / 2, w / n, h / 2); r.setScissorTest(true); r.render(s, cam);
}
Object.assign(window as object, { f, cadence }); void SkinnedMesh; document.title = 'pret';
