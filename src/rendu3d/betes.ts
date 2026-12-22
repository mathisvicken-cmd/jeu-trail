import { AnimationMixer, Box3, BufferAttribute, Color, ConeGeometry, CylinderGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Vector3, type AnimationClip, type Bone, type Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { hasard } from './bruit';
import { avecBrume } from './ciel';

/** Un modèle, plusieurs robes : la vache brune des Alpes, la chèvre des falaises, le chamois, le husky… */
export type Espece = 'vache' | 'cheval' | 'mouton' | 'chevre' | 'chamois' | 'chien' | 'husky' | 'renard' | 'chat' | 'cochon' | 'lama' | 'aigle' | 'goeland';
interface Robe { modele: string; haut: number; /** Couleur d'un point : position de 0 à 1 (long, haut, côté) et couleur du modèle. */ peindre?: (c: Color, x: number, y: number, z: number, k: number) => void; cornes?: number; allure?: number }
const noir = new Color('#1d1a19'), blanc = new Color('#efe9de');
export const ROBES: Record<Espece, Robe> = {
  vache: { modele: 'vache', haut: 1.52, peindre: (c, _x, y, _z, k) => { const l = c.r + c.g; if (c.r > 0.55 && c.b > 0.25) return; c.set(l < 0.3 ? '#3d281c' : '#7d5133').multiplyScalar(0.8 + 0.4 * k); if (y < 0.12) c.lerp(noir, 0.7); }, cornes: 0.3 },
  cheval: { modele: 'cheval', haut: 1.9, peindre: (c, _x, _y, _z, k) => { c.multiplyScalar(0.85 + 0.3 * k); } },
  mouton: { modele: 'mouton', haut: 0.92 },
  chevre: { modele: 'mouton', haut: 0.86, peindre: (c, x, y, _z, k) => { c.set(k > 0.5 ? '#efe6d4' : '#a87b52'); if (y < 0.35 || x > 0.85) c.lerp(new Color('#4a3527'), 0.55); }, cornes: 0.3 },
  chamois: { modele: 'cheval', haut: 0.9, peindre: (c, x, y, _z, k) => { c.set('#6a4a30').multiplyScalar(0.9 + 0.2 * k); if (y < 0.42) c.lerp(new Color('#3a2a20'), 0.75); if (x > 0.86) c.lerp(blanc, 0.6); }, cornes: 0.2 },
  chien: { modele: 'chien', haut: 0.62, peindre: (c, x, y) => { c.copy(noir); if (y < 0.3 || (x > 0.62 && x < 0.76) || (x > 0.9 && y > 0.7) || x < 0.06) c.copy(blanc); } },
  husky: { modele: 'loup', haut: 0.78, peindre: (c, x, y) => { c.set(y > 0.55 ? '#4a5058' : '#e8ebee'); if (x > 0.9 && y > 0.6) c.set('#eef1f4'); } },
  renard: { modele: 'loup', haut: 0.46, peindre: (c, x, y) => { c.set(y < 0.28 ? '#2b1d18' : '#c8622a'); if (x < 0.1 || (x > 0.78 && y < 0.62)) c.set('#f1ece4'); } },
  chat: { modele: 'chat', haut: 0.42 },
  cochon: { modele: 'cochon', haut: 0.86 },
  lama: { modele: 'lama', haut: 1.65 },
  aigle: { modele: 'aigle', haut: 0.7, allure: 0.55 },
  goeland: { modele: 'aigle', haut: 0.5, peindre: (c, _x, _y, z) => { if (c.r > 0.5 && c.b < 0.25) { c.set('#e8a62c'); return; } c.set(Math.abs(z - 0.5) > 0.44 ? '#2a2d31' : Math.abs(z - 0.5) > 0.12 ? '#c9d0d6' : '#fbfbf8'); }, allure: 0.9 },
};
export interface Modele { scene: Object3D; animations: AnimationClip[] }
const EN_VOL = new Set<Espece>(['aigle', 'goeland']);

/** Un animal posé sur le décor : il broute, marche, court ou plane. */
export class Bete {
  readonly racine = new Group(); private mixer: AnimationMixer; private clips: Record<string, AnimationClip> = {}; private joue = ''; private corps: Object3D; private haut = 0; private r = 0; readonly vole: boolean;
  x = 0; z = 0; cap = 0; vitesse = 0; /** Point visé, en mètres dans le monde. */ but: { x: number; z: number; v: number; fini?: () => void } | null = null; suit: (() => { x: number; z: number; v: number }) | null = null; altitude = 0; /** Hauteur de son perchoir. */ appui = 0; private perche = 0; nom = ''; cercle: { x: number; z: number; r: number; t: number } | null = null; s = 0;
  constructor(m: Modele, readonly espece: Espece, k: number) {
    const R = ROBES[espece], o = this.corps = clone(m.scene), h = hasard(k, 3, 700); this.vole = EN_VOL.has(espece); this.racine.add(o); this.mixer = new AnimationMixer(o);
    for (const a of m.animations) this.clips[a.name] = a; this.anime(this.clips.Idle ? 'Idle' : 'Flying'); this.mixer.setTime(h * 5); o.updateMatrixWorld(true);
    const b = new Box3().setFromObject(o, true), t = b.getSize(new Vector3()), ech = (R.haut * (0.92 + 0.16 * h)) / t.y; o.scale.multiplyScalar(ech); o.updateMatrixWorld(true); const c = new Box3().setFromObject(o, true); o.position.set(-(c.min.x + c.max.x) / 2, this.vole ? 0 : -c.min.y, -(c.min.z + c.max.z) / 2);
    o.traverse(x => {
      const q = x as Mesh; if (!q.isMesh) return; q.castShadow = q.receiveShadow = true; q.frustumCulled = false; const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.8 });
      const g = (q.geometry = q.geometry.clone()), P = g.getAttribute('position'), C = g.getAttribute('color'), K = new Float32Array(P.count * 3), col = new Color(); g.computeBoundingBox();
      // Les axes du modèle : le plus long est la longueur, le côté est celui où il est symétrique.
      const v = new Vector3(), M = q.matrixWorld; const bb = new Box3(); for (let i = 0; i < P.count; i++) bb.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(M)); const T = bb.getSize(new Vector3());
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M).sub(bb.min).divide(T); if (C) col.fromBufferAttribute(C, i); else col.set('#888'); R.peindre?.(col, v.z, v.y, v.x, h); K.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new BufferAttribute(K, 3));
      mat.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPoil;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPoil=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPoil;float hp(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}').replace('#include <color_fragment>', '#include <color_fragment>\n{vec3 a=normalize(abs(vPoil)+.01);float n=hp(floor(vPoil*vec3(90.,90.,26.)))*.5+hp(floor(vPoil*vec3(34.,34.,11.)))*.5;diffuseColor.rgb*=.84+.32*n;}'); }; mat.customProgramCacheKey = () => 'poil'; q.material = mat;
    });
    if (R.cornes) { const tete = this.os(/head/i); if (tete) for (const s of [-1, 1]) { const f = R.haut, c1 = new Mesh(new CylinderGeometry(0.004 * f, 0.016 * f, 0.15 * f, 6).translate(0, 0.07 * f, 0), mats.corne), c2 = new Mesh(new ConeGeometry(0.006 * f, 0.07 * f, 6), mats.corne); c2.position.set(0, 0.16 * f, -0.012); c2.rotation.x = -0.8; c1.add(c2); const w = tete.getWorldPosition(new Vector3()); c1.position.set(w.x + s * 0.045 * f, w.y + 0.06 * f, w.z - 0.0); c1.rotation.set(-0.25, 0, -s * 0.28); c1.castShadow = true; this.racine.add(c1); this.racine.updateMatrixWorld(true); tete.attach(c1); } }
  }
  private os(r: RegExp): Bone | null { let q: Bone | null = null; this.corps.traverse(o => { if (!q && (o as Bone).isBone && r.test(o.name) && !/end/i.test(o.name)) q = o as Bone; }); return q; }
  private anime(n: string) { if (this.joue === n || !this.clips[n]) return; const a = this.mixer.clipAction(this.clips[n]), b = this.joue ? this.mixer.clipAction(this.clips[this.joue]) : null; a.reset().play(); if (b) a.crossFadeFrom(b, 0.3, false); this.joue = n; }
  placer(x: number, z: number, cap: number) { this.x = x; this.z = z; this.cap = cap; return this; }
  maj(dt: number, sol: (x: number, z: number) => number) {
    const but = this.suit?.() ?? this.but; let v = 0;
    if (this.cercle) { const c = this.cercle; this.r = this.r ? this.r + (c.r - this.r) * (1 - Math.exp(-1.4 * dt)) : c.r; c.t += dt * Math.min(1.2, 3.4 / this.r + 0.1); this.x = c.x + Math.cos(c.t) * this.r; this.z = c.z + Math.sin(c.t) * this.r; this.cap = -c.t; this.racine.rotation.z = 0.3; }
    else if (but) { const dx = but.x - this.x, dz = but.z - this.z, d = Math.hypot(dx, dz); if (d < 0.35) { if (this.but && !this.suit) { const f = this.but.fini; this.but = null; f?.(); } } else { v = Math.min(but.v, d * 1.6); let e = Math.atan2(dx, dz) - this.cap; e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI; this.cap += e * (1 - Math.exp(-5 * dt)); this.x += Math.sin(this.cap) * v * dt; this.z += Math.cos(this.cap) * v * dt; } }
    this.vitesse += (v - this.vitesse) * (1 - Math.exp(-5 * dt)); const R = ROBES[this.espece], q = this.vitesse / R.haut;
    if (!this.vole) { const n = q > 2 && this.clips.Run ? 'Run' : this.vitesse > 0.15 ? (this.clips.WalkSlow ? 'WalkSlow' : this.clips.Walking ? 'Walking' : 'Idle') : 'Idle'; this.anime(n); this.mixer.timeScale = n === 'Idle' ? 1 : n === 'Run' ? Math.max(0.6, q * 0.32) : Math.max(0.5, q * (this.clips.Walking ? 1.05 : 1.5)); } else this.mixer.timeScale = R.allure ?? 1;
    this.perche += (this.appui - this.perche) * (1 - Math.exp(-6 * dt)); this.mixer.update(dt); const y = this.vole ? (this.haut = this.haut ? this.haut + (this.altitude - this.haut) * (1 - Math.exp(-1.6 * dt)) : this.altitude) : sol(this.x, this.z) + this.perche + (!this.clips.WalkSlow && !this.clips.Walking && this.vitesse > 0.2 ? Math.abs(Math.sin(performance.now() * 0.011)) * 0.05 : 0);
    this.racine.position.set(this.x, y, this.z); this.racine.rotation.y = this.cap; if (!this.vole) { const a = 0.3 * R.haut, av = sol(this.x + Math.sin(this.cap) * a, this.z + Math.cos(this.cap) * a), ar = sol(this.x - Math.sin(this.cap) * a, this.z - Math.cos(this.cap) * a); this.racine.rotation.order = 'YXZ'; this.racine.rotation.x = MathUtils.clamp(-Math.atan2(av - ar, 2 * a), -0.6, 0.6); }
  }
  liberer() { this.racine.removeFromParent(); this.mixer.stopAllAction(); this.corps.traverse(o => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as MeshStandardMaterial).dispose(); } }); }
}
const mats = { corne: (() => { const m = new MeshStandardMaterial({ color: '#4a4038', roughness: 0.6 }); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'objet'; return m; })() };
