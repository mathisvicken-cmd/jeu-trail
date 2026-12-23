import { Bone, MathUtils, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { orienter } from './prises';
import type { Repere, Volume } from './volume';

/**
 * La foulée, calculée et non enregistrée : elle s'adapte à la vitesse, à la pente et à la fatigue.
 * 1. Des courbes d'angles (hanche, genou, pied) décrivent la course, la marche et la marche en côte.
 * 2. Pendant l'appui, l'avant du pied est cloué au sol ; la jambe est recalculée pour y arriver. Aucun glissement possible.
 * Repère du coureur : +Z devant, +Y en haut, +X à sa gauche. Un cycle = deux appuis ; phase 0 = pose du pied gauche.
 */
export interface Allure {
  /** 0 = marche, 1 = course. */ course: number;
  /** Vitesse au sol (m/s). */ vitesse: number;
  /** Pente (0,2 = 20 %). */ pente: number;
  /** 0 = frais, 1 = à bout. */ fatigue: number;
  /** 0 à 1 : mains en appui sur les cuisses, dans le raide. */ mains: number;
  /** Virage en cours, en radians par seconde : le buste se penche, la tête regarde où l'on va. > 0 : à gauche. */ virage?: number;
}
/**
 * Pose complète, en mètres et en radians, dans le repère du coureur, pour un bassin à 0,93 m :
 * hanches (hauteur, avant, côté), inclinaison du bassin, du dos, de la tête, rotation du buste, de la tête,
 * puis chevilles gauche et droite (x, y, z, inclinaison du pied) et mains gauche et droite (x, y, z),
 * enfin la part des mains posées sur la tête, puis sur les genoux (0 à 1).
 */
export type Posture = readonly number[];
/** Ce que vise une main, dans le repère du coureur. Avec `axe` ou `paume`, `but` est le creux de la main ; sinon c'est le poignet. */
export interface Bras { but: Vector3; poids: number; /** Sens de l'objet tenu : le pouce pointe vers là. */ axe?: Vector3 | null; /** Direction que regarde la paume. */ paume?: Vector3 | null; /** Épaisseur de l'objet. */ rayon?: number; /** Distance de la main au bout de l'objet : ce bout-là reste où il doit être, même si l'objet penche. */ bout?: number; /** Cassure permise du poignet avant que l'objet ne penche (radians). */ souple?: number; /** Où part le coude. */ coude?: Vector3 | null; /** Doigts : 0 tendus, 1 fermés. */ poing?: number | null }
type Courbe = readonly (readonly [number, number])[];
/** Courbe périodique lisse passant par les points donnés (Hermite, tangentes de Catmull-Rom). */
export function lire(c: Courbe, x: number): number {
  const n = c.length; x -= Math.floor(x);
  let i = n - 1; while (i >= 0 && c[i][0] > x) i--;
  const g = (k: number): [number, number] => { const t = Math.floor(k / n), p = c[k - t * n]; return [p[0] + t, p[1]]; };
  const [a, b, d, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)], h = d[0] - b[0], t = (x - b[0]) / h;
  const m0 = ((d[1] - a[1]) / (d[0] - a[0])) * h, m1 = ((e[1] - b[1]) / (e[0] - b[0])) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * d[1] + (t3 - t2) * m1;
}
interface Modele {
  /** Part du cycle au sol. */ appui: number;
  hanche: Courbe; genou: Courbe; /** Inclinaison du pied sur l'horizontale, talon levé = négatif. */ pied: Courbe;
  /** Hauteur du bassin (m) autour de sa moyenne, sur un pas. */ rebond: Courbe; epaule: Courbe; coude: Courbe;
}
// Angles en degrés, fraction du cycle. Ordres de grandeur des études de marche et de course sur tapis.
const COURSE: Modele = {
  appui: 0.34,
  hanche: [[0, 34], [0.12, 22], [0.24, 4], [0.36, -11], [0.44, -8], [0.55, 14], [0.68, 40], [0.8, 50], [0.9, 43]],
  genou: [[0, 15], [0.13, 41], [0.25, 32], [0.36, 17], [0.46, 48], [0.58, 92], [0.68, 101], [0.8, 68], [0.92, 20]],
  pied: [[0, 7], [0.05, 1], [0.17, 0], [0.24, -14], [0.34, -46], [0.44, -84], [0.56, -104], [0.68, -76], [0.82, -14], [0.93, 9]],
  rebond: [[0, 0.008], [0.3, -0.036], [0.66, 0.012], [0.85, 0.034]],
  epaule: [[0, -48], [0.1, -44], [0.3, -16], [0.5, 14], [0.62, 11], [0.82, -20]],
  coude: [[0, 92], [0.25, 86], [0.5, 118], [0.75, 100]],
};
const MARCHE: Modele = {
  appui: 0.62,
  hanche: [[0, 27], [0.12, 22], [0.3, 6], [0.5, -10], [0.62, -3], [0.75, 21], [0.87, 31]],
  genou: [[0, 5], [0.13, 18], [0.36, 7], [0.5, 14], [0.62, 40], [0.73, 61], [0.86, 30], [0.95, 5]],
  pied: [[0, 20], [0.09, 0], [0.32, 0], [0.44, -12], [0.62, -58], [0.74, -36], [0.87, 8], [0.95, 21]],
  rebond: [[0, -0.016], [0.5, 0.017]],
  epaule: [[0, -24], [0.25, -5], [0.5, 19], [0.75, 3]],
  coude: [[0, 22], [0.5, 42]],
};
const COTE: Modele = {
  appui: 0.64,
  hanche: [[0, 56], [0.15, 47], [0.35, 24], [0.55, 4], [0.66, 14], [0.8, 48], [0.92, 60]],
  genou: [[0, 52], [0.15, 47], [0.35, 26], [0.52, 12], [0.64, 34], [0.76, 76], [0.88, 72]],
  pied: [[0, 4], [0.08, 0], [0.4, 0], [0.52, -14], [0.64, -46], [0.76, -36], [0.9, 2]],
  rebond: [[0, -0.02], [0.6, 0.02]],
  epaule: [[0, -26], [0.25, -4], [0.5, 26], [0.75, 6]],
  coude: [[0, 48], [0.5, 74]],
};
const R = MathUtils.DEG2RAD, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
const doux = (a: number, b: number, x: number) => MathUtils.smoothstep(x, a, b);

