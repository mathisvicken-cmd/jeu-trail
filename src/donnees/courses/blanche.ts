import type { Course } from '../../simulation/types';
export const BLANCHE: Course = {
  id: 'blanche', nom: 'La Trace Blanche', massif: 'Haut plateau fictif, en janvier',
  resume: '8,6 km, 370 m de montée. De la neige dessus, de la neige dessous, un lac au milieu.',
  altitudeDepart: 1410,
  sections: [
    { nom: 'Le village sous la neige', paysage: 'village', longueur: 1000, denivele: 20, technicite: 0.15, solitude: 0, exposition: 0.4, texte: 'Le départ est donné par une cloche. Elle a gelé, elle fait « toc ».' },
    { nom: 'La piste damée', paysage: 'alpage', longueur: 1600, denivele: 160, technicite: 0.2, solitude: 0.3, exposition: 0.6, texte: 'Le velours de la dameuse. Il crisse sous le pied, il est très satisfait de lui.' },
    { nom: 'La forêt muette', paysage: 'foret', longueur: 1800, denivele: 130, technicite: 0.35, solitude: 0.6, exposition: 0.1, texte: 'Plus un bruit. La neige a tout avalé, sauf ton souffle.', ravito: { nom: 'Ravito de la cabane' } },
    { nom: 'Le lac gelé', paysage: 'alpage', longueur: 1200, denivele: 0, technicite: 0.4, solitude: 0.6, exposition: 0.8, texte: 'C’est plat. C’est blanc. C’est de l’eau, en fait.' },
    { nom: 'La crête soufflée', paysage: 'crete', longueur: 1200, denivele: 60, technicite: 0.45, solitude: 0.8, exposition: 1, texte: 'Le vent a sculpté des vagues. Tu montes à contre-courant.' },
    { nom: 'La grande glissade', paysage: 'foret', longueur: 1800, denivele: -370, technicite: 0.5, solitude: 0.4, exposition: 0.2, texte: 'Tout ce qui est monté redescend. Certains debout.' },
  ],
  qualification: 65.5 * 60, barriere: 100 * 60,
  objectifs: [{ id: 'valider', nom: 'Valider la course' }, { id: 'temps', nom: 'Passer sous l’heure', secondes: 60 * 60 }, { id: 'place', nom: 'Finir dans les 40 premiers', place: 40 }],
  exigences: { endurance: 36, vitesse: 32, montee: 34, descente: 34, technique: 36, renfo: 34, allure: 28, mental: 36, climat: 32 },
  peloton: { taille: 180, median: 65.5 * 60, dispersion: 0.17 },
  climat: { tMin: -8, tMax: 4, pluie: 0.35 },
  inscription: 18, rencontres: true,
};
