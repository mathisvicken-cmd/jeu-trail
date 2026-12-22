import { expect, test } from 'vitest';
import { MELEZES } from '../donnees/courses/melezes';
import { longueurTotale } from '../simulation/course';
import { ECHELLE, ELAN, lieuDe } from './direct';
import { Parcours } from './parcours';

const l = lieuDe(MELEZES), p = new Parcours(l.troncons, l.graine);
test('le parcours affiché fait un dixième de la course, avec les mêmes pentes', () => {
  expect(l.arrivee! - ELAN).toBeCloseTo(longueurTotale(MELEZES) / ECHELLE, 3);
  let s = ELAN; for (const x of MELEZES.sections) { const f = s + x.longueur / ECHELLE; expect(Math.abs((p.lire(p.h, f) - p.lire(p.h, s)) * ECHELLE - x.denivele)).toBeLessThan(45); s = f; }
});
test('le sentier ne se recoupe pas : deux passages éloignés restent à bonne distance', () => {
  let mini = 1e9; for (let i = 0; i < p.n; i += 4) for (let j = i + 80; j < p.n; j += 4) mini = Math.min(mini, Math.hypot(p.x[i] - p.x[j], p.z[i] - p.z[j])); expect(mini).toBeGreaterThan(45);
});
test('une borne par kilomètre, un ravito, un départ et une arrivée au village', () => { expect(l.bornes.length).toBe(10); expect(l.ravitos.length).toBe(1); expect(p.lire(p.village, l.depart!)).toBeGreaterThan(0.95); expect(p.lire(p.village, l.arrivee!)).toBeGreaterThan(0.95); });
