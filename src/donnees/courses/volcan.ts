import type { Course } from '../../simulation/types';
export const VOLCAN: Course = {
  id: 'volcan', nom: 'La Coulée Noire', massif: 'Île volcanique inventée',
  resume: '10 km, 600 m de montée. On monte dans la cendre, on redescend dedans.',
  altitudeDepart: 20,
  sections: [
    { nom: 'La rue des tambours', paysage: 'village', longueur: 1200, denivele: 40, technicite: 0.05, solitude: 0, exposition: 0.5, texte: 'Des murs orange, des mangues, des tambours. Le volcan, au fond, a l’air de dormir. Il a l’air.' },
    { nom: 'La forêt de brouillard', paysage: 'foret', longueur: 2000, denivele: 260, technicite: 0.4, solitude: 0.45, exposition: 0.1, texte: 'Tout est vert, tout goutte. Les fougères sont plus grandes que toi et moins pressées.' },
    { nom: 'La pente de cendre', paysage: 'pierrier', longueur: 1400, denivele: 260, technicite: 0.55, solitude: 0.7, exposition: 0.8, texte: 'La forêt s’arrête d’un coup. Après, c’est noir, et ça glisse.', ravito: { nom: 'Ravito du refuge' } },
    { nom: 'Le bord du cratère', paysage: 'crete', longueur: 1400, denivele: 40, technicite: 0.35, solitude: 0.75, exposition: 1, texte: 'À gauche, l’océan. À droite, un trou qui fume. Au milieu, toi.' },
    { nom: 'La coulée', paysage: 'pierrier', longueur: 2200, denivele: -390, technicite: 0.7, solitude: 0.55, exposition: 0.7, texte: 'La lave a mis trois jours à descendre. Tu as prévu vingt minutes.' },
    { nom: 'La plage noire', paysage: 'alpage', longueur: 1800, denivele: -210, technicite: 0.2, solitude: 0.2, exposition: 0.8, texte: 'Les champs de canne, puis la mer. Les tambours sont toujours là. Ils n’ont pas ralenti, eux.' },
  ],
  qualification: 80.5 * 60, barriere: 118 * 60,
  objectifs: [{ id: 'valider', nom: 'Valider la course' }, { id: 'temps', nom: 'Passer sous 1 h 13', secondes: 73 * 60 }, { id: 'place', nom: 'Finir dans les 50 premiers', place: 50 }],
  exigences: { endurance: 38, vitesse: 32, montee: 40, descente: 38, technique: 38, renfo: 36, allure: 30, mental: 38 },
  peloton: { taille: 210, median: 83 * 60, dispersion: 0.17 },
  climat: { tMin: 14, tMax: 26, pluie: 0.3 },
  inscription: 20, rencontres: true,
};
