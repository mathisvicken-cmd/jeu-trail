import { Bone, MathUtils, Object3D, Quaternion, Vector3 } from 'three';

/**
 * La marche, le trot et le galop d'un animal à quatre pattes, calculés et non enregistrés.
 * Chaque patte se pose à un endroit du sol et y reste jusqu'à ce qu'elle reparte : aucune glissade, quels que soient la vitesse et le virage.
 * Longueur de foulée et temps d'appui suivent la taille et la vitesse (nombre de Froude), comme chez les vrais animaux.
 */
interface Patte { haut: Bone; bas: Bone; pied: Object3D[]; /** Place au repos, dans le repère de l'animal. */ repos: Vector3; hanche: Vector3; l1: number; l2: number; /** Côté où plie l'articulation. */ pli: number; pose: Vector3; depart: Vector3; appui: boolean; arriere: boolean; gauche: boolean; u: number }
const NOMS = {
  /** Modèles du chien, du loup et du chat. */
  a: { corps: 'Bone', dos: ['Bone001', 'Bone002'], cou: null as string | null, tete: 'Bone003', queue: ['Bone004', 'Bone005', 'Bone006', 'Bone007'], pattes: [['Bone008', 'Bone009', ['IKBackLeft', 'Bone010']], ['Bone017', 'Bone018', ['IKFrontLeft', 'Bone019']], ['Bone011', 'Bone012', ['IKBackRight', 'Bone013']], ['Bone014', 'Bone015', ['IKFrontRight', 'Bone016']]] as [string, string, string[]][] },
  /** Modèles de la ferme. */
  b: { corps: 'Body', dos: [] as string[], cou: 'Neck' as string | null, tete: 'Head', queue: ['Tail1', 'Tail2', 'Tail3'], pattes: [['BackUpLegL', 'BackLowLegL', ['BackFootL']], ['FrontUpLegL', 'FrontLowLegL', ['FrontFootL']], ['BackUpLegR', 'BackLowLegR', ['BackFootR']], ['FrontUpLegR', 'FrontLowLegR', ['FrontFootR']]] as [string, string, string[]][] },
};
/** Décalage de chaque patte dans la foulée (arrière gauche, avant gauche, arrière droite, avant droite). */
const PAS = [0, 0.25, 0.5, 0.75], TROT = [0, 0.5, 0.5, 1], GALOP = [0, 0.5, 0.1, 0.6];
const doux = (a: number, b: number, x: number) => MathUtils.smoothstep(x, a, b), Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), G = 9.81;
/** Longueur de foulée (m), part du temps au sol et allure (0 pas, 1 trot, 2 galop) pour une hauteur de hanche et une vitesse. */
export function foulee4(h: number, v: number): { long: number; appui: number; allure: number } { const f = Math.max(0.02, (v * v) / (G * h)); return { long: h * 2.4 * f ** 0.31, appui: MathUtils.clamp(0.56 * f ** -0.17, 0.2, 0.74), allure: doux(0.35, 0.75, f) + doux(2.1, 3.6, f) }; }

