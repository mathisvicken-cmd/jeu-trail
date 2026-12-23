import { Vector3 } from 'three';
import type { Jeu, Posture } from './foulee';
import { dureePrise, instant, type Style } from './mouvements';

/**
 * Les gestes hors de la foulée. La plupart sont joués d'après de vrais mouvements enregistrés (`JOUES`) ; ceux que personne n'a enregistrés
 * (glisser sur les fesses, enjamber un tronc…) sont décrits par quelques poses clés entre lesquelles on glisse (`POSES`).
 * Chaque geste reçoit le temps écoulé (s) et, s'il a une fin, la part faite : il rend la pose du moment.
 */
interface Cle { y?: number; z?: number; x?: number; incl?: number; dos?: number; tete?: number; tour?: number; regard?: number; pg?: [number, number, number, number]; pd?: [number, number, number, number]; mg?: [number, number, number]; md?: [number, number, number]; /** Part des mains sur la tête. */ st?: number; /** Part des mains sur les genoux. */ sg?: number; /** Part des mains sur les hanches. */ sh?: number; /** Travail de précision : la main ne se pose pas à plat au sol. */ fin?: number }
const D = { y: 0.915, z: 0, x: 0, incl: 0.03, dos: 0.04, tete: 0.08, tour: 0, regard: 0, pg: [0.1, 0, 0.02, 0], pd: [-0.1, 0, 0, 0], mg: [0.27, 0.86, 0.1], md: [-0.27, 0.86, 0.1], st: 0, sg: 0, sh: 0, fin: 0 };
const P = (k: Cle): Posture => { const q = { ...D, ...k }; return [q.y, q.z, q.x, q.incl, q.dos, q.tete, q.tour, q.regard, ...q.pg, ...q.pd, ...q.mg, ...q.md, q.st, q.sg, q.sh, q.fin]; };
const mele = (a: Posture, b: Posture, t: number): Posture => a.map((v, i) => v + (b[i] - v) * t);
const lisse = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
/** Suite de poses datées, de 0 à 1. */
const suite = (l: [number, Posture][]) => (u: number): Posture => { let i = 0; while (i < l.length - 2 && u > l[i + 1][0]) i++; const [a, p] = l[i], [b, q] = l[i + 1]; return mele(p, q, lisse((u - a) / (b - a))); };

const ASSIS: Cle = { y: 0.5, z: -0.04, incl: -0.08, dos: 0.2, tete: 0.12, pg: [0.15, 0, 0.4, 0], pd: [-0.14, 0, 0.44, 0], mg: [0.17, 0.62, 0.34], md: [-0.16, 0.62, 0.36] };
const osc = (t: number, f: number, a: number) => Math.sin(t * f) * a;

