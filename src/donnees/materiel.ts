import type { Aliment, Chaussure, Objet } from '../simulation/types';
// Marques et modèles inventés. Notes de 0 à 100, poids en grammes, vie en km.
export const CHAUSSURES: Chaussure[] = [
  { id: 'placard', nom: 'Vieilles baskets', prix: 0, accroche: 20, amorti: 38, confort: 62, poids: 640, vie: 700, note: 'Elles ont connu la Coupe du monde 2018. Lisses, mais faites à ton pied.' },
  { id: 'chamois', nom: 'Chamois Light', prix: 105, accroche: 62, amorti: 38, confort: 55, poids: 460, vie: 450, note: 'Légères et précises. Elles pardonnent peu à des cuisses mal préparées.' },
  { id: 'marmotte', nom: 'Marmotte 3', prix: 95, accroche: 64, amorti: 66, confort: 74, poids: 590, vie: 700, note: 'Moyennes partout, mauvaises nulle part.' },
  { id: 'sanglier', nom: 'Sanglier Boue', prix: 100, accroche: 94, amorti: 46, confort: 54, poids: 580, vie: 500, note: 'Des crampons de tracteur. Royales sous la pluie, pénibles sur le goudron.' },
  { id: 'edredon', nom: 'Édredon Max', prix: 130, accroche: 48, amorti: 94, confort: 84, poids: 700, vie: 650, note: 'Un canapé. Les cuisses disent merci, les chevilles un peu moins.' },
];
export const OBJETS: Objet[] = [
  { id: 'gobelet', nom: 'Gobelet pliant', prix: 5, poids: 30, note: 'Obligatoire : pas de vaisselle jetable au ravito.' },
  { id: 'couverture', nom: 'Couverture de survie', prix: 5, poids: 60, note: 'Obligatoire. On espère ne jamais l’ouvrir.' },
  { id: 'veste', nom: 'Veste imperméable', prix: 70, poids: 190, note: 'Inutile neuf fois sur dix. La dixième, elle sauve ta course.' },
  { id: 'batons', nom: 'Bâtons pliants', prix: 65, poids: 380, note: 'Soulagent dans le très raide. Encombrent partout ailleurs.' },
  { id: 'montre', nom: 'Montre GPS', prix: 110, poids: 50, note: 'Aide à tenir l’effort prévu, surtout au départ.' },
  { id: 'casquette', nom: 'Casquette', prix: 15, poids: 50, note: 'Aide quand il fait chaud. Et donne de l’allure.' },
];
export const ALIMENTS: Aliment[] = [
  { id: 'gel', nom: 'Gel', glucides: 25, risque: 1.35, poids: 40, note: 'Rapide. Texture discutable.' },
  { id: 'compote', nom: 'Compote', glucides: 16, risque: 0.7, poids: 95, note: 'Passe tout seul, mais pèse.' },
  { id: 'barre', nom: 'Barre aux noix', glucides: 28, risque: 1.15, poids: 50, note: 'Nourrit bien, se mâche longtemps.' },
];
export const DEJEUNERS = [
  { id: 'habituel', nom: 'Le petit-déj habituel, 3 h avant', detail: 'Pain, confiture, banane.', stock: 1, ventre: 0, sommeil: 0 },
  { id: 'enorme', nom: 'Brunch de champion, 1 h avant', detail: 'Au cas où. Porridge, œufs, brioche.', stock: 1.06, ventre: 34, sommeil: 0 },
  { id: 'rien', nom: 'Un café et on y va', detail: 'Une demi-heure de lit gagnée.', stock: 0.62, ventre: 0, sommeil: 3 },
];
