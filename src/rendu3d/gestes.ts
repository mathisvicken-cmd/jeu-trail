import type { Posture } from './foulee';

/**
 * Les gestes hors de la foulée, décrits par quelques poses clés entre lesquelles on glisse.
 * Chaque geste reçoit le temps écoulé (s) et, s'il a une fin, sa durée : il rend la pose du moment.
 */
interface Cle { y?: number; z?: number; x?: number; incl?: number; dos?: number; tete?: number; tour?: number; regard?: number; pg?: [number, number, number, number]; pd?: [number, number, number, number]; mg?: [number, number, number]; md?: [number, number, number]; /** Part des mains sur la tête. */ st?: number; /** Part des mains sur les genoux. */ sg?: number; /** Part des mains sur les hanches. */ sh?: number; /** Travail de précision : la main ne se pose pas à plat au sol. */ fin?: number }
const D = { y: 0.915, z: 0, x: 0, incl: 0.03, dos: 0.04, tete: 0.08, tour: 0, regard: 0, pg: [0.1, 0, 0.02, 0], pd: [-0.1, 0, 0, 0], mg: [0.27, 0.86, 0.1], md: [-0.27, 0.86, 0.1], st: 0, sg: 0, sh: 0, fin: 0 };
const P = (k: Cle): Posture => { const q = { ...D, ...k }; return [q.y, q.z, q.x, q.incl, q.dos, q.tete, q.tour, q.regard, ...q.pg, ...q.pd, ...q.mg, ...q.md, q.st, q.sg, q.sh, q.fin]; };
const mele = (a: Posture, b: Posture, t: number): Posture => a.map((v, i) => v + (b[i] - v) * t);
const lisse = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
/** Suite de poses datées, de 0 à 1. */
const suite = (l: [number, Posture][]) => (u: number): Posture => { let i = 0; while (i < l.length - 2 && u > l[i + 1][0]) i++; const [a, p] = l[i], [b, q] = l[i + 1]; return mele(p, q, lisse((u - a) / (b - a))); };

const DEBOUT = P({}), GENOU: Cle = { y: 0.49, z: -0.12, incl: 0.32, dos: 0.82, tete: 0.75, pg: [0.12, 0, 0.24, 0], pd: [-0.1, 0.09, -0.52, 1.25], mg: [0.17, 0.19, 0.36], md: [0.05, 0.19, 0.38] };
const ASSIS: Cle = { y: 0.5, z: -0.04, incl: -0.08, dos: 0.2, tete: 0.12, pg: [0.15, 0, 0.4, 0], pd: [-0.14, 0, 0.44, 0], mg: [0.17, 0.62, 0.34], md: [-0.16, 0.62, 0.36] };
const TERRE: Cle = { y: 0.13, z: -0.1, incl: -0.35, dos: 0.02, tete: 0.1, pg: [0.17, 0, 0.6, -0.5], pd: [-0.1, 0, 0.72, -0.6], mg: [0.2, 0.42, 0.3], md: [-0.28, 0.06, -0.12] };
const VENTRE: Cle = { y: 0.16, z: -0.25, incl: 1.42, dos: 1.38, tete: 0.75, pg: [0.13, 0.04, -1.05, 1.5], pd: [-0.13, 0.04, -1.05, 1.5], mg: [0.3, 0.06, 0.62], md: [-0.3, 0.06, 0.66] };
const QUATRE: Cle = { y: 0.46, z: -0.2, incl: 1.15, dos: 1.25, tete: 0.7, pg: [0.12, 0.04, -0.68, 1.4], pd: [-0.12, 0.04, -0.68, 1.4], mg: [0.2, 0.04, 0.42], md: [-0.2, 0.04, 0.42] };
const osc = (t: number, f: number, a: number) => Math.sin(t * f) * a;