export class Quadrupede {
  private p: Patte[] = []; private corps: Bone; private os: Record<string, Bone> = {}; phase = Math.random(); private t = Math.random() * 50; private q0 = new Map<Object3D, Quaternion>(); private base: [Object3D, Quaternion, Vector3][] = []; private tronc: Bone[] = []; private pos0: Vector3; private n: (typeof NOMS)['a'];
  /** Hauteur de la hanche. */ readonly h: number; /** 0 = à l'arrêt, 1 = en mouvement. */ poids = 0; private pret = false; private vire = 0; private tour0 = new Map<Object3D, Quaternion>(); /** Animal content : la queue bat. */ joie = 0; /** Angle vers lequel la tête se tourne. */ regard = 0; private tourne = 0;
  /** `racine` : le groupe de l'animal, tourné vers +Z, dans sa pose de repos. */
  constructor(private racine: Object3D) {
    const os = this.os; racine.updateMatrixWorld(true); racine.traverse(o => { if ((o as Bone).isBone) os[o.name] = o as Bone; }); this.n = os.Body ? NOMS.b : NOMS.a; this.corps = os[this.n.corps]; const ici = (o: Object3D) => racine.worldToLocal(o.getWorldPosition(new Vector3()));
    for (const [a, b, c] of this.n.pattes) { const pied = c.map(k => os[k]).filter(Boolean), A = ici(os[a]), B = ici(os[b]), C = ici(pied[0]); this.p.push({ haut: os[a], bas: os[b], pied, repos: C, hanche: A, l1: A.distanceTo(B), l2: B.distanceTo(C), pli: Math.sign((B.z - A.z) * (C.y - A.y) - (B.y - A.y) * (C.z - A.z)) || 1, pose: new Vector3(), depart: new Vector3(), appui: true, arriere: a.startsWith('Back') || a === 'Bone008' || a === 'Bone011', gauche: C.x > 0, u: 0 }); }
    this.h = this.p.reduce((s, q) => s + q.hanche.y, 0) / 4; this.pos0 = this.corps.position.clone(); racine.traverse(o => { if ((o as Bone).isBone) { this.q0.set(o, o.quaternion.clone()); this.base.push([o, o.quaternion.clone(), o.position.clone()]); } }); this.tronc = [this.n.corps, ...this.n.dos, this.n.cou, this.n.tete, ...this.n.queue, 'Back', 'Hips', 'Torso', 'Shoulders'].flatMap(k => (k && os[k] ? [os[k]] : []));
  }
  static possible(o: Object3D): boolean { let n = 0; o.traverse(x => { if (/^(BackUpLegL|FrontFootR|Bone008|IKFrontRight)$/.test(x.name)) n++; }); return n === 2; }
  /** Tourne un os autour d'un axe exprimé dans le repère de l'animal. */
  private tourner(n: string | null, axe: Vector3, a: number) { const o = n ? this.os[n] : null; if (!o || !a) return; const R = this.racine.getWorldQuaternion(new Quaternion()), p = o.parent!.getWorldQuaternion(new Quaternion()), w = axe.clone().applyQuaternion(R).applyQuaternion(p.invert()); o.quaternion.premultiply(new Quaternion().setFromAxisAngle(w, a)); o.updateMatrixWorld(true); }
  /** Avance d'une image. La racine est déjà placée. `v` : vitesse vers l'avant ; `w` : vitesse de rotation (rad/s). */
  maj(dt: number, v: number, w: number, sol: (x: number, z: number) => number) {
    const R = this.racine, c = this.corps, f = foulee4(this.h, Math.max(0.12, v)); R.updateMatrixWorld(true); this.t += dt; const cap = R.rotation.y, si = Math.sin(cap), co = Math.cos(cap), monde = (x: number, z: number) => { const a = R.position.x + x * co + z * si, b = R.position.z - x * si + z * co; return new Vector3(a, sol(a, b), b); };
    if (!this.pret || this.p.some(q => { const m = monde(q.repos.x, q.repos.z); return Math.hypot(m.x - q.pose.x, m.z - q.pose.z) > this.h * 2.6 + f.long; })) { for (const q of this.p) { q.pose.copy(monde(q.repos.x, q.repos.z)); q.appui = true; } this.pret = true; }
    // À l'arrêt, il fait encore un pas tant qu'une patte est loin de sa place.
    const ecart = Math.max(...this.p.map(q => { const m = monde(q.repos.x, q.repos.z); return q.appui ? Math.hypot(m.x - q.pose.x, m.z - q.pose.z) : 1; })), bouge = v > 0.08 || ecart > this.h * 0.26, cible = v > 0.08 || Math.abs(w) > 0.3 ? 1 : bouge ? 0.6 : 0; this.poids += (cible - this.poids) * (1 - Math.exp(-6 * dt));
    const freq = Math.max(v / f.long, bouge ? 0.9 / Math.sqrt(this.h / 0.5) : 0), a = f.allure, dec = PAS.map((x, i) => (a < 1 ? MathUtils.lerp(x, TROT[i], a) : MathUtils.lerp(TROT[i], GALOP[i], a - 1))); if (bouge) this.phase = (this.phase + dt * freq) % 1;
    const allant = v * (f.appui / Math.max(0.3, freq)) * 0.5;
    // --- Tronc : il monte et descend, se tend et se ramasse au galop, se couche dans les virages.
    const T = this.phase * Math.PI * 2, k = this.poids, gal = Math.max(0, a - 1), trot = a <= 1 ? a : 2 - a, y = this.h * k * (0.008 * (1 - Math.min(1, a)) * Math.sin(2 * T) + 0.035 * trot * Math.sin(2 * T - 0.6) + 0.075 * gal * Math.sin(T + 0.9)) - this.h * k * (0.03 + 0.05 * gal), tangue = gal * k * 0.085 * Math.sin(T - 0.5);
    this.vire += (MathUtils.clamp((w * v) / G, -0.35, 0.35) - this.vire) * (1 - Math.exp(-6 * dt)); this.tourne += (MathUtils.clamp(this.regard + w * 0.22, -1, 1) - this.tourne) * (1 - Math.exp(-4 * dt));
    if (k > 0.01) { const p = c.getWorldPosition(new Vector3()); p.y += y; c.position.copy(c.parent!.worldToLocal(p)); c.updateMatrixWorld(true); }
    this.tourner(this.n.corps, X, tangue); this.tourner(this.n.corps, Z, -this.vire * 0.8); const dos = this.n.dos; if (dos.length) { this.tourner(dos[0], X, gal * k * 0.16 * Math.sin(T + 0.7)); this.tourner(dos[1], X, gal * k * 0.12 * Math.sin(T + 0.7)); this.tourner(dos[0], Y, this.tourne * 0.12); this.tourner(dos[1], Y, this.tourne * 0.12); }
    const cou = this.n.cou, hoche = k * (0.05 * (1 - Math.min(1, a)) * Math.sin(2 * T + 1) - tangue * 0.8 - gal * 0.12 * Math.sin(T + 0.7)); if (cou) { this.tourner(cou, X, hoche * 0.6 + 0.12 * gal * k); this.tourner(cou, Y, this.tourne * 0.45); } this.tourner(this.n.tete, X, cou ? hoche * 0.4 : hoche); this.tourner(this.n.tete, Y, this.tourne * (cou ? 0.45 : 0.75));
    const bat = this.joie * 0.5 * Math.sin(this.t * 15) + 0.1 * Math.sin(this.t * 1.7) + 0.06 * k * Math.sin(T * 2); this.n.queue.forEach((q, i) => { this.tourner(q, Y, bat * (i ? 0.5 : 0.8)); if (!i) this.tourner(q, X, 0.25 * gal * k); });
    if (k < 0.02 && !bouge) { for (const q of this.p) q.pose.copy(monde(q.repos.x, q.repos.z)); }
    // --- Pattes : plantées pendant l'appui, puis lancées vers leur prochain point de pose.
    this.p.forEach((q, i) => {
      const ph = (this.phase + 1 - (dec[i] % 1)) % 1, appui = !bouge || ph < f.appui, n = monde(q.repos.x * (1 - 0.3 * gal), q.repos.z + allant + (q.arriere ? 0.1 : -0.02) * this.h * gal); let but: Vector3;
      if (appui) { if (!q.appui) { q.pose.copy(n); q.appui = true; } but = q.pose; q.u = 0; }
      else { if (q.appui) { q.appui = false; q.depart.copy(q.pose); } const u = (ph - f.appui) / (1 - f.appui), t = MathUtils.smootherstep(u, 0, 1), leve = this.h * (0.16 + 0.1 * Math.min(1, a) + 0.1 * gal) * Math.sin(Math.PI * Math.min(1, u * 1.08)); but = q.depart.clone().lerp(n, t); but.y = Math.max(MathUtils.lerp(q.depart.y, n.y, t), sol(but.x, but.z)) + Math.max(0, leve); q.pose.copy(but); q.u = u; }
      this.jambe(q, but.clone().setY(but.y + q.repos.y), k);
    });
  }
  private jambe(q: Patte, but: Vector3, k: number) {
    const A = q.haut.getWorldPosition(new Vector3()), B0 = q.bas.getWorldPosition(new Vector3()), C0 = q.pied[0].getWorldPosition(new Vector3()), C = C0.clone().lerp(but, Math.min(1, k * 1.6)), v = C.clone().sub(A), L = (q.l1 + q.l2) * 0.998, d = MathUtils.clamp(v.length(), 0.35 * L, L); v.normalize(); C.copy(A).addScaledVector(v, d);
    // Le plan de la patte contient l'avant de l'animal ; le genou plie toujours du même côté.
    const cote = new Vector3(Math.cos(this.racine.rotation.y), 0, -Math.sin(this.racine.rotation.y)), n = cote.addScaledVector(v, -cote.dot(v)).normalize(), al = Math.acos(MathUtils.clamp((q.l1 ** 2 + d * d - q.l2 ** 2) / (2 * q.l1 * d), -1, 1)), dir = v.clone().applyAxisAngle(n, -q.pli * al), B = A.clone().addScaledVector(dir, q.l1);
    const vise = (o: Object3D, de: Vector3, vers: Vector3) => { const r = new Quaternion().setFromUnitVectors(de.normalize(), vers.normalize()), w = o.getWorldQuaternion(new Quaternion()), p = o.parent!.getWorldQuaternion(new Quaternion()); o.quaternion.copy(p.invert().multiply(r.multiply(w))); o.updateMatrixWorld(true); };
    this.tour0.set(q.bas, q.haut.getWorldQuaternion(new Quaternion())); const bas0 = C0.clone().sub(B0); vise(q.haut, B0.sub(A), B.clone().sub(A)); const B1 = q.bas.getWorldPosition(new Vector3()), en = q.pied.find(o => o.parent === q.bas); if (en) vise(q.bas, en.getWorldPosition(new Vector3()).sub(B1), C.clone().sub(B1)); else { const t = this.tour0.get(q.bas)!; vise(q.bas, bas0.applyQuaternion(q.haut.getWorldQuaternion(new Quaternion()).multiply(t.invert())), C.clone().sub(B1)); }
    // Pied : à plat au sol, pointe vers le bas quand il quitte le sol.
    const plie = q.u ? Math.sin(Math.PI * q.u) * 1.1 * (1 - 0.6 * q.u) : 0; for (const o of q.pied) { if (o.parent !== q.bas) { o.position.copy(o.parent!.worldToLocal(C.clone())); const e = this.q0.get(o); if (e) o.quaternion.copy(e); o.updateMatrixWorld(true); this.tourner(o.name, X, plie); } }
  }
  /** Avant l'animation de repos : on rend au squelette la pose qu'elle avait laissée (elle ne réécrit que ce qui change). */
  relever() { for (const [o, q, p] of this.base) { o.quaternion.copy(q); o.position.copy(p); } }
  /** Après elle : on retient cette pose, puis on ramène le tronc vers sa position droite à mesure que l'animal prend de la vitesse. */
  retenir() { for (const [o, q, p] of this.base) { q.copy(o.quaternion); p.copy(o.position); } const k = this.poids; if (k < 0.005) return; for (const o of this.tronc) o.quaternion.slerp(this.q0.get(o)!, k); this.corps.position.lerp(this.pos0, k); }
}
