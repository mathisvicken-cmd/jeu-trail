import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { modele, textures } from './modeles';
import { AVANT, Essayeur, FICHES, NORMAL, type Fiche, type Reglages } from '../src/rendu3d/essayeur';
import { ecarts, lireBras } from '../src/rendu3d/articulations';

/**
 * Chaque geste est joué en entier, à 60 images par seconde, sans écran, et l'on mesure les bras à chaque image :
 * angles qu'un vrai corps peut prendre, vitesse des segments (un saut se voit tout de suite), bras hors du tronc, objet aux lèvres.
 */
const DT = 1 / 60, DEG = 180 / Math.PI;
interface Mesure { angles: Set<string>; bras: number; main: number; dedans: number; levres: number; bouche: number }
async function mesurer(F: Fiche, r: Partial<Reglages>, marge: number): Promise<Mesure> {
  const E = new Essayeur(await modele(r.femme ? 'female' : 'male'), textures, F, { ...NORMAL, ...r }), f = E.c.foulee, R = f.racine, m: Mesure = { angles: new Set(), bras: 0, main: 0, dedans: 0, levres: 0, bouche: 0 }, avant: Record<string, Vector3[]> = {};
  const p = (n: string) => R.worldToLocal(R.getObjectByName(n)!.getWorldPosition(new Vector3())), rep = (n: string) => ({ p: p(n), q: R.getObjectByName(n)!.getWorldQuaternion(new Quaternion()).premultiply(R.getWorldQuaternion(new Quaternion()).invert()) }), volume = f.volume!;
  while (E.t < E.duree) {
    E.pas(DT); if (E.t < 0) continue;
    for (const c of ['l', 'r'] as const) {
      for (const e of ecarts(lireBras(f, c), marge)) m.angles.add(`${c}.${e} à ${(E.t - AVANT).toFixed(2)} s`);
      const e = p('lowerarm_' + c), w = p('hand_' + c), s = [e.clone().sub(p('upperarm_' + c)).normalize(), w.clone().sub(e).normalize(), f.main(c).t], a = avant[c];
      if (a) { m.bras = Math.max(m.bras, (s[0].angleTo(a[0]) / DT) * DEG, (s[1].angleTo(a[1]) / DT) * DEG); m.main = Math.max(m.main, (s[2].angleTo(a[2]) / DT) * DEG); } avant[c] = s;
      for (const q of [e, e.clone().lerp(w, 0.55), w]) m.dedans = Math.max(m.dedans, volume.sortir(q, 0, c === 'l' ? 1 : -1, rep, 0).length());
    }
    const d = E.c.boutAuxLevres(); if (d !== null) { m.levres = Math.max(m.levres, d); m.bouche++; }
  }
  return m;
}
const VARIANTES: [string, Partial<Reglages>][] = [['ceinture', { gilet: false }], ['gilet', {}], ['veste', { veste: true }], ['bâtons', { batons: true }]];

for (const femme of [false, true]) describe(femme ? 'la coureuse' : 'le coureur', () => {
  for (const F of FICHES.filter(f => f.objet && !f.bras)) for (const [nom, v] of VARIANTES) it(`${F.nom} · ${nom}`, async () => {
    const m = await mesurer(F, { ...v, femme }, 3);
    expect([...m.angles], 'angles impossibles').toEqual([]); expect(m.bras, 'vitesse du bras, °/s').toBeLessThan(1100); expect(m.main, 'vitesse de la main, °/s').toBeLessThan(1200);
    expect(m.dedans, 'bras dans le corps, en m').toBeLessThan(0.075); expect(m.bouche, 'images où l’objet touche les lèvres').toBeGreaterThan(8); expect(m.levres, 'écart entre l’objet et les lèvres, en m').toBeLessThan(0.03);
  });
  it.each(FICHES.filter(f => !f.objet || f.bras).map(f => [f.nom, f] as const))('%s : aucun saut', async (_, F) => { const m = await mesurer(F, { femme }, 40); expect([...m.angles]).toEqual([]); expect(m.bras).toBeLessThan(1700); expect(m.main).toBeLessThan(1800); });
});

// Le bras ne part jamais du même endroit : parfois tendu loin derrière. Une seule graine laissait passer un coude qui se retourne.
describe('d’où que parte le bras', () => {
  it.each([['gourde-cote', 3], ['joie', 40]] as const)('%s', async (id, marge) => { const F = FICHES.find(f => f.id === id)!; for (const femme of [false, true]) for (const graine of [1, 3, 5, 12, 14, 18, 29, 41]) { const m = await mesurer(F, { femme, graine }, marge); expect([...m.angles], `graine ${graine}`).toEqual([]); expect(m.main, `graine ${graine}`).toBeLessThan(1800); } }, 40000);
});
