import { MathUtils, Vector3, type Object3D } from 'three';
import type { Foulee } from './foulee';

/**
 * Les angles d'un bras, comme les lirait un kiné : en degrés, 0 quand le bras pend, coude tendu, pouce devant.
 * Sert aux tests et à l'atelier : une position qu'un vrai corps ne peut pas prendre se voit dans ces chiffres avant de se voir à l'écran.
 */
export interface Bras3 { /** Écart du bras avec la verticale du buste. */ leve: number; /** Bras vers l'avant (+) ou l'arrière (−) du buste. */ avant: number; /** Bras qui croise devant la poitrine : + vers l'autre épaule. */ croise: number; /** Rotation de l'épaule : + avant-bras vers le ventre, − vers l'extérieur. */ epaule: number; coude: number; /** Avant-bras : + paume vers le ciel ou le visage, − paume vers le sol. */ paume: number; /** Poignet plié vers la paume (+) ou le dos de la main (−). */ poignet: number; /** Poignet vers le pouce (+) ou le petit doigt (−). */ cote: number }
/** Ce qu'un corps en bonne santé peut faire, avec une petite marge pour l'arrondi de la mesure. */
export const LIMITES: Record<keyof Bras3, [number, number]> = { leve: [0, 180], avant: [-66, 180], croise: [-130, 42], epaule: [-85, 102], coude: [0, 152], paume: [-88, 92], poignet: [-68, 72], cote: [-38, 24] };
const D = MathUtils.RAD2DEG, p = (R: Object3D, n: string) => R.worldToLocal(R.getObjectByName(n)!.getWorldPosition(new Vector3()));
const signe = (a: Vector3, b: Vector3, axe: Vector3) => Math.atan2(new Vector3().crossVectors(a, b).dot(axe), a.dot(b)) * D, plat = (v: Vector3, n: Vector3) => v.clone().addScaledVector(n, -v.dot(n)).normalize();

/** Lit les deux bras de la pose affichée. */
export function lireBras(f: Foulee, c: 'l' | 'r'): Bras3 {
  const R = f.racine, x = c === 'l' ? 1 : -1; R.updateMatrixWorld(true); const haut = p(R, 'neck_01').sub(p(R, 'spine_02')).normalize(), cote = plat(p(R, 'upperarm_l').sub(p(R, 'upperarm_r')), haut).multiplyScalar(x), av = new Vector3().crossVectors(cote, haut).multiplyScalar(x).normalize(), bas = haut.clone().negate();
  const s = p(R, 'upperarm_' + c), e = p(R, 'lowerarm_' + c), w = p(R, 'hand_' + c), b = e.clone().sub(s).normalize(), a = w.clone().sub(e).normalize(), m = f.main(c), v = { b, a };
  const leve = b.angleTo(bas) * D, avant = Math.asin(MathUtils.clamp(b.dot(av), -1, 1)) * D, croise = -Math.asin(MathUtils.clamp(b.dot(cote), -1, 1)) * D, coude = b.angleTo(a) * D;
  // On ramène le bras le long du corps par le plus court chemin : ce qui reste est la rotation de l'épaule.
  const ax = new Vector3().crossVectors(v.b, bas), an = v.b.angleTo(bas), q = ax.lengthSq() > 1e-8 ? a.clone().applyAxisAngle(ax.normalize(), an) : a.clone(), h = plat(q, bas), epaule = coude < 25 || leve > 100 ? 0 : Math.atan2(-h.dot(cote), h.dot(av)) * D;
  const vers = plat(b.clone().negate(), a), paume = coude < 25 ? 0 : signe(vers, plat(m.t, a), a) * -x, poignet = Math.asin(MathUtils.clamp(-a.dot(m.n), -1, 1)) * -D, lat = Math.asin(MathUtils.clamp(-a.dot(m.t), -1, 1)) * D;
  return { leve, avant, croise, epaule, coude, paume, poignet, cote: lat };
}
/** Ce qui sort des limites, en clair. */
export function ecarts(b: Bras3, marge = 0): string[] { return (Object.keys(LIMITES) as (keyof Bras3)[]).filter(k => b[k] < LIMITES[k][0] - marge || b[k] > LIMITES[k][1] + marge).map(k => `${k} ${Math.round(b[k])}`); }
