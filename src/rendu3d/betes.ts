import { AnimationMixer, Box3, BufferAttribute, Color, ConeGeometry, CylinderGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Vector3, type AnimationClip, type Bone, type Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { hasard } from './bruit';
import { avecBrume } from './ciel';
import { Quadrupede } from './quadrupede';
import { Oiseau, type Volant } from './oiseau';
import type { Solides } from './solides';

/** Un modèle, plusieurs robes : la vache brune des Alpes, la chèvre des falaises, le chamois, le husky… */
export type Espece = 'vache' | 'cheval' | 'mouton' | 'chevre' | 'chamois' | 'chien' | 'husky' | 'renard' | 'chat' | 'cochon' | 'lama' | 'aigle' | 'goeland';
interface Robe { modele: string; haut: number; /** Couleur d'un point : position de 0 à 1 (long, haut, côté) et couleur du modèle. */ peindre?: (c: Color, x: number, y: number, z: number, k: number) => void; cornes?: number; allure?: number; /** Vitesse de pointe (m/s) et accélération (m/s²). */ vmax?: number; elan?: number; /** Demi-largeur et demi-longueur du corps, en part de la hauteur. */ large?: number; long?: number }
/** Ces modèles regardent vers +X : on les tourne vers l'avant du jeu (+Z). */
const DE_COTE = new Set(['chien', 'loup', 'chat']);
const noir = new Color('#1d1a19'), blanc = new Color('#efe9de');
export const ROBES: Record<Espece, Robe> = {
  vache: { modele: 'vache', haut: 1.52, elan: 1.2, peindre: (c, _x, y, _z, k) => { const l = c.r + c.g; if (c.r > 0.55 && c.b > 0.25) return; c.set(l < 0.3 ? '#3d281c' : '#7d5133').multiplyScalar(0.8 + 0.4 * k); if (y < 0.12) c.lerp(noir, 0.7); }, cornes: 0.3 },
  cheval: { modele: 'cheval', haut: 1.9, peindre: (c, _x, _y, _z, k) => { c.multiplyScalar(0.85 + 0.3 * k); } },
  mouton: { modele: 'mouton', haut: 0.92 },
  chevre: { modele: 'mouton', haut: 0.86, peindre: (c, x, y, _z, k) => { c.set(k > 0.5 ? '#efe6d4' : '#a87b52'); if (y < 0.35 || x > 0.85) c.lerp(new Color('#4a3527'), 0.55); }, cornes: 0.3 },
  chamois: { modele: 'cheval', haut: 0.9, vmax: 10, elan: 7, peindre: (c, x, y, _z, k) => { c.set('#6a4a30').multiplyScalar(0.9 + 0.2 * k); if (y < 0.42) c.lerp(new Color('#3a2a20'), 0.75); if (x > 0.86) c.lerp(blanc, 0.6); }, cornes: 0.2 },
  chien: { modele: 'chien', haut: 0.62, vmax: 9, elan: 7, peindre: (c, x, y) => { c.copy(noir); if (y < 0.3 || (x > 0.62 && x < 0.76) || (x > 0.9 && y > 0.7) || x < 0.06) c.copy(blanc); } },
  husky: { modele: 'loup', haut: 0.78, vmax: 9, elan: 6, peindre: (c, x, y) => { c.set(y > 0.55 ? '#4a5058' : '#e8ebee'); if (x > 0.9 && y > 0.6) c.set('#eef1f4'); } },
  renard: { modele: 'loup', haut: 0.46, vmax: 9, elan: 7, peindre: (c, x, y) => { c.set(y < 0.28 ? '#2b1d18' : '#c8622a'); if (x < 0.1 || (x > 0.78 && y < 0.62)) c.set('#f1ece4'); } },
  chat: { modele: 'chat', haut: 0.42, vmax: 7, elan: 7 },
  cochon: { modele: 'cochon', haut: 0.86 },
  lama: { modele: 'lama', haut: 1.65 },
  aigle: { modele: '', haut: 0.3 }, goeland: { modele: '', haut: 0.2 },
};
export interface Modele { scene: Object3D; animations: AnimationClip[] }
const EN_VOL = new Set<Espece>(['aigle', 'goeland']);

/** Un animal posé sur le décor : il broute, marche, court ou plane. */
export class Bete {
  readonly racine = new Group(); private mixer: AnimationMixer; private clips: Record<string, AnimationClip> = {}; private joue = ''; private corps: Object3D; private haut = 0; private r = 0; private oiseau: Oiseau | null = null; private roulis = 0; private tour_ = 0; readonly vole: boolean;
  x = 0; z = 0; cap = 0; vitesse = 0; /** Point visé, en mètres dans le monde. */ but: { x: number; z: number; v: number; fini?: () => void } | null = null;
  /** Point suivi en permanence, avec la vitesse de ce point : l'animal cale son allure dessus. */ suit: (() => { x: number; z: number; v: number; cap?: number }) | null = null;
  altitude = 0; /** Hauteur de son perchoir. */ appui = 0; private perche = 0; nom = ''; cercle: { x: number; z: number; r: number; t: number } | null = null; s = 0; private pattes: Quadrupede | null = null; /** Demi-largeur et demi-longueur du corps (m). */ large = 0.2; long = 0.4; private penche = 0; /** Point que l'animal regarde. */ oeil: (() => { x: number; z: number }) | null = null; private mene = false; private sens = 1;
  constructor(m: Modele | undefined, readonly espece: Espece, k: number) {
    if (EN_VOL.has(espece) || !m) { this.vole = true; this.oiseau = new Oiseau(espece as Volant); this.corps = this.oiseau.groupe; this.mixer = new AnimationMixer(this.corps); this.racine.rotation.order = 'YXZ'; this.racine.add(this.corps); this.long = 0.3; return; }
    const R = ROBES[espece], o = this.corps = clone(m.scene), h = hasard(k, 3, 700); this.vole = false; this.racine.add(o); this.mixer = new AnimationMixer(o);
    for (const a of m.animations) this.clips[a.name] = a; this.anime(this.clips.Idle ? 'Idle' : 'Flying'); this.mixer.setTime(0); if (DE_COTE.has(R.modele)) o.rotation.y -= Math.PI / 2; o.updateMatrixWorld(true);
    const b = new Box3().setFromObject(o, true), t = b.getSize(new Vector3()), ech = (R.haut * (0.92 + 0.16 * h)) / t.y; o.scale.multiplyScalar(ech); o.updateMatrixWorld(true); const c = new Box3().setFromObject(o, true); o.position.set(-(c.min.x + c.max.x) / 2, -c.min.y, -(c.min.z + c.max.z) / 2);
    { const T = c.getSize(new Vector3()); this.large = Math.min(0.5, T.x * 0.42); this.long = T.z * 0.42; }
    o.traverse(x => {
      const q = x as Mesh; if (!q.isMesh) return; q.castShadow = q.receiveShadow = true; q.frustumCulled = false; const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.8 });
      const g = (q.geometry = q.geometry.clone()), P = g.getAttribute('position'), C = g.getAttribute('color'), K = new Float32Array(P.count * 3), col = new Color(); g.computeBoundingBox();
      // Les axes du modèle : le plus long est la longueur, le côté est celui où il est symétrique.
      const v = new Vector3(), M = q.matrixWorld; const bb = new Box3(); for (let i = 0; i < P.count; i++) bb.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(M)); const T = bb.getSize(new Vector3());
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M).sub(bb.min).divide(T); if (C) col.fromBufferAttribute(C, i); else col.set('#888'); R.peindre?.(col, v.z, v.y, v.x, h); K.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new BufferAttribute(K, 3));
      mat.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPoil;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPoil=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPoil;float hp(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}').replace('#include <color_fragment>', '#include <color_fragment>\n{vec3 a=normalize(abs(vPoil)+.01);float n=hp(floor(vPoil*vec3(90.,90.,26.)))*.5+hp(floor(vPoil*vec3(34.,34.,11.)))*.5;diffuseColor.rgb*=.84+.32*n;}'); }; mat.customProgramCacheKey = () => 'poil'; q.material = mat;
    });
    if (Quadrupede.possible(o)) this.pattes = new Quadrupede(this.racine);
    this.mixer.setTime(h * 5);
    if (R.cornes) { const tete = this.os(/head/i); if (tete) for (const s of [-1, 1]) { const f = R.haut, c1 = new Mesh(new CylinderGeometry(0.004 * f, 0.016 * f, 0.15 * f, 6).translate(0, 0.07 * f, 0), mats.corne), c2 = new Mesh(new ConeGeometry(0.006 * f, 0.07 * f, 6), mats.corne); c2.position.set(0, 0.16 * f, -0.012); c2.rotation.x = -0.8; c1.add(c2); const w = tete.getWorldPosition(new Vector3()); c1.position.set(w.x + s * 0.045 * f, w.y + 0.06 * f, w.z - 0.0); c1.rotation.set(-0.25, 0, -s * 0.28); c1.castShadow = true; this.racine.add(c1); this.racine.updateMatrixWorld(true); tete.attach(c1); } }
  }
  private os(r: RegExp): Bone | null { let q: Bone | null = null; this.corps.traverse(o => { if (!q && (o as Bone).isBone && r.test(o.name) && !/end/i.test(o.name)) q = o as Bone; }); return q; }
  private anime(n: string) { if (this.joue === n || !this.clips[n]) return; const a = this.mixer.clipAction(this.clips[n]), b = this.joue ? this.mixer.clipAction(this.clips[this.joue]) : null; a.reset().play(); if (b) a.crossFadeFrom(b, 0.3, false); this.joue = n; }
  placer(x: number, z: number, cap: number) { this.x = x; this.z = z; this.cap = cap; return this; }
  /** Attelé : un autre décide de sa place ; ses pattes suivent. */
  mener(x: number, z: number, cap: number, v: number) { this.mene = true; this.placer(x, z, cap); this.vitesse = v; }
   maj(dt: number, sol: (x: number, z: number) => number, solides?: Solides) {
    const R = ROBES[this.espece];
    if (this.vole) return this.planer(dt, sol);
    const cap0 = this.cap; if (dt > 0 && !this.mene) this.courir(dt, solides); this.mene = false; const w = dt > 0 ? tourne(this.cap - cap0) / dt : 0; this.virage += (w - this.virage) * (1 - Math.exp(-10 * dt));
    this.perche += (this.appui - this.perche) * (1 - Math.exp(-6 * dt)); const q = this.pattes, a = Math.max(0.2, this.long * 0.7), si = Math.sin(this.cap), co = Math.cos(this.cap), av = sol(this.x + si * a, this.z + co * a), ar = sol(this.x - si * a, this.z - co * a), pente = MathUtils.clamp(-Math.atan2(av - ar, 2 * a), -0.6, 0.6);
    this.penche = this.pose ? this.penche + (pente - this.penche) * (1 - Math.exp(-9 * dt)) : pente; this.pose = true; this.racine.position.set(this.x, (av + ar + 2 * sol(this.x, this.z)) / 4 + this.perche, this.z); this.racine.rotation.set(this.penche, this.cap, 0, 'YXZ');
    // L'animation de repos (respirer, brouter) laisse la place aux pattes calculées dès qu'il bouge.
    q?.relever(); this.mixer.timeScale = R.allure ?? 1; this.mixer.update(dt);
    q?.retenir(); if (q) { const o = this.oeil?.(); q.regard = o && Math.hypot(o.x - this.x, o.z - this.z) < 9 ? MathUtils.clamp(tourne(Math.atan2(o.x - this.x, o.z - this.z) - this.cap), -1, 1) * 0.8 : 0; q.maj(dt, Math.max(0, this.vitesse), this.virage, (x, z) => sol(x, z) + this.perche); }
  }
  private pose = false; private virage = 0;
  /** Il accélère, tourne et freine comme un corps qui a un poids : jamais de demi-tour sur place à pleine vitesse, jamais à travers un obstacle. */
  private courir(dt: number, solides?: Solides) {
    const R = ROBES[this.espece], elan = R.elan ?? 2.5, but = this.suit?.() ?? this.but; let v = 0, cap = this.cap;
    if (but) {
      let dx = but.x - this.x, dz = but.z - this.z; const d = Math.hypot(dx, dz), suivi = this.suit ? (but as { v: number; cap?: number }) : null;
      if (suivi) { // À côté du coureur : il vise un point qui avance, donc il court avec lui au lieu de lui courir après.
        const c = suivi.cap ?? this.cap, fx = Math.sin(c), fz = Math.cos(c), long = dx * fx + dz * fz, trav = dx * fz - dz * fx; v = MathUtils.clamp(suivi.v + long * 1.4, 0, Math.min(R.vmax ?? 6, suivi.v + 3.5)); if (d > 0.25 || suivi.v > 0.3) { const devant = Math.max(1.2, v * 0.55); cap = c + Math.atan2(trav, devant + Math.max(0, long)); if (long < -0.4 && suivi.v < 0.3) { v = 0; cap = this.cap; } } if (suivi.v < 0.15 && d < 0.6) { v = 0; cap = this.oeil ? Math.atan2(this.oeil().x - this.x, this.oeil().z - this.z) : c; }
      } else if (d < Math.max(0.3, this.vitesse * 0.12)) { const f = this.but?.fini; this.but = null; f?.(); }
      else { v = Math.min((but as { v: number }).v, Math.sqrt(2 * elan * 0.5 * d) + 0.1); cap = Math.atan2(dx, dz); }
      if (v > 0.1 && solides) { const e = solides.contourner(this, this.x, this.z, cap, Math.max(1, v * 0.7), this.large + 0.12, this.sens); if (e.d) { cap += e.d; this.sens = Math.sign(e.d); } v = Math.min(v, e.v); }
    }
    this.vitesse += MathUtils.clamp(v - this.vitesse, -elan * 1.4 * dt, elan * dt); const e = tourne(cap - this.cap), wm = Math.min(4.5, 7 / Math.max(0.6, this.vitesse) + (R.elan && R.elan < 2 ? -1 : 0)), arret = this.vitesse < 0.15; if (!arret || Math.abs(e) > 0.35) this.cap += MathUtils.clamp(e * 5, -wm, wm) * dt * (arret ? 0.5 : 1); const cale = Math.max(0.15, Math.cos(e)); if (Math.abs(e) > 0.6) this.vitesse *= 1 - (1 - cale) * Math.min(1, 3 * dt);
    this.x += Math.sin(this.cap) * this.vitesse * dt; this.z += Math.cos(this.cap) * this.vitesse * dt; if (solides && !this.appui) { const q = solides.pousser(this, this.x, this.z, this.large, 2.5 * dt); this.x = q.x; this.z = q.z; }
  }
  /** Fond sur un point (la main tendue), puis repart avec ce qu'il a pris. */
  piquer(vers: () => Vector3, dur: number, fini: () => void) { this.fonce = { de: new Vector3(this.x, this.haut, this.z), vers, t: 0, dur, fini }; }
  private fonce: { de: Vector3; vers: () => Vector3; t: number; dur: number; fini: () => void } | null = null; private vue = new Vector3();
  /** Il vole à sa vitesse, le bec devant : plus le virage est serré, plus il penche et ralentit. */
  private planer(dt: number, sol: (x: number, z: number) => number) {
    const o = this.oiseau!; this.tour_ += dt; if (this.fonce) return this.fondre(dt, o); let penche = 0; const c = this.cercle;
    if (c) { if (!this.r) this.r = c.r; const veut = c.r * (1 + 0.14 * Math.sin(this.tour_ * 0.21 + this.s)); this.r += MathUtils.clamp(veut - this.r, -3.2 * dt, 3.2 * dt); const v = Math.min(o.croisiere, Math.sqrt(9.8 * this.r * 0.85)); c.t += (dt * v) / this.r; this.x = c.x + Math.cos(c.t) * this.r; this.z = c.z + Math.sin(c.t) * this.r; const dx = this.x - this.vue.x, dz = this.z - this.vue.z, vu = Math.hypot(dx, dz); this.cap = this.r && dt > 0 && vu > 0.5 * v * dt && vu < 40 * dt ? Math.atan2(dx, dz) : -c.t; this.vue.set(this.x, 0, this.z); penche = Math.atan((v * v) / (9.8 * this.r)); this.vitesse = v; }
    const vise = Math.max(this.altitude, sol(this.x, this.z) + 1.7), h0 = this.haut; this.haut = this.haut ? this.haut + MathUtils.clamp((vise - this.haut) * 0.9, -3.4, 2.2) * dt : vise; const vy = dt > 0 ? (this.haut - h0) / dt : 0; this.roulis += (penche - this.roulis) * (1 - Math.exp(-2.5 * dt)); if (this.pose === false) { this.roulis = penche; this.pose = true; }
    this.penche += (MathUtils.clamp(-vy / Math.max(4, this.vitesse), -0.4, 0.4) - this.penche) * (1 - Math.exp(-3 * dt)); this.racine.position.set(this.x, this.haut + 0.25 * Math.sin(this.tour_ * 0.6), this.z); this.racine.rotation.set(this.penche, this.cap, this.roulis); o.maj(dt, this.roulis, vy > 0.5 || (c ? this.r < 5 : false));
  }
  private fondre(dt: number, o: Oiseau) {
    const f = this.fonce!; f.t += dt; const b = f.vers(), u = f.t / f.dur, p0 = new Vector3(this.x, this.haut, this.z), p = new Vector3();
    // Une courbe plongeante jusqu'à la main, puis il file tout droit en remontant.
    if (u < 1) { const m = f.de.clone().lerp(b, 0.62); m.y = b.y + (f.de.y - b.y) * 0.12; p.copy(f.de).multiplyScalar((1 - u) ** 2).addScaledVector(m, 2 * u * (1 - u)).addScaledVector(b, u * u); this.vue.copy(b).sub(m).setY(0).normalize().multiplyScalar(6); } else { if (u - dt / f.dur < 1) f.fini(); p.copy(p0).addScaledVector(this.vue, dt); p.y += Math.min(3.2, (f.t - f.dur) * 2.6 + 0.4) * dt; if (f.t > f.dur + 9) { this.fonce = null; const t = -this.cap; this.r = 30; this.cercle = { x: p.x - 30 * Math.cos(t), z: p.z - 30 * Math.sin(t), r: 30, t }; this.altitude = p.y; } }
    const d = p.clone().sub(p0), h = Math.hypot(d.x, d.z); if (dt > 0 && h > 1e-4) { const c = Math.atan2(d.x, d.z), w = tourne(c - this.cap); this.cap += w * (1 - Math.exp(-9 * dt)); this.roulis += (MathUtils.clamp(-w * 1.2, -0.9, 0.9) - this.roulis) * (1 - Math.exp(-5 * dt)); this.penche += (MathUtils.clamp(-d.y / h, -0.7, 0.7) - this.penche) * (1 - Math.exp(-7 * dt)); } this.x = p.x; this.z = p.z; this.haut = p.y; this.racine.position.copy(p); this.racine.rotation.set(this.penche, this.cap, this.roulis); o.maj(dt, this.roulis, u > 0.72);
  }
  /** Content : la queue bat. */ set joie(x: number) { if (this.pattes) this.pattes.joie = x; }
  liberer() { this.racine.removeFromParent(); if (this.oiseau) { this.oiseau.liberer(); return; } this.mixer.stopAllAction(); this.corps.traverse(o => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as MeshStandardMaterial).dispose(); } }); }
}
const tourne = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const mats = { corne: (() => { const m = new MeshStandardMaterial({ color: '#4a4038', roughness: 0.6 }); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'objet'; return m; })() };
