import { expect, it } from 'vitest';
import { FICHES } from '../src/rendu3d/essayeur';
import { cle, compter, enTexte, etat, type Avis } from '../src/atelier/avis';
const a = (x: Partial<Avis> = {}): Avis => ({ v: 'bon', note: '', n: 1, a: 1.2, ou: 'gilet, vu de face', ...x });
it('chaque geste a un nom et un identifiant à lui', () => { expect(new Set(FICHES.map(f => f.id)).size).toBe(FICHES.length); expect(new Set(FICHES.map(f => f.nom)).size).toBe(FICHES.length); });
it('un geste refait depuis l’avis redevient à revoir', () => { const f = FICHES.find(x => (x.n ?? 1) === 2)!; expect(etat(a({ n: 1 }), f)).toBe('revoir'); expect(etat(a({ n: 2 }), f)).toBe('bon'); expect(etat(undefined, f)).toBe('rien'); });
it('homme et femme se jugent séparément, et la liste copiée dit tout', () => {
  const avis = { [cle('course', false)]: a(), [cle('course', true)]: a({ v: 'rate', note: 'coude trop haut' }) }, c = compter(avis), t = enTexte(avis);
  expect(c).toEqual({ bons: 1, rates: 1, total: FICHES.length * 2 }); expect(t).toContain('- Courir (femme) [course], à 1,2 s, gilet, vu de face : coude trop haut'); expect(t).toContain('BONS\n- Courir (homme)'); expect(t.indexOf('RATÉS')).toBeLessThan(t.indexOf('BONS'));
});
