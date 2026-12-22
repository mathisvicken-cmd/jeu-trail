/** Une orientation fixe la trame des semaines. Le joueur ne gère plus les jours : il gère sa vie autour. */
export interface Orientation {
  id: string; nom: string; accroche: string; plus: string; moins: string; seances: number;
  normale: string[]; forte: string[];
  /** Ce que cette vie-là coûte ou rapporte chaque semaine, en dehors du sport. */
  vie: { proches: number; travail: number; sommeil: number; moral: number };
}
export const ORIENTATIONS: Orientation[] = [
  { id: 'fond', nom: 'Le moteur diesel', accroche: 'Du volume tranquille, semaine après semaine.', plus: 'Endurance solide, corps ménagé', moins: 'Peu de vitesse, week-ends mangés', seances: 5,
    normale: ['repos', 'footing', 'velo', 'footing', 'repos', 'footing', 'longue'], forte: ['repos', 'footing', 'velo', 'footing', 'velo', 'footing', 'longue'], vie: { proches: -1, travail: 0, sommeil: 0, moral: 0 } },
  { id: 'pente', nom: 'La chèvre', accroche: 'Des côtes, des descentes, des cuisses en béton.', plus: 'Montée, descente, technique', moins: 'Casse les jambes, risque de blessure', seances: 4,
    normale: ['repos', 'cotes', 'repos', 'renfo', 'repos', 'descentes', 'longue'], forte: ['repos', 'cotes', 'renfo', 'footing', 'repos', 'descentes', 'longue'], vie: { proches: -1, travail: 0, sommeil: 0, moral: 0 } },
  { id: 'vitesse', nom: 'Court et violent', accroche: 'Des séances brèves qui piquent, casées entre deux réunions.', plus: 'Vitesse, mental, peu de temps pris', moins: 'Endurance légère, ça use la tête', seances: 4,
    normale: ['repos', 'fractionne', 'repos', 'cotes', 'renfo', 'repos', 'footing'], forte: ['repos', 'fractionne', 'renfo', 'cotes', 'repos', 'fractionne', 'footing'], vie: { proches: 1, travail: 1, sommeil: 0, moral: -2 } },
  { id: 'vie', nom: 'La vie d’abord', accroche: 'Trois sorties par semaine, et le reste pour vivre.', plus: 'Proches, sommeil, moral au beau fixe', moins: 'Progrès lents : chaque erreur en course se verra', seances: 3,
    normale: ['repos', 'footing', 'repos', 'cotes', 'repos', 'repos', 'footing'], forte: ['repos', 'fractionne', 'repos', 'footing', 'repos', 'repos', 'longue'], vie: { proches: 4, travail: 2, sommeil: 2, moral: 2.5 } },
  { id: 'tout', nom: 'Tout pour la course', accroche: 'Six séances. Le réveil sonne à 5 h 40.', plus: 'Les plus gros progrès, partout', moins: 'Proches, travail et tendons à bout', seances: 6,
    normale: ['renfo', 'fractionne', 'footing', 'cotes', 'repos', 'descentes', 'longue'], forte: ['renfo', 'fractionne', 'footing', 'cotes', 'footing', 'descentes', 'longue'], vie: { proches: -4, travail: -3, sommeil: -3, moral: 0 } },
];
export const SEMAINE_LEGERE = ['repos', 'footing', 'repos', 'fractionne', 'repos', 'footing', 'repos'];
