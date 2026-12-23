import { describe, expect, it } from 'vitest';
import { MoteurCourse, reponseParDefaut } from '../src/simulation/course';
import { classement, ecartRival } from '../src/simulation/rival';
import { creer, efforts, entree, EQUILIBRE, GRAINES, jouerPrepa, preparer, reflechi, RIEN, uni } from './outils';
import type { Decisions } from '../src/simulation/types';
const jouer = (k: ReturnType<typeof preparer>, dec: Decisions, tenu: number | null) => { const m = new MoteurCourse(entree(k)); while (!m.etat.fini && !m.etat.abandon) { m.avancer(60); const d = m.demande; if (!d) continue; m.repondre(reponseParDefaut(d, dec)); if (tenu !== null && (d.genre === 'creux' || (d.genre === 'section' && d.index))) m.tenir(d.genre === 'creux' ? d.cle : `section:${d.index}`, tenu); } return m; };
const SAGE = efforts('modere', 'soutenu', 'soutenu', 'soutenu', 'dur', 'bloc');
describe('le duel avec le 118', () => {
  const battus = (dec: Decisions, tenu: number | null, prep: (g: number) => ReturnType<typeof preparer>) => GRAINES.filter(g => ecartRival(jouer(prep(g), dec, tenu)) > 0).length, vraie = (g: number) => jouerPrepa(creer(g), 'pente', reflechi);
  it('bien courir et bien tenir suffit souvent ; mal gérer, jamais ou presque', () => {
    expect(battus(SAGE, 0.9, vraie)).toBeGreaterThan(12); expect(battus(SAGE, null, vraie)).toBeLessThan(16);
    expect(battus(uni('facile'), 0.9, vraie)).toBeLessThan(3); expect(battus(uni('bloc'), null, vraie)).toBeLessThan(5);
  });
  it('même mal préparé, on a sa chance : il court à notre niveau', () => { expect(battus(SAGE, 0.9, g => preparer(RIEN, g))).toBeGreaterThan(8); });
  it('tenir l’effort aide un peu, sans remplacer l’entraînement', () => {
    const t = (sem: string[], q: number) => GRAINES.reduce((a, g) => a + jouer(preparer(sem, g), SAGE, q).etat.t, 0) / GRAINES.length;
    expect(t(EQUILIBRE, 1)).toBeLessThan(t(EQUILIBRE, 0)); expect(t(RIEN, 1)).toBeGreaterThan(t(EQUILIBRE, 0));
  });
  it('une partie rechargée retrouve la même course', () => {
    const m = jouer(preparer(EQUILIBRE, 101), SAGE, 0.7), n = new MoteurCourse(entree(preparer(EQUILIBRE, 101))); n.rejouer(m.decisions);
    while (!n.etat.fini) { n.avancer(60); if (n.demande) n.repondre(reponseParDefaut(n.demande, m.decisions)); } expect(n.etat.t).toBeCloseTo(m.etat.t, 3); expect(n.etat.moral).toBeCloseTo(m.etat.moral, 3);
  });
  it('le classement est complet, dans l’ordre, avec une seule fois chacun', () => {
    for (const g of GRAINES) { const m = jouer(preparer(EQUILIBRE, g), SAGE, 0.5), l = classement(m, 'Test'); expect(l.length).toBe(m.e.course.peloton.taille); expect(l.filter(x => x.moi).length).toBe(1); expect(l.filter(x => x.lui).length).toBe(1); l.forEach((x, i) => { expect(x.place).toBe(i + 1); if (i) expect(x.temps).toBeGreaterThanOrEqual(l[i - 1].temps); }); expect(l.find(x => x.lui)!.place > l.find(x => x.moi)!.place).toBe(ecartRival(m) > 0); expect(l[0].temps).toBeGreaterThan(0); }
  });
});
