import { ACTIVITE, JOURS } from '../donnees/entrainement';
import { COMP_IDS } from '../donnees/competences';
import { CHAUSSURES } from '../donnees/materiel';
import { borner, tirage } from './alea';
import type { Comp, Coureur } from './types';

export interface ConsigneSemaine { jours: string[]; chaussures: string; aliment: string; charge?: number; progres?: number }
export interface BilanSemaine { gains: Partial<Record<Comp, number>>; notes: string[]; charge: number }

const cible = (x: number, vers: number, vitesse: number) => x + (vers - x) * vitesse;

/** Un jour d'entraînement. Modèle forme/fatigue classique : deux moyennes glissantes, 42 et 7 jours. */
export function vivreJour(c: Coureur, idActivite: string, consigne: ConsigneSemaine, graine: number, cle: string, notes: string[]): Partial<Record<Comp, number>> {
  let a = ACTIVITE[idActivite] ?? ACTIVITE.repos;
  if (c.blessure && (a.km > 0 || a.dure)) {
    notes.push(`${a.nom} annulé : ${c.blessure.nom}.`);
    a = ACTIVITE.repos;
  }
  const dose = consigne.charge ?? 1, charge = a.charge * dose;
  const chauss = CHAUSSURES.find(x => x.id === consigne.chaussures) ?? CHAUSSURES[0];
  const km = c.chaussures[chauss.id] ?? 0;
  const amorti = chauss.amorti * borner(1.25 - km / chauss.vie, 0.4, 1);

  // Une séance dure sur un corps fatigué rapporte moins et abîme plus.
  const exces = Math.max(0, c.fatigue - Math.max(c.forme, 22) * 1.5);
  const qualite = borner(1 - exces * 0.014 - Math.max(0, 50 - c.sommeil) * 0.008, 0.35, 1);
  const gains: Partial<Record<Comp, number>> = {};
  for (const [k, g] of Object.entries(a.gains) as [Comp, number][]) {
    const v = g * qualite * (a.charge ? dose : 1) * (consigne.progres ?? 1) * Math.pow(1 - c.comp[k] / 100, 1.6);
    c.comp[k] = borner(c.comp[k] + v, 0, 100);
    gains[k] = v;
  }
  c.forme += (charge - c.forme) / 42;
  c.fatigue += (charge - c.fatigue) / 7;
  const recup = 3 + c.comp.recuperation * 0.05 + (c.sommeil - 50) * 0.03;
  const chocs = a.casse > 0 ? a.casse * dose * (1.35 - c.comp.renfo / 140) * (1.25 - amorti / 200) * (1 + exces * 0.02) : a.casse;
  c.casse = borner(c.casse + chocs - recup * 0.5, 0, 100);
  c.moral = borner(cible(c.moral, 38 + c.proches * 0.25 + c.sommeil * 0.12, 0.04) + a.moral * 0.35, 0, 100);
  c.sommeil = borner(cible(c.sommeil, 67, 0.045) + (a.sommeil ?? 0), 0, 100);
  c.proches = borner(c.proches + (50 - c.proches) * 0.012 - a.heures * (a.charge > 0 ? 0.42 : 0) + (a.proches ?? 0), 0, 100);
  c.argent += a.argent ?? 0;
  if (a.km) c.chaussures[chauss.id] = km + a.km * dose;
  if (a.mange && consigne.aliment && !c.testes.includes(consigne.aliment)) {
    c.testes.push(consigne.aliment);
    notes.push('Nourriture testée en sortie longue : ton ventre la connaît maintenant.');
  }
  if (a.reperage) c.reperages++;

  if (c.blessure) {
    if (--c.blessure.jours <= 0) { notes.push(`${c.blessure.nom} : c’est guéri.`); c.blessure = null; c.casse = Math.min(c.casse, 18); }
  } else if (a.km > 0) {
    const risque = (Math.max(0, c.casse - 32) * 0.0022 + Math.max(0, c.fatigue / Math.max(c.forme, 22) - 1.7) * 0.07) * (1.4 - c.comp.renfo / 100);
    if (tirage(graine, cle + ':blessure') < risque) {
      const grave = tirage(graine, cle + ':gravite');
      c.blessure = grave > 0.6 ? { nom: 'Tendon d’Achille irrité', jours: 14 } : { nom: 'Contracture au mollet', jours: 7 };
      c.moral = borner(c.moral - 10, 0, 100);
      notes.push(`Blessure : ${c.blessure.nom.toLowerCase()}, environ ${c.blessure.jours} jours. Trop de charge pour ce que le corps encaissait.`);
    }
  }
  return gains;
}

export function vivreSemaine(c: Coureur, consigne: ConsigneSemaine, graine: number, cle: string): BilanSemaine {
  const notes: string[] = [];
  const total: Partial<Record<Comp, number>> = {};
  const avant = { ...c.comp };
  let charge = 0;
  consigne.jours.forEach((id, j) => {
    if (ACTIVITE[id]?.weekend && j < 5) id = 'repos';
    if (!c.blessure) charge += (ACTIVITE[id]?.charge ?? 0) * (consigne.charge ?? 1);
    const g = vivreJour(c, id, consigne, graine, `${cle}:${JOURS[j]}`, notes);
    for (const k of Object.keys(g) as Comp[]) total[k] = (total[k] ?? 0) + g[k]!;
  });
  // Ce qu'on néglige s'érode, d'autant plus vite que le niveau est haut.
  for (const k of COMP_IDS) if ((total[k] ?? 0) < 0.15 && k !== 'orientation' && k !== 'nuit' && k !== 'mental') c.comp[k] = Math.max(0, c.comp[k] - 0.35 * (c.comp[k] / 50));
  const gains: Partial<Record<Comp, number>> = {};
  for (const k of COMP_IDS) gains[k] = c.comp[k] - avant[k];
  if (c.fatigue > Math.max(c.forme, 22) * 1.6) notes.push('Fatigue haute : les prochaines séances rapporteront moins.');
  if (c.sommeil < 45) notes.push('Tu dors mal, et tout le reste le sent.');
  if (c.proches < 30) notes.push('Inès a dîné sans toi quatre fois cette semaine.');
  return { gains, notes, charge };
}

/** Fraîcheur du jour : positive = reposé, très négative = cramé. */
export const fraicheurDuJour = (c: Coureur) => c.forme - c.fatigue;