/** Matrice de repère : 1er axe = direction de l'os, 2e = axe de pliure. */
function repere(dir: Vector3, axe: Vector3, m: Matrix4): Matrix4 {
  const d = dir.clone().normalize(), a = axe.clone().addScaledVector(d, -axe.dot(d)).normalize();
  return m.makeBasis(d, a, new Vector3().crossVectors(d, a));
}
const DOIGTS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
interface Phalange { /** Pouce couché dans le plan de la paume, main à plat. */ couche?: Quaternion; o: Bone; d: number; i: number; axe: Vector3; ecart: Vector3 }
/** Pliure de chaque phalange (radians) : main relâchée, puis main fermée. L'auriculaire se ferme plus que l'index, comme en vrai. */
const RELACHE = [[0.2, 0.18, 0.15], [0.3, 0.38, 0.22], [0.38, 0.46, 0.27], [0.44, 0.52, 0.3], [0.46, 0.54, 0.32]], SERRE = [[0.62, 0.55, 0.5], [1.12, 1.35, 0.72], [1.24, 1.42, 0.78], [1.3, 1.46, 0.8], [1.32, 1.46, 0.82]];
interface Os { os: Bone; dir: Vector3; axe: Vector3; repos: Quaternion; long: number }

/** Cadence naturelle (cycles par seconde) et longueur de foulée pour une allure. */
export function cadence(a: Allure): number {
  const marche = 0.62 + 0.27 * a.vitesse, course = 1.22 + 0.052 * a.vitesse;
  return MathUtils.lerp(marche * (1 - 0.1 * doux(0.1, 0.3, a.pente)), course * (1 + 0.12 * doux(0.06, 0.25, Math.abs(a.pente))) * (1 - 0.03 * a.fatigue), a.course);
}

export class Foulee {
  phase = Math.random(); private temps = Math.random() * 100;
  private os: Record<string, Bone> = {}; private membres: Record<string, Os> = {};
  private jambe: number; private mollet: number; private haut: number; private pointe: Vector3; private hanche: Vector3;
  private gq = new Map<Object3D, Quaternion>();
  /** Hauteur du sol sous un point (repère du monde). Par défaut : plat. */
  sol: (x: number, z: number) => number = () => 0;
  /** Le même sol sans les cailloux : le bassin ne sursaute pas à chaque pierre. */ base: ((x: number, z: number) => number) | null = null;
  /** Pose de pied, pour la poussière et le son. */
  surAppui: (cote: 1 | -1) => void = () => {};
  /** Gestes des bras par-dessus n'importe quelle pose : saluer, boire, taper dans une main. */
  readonly bras: Record<'l' | 'r', Bras> = { l: { but: new Vector3(), poids: 0 }, r: { but: new Vector3(), poids: 0 } };
  private cheville = 0;
  /** Tête renversée en arrière, en radians : pour boire. */ leve = 0; /** Bâtons : ils décident où vont les mains, avant tout autre geste. */ batons: (() => void) | null = null; /** Appelé une fois le buste et la tête en place, juste avant les bras. */ avantBras: (() => void) | null = null;
  /** Les lèvres, par rapport à l'os de la tête. */ bec = new Vector3(0, -0.031, 0.113); private paumes: Record<'l' | 'r', { q: Quaternion; f: Vector3; n: Vector3; t: Vector3; long: number }>; private doigts: Record<'l' | 'r', Phalange[]> = { l: [], r: [] }; private ferme = { l: 0.4, r: 0.4 }; private evase = { l: 0, r: 0 };
  /** Le volume du corps, que les bras contournent. */ volume: Volume | null = null; private reperes = new Map<string, Repere>();

  private depart = new Map<Bone, [Quaternion, Vector3]>();
  /** Remet le corps dans la pose du modèle, le temps d'y accrocher un objet. */
  repos() { for (const [o, [q, p]] of this.depart) { o.quaternion.copy(q); o.position.copy(p); } this.racine.updateMatrixWorld(true); }
  constructor(public racine: Object3D) {
    racine.updateMatrixWorld(true);
    racine.traverse(o => { if ((o as Bone).isBone) { this.os[o.name] = o as Bone; this.depart.set(o as Bone, [o.quaternion.clone(), o.position.clone()]); } });
    const p = (n: string) => racine.worldToLocal(this.os[n].getWorldPosition(new Vector3()));
    const membre = (n: string, fin: string, axe: Vector3) => { const dir = p(fin).sub(p(n)); this.membres[n] = { os: this.os[n], dir: dir.clone().normalize(), axe, long: dir.length(), repos: new Quaternion().setFromRotationMatrix(repere(dir, axe, new Matrix4())).invert() }; };
    this.paumes = {} as typeof this.paumes; for (const c of ['l', 'r'] as const) {
      membre('thigh_' + c, 'calf_' + c, X); membre('calf_' + c, 'foot_' + c, X);
      const pli = new Vector3().crossVectors(p('lowerarm_' + c).sub(p('upperarm_' + c)), p('hand_' + c).sub(p('lowerarm_' + c))).normalize();
      membre('upperarm_' + c, 'lowerarm_' + c, pli); membre('lowerarm_' + c, 'hand_' + c, pli);
      // La paume au repos : direction des doigts, du pouce, et de la paume elle-même.
      { const h = p('hand_' + c), f = p('middle_01_' + c).sub(h), long = f.length(); f.normalize(); const t = p('index_01_' + c).sub(p('pinky_01_' + c)); t.addScaledVector(f, -t.dot(f)).normalize(); this.paumes[c] = { f, t, n: new Vector3().crossVectors(f, t).multiplyScalar(c === 'l' ? 1 : -1), long, q: orienter(f, t).invert() }; }
      // Doigts : chaque phalange a son axe et sa course. Le pouce, lui, vient en face de la base de l'annulaire.
      const { n: nP } = this.paumes[c], face = p('ring_01_' + c).lerp(p('middle_01_' + c), 0.4).addScaledVector(nP, 0.035);
      DOIGTS.forEach((d, j) => { for (let i = 1; i <= 3; i++) {
        const o = this.os[`${d}_0${i}_${c}`]; if (!o) continue; const ici = p(`${d}_0${i}_${c}`), suiv = i < 3 ? p(`${d}_0${i + 1}_${c}`).sub(ici) : p(`${d}_03_${c}`).sub(p(`${d}_02_${c}`)); suiv.normalize();
        this.doigts[c].push({ o, d: j, i: i - 1, axe: new Vector3().crossVectors(suiv, d === 'thumb' ? face.clone().sub(ici).normalize() : nP).normalize(), ecart: nP, couche: d === 'thumb' && i === 1 ? (() => { const t = p('thumb_03_' + c).sub(ici).normalize(), x = t.clone().addScaledVector(nP, -t.dot(nP) - 0.12).normalize(); return new Quaternion().setFromUnitVectors(t, x); })() : undefined });
      } });
    }
    this.jambe = this.membres.thigh_l.long; this.mollet = this.membres.calf_l.long;
    this.hanche = p('thigh_l').sub(p('pelvis')); this.haut = p('thigh_l').y;
    this.pointe = p('ball_l').sub(p('foot_l')); this.hauteurPointe = p('ball_l').y; this.cheville = p('foot_l').y;
  }
  private hauteurPointe: number;

