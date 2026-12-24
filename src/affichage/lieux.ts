import type { Carriere } from '../simulation/carriere';
import type { Allures } from '../rendu3d/coureur';
import type { Chambre, Piece } from '../rendu3d/interieurs';
import type { Compagnon } from '../rendu3d/vestiaire';
import { OBJETS } from '../donnees/materiel';

/** Où se passe chaque moment de la préparation, et qui s'y trouve. Sans pièce : dehors, sur le sentier. */
const ville = { gilet: '', accent: '#e9e7e1', casquette: false, chaussettes: '#2b3238' } as const;
const GENS: Record<string, Allures> = {
  ines: { ...ville, femme: true, figure: { traits: [-0.55, -0.4, -0.3, 0.7] }, peau: '#dba27c', cheveux: '#2a1c14', coiffure: 'braid01', tenue: '#d6508b', short: '#2f3a4c', pantalon: '#2f3a4c', chaussures: '#e8e2d4' },
  noe: { ...ville, femme: false, figure: { traits: [0.55, 0.3, 0.6, -0.9], barbe: 0.35 }, peau: '#d9a07a', cheveux: '#3a261a', coiffure: 'short02', tenue: '#41627a', manches: '#41627a', short: '#4d4a42', pantalon: '#4d4a42', chaussures: '#5a4a3a' },
  bruno: { ...ville, femme: false, figure: { traits: [0.2, 0.7, -0.7, 1], barbe: 0.8 }, peau: '#e2ab86', cheveux: '#5a4634', coiffure: 'short02', tenue: '#8fa9c4', manches: '#8fa9c4', short: '#3a3f4a', pantalon: '#3a3f4a', chaussures: '#4a3a2e' },
  cheffe: { ...ville, femme: true, figure: { traits: [0.5, 0.2, 0.6, -0.6] }, peau: '#8d5a3b', cheveux: '#1d1713', coiffure: 'bob01', tenue: '#e9e2d2', manches: '#e9e2d2', short: '#2b3238', pantalon: '#2b3238', chaussures: '#20262c' },
  karim: { ...ville, femme: false, figure: { traits: [0.6, 0.4, 0.1, -0.3], barbe: 0.6 }, peau: '#b57f56', cheveux: '#1d1713', coiffure: 'short04', tenue: '#2f6f6a', short: '#20262c', gilet: '#4a4f55', chaussures: '#e8543a' },
  odile: { ...ville, femme: true, figure: { traits: [0.4, -0.3, 0.4, -0.7] }, peau: '#e2ab86', cheveux: '#c9c5bd', coiffure: 'ponytail01', tenue: '#8a4f7d', short: '#4b5a3a', gilet: '#d8d2c2', chaussures: '#3aa29a' },
};
const QUI: Record<string, keyof typeof GENS> = { anniversaire: 'ines', discussion: 'ines', rameur: 'ines', yoga: 'ines', serie: 'ines', noe: 'noe', bruno: 'bruno', bruno2: 'bruno', lambert: 'cheffe', lambert2: 'cheffe', recadrage: 'cheffe', karim: 'karim', stage: 'karim', froid: 'karim', vis: 'karim', odile: 'odile', montagne: 'odile' };
const BUREAU = new Set(['lambert', 'lambert2', 'bruno', 'bruno2', 'recadrage', 'trajet1']), CHAMBRE = new Set(['anniversaire', 'discussion', 'rameur', 'yoga', 'serie', 'genou', 'insomnie', 'grippe', 'pluie', 'solitude', 'fatigue', 'gel', 'nuit1', 'appli', 'colis', 'photo', 'vieuxplan', 'coupure', 'demenagement', 'horde']);

const murs = (k: Carriere): Pick<Chambre, 'dossards' | 'medaille'> => ({ dossards: k.historique.map(() => 137), medaille: k.historique.some(h => h.valide) });
export function lieuDe(k: Carriere): { lieu: Piece | null; chambre: Chambre | null; avec: Compagnon | null } {
  if (k.libre && k.phase !== 'materiel') return { lieu: null, chambre: null, avec: null };
  if (k.phase === 'materiel') return { lieu: 'chambre', avec: null, chambre: { ...murs(k), lit: OBJETS.map(o => ({ id: o.id, prix: k.coureur.objets.includes(o.id) ? 0 : o.prix, pris: k.coureur.objets.includes(o.id) && (o.id === 'gilet' || k.sac.objets.includes(o.id)) })) } };
  if (k.phase === 'orientation') return { lieu: 'chambre', avec: null, chambre: { ...murs(k), lit: null } };
  const id = k.phase === 'compte-rendu' ? k.vus.at(-1) ?? '' : k.carte ?? '', lieu: Piece | null = id === 'noe' ? 'noe' : BUREAU.has(id) ? 'bureau' : CHAMBRE.has(id) ? 'chambre' : null, qui = QUI[id];
  return { lieu, chambre: lieu === 'chambre' ? { ...murs(k), lit: null } : null, avec: qui ? { look: GENS[qui], assis: id === 'noe' } : null };
}
/** Entre quatre murs, on n'est pas en tenue de course : un jean, le haut à sa couleur, ni dossard ni ceinture. */
export const chezSoi = (k: Carriere, look: Allures): Allures => (k.phase !== 'orientation' && lieuDe(k).lieu ? { ...look, gilet: '', casquette: false, pantalon: '#3d4a5c', short: '#3d4a5c', chaussures: '#e8e2d4' } : look);
