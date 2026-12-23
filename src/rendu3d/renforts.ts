import { Bone, BufferAttribute, MathUtils, Matrix4, Quaternion, Vector3, type Object3D, type Skeleton, type SkinnedMesh } from 'three';

/**
 * Les os d'appoint. Le squelette d'origine n'a qu'un os par segment : quand la main se retourne, toute la torsion se fait au poignet et au coude,
 * et la peau se vrille comme un papier de bonbon ; quand le coude se plie à fond, la chair s'écrase. Dans un vrai bras, l'avant-bras tourne
 * peu à peu du coude au poignet, et l'épaule ne se vrille pas. On ajoute donc, au chargement :
 * - deux os dans l'avant-bras, qui prennent la moitié puis toute la rotation de la main ;
 * - deux os dans le bras, qui effacent sa rotation près de l'épaule ;
 * - un os « à mi-chemin » dans chaque pli (épaule, coude, poignet, hanche, genou), qui garde le volume.
 */
const COTES = ['l', 'r'] as const, PLIS: [string, string][] = [['clavicle_', 'upperarm_'], ['upperarm_', 'lowerarm_'], ['lowerarm_', 'hand_'], ['pelvis', 'thigh_'], ['thigh_', 'calf_']];
const nom = (a: string, c: string) => (a.endsWith('_') ? a + c : a);
/** Prépare un modèle, une fois pour toutes, avant de le copier. */
export function renforcer(modele: Object3D): void {
  if (modele.userData.renforce) return; modele.userData.renforce = true; modele.updateMatrixWorld(true); const deja = new Set<Skeleton>(); let neuf: { b: Bone; de: string }[] | null = null;
  const os = (n: string) => modele.getObjectByName(n) as Bone | undefined; if (!os('hand_l') || !os('calf_l')) return;
  const creer = () => { const l: { b: Bone; de: string }[] = [], f = (n: string, de: string, parent: string) => { const b = new Bone(); b.name = n; if (parent !== de) b.position.copy(os(de)!.position), b.quaternion.copy(os(de)!.quaternion); os(parent)!.add(b); l.push({ b, de }); };
    for (const c of COTES) { f('xa1_' + c, 'lowerarm_' + c, 'lowerarm_' + c); f('xa2_' + c, 'lowerarm_' + c, 'lowerarm_' + c); f('xb0_' + c, 'upperarm_' + c, 'clavicle_' + c); f('xb1_' + c, 'upperarm_' + c, 'clavicle_' + c); for (const [a, b] of PLIS) f('xp_' + nom(b, c), nom(b, c), nom(a, c)); } modele.updateMatrixWorld(true); return l; };
  modele.traverse(o => {
    const m = o as SkinnedMesh; if (!m.isSkinnedMesh) return; const S = m.skeleton; if (!S.bones.some(b => b.name === 'hand_l')) return; neuf ??= creer();
    if (!deja.has(S)) { deja.add(S); for (const { b, de } of neuf) { const i = S.bones.findIndex(x => x.name === de); S.bones.push(b); S.boneInverses.push(S.boneInverses[i].clone()); } S.init(); }
    if (!m.geometry.userData.renforce) { m.geometry.userData.renforce = true; peser(m); }
  });
}
/** Redistribue les poids d'une maille entre les os d'origine et les os d'appoint. */
function peser(m: SkinnedMesh): void {
  const g = m.geometry, P = g.getAttribute('position'), I = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight'), B = m.skeleton.bones, N = P.count, rang = new Map(B.map((b, i) => [b.name, i])), i2 = new Uint16Array(N * 4), w2 = new Float32Array(N * 4), v = new Vector3(), M = new Matrix4(), poids = new Map<string, number>();
  const axes = new Map<string, { m: Matrix4; a: Vector3 }>(); for (const c of COTES) for (const [s, f] of [['upperarm_', 'lowerarm_'], ['lowerarm_', 'hand_']]) { const fin = B[rang.get(f + c)!]; axes.set(s + c, { m: M.multiplyMatrices(m.skeleton.boneInverses[rang.get(s + c)!], m.bindMatrix).clone(), a: fin.position.clone().multiplyScalar(1 / fin.position.lengthSq()) }); }
  const mettre = (n: string, w: number) => { if (w > 1e-4) poids.set(n, (poids.get(n) ?? 0) + w); }, prendre = (n: string) => { const w = poids.get(n) ?? 0; poids.delete(n); return w; };
  for (let i = 0; i < N; i++) {
    poids.clear(); for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j); if (w > 0) mettre(B[I.getComponent(i, j)].name, w); }
    // Dans chaque pli, ce qui était partagé entre les deux os passe par l'os à mi-chemin.
    for (const c of COTES) for (const [a, b] of PLIS) { const A = nom(a, c), Bn = nom(b, c), wa = (poids.get(A) ?? 0) + (a === 'clavicle_' ? poids.get('spine_03') ?? 0 : 0), wb = poids.get(Bn) ?? 0; if (wa < 0.02 || wb < 0.02) continue; const s = wa + wb, r = wb / s, k = Math.max(0, 1 - 2 * r) * (s / wa); poids.set(Bn, s * Math.max(0, 2 * r - 1)); for (const q of a === 'clavicle_' ? [A, 'spine_03'] : [A]) if (poids.has(q)) poids.set(q, poids.get(q)! * k); mettre('xp_' + Bn, s * 2 * Math.min(r, 1 - r)); }
    v.fromBufferAttribute(P, i);
    for (const c of COTES) {
      const lire = (n: string) => { const x = axes.get(n)!; return MathUtils.clamp(new Vector3().copy(v).applyMatrix4(x.m).dot(x.a), 0, 1); };
      { const w = prendre('lowerarm_' + c); if (w) { const s = MathUtils.smoothstep(lire('lowerarm_' + c), 0.06, 0.96) * 2; if (s < 1) { mettre('lowerarm_' + c, w * (1 - s)); mettre('xa1_' + c, w * s); } else { mettre('xa1_' + c, w * (2 - s)); mettre('xa2_' + c, w * (s - 1)); } } }
      { const w = prendre('upperarm_' + c); if (w) { const s = MathUtils.smoothstep(lire('upperarm_' + c), 0.12, 0.86) * 2; if (s < 1) { mettre('xb0_' + c, w * (1 - s)); mettre('xb1_' + c, w * s); } else { mettre('xb1_' + c, w * (2 - s)); mettre('upperarm_' + c, w * (s - 1)); } } }
    }
    const l = [...poids].sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((s, x) => s + x[1], 0) || 1; l.forEach(([n, w], j) => { i2[i * 4 + j] = rang.get(n)!; w2[i * 4 + j] = w / t; });
  }
  g.setAttribute('skinIndex', new BufferAttribute(i2, 4)); g.setAttribute('skinWeight', new BufferAttribute(w2, 4));
}

