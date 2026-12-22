import type { Course } from '../../simulation/types';
import { BLANCHE } from './blanche';
import { CALANQUES } from './calanques';
import { MELEZES } from './melezes';
import { VOLCAN } from './volcan';
export const COURSES: Record<string, Course> = { [MELEZES.id]: MELEZES, [CALANQUES.id]: CALANQUES, [VOLCAN.id]: VOLCAN, [BLANCHE.id]: BLANCHE };
export const CALENDRIER = [
  { id: 'melezes', nom: 'La Ronde des Mélèzes', detail: '10 km · printemps', ouvert: true },
  { id: 'aiguilles', nom: 'Le Tour des Aiguilles Pâles', detail: '40 km · été · demande de valider les Mélèzes', ouvert: false },
  { id: 'nuit', nom: 'La Grande Nuit du Volcan', detail: '100 km · automne · demande de valider les Aiguilles', ouvert: false },
];