export type Geste = 'debout' | 'lacet' | 'caillou' | 'aider' | 'assis' | 'terre' | 'etirer' | 'ramper' | 'sauter' | 'franchir' | 'chuter' | 'veste' | 'plaquer' | 'hanches' | 'scruter' | 'caresser' | 'bras' | 'glisser' | 'boule' | 'danse' | 'souffler' | 'arroser' | 'tremper' | 'grelotte' | 'boite' | 'bond' | 'patin' | 'accroupi' | 'frisson' | 'luge' | 'joie';
/** Durée naturelle des gestes qui ont une fin, en secondes. */
export const DUREES: Partial<Record<Geste, number>> = { sauter: 0.62, franchir: 1.15, chuter: 3.4, veste: 4.4, bond: 1.25, boule: 2.8 };
/** Avancer autrement : courbé sous un obstacle, en boitant. */
export const ALLURES: Partial<Record<Geste, Style>> = { accroupi: 'accroupi', boite: 'boite' };
interface Joue { prise: string; /** Instant lu, au bout de `t` secondes ; `u` : part faite. */ t?: (t: number, u: number) => number; /** Secondes pour s'y mettre ; au moment de repartir, on se relève par le même chemin. */ entree?: number; jeu?: (t: number, u: number) => Jeu }
const vite = (t: number, d = 0.5) => lisse(t / d), devant = (p: { l: Vector3; r: Vector3 }) => (p.l.z > p.r.z ? p.l : p.r);
/** La main cherche à tâtons autour d'un point. */
const fouille = (t: number, k: number, v: Vector3, a = 0.012) => v.add(new Vector3(osc(t + k, 7.3, a), osc(t + k * 2, 5.1, a * 0.7), osc(t + k * 3, 8.7, a)));
export const JOUES: Partial<Record<Geste, Joue>> = {
  debout: { prise: 'debout' },
  // Un genou à terre : les mains s'affairent sur la chaussure de devant.
  lacet: { prise: 'genou', entree: 1.5, jeu: t => ({ poids: lisse((t - 0.9) / 0.6), dos: 0.12, tete: 0.1, mains: p => { const d = devant(p), n = Math.max(0, Math.sin(t * 2.6)); return { l: fouille(t, 0, new Vector3(0.085 + 0.06 * n, 0.115 + 0.05 * n, 0.06).multiplyScalar(p.e).add(d)), r: fouille(t, 2, new Vector3(-0.085 - 0.06 * n, 0.115 + 0.05 * n, 0.06).multiplyScalar(p.e).add(d)) }; } }) },
  aider: { prise: 'genou', entree: 1.5, jeu: t => ({ poids: lisse((t - 0.8) / 0.7), tete: -0.15, mains: p => ({ r: new Vector3(-0.08, 0.7 + osc(t, 2.6, 0.02), 0.58).multiplyScalar(p.e) }) }) },
  terre: { prise: 'terre', entree: 2.4 },
  etirer: { prise: 'etirer', entree: 0.9, jeu: t => ({ hanches: lisse((t - 0.5) / 0.7), dos: 0.06 }) },
  ramper: { prise: 'ramper', t: t => (t * 0.85) % 4.9, jeu: () => ({ libre: true }) },
  sauter: { prise: 'saut', t: (_, u) => u * dureePrise('saut'), jeu: () => ({ libre: true }) },
  chuter: { prise: 'chute', t: (_, u) => u * dureePrise('chute'), jeu: () => ({ libre: true }) },
  veste: { prise: 'veste', t: (_, u) => u * dureePrise('veste') },
  plaquer: { prise: 'plaquer', entree: 0.8, jeu: t => ({ crane: vite(t, 0.6), tete: 0.15 }) },
  hanches: { prise: 'attente', jeu: t => ({ hanches: vite(t, 0.7), dos: -0.05, regard: osc(t, 0.6, 0.45) }) },
  // Une main en visière, on cherche des yeux.
  scruter: { prise: 'debout', jeu: t => ({ visiere: vite(t, 0.7), tour: osc(t, 1.1, 0.2), regard: osc(t, 1.1, 0.5) }) },
  caresser: { prise: 'caresse', entree: 1.3, jeu: t => ({ poids: lisse((t - 0.7) / 0.6), mains: p => ({ r: new Vector3(-0.05 + osc(t, 5, 0.06), 0.62, 0.58 + osc(t, 5, 0.05)).multiplyScalar(p.e) }) }) },
  bras: { prise: 'debout', jeu: () => ({ buste: 'equilibre' }) },
  danse: { prise: 'danse' }, joie: { prise: 'joie' },
  // Mains sur les genoux, le temps de retrouver de l'air.
  souffler: { prise: 'souffler', jeu: t => ({ genoux: vite(t, 0.6), dos: osc(t, 4.6, 0.035) }) },
  // La vasque est à hauteur de cuisse, la mer aux pieds.
  arroser: { prise: 'laver', jeu: t => ({ dos: -0.2 * vite(t, 0.6), tete: 0.1 }) }, tremper: { prise: 'laver' },
  bond: { prise: 'bond', t: (_, u) => u * dureePrise('bond'), jeu: () => ({ libre: true }) },
  frisson: { prise: 'froid', t: t => instant('froid', t + 1), jeu: t => ({ dos: osc(t, 40, 0.012), regard: osc(t, 15, 0.12) }) },
  boule: { prise: 'boule', t: (_, u) => u * dureePrise('boule') },
};
export const POSES: Partial<Record<Geste, (t: number, u: number) => Posture>> = {
  // Assis par terre, un doigt dans le talon de la chaussure ; il trouve le caillou et le jette.
  caillou: t => { const c = (t % 3.2) / 3.2, j = lisse((c - 0.6) / 0.12) * (1 - lisse((c - 0.8) / 0.18)), f = (1 - j) * osc(t, 11, 0.012); return P({ fin: 1, y: 0.14, z: -0.2, incl: -0.2, dos: 0.6 - 0.18 * j, tete: 0.8 - 0.45 * j, regard: 0.5 * j, pg: [0.05, 0.12, 0.34, -0.2], pd: [-0.2, 0, 0.55, -0.4], mg: [0.13 + 0.42 * j, 0.27 + 0.32 * j + f, 0.24 + 0.12 * j + f], md: [-0.04, 0.32, 0.3] }); },
  assis: t => P({ ...ASSIS, dos: 0.22 + osc(t, 1.4, 0.025), regard: osc(t, 0.5, 0.4), sg: 0.9 }),
  // Une main sur le tronc, les deux jambes passent de côté.
  franchir: (_, u) => suite([[0, P({ y: 0.82, z: -0.1, incl: 0.3, dos: 0.6, tete: 0.4, pg: [0.1, 0, 0.18, 0], pd: [-0.1, 0.05, -0.3, 0.5], mg: [0.24, 1.08, 0.5], md: [-0.35, 1.0, 0.1] })], [0.34, P({ y: 1.42, incl: 0.45, dos: 0.75, tete: 0.4, tour: 0.25, x: -0.12, pg: [-0.2, 1.02, 0.1, 0.4], pd: [-0.52, 0.98, -0.2, 0.7], mg: [0.24, 1.1, 0.2], md: [-0.55, 1.7, 0.25] })], [0.62, P({ y: 1.42, incl: 0.3, dos: 0.5, tete: 0.4, tour: 0.35, x: -0.1, pg: [-0.18, 1.02, 0.4, -0.1], pd: [-0.44, 1.0, 0.2, 0.2], mg: [0.26, 1.1, -0.2], md: [-0.55, 1.65, 0.3] })], [1, P({ y: 0.72, incl: 0.3, dos: 0.55, tete: 0.4, pg: [0.1, 0, 0.14, 0], pd: [-0.12, 0, -0.06, 0.1], mg: [0.36, 0.9, 0.1], md: [-0.36, 0.95, 0.25] })]])(u),
  // Glissade sur les fesses, dans la neige.
  glisser: t => P({ y: 0.12, z: -0.15, incl: -0.45, dos: -0.15, tete: 0.15, pg: [0.14, 0.14 + osc(t, 9, 0.02), 0.68, -0.3], pd: [-0.14, 0.12 + osc(t, 8, 0.02), 0.72, -0.3], mg: [0.5, 0.5 + osc(t, 7, 0.08), 0.1], md: [-0.5, 0.55 + osc(t, 6, 0.08), 0.1] }),
  grelotte: t => { const f = osc(t, 34, 0.007); return P({ y: 0.13, z: -0.16, incl: -0.1, dos: 0.55 + f, tete: 0.7, x: f, pg: [0.1, 0, 0.36, 0], pd: [-0.1, 0, 0.34, 0], mg: [-0.02 + f, 0.42, 0.42], md: [0.02 + f, 0.36, 0.42] }); },
  // Grandes glissades, un pied puis l'autre, comme sur des patins.
  patin: t => { const a = Math.sin(t * 3.4); return P({ y: 0.82, x: 0.1 * a, incl: 0.35, dos: 0.62, tete: 0.3, tour: 0.18 * a, pg: [0.12 + 0.16 * Math.max(0, -a), 0.1 * Math.max(0, -a), 0.15 - 0.5 * Math.max(0, -a), 0.4 * Math.max(0, -a)], pd: [-0.12 - 0.16 * Math.max(0, a), 0.1 * Math.max(0, a), 0.15 - 0.5 * Math.max(0, a), 0.4 * Math.max(0, a)], mg: [0.45, 1.0, 0.25 - 0.5 * a], md: [-0.45, 1.0, 0.25 + 0.5 * a] }); },
  luge: t => P({ y: 0.32, z: -0.2, incl: -0.35, dos: -0.05 + osc(t, 7, 0.03), tete: 0.12, pg: [0.17, 0.2, 0.55, -0.4], pd: [-0.17, 0.2, 0.55, -0.4], mg: [0.27, 0.42, 0.4], md: [-0.27, 0.42, 0.4] }),
};
