/** Une orientation fixe la trame des semaines. Le joueur ne gère plus les jours : il gère sa vie autour. */
export interface Orientation {
  id: string; nom: string; icone: string; accroche: string; plus: string; moins: string; seances: number;
  normale: string[]; forte: string[];
  /** Ce que cette vie-là coûte ou rapporte chaque semaine, en dehors du sport. */
  vie: { proches: number; travail: number; sommeil: number; moral: number };
}
export const ORIENTATIONS: Orientation[] = [
  { id: 'fond', nom: 'Le moteur diesel', icone: 'endurance', accroche: 'Du volume, tranquille', plus: 'Endurance', moins: 'Peu de vitesse', seances: 5,
    normale: ['repos', 'footing', 'velo', 'footing', 'repos', 'footing', 'longue'], forte: ['repos', 'footing', 'velo', 'footing', 'velo', 'footing', 'longue'], vie: { proches: -1, travail: 0, sommeil: 0, moral: 0 } },
  { id: 'pente', nom: 'La chèvre', icone: 'chevre', accroche: 'Des côtes et des descentes', plus: 'Montée, descente', moins: 'Casse les jambes', seances: 4,
    normale: ['repos', 'cotes', 'repos', 'renfo', 'repos', 'descentes', 'longue'], forte: ['repos', 'cotes', 'renfo', 'footing', 'repos', 'descentes', 'longue'], vie: { proches: -1, travail: 0, sommeil: 0, moral: 0 } },
  { id: 'vitesse', nom: 'Court et violent', icone: 'vitesse', accroche: 'Bref et piquant', plus: 'Vitesse, mental', moins: 'Endurance légère', seances: 4,
    normale: ['repos', 'fractionne', 'repos', 'cotes', 'renfo', 'repos', 'footing'], forte: ['repos', 'fractionne', 'renfo', 'cotes', 'repos', 'fractionne', 'footing'], vie: { proches: 1, travail: 1, sommeil: 0, moral: -2 } },
  { id: 'vie', nom: 'La vie d’abord', icone: 'maison', accroche: 'Trois sorties, et vivre', plus: 'Proches, moral', moins: 'Progrès lents', seances: 3,
    normale: ['repos', 'footing', 'repos', 'cotes', 'repos', 'repos', 'footing'], forte: ['repos', 'fractionne', 'repos', 'footing', 'repos', 'repos', 'longue'], vie: { proches: 4, travail: 2, sommeil: 2, moral: 2.5 } },
  { id: 'tout', nom: 'Tout pour la course', icone: 'reveil', accroche: 'Réveil à 5 h 40', plus: 'Progrès partout', moins: 'Vie et tendons à bout', seances: 6,
    normale: ['renfo', 'fractionne', 'footing', 'cotes', 'repos', 'descentes', 'longue'], forte: ['renfo', 'fractionne', 'footing', 'cotes', 'footing', 'descentes', 'longue'], vie: { proches: -4, travail: -3, sommeil: -3, moral: 0 } },
  { id: 'trajet', nom: 'Le facteur', icone: 'travail', accroche: 'Aller au bureau en courant', plus: 'Endurance, temps gagné', moins: 'Le travail le voit', seances: 5,
    normale: ['footing', 'repos', 'footing', 'repos', 'footing', 'repos', 'longue'], forte: ['footing', 'footing', 'repos', 'fractionne', 'footing', 'repos', 'longue'], vie: { proches: 2, travail: -2, sommeil: -1, moral: 1 } },
  { id: 'club', nom: 'Le peloton du jeudi', icone: 'groupe', accroche: 'Un club, un coach, un sifflet', plus: 'Vitesse, moral', moins: 'Soirées prises', seances: 4,
    normale: ['repos', 'fractionne', 'repos', 'fractionne', 'repos', 'footing', 'longue'], forte: ['renfo', 'fractionne', 'repos', 'fractionne', 'repos', 'cotes', 'longue'], vie: { proches: -2, travail: 0, sommeil: -1, moral: 2.5 } },
  { id: 'roues', nom: 'Deux roues, deux pieds', icone: 'velo', accroche: 'Le vélo fait le cardio', plus: 'Endurance, zéro choc', moins: 'Descente oubliée', seances: 5,
    normale: ['repos', 'velo', 'footing', 'velo', 'repos', 'velo', 'longue'], forte: ['velo', 'cotes', 'velo', 'footing', 'repos', 'velo', 'longue'], vie: { proches: -1, travail: 0, sommeil: 1, moral: 0.5 } },
  { id: 'atelier', nom: 'La salle des machines', icone: 'renfo', accroche: 'De la fonte et des escaliers', plus: 'Cuisses, montée', moins: 'Souffle un peu court', seances: 5,
    normale: ['renfo', 'repos', 'cotes', 'repos', 'renfo', 'footing', 'longue'], forte: ['renfo', 'cotes', 'renfo', 'repos', 'cotes', 'footing', 'longue'], vie: { proches: 0, travail: 0, sommeil: 0, moral: -1 } },
  { id: 'cabane', nom: 'Les week-ends en cabane', icone: 'rando', accroche: 'Rien la semaine, tout dehors', plus: 'Technique, mental', moins: 'Semaines vides', seances: 3,
    normale: ['repos', 'repos', 'footing', 'repos', 'repos', 'descentes', 'longue'], forte: ['repos', 'repos', 'renfo', 'repos', 'cotes', 'descentes', 'longue'], vie: { proches: -3, travail: 1, sommeil: 1, moral: 2 } },
  { id: 'nocturne', nom: 'L’oiseau de nuit', icone: 'nuit', accroche: 'Quand la maison dort', plus: 'Proches, mental', moins: 'Sommeil haché', seances: 4,
    normale: ['repos', 'footing', 'repos', 'cotes', 'repos', 'renfo', 'longue'], forte: ['repos', 'fractionne', 'footing', 'cotes', 'repos', 'renfo', 'longue'], vie: { proches: 3, travail: -1, sommeil: -3, moral: 0.5 } },
];
export const SEMAINE_LEGERE = ['repos', 'footing', 'repos', 'fractionne', 'repos', 'footing', 'repos'];