/** Suit la pose, image après image. */
export class Renforts {
  private l: { b: Bone; o: Bone; r: Quaternion; ri: Quaternion; axe: Vector3 | null; main: boolean }[] = []; private t: { b: Bone[]; parts: number[]; o: Bone; r: Quaternion; ri: Quaternion; axe: Vector3; avant: boolean }[] = []; private Q = new Quaternion(); private T = new Quaternion();
  /** À appeler dans la pose du modèle. */
  constructor(racine: Object3D) {
    const os = (n: string) => racine.getObjectByName(n) as Bone; if (!os('xa1_l')) return; const repos = (o: Bone) => ({ r: o.quaternion.clone(), ri: o.quaternion.clone().invert() });
    for (const c of COTES) {
      for (const [, b] of PLIS) { const o = os(nom(b, c)); this.l.push({ b: os('xp_' + nom(b, c)), o, ...repos(o), axe: b === 'hand_' ? o.position.clone().normalize() : b === 'upperarm_' ? os('lowerarm_' + c).position.clone().applyQuaternion(o.quaternion).normalize() : null, main: b === 'hand_' }); }
      const main = os('hand_' + c), bras = os('upperarm_' + c), av = os('lowerarm_' + c);
      this.t.push({ b: [os('xa1_' + c), os('xa2_' + c)], parts: [0.5, 1], o: main, ...repos(main), axe: main.position.clone().normalize(), avant: true });
      this.t.push({ b: [os('xb0_' + c), os('xb1_' + c)], parts: [0, 0.5], o: bras, ...repos(bras), axe: av.position.clone().applyQuaternion(bras.quaternion).normalize(), avant: false });
    }
  }
  /** Rotation propre d'un os autour d'un axe, le reste mis à part. */
  private vrille(q: Quaternion, a: Vector3): number { const s = q.x * a.x + q.y * a.y + q.z * a.z; let r = 2 * Math.atan2(s, q.w); if (r > Math.PI) r -= 2 * Math.PI; if (r < -Math.PI) r += 2 * Math.PI; return r; }
  maj(): void {
    const { Q, T } = this;
    for (const x of this.t) {
      Q.copy(x.o.quaternion).multiply(x.ri); const a = this.vrille(Q, x.axe);
      if (x.avant) x.b.forEach((b, i) => b.quaternion.setFromAxisAngle(x.axe, a * x.parts[i]));
      // Le bras : sans sa propre rotation à l'épaule, à moitié au milieu.
      else x.b.forEach((b, i) => { b.quaternion.copy(Q).multiply(T.setFromAxisAngle(x.axe, a * (x.parts[i] - 1))).multiply(x.r); });
    }
    for (const x of this.l) {
      Q.copy(x.o.quaternion).multiply(x.ri); const a = x.axe ? this.vrille(Q, x.axe) : 0; if (a) Q.multiply(T.setFromAxisAngle(x.axe!, -a)); if (Q.w < 0) Q.set(-Q.x, -Q.y, -Q.z, -Q.w); x.b.quaternion.identity().slerp(Q, 0.5);
      // Au poignet, la rotation est déjà toute faite par l'avant-bras ; à l'épaule, elle n'existe pas encore.
      if (a && x.main) x.b.quaternion.multiply(T.setFromAxisAngle(x.axe!, a)); x.b.quaternion.multiply(x.r);
    }
  }
}
