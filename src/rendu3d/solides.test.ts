import { describe, expect, it } from 'vitest';
import R from '../donnees/repliques.json';
import { EVENEMENTS, REMEDES } from '../donnees/evenementsCourse';
import { CARTES } from '../donnees/cartesVie';
import { ecart, Solides, type Solide, type Trace } from './solides';

/** Un sentier tout droit, vers +Z ; d > 0 à gauche (+X). */
const droit: Trace = { point: (s, d = 0) => ({ x: d, z: s, cap: 0 }) }, moi = {};
/** Court 40 m dans un monde donné et rend le pire recouvrement, la distance faite et le plus grand écart latéral par image. */
function courir(l: Solide[], v = 3.2, bouger?: (t: number) => Solide[]) {
  const S = new Solides(); S.semer(l, []); let s = 0, d = 0, e = 0, pire = 0, saut = 0, t = 0; const dt = 1 / 30;
  for (; t < 30 && s < 40; t += dt) {
    if (bouger) S.mobiles = bouger(t); const q = S.voie(moi, droit, s, d, 0, v, 0.24), avant = d, w = Math.min(v, q.v); e = Math.max(-0.55 * v, Math.min(0.55 * v, e + (7 * (q.d - d) - 5 * e) * dt)); d += e * dt; s += w * dt;
    const p = S.pousser(moi, d, s, 0.22, 2.4 * dt); d = p.x; s = Math.max(s, p.z); saut = Math.max(saut, Math.abs(d - avant)); for (const o of S.autour(d, s, 2, moi)) pire = Math.max(pire, 0.2 + o.r - ecart(o, d, s).d);
  } return { pire, s, saut };
}
describe('rien ne passe au travers', () => {
  it('un arbre, un rocher, une table au milieu du chemin : on passe à côté, sans saut', () => {
    for (const o of [{ x: 0, z: 15, r: 0.3, h: 3 }, { x: 0.2, z: 15, r: 0.9, h: 1 }, { x: 0, z: 15, r: 0.05, h: 0.8, l: 0.9, L: 0.4, cap: 0.6 }]) { const r = courir([o]); expect(r.pire).toBeLessThan(0.05); expect(r.s).toBeGreaterThan(39); expect(r.saut).toBeLessThan(0.1); }
  });
  it('une forêt serrée ne bloque personne', () => {
    let g = 3; const al = () => (g = (g * 16807) % 2147483647) / 2147483647, l = Array.from({ length: 60 }, () => ({ x: (al() - 0.5) * 14, z: 5 + al() * 30, r: 0.22, h: 3 })); const r = courir(l); expect(r.pire).toBeLessThan(0.08); expect(r.s).toBeGreaterThan(39);
  });
  it('on double un coureur plus lent sans le toucher', () => { const r = courir([], 3.6, t => [{ x: 0, z: 8 + 2 * t, r: 0.24, h: 1.7, qui: {}, vx: 0, vz: 2 }]); expect(r.pire).toBeLessThan(0.05); expect(r.s).toBeGreaterThan(39); });
  it('ce qu’on enjambe ne nous pousse pas', () => { const S = new Solides(); S.semer([{ x: 0, z: 0, r: 0.3, h: 0.4 }], []); expect(S.pousser(moi, 0.1, 0, 0.22, 1, 0.5).touche).toBeNull(); expect(S.pousser(moi, 0.1, 0, 0.22, 1).touche).not.toBeNull(); });
  it('le pied se pose sur un caillou, pas dedans', () => { const S = new Solides(); S.semer([], [{ x: 1, z: 1, r: 0.2, y: 5 }]); expect(S.pierre(1, 1)).toBeCloseTo(5, 2); expect(S.pierre(1.5, 1)).toBeLessThan(-100); });
  it('un animal qui fonce droit tourne pour passer', () => { const S = new Solides(); S.semer([{ x: 0.2, z: 3, r: 0.4, h: 2 }], []); expect(S.contourner(moi, 0, 0, 0, 4, 0.25, 1).d).toBeLessThan(-0.05); });
});

describe('les voix', () => {
  const l = Object.entries(R as Record<string, { qui: string; texte: string }>);
  it('chaque réplique de rencontre ou de semaine correspond à quelque chose qui existe', () => {
    for (const [k] of l) { const [g, id, c, r] = k.split('.'); if (g === 'vie') expect(CARTES.some(x => x.id === id), k).toBe(true); if (g !== 'ev' || k === 'ev.tunnel.crierF') continue; expect(EVENEMENTS[id], k).toBeTruthy(); if (c !== '0') { const x = EVENEMENTS[id].choix.find(y => y.id === c); expect(x, k).toBeTruthy(); if (r) expect(x!.rate, k).toBeTruthy(); } }
  });
  it('elles sont courtes', () => { for (const [k, x] of l) expect(x.texte.length, k).toBeLessThan(150); });
});
it('jamais plus de cinq choix à la fois', () => { expect(REMEDES.length).toBeLessThanOrEqual(5); for (const e of Object.values(EVENEMENTS)) expect(e.choix.length, e.id).toBeLessThanOrEqual(5); for (const c of CARTES) expect(c.choix.length, c.id).toBeLessThanOrEqual(5); });
