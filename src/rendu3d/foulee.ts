import { Bone, MathUtils, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { Allant, instant, lirePrise, O, type PoseLue, type Style } from './mouvements';
import { orienter } from './prises';
import { Renforts } from './renforts';
import type { Repere, Volume } from './volume';

/**
 * Le corps en mouvement. Les mouvements viennent de vraies personnes (mouvements.ts) ; ici, ils sont adaptés au terrain et à l'instant.
 * 1. Foulées de course, de marche, de montée et de fatigue sont mélangées selon la vitesse, la pente et l'état ; jamais deux fois la même d'affilée.
 * 2. Pendant l'appui, l'avant du pied est cloué au sol ; la jambe est recalculée pour y arriver. Aucun glissement possible.
 * 3. D'un geste à l'autre, l'écart entre l'ancienne pose et la nouvelle s'éteint tout seul, et un pied qui doit changer de place fait un pas.
 * Repère du coureur : +Z devant, +Y en haut, +X à sa gauche. Un cycle = deux appuis ; phase 0 = pose du pied gauche.
 */
export interface Allure {
  /** 0 = marche, 1 = course. */ course: number;
  /** Vitesse au sol (m/s). */ vitesse: number;
  /** Pente (0,2 = 20 %). */ pente: number;
  /** 0 = frais, 1 = à bout. */ fatigue: number;
  /** 0 à 1 : mains en appui sur les cuisses, dans le raide. */ mains: number;
  /** Virage en cours, en radians par seconde : le buste se penche, la tête regarde où l'on va. > 0 : à gauche. */ virage?: number;
  /** Il accélère (> 0) ou il freine (< 0), en m/s² : le corps part devant, ou se retient en arrière. */ elan?: number;
  /** Il accroche une pierre et se rattrape : force, signée du côté où il part. */ trebuche?: number;
  /** Façon d'avancer imposée : courbé sous un obstacle, en boitant. */ style?: Style;
}
/** Le faux pas : on accroche, le corps part en avant, les bras s'ouvrent, et deux pas plus loin on est de nouveau droit. `u` de 0 à 1. */
export const FAUX = 1.05; export const fauxPas = (u: number): number => (u <= 0 || u >= 1 ? 0 : (u < 0.28 ? Math.sin((u / 0.28) * Math.PI * 0.5) : Math.cos(((u - 0.28) / 0.72) * Math.PI * 0.5) ** 1.6));
/**
 * Pose complète, en mètres et en radians, dans le repère du coureur, pour un bassin à 0,93 m :
 * hanches (hauteur, avant, côté), inclinaison du bassin, du dos, de la tête, rotation du buste, de la tête,
 * puis chevilles gauche et droite (x, y, z, inclinaison du pied) et mains gauche et droite (x, y, z),
 * enfin la part des mains posées sur la tête, puis sur les genoux (0 à 1).
 */
export type Posture = readonly number[];
/** Ce que vise une main, dans le repère du coureur. Avec `axe` ou `paume`, `but` est le creux de la main ; sinon c'est le poignet. */
export interface Bras { but: Vector3; poids: number; /** Sens de l'objet tenu : le pouce pointe vers là. */ axe?: Vector3 | null; /** Direction que regarde la paume. */ paume?: Vector3 | null; /** Épaisseur de l'objet. */ rayon?: number; /** Distance de la main au bout de l'objet : ce bout-là reste où il doit être, même si l'objet penche. */ bout?: number; /** Cassure permise du poignet avant que l'objet ne penche (radians). */ souple?: number; /** Où part le coude. */ coude?: Vector3 | null; /** Doigts : 0 tendus, 1 fermés. */ poing?: number | null }
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
const doux = (a: number, b: number, x: number) => MathUtils.smoothstep(x, a, b);

/** Matrice de repère : 1er axe = direction de l'os, 2e = axe de pliure. */
function repere(dir: Vector3, axe: Vector3, m: Matrix4): Matrix4 {
  const d = dir.clone().normalize(), a = axe.clone().addScaledVector(d, -axe.dot(d)).normalize();
  return m.makeBasis(d, a, new Vector3().crossVectors(d, a));
}
const BRAS = /^(clavicle|upperarm|lowerarm|hand)_/, DOIGT = /^(thumb|index|middle|ring|pinky|breast)/;
interface Pied { p: Vector3; cap: number; t: number; d: number; de: Vector3; capDe: number; leve: number; la: boolean }
const pied = (): Pied => ({ p: new Vector3(), cap: 0, t: 1, d: 0.25, de: new Vector3(), capDe: 0, leve: 0, la: false });
const DOIGTS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
interface Phalange { /** Pouce couché dans le plan de la paume, main à plat. */ couche?: Quaternion; o: Bone; d: number; i: number; axe: Vector3; ecart: Vector3 }
/** Pliure de chaque phalange (radians) : main relâchée, puis main fermée. L'auriculaire se ferme plus que l'index, comme en vrai. */
const RELACHE = [[0.2, 0.18, 0.15], [0.3, 0.38, 0.22], [0.38, 0.46, 0.27], [0.44, 0.52, 0.3], [0.46, 0.54, 0.32]], SERRE = [[0.62, 0.55, 0.5], [1.12, 1.35, 0.72], [1.24, 1.42, 0.78], [1.3, 1.46, 0.8], [1.32, 1.46, 0.82]];
/** Un bras plié : directions du bras et de l'avant-bras, axe du coude, poignet. */ interface Pli { b: Vector3; f: Vector3; n: Vector3; w: Vector3 }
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
    racine.updateMatrixWorld(true); this.renforts = new Renforts(racine);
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
  private hauteurPointe: number; private renforts: Renforts;

  private global(o: Object3D | null): Quaternion { return (o && this.gq.get(o)) || new Quaternion(); }
  /** Donne à un os une orientation dans le repère du coureur. */
  private poser(n: string, q: Quaternion) {
    const o = this.os[n], g = this.global(o.parent); o.quaternion.copy(g).invert().multiply(q); if (this.reste > 0 && !BRAS.test(n)) { this.raccorder(n, o); this.gq.set(o, g.clone().multiply(o.quaternion)); } else this.gq.set(o, q.clone());
  }
  // --- Passer d'un mouvement à un autre
  private vieux = new Map<string, Quaternion>(); private vieuxB = new Vector3(); private ecarts = new Map<string, Quaternion>(); private ecartB = new Vector3(); private neuf = false; private reste = 0; private dureeR = 0.4;
  /** Où sont les pieds, dans le monde ; `t` : avancement du pas en cours, 1 quand le pied est posé. */
  private pieds: Record<'l' | 'r', Pied> = { l: pied(), r: pied() }; private vu = false;
  /** À appeler quand le mouvement change : on repart de la pose affichée. */
  transition(duree = 0.42) {
    if (!this.vu) return; this.neuf = true; this.reste = this.dureeR = duree; for (const n in this.os) if (!DOIGT.test(n)) this.vieux.set(n, this.os[n].quaternion.clone()); this.vieuxB.copy(this.os.pelvis.position);
  }
  private get k() { const u = this.reste / this.dureeR; return this.reste > 0 ? u * u * u * (u * (6 * u - 15) + 10) : 0; }
  private raccorder(n: string, o: Bone) { const v = this.vieux.get(n); if (!v) return; if (this.neuf) this.ecarts.set(n, v.clone().multiply(o.quaternion.clone().invert())); const e = this.ecarts.get(n); if (e) o.quaternion.premultiply(new Quaternion().slerp(e, this.k)); }
  private debuter(dt: number) { this.temps += dt; this.gq.clear(); this.reperes.clear(); if (!this.neuf) this.reste = Math.max(0, this.reste - dt); this.finBut.l = this.finBut.r = null; }
  private dernier: Record<'l' | 'r', Vector3 | null> = { l: null, r: null };
  /** Dernière touche : les bras rejoignent leur pose, une fois les mains placées. */
  private finir() {
    if (this.reste > 0) for (const c of ['l', 'r'] as const) for (const n of ['clavicle_', 'upperarm_', 'lowerarm_', 'hand_']) { const o = this.os[n + c]; this.raccorder(n + c, o); this.gq.set(o, this.global(o.parent).clone().multiply(o.quaternion)); }
    this.adoucir(); this.neuf = false; this.vu = true; this.renforts.maj();
  }
  private passe = new Map<string, { brut: Quaternion; vu: Quaternion; ecart: Quaternion; t: number }>(); private tPasse = -9;
  /** Dernier filet : si un bras devait sauter d'une image à l'autre, il repart d'où il était et rejoint sa place en un quart de seconde. */
  private adoucir() {
    const dt = this.temps - this.tPasse; this.tPasse = this.temps; if (dt <= 0) return;
    for (const c of ['l', 'r'] as const) { const N = ['clavicle_', 'upperarm_', 'lowerarm_', 'hand_'].map(n => n + c), saute = dt < 0.12 && N.some((n, i) => { const p = this.passe.get(n); return p && p.brut.angleTo(this.os[n].quaternion) > (i === 3 ? 22 : 16) * Math.max(dt, 1 / 60); });
      for (const n of N) { const o = this.os[n], brut = o.quaternion.clone(); let p = this.passe.get(n); if (!p || dt >= 0.12) this.passe.set(n, (p = { brut, vu: brut.clone(), ecart: new Quaternion(), t: 1 }));
        if (saute) { p.ecart.copy(p.vu).multiply(brut.clone().invert()); if (p.ecart.w < 0) p.ecart.set(-p.ecart.x, -p.ecart.y, -p.ecart.z, -p.ecart.w); p.t = 0; } p.t = Math.min(1, p.t + dt / 0.34);
        if (p.t < 1) { o.quaternion.copy(new Quaternion().slerp(p.ecart, 1 - MathUtils.smootherstep(p.t, 0, 1))).multiply(brut); o.updateMatrixWorld(true); this.gq.set(o, this.global(o.parent).clone().multiply(o.quaternion)); } p.brut.copy(brut); p.vu.copy(o.quaternion); }
    }
  }
  private bassin(p: Vector3, q: Quaternion) { const b = this.os.pelvis; this.poser('pelvis', q); b.parent!.updateMatrixWorld(true); p.y -= b.parent!.position.y; if (this.neuf) this.ecartB.copy(this.vieuxB).sub(p); if (this.reste > 0) p.addScaledVector(this.ecartB, this.k); b.position.copy(p); }
  private hancheDe(c: 'l' | 'r') { const b = this.os.pelvis, h = this.hanche.clone(); if (c === 'r') h.x *= -1; return h.applyQuaternion(this.global(b)).add(b.position).setY(h.y + b.parent!.position.y); }
  private monde(v: Vector3) { const p = this.racine.position, a = this.racine.rotation.y, c = Math.cos(a), s = Math.sin(a); return new Vector3(p.x + v.x * c + v.z * s, p.y + v.y, p.z - v.x * s + v.z * c); }
  private local(v: Vector3) { const p = this.racine.position, a = this.racine.rotation.y, c = Math.cos(a), s = Math.sin(a), x = v.x - p.x, z = v.z - p.z; return new Vector3(x * c - z * s, v.y - p.y, x * s + z * c); }
  /** Jambe à deux segments, de la hanche à la cheville, genou vers `axe`. */
  private jambeVers(c: 'l' | 'r', cheville: Vector3, axe: Vector3) {
    const h = this.hancheDe(c), v = cheville.clone().sub(h), L = this.jambe + this.mollet, brut = v.length(), seuil = L * 0.972, marge = L * 0.024;
    // Jambe presque tendue : on freine en douceur au lieu de verrouiller le genou d'un coup.
    const dist = Math.max(0.2, brut < seuil ? brut : seuil + marge * (1 - Math.exp((seuil - brut) / marge))), dir = v.normalize(), al = Math.acos(MathUtils.clamp((this.jambe ** 2 + dist ** 2 - this.mollet ** 2) / (2 * this.jambe * dist), -1, 1)), x = axe.clone().addScaledVector(dir, -axe.dot(dir)).normalize();
    const dt = dir.clone().applyAxisAngle(x, -al), g = h.clone().addScaledVector(dt, this.jambe), fin = h.addScaledVector(dir, dist); this.viser('thigh_' + c, dt, x); this.viser('calf_' + c, fin.clone().sub(g), x); this.finBut[c] = fin; return fin;
  }
  private finBut: Record<'l' | 'r', Vector3 | null> = { l: null, r: null };
  /** Hors de la foulée : le pied posé reste où il est ; s'il doit aller ailleurs, il se lève et fait un pas. Rend la cheville et l'orientation. */
  private placerPied(c: 'l' | 'r', but: Vector3, q: Quaternion, libre: boolean, dt: number): { p: Vector3; q: Quaternion } {
    const P = this.pieds[c], autre = this.pieds[c === 'l' ? 'r' : 'l'], sol = this.solLocal(), capR = this.racine.rotation.y, haut = but.y, av = new Vector3(0, 0, 1).applyQuaternion(q), cap = Math.atan2(av.x, av.z) + capR, W = this.monde(new Vector3(but.x, 0, but.z)), tour = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
    if (this.neuf && P.la) { P.de.copy(P.p); P.capDe = P.cap; P.t = 0; P.d = 0.2; if (!libre && P.leve < 0.03 && Math.hypot(P.p.x - W.x, P.p.z - W.z) < 0.09 && Math.abs(tour(P.cap - cap)) < 0.4) P.t = 1; else if (!libre && P.leve < 0.03 && autre.t < 1) P.t = 1; }
    if (!P.la) { P.p.copy(W); P.cap = cap; P.t = 1; P.leve = 0; P.la = true; }
    const pose = !libre && haut < 0.05; let y = haut;
    if (pose) {
      const loin = Math.hypot(P.p.x - W.x, P.p.z - W.z); if (P.t >= 1 && autre.t >= 1 && (loin > 0.1 || Math.abs(tour(P.cap - cap)) > 0.42)) { P.t = 0; P.de.copy(P.p); P.capDe = P.cap; P.leve = 0; P.d = 0.24 + 0.16 * Math.min(1, loin); }
      if (P.t < 1) { P.t = Math.min(1, P.t + dt / P.d); const u = MathUtils.smootherstep(P.t, 0, 1); P.p.lerpVectors(P.de, W, u); P.cap = P.capDe + tour(cap - P.capDe) * u; y = haut * u + P.leve * (1 - u) + (0.035 + 0.1 * Math.min(1, P.de.distanceTo(W))) * Math.sin(Math.PI * P.t); }
    } else { if (P.t < 1) { P.t = Math.min(1, P.t + dt / 0.3); const u = MathUtils.smootherstep(P.t, 0, 1); P.p.lerpVectors(P.de, W, u); P.cap = P.capDe + tour(cap - P.capDe) * u; y = haut * u + P.leve * (1 - u); } else { P.p.copy(W); P.cap = cap; } }
    if (P.t >= 1) P.leve = pose ? 0 : haut; const l = this.local(P.p), pe = haut < 0.12 ? Math.atan2(sol(l.x, l.z + 0.12) - sol(l.x, l.z - 0.08), 0.2) : 0, Q = new Quaternion().setFromAxisAngle(Y, tour(P.cap - cap)).multiply(q).multiply(new Quaternion().setFromAxisAngle(X, -pe)), s = sol(l.x, l.z);
    l.y = Math.max(s + this.cheville + y, s + this.hauteurPointe - this.pointe.clone().applyQuaternion(Q).y); return { p: l, q: Q };
  }
  /** Pied et orteils ; près du sol, talon levé, les orteils restent à plat. */
  private chausser(c: 'l' | 'r', q: Quaternion, haut: number) { this.poser('foot_' + c, q); const a = Math.asin(MathUtils.clamp(-new Vector3(0, 0, 1).applyQuaternion(q).y, -1, 1)), plie = MathUtils.clamp(a - 0.1, 0, 1.05) * (1 - doux(0.16, 0.3, haut)); this.poser('ball_' + c, q.clone().multiply(new Quaternion().setFromAxisAngle(X, -plie))); }
  private ecart = { l: { b: new Quaternion(), f: new Quaternion(), t: -9 }, r: { b: new Quaternion(), f: new Quaternion(), t: -9 } };
  /** Bras tels qu'ils ont été enregistrés, tenus hors du corps. */
  private brasLu(c: 'l' | 'r', Q: readonly Quaternion[], plus: Quaternion | null, ecarte = 0) {
    const x = c === 'l' ? 1 : -1, qU = Q[O.bras[c]], f = (q: Quaternion, v: Vector3) => { v.applyQuaternion(q); return plus ? v.applyQuaternion(plus) : v; }, b = f(qU, new Vector3(x, 0, 0)), a = f(Q[O.avant[c]], new Vector3(x, 0, 0)), n = new Vector3().crossVectors(b, a).addScaledVector(f(qU, new Vector3(0, -0.87 * x, 0.5 * x)), 0.22);
    if (ecarte) { const z = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), x * ecarte); b.applyQuaternion(z); a.applyQuaternion(z); n.applyQuaternion(z); } n.addScaledVector(b, -n.dot(b)).normalize();
    const o = this.epaule(c), U = this.membres['upperarm_' + c].long, L = this.membres['lowerarm_' + c].long, d = f(Q[O.main[c]], new Vector3(x, 0, 0)), t = f(Q[O.main[c]], new Vector3(0, 0, 1)), r0 = this.degager(c, o, { b, f: a, n, w: o.clone().addScaledVector(b, U).addScaledVector(a, L) }, false);
    // Le bras s'écarte du corps en douceur : on lisse l'écart, jamais le mouvement lui-même.
    const e = this.ecart[c], qb = new Quaternion().setFromUnitVectors(b, r0.b), qf = new Quaternion().setFromUnitVectors(a, r0.f), k = this.temps - e.t > 0.12 ? 1 : 1 - Math.exp(-14 * Math.max(0, this.temps - e.t)); e.b.slerp(qb, k); e.f.slerp(qf, k); e.t = this.temps; const r = { b: b.clone().applyQuaternion(e.b), f: a.clone().applyQuaternion(e.f), n: n.clone().applyQuaternion(e.b) }; r.n.addScaledVector(r.b, -r.n.dot(r.b)).normalize();
    this.viser('upperarm_' + c, r.b, r.n); this.viser('lowerarm_' + c, r.f, r.n); // Le poignet ne se casse pas au-delà de 45°.
    const an = r.f.angleTo(d); if (an > 0.78) { const w = new Vector3().crossVectors(d, r.f).normalize(); d.applyAxisAngle(w, an - 0.78); t.applyAxisAngle(w, an - 0.78); } t.addScaledVector(d, -t.dot(d)).normalize(); const H = orienter(d, t).multiply(this.paumes[c].q);
    this.poser('hand_' + c, H); // La rotation de la main se répartit le long de l'avant-bras : voir renforts.ts.
  }
  private viser(n: string, dir: Vector3, axe: Vector3) { const m = this.membres[n]; this.poser(n, new Quaternion().setFromRotationMatrix(repere(dir, axe, new Matrix4())).multiply(m.repos)); }
  private bruit(k: number, f = 1) { const t = this.temps * f; return (Math.sin(t * 1.13 + k * 7.1) + Math.sin(t * 1.93 + k * 3.7) * 0.6 + Math.sin(t * 0.47 + k * 11.3)) / 2.6; }

  get echelle() { return this.haut / 0.93; }
  /** Creux de la main au repos, dans le repère de l'os : pour y accrocher un objet d'épaisseur `r`. */
  creux(c: 'l' | 'r', r: number) { const m = this.paumes[c]; return { p: m.f.clone().multiplyScalar(m.long * 0.86).addScaledVector(m.n, r + 0.014 * this.echelle), t: m.t, n: m.n }; }
  /** La main telle qu'elle est posée : direction des doigts, du pouce et de la paume. */
  main(c: 'l' | 'r') { const m = this.paumes[c], q = this.global(this.os['hand_' + c]); return { f: m.f.clone().applyQuaternion(q), t: m.t.clone().applyQuaternion(q), n: m.n.clone().applyQuaternion(q) }; }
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
  /**
   * Tenir un objet comme un vrai bras le ferait. L'objet est à une place et dans un sens ; restent libres la hauteur du coude, la main qui tourne
   * autour de l'objet, et un peu de jeu dans son inclinaison. On cherche la position la plus confortable, tout près de celle de l'image d'avant :
   * chaque articulation reste dans ce qu'un corps sait faire, le bras ne traverse rien, et rien ne saute.
   */
  private saisir(c: 'l' | 'r', o: Vector3, b: Bras): { r: Pli; H: Quaternion } {
    const x = c === 'l' ? 1 : -1, m = this.paumes[c], e = this.echelle, U = this.membres['upperarm_' + c].long, L = this.membres['lowerarm_' + c].long, T = this.repereDe('spine_03').q, cote = new Vector3(x, 0, 0).applyQuaternion(T), haut = new Vector3(0, 1, 0).applyQuaternion(T), av = new Vector3(0, 0, 1).applyQuaternion(T), bas = haut.clone().negate(), ep = (b.rayon ?? 0) + 0.014 * e, plat = !b.axe, axe = (b.axe ?? b.paume!).clone().normalize(), jeu = b.souple ?? (plat ? 0.3 : 0.5), V = this.volume;
    // Les angles se comptent depuis le côté : ni la bouche ni les poches ne sont dans cette direction, donc rien ne se retourne en chemin.
    const p1 = cote.clone().addScaledVector(axe, -cote.dot(axe)); if (p1.lengthSq() < 0.02) p1.copy(av).addScaledVector(axe, -av.dot(axe)); p1.normalize(); const p2 = new Vector3().crossVectors(axe, p1);
    const t = new Vector3(), f = new Vector3(), n = new Vector3(), C = new Vector3(), w = new Vector3(), v = new Vector3(), k1 = new Vector3(), k2 = new Vector3(), bb = new Vector3(), ff = new Vector3(), E = new Vector3(), tmp = new Vector3(), q = new Vector3(), av0 = this.coudes[c], neuf = !av0 || this.temps - av0.t > 0.12, visee = b.coude ? b.coude.clone().normalize() : null;
    const hors = (v: number, a: number, z: number) => (v < a ? a - v : v > z ? v - z : 0);
    const essai = (S: number[], garde: boolean): number => {
      t.copy(axe).addScaledVector(p1, S[2]).addScaledVector(p2, S[3]).normalize(); f.copy(p1).multiplyScalar(Math.cos(S[1])).addScaledVector(p2, Math.sin(S[1])); f.addScaledVector(t, -f.dot(t)).normalize(); if (plat) { n.copy(t); t.crossVectors(n, f).multiplyScalar(x); } else n.crossVectors(f, t).multiplyScalar(x);
      C.copy(b.but); if (b.bout) C.addScaledVector(axe, b.bout).addScaledVector(t, -b.bout); w.copy(C).addScaledVector(f, -m.long * 0.86).addScaledVector(n, -ep); v.copy(w).sub(o); const brut = v.length(), dist = MathUtils.clamp(brut, 0.16, (U + L) * 0.985); v.normalize();
      // Le coude : un angle autour de la ligne épaule-poignet, compté du côté vers le bas.
      k1.copy(cote).addScaledVector(v, -cote.dot(v)); if (k1.lengthSq() < 1e-4) k1.copy(bas).addScaledVector(v, -bas.dot(v)); k1.normalize(); k2.crossVectors(v, k1).multiplyScalar(-x); const al = Math.acos(MathUtils.clamp((U * U + dist * dist - L * L) / (2 * U * dist), -1, 1)); tmp.copy(k1).multiplyScalar(Math.cos(S[0])).addScaledVector(k2, Math.sin(S[0])); bb.copy(v).multiplyScalar(Math.cos(al)).addScaledVector(tmp, Math.sin(al)); E.copy(o).addScaledVector(bb, U); ff.copy(o).addScaledVector(v, dist).sub(E).normalize();
      const coude = Math.acos(MathUtils.clamp(bb.dot(ff), -1, 1)), leve = Math.acos(MathUtils.clamp(bb.dot(bas), -1, 1)), poignet = Math.asin(MathUtils.clamp(ff.dot(n), -1, 1)), lat = -Math.asin(MathUtils.clamp(ff.dot(t), -1, 1));
      // Rotation de l'épaule : on ramène le bras le long du corps, et l'on regarde où pointe l'avant-bras.
      q.crossVectors(bb, bas); const lq = q.length(); tmp.copy(ff); if (lq > 1e-4) tmp.applyAxisAngle(q.multiplyScalar(1 / lq), leve); const rot = Math.atan2(-tmp.dot(cote), tmp.dot(av)); // + vers le ventre
      tmp.copy(bb).negate().addScaledVector(ff, bb.dot(ff)).normalize(); q.copy(t).addScaledVector(ff, -t.dot(ff)).normalize(); const pau = -x * Math.atan2(new Vector3().crossVectors(tmp, q).dot(ff), tmp.dot(q));
      let k = (plat ? 0.5 : 1.5) * poignet * poignet + 1.5 * lat * lat + (plat ? 0 : 1.1 * (1 + n.dot(cote))) + 0.16 * pau * pau + 0.22 * (rot - 0.35) ** 2 + 1.3 * Math.max(0, Math.min(leve, Math.acos(MathUtils.clamp(-bb.y, -1, 1))) - 0.7) ** 2 + 0.3 * Math.max(0, -bb.dot(av)) + 60 * Math.max(0, -bb.dot(av) - 0.84) + (1.1 / jeu) * (S[2] ** 2 + S[3] ** 2) + 30 * (hors(poignet, -0.75, plat ? 1.18 : 0.8) + hors(lat, -0.42, 0.28)) + 24 * (hors(pau, -1.3, 1.35) + hors(rot, -1.0, 1.4)) + 40 * (hors(Math.hypot(S[2], S[3]), 0, jeu) + hors(coude, 0, 2.5)) + 40 * Math.max(0, 0.45 - ff.dot(f)) + 300 * Math.abs(brut - dist) + 20 * hors(bb.dot(cote), -0.55, 1);
      if (visee) k += (plat ? 0.9 : 0.35) * (1 - tmp.copy(bb).dot(visee));
      if (V) for (const [z, y] of [[0, 0.05], [0.4, 0.044], [0.8, 0.038]] as const) { const d = V.sortir(tmp.copy(E).lerp(w, z), y * e, x, this.repereDe, 0.5).length(); k += 900 * d * d + 14 * d; }
      if (av0 && !neuf) k += 0.9 * ((S[0] - av0.S[0]) ** 2 + (S[1] - av0.S[1]) ** 2) + 2 * ((S[2] - av0.S[2]) ** 2 + (S[3] - av0.S[3]) ** 2); if (garde) essaiPris = { b: bb.clone(), f: ff.clone(), n: new Vector3().crossVectors(bb, ff).normalize(), w: o.clone().addScaledVector(v, dist), F: f.clone(), T: t.clone() }; return k;
    }; let essaiPris: (Pli & { F: Vector3; T: Vector3 }) | null = null;
    let S: number[], mieux = Infinity; if (neuf) { S = [1, 0, 0, 0]; for (let i = 0; i < 9; i++) for (let j = 0; j < 14; j++) { const s = [-0.1 + i * 0.27, (j / 14) * Math.PI * 2 - Math.PI, 0, 0], k = essai(s, false); if (k < mieux) { mieux = k; S = s; } } } else { S = [...av0!.S]; mieux = essai(S, false); }
    for (let pas = neuf ? 0.2 : 0.08, i = 0; i < (neuf ? 14 : 7); i++) { let bouge = false; for (let j = 0; j < 4; j++) for (const s of [pas, -pas]) { const S2 = [...S]; S2[j] += s * (j < 2 ? 1 : 0.6); const k = essai(S2, false); if (k < mieux - 1e-7) { mieux = k; S = S2; bouge = true; break; } } if (!bouge) pas *= 0.45; }
    // Une bien meilleure prise de l'autre côté de l'objet ? La main tourne pour y aller, sans à-coup.
    if (!neuf) { let ailleurs = mieux - 0.35, vers: number[] | null = null; for (let j = 1; j < 6; j++) for (const d of [0, -0.6, 0.6]) { const s = [S[0] + d, S[1] + (j > 3 ? j - 6 : j) * 1.05, 0, 0], k = essai(s, false) - 0.85 * ((s[0] - av0!.S[0]) ** 2 + (s[1] - av0!.S[1]) ** 2); if (k < ailleurs) { ailleurs = k; vers = s; } } if (vers) S = vers; }
    // Le coude et la main ne changent d'avis que doucement.
    if (!neuf) { const dt = Math.max(1e-3, this.temps - av0!.t), v0 = av0!.v; S = S.map((s, i) => { const but = (s - av0!.S[i]) / dt, k = 1 - Math.exp(-dt * 16), lim = i < 2 ? 5 : 2.5; v0[i] += (MathUtils.clamp(but, -lim, lim) - v0[i]) * k; return av0!.S[i] + v0[i] * dt; }); }
    essai(S, true); const g = essaiPris!; this.coudes[c] = { S, v: neuf ? [0, 0, 0, 0] : av0!.v, t: this.temps }; return { r: g, H: orienter(g.F, g.T).multiply(m.q) };
  }
  /** Où pointe un coude au repos, pour un bras qui part dans cette direction. */
  private arriere(c: 'l' | 'r', v: Vector3): Vector3 { const d = new Vector3(c === 'l' ? 0.45 : -0.45, -0.1, -0.9).applyQuaternion(this.repereDe('spine_03').q); return d.addScaledVector(v, -d.dot(v)).normalize(); }
  /** Entre le balancement du bras et sa position finale : le poignet fait le chemin, le coude suit, et rien ne coupe à travers le ventre. */
  private fondre(c: 'l' | 'r', o: Vector3, r: Pli, k: number): Pli {
    if (k > 0.999) return r; const e = this.echelle, x = c === 'l' ? 1 : -1, w0 = this.racine.worldToLocal(this.os['hand_' + c].getWorldPosition(new Vector3())), e0 = this.racine.worldToLocal(this.os['lowerarm_' + c].getWorldPosition(new Vector3())), e1 = o.clone().addScaledVector(r.b, this.membres['upperarm_' + c].long), w = w0.clone().lerp(r.w, k), V = this.volume;
    if (V) for (const d of [0, 0.075]) { const p = V.sortir(w.clone().addScaledVector(r.f, d * e), 0.045 * e, x, this.repereDe, 0.6); w.addScaledVector(p, 1 - k ** 4); }
    const ec = (E: Vector3, W: Vector3) => { const v = W.clone().sub(o).normalize(), p = E.clone().sub(o); return p.addScaledVector(v, -p.dot(v)); }, a = ec(e0, w0), b = ec(e1, r.w), franc = doux(0.02, 0.09, a.length()); if (a.lengthSq() < 1e-6) a.copy(b); a.normalize(); b.normalize();
    // Le côté où pointe le coude tourne avec le bras : sans cela, il se retournait quand la main partait de loin derrière.
    { const v = w.clone().sub(o).normalize(), suit = (d: Vector3, W: Vector3) => d.applyQuaternion(new Quaternion().setFromUnitVectors(W.clone().sub(o).normalize(), v)); suit(a, w0); suit(b, r.w);
      // Bras presque tendu, le pli ne dit plus où va le coude : on prend sa place naturelle, vers l'arrière et un peu dehors.
      a.lerp(this.arriere(c, v), 1 - franc).normalize(); } return this.plier(c, o, w, a.lerp(b, k).normalize());
  }
  private coudes: Record<'l' | 'r', { S: number[]; v: number[]; t: number } | null> = { l: null, r: null }; private monte = { l: 0, r: 0 };
  /** L'épaule accompagne le bras qui monte : la clavicle se lève d'un tiers environ de ce que fait le bras au-delà de 30°. */
  private hausser(c: 'l' | 'r', b: Vector3, k: number) {
    const x = c === 'l' ? 1 : -1, T = this.repereDe('spine_03').q, haut = new Vector3(0, 1, 0).applyQuaternion(T), av = new Vector3(0, 0, 1).applyQuaternion(T), leve = Math.acos(MathUtils.clamp(-b.dot(haut), -1, 1)), but = 0.3 * doux(0.5, 2.3, leve) * k; this.monte[c] += MathUtils.clamp(but - this.monte[c], -0.02, 0.02);
    if (this.monte[c] < 0.002) return; const q = this.global(this.os['clavicle_' + c]).clone().premultiply(new Quaternion().setFromAxisAngle(av, x * this.monte[c])).premultiply(new Quaternion().setFromAxisAngle(haut, -x * 0.5 * this.monte[c] * Math.max(0, b.dot(av)))); this.poser('clavicle_' + c, q); this.os['clavicle_' + c].updateMatrixWorld(true); this.reperes.clear();
  }
  /** Amène une main vers un point. `k` : part du chemin, 0 à 1. */
  private tendre(c: 'l' | 'r', b: Bras, k: number) {
    const cote = c === 'l' ? 1 : -1, U = this.membres['upperarm_' + c], L = this.membres['lowerarm_' + c]; if (this.dernier[c]) this.hausser(c, this.dernier[c]!, k); const o = this.racine.worldToLocal(U.os.getWorldPosition(new Vector3())), m = this.paumes[c], main = b.axe || b.paume, pole = b.coude ?? new Vector3(cote * 0.75, -0.75, -0.35), qH = this.global(this.os['hand_' + c]).clone();
    let oriente: Quaternion | null = null, r: Pli; if (main) { const g = this.saisir(c, o, b); r = g.r; oriente = g.H; } else r = this.degager(c, o, this.plier(c, o, b.but, pole), false);
    const lieu = (n: string) => this.racine.worldToLocal(this.os[n].getWorldPosition(new Vector3())), e0 = lieu('lowerarm_' + c), b0 = e0.clone().sub(o).normalize(), f0 = lieu('hand_' + c).sub(e0).normalize(), n0 = new Vector3().crossVectors(b0, f0); { const franc = doux(0.15, 0.6, n0.length()), v = b0.clone().add(f0).normalize(); if (n0.lengthSq() > 1e-6) n0.normalize(); n0.lerp(this.arriere(c, v).cross(v), 1 - franc).normalize(); }
    const cadre = (d: Vector3, n: Vector3) => new Quaternion().setFromRotationMatrix(repere(d, n, new Matrix4())).multiply(L.repos), l0 = cadre(f0, n0).invert().multiply(qH), l1 = oriente ? cadre(r.f, r.n).invert().multiply(oriente) : new Quaternion();
    r = this.fondre(c, o, r, k); const b2 = r.b, f2 = r.f, n2 = r.n; this.dernier[c] = b2;
    this.viser('upperarm_' + c, b2, n2); this.viser('lowerarm_' + c, f2, n2); const l = this.global(L.os).clone();
    // En chemin, la main tourne autour de l'avant-bras, pas dans le vide : le poignet reste entre deux positions qu'il sait tenir.
    const A = l1.slerp(l0, 1 - k); qH.copy(l).multiply(A); const O = qH.clone().multiply(m.q.clone().invert()), V = f2.clone().applyQuaternion(O.clone().invert()), z = MathUtils.clamp(V.z * cote, -0.87, b.axe ? 0.89 : 0.95) * cote, y = MathUtils.clamp(V.y, -0.38, 0.55);
    if (z !== V.z || y !== V.y || V.x < 0.14) { V.set(Math.sqrt(Math.max(0.02, 1 - z * z - y * y)), y, z).normalize().applyQuaternion(O); qH.premultiply(new Quaternion().setFromUnitVectors(V, f2)); }
    this.poser('hand_' + c, qH);
  }
  /** Ferme ou ouvre les doigts, sans à-coup. 0 : tendus, 0,4 : au repos, 1 : fermés. Chaque doigt a sa petite vie. */
  private serrer(c: 'l' | 'r', but: number, evase = 0) {
    const k = (this.ferme[c] += MathUtils.clamp(but - this.ferme[c], -0.06, 0.06)), ev = (this.evase[c] += MathUtils.clamp(evase - this.evase[c], -0.05, 0.05)), vif = Math.max(0, 1 - Math.abs(k - 0.4) * 2.4), q = new Quaternion();
    for (const f of this.doigts[c]) {
      const r = RELACHE[f.d][f.i], m = SERRE[f.d][f.i], a = k < 0.4 ? (r * k) / 0.4 : MathUtils.lerp(r, m, (k - 0.4) / 0.6); f.o.quaternion.setFromAxisAngle(f.axe, (f.d ? a : a * (1 - ev)) + vif * 0.07 * this.bruit((c === 'l' ? 20 : 40) + f.d * 3, 0.9));
      if (ev && f.couche) f.o.quaternion.slerp(f.couche, ev); if (ev && !f.i) f.o.quaternion.premultiply(q.setFromAxisAngle(f.ecart, (c === 'l' ? 1 : -1) * ev * [0.3, 0.09, 0.02, -0.07, -0.16][f.d]));
    }
  }
  /** Il baisse la tête (rad), en plus de ce que veut le geste. */ nuque = 0;
  /** Pose une main bien à plat : `but` est le creux de la main, `paume` ce qu'elle regarde. */
  private plaquer(c: 'l' | 'r', but: Vector3, paume: Vector3, k: number, coude?: Vector3, plat = 0.1) { if (k > 0.01) { this.tendre(c, { but, paume, poids: 1, coude }, Math.min(1, k)); this.repli[c] = MathUtils.lerp(0.4, plat, Math.min(1, k)); this.large[c] = Math.min(1, k); } }
  private repli = { l: 0.4, r: 0.4 }; private large = { l: 0, r: 0 };
  private gestes() {
    this.batons?.(); this.avantBras?.();
    for (const c of ['l', 'r'] as const) { const b = this.bras[c]; this.serrer(c, b.poids > 0.25 ? b.poing ?? 0.4 : this.repli[c], b.poids > 0.25 ? (b.poing ?? 0.4) < 0.3 ? 0.6 : 0 : this.large[c]); this.large[c] = 0; if (b.poids >= 0.005) this.tendre(c, b, MathUtils.smoothstep(b.poids, 0, 1)); }
    this.finir();
  }
  /** Prend une pose complète : s'agenouiller, s'asseoir, ramper, sauter… Pieds et mains vont exactement où on le demande. */
  posture(P: Posture, dt: number, haut?: PoseLue): void {
    this.debuter(dt); const { os } = this, e = this.haut / 0.93, X_ = (a: number) => new Quaternion().setFromAxisAngle(X, a), Y_ = (a: number) => new Quaternion().setFromAxisAngle(Y, a), sol = this.solLocal();
    const [y, z, x, incl, dos, tete, tour, regard] = P, qB = Y_(tour * 0.3).multiply(X_(incl)), s0 = (sol(0, 0) + sol(P[8], P[10]) + sol(P[12], P[14])) / 3; this.bassin(new Vector3(x * e, y * e - this.hanche.y + s0, z * e), qB); const b = os.pelvis;
    for (const cote of [1, -1] as const) {
      const c = cote === 1 ? 'l' : 'r', i = cote === 1 ? 8 : 12, bas = P[i + 1] < 0.02 && Math.abs(P[i + 3]) < 0.3, r = this.placerPied(c, new Vector3(P[i] * e, bas ? 0 : Math.max(0.051, P[i + 1] * e), P[i + 2] * e), Y_(cote * 0.12).multiply(X_(P[i + 3])), false, dt); this.jambeVers(c, r.p, new Vector3(1, 0, -cote * 0.16)); this.chausser(c, r.q, P[i + 1]);
    }
    if (haut) { this.troncLu(haut.q, null, regard); b.updateMatrixWorld(true); for (const c of ['l', 'r'] as const) { this.brasLu(c, haut.q, null); this.repli[c] = 0.34; } this.gestes(); return; }
    const [sTete, sGenoux, sHanches, fin] = [P[22] ?? 0, P[23] ?? 0, P[24] ?? 0, P[25] ?? 0];
    const t = (k: number) => Y_(tour * (0.3 + 0.7 * k)).multiply(X_(MathUtils.lerp(incl, dos, k))); this.poser('spine_01', t(0.35)); this.poser('spine_02', t(0.7)); const T = t(1); this.poser('spine_03', T);
    this.poser('neck_01', Y_(tour + regard * 0.45).multiply(X_(MathUtils.lerp(dos, tete, 0.45)))); this.poser('head', Y_(tour + regard).multiply(X_(tete))); b.updateMatrixWorld(true);
    for (const [c, i] of [['l', 16], ['r', 19]] as const) { this.poser('clavicle_' + c, T); this.viser('upperarm_' + c, new Vector3(0, -1, 0).applyQuaternion(T), X); this.viser('lowerarm_' + c, new Vector3(0, -1, 0.1).applyQuaternion(T), X); this.poser('hand_' + c, T.clone()); this.tendre(c, { but: new Vector3(P[i] * e, P[i + 1] * e, P[i + 2] * e), poids: 1 }, 1);
      const cote = c === 'l' ? 1 : -1, bas = P[i + 1] * e; this.repli[c] = 0.4 + 0.3 * fin;
      // Tout près du sol, la paume s'y pose à plat ; sur un genou, elle l'enveloppe ; sur la tête, elle la protège.
      if (bas < 0.24 && !fin) { const x = P[i] * e, z = P[i + 2] * e + 0.03; this.plaquer(c, new Vector3(x, sol(x, z) + 0.004, z), new Vector3(0, -1, 0), 1 - doux(0.1, 0.24, P[i + 1]), new Vector3(cote * 0.7, 0.1, -0.7)); }
      if (sGenoux) this.appuyer(c, 0.9, sGenoux);
      if (sHanches) this.surHanche(c, sHanches); if (sTete) this.surTete(c, sTete);
    }
    this.gestes();
  }
  /** Une main qui arrive au sol s'y pose à plat, au lieu de passer dessous. */
  private auSol(c: 'l' | 'r', sol: (x: number, z: number) => number) {
    const w = this.racine.worldToLocal(this.os['hand_' + c].getWorldPosition(new Vector3())), d = this.paumes[c].f.clone().applyQuaternion(this.global(this.os['hand_' + c])).setY(0).multiplyScalar(this.paumes[c].long * 0.8), x = w.x + d.x, z = w.z + d.z, s = sol(x, z), h = Math.min(w.y - sol(w.x, w.z), w.y - s); if (h > 0.2 * this.echelle) return;
    this.plaquer(c, new Vector3(x, s + 0.004, z), new Vector3(0, -1, 0), 1 - doux(0.07, 0.2, h / this.echelle), new Vector3(c === 'l' ? 0.8 : -0.8, 0.15, -0.6));
  }
  private surHanche(c: 'l' | 'r', k: number) { const V = this.volume, x = c === 'l' ? 1 : -1; if (!V) return; const h = V.taille(0.045 * this.echelle, x * 1.35, this.repereDe); this.plaquer(c, h.p, h.n.clone().negate(), k, new Vector3(x * 0.9, 0.1, -0.6), 0.32); }
  private surTete(c: 'l' | 'r', k: number) { const x = c === 'l' ? 1 : -1, e = this.echelle, t = this.repereDe('head'), n = new Vector3(x * 0.45, 0.62, -0.62).normalize(); this.plaquer(c, t.p.clone().add(n.clone().multiplyScalar(0.118 * e).add(new Vector3(0, 0.075 * e, 0.02)).applyQuaternion(t.q)), n.applyQuaternion(t.q).negate(), k, new Vector3(x * 0.9, 0.2, 0.5)); }
  /** Main en visière, au bord du front. */
  private visiere(c: 'l' | 'r', k: number) { const x = c === 'l' ? 1 : -1, e = this.echelle, t = this.repereDe('head'); this.plaquer(c, t.p.clone().add(new Vector3(x * 0.035, 0.088, 0.128).multiplyScalar(e).applyQuaternion(t.q)), new Vector3(0, -1, -0.12).normalize().applyQuaternion(t.q), k, new Vector3(x * 0.9, -0.35, 0.1), 0.16); }
  /** Bassin, dos, cou et tête d'une pose lue. `plus` : inclinaison ajoutée, de plus en plus forte vers le haut. */
  private troncLu(Q: readonly Quaternion[], plus: ((k: number) => Quaternion) | null, regard: number, tete = 0) {
    const f = (n: string, i: number, k: number, r = 0) => { const q = Q[i].clone(); if (plus) q.premultiply(plus(k)); if (r) q.premultiply(new Quaternion().setFromAxisAngle(Y, r)); if (i === O.tete || i === O.cou) q.multiply(new Quaternion().setFromAxisAngle(X, i === O.tete ? tete : tete * 0.5)); this.poser(n, q); };
    f('spine_01', O.dos1, 0.4, regard * 0.1); f('spine_02', O.dos2, 0.7, regard * 0.2); f('spine_03', O.dos3, 1, regard * 0.3); f('neck_01', O.cou, 0.7, regard * 0.62); f('head', O.tete, 0.4, regard); for (const c of ['l', 'r'] as const) f('clavicle_' + c, O.cl[c], 1, regard * 0.3);
  }
  private lue: PoseLue | null = null;
  /** Joue un geste enregistré : `t` est l'instant lu dans la prise. */
  jouer(prise: string, t: number, dt: number, o: Jeu = {}): void {
    this.debuter(dt); const P = (this.lue = lirePrise(prise, t, this.lue ?? undefined)), Lj = this.jambe + this.mollet, sol = this.solLocal(), regard = o.regard ?? 0, tour = o.tour ?? 0, k = o.poids ?? 1, qT = new Quaternion().setFromAxisAngle(Y, tour), T = (v: Vector3) => v.applyQuaternion(qT); if (tour) { for (const q of P.q) q.premultiply(qT); T(P.b); T(P.l); T(P.r); }
    // Essoufflé, la poitrine se soulève et les épaules montent avec elle.
    const ess = this.essouffle, sf = Math.sin(this.temps * (1.5 + 4.6 * ess)), souffle = sf * (0.008 + 0.03 * ess), s0 = (sol(0, 0) + sol(P.l.x * Lj, P.l.z * Lj) + sol(P.r.x * Lj, P.r.z * Lj)) / 3;
    const hb = new Vector3(P.b.x, 1 + P.b.y, P.b.z).multiplyScalar(Lj), c0 = new Vector3(0, this.hanche.y, this.hanche.z).applyQuaternion(P.q[0]); hb.y = Math.max(hb.y + this.cheville, 0.115 * this.echelle) + s0 + (o.haut ?? 0); this.bassin(hb.sub(c0), P.q[0]);
    for (const c of ['l', 'r'] as const) { const v = P[c], r = this.placerPied(c, new Vector3(v.x * Lj, Math.max(0, v.y * Lj - 0.012), v.z * Lj), P.q[O.pied[c]], !!o.libre, dt); r.p.y += o.haut ?? 0; this.jambeVers(c, r.p, new Vector3(1, 0, 0).applyQuaternion(P.q[O.cuisse[c]])); this.chausser(c, r.q, v.y * Lj); }
    if (o.buste) { const h = lirePrise(o.buste, instant(o.buste, this.temps + this.decale)); for (let i = O.dos1; i <= O.main.r; i++) P.q[i].copy(h.q[i]); }
    this.troncLu(P.q, x => new Quaternion().setFromAxisAngle(X, -souffle * x * 0.7 + (o.dos ?? 0) * x), regard, (o.tete ?? 0) + souffle * 0.4 + this.nuque); this.os.pelvis.updateMatrixWorld(true);
    const main = o.mains?.({ l: this.finBut.l!, r: this.finBut.r!, e: this.echelle });
    for (const c of ['l', 'r'] as const) {
      const x = c === 'l' ? 1 : -1; this.poser('clavicle_' + c, this.global(this.os['clavicle_' + c]).clone().premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), x * (0.5 + 0.5 * sf) * 0.09 * ess))); this.os['clavicle_' + c].updateMatrixWorld(true); this.brasLu(c, P.q, null); this.repli[c] = 0.4; this.auSol(c, sol);
      const m = main?.[c]; if (m) { this.tendre(c, { but: m, poids: 1 }, k); this.repli[c] = 0.62; } if (o.genoux) this.appuyer(c, 0.9, o.genoux * k); if (o.hanches) this.surHanche(c, o.hanches * k); if (o.crane) this.surTete(c, o.crane * k); if (o.visiere && c === 'r') this.visiere(c, o.visiere * k);
    }
    if (o.apres) o.apres(); this.gestes();
  }
  /** De 0 à 1 : à quel point il manque d'air. */ essouffle = 0; /** Celui-ci fête en sautant, au lieu d'applaudir. */ fete = Math.random() < 0.3; attitude: 'debout' | 'attente' = Math.random() < 0.5 ? 'debout' : 'attente'; private decale = Math.random() * 9;
  /** La main se pose à plat sur la cuisse, au-dessus du genou, le coude ouvert. `t` : de la hanche (0) au genou (1). Trop loin, elle remonte. */
  private appuyer(c: 'l' | 'r', t: number, k: number) {
    const V = this.volume; if (!V) return; const cote = c === 'l' ? 1 : -1, o = this.repereDe('upperarm_' + c).p, max = (this.membres['upperarm_' + c].long + this.membres['lowerarm_' + c].long) * 0.97 + this.paumes[c].long * 0.4; let s = V.cuisse(c, t, cote * 0.3, this.jambe, this.repereDe);
    while (t > 0.45 && s.p.distanceTo(o) > max) s = V.cuisse(c, (t -= 0.04), cote * 0.3, this.jambe, this.repereDe);
    this.plaquer(c, s.p, s.n.negate(), k, new Vector3(cote * 0.95, 0.05, -0.45), 0.24);
  }
  private solLocal(sol = this.sol) { const pos = this.racine.position, cy = Math.cos(this.racine.rotation.y), sy = Math.sin(this.racine.rotation.y); return (x: number, z: number) => sol(pos.x + x * cy + z * sy, pos.z - x * sy + z * cy) - pos.y; }

  private allant = new Allant();
  /** Avance l'animation de `dt` secondes. La racine doit déjà être placée au sol, tournée vers l'avant. */
  avancer(dt: number, a: Allure): void {
    // On ne court pas à l'arrêt : on part et on s'arrête en marchant.
    const lent = doux(0.7, 1.8, a.vitesse); if (a.course > lent) a = { ...a, course: lent };
    this.debuter(dt); if (this.neuf) this.phase = Math.random() < 0.5 ? 0.3 : 0.8; const f = a.style === 'boite' ? 0.86 + 0.12 * a.vitesse : cadence(a), avant = this.phase; this.repli.l = this.repli.r = 0.42 + 0.16 * a.course;
    this.essouffle += (MathUtils.clamp(0.25 * a.course + 0.75 * a.fatigue + 0.8 * Math.max(0, a.pente), 0, 1) - this.essouffle) * (1 - Math.exp(-dt * 0.35));
    this.phase = (this.phase + dt * f) % 1;
    if (this.phase < avant) this.surAppui(1);
    if (avant < 0.5 && this.phase >= 0.5) this.surAppui(-1);
    this.pose(this.phase, a, a.vitesse / f);
  }

  /** Debout, sur place : il attend, reprend son souffle, regarde. `joie` de 0 (rien) à 1 (applaudit ou saute de joie). */
  debout(dt: number, joie: number, regard: number): void {
    this.essouffle *= Math.exp(-dt * 0.05); if (joie > 0.7 && this.fete) { this.jouer('joie', instant('joie', this.temps + this.decale), dt, { regard: regard * 0.5 }); return; }
    const t = this.temps, bat = Math.max(0, Math.sin(t * (13 + this.decale * 0.35))) ** 0.7, clap = 0.055 + 0.13 * bat, e = this.echelle;
    this.jouer(this.attitude, instant(this.attitude, t + this.decale), dt, { regard, dos: 0.14 * this.essouffle, tete: 0.12 * this.essouffle, haut: joie * 0.012 * Math.max(0, Math.sin(t * 6)), apres: joie > 0.02 ? () => {
      // Il applaudit : les paumes se cherchent devant la poitrine, une main un peu plus haute que l'autre.
      const milieu = this.poitrine(new Vector3(0.02, 0.03 + 0.03 * Math.sin(t * 1.3), 0.3)); for (const cote of [1, -1] as const) this.plaquer(cote === 1 ? 'l' : 'r', milieu.clone().add(new Vector3(cote * clap * e * 0.5, cote * 0.012, 0)), new Vector3(-cote, cote * 0.12, 0.1).normalize(), doux(0, 0.6, joie), new Vector3(cote * 0.8, -0.7, 0), 0.16);
    } : undefined });
  }

  private pose(phase: number, a: Allure, foulee: number): void {
    const co = a.course, raide = doux(0.07, 0.2, a.pente) * (1 - co), desc = doux(0.04, 0.22, -a.pente), monte = doux(0.03, 0.25, a.pente), fat = a.fatigue, A = this.allant, Lj = this.jambe + this.mollet, X_ = (r: number) => new Quaternion().setFromAxisAngle(X, r);
    const vite = doux(3.9, 5.3, a.vitesse), lente = (1 - doux(2.3, 3.3, a.vitesse)) * 0.9, use = 0.6 * doux(0.5, 0.95, fat);
    A.poser(phase, a.style ? { [a.style]: 1 } : { vite: co * vite, lente: co * (1 - vite) * (1 - use) * lente, course: co * (1 - vite) * (1 - use) * (1 - lente), fatigue: co * (1 - vite) * use, cote: (1 - co) * raide, lasse: (1 - co) * (1 - raide) * use, marche: (1 - co) * (1 - raide) * (1 - use) }, p => MathUtils.clamp(p + co * (0.03 * fat - 0.016 * (a.vitesse - 3.3)), 0.2, 0.75));
    const appui = A.appui, course = foulee * appui, ampl = MathUtils.clamp(foulee / (A.v * A.T * Lj), 0.3, 1.7), vire = MathUtils.clamp(a.virage ?? 0, -1.6, 1.6), tr = a.trebuche ?? 0, tb = Math.abs(tr), el = MathUtils.clamp(a.elan ?? 0, -2.2, 2.2);
    // --- Bassin : il suit un sol lissé, un peu en avance sur le corps.
    const sol = this.solLocal(), lisse = this.base ? this.solLocal(this.base) : sol, solB = (lisse(0, 0.3) + lisse(0, 0) + lisse(0, -0.25)) / 3, flex = a.style ? 0 : co * (0.012 * desc + 0.01 * fat + 0.035 * monte) + (1 - co) * (0.012 + 0.02 * a.mains + 0.015 * desc) + 0.05 * tb + 0.014 * Math.max(0, -el);
    // L'inclinaison du corps entier : en avant dans la montée et avec la fatigue, vers l'intérieur dans un virage.
    const penche = a.style ? 0 : co * (0.3 * monte - 0.05 * desc) + (1 - co) * (raide * 0.5 * Math.max(0, a.pente - 0.2) - 0.03 * desc) + 0.1 * fat + 0.16 * a.mains + 0.055 * el + 0.5 * tb, roule = -(0.13 + 0.05 * co * vite) * vire - 0.3 * tr, sf = Math.sin(this.temps * (2.2 + 2.2 * co + 2 * fat)) * (0.006 + 0.016 * this.essouffle), Z = new Vector3(0, 0, 1);
    const qB = A.q[O.bassin].clone().premultiply(X_(penche * 0.4)).premultiply(new Quaternion().setFromAxisAngle(Z, roule * 0.3)), c0 = new Vector3(0, this.hanche.y, this.hanche.z).applyQuaternion(qB), hb = new Vector3(A.bassin.x * Lj, solB + this.cheville + Lj * (1 + A.bassin.y - flex), A.bassin.z * Lj * ampl); this.bassin(hb.clone().sub(c0), qB); const bassin = this.os.pelvis;
    // --- Jambes
    for (const cote of [1, -1] as const) {
      const c = cote === 1 ? 'l' : 'r', ph = (phase + (cote === 1 ? 0 : 0.5)) % 1, F = A.aux[c], P = A.pied[c], pt = this.pointe, large = cote * Math.max(0.028, cote * P.x0 * Lj + 0.012 * desc + 0.01 * fat), devant = A.dv * Lj * ampl + course * 0.03 * desc + pt.z;
      // Avant du pied pendant l'appui : fixe dans le monde, donc il recule dans le repère du coureur.
      const appuiA = (u: number, i: number) => {
        const zb = devant - u * course, pitch = Math.abs(i) < 0.05 ? 0 : -(i - Math.sign(i) * 0.05), pe = Math.atan2(sol(large, zb + 0.06) - sol(large, zb - 0.12), 0.18), tot = pitch - pe;
        // Talon levé ou à plat : on tourne autour de l'avant du pied. Pose talon : autour du talon.
        const v = new Vector3(0, -pt.y, -pt.z).applyAxisAngle(X, tot); if (pitch < 0) v.y += Math.sin(-pitch) * 0.17; return { p: new Vector3(large, sol(large, zb) + this.hauteurPointe + v.y, zb + v.z), tot };
      };
      let cheville: Vector3, inclin: number; const lu = (q: readonly number[]) => new Vector3(large + (q[0] * Lj - P.x0 * Lj) * 0.8, 0, q[2] * Lj * ampl).setY(lisse(large, q[2] * Lj * ampl) + this.cheville + q[1] * Lj * (a.style ? 1 : Math.pow(ampl, 0.6)));
      if (ph < appui) { const r = appuiA(ph / appui, P.i); cheville = r.p; inclin = r.tot; }
      else {
        // Envol : la trajectoire enregistrée, corrigée pour partir du dernier appui et arriver au prochain.
        const u = (ph - appui) / (1 - appui), d0 = appuiA(1, F.fin[3]), d1 = appuiA(0, F.deb[3]), k0 = 1 - doux(0, 0.75, u), k1 = doux(0.3, 1, u);
        cheville = lu([P.x, P.y, P.z]).addScaledVector(d0.p.clone().sub(lu(F.fin)), k0).addScaledVector(d1.p.clone().sub(lu(F.deb)), k1); inclin = -P.i + (d0.tot + F.fin[3]) * k0 + (d1.tot + F.deb[3]) * k1;
        cheville.y = Math.max(cheville.y, sol(large, cheville.z) + this.hauteurPointe - pt.y * Math.cos(inclin) + pt.z * Math.sin(inclin) + 0.03 * Math.sin(u * Math.PI));
      }
      // On arrive d'un autre geste : le pied rejoint sa foulée depuis là où il était.
      const Pi = this.pieds[c]; if (this.neuf && Pi.la) Pi.de.copy(this.local(Pi.p).setY(this.local(Pi.p).y + Pi.leve)).sub(cheville.clone().setY(sol(cheville.x, cheville.z))); if (this.reste > 0 && Pi.la) { cheville.x += Pi.de.x * this.k; cheville.z += Pi.de.z * this.k; }
      const fin = this.jambeVers(c, cheville, new Vector3(1, 0, -cote * (0.07 + 0.05 * raide))), ouvre = new Quaternion().setFromAxisAngle(Y, cote * 0.1); this.poser('foot_' + c, ouvre.clone().multiply(X_(inclin)));
      const plie = ph < appui ? Math.max(0, inclin - 0.12) * 0.82 : Math.max(0, inclin - 0.12) * 0.82 * (1 - doux(appui, appui + 0.1, ph)) + 0.12 * doux(appui, appui + 0.1, ph); this.poser('ball_' + c, ouvre.multiply(X_(inclin - plie)));
      { const w = this.monde(fin), g = sol(fin.x, fin.z); Pi.p.set(w.x, g + this.racine.position.y, w.z); Pi.leve = Math.max(0, fin.y - g - this.cheville); Pi.cap = this.racine.rotation.y + cote * 0.1; Pi.t = 1; Pi.la = true; }
    }
    // --- Tronc, tête et bras
    const plus = (k: number) => new Quaternion().setFromAxisAngle(Z, roule * k + 0.012 * this.bruit(1) * k).multiply(X_(penche * (0.4 + 0.6 * k) + sf * k)), tourne = 0.06 * this.bruit(5, 0.35) + 0.32 * vire; this.troncLu(A.q, plus, tourne, 0.02 + 0.13 * fat * (1 - 0.6 * co) + 0.05 * desc - penche * 0.25 + 0.03 * this.bruit(4, 0.7)); bassin.updateMatrixWorld(true); const pb = plus(0.7).premultiply(new Quaternion().setFromAxisAngle(Y, tourne * 0.3));
    for (const c of ['l', 'r'] as const) { this.brasLu(c, A.q, pb, co * (0.04 + 0.2 * desc) + 0.75 * tb * (Math.sign(tr) === (c === 'l' ? 1 : -1) ? 1 : 0.7)); if (a.mains > 0.01) this.appuyer(c, 0.84, a.mains); }
    this.gestes();
  }
}
/** Ce qu'on ajoute à un geste enregistré. */
export interface Jeu { /** Les pieds suivent la prise sans se poser : saut, chute, reptation. */ libre?: boolean; regard?: number; tour?: number; dos?: number; tete?: number; /** Monte le corps entier (m). */ haut?: number; /** Dos, tête et bras pris dans une autre prise. */ buste?: string; /** Part des contacts ci-dessous, 0 à 1. */ poids?: number; genoux?: number; hanches?: number; crane?: number; visiere?: number; /** Où vont les poignets, connaissant les chevilles. */ mains?: (p: { l: Vector3; r: Vector3; e: number }) => { l?: Vector3; r?: Vector3 }; apres?: () => void }
