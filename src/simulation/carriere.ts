import { COURSES } from '../donnees/courses';
import { EVENEMENTS_VIE } from '../donnees/evenementsVie';
import { PASSES } from '../donnees/competences';
import { borner, tirage } from './alea';
import { tirerMeteo, type ResultatCourse } from './course';
import { vivreSemaine, type BilanSemaine, type ConsigneSemaine } from './entrainement';
import type { Comp, Competences, Coureur, Sac, TemperamentId } from './types';

export const SEMAINES_INITIALES = 8, SEMAINES_RATTRAPAGE = 4;
export interface Carriere {
  version: 1; graine: number; coureur: Coureur; courseId: string;
  semaine: number; semaines: number; tentative: number;
  compDebut: Competences; formeDebut: number;
  consigne: ConsigneSemaine; evenement: string | null; vus: string[];
  dernier: BilanSemaine | null; reponse: string | null;
  sac: Sac; dejeuner: string; objectif: string; plan: Record<string, string>;
  phase: 'preparation' | 'plan' | 'course' | 'bilan' | 'reussite';
  historique: { tentative: number; temps: number | null; place: number | null; valide: boolean }[];
}
export function nouvelleCarriere(p: { prenom: string; tenue: string; peau: string; coiffure: string; temperament: TemperamentId; passe: string; graine: number }): Carriere {
  const passe = PASSES.find(x => x.id === p.passe) ?? PASSES[0];
  const coureur: Coureur = {
    prenom: p.prenom, tenue: p.tenue, peau: p.peau, coiffure: p.coiffure, temperament: p.temperament, comp: { ...passe.comp },
    forme: passe.forme, fatigue: passe.forme, casse: 6, moral: 62, sommeil: 66, proches: 62, travail: 50, argent: 150, blessure: null,
    chaussures: { placard: 380 }, objets: [], testes: [], reperages: 0, masse: 68,
  };
  return {
    version: 1, graine: p.graine, coureur, courseId: 'melezes', semaine: 0, semaines: SEMAINES_INITIALES, tentative: 1,
    compDebut: { ...coureur.comp }, formeDebut: coureur.forme,
    consigne: { jours: ['repos', 'footing', 'repos', 'renfo', 'repos', 'footing', 'proches'], chaussures: 'placard', aliment: 'compote' },
    evenement: null, vus: [], dernier: null, reponse: null,
    sac: { chaussures: 'placard', objets: [], eau: 500, aliments: { gel: 0, compote: 1, barre: 0 } }, dejeuner: 'habituel', objectif: 'valider', plan: {},
    phase: 'preparation', historique: [],
  };
}
export const courseDe = (k: Carriere) => COURSES[k.courseId];
export const graineCourse = (k: Carriere) => (k.graine + k.tentative * 7919) >>> 0;
export const meteoDe = (k: Carriere) => tirerMeteo(courseDe(k), graineCourse(k));

export function finirSemaine(k: Carriere): void {
  const derniere = k.semaine === k.semaines - 1;
  const consigne = derniere ? { ...k.consigne, jours: [...k.consigne.jours.slice(0, 6), 'repos'] } : k.consigne;
  k.dernier = vivreSemaine(k.coureur, consigne, k.graine, `t${k.tentative}s${k.semaine}`);
  k.reponse = null;
  k.semaine++;
  if (k.semaine >= k.semaines) { k.phase = 'plan'; return; }
  // Un événement de vie deux semaines sur trois environ.
  if (tirage(k.graine, `vie:${k.tentative}:${k.semaine}`) < 0.68) {
    if (k.vus.length >= EVENEMENTS_VIE.length) k.vus = [];
    const reste = EVENEMENTS_VIE.filter(e => !k.vus.includes(e.id));
    k.evenement = reste[Math.floor(tirage(k.graine, `quoi:${k.tentative}:${k.semaine}`) * reste.length)].id;
    k.vus.push(k.evenement);
  }
}
export function repondreVie(k: Carriere, n: number): void {
  const ef = EVENEMENTS_VIE.find(e => e.id === k.evenement)!.choix[n].effet, c = k.coureur;
  for (const q of ['moral', 'proches', 'travail', 'sommeil', 'casse'] as const) c[q] = borner(c[q] + (ef[q] ?? 0), 0, 100);
  c.fatigue = Math.max(0, c.fatigue + (ef.fatigue ?? 0));
  c.argent += ef.argent ?? 0;
  for (const [q, v] of Object.entries(ef.comp ?? {}) as [Comp, number][]) c.comp[q] = borner(c.comp[q] + v, 0, 100);
  k.reponse = ef.texte; k.evenement = null;
}
export const estValidee = (k: Carriere, r: ResultatCourse) => r.fini && r.temps <= courseDe(k).qualification;

/** Ce que la course laisse derrière elle. Un échec se rejoue, après une nouvelle préparation. */
export function encaisserCourse(k: Carriere, r: ResultatCourse): void {
  const c = k.coureur, ok = estValidee(k, r);
  c.fatigue += (110 * r.temps) / 4500 / 7 + 8;
  c.casse = borner(c.casse + r.etat.casse * 45, 0, 100);
  c.chaussures[k.sac.chaussures] = (c.chaussures[k.sac.chaussures] ?? 0) + r.etat.d / 1000;
  c.moral = borner(c.moral + (ok ? 14 : -9), 0, 100);
  // La grotte s'agrandit : chaque creux traversé laisse de la place pour le suivant.
  for (const x of r.etat.creuxPasses) c.comp.mental = borner(c.comp.mental + (r.fini ? 1.6 : 0.6) + x.efficacite, 0, 100);
  c.comp.allure = borner(c.comp.allure + 1.5, 0, 100);
  k.historique.push({ tentative: k.tentative, temps: r.fini ? r.temps : null, place: r.fini ? r.place : null, valide: ok });
  k.phase = ok ? 'reussite' : 'bilan';
}
export function repartir(k: Carriere): void {
  k.tentative++; k.semaine = 0; k.semaines = SEMAINES_RATTRAPAGE; k.phase = 'preparation';
  k.coureur.argent -= courseDe(k).inscription;
  k.compDebut = { ...k.coureur.comp }; k.formeDebut = k.coureur.forme;
  k.dernier = null; k.reponse = null; k.evenement = null; k.plan = {};
}
