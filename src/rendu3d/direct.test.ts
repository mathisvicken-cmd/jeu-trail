import { expect, test } from 'vitest';
import { MELEZES } from '../donnees/courses/melezes';
import { longueurTotale } from '../simulation/course';
import { ELAN, lieuDe } from './direct';
import { Parcours } from './parcours';
import { terrain, Zone } from './terrain';

const l = lieuDe(MELEZES), p = new Parcours(l.troncons, l.graine, l.boucle);
test('le parcours affiché est à taille réelle, avec le vrai dénivelé', () => {
  expect(l.arrivee! - ELAN).toBeCloseTo(longueurTotale(MELEZES), 3);
  let s = ELAN; for (const x of MELEZES.sections) { const f = s + x.longueur; expect(Math.abs((p.lire(p.h, f) - p.lire(p.h, s)) - x.denivele)).toBeLessThan(45); s = f; }
});
test('le sentier ne se recoupe pas : deux passages éloignés restent à bonne distance', () => {
  let mini = 1e9; for (let i = 0; i < p.n; i += 4) for (let j = i + 80; j < p.n; j += 4) mini = Math.min(mini, Math.hypot(p.x[i] - p.x[j], p.z[i] - p.z[j])); expect(mini).toBeGreaterThan(45);
});
test('une borne par kilomètre, un ravito, un départ et une arrivée au village', () => { expect(l.bornes.length).toBe(10); expect(l.ravitos.length).toBe(1); expect(p.lire(p.village, l.depart!)).toBeGreaterThan(0.95); expect(p.lire(p.village, l.arrivee!)).toBeGreaterThan(0.95); });
test('la boucle revient au village : départ et arrivée voisins, à la même altitude', () => {
  const f = p.n - 1; expect(Math.hypot(p.x[0] - p.x[f], p.z[0] - p.z[f])).toBeLessThan(130); expect(Math.abs(p.h[0] - p.h[f])).toBeLessThan(12); expect(Math.max(...p.h) - p.h[0]).toBeGreaterThan(450);
});
test('à taille réelle non plus, aucun trou : les carrés voisins ont les mêmes points sur leur bord commun', async () => {
  const q = Object.create(p) as Parcours; q.surface = null; await terrain(q, null as never, async () => {}, new Zone(q, 5000, 5260));
  // De part et d'autre de chaque ligne de découpe, la surface affichée doit se rejoindre.
  let pire = 0; const o = q.point(5130); for (let i = -40; i <= 40; i++) for (let k = 0; k < 160; k++) { const L = q.x0 + Math.round((o.x - q.x0) / 12) * 12 + i * 12, z = o.z - 480 + k * 6.03; pire = Math.max(pire, Math.abs(q.poser(L - 1e-3, z) - q.poser(L + 1e-3, z))); const M = q.z0 + Math.round((o.z - q.z0) / 12) * 12 + i * 12, x = o.x - 480 + k * 6.03; pire = Math.max(pire, Math.abs(q.poser(x, M - 1e-3) - q.poser(x, M + 1e-3))); }
  expect(pire).toBeLessThan(0.03);
});
