import type { Qualite } from '../rendu3d/scene';
/** Réglages d'affichage, gardés à part de la partie. `sans` : la course se joue sur la carte, sans 3D. */
export type Choix = Qualite | 'sans';
const CLE = 'encore-un-col:3d';
export const reglages: { q: Choix; femme?: boolean; ips: boolean; rythme: number; /** Volume général, de 0 à 1. */ son: number; /** Les personnages parlent. */ voix: boolean; /** Musique aux moments forts. */ musique: boolean; /** Style de l'image. */ style: string; /** Efforts à tenir au clavier. */ tenir: boolean } = { q: 'normale', ips: false, rythme: 1, son: 0.8, voix: true, musique: true, style: 'gouache', tenir: true, ...(() => { try { return JSON.parse(localStorage.getItem(CLE) ?? '{}'); } catch { return {}; } })() };
export const retenir = () => { try { localStorage.setItem(CLE, JSON.stringify(reglages)); } catch { /* stockage refusé : on garde le réglage le temps de la visite */ } };
export const QUALITES: { id: Choix; nom: string }[] = [{ id: 'legere', nom: 'Légère' }, { id: 'normale', nom: 'Normale' }, { id: 'belle', nom: 'Belle' }, { id: 'sans', nom: 'Sans 3D' }];
/**
 * Le style de l'image. « gouache » : film d'aventure animé, matières peintes, ombres en aplats doux, contours à peine visibles.
 * « encre » : le même dessin, plus graphique, deux tons nets et un trait marqué. « actuel » : le rendu photographique d'avant.
 */
export type Style = 'gouache' | 'encre' | 'actuel';
export const STYLES: { id: Style; nom: string }[] = [{ id: 'gouache', nom: 'Peint' }, { id: 'encre', nom: 'Dessiné' }, { id: 'actuel', nom: 'Photo' }];
