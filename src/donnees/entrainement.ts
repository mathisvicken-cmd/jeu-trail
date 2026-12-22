import type { Comp } from '../simulation/types';
export interface Activite {
  id: string; nom: string; court: string; heures: number; charge: number; dure?: boolean; weekend?: boolean;
  gains: Partial<Record<Comp, number>>; casse: number; km: number; moral: number; proches?: number; argent?: number; sommeil?: number; mange?: boolean; reperage?: boolean; note: string;
}
/** Gains exprimés au niveau 0, avant ralentissement près de 100. */
export const ACTIVITES: Activite[] = [
  { id: 'repos', nom: 'Repos', court: 'Repos', heures: 0, charge: 0, gains: { recuperation: 0.15 }, casse: -4, km: 0, moral: 0.5, sommeil: 1, note: 'C’est là que le corps progresse.' },
  { id: 'footing', nom: 'Footing facile', court: 'Footing', heures: 0.8, charge: 40, gains: { endurance: 0.85, allure: 0.25, recuperation: 0.3 }, casse: 2, km: 7, moral: 1, note: 'On doit pouvoir parler. Même mal.' },
  { id: 'fractionne', nom: 'Fractionné', court: 'Fractionné', heures: 1, charge: 72, dure: true, gains: { vitesse: 1.6, endurance: 0.5, mental: 0.5, allure: 0.55 }, casse: 6, km: 9, moral: 0, note: 'Court, dur, efficace. Pas deux jours de suite.' },
  { id: 'cotes', nom: 'Côtes', court: 'Côtes', heures: 1, charge: 70, dure: true, gains: { montee: 1.8, vitesse: 0.65, renfo: 0.4, mental: 0.5 }, casse: 5, km: 7, moral: 0, note: 'Monter, redescendre, regretter, recommencer.' },
  { id: 'descentes', nom: 'Descentes techniques', court: 'Descentes', heures: 1, charge: 55, dure: true, gains: { descente: 1.9, technique: 1.3, renfo: 0.45 }, casse: 14, km: 7, moral: 2, note: 'Casse les cuisses aujourd’hui, les protège le jour J.' },
  { id: 'renfo', nom: 'Renforcement', court: 'Renfo', heures: 0.6, charge: 30, gains: { renfo: 1.9, montee: 0.25, descente: 0.3 }, casse: 6, km: 0, moral: -1, note: 'Personne n’aime ça. Tout le monde en a besoin.' },
  { id: 'velo', nom: 'Vélo', court: 'Vélo', heures: 1, charge: 42, gains: { endurance: 0.7, montee: 0.35 }, casse: -1, km: 0, moral: 1, note: 'Du cœur sans les chocs.' },
  { id: 'longue', nom: 'Sortie longue', court: 'Longue', heures: 2, charge: 105, weekend: true, gains: { endurance: 2, mental: 0.9, allure: 0.6, digestion: 0.6, climat: 0.6, technique: 0.5 }, casse: 9, km: 16, moral: 3, mange: true, note: 'Le pilier. On y teste ce qu’on mangera en course.' },
  { id: 'reperage', nom: 'Reconnaissance du parcours', court: 'Repérage', heures: 2.6, charge: 88, weekend: true, gains: { endurance: 1.2, orientation: 2, technique: 1, montee: 0.6, descente: 0.6, allure: 0.6 }, casse: 9, km: 11, moral: 3, argent: -15, mange: true, reperage: true, note: '15 € de trajet. Savoir où ça monte, ça change tout.' },
  { id: 'proches', nom: 'Soirée avec les proches', court: 'Proches', heures: 2, charge: 0, gains: {}, casse: -2, km: 0, moral: 4, proches: 12, argent: -10, sommeil: -1, note: 'Ils viendront peut-être t’encourager.' },
  { id: 'extra', nom: 'Heures sup', court: 'Heures sup', heures: 2, charge: 0, gains: {}, casse: -1, km: 0, moral: -3, argent: 45, sommeil: -5, proches: -2, note: 'Les chaussures ne se paient pas toutes seules.' },
];
export const ACTIVITE = Object.fromEntries(ACTIVITES.map(a => [a.id, a])) as Record<string, Activite>;
export const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export const SEMAINES_TYPES = [
  { id: 'reprise', nom: 'Reprise', detail: 'Trois sorties tranquilles', jours: ['repos', 'footing', 'repos', 'renfo', 'repos', 'footing', 'proches'] },
  { id: 'equilibree', nom: 'Équilibrée', detail: 'Un peu de tout', jours: ['repos', 'fractionne', 'repos', 'footing', 'renfo', 'repos', 'longue'] },
  { id: 'montagne', nom: 'Montagne', detail: 'Côtes et descentes', jours: ['repos', 'cotes', 'renfo', 'footing', 'repos', 'descentes', 'longue'] },
  { id: 'grosse', nom: 'Grosse semaine', detail: 'Payant, ou risqué', jours: ['renfo', 'fractionne', 'footing', 'cotes', 'repos', 'longue', 'footing'] },
  { id: 'affutage', nom: 'Affûtage', detail: 'Peu, mais vif', jours: ['repos', 'footing', 'repos', 'fractionne', 'repos', 'footing', 'repos'] },
];
