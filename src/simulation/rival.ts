import { tirage } from './alea';
import { courir, type MoteurCourse } from './course';
import type { Course, Decisions, EntreeCourse } from './types';

/**
 * Le dossard 118. Il part trop vite, il paye au milieu, et il revient toujours à la fin. Il court à ton niveau, celui d'une de tes bonnes
 * courses : bien préparé ou non, le battre demande de bien jouer. (Pourquoi il ne te lâche jamais, on le saura plus tard.)
 */
export const DOSSARD = 118;
const vises = new WeakMap<EntreeCourse, number>();
export function tempsVise(e: EntreeCourse): number {
  let t = vises.get(e); if (t === undefined) { const n = e.course.sections.length, ref = (l: (i: number) => string): Decisions => ({ ...Object.fromEntries(e.course.sections.map((_, i) => [`effort:${i}`, l(i)])), 'ravito:*': 'boire' }), r = [ref(i => (i ? 'soutenu' : 'modere')), ref(i => (!i ? 'modere' : i < n - 2 ? 'soutenu' : 'dur'))].map(d => courir(e, d)).filter(x => x.fini).map(x => x.temps); t = Math.min(e.course.barriere * 0.97, ...(r.length ? r : [e.course.peloton.median * 1.1])) * (0.985 + 0.014 * tirage(e.graine, 'rival:118')); vises.set(e, t); } return t;
}
/** Part du parcours déjà faite à cette distance, un mètre de montée comptant plus qu'un mètre de plat. */
export function partFaite(c: Course, d: number): number {
  const w = (s: Course['sections'][number], l: number) => l * (1 + 6.5 * Math.max(0, s.denivele / s.longueur) + 0.9 * Math.max(0, -s.denivele / s.longueur)); let tot = 0, f = 0, reste = d;
  for (const s of c.sections) { tot += w(s, s.longueur); f += w(s, Math.max(0, Math.min(s.longueur, reste))); reste -= s.longueur; } return Math.min(1, f / tot);
}
/** À quelle seconde le 118 passe à cette distance. */
export const passageRival = (e: EntreeCourse, d: number): number => { const f = partFaite(e.course, d); return tempsVise(e) * (f - 0.026 * Math.sin(2 * Math.PI * f)); };
/**
 * Secondes d'avance sur lui (négatif : il est devant). Les grands écarts sont resserrés pour qu'il reste à portée de vue et d'oreille :
 * c'est un duel, pas un tableau de chiffres. Le signe, lui, ne ment jamais.
 */
export function ecartRival(m: MoteurCourse, d = m.etat.d, t = m.etat.t): number {
  const sprint = m.decisions['tenir:rival']; if (sprint && d >= m.total - 1) return sprint === 'gagne' ? 1.2 : -0.9;
  const vu = m.rivalVu, brut = passageRival(m.e, d) - t; let e = 60 * Math.tanh(brut / 190);
  // Quand on l'a vu passer, l'écart repart de là, puis la course reprend ses droits.
  if (vu) { const k = Math.exp(-Math.max(0, d - vu.d) / 1000); e = vu.ecart * k + e * (1 - k); } return e;
}
export const DEVANT = (m: MoteurCourse): boolean => ecartRival(m) > 0;
/** Au coude à coude dans la dernière ligne droite, qui passe l'arche ? Les jambes qui restent d'abord, la volonté ensuite. */
export function sprintGagne(m: MoteurCourse, volonte: number, ecart = ecartRival(m)): boolean { return ecart * 0.35 + 7 * (volonte - 0.5) + 9 * (m.etat.reserve - 0.3) > 0; }

/* ---------- Le classement : des noms inventés, des temps qui collent à la place. ---------- */
const PRENOMS = ['Maëlle', 'Yanis', 'Clément', 'Aïcha', 'Lucie', 'Théo', 'Solène', 'Ivan', 'Fanny', 'Bastien', 'Nour', 'Gaël', 'Manon', 'Oscar', 'Leïla', 'Rémi', 'Chloé', 'Dimitri', 'Élise', 'Sacha', 'Margaux', 'Tom', 'Awa', 'Paul', 'Jeanne', 'Hugo', 'Sarah', 'Victor', 'Alma', 'Jules'], NOMS = 'BCDFGHJKLMNPRSTV';
export interface Ligne { place: number; nom: string; dossard: number; temps: number; moi?: boolean; lui?: boolean }
/** Tout le classement, du premier au dernier, au point où en est le joueur. */
export function classement(m: MoteurCourse, prenom: string, t = m.etat.t, d = m.etat.d): Ligne[] {
  const c = m.e.course, g = m.e.graine, part = Math.max(0.02, partFaite(c, d)), N = c.peloton.taille, moi = m.place(), z = (p: number) => { const q = Math.min(0.999, Math.max(0.001, (p - 1) / (N - 1))); return -Math.log(1 / q - 1) / 1.702; }, temps = (p: number) => c.peloton.median * Math.exp(c.peloton.dispersion * z(p)) * part;
  const ec = ecartRival(m, d, t); let lui = Math.round(moi + (ec > 0 ? 1 : -1) * Math.max(1, Math.abs(ec) / 9)); lui = Math.max(1, Math.min(N, lui)); if (lui === moi) lui = moi > 1 ? moi - 1 : 2;
  const places = Array.from({ length: N }, (_, i) => i + 1);
  const l = places.map((p): Ligne => { if (p === moi) return { place: p, nom: prenom, dossard: 137, temps: t, moi: true }; if (p === lui) return { place: p, nom: 'Dossard 118', dossard: DOSSARD, temps: t + ec, lui: true }; let n = 1 + Math.floor(tirage(g, `dossard:${p}`) * (N + 60)); if (n === DOSSARD || n === 137) n++; return { place: p, nom: `${PRENOMS[Math.floor(tirage(g, `prenom:${p}`) * PRENOMS.length)]} ${NOMS[Math.floor(tirage(g, `nom:${p}`) * NOMS.length)]}.`, dossard: n, temps: temps(p) }; });
  // Les temps se suivent toujours dans l'ordre, y compris autour de soi et du 118.
  const i = l.findIndex(x => x.moi); for (let k = i - 1; k >= 0; k--) if (!l[k].lui || l[k].temps >= l[k + 1].temps) l[k].temps = Math.min(l[k].temps, l[k + 1].temps - 2 - 5 * tirage(g, `e:${l[k].place}`)); for (let k = i + 1; k < l.length; k++) if (!l[k].lui || l[k].temps <= l[k - 1].temps) l[k].temps = Math.max(l[k].temps, l[k - 1].temps + 2 + 5 * tirage(g, `e:${l[k].place}`));
  return l;
}
