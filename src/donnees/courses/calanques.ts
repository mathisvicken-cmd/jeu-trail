import type { Course } from '../../simulation/types';
export const CALANQUES: Course = {
  id: 'calanques', nom: 'Le Sentier des Douaniers', massif: 'Côte fictive du Sud',
  resume: '9,2 km, 370 m de montée. Du calcaire, des pins, et la mer qui fait semblant d’être loin.',
  altitudeDepart: 6,
  sections: [
    { nom: 'Le quai et les ruelles', paysage: 'village', longueur: 1200, denivele: 20, technicite: 0.05, solitude: 0, exposition: 0.5, texte: 'Des volets bleus, des mâts qui tintent. Un café te regarde passer avec tout son sucre.' },
    { nom: 'La pinède', paysage: 'foret', longueur: 1800, denivele: 110, technicite: 0.25, solitude: 0.35, exposition: 0.35, texte: 'Ça sent la résine chaude. Les cigales font un bruit d’imprimante.' },
    { nom: 'Les falaises blanches', paysage: 'crete', longueur: 2000, denivele: 90, technicite: 0.4, solitude: 0.6, exposition: 0.9, texte: 'À gauche, du calcaire. À droite, le bleu, tout en bas. Reste plutôt au milieu.', ravito: { nom: 'Ravito du sémaphore' } },
    { nom: 'L’escalier des contrebandiers', paysage: 'pierrier', longueur: 1000, denivele: -180, technicite: 0.7, solitude: 0.5, exposition: 0.6, texte: 'La pierre est polie par trois siècles de fuites nocturnes.' },
    { nom: 'La montée de la tour', paysage: 'pierrier', longueur: 1400, denivele: 150, technicite: 0.45, solitude: 0.7, exposition: 1, texte: 'Pas un arbre. La tour est là-haut, elle a de l’ombre, elle le sait.' },
    { nom: 'Le retour par les vignes', paysage: 'alpage', longueur: 1800, denivele: -190, technicite: 0.15, solitude: 0.2, exposition: 0.7, texte: 'Les rangs de vigne défilent. Au bout, le port, et un micro qui grésille.' },
  ],
  qualification: 66.5 * 60, barriere: 102 * 60,
  objectifs: [{ id: 'valider', nom: 'Valider la course' }, { id: 'temps', nom: 'Passer sous 1 h 01', secondes: 61 * 60 }, { id: 'place', nom: 'Finir dans les 60 premiers', place: 60 }],
  exigences: { endurance: 36, vitesse: 34, montee: 32, descente: 34, technique: 36, renfo: 32, allure: 28, mental: 34, climat: 34 },
  peloton: { taille: 260, median: 66.5 * 60, dispersion: 0.17 },
  climat: { tMin: 16, tMax: 31, pluie: 0.1 },
  inscription: 18, rencontres: true,
};