const SAUT = suite([
  [0, P({ y: 0.86, incl: 0.2, dos: 0.34, tete: 0.25, pg: [0.09, 0.26, 0.2, 0.15], pd: [-0.09, 0, -0.2, 0.45], mg: [0.3, 0.98, -0.15], md: [-0.26, 1.08, 0.3] })], [0.2, P({ y: 0.96, incl: 0.16, dos: 0.24, tete: 0.22, pg: [0.09, 0.36, 0.42, -0.05], pd: [-0.09, 0.04, -0.46, 1.1], mg: [0.34, 1.05, -0.28], md: [-0.28, 1.24, 0.38] })],
  [0.5, P({ y: 0.95, incl: 0.2, dos: 0.3, tete: 0.32, pg: [0.09, 0.14, 0.56, -0.2], pd: [-0.09, 0.26, -0.44, 1.25], mg: [0.42, 1.2, 0.0], md: [-0.42, 1.22, 0.2] })], [0.8, P({ y: 0.93, incl: 0.16, dos: 0.28, tete: 0.38, pg: [0.09, 0, 0.36, -0.12], pd: [-0.09, 0.3, -0.18, 0.95], mg: [0.38, 1.12, 0.18], md: [-0.38, 1.05, 0.05] })],
  [0.92, P({ y: 0.8, incl: 0.3, dos: 0.48, tete: 0.35, pg: [0.09, 0, 0.1, 0], pd: [-0.09, 0.24, 0.0, 0.5], mg: [0.32, 0.92, 0.22], md: [-0.32, 0.9, -0.05] })], [1, P({ y: 0.86, incl: 0.24, dos: 0.36, tete: 0.3, pg: [0.09, 0, -0.12, 0.15], pd: [-0.09, 0.2, 0.2, 0.15], mg: [0.28, 0.98, 0.25], md: [-0.28, 0.98, -0.15] })]]);
