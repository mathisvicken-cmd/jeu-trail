import { expect, test } from 'vitest';
import { Parcours } from './parcours';
import { KILOMETRE } from './scene';
const p = new Parcours(KILOMETRE);
test('le sentier est continu, praticable, et suit les pentes demandées', () => {
  let s0 = 0;
  for (const t of KILOMETRE) { const pente = (p.lire(p.h, s0 + t.longueur - 25) - p.lire(p.h, s0 + 25)) / (t.longueur - 50); expect(Math.abs(pente - t.pente)).toBeLessThan(0.045); s0 += t.longueur; }
  let av = p.sol(p.point(0).x, p.point(0).z); for (let s = 0.1; s < p.longueur - 1; s += 0.1) { const q = p.point(s), y = p.sol(q.x, q.z); expect(Math.abs(y - av)).toBeLessThan(0.09); av = y; }
});
test('le sol n’a pas de marche en travers du sentier, et aucun arbre n’y pousse', () => {
  for (let s = 5; s < p.longueur - 5; s += 7) for (let d = -30; d < 30; d += 0.5) { const a = p.point(s, d), b = p.point(s, d + 0.1); expect(Math.abs(p.sol(a.x, a.z) - p.sol(b.x, b.z))).toBeLessThan(0.45); }
  for (let s = 5; s < p.longueur - 5; s += 3) { const q = p.point(s, 0.8); expect(p.densite(q.x, q.z)).toBeLessThan(0.05); }
});
test('la position sur le sentier se retrouve depuis un point du terrain', () => {
  for (let s = 10; s < p.longueur - 10; s += 13) { const q = p.point(s, 1.5), r = p.proche(q.x, q.z); expect(Math.abs(r.s - s)).toBeLessThan(1); expect(Math.abs(r.d - 1.5)).toBeLessThan(0.2); }
});
