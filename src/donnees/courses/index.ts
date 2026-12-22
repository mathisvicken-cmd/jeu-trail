import type { Course } from '../../simulation/types';
import { MELEZES } from './melezes';
export const COURSES: Record<string, Course> = { [MELEZES.id]: MELEZES };
export const CALENDRIER = [
  { id: 'melezes', nom: 'La Ronde des Mélèzes', detail: '10 km · printemps', ouvert: true },
  { id: 'aiguilles', nom: 'Le Tour des Aiguilles Pâles', detail: '40 km · été · demande de valider les Mélèzes', ouvert: false },
  { id: 'volcan', nom: 'La Grande Nuit du Volcan', detail: '100 km · automne · demande de valider les Aiguilles', ouvert: false },
];
