import { nouvelleCarriere, finirSemaine, repondreVie, courseDe, graineCourse, meteoDe, type Carriere } from '../src/simulation/carriere';
import { SEMAINES_TYPES } from '../src/donnees/entrainement';
import type { Course, Coureur, Decisions, EntreeCourse, TemperamentId } from '../src/simulation/types';

export const TYPE = Object.fromEntries(SEMAINES_TYPES.map(s => [s.id, s.jours])) as Record<string, string[]>;
export const EQUILIBRE = ['reprise', 'equilibree', 'equilibree', 'montagne', 'equilibree', 'montagne', 'equilibree', 'affutage'];
export const RIEN = Array(8).fill('rien');
export const GRAINES = Array.from({ length: 24 }, (_, i) => 101 + i * 37);

export function preparer(semaines: string[], graine: number, o: { passe?: string; temperament?: TemperamentId } = {}): Carriere {
  const k = nouvelleCarriere({ prenom: 'Test', tenue: '#fff', peau: '#fff', coiffure: 'court', temperament: o.temperament ?? 'cogiteur', passe: o.passe ?? 'foot', graine });
  for (const s of semaines) {
    if (k.evenement) repondreVie(k, 0);
    k.consigne.jours = [...(TYPE[s] ?? Array(7).fill('repos'))];
    finirSemaine(k);
  }
  return k;
}
export const entree = (k: Carriere, x: Partial<EntreeCourse> = {}): EntreeCourse => ({ coureur: k.coureur, course: courseDe(k), meteo: meteoDe(k), sac: k.sac, dejeuner: 'habituel', graine: graineCourse(k), ...x });
export const efforts = (...l: string[]): Decisions => Object.fromEntries(l.map((e, i) => [`effort:${i}`, e]));
export const uni = (e: string, n = 6) => efforts(...Array(n).fill(e));
export const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
export const mediane = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];

/** 40 km fictifs, seulement pour éprouver la nutrition : 10 sections de 4 km. */
export const LONGUE: Course = {
  id: 'test40', nom: 'Test', massif: '', resume: '', altitudeDepart: 1000,
  sections: Array.from({ length: 10 }, (_, i) => ({ nom: `S${i}`, paysage: 'foret' as const, longueur: 4000, denivele: i % 2 ? -200 : 220, technicite: 0.3, solitude: 0.2, exposition: 0.2, texte: '', ...(i === 3 || i === 6 ? { ravito: { nom: 'R' } } : {}) })),
  qualification: 9 * 3600, barriere: 9 * 3600, objectifs: [], exigences: {}, peloton: { taille: 300, median: 6.3 * 3600, dispersion: 0.2 },
  climat: { tMin: 10, tMax: 18, pluie: 0 }, obligatoire: [], inscription: 0, evenements: [],
};
export const entraine = (c: Coureur): Coureur => ({ ...c, forme: 48, fatigue: 34, casse: 6, sommeil: 72, moral: 70, testes: ['gel', 'compote', 'barre'], comp: { ...c.comp, endurance: 55, vitesse: 45, montee: 48, descente: 45, technique: 42, renfo: 50, digestion: 50, allure: 45, mental: 50 } });
