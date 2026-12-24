import type { Partie } from './sauvegarde';
import { ecrire, lire } from './sauvegarde';
/** État de l'écran. Seule la carrière est sauvegardée ; une course libre vit le temps de la jouer. */
export const jeu = {
  carriere: lire() as Partie | null,
  libre: null as Partie | null,
  get partie(): Partie | null { return this.libre ?? this.carriere; },
  set partie(p: Partie | null) { this.carriere = p; this.libre = null; },
  ecran: 'menu' as 'menu' | 'prologue' | 'ouverture' | 'creation' | 'libre' | 'jeu' | 'options' | 'credits',
  avis: '',
  dessiner: () => {},
};
export const garder = (): boolean => !!jeu.libre || !jeu.carriere || ecrire(jeu.carriere);
/** À appeler après chaque changement : sauvegarde puis redessine. */
export function maj(): void {
  if (!garder()) jeu.avis = 'Sauvegarde impossible dans ce navigateur : exporte ta partie depuis les options.';
  jeu.dessiner();
}
export function aller(e: typeof jeu.ecran): void { jeu.ecran = e; jeu.avis = ''; if (e === 'menu') jeu.libre = null; jeu.dessiner(); window.scrollTo(0, 0); }
export const nb = (x: number, d = 0) => x.toFixed(d).replace('.', ',');
export const signe = (x: number, d = 1) => (Math.abs(x) < 0.05 ? '' : (x > 0 ? '+' : '−') + nb(Math.abs(x), d));
