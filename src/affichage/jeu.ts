import type { Partie } from './sauvegarde';
import { ecrire, lire } from './sauvegarde';
/** État de l'écran. `partie` est la seule chose sauvegardée. */
export const jeu = {
  partie: lire() as Partie | null,
  ecran: 'menu' as 'menu' | 'creation' | 'jeu' | 'options' | 'credits',
  avis: '',
  dessiner: () => {},
};
/** À appeler après chaque changement : sauvegarde puis redessine. */
export function maj(): void {
  if (jeu.partie && !ecrire(jeu.partie)) jeu.avis = 'Sauvegarde impossible dans ce navigateur : exporte ta partie depuis les options.';
  jeu.dessiner();
}
export function aller(e: typeof jeu.ecran): void { jeu.ecran = e; jeu.avis = ''; jeu.dessiner(); window.scrollTo(0, 0); }
export const nb = (x: number, d = 0) => x.toFixed(d).replace('.', ',');
export const signe = (x: number, d = 1) => (Math.abs(x) < 0.05 ? '' : (x > 0 ? '+' : '−') + nb(Math.abs(x), d));