export type Geste = 'debout' | 'lacet' | 'caillou' | 'aider' | 'assis' | 'terre' | 'etirer' | 'ramper' | 'sauter' | 'franchir' | 'chuter' | 'veste' | 'plaquer' | 'hanches' | 'scruter' | 'caresser' | 'bras' | 'glisser' | 'boule' | 'danse' | 'souffler' | 'arroser' | 'tremper' | 'grelotte' | 'boite' | 'bond' | 'patin' | 'accroupi' | 'frisson' | 'luge';
/** Durée naturelle des gestes qui ont une fin, en secondes. */
export const DUREES: Partial<Record<Geste, number>> = { sauter: 0.62, franchir: 1.15, chuter: 3.4, veste: 3.2, bond: 0.7, boule: 2.2 };
export const GESTES: Record<Geste, (t: number, u: number) => Posture> = {
  debout: t => P({ y: 0.912 + osc(t, 1.9, 0.003), mg: [0.27, 0.86 + osc(t, 1.9, 0.006), 0.1] }),
  // Un genou à terre : les mains s'affairent sur la chaussure.
  lacet: t => { const n = Math.max(0, Math.sin(t * 2.6)); return P({ ...GENOU, dos: 0.98, tete: 1.0, fin: 1, mg: [0.25 + 0.07 * n + osc(t, 9, 0.012), 0.2 + 0.05 * n + osc(t, 7, 0.01), 0.36], md: [0.0 - 0.06 * n - osc(t, 9, 0.012), 0.2 + 0.05 * n + osc(t, 8, 0.01), 0.38] }); },
  // Assis par terre, un doigt dans le talon de la chaussure ; il trouve le caillou et le jette.
  caillou: t => { const c = (t % 3.2) / 3.2, j = lisse((c - 0.6) / 0.12) * (1 - lisse((c - 0.8) / 0.18)), f = (1 - j) * osc(t, 11, 0.012); return P({ fin: 1, y: 0.14, z: -0.2, incl: -0.2, dos: 0.6 - 0.18 * j, tete: 0.8 - 0.45 * j, regard: 0.5 * j, pg: [0.05, 0.12, 0.34, -0.2], pd: [-0.2, 0, 0.55, -0.4], mg: [0.13 + 0.42 * j, 0.27 + 0.32 * j + f, 0.24 + 0.12 * j + f], md: [-0.04, 0.32, 0.3] }); },
  aider: t => P({ ...GENOU, dos: 0.55, tete: 0.4, mg: [0.24, 0.6 + osc(t, 2, 0.02), 0.3], md: [-0.1, 0.72 + osc(t, 2.6, 0.02), 0.62] }),
  assis: t => P({ ...ASSIS, dos: 0.22 + osc(t, 1.4, 0.025), regard: osc(t, 0.5, 0.4), sg: 0.9 }),
  terre: t => P({ ...TERRE, dos: 0.05 + osc(t, 2.2, 0.03), mg: [0.18, 0.3 + osc(t, 1.1, 0.02), 0.5] }),
  etirer: t => P({ y: 0.83, z: -0.1, incl: 0.55, dos: 0.95 + osc(t, 1.6, 0.05), tete: 0.8, pg: [0.1, 0, 0.42, -0.42], pd: [-0.1, 0, -0.12, 0], mg: [0.12, 0.42, 0.44], md: [-0.14, 0.62, 0.2] }),
  // À quatre pattes, bras et genou opposés avancent ensemble.
  ramper: t => { const w = t * 6.5, a = Math.sin(w), l = (x: number) => Math.max(0, Math.cos(w + x)) * 0.07; return P({ y: 0.34, z: -0.18, incl: 1.3, dos: 1.42, tete: 0.7, tour: a * 0.12, pg: [0.17, 0.03 + l(Math.PI), -0.72 - a * 0.17, 1.4], pd: [-0.17, 0.03 + l(0), -0.72 + a * 0.17, 1.4], mg: [0.21, 0.05 + l(0), 0.42 + a * 0.17], md: [-0.21, 0.05 + l(Math.PI), 0.42 - a * 0.17] }); },
// Un vrai saut : appel d'un pied, vol en cloche (la pesanteur, rien d'autre), réception sur l'autre jambe qui amortit.
  sauter: (_, u) => { const p = [...SAUT(u)], v = Math.min(1, Math.max(0, (u - 0.2) / 0.6)), h = 0.95 * v * (1 - v); p[0] += h; p[9] += h; p[13] += h; p[17] += h; p[20] += h; return p; },
  // Une main sur le tronc, les deux jambes passent de côté.
  franchir: (_, u) => suite([[0, P({ y: 0.82, z: -0.1, incl: 0.3, dos: 0.6, tete: 0.4, pg: [0.1, 0, 0.18, 0], pd: [-0.1, 0.05, -0.3, 0.5], mg: [0.24, 1.08, 0.5], md: [-0.35, 1.0, 0.1] })], [0.34, P({ y: 1.42, incl: 0.45, dos: 0.75, tete: 0.4, tour: 0.25, x: -0.12, pg: [-0.2, 1.02, 0.1, 0.4], pd: [-0.52, 0.98, -0.2, 0.7], mg: [0.24, 1.1, 0.2], md: [-0.55, 1.7, 0.25] })], [0.62, P({ y: 1.42, incl: 0.3, dos: 0.5, tete: 0.4, tour: 0.35, x: -0.1, pg: [-0.18, 1.02, 0.4, -0.1], pd: [-0.44, 1.0, 0.2, 0.2], mg: [0.26, 1.1, -0.2], md: [-0.55, 1.65, 0.3] })], [1, P({ y: 0.72, incl: 0.3, dos: 0.55, tete: 0.4, pg: [0.1, 0, 0.14, 0], pd: [-0.12, 0, -0.06, 0.1], mg: [0.36, 0.9, 0.1], md: [-0.36, 0.95, 0.25] })]])(u),
  chuter: (_, u) => suite([[0, P({ y: 0.88, incl: 0.4, dos: 0.6, tete: 0.3, pg: [0.09, 0.02, 0.2, 0], pd: [-0.09, 0.12, -0.45, 1] })], [0.09, P({ y: 0.6, z: 0.15, incl: 0.95, dos: 1.05, tete: 0.4, pg: [0.1, 0.05, -0.3, 0.8], pd: [-0.1, 0.2, -0.6, 1.3], mg: [0.3, 0.5, 0.8], md: [-0.3, 0.5, 0.85] })], [0.16, P(VENTRE)], [0.36, P({ ...VENTRE, tete: 0.95, y: 0.15 })], [0.56, P(QUATRE)], [0.76, P({ ...GENOU, mg: [0.16, 0.5, 0.3], md: [-0.2, 0.3, 0.2] })], [1, DEBOUT]])(u),
  // Un bras, l'autre bras, puis la fermeture éclair.
  veste: (_, u) => suite([[0, DEBOUT], [0.18, P({ dos: 0.25, tete: 0.5, tour: 0.25, mg: [0.2, 1.05, 0.25], md: [-0.5, 1.15, -0.1] })], [0.38, P({ dos: 0.1, tete: 0.3, tour: -0.35, mg: [0.05, 1.35, 0.3], md: [-0.7, 1.3, 0.1] })], [0.6, P({ dos: 0.1, tete: 0.3, tour: 0.35, mg: [0.7, 1.3, 0.1], md: [-0.05, 1.35, 0.3] })], [0.78, P({ dos: 0.2, tete: 0.6, mg: [0.05, 0.98, 0.24], md: [-0.04, 0.98, 0.25] })], [0.92, P({ dos: 0.05, tete: 0.1, mg: [0.06, 1.1, 0.22], md: [-0.01, 1.42, 0.2] })], [1, DEBOUT]])(u),
  plaquer: t => P({ y: 0.6, z: -0.06, incl: 0.5, dos: 0.95, tete: 0.9 + osc(t, 12, 0.02), pg: [0.14, 0, 0.2, 0], pd: [-0.14, 0.03, -0.14, 0.3], mg: [0.17, 1.28, 0.25], md: [-0.17, 1.28, 0.25], st: 1 }),
  hanches: t => P({ dos: -0.04 + osc(t, 1.7, 0.012), tete: -0.05, regard: osc(t, 0.6, 0.45), sh: 1 }),
  // Une main en visière, on cherche des yeux.
  scruter: t => P({ dos: 0.05, tete: 0.02, tour: osc(t, 1.1, 0.25), regard: osc(t, 1.1, 0.75), md: [-0.13, 1.64, 0.22] }),
  caresser: t => P({ y: 0.62, z: -0.1, incl: 0.55, dos: 0.95, tete: 0.7, pg: [0.13, 0, 0.18, 0], pd: [-0.13, 0.06, -0.25, 0.7], mg: [0.29, 0.62, 0.24], md: [-0.05 + osc(t, 5, 0.06), 0.62, 0.62 + osc(t, 5, 0.05)] }),
  // Bras écartés, pour l'équilibre.
  bras: t => P({ y: 0.88, incl: 0.1, dos: 0.15, tete: 0.4, mg: [0.72, 1.2 + osc(t, 3, 0.08), 0.1], md: [-0.72, 1.2 - osc(t, 3, 0.08), 0.1] }),
  // Glissade sur les fesses, dans la neige.
  glisser: t => P({ y: 0.12, z: -0.15, incl: -0.45, dos: -0.15, tete: 0.15, pg: [0.14, 0.14 + osc(t, 9, 0.02), 0.68, -0.3], pd: [-0.14, 0.12 + osc(t, 8, 0.02), 0.72, -0.3], mg: [0.5, 0.5 + osc(t, 7, 0.08), 0.1], md: [-0.5, 0.55 + osc(t, 6, 0.08), 0.1] }),
  danse: t => { const a = Math.sin(t * 6.4), b = Math.abs(a); return P({ y: 0.86 + 0.05 * b, x: 0.07 * a, dos: 0.08, tete: 0.02, tour: 0.35 * a, regard: -0.25 * a, pg: [0.14, a > 0 ? 0 : 0.12 * b, 0.05, 0], pd: [-0.14, a < 0 ? 0 : 0.12 * b, 0.05, 0], mg: [0.34, 1.45 + 0.25 * a, 0.25], md: [-0.34, 1.45 - 0.25 * a, 0.25] }); },
  // Mains sur les genoux, le temps de retrouver de l'air.
  souffler: t => P({ y: 0.84, z: -0.12, incl: 0.6, dos: 0.98 + osc(t, 4.6, 0.035), tete: 0.72 + osc(t, 4.6, 0.03), pg: [0.15, 0, 0.04, 0], pd: [-0.15, 0, 0.02, 0], mg: [0.17, 0.52, 0.17], md: [-0.17, 0.52, 0.17], sg: 1 }),
  arroser: t => { const k = 0.5 - 0.5 * Math.cos(t * 2.1); return P({ y: 0.76, z: -0.1, incl: 0.55, dos: 0.95 - 0.25 * k, tete: 1.05 - 0.75 * k, pg: [0.15, 0, 0.16, 0], pd: [-0.15, 0, -0.12, 0.1], mg: [0.1, 0.76 + 0.56 * k, 0.6 - 0.17 * k], md: [-0.1, 0.76 + 0.56 * k, 0.6 - 0.17 * k] }); },
  tremper: t => { const k = 0.5 - 0.5 * Math.cos(t * 2.3), e = Math.max(0, k - 0.55) * 0.12; return P({ y: 0.72 + 0.12 * k, z: -0.12, incl: 0.8 - 0.35 * k, dos: 1.2 - 0.45 * k, tete: 0.85 - 0.25 * k, pg: [0.17, 0, 0.12, 0], pd: [-0.17, 0, -0.06, 0], mg: [0.13 + e, 0.24 + 0.46 * k, 0.5 - 0.2 * k], md: [-0.13 - e, 0.24 + 0.46 * k, 0.5 - 0.2 * k] }); },
  grelotte: t => { const f = osc(t, 34, 0.007); return P({ y: 0.13, z: -0.16, incl: -0.1, dos: 0.55 + f, tete: 0.7, x: f, pg: [0.1, 0, 0.36, 0], pd: [-0.1, 0, 0.34, 0], mg: [-0.02 + f, 0.42, 0.42], md: [0.02 + f, 0.36, 0.42] }); },
  // Il sautille sur une jambe, la main sur le tibia.
  boite: t => { const b = Math.abs(Math.sin(t * 5)); return P({ y: 0.82 + 0.06 * b, z: -0.04, incl: 0.4, dos: 0.75, tete: 0.55, pg: [0.05, b * 0.05, 0.05, 0], pd: [-0.1, 0.3, 0.16, 0.3], mg: [0.42, 0.95, 0.15], md: [-0.2, 0.6, 0.38] }); },
  bond: (_, u) => suite([[0, P({ y: 0.66, z: -0.1, incl: 0.4, dos: 0.65, tete: 0.4, mg: [0.3, 0.75, -0.25], md: [-0.3, 0.75, -0.25] })], [0.45, P({ y: 1.2, dos: 0, tete: -0.05, pg: [0.1, 0.32, -0.05, 0.6], pd: [-0.1, 0.32, -0.05, 0.6], mg: [0.32, 1.9, 0.15], md: [-0.32, 1.9, 0.15] })], [0.85, P({ y: 0.7, incl: 0.35, dos: 0.55, mg: [0.4, 1.0, 0.2], md: [-0.4, 1.0, 0.2] })], [1, DEBOUT]])(u),
  // Grandes glissades, un pied puis l'autre, comme sur des patins.
  patin: t => { const a = Math.sin(t * 3.4); return P({ y: 0.82, x: 0.1 * a, incl: 0.35, dos: 0.62, tete: 0.3, tour: 0.18 * a, pg: [0.12 + 0.16 * Math.max(0, -a), 0.1 * Math.max(0, -a), 0.15 - 0.5 * Math.max(0, -a), 0.4 * Math.max(0, -a)], pd: [-0.12 - 0.16 * Math.max(0, a), 0.1 * Math.max(0, a), 0.15 - 0.5 * Math.max(0, a), 0.4 * Math.max(0, a)], mg: [0.45, 1.0, 0.25 - 0.5 * a], md: [-0.45, 1.0, 0.25 + 0.5 * a] }); },
  // Plié en deux, il avance dessous à petits pas.
  accroupi: t => { const w = t * 8, a = Math.sin(w), l = (x: number) => Math.max(0, Math.cos(w + x)) * 0.09; return P({ y: 0.6, z: -0.16, incl: 0.75, dos: 1.05, tete: 0.55, pg: [0.12, l(Math.PI), 0.14 - a * 0.22, 0.1], pd: [-0.12, l(0), 0.14 + a * 0.22, 0.1], mg: [0.24, 0.5, 0.42 + a * 0.12], md: [-0.24, 0.5, 0.42 - a * 0.12] }); },
  frisson: t => { const f = osc(t, 40, 0.012); return P({ y: 0.88, x: f, dos: 0.3 + f, tete: 0.5, regard: osc(t, 15, 0.4), mg: [0.05, 1.12, 0.24], md: [-0.05, 1.18, 0.22] }); },
  luge: t => P({ y: 0.32, z: -0.2, incl: -0.35, dos: -0.05 + osc(t, 7, 0.03), tete: 0.12, pg: [0.17, 0.2, 0.55, -0.4], pd: [-0.17, 0.2, 0.55, -0.4], mg: [0.27, 0.42, 0.4], md: [-0.27, 0.42, 0.4] }),
  boule: (t, u) => suite([[0, P({ y: 0.6, z: -0.05, incl: 0.6, dos: 1.05, tete: 0.8, mg: [0.08, 0.12, 0.42], md: [-0.08, 0.12, 0.42] })], [0.5, P({ dos: 0.1, tete: 0.3, mg: [0.05, 1.1, 0.28], md: [-0.05, 1.1 + osc(t, 14, 0.02), 0.28] })], [0.75, P({ dos: -0.12, tour: -0.5, regard: 0.4, mg: [0.3, 1.4, 0.4], md: [-0.42, 1.75, -0.3] })], [1, P({ dos: 0.3, tour: 0.45, mg: [0.35, 1.0, -0.1], md: [-0.1, 1.35, 0.65] })]])(u),
};