  private global(o: Object3D | null): Quaternion { return (o && this.gq.get(o)) || new Quaternion(); }
  /** Donne à un os une orientation dans le repère du coureur. */
  private poser(n: string, q: Quaternion) { const o = this.os[n]; o.quaternion.copy(this.global(o.parent).clone().invert().multiply(q)); this.gq.set(o, q.clone()); }
  private viser(n: string, dir: Vector3, axe: Vector3) { const m = this.membres[n]; this.poser(n, new Quaternion().setFromRotationMatrix(repere(dir, axe, new Matrix4())).multiply(m.repos)); }
  private bruit(k: number, f = 1) { const t = this.temps * f; return (Math.sin(t * 1.13 + k * 7.1) + Math.sin(t * 1.93 + k * 3.7) * 0.6 + Math.sin(t * 0.47 + k * 11.3)) / 2.6; }

  get echelle() { return this.haut / 0.93; }
  /** Creux de la main au repos, dans le repère de l'os : pour y accrocher un objet d'épaisseur `r`. */
  creux(c: 'l' | 'r', r: number) { const m = this.paumes[c]; return { p: m.f.clone().multiplyScalar(m.long * 0.86).addScaledVector(m.n, r + 0.014 * this.echelle), t: m.t, n: m.n }; }
  /** Les lèvres : où elles sont, et l'orientation de la tête. */
  levres() { const h = this.os.head, q = this.global(h).clone(); return { q, p: this.racine.worldToLocal(h.getWorldPosition(new Vector3())).add(this.bec.clone().applyQuaternion(q)) }; }
  /** Où est l'épaule. */ epaule(c: 'l' | 'r') { return this.racine.worldToLocal(this.os['upperarm_' + c].getWorldPosition(new Vector3())); }
  /** Un point devant la poitrine, qui bouge avec elle. */
  poitrine(v: Vector3) { const h = this.os.spine_03; return this.racine.worldToLocal(h.getWorldPosition(new Vector3())).add(v.clone().multiplyScalar(this.echelle).applyQuaternion(this.global(h))); }
  basculer() { if (Math.abs(this.leve) < 0.002) return; for (const [n, k] of [['neck_01', 0.4], ['head', 1]] as const) { const q = this.global(this.os[n]).clone(); this.poser(n, q.multiply(new Quaternion().setFromAxisAngle(X, -this.leve * k))); } this.os.neck_01.updateMatrixWorld(true); }
  /** Où est un os maintenant, dans le repère du coureur. Calculé une fois par image. */
  private repereDe = (n: string): Repere => { let r = this.reperes.get(n); if (!r) this.reperes.set(n, (r = { p: this.racine.worldToLocal(this.os[n].getWorldPosition(new Vector3())), q: this.global(this.os[n]) })); return r; };
  /** Bras à deux segments : de l'épaule `o` au poignet, coude du côté de `pole`. */
  private plier(c: 'l' | 'r', o: Vector3, poignet: Vector3, pole: Vector3) {
    const U = this.membres['upperarm_' + c].long, L = this.membres['lowerarm_' + c].long, v = poignet.clone().sub(o), dist = MathUtils.clamp(v.length(), 0.14, (U + L) * 0.985); v.normalize(); const al = Math.acos(MathUtils.clamp((U ** 2 + dist * dist - L ** 2) / (2 * U * dist), -1, 1)), ax = new Vector3().crossVectors(v, pole); if (ax.lengthSq() < 1e-6) ax.set(0, 0, 1); ax.normalize();
    const b = v.clone().applyAxisAngle(ax, al), f = v.clone().multiplyScalar(dist).addScaledVector(b, -U).normalize(); return { b, f, n: new Vector3().crossVectors(b, f).normalize(), w: o.clone().addScaledVector(v, dist) };
  }
  /**
   * Le bras ne traverse jamais le corps : coude, avant-bras, poignet et main sont poussés hors du tronc et des cuisses.
   * `fixe` : la main doit rester où elle est (elle tient ou touche quelque chose), seul le coude s'écarte.
   */
  private degager(c: 'l' | 'r', o: Vector3, r: { b: Vector3; f: Vector3; n: Vector3; w: Vector3 }, fixe: boolean, doigts?: Vector3) {
    const V = this.volume; if (!V) return r; const cote = c === 'l' ? 1 : -1, U = this.membres['upperarm_' + c].long, e = this.echelle, main = this.paumes[c].long, w = r.w.clone(), P = (p: Vector3, y: number, fort?: number) => V.sortir(p, y * e, cote, this.repereDe, fort);
    for (let i = 0; i < 4; i++) {
      const E = o.clone().addScaledVector(r.b, U), M = E.clone().lerp(r.w, 0.55), f = doigts ?? r.f, dE = P(E, 0.05, 0.5), dM = P(M, 0.046, 0.5); let dW = new Vector3();
      if (!fixe) for (const [k, y] of [[0, 0.04], [0.9, 0.044], [1.7, 0.042]] as const) { const q = P(r.w.clone().addScaledVector(f, main * k), y, 0.5); if (q.lengthSq() > dW.lengthSq()) dW = q; }
      if (dE.lengthSq() + dM.lengthSq() + dW.lengthSq() < 4e-6) break; if (!fixe) w.add(dW).addScaledVector(dM, 0.5);
      const a = w.clone().sub(o).normalize(), E2 = E.add(dE).addScaledVector(dM, 1.1).sub(o); r = this.plier(c, o, w, E2.addScaledVector(a, -E2.dot(a)).normalize());
    }
    return r;
  }
  /** Amène une main vers un point. `k` : part du chemin, 0 à 1. */
  private tendre(c: 'l' | 'r', b: Bras, k: number) {
    const cote = c === 'l' ? 1 : -1, U = this.membres['upperarm_' + c], L = this.membres['lowerarm_' + c], o = this.racine.worldToLocal(U.os.getWorldPosition(new Vector3())), m = this.paumes[c], main = b.axe || b.paume, pole = b.coude ?? new Vector3(cote * 0.75, -0.75, -0.35), f = new Vector3(), t = new Vector3(), n = new Vector3(), qH = this.global(this.os['hand_' + c]).clone();
    let oriente: Quaternion | null = null, r = this.plier(c, o, b.but, pole); if (!main) r = this.degager(c, o, r, false);
    // La main dépend de l'avant-bras, qui dépend du poignet : quelques allers-retours suffisent.
    if (main) for (let i = 0; i < 4; i++) {
      const f2 = r.f, a = b.axe ?? b.paume!; f.copy(f2).addScaledVector(a, -f2.dot(a)); if (f.lengthSq() < 0.02) f.set(0, 0.2, 1).addScaledVector(a, -a.y * 0.2 - a.z); f.normalize();
      if (b.axe) { t.copy(a); // Le poignet ne se casse pas : au-delà de 35°, c'est l'objet qui penche un peu.
        const casse = Math.asin(MathUtils.clamp(f2.dot(a), -1, 1)), trop = Math.sign(casse) * Math.max(0, Math.abs(casse) - (b.souple ?? 0.8)); if (trop) { const x = new Vector3().crossVectors(f, a).normalize(); f.applyAxisAngle(x, trop * 0.8); t.applyAxisAngle(x, trop * 0.8); } n.crossVectors(f, t).multiplyScalar(cote); }
      else { // La main posée à plat se plie jusqu'à 70° au poignet, pas plus : ensuite la paume se décolle.
        n.copy(a); const casse = Math.acos(MathUtils.clamp(f2.dot(f), -1, 1)), trop = Math.max(0, casse - 1.22); if (trop) { const x = new Vector3().crossVectors(f, f2).normalize(); f.applyAxisAngle(x, trop); n.applyAxisAngle(x, trop); } t.crossVectors(n, f).multiplyScalar(cote); }
      const C = b.but.clone(); if (b.axe && b.bout) C.addScaledVector(b.axe, b.bout).addScaledVector(t, -b.bout); r = this.plier(c, o, C.addScaledVector(f, -m.long * 0.86).addScaledVector(n, -(b.rayon ?? 0) - 0.014 * this.echelle), pole); r = this.degager(c, o, r, true); oriente = orienter(f, t).multiply(m.q);
    }
    const b2 = r.b, f2 = r.f, n2 = r.n;
    const qU = this.global(U.os).clone(), qL = this.global(L.os).clone();
    this.viser('upperarm_' + c, b2, n2); const u = this.global(U.os).clone(); this.viser('lowerarm_' + c, f2, n2); const l = this.global(L.os).clone();
    // L'avant-bras tourne avec la main : la torsion se partage entre le coude et le poignet.
    if (oriente) { const d = (oriente as Quaternion).clone().multiply(l.clone().invert()), s = d.x * f2.x + d.y * f2.y + d.z * f2.z, a = 2 * Math.atan2(s, d.w), tors = MathUtils.clamp(a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a, -1.9, 1.9); l.premultiply(new Quaternion().setFromAxisAngle(f2, tors * 0.55)); }
    this.poser('upperarm_' + c, qU.slerp(u, k)); this.poser('lowerarm_' + c, qL.slerp(l, k)); this.poser('hand_' + c, qH.slerp(oriente ?? l, k));
  }
  /** Ferme ou ouvre les doigts, sans à-coup. 0 : tendus, 0,4 : au repos, 1 : fermés. Chaque doigt a sa petite vie. */
  private serrer(c: 'l' | 'r', but: number, evase = 0) {
    const k = (this.ferme[c] += MathUtils.clamp(but - this.ferme[c], -0.06, 0.06)), ev = (this.evase[c] += MathUtils.clamp(evase - this.evase[c], -0.05, 0.05)), vif = Math.max(0, 1 - Math.abs(k - 0.4) * 2.4), q = new Quaternion();
    for (const f of this.doigts[c]) {
      const r = RELACHE[f.d][f.i], m = SERRE[f.d][f.i], a = k < 0.4 ? (r * k) / 0.4 : MathUtils.lerp(r, m, (k - 0.4) / 0.6); f.o.quaternion.setFromAxisAngle(f.axe, (f.d ? a : a * (1 - ev)) + vif * 0.07 * this.bruit((c === 'l' ? 20 : 40) + f.d * 3, 0.9));
      if (ev && f.couche) f.o.quaternion.slerp(f.couche, ev); if (ev && !f.i) f.o.quaternion.premultiply(q.setFromAxisAngle(f.ecart, (c === 'l' ? 1 : -1) * ev * [0.3, 0.09, 0.02, -0.07, -0.16][f.d]));
    }
  }
  /** Pose une main bien à plat : `but` est le creux de la main, `paume` ce qu'elle regarde. */
  private plaquer(c: 'l' | 'r', but: Vector3, paume: Vector3, k: number, coude?: Vector3, plat = 0.1) { if (k > 0.01) { this.tendre(c, { but, paume, poids: 1, coude }, Math.min(1, k)); this.repli[c] = MathUtils.lerp(0.4, plat, Math.min(1, k)); this.large[c] = Math.min(1, k); } }
  private repli = { l: 0.4, r: 0.4 }; private large = { l: 0, r: 0 };
  private gestes() {
    this.batons?.(); this.avantBras?.();
    for (const c of ['l', 'r'] as const) { const b = this.bras[c]; this.serrer(c, b.poids > 0.25 ? b.poing ?? 0.4 : this.repli[c], b.poids > 0.25 ? (b.poing ?? 0.4) < 0.3 ? 0.6 : 0 : this.large[c]); this.large[c] = 0; if (b.poids >= 0.005) this.tendre(c, b, MathUtils.smoothstep(b.poids, 0, 1)); }
  }
  /** Prend une pose complète : s'agenouiller, s'asseoir, ramper, sauter… Pieds et mains vont exactement où on le demande. */
  posture(P: Posture): void {
    const { os } = this, e = this.haut / 0.93, X_ = (a: number) => new Quaternion().setFromAxisAngle(X, a), Y_ = (a: number) => new Quaternion().setFromAxisAngle(Y, a), sol = this.solLocal();
    const [y, z, x, incl, dos, tete, tour, regard] = P, qB = Y_(tour * 0.3).multiply(X_(incl)), s0 = (sol(0, 0) + sol(P[8], P[10]) + sol(P[12], P[14])) / 3; this.gq.clear(); this.reperes.clear(); this.poser('pelvis', qB);
    const b = os.pelvis; b.parent!.updateMatrixWorld(true); const py = y * e - this.hanche.y + s0; b.position.set(x * e, py - b.parent!.position.y, z * e);
    for (const cote of [1, -1] as const) {
      const c = cote === 1 ? 'l' : 'r', i = cote === 1 ? 8 : 12, h = new Vector3(this.hanche.x * cote, this.hanche.y, this.hanche.z).applyQuaternion(qB).add(new Vector3(x * e, py, z * e)), pied = new Vector3(P[i] * e, sol(P[i] * e, P[i + 2] * e) + this.cheville + P[i + 1] * e, P[i + 2] * e);
      const v = pied.clone().sub(h), dist = MathUtils.clamp(v.length(), 0.2, (this.jambe + this.mollet) * 0.995), dir = v.normalize(), al = Math.acos(MathUtils.clamp((this.jambe ** 2 + dist ** 2 - this.mollet ** 2) / (2 * this.jambe * dist), -1, 1)), axe = new Vector3(1, 0, -cote * 0.16).normalize(); axe.addScaledVector(dir, -axe.dot(dir)).normalize();
      const dt = dir.clone().applyAxisAngle(axe, -al), genou = h.clone().addScaledVector(dt, this.jambe); this.viser('thigh_' + c, dt, axe); this.viser('calf_' + c, h.clone().addScaledVector(dir, dist).sub(genou), axe);
      const q = Y_(cote * 0.12).multiply(X_(P[i + 3])); this.poser('foot_' + c, q); this.poser('ball_' + c, Y_(cote * 0.12).multiply(X_(Math.min(P[i + 3], 0.15 + P[i + 1] * 2))));
    }
    const [sTete, sGenoux, sHanches, fin] = [P[22] ?? 0, P[23] ?? 0, P[24] ?? 0, P[25] ?? 0];
    const t = (k: number) => Y_(tour * (0.3 + 0.7 * k)).multiply(X_(MathUtils.lerp(incl, dos, k))); this.poser('spine_01', t(0.35)); this.poser('spine_02', t(0.7)); const T = t(1); this.poser('spine_03', T);
    this.poser('neck_01', Y_(tour + regard * 0.45).multiply(X_(MathUtils.lerp(dos, tete, 0.45)))); this.poser('head', Y_(tour + regard).multiply(X_(tete))); b.updateMatrixWorld(true);
    for (const [c, i] of [['l', 16], ['r', 19]] as const) { this.poser('clavicle_' + c, T); this.viser('upperarm_' + c, new Vector3(0, -1, 0).applyQuaternion(T), X); this.viser('lowerarm_' + c, new Vector3(0, -1, 0.1).applyQuaternion(T), X); this.poser('hand_' + c, T.clone()); this.tendre(c, { but: new Vector3(P[i] * e, P[i + 1] * e, P[i + 2] * e), poids: 1 }, 1);
      const cote = c === 'l' ? 1 : -1, bas = P[i + 1] * e, G = this.global(os.head), g = (v: Vector3) => this.racine.worldToLocal(v); this.repli[c] = 0.4 + 0.3 * fin;
      // Tout près du sol, la paume s'y pose à plat ; sur un genou, elle l'enveloppe ; sur la tête, elle la protège.
      if (bas < 0.24 && !fin) { const x = P[i] * e, z = P[i + 2] * e + 0.03; this.plaquer(c, new Vector3(x, sol(x, z) + 0.004, z), new Vector3(0, -1, 0), 1 - doux(0.1, 0.24, P[i + 1]), new Vector3(cote * 0.7, 0.1, -0.7)); }
      if (sGenoux) this.appuyer(c, 0.9, sGenoux);
      if (sHanches && this.volume) { const h = this.volume.taille(0.045 * e, cote * 1.35, this.repereDe); this.plaquer(c, h.p, h.n.clone().negate(), sHanches, new Vector3(cote * 0.9, 0.1, -0.6), 0.32); }
      if (sTete) { const h = g(os.head.getWorldPosition(new Vector3())), n = new Vector3(cote * 0.45, 0.62, -0.62).normalize(); this.plaquer(c, h.add(n.clone().multiplyScalar(0.118 * e).add(new Vector3(0, 0.075 * e, 0.02)).applyQuaternion(G)), n.applyQuaternion(G).negate(), sTete, new Vector3(cote * 0.9, 0.2, 0.5)); }
    }
    this.gestes();
  }
  /** La main se pose à plat sur la cuisse, au-dessus du genou, le coude ouvert. `t` : de la hanche (0) au genou (1). Trop loin, elle remonte. */
  private appuyer(c: 'l' | 'r', t: number, k: number) {
    const V = this.volume; if (!V) return; const cote = c === 'l' ? 1 : -1, o = this.repereDe('upperarm_' + c).p, max = (this.membres['upperarm_' + c].long + this.membres['lowerarm_' + c].long) * 0.97 + this.paumes[c].long * 0.4; let s = V.cuisse(c, t, cote * 0.3, this.jambe, this.repereDe);
    while (t > 0.45 && s.p.distanceTo(o) > max) s = V.cuisse(c, (t -= 0.04), cote * 0.3, this.jambe, this.repereDe);
    this.plaquer(c, s.p, s.n.negate(), k, new Vector3(cote * 0.95, 0.05, -0.45), 0.24);
  }
  private solLocal(sol = this.sol) { const pos = this.racine.position, cy = Math.cos(this.racine.rotation.y), sy = Math.sin(this.racine.rotation.y); return (x: number, z: number) => sol(pos.x + x * cy + z * sy, pos.z - x * sy + z * cy) - pos.y; }

