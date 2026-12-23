import type { Ligne as Ligne118 } from '../simulation/rival';
import type { Bilan } from '../simulation/bilan';
import type { Carriere } from '../simulation/carriere';
import type { ResultatCourse } from '../simulation/course';
import type { Decisions } from '../simulation/types';
export interface Partie { carriere: Carriere; course: { t: number; decisions: Decisions } | null; fin: { resultat: ResultatCourse; bilan: Bilan; /** Secondes d'avance sur le 118. */ duel?: number | null; classement?: Ligne118[] } | null }
const CLE = 'encore-un-col:v2';
const valide = (p: unknown): p is Partie => { const c = (p as Partie | null)?.carriere; return !!c && c.version === 2 && !!c.coureur?.comp && !!c.depart && Array.isArray(c.journal); };
export function lire(): Partie | null {
  try { const p = JSON.parse(localStorage.getItem(CLE) ?? 'null'); return valide(p) ? p : null; } catch { return null; }
}
export function ecrire(p: Partie): boolean { try { localStorage.setItem(CLE, JSON.stringify(p)); return true; } catch { return false; } }
export function exporter(p: Partie): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(p)], { type: 'application/json' }));
  a.download = `encore-un-col-${p.carriere.coureur.prenom || 'partie'}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export async function importer(f: File): Promise<Partie | null> { try { const p = JSON.parse(await f.text()); return valide(p) ? p : null; } catch { return null; } }
