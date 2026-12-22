/** Hasard reproductible : même graine et même clé donnent toujours le même tirage.
 *  Chaque aléa a sa propre clé, donc changer une décision ne décale pas les autres aléas. */
export function tirage(graine: number, cle: string): number {
  let h = (2166136261 ^ graine) >>> 0;
  for (let i = 0; i < cle.length; i++) h = Math.imul(h ^ cle.charCodeAt(i), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const entre = (graine: number, cle: string, a: number, b: number) => a + (b - a) * tirage(graine, cle);
/** Tirage en cloche, moyenne 0, écart-type 1. */
export function cloche(graine: number, cle: string): number {
  const u = Math.max(1e-9, tirage(graine, cle + '#u'));
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * tirage(graine, cle + '#v'));
}
export const choisir = <T>(graine: number, cle: string, liste: readonly T[]): T => liste[Math.floor(tirage(graine, cle) * liste.length)];
export const borner = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
