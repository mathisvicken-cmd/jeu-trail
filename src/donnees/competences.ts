import type { Comp, Temperament, TemperamentId, Competences } from '../simulation/types';
export const COMPETENCES: Record<Comp, { nom: string; aide: string }> = {
  endurance: { nom: 'Endurance', aide: 'Tenir longtemps une part élevée de ta vitesse.' },
  vitesse: { nom: 'Vitesse', aide: 'Ton plafond d’allure, surtout sur le plat.' },
  montee: { nom: 'Montée', aide: 'Grimper en dépensant moins.' },
  descente: { nom: 'Descente', aide: 'Lâcher les freins sans se faire peur.' },
  technique: { nom: 'Technique', aide: 'Racines, pierres : perdre moins de temps, tomber moins.' },
  renfo: { nom: 'Renforcement', aide: 'Des cuisses qui encaissent la descente, moins de blessures.' },
  digestion: { nom: 'Digestion', aide: 'Avaler et assimiler en courant. Ça s’entraîne.' },
  allure: { nom: 'Gestion d’allure', aide: 'Courir vraiment à l’effort que tu as choisi.' },
  mental: { nom: 'Mental', aide: 'Aller chercher ce qui reste quand ça devient dur.' },
  climat: { nom: 'Chaud et froid', aide: 'Perdre moins quand la météo s’en mêle.' },
  orientation: { nom: 'Orientation', aide: 'Lire le balisage, même à fond.' },
  nuit: { nom: 'Course de nuit', aide: 'Utile plus tard, sur les longues.' },
  recuperation: { nom: 'Récupération', aide: 'Digérer l’entraînement plus vite.' },
};
export const COMP_IDS = Object.keys(COMPETENCES) as Comp[];

export const TEMPERAMENTS: Record<TemperamentId, Temperament> = {
  fonceur: { id: 'fonceur', nom: 'Tête brûlée', force: 'Les montées dures et la bagarre ne lui font pas peur.', faille: 'Part toujours trop vite, et le paie de tête.', stress: { montee: 0.5, solitude: 0.8, depart: 1.7 }, gens: 1, emballement: 0.035, lucidite: 0.5 },
  solitaire: { id: 'solitaire', nom: 'Loup des bois', force: 'La solitude le repose. Rien à prouver.', faille: 'La foule ne le porte pas, et les longues montées lui pèsent.', stress: { solitude: 0.25, montee: 1.45 }, gens: 0.45, emballement: 0, lucidite: 0.7 },
  solaire: { id: 'solaire', nom: 'Soleil des autres', force: 'Un sourire au bord du chemin vaut deux gels.', faille: 'Seul dans les bois, ça tourne vite au vinaigre.', stress: { solitude: 1.9 }, gens: 1.7, emballement: 0.012, lucidite: 0.6 },
  cogiteur: { id: 'cogiteur', nom: 'Petit vélo', force: 'S’écoute très bien : repère vite ce qui cloche.', faille: 'Le moindre inconfort devient un sujet.', stress: { froid: 1.5, chaleur: 1.5, ventre: 1.6, energie: 1.2, depart: 0.7 }, gens: 1, emballement: -0.01, lucidite: 0.95 },
};

const c = (e: number, v: number, m: number, d: number, t: number, r: number, di: number, a: number, me: number, cl: number, o: number, n: number, re: number): Competences =>
  ({ endurance: e, vitesse: v, montee: m, descente: d, technique: t, renfo: r, digestion: di, allure: a, mental: me, climat: cl, orientation: o, nuit: n, recuperation: re });
export const PASSES = [
  { id: 'foot', nom: 'Dix ans de foot le dimanche', detail: 'Du jus, peu de patience.', comp: c(18, 33, 18, 25, 18, 27, 18, 12, 24, 20, 14, 8, 22), forme: 18 },
  { id: 'rando', nom: 'Des étés de randonnée', detail: 'Du coffre et du pied, pas de vitesse.', comp: c(29, 16, 30, 22, 30, 21, 26, 22, 28, 27, 32, 14, 23), forme: 18 },
  { id: 'bureau', nom: 'Une chaise de bureau, surtout', detail: 'Tout à construire. Partie plus difficile.', comp: c(16, 17, 14, 16, 14, 13, 20, 18, 28, 18, 18, 8, 20), forme: 11 },
] as const;