  /** Avance l'animation de `dt` secondes. La racine doit déjà être placée au sol, tournée vers l'avant. */
  avancer(dt: number, a: Allure): void {
    this.temps += dt;
    const f = cadence(a), avant = this.phase; this.repli.l = this.repli.r = 0.42 + 0.16 * a.course;
    this.phase = (this.phase + dt * f) % 1;
    if (this.phase < avant) this.surAppui(1);
    if (avant < 0.5 && this.phase >= 0.5) this.surAppui(-1);
    this.pose(this.phase, a, a.vitesse / f);
  }

  /** Au bord du chemin : debout, qui encourage. `joie` de 0 (bras le long du corps) à 1 (applaudit). */
  debout(dt: number, joie: number, regard: number): void {
    this.temps += dt; const t = this.temps, { os } = this, q = (y: number, x = 0, z = 0) => new Quaternion().setFromAxisAngle(Y, y).multiply(new Quaternion().setFromAxisAngle(X, x)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), z));
    const saut = joie * 0.02 * Math.abs(Math.sin(t * 5)), dec = 0.02 * Math.sin(t * 0.7); this.gq.clear(); this.reperes.clear(); this.poser('pelvis', q(regard * 0.2, 0.02, dec)); const b = os.pelvis; b.parent!.updateMatrixWorld(true); b.position.set(dec, this.haut - this.hanche.y - 0.012 + saut, 0);
    for (const cote of [1, -1] as const) { const c = cote === 1 ? 'l' : 'r'; this.viser('thigh_' + c, new Vector3(cote * 0.05 - dec, -1, 0.05), X); this.viser('calf_' + c, new Vector3(cote * 0.03 - dec, -1, -0.06), X); this.poser('foot_' + c, q(cote * 0.2)); this.poser('ball_' + c, q(cote * 0.2)); }
    const h = (k: number) => q(regard * k, 0.03 + 0.015 * Math.sin(t * 1.9), -dec * k); this.poser('spine_01', h(0.3)); this.poser('spine_02', h(0.4)); const T = h(0.5); this.poser('spine_03', T); this.poser('neck_01', q(regard * 0.75, 0.05)); this.poser('head', q(regard, 0.06 + 0.04 * Math.sin(t * 5) * joie));
    b.updateMatrixWorld(true); const bat = Math.max(0, Math.sin(t * 14.5)) ** 0.7, clap = 0.055 + 0.13 * bat, e = this.echelle, milieu = this.poitrine(new Vector3(0.02, 0.03 + 0.03 * Math.sin(t * 1.3), 0.3));
    for (const cote of [1, -1] as const) {
      const c = cote === 1 ? 'l' : 'r'; this.poser('clavicle_' + c, T);
      const dirB = new Vector3(cote * 0.17, -1, 0.0).normalize().applyQuaternion(T), dirA = new Vector3(cote * 0.06, -1, 0.26).normalize().applyQuaternion(T), pli = new Vector3().crossVectors(dirB, dirA).normalize(), o = this.racine.worldToLocal(os['upperarm_' + c].getWorldPosition(new Vector3()));
      const r = this.degager(c, o, { b: dirB, f: dirA, n: pli, w: o.clone().addScaledVector(dirB, this.membres['upperarm_' + c].long).addScaledVector(dirA, this.membres['lowerarm_' + c].long) }, false);
      this.viser('upperarm_' + c, r.b, r.n); this.viser('lowerarm_' + c, r.f, r.n); this.poser('hand_' + c, new Quaternion().setFromAxisAngle(r.f, cote * 0.3).multiply(this.global(os['lowerarm_' + c]))); this.repli[c] = 0.4;
      // Il applaudit : les paumes se cherchent devant la poitrine, une main un peu plus haute que l'autre.
      if (joie > 0.02) this.plaquer(c, milieu.clone().add(new Vector3(cote * clap * e * 0.5, cote * 0.012, 0)), new Vector3(-cote, cote * 0.12, 0.1).normalize(), doux(0, 0.6, joie), new Vector3(cote * 0.8, -0.7, 0), 0.16);
    }
    this.gestes();
  }

  pose(phase: number, a: Allure, foulee: number): void {
    const { os } = this, raide = doux(0.08, 0.24, a.pente) * (1 - a.course), desc = doux(0.04, 0.22, -a.pente), fat = a.fatigue;
    const w = { c: a.course, m: (1 - a.course) * (1 - raide), k: raide };
    const mel = (q: 'hanche' | 'genou' | 'pied' | 'epaule' | 'coude' | 'rebond', x: number) => w.c * lire(COURSE[q], x) + w.m * lire(MARCHE[q], x) + w.k * lire(COTE[q], x);
    const appui = (w.c * (COURSE.appui + 0.05 * fat - 0.016 * (a.vitesse - 3)) + w.m * MARCHE.appui + w.k * COTE.appui);
    // Le temps d'appui varie avec l'allure : on étire les courbes pour que pose et envol tombent juste.
    const ref = w.c * COURSE.appui + w.m * MARCHE.appui + w.k * COTE.appui;
    const cale = (x: number) => (x < appui ? (x / appui) * ref : ref + ((x - appui) / (1 - appui)) * (1 - ref));
    // Une foulée courte ne monte pas les genoux comme une grande.
    const ampleur = w.c * MathUtils.clamp(0.5 + 0.17 * a.vitesse, 0.62, 1.22) + (1 - w.c) * MathUtils.clamp(0.55 + 0.32 * a.vitesse, 0.6, 1.1);

    const cos = (d: number, h = 1) => Math.cos((phase * h - d) * Math.PI * 2);
    // --- Bassin
    const yaw = (w.c * 7 + (1 - w.c) * 5) * ampleur * R * cos(0.02), chute = (w.c * 4.2 + (1 - w.c) * 3.4) * (1 + 0.5 * fat) * R * Math.sin((phase - (w.c * 0.0 + (1 - w.c) * 0.02)) * Math.PI * 2);
    const penche = (w.c * (6 + 1.0 * a.vitesse * 0.6) + w.m * 3 + w.k * 24 + 26 * a.pente * w.c * (a.pente > 0 ? 1.15 : 0.45) + 9 * fat + 10 * a.mains) * R;
    const balance = (w.c * 0.012 + (1 - w.c) * 0.024) * (1 + 0.7 * fat) * Math.sin((phase + 0.04) * Math.PI * 2);
    const pas2 = (phase * 2) % 1;
    const flex = w.c * (0.052 + 0.02 * desc + 0.012 * fat + 0.055 * doux(0.05, 0.3, a.pente)) + w.m * 0.034 + w.k * (0.075 + 0.03 * a.mains);
    const reb = w.c * lire(COURSE.rebond, pas2) * (1 - 0.3 * fat + 0.25 * desc) + w.m * lire(MARCHE.rebond, pas2) + w.k * lire(COTE.rebond, pas2);
    const echelle = this.haut / 0.93;
    const solLocal = this.solLocal();
    // Le bassin suit un sol lissé, un peu en avance sur le corps.
    const lisse = this.base ? this.solLocal(this.base) : solLocal, solB = (lisse(0, 0.3) + lisse(0, 0) + lisse(0, -0.25)) / 3;
    const bassin = os.pelvis, py = this.haut - this.hanche.y + solB + (reb - flex) * echelle;
    this.gq.clear(); this.reperes.clear();
    const qB = new Quaternion().setFromAxisAngle(Y, yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), chute)).multiply(new Quaternion().setFromAxisAngle(X, penche * 0.38 + (w.c * 5) * R));
    this.poser('pelvis', qB);
    bassin.parent!.updateMatrixWorld(true);
    bassin.position.set(balance, py - bassin.parent!.position.y, 0);

    // --- Jambes
        for (const cote of [1, -1] as const) {
      const c = cote === 1 ? 'l' : 'r', ph = (phase + (cote === 1 ? 0 : 0.5)) % 1, x = cale(ph);
      const h = this.hanche.clone(); h.x *= cote; h.applyQuaternion(qB).add(new Vector3(balance, py, 0));
      // Contact : longueur parcourue pendant l'appui, répartie devant et derrière le bassin.
      const course = foulee * appui, devant = course * (w.c * (0.375 - 0.03 * doux(0.1, 0.3, a.pente) + 0.03 * desc) + w.m * 0.44 + w.k * 0.6);
      const large = cote * (w.c * (0.045 + 0.02 * desc + 0.015 * fat) + (1 - w.c) * 0.075) * echelle;
      const pt = this.pointe;
      // Avant du pied pendant l'appui : fixe dans le monde, donc il recule dans le repère du coureur.
      const appuiA = (u: number, rel: number) => {
        const zb = devant - u * course + pt.z * 0.55, pitch = -mel('pied', rel) * R, pe = Math.atan2(solLocal(large, zb + 0.06) - solLocal(large, zb - 0.12), 0.18);
        const y0 = solLocal(large, zb) + this.hauteurPointe, tot = pitch - pe;
        // Talon levé ou à plat : on tourne autour de l'avant du pied. Pose talon : autour du talon.
        const v = new Vector3(0, -pt.y, -pt.z).applyAxisAngle(X, tot);
        if (pitch < 0) v.y += Math.sin(-pitch) * 0.17;
        return { p: new Vector3(large, y0 + v.y, zb + v.z), tot };
      };
      let cheville: Vector3, inclin: number;
      const fk = (rel: number) => {
        const th = mel('hanche', rel) * ampleur * (1 + 0.12 * desc) + (w.c * 16 * Math.max(0, a.pente) / 0.25) * doux(0.45, 0.75, rel) * (1 - doux(0.9, 1, rel)), kn = mel('genou', rel) * (rel > ref ? MathUtils.lerp(1, ampleur, 0.85) * (1 - 0.13 * fat) : 1);
        const t = th * R, k = (th - kn) * R;
        return new Vector3(large, h.y - this.jambe * Math.cos(t) - this.mollet * Math.cos(k), h.z + this.jambe * Math.sin(t) + this.mollet * Math.sin(k));
      };
      if (ph < appui) { const r = appuiA(ph / appui, x); cheville = r.p; inclin = r.tot; }
      else {
        // Envol : trajectoire libre des courbes, corrigée pour partir du dernier appui et arriver au prochain.
        const u = (ph - appui) / (1 - appui), d0 = appuiA(1, ref - 1e-4), d1 = appuiA(0, 0), e0 = d0.p.clone().sub(fk(ref)), e1 = d1.p.clone().sub(fk(0.99999));
        const k0 = 1 - doux(0, 0.75, u), k1 = doux(0.3, 1, u);
        cheville = fk(x).addScaledVector(e0, k0).addScaledVector(e1, k1);
        inclin = -mel('pied', x) * R + (d0.tot + mel('pied', ref - 1e-4) * R) * k0 + (d1.tot + mel('pied', 0) * R) * k1;
        cheville.y = Math.max(cheville.y, solLocal(large, cheville.z) + this.hauteurPointe - pt.y * Math.cos(inclin) + pt.z * Math.sin(inclin) + 0.03 * Math.sin(u * Math.PI));
        cheville.x = large - cote * 0.008 * Math.sin(u * Math.PI);
      }
      // Jambe : deux segments, genou vers l'avant.
      const v = cheville.clone().sub(h), L = this.jambe + this.mollet, brut = v.length(), seuil = L * 0.972, marge = L * 0.024;
      // Jambe presque tendue : on freine en douceur au lieu de verrouiller le genou d'un coup.
      const dist = Math.max(0.25, brut < seuil ? brut : seuil + marge * (1 - Math.exp((seuil - brut) / marge)));
      if (brut > dist) cheville = h.clone().addScaledVector(v.normalize(), dist);
      const dir = cheville.clone().sub(h).normalize(), al = Math.acos(MathUtils.clamp((this.jambe ** 2 + dist ** 2 - this.mollet ** 2) / (2 * this.jambe * dist), -1, 1));
      const axe = new Vector3(1, 0, -cote * (0.07 + 0.05 * w.k)).normalize(); axe.addScaledVector(dir, -axe.dot(dir)).normalize();
      const dt = dir.clone().applyAxisAngle(axe, -al), genou = h.clone().addScaledVector(dt, this.jambe);
      this.viser('thigh_' + c, dt, axe); this.viser('calf_' + c, cheville.clone().sub(genou), axe);
      const ouvre = new Quaternion().setFromAxisAngle(Y, cote * 0.1);
      this.poser('foot_' + c, ouvre.clone().multiply(new Quaternion().setFromAxisAngle(X, inclin)));
      const plie = ph < appui ? Math.max(0, inclin - 0.12) * 0.82 : Math.max(0, inclin - 0.12) * 0.82 * (1 - doux(appui, appui + 0.1, ph)) + 0.12 * doux(appui, appui + 0.1, ph);
      this.poser('ball_' + c, ouvre.multiply(new Quaternion().setFromAxisAngle(X, inclin - plie)));
    }

    // --- Tronc : contre-rotation des épaules, tête stable
    const vrille = -(w.c * 10 + (1 - w.c) * 5) * ampleur * R * cos(0.05), vire = MathUtils.clamp(a.virage ?? 0, -1.6, 1.6), incline = -chute * 0.55 + 0.02 * this.bruit(1) * (1 + fat) - 0.13 * vire;
    const souffle = Math.sin(this.temps * (2.2 + 2.2 * a.course + 2 * fat)) * (0.006 + 0.012 * fat);
    const tronc = (k: number, s: number) => new Quaternion().setFromAxisAngle(Y, MathUtils.lerp(yaw, vrille, k)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), MathUtils.lerp(chute, incline, k))).multiply(new Quaternion().setFromAxisAngle(X, penche * s + souffle * k));
    this.poser('spine_01', tronc(0.3, 0.72)); this.poser('spine_02', tronc(0.65, 0.95)); const qT = tronc(1, 1.12 + 0.12 * fat); this.poser('spine_03', qT);
    const regard = (0.06 + 0.2 * fat + 0.10 * desc + 0.16 * w.k) + 0.03 * this.bruit(4, 0.7) + 0.012 * Math.sin(phase * Math.PI * 4 + 1);
    const tourne = 0.07 * this.bruit(5, 0.35) + vrille * 0.12 + 0.32 * vire;
    this.poser('neck_01', new Quaternion().setFromAxisAngle(Y, tourne * 0.5 + vrille * 0.3).multiply(new Quaternion().setFromAxisAngle(X, regard * 0.6 + penche * 0.5)));
    this.poser('head', new Quaternion().setFromAxisAngle(Y, tourne).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), incline * 0.3)).multiply(new Quaternion().setFromAxisAngle(X, regard)));

    // --- Bras, opposés aux jambes
    bassin.updateMatrixWorld(true);
    for (const cote of [1, -1] as const) {
      const c = cote === 1 ? 'l' : 'r', ph = (phase + (cote === 1 ? 0 : 0.5)) % 1, i = cote === 1 ? 0 : 1, mou = 1 - 0.28 * fat + 0.06 * cote * fat;
      const ep = mel('epaule', ph) * MathUtils.lerp(0.72, 1, MathUtils.clamp(ampleur, 0, 1)) * mou + this.bruit(7 + i) * 2.5, co = mel('coude', ph) * (1 - 0.12 * fat) - 14 * desc * w.c + this.bruit(9 + i) * 3;
      this.poser('clavicle_' + c, qT.clone().multiply(new Quaternion().setFromAxisAngle(Y, -cote * ep * 0.0022)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), cote * (-0.09 + 0.09 * fat * w.c + 0.05 * desc))));
      const ecart = (w.c * (13 + 15 * desc) + (1 - w.c) * 11) * R;
      // Le bras balance dans un plan un peu ouvert : le coude s'écarte derrière, la main rentre devant.
      const t = ep * R, dirB = new Vector3(cote * Math.sin(ecart + 0.10 * Math.max(0, -t)), -Math.cos(t) * Math.cos(ecart), Math.sin(t)).normalize().applyQuaternion(new Quaternion().slerp(qT, 0.55));
      const rentre = (w.c * (26 - 20 * desc) + (1 - w.c) * 14) * R;
      const pli = new Vector3(-Math.cos(rentre), 0, -cote * Math.sin(rentre) * 1.0).applyQuaternion(new Quaternion().slerp(qT, 0.55)); pli.addScaledVector(dirB, -pli.dot(dirB)).normalize();
      const dirA = dirB.clone().applyAxisAngle(pli, co * R), o = this.racine.worldToLocal(os['upperarm_' + c].getWorldPosition(new Vector3())), U = this.membres['upperarm_' + c].long, L = this.membres['lowerarm_' + c].long;
      const r = this.degager(c, o, { b: dirB, f: dirA, n: pli, w: o.clone().addScaledVector(dirB, U).addScaledVector(dirA, L) }, false);
      this.viser('upperarm_' + c, r.b, r.n); this.viser('lowerarm_' + c, r.f, r.n);
      // Le poignet suit avec un temps de retard, la paume regarde la cuisse.
      const qA = this.global(os['lowerarm_' + c]), tors = cote * (w.c * 0.35 + 0.15), traine = (0.1 + 0.08 * w.c) * Math.sin((ph + 0.12) * Math.PI * 2);
      this.poser('hand_' + c, new Quaternion().setFromAxisAngle(r.f, tors).multiply(new Quaternion().setFromAxisAngle(r.n, traine)).multiply(qA));
      if (a.mains > 0.01) this.appuyer(c, 0.84, a.mains);
    }
    this.gestes();
  }
}
