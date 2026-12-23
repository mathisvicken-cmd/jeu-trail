import type { Qualite } from '../rendu3d/scene';
/** Réglages d'affichage, gardés à part de la partie. `sans` : la course se joue sur la carte, sans 3D. */
export type Choix = Qualite | 'sans';
const CLE = 'encore-un-col:3d';
export const reglages: { q: Choix; femme?: boolean; ips: boolean; rythme: number; /** Volume général, de 0 à 1. */ son: number; /** Les personnages parlent. */ voix: boolean } = { q: 'normale', ips: false, rythme: 1, son: 0.8, voix: true, ...(() => { try { return JSON.parse(localStorage.getItem(CLE) ?? '{}'); } catch { return {}; } })() };
export const retenir = () => { try { localStorage.setItem(CLE, JSON.stringify(reglages)); } catch { /* stockage refusé : on garde le réglage le temps de la visite */ } };
export const QUALITES: { id: Choix; nom: string }[] = [{ id: 'legere', nom: 'Légère' }, { id: 'normale', nom: 'Normale' }, { id: 'belle', nom: 'Belle' }, { id: 'sans', nom: 'Sans 3D' }];
