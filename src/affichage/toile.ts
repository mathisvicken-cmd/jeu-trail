import type { Allures } from '../rendu3d/coureur';
import type { Equipement } from '../rendu3d/equipement';
import type { Chambre, Piece } from '../rendu3d/interieurs';
import type { Compagnon, Vestiaire, Vue } from '../rendu3d/vestiaire';
import { reglages } from './reglages';
/** Le fond de tous les écrans hors course : une image du pays, et le coureur en 3D dedans. */
export interface Tableau { pays: string; vue: Vue; miroir?: boolean; look: Allures | null; eq?: Equipement | null; /** Une pièce à la place de l'image du pays. */ lieu?: Piece | null; chambre?: Chambre | null; avec?: Compagnon | null }
let boite: HTMLElement, plan: HTMLElement, canvas: HTMLCanvasElement | null = null, v: Vestiaire | null = null, charge: Promise<void> | null = null, voulu: Tableau | null = null, pays = '', rate = false;
export function installer(): void {
  boite = document.getElementById('decor')!; plan = document.createElement('div'); plan.className = 'plan'; boite.append(plan);
  let glisse = false, x = 0, x0 = 0; addEventListener('pointerdown', e => { if (v?.pret && !(e.target as Element).closest('button, input, .panneau, .bib, label, summary')) { glisse = true; x = x0 = e.clientX; } }); addEventListener('pointerup', e => { if (glisse && Math.abs(e.clientX - x0) < 5) { const id = v?.viser(e.clientX, e.clientY); if (id) surObjet(id); } glisse = false; });
  addEventListener('pointermove', e => { const u = e.clientX / innerWidth - 0.5, w = e.clientY / innerHeight - 0.5; if (glisse) { v?.tourner(e.clientX - x); x = e.clientX; } v?.regarder((u + 0.25) * 1.3); const libre = !(e.target as Element).closest('button, input, .panneau, .bib, label, summary'); document.documentElement.style.cursor = !glisse && libre && voulu?.chambre?.lit && v?.viser(e.clientX, e.clientY) ? 'pointer' : ''; if (voulu) { plan.style.setProperty('--px', `${(-u * 14).toFixed(1)}px`); plan.style.setProperty('--py', `${(-w * 8).toFixed(1)}px`); } });
}
function image(p: string, miroir: boolean) {
  const cle = p + miroir; if (cle === pays) return; pays = cle; const i = new Image(); i.alt = ''; i.className = miroir ? 'fond miroir' : 'fond'; i.src = `${import.meta.env.BASE_URL}fonds/${p}.webp`;
  i.decode().catch(() => {}).then(() => { if (cle !== pays) return; const vieux = [...plan.querySelectorAll('.fond')]; plan.prepend(i); if (vieux.length) plan.prepend(...vieux); requestAnimationFrame(() => requestAnimationFrame(() => i.classList.add('la'))); setTimeout(() => vieux.forEach(o => o.remove()), 1100); });
}
export function montrer(t: Tableau | null): void {
  voulu = t; boite.classList.toggle('cache', !t); if (!t) { fermer(); return; } image(t.pays, !!t.miroir); boite.dataset.vue = t.vue; if (rate || reglages.q === 'sans' || !t.look) { if (canvas) canvas.classList.remove('la'); return; }
  if (!v) { charge ??= import('../rendu3d/vestiaire').then(({ Vestiaire }) => { charge = null; if (!voulu || v) return; canvas = document.createElement('canvas'); canvas.className = 'heros'; plan.append(canvas); const c = canvas; v = new Vestiaire(c, () => c.classList.add('la')); v.bouche = () => levres(); appliquer(); }).catch(e => { console.error(e); rate = true; charge = null; }); return; }
  appliquer();
}
function appliquer() { const t = voulu; if (!t || !v || !t.look) return; canvas?.classList.toggle('la', v.pret); v.entrer(t.lieu ?? null, t.chambre ?? null); void v.accompagner(t.avec ?? null).catch(console.error); v.eclairer(t.pays, !!t.miroir); v.cadrer(t.vue); plan.style.setProperty('--zoom', v.zoom.toFixed(3)); void v.habiller(t.look, t.eq ?? null).catch(e => { console.error(e); rate = true; canvas?.classList.remove('la'); }); }
function fermer() { v?.fermer(); v = null; canvas?.remove(); canvas = null; }
/** Un clic sur un objet posé dans la pièce. */ let surObjet: (id: string) => void = () => {}; export const cliquer = (f: (id: string) => void): void => { surObjet = f; };
/** Fait remuer les lèvres de celui qu'on voit. */
let levres: () => number = () => 0; export const parlant = (f: () => number): void => { levres = f; };
export const gestuelle = (nom: Parameters<Vestiaire['jouer']>[0], duree?: number): void => v?.jouer(nom, duree);
