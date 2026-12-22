import { nouvelleCarriere, courseDe, graineCourse, meteoDe, choisirOrientation, vivre, suite, payable, type Carriere } from '../src/simulation/carriere';
import { vivreSemaine } from '../src/simulation/entrainement';
import { CARTE } from '../src/donnees/cartesVie';
import type { Course, Coureur, Decisions, EntreeCourse, TemperamentId } from '../src/simulation/types';

/** Semaines brutes, sans événement de vie : pour éprouver l'entraînement seul. */
export const TYPE: Record<string, string[]> = {
  reprise: ['repos', 'footing', 'repos', 'renfo', 'repos', 'footing', 'proches'],
  equilibree: ['repos', 'fractionne', 'repos', 'footing', 'renfo', 'repos', 'longue'],
  montagne: ['repos', 'cotes', 'renfo', 'footing', 'repos', 'descentes', 'longue'],
  grosse: ['renfo', 'fractionne', 'footing', 'cotes', 'repos', 'longue', 'footing'],
  affutage: ['repos', 'footing', 'repos', 'fractionne', 'repos', 'footing', 'repos'],
};
export const EQUILIBRE = ['reprise', 'equilibree', 'equilibree', 'montagne', 'equilibree', 'montagne', 'equilibree', 'affutage'];
export const RIEN = Array(8).fill('rien');
export const GRAINES = Array.from({ length: 24 }, (_, i) => 101 + i * 37);

export function creer(graine: number, o: { passe?: string; temperament?: TemperamentId } = {}): Carriere {
  return nouvelleCarriere({ prenom: 'Test', tenue: '#fff', peau: '#fff', coiffure: 'court', temperament: o.temperament ?? 'cogiteur', passe: o.passe ?? 'foot', graine });
}
export function preparer(semaines: string[], graine: number, o: { passe?: string; temperament?: TemperamentId } = {}): Carriere {
  const k = creer(graine, o);
  semaines.forEach((s, i) => vivreSemaine(k.coureur, { jours: TYPE[s] ?? Array(7).fill('repos'), chaussures: 'placard', aliment: 'compote' }, graine, `s${i}`));
  return k;
}
/** Un joueur sensé : il protège son corps, sa tête et ses proches, sans sacrifier l'entraînement. */
export const reflechi = (l: number[], carte: string): number => {
  const note = (i: number) => { const e = CARTE[carte].choix[i].effet, r = CARTE[carte].choix[i].rate;
    const v = (x: typeof e) => (x.moral ?? 0) + (x.sommeil ?? 0) + (x.proches ?? 0) * 0.4 - (x.casse ?? 0) - (x.fatigue ?? 0) * 0.5 + 4 * Object.values(x.comp ?? {}).reduce((a, b) => a + b, 0) + 25 * ((x.charge ?? 1) * (x.progres ?? 1) - 1) + (x.chaussure ? 20 : 0);
    return r ? v(e) * (1 - r.chance) + v(r.effet) * r.chance : v(e); };
  return l.reduce((a, b) => (note(b) > note(a) ? b : a));
};
/** Joue une préparation complète avec les vraies cartes. `choix` reçoit les réponses payables. */
export function jouerPrepa(k: Carriere, orientation: string, choix: (possibles: number[], carte: string) => number): Carriere {
  choisirOrientation(k, orientation);
  while (k.phase === 'semaine' || k.phase === 'compte-rendu') {
    if (k.phase === 'semaine') vivre(k, choix(CARTE[k.carte!].choix.map((_, i) => i).filter(i => payable(k, i)), k.carte!));
    else suite(k);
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
  climat: { tMin: 10, tMax: 18, pluie: 0 }, inscription: 0,
};
export const entraine = (c: Coureur): Coureur => ({ ...c, forme: 48, fatigue: 34, casse: 6, sommeil: 72, moral: 70, testes: ['gel', 'compote', 'barre'], comp: { ...c.comp, endurance: 55, vitesse: 45, montee: 48, descente: 45, technique: 42, renfo: 50, digestion: 50, allure: 45, mental: 50 } });
