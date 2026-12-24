import type { Coureur, EtatPorte, Sac } from '../simulation/types';
import type { Allures } from '../rendu3d/coureur';
import { FIGURES } from '../rendu3d/traits';
import type { Equipement } from '../rendu3d/equipement';
/** Ce que le coureur porte à l'écran. Sans charger la 3D : seuls les types en viennent. */
const FEMME = { court: 'bob01', long: 'braid01', boucle: 'afro01', queue: 'ponytail01', casquette: 'ponytail01' } as const, HOMME = { court: 'short02', long: 'short04', boucle: 'afro01', queue: 'short02', casquette: 'short02' } as const;
const SEMELLES: Record<string, string> = { placard: '#a39c8f', chamois: '#e8543a', marmotte: '#2fa39a', sanglier: '#6b8f2f', edredon: '#e06a9c' };
export type Apparence = Pick<Coureur, 'tenue' | 'peau' | 'coiffure'> & { femme?: boolean; cheveux?: string; visage?: string; barbe?: boolean };
export function habiller(a: Apparence & { objets?: string[] }, sac?: Sac): Allures {
  const femme = !!a.femme, k = a.coiffure as keyof typeof FEMME;
  return { figure: { ...(FIGURES[a.visage ?? ''] ?? FIGURES.net), barbe: !femme && a.barbe ? 0.95 : 0 }, femme, peau: a.peau, tenue: a.tenue, short: '#22303a', gilet: !sac || a.objets?.includes('gilet') ? '#1f5560' : '', accent: '#f2b632', chaussures: SEMELLES[sac?.chaussures ?? ''] ?? '#f2b632', cheveux: a.cheveux ?? '#46301f', casquette: !!sac?.objets.includes('casquette'), coiffure: (femme ? FEMME[k] ?? 'ponytail01' : HOMME[k] ?? 'short02') };
}
/** Flasques, gels, bâtons, veste, montre : ce qui se voit sur lui. */
export const equipementDe = (objets: string[], s: Sac, e: EtatPorte = { eau: s.eau, aliments: s.aliments }, dossard: number | undefined = 137): Equipement => ({ eau: e.eau, plein: s.eau, aliments: e.aliments, batons: s.objets.includes('batons'), veste: s.objets.includes('veste') && !e.sansVeste, montre: s.objets.includes('montre'), gilet: objets.includes('gilet'), dossard });
