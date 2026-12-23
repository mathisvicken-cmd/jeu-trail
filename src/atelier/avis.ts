import { FICHES, type Fiche } from '../rendu3d/essayeur';
/** Ce que Mathis pense d'un geste. `n` : version du geste au moment de l'avis ; `a` : moment regardé ; `ou` : réglages. */
export interface Avis { v: 'bon' | 'rate'; note: string; n: number; a: number; ou: string }
export const cle = (id: string, femme: boolean) => `${id}|${femme ? 'f' : 'h'}`;
/** Un geste refait depuis l'avis redevient « à revoir » : seul un avis sur la version actuelle compte. */
export const etat = (a: Avis | undefined, f: Fiche): 'bon' | 'rate' | 'revoir' | 'rien' => (!a ? 'rien' : a.n !== (f.n ?? 1) ? 'revoir' : a.v);
export function compter(avis: Record<string, Avis>, l = FICHES) { let bons = 0, rates = 0; for (const f of l) for (const femme of [false, true]) { const e = etat(avis[cle(f.id, femme)], f); if (e === 'bon') bons++; if (e === 'rate') rates++; } return { bons, rates, total: l.length * 2 }; }
const s = (n: number) => (n > 1 ? 's' : ''); export const bilan = (c: { bons: number; rates: number; total: number }) => `${c.bons} bon${s(c.bons)}, ${c.rates} raté${s(c.rates)}, ${c.total - c.bons - c.rates} à voir`;
/** La liste à coller dans la conversation : d'abord ce qui est raté, puis ce qui est bon, puis ce qui reste à voir. */
export function enTexte(avis: Record<string, Avis>, l = FICHES): string {
  const tous = l.flatMap(f => [false, true].map(femme => ({ f, femme, a: avis[cle(f.id, femme)], e: etat(avis[cle(f.id, femme)], f) }))), nom = (x: (typeof tous)[number]) => `${x.f.nom} (${x.femme ? 'femme' : 'homme'})`, c = compter(avis, l);
  const rate = tous.filter(x => x.e === 'rate'), bon = tous.filter(x => x.e === 'bon'), revoir = tous.filter(x => x.e === 'revoir');
  return [`ATELIER DES GESTES : ${bilan(c)}`, rate.length && `\nRATÉS\n${rate.map(x => `- ${nom(x)} [${x.f.id}], à ${x.a!.a.toFixed(1).replace('.', ',')} s, ${x.a!.ou}${x.a!.note ? ` : ${x.a!.note.trim()}` : ''}`).join('\n')}`, bon.length && `\nBONS\n${bon.map(x => `- ${nom(x)}${x.a!.note ? ` : ${x.a!.note.trim()}` : ''}`).join('\n')}`, revoir.length && `\nREFAITS, À REVOIR\n${revoir.map(x => `- ${nom(x)}`).join('\n')}`].filter(Boolean).join('\n');
}
