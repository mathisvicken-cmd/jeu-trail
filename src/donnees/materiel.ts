import type { Aliment, Chaussure, Objet } from '../simulation/types';
// Marques et modèles inventés. Notes de 0 à 100, poids en grammes, vie en km.
export const CHAUSSURES: Chaussure[] = [
  { id: 'placard', nom: 'Vieilles baskets', prix: 0, accroche: 20, amorti: 38, confort: 62, poids: 640, vie: 700, note: 'Elles ont connu la Coupe du monde 2018. Lisses, mais faites à ton pied.' },
  { id: 'chamois', nom: 'Chamois Light', prix: 105, accroche: 62, amorti: 38, confort: 55, poids: 460, vie: 450, note: 'Légères et précises. Elles pardonnent peu à des cuisses mal préparées.' },
  { id: 'marmotte', nom: 'Marmotte 3', prix: 95, accroche: 64, amorti: 66, confort: 74, poids: 590, vie: 700, note: 'Moyennes partout, mauvaises nulle part.' },
  { id: 'sanglier', nom: 'Sanglier Boue', prix: 100, accroche: 94, amorti: 46, confort: 54, poids: 580, vie: 500, note: 'Des crampons de tracteur. Royales sous la pluie, pénibles sur le goudron.' },
  { id: 'edredon', nom: 'Édredon Max', prix: 130, accroche: 48, amorti: 94, confort: 84, poids: 700, vie: 650, note: 'Un canapé. Les cuisses disent merci, les chevilles un peu moins.' },
];
/** `places` : ce que l'objet occupe dans le sac. 0 = porté sur soi. Gobelet et couverture obligatoires sont fournis avec l'inscription. */
export const OBJETS: Objet[] = [
  { id: 'casquette', utile: 'Contre le chaud', nom: 'Casquette', prix: 12, poids: 50, places: 0, note: 'Aide quand il fait chaud. Et donne de l’allure.' },
  { id: 'veste', utile: 'Contre la pluie et le vent', nom: 'Veste imperméable', prix: 60, poids: 190, places: 1, note: 'Inutile neuf fois sur dix. La dixième, elle sauve ta course.' },
  { id: 'batons', utile: 'Pour les murs', nom: 'Bâtons pliants', prix: 65, poids: 380, places: 1, note: 'Soulagent dans le très raide. Encombrent partout ailleurs.' },
  { id: 'gilet', utile: '3 places de plus', nom: 'Gilet de trail', prix: 75, poids: 120, places: 0, note: 'Remplace ta vieille ceinture : trois places de plus.' },
  { id: 'montre', utile: 'Tenir son allure', nom: 'Montre GPS', prix: 110, poids: 50, places: 0, note: 'Aide à tenir l’effort choisi, surtout au départ.' },
];
export const ALIMENTS: Aliment[] = [
  { id: 'compote', nom: 'Compote', prix: 2, glucides: 16, risque: 0.7, poids: 95, note: 'Passe tout seul, mais pèse.' },
  { id: 'gel', nom: 'Gel', prix: 3, glucides: 25, risque: 1.35, poids: 40, note: 'Rapide. Texture discutable.' },
  { id: 'barre', nom: 'Barre aux noix', prix: 3, glucides: 28, risque: 1.15, poids: 50, note: 'Nourrit bien, se mâche longtemps.' },
];
export const DEJEUNERS = [
  { id: 'habituel', court: 'Comme d’habitude', quand: '3 h avant', icone: 'tartine', nom: 'Le petit-déj habituel, 3 h avant', detail: 'Pain, confiture, banane.', stock: 1, ventre: 0, sommeil: 0 },
  { id: 'enorme', court: 'Brunch de champion', quand: '1 h avant', icone: 'brunch', nom: 'Brunch de champion, 1 h avant', detail: 'Au cas où. Porridge, œufs, brioche.', stock: 1.06, ventre: 34, sommeil: 0 },
  { id: 'rien', court: 'Un café et on y va', quand: 'Une demi-heure de lit gagnée', icone: 'cafe', nom: 'Un café et on y va', detail: 'Une demi-heure de lit gagnée.', stock: 0.62, ventre: 0, sommeil: 3 },
];
