import { Quaternion, Vector3, type Matrix4, type Mesh, type SkinnedMesh } from 'three';

/**
 * Le volume du corps : tronc et cuisses, mesurés sur le modèle habillé. Un bras ne peut pas y entrer.
 * Chaque morceau est un manchon : autour d'un axe, le rayon de la surface selon la hauteur et l'angle.
 */
const ANGLES = 20, PAS = 0.025;
interface Manchon { os: string; o: Vector3; /** Axe, puis devant et côté, au repos. */ d: Vector3; z: Vector3; x: Vector3; t0: number; n: number; r: Float32Array; /** Bouts libres : la poussée y naît doucement, sans à-coup. */ bas: boolean; haut: boolean }
export interface Repere { p: Vector3; q: Quaternion }
const TRONC = /^(pelvis|spine|clavicle|breast)/;

export class Volume {
  private m: Manchon[] = [];
  /** `os` : où est chaque articulation au repos. */
  constructor(mailles: { maille: Mesh; repos: Matrix4 }[], os: (n: string) => Vector3) {
    const pts: { v: Vector3; n: string }[] = [];
    for (const { maille, repos } of mailles) {
      const g = maille.geometry, P = g.getAttribute('position'), I = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight'), B = (maille as SkinnedMesh).skeleton?.bones; if (!B || !I) continue;
      for (let i = 0; i < P.count; i++) { let k = 0, w = -1; for (let j = 0; j < 4; j++) { const q = W.getComponent(i, j); if (q > w) { w = q; k = I.getComponent(i, j); } } pts.push({ v: new Vector3().fromBufferAttribute(P, i).applyMatrix4(repos), n: B[k].name.replace(/^xp_(?=thigh|calf)/, '') }); }
    }
    const h = [os('pelvis'), os('spine_01'), os('spine_02'), os('spine_03')], bas = os('thigh_l').y - 0.1, haut = os('upperarm_l').y - 0.05, noms = ['pelvis', 'spine_01', 'spine_02', 'spine_03'];
    const tronc = pts.filter(p => TRONC.test(p.n) || (/^thigh/.test(p.n) && p.v.y > bas));
    noms.forEach((n, i) => this.ajouter(n, h[i], new Vector3(0, 1, 0), (i ? h[i].y : bas) - h[i].y, (i < 3 ? h[i + 1].y : haut) - h[i].y, tronc));
    for (const c of ['l', 'r']) { const a = os('thigh_' + c), b = os('calf_' + c), d = b.clone().sub(a), L = d.length(); this.ajouter('thigh_' + c, a, d.normalize(), 0.1, L + 0.02, pts.filter(p => p.n === 'thigh_' + c || p.n === 'calf_' + c)); }
  }
  private ajouter(nom: string, o: Vector3, d: Vector3, t0: number, t1: number, pts: { v: Vector3 }[]) {
    const x = new Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize(), z = new Vector3().crossVectors(x, d).multiplyScalar(d.y > 0 ? 1 : -1), n = Math.max(2, Math.ceil((t1 - t0) / PAS) + 1), r = new Float32Array(n * ANGLES), v = new Vector3(); if (z.z < 0) z.negate();
    for (const p of pts) { v.copy(p.v).sub(o); const t = v.dot(d); if (t < t0 - PAS || t > t1 + PAS) continue; const a = v.dot(x), b = v.dot(z), j = Math.min(n - 1, Math.max(0, Math.round((t - t0) / PAS))), k = ((Math.round((Math.atan2(a, b) / (2 * Math.PI)) * ANGLES) % ANGLES) + ANGLES) % ANGLES; r[j * ANGLES + k] = Math.max(r[j * ANGLES + k], Math.hypot(a, b)); }
    // Une case sans point prend la valeur de ses voisines.
    for (let j = 0; j < n; j++) for (let k = 0; k < ANGLES; k++) if (!r[j * ANGLES + k]) for (let e = 1; e < ANGLES / 2; e++) { const a = r[j * ANGLES + ((k + e) % ANGLES)], b = r[j * ANGLES + ((k - e + ANGLES) % ANGLES)]; if (a || b) { r[j * ANGLES + k] = a && b ? (a + b) / 2 : a || b; break; } }
    this.m.push({ os: nom, o: o.clone(), d: d.clone(), z, x, t0, n, r, bas: nom === 'pelvis' || nom.startsWith('thigh'), haut: nom === 'spine_03' || nom.startsWith('thigh') });
  }
  private lire(m: Manchon, t: number, a: number) {
    const j = Math.min(m.n - 1.001, Math.max(0, (t - m.t0) / PAS)), k = (((a / (2 * Math.PI)) * ANGLES) % ANGLES + ANGLES) % ANGLES, j0 = Math.floor(j), k0 = Math.floor(k) % ANGLES, k1 = (k0 + 1) % ANGLES, u = j - j0, w = k - Math.floor(k), g = (q: number, s: number) => m.r[q * ANGLES + s];
    return (g(j0, k0) * (1 - w) + g(j0, k1) * w) * (1 - u) + (g(j0 + 1, k0) * (1 - w) + g(j0 + 1, k1) * w) * u;
  }
  /** De combien, et vers où, il faut pousser une boule de rayon `r` pour qu'elle sorte du corps. `cote` : le bras part plutôt de son côté. */
  sortir(p: Vector3, r: number, cote: number, repere: (n: string) => Repere, fort = 0.35): Vector3 {
    const s = new Vector3(), v = new Vector3(), q = new Quaternion(); let max = 0;
    for (const m of this.m) {
      const R = repere(m.os); v.copy(p).sub(R.p); if (v.lengthSq() > 0.42) continue; v.applyQuaternion(q.copy(R.q).invert()); const t = v.dot(m.d); if (t < m.t0 || t > m.t0 + (m.n - 1) * PAS) continue;
      const a = v.dot(m.x), b = v.dot(m.z), l = Math.hypot(a, b), bord = Math.min(1, m.bas ? (t - m.t0) / 0.07 : 1, m.haut ? (m.t0 + (m.n - 1) * PAS - t) / 0.07 : 1), e = (this.lire(m, t, Math.atan2(a, b)) + r - l) * bord; if (e <= max) continue; max = e;
      s.copy(m.x).multiplyScalar(a).addScaledVector(m.z, b).normalize().addScaledVector(m.x, cote * fort).normalize().multiplyScalar(e * 1.05).applyQuaternion(R.q);
    }
    return s;
  }
  /** Un point de la taille : `y` au-dessus du bassin, `a` angle depuis le devant. */
  taille(y: number, a: number, repere: (n: string) => Repere): { p: Vector3; n: Vector3 } { const m = this.m[0], R = repere(m.os), n = m.x.clone().multiplyScalar(Math.sin(a)).addScaledVector(m.z, Math.cos(a)); return { p: n.clone().multiplyScalar(this.lire(m, y, a)).add(new Vector3(0, y, 0)).applyQuaternion(R.q).add(R.p), n: n.applyQuaternion(R.q) }; }
  /** Un point de la surface de la cuisse : `t` de la hanche (0) au genou (1), `a` angle depuis le devant. Rend le point et la normale. */
  cuisse(c: 'l' | 'r', t: number, a: number, long: number, repere: (n: string) => Repere): { p: Vector3; n: Vector3 } {
    const m = this.m.find(x => x.os === 'thigh_' + c)!, R = repere(m.os), n = m.x.clone().multiplyScalar(Math.sin(a)).addScaledVector(m.z, Math.cos(a)); const p = m.d.clone().multiplyScalar(t * long).addScaledVector(n, this.lire(m, t * long, a)).applyQuaternion(R.q).add(R.p); return { p, n: n.applyQuaternion(R.q) };
  }
}
