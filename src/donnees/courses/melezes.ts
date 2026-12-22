import type { Course } from '../../simulation/types';
export const MELEZES: Course = {
  id: 'melezes', nom: 'La Ronde des Mélèzes', massif: 'Vallée fictive des Alpes du Sud',
  resume: '10,4 km, 520 m de montée. Une boucle courte où tout le monde part trop vite.',
  altitudeDepart: 1240,
  sections: [
    { nom: 'La traversée du village', paysage: 'village', longueur: 1500, denivele: 30, technicite: 0.05, solitude: 0, exposition: 0.4, texte: 'Du goudron, des cloches, une fanfare qui joue faux. Tout le monde sprinte.' },
    { nom: 'La forêt qui grimpe', paysage: 'foret', longueur: 2100, denivele: 215, technicite: 0.3, solitude: 0.4, exposition: 0.1, texte: 'Le sentier se resserre entre les mélèzes. Ça monte sans jamais prévenir.' },
    { nom: 'Le mur du Bélier', paysage: 'pierrier', longueur: 1000, denivele: 215, technicite: 0.5, solitude: 0.8, exposition: 0.7, texte: 'Plus de 20 % dans les cailloux. Même les bons marchent.', ravito: { nom: 'Ravito de la bergerie' } },
    { nom: 'La crête des Vents', paysage: 'crete', longueur: 1700, denivele: 60, technicite: 0.35, solitude: 0.7, exposition: 1, texte: 'La vue est immense. Tu as à peu près deux secondes pour en profiter.' },
    { nom: 'La descente des racines', paysage: 'foret', longueur: 2500, denivele: -430, technicite: 0.65, solitude: 0.5, exposition: 0.1, texte: 'Racines, virages, encore des racines. Les cuisses freinent tout.' },
    { nom: 'Le retour par les prés', paysage: 'alpage', longueur: 1600, denivele: -90, technicite: 0.1, solitude: 0.15, exposition: 0.6, texte: 'On entend le micro du speaker. Il est plus loin qu’il n’en a l’air.' },
  ],
  qualification: 82 * 60, barriere: 115 * 60,
  objectifs: [
    { id: 'valider', nom: 'Valider la course' },
    { id: 'temps', nom: 'Passer sous 1 h 17', secondes: 77 * 60 },
    { id: 'place', nom: 'Finir dans les 80 premiers', place: 80 },
  ],
  exigences: { endurance: 36, vitesse: 32, montee: 36, descente: 34, technique: 30, renfo: 32, allure: 28, mental: 34 },
  peloton: { taille: 240, median: 81 * 60, dispersion: 0.17 },
  climat: { tMin: 7, tMax: 25, pluie: 0.35 },
  obligatoire: ['gobelet', 'couverture'], inscription: 18,
  evenements: ['enfants', 'rival', 'balise', 'vent', 'caillou', 'sprint'],
};
