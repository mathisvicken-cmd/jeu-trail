import { expect, test } from 'vitest';
import { CARTES, moteurDe } from '../src/affichage/ouverture';
import repliques from '../src/donnees/repliques.json';
const moi = { tenue: '#e4572e', peau: '#dca37a', coiffure: 'court', cheveux: '#46301f' }, fonds = Object.keys(import.meta.glob('../public/fonds/*.webp')).map(f => f.split('/').pop());
test('ouverture A : une seule décision, dans le mur, et le 118 en est le sujet', () => {
  for (const femme of [false, true]) {
    const m = moteurDe({ ...moi, femme }); expect(m.demande).toBeNull(); expect(m.e.course.sections[m.etat.section].nom).toBe('Le mur du Bélier'); expect(m.prochaines().map(r => r.id)).toEqual(['rival']);
    while (!m.demande) m.avancer(0.01); expect(m.demande.cle).toBe('ev:rival'); m.repondre({ 'ev:rival': 'laisser' }); const d = m.etat.d; while (m.etat.d < d + 90) { m.avancer(0.01); expect(m.demande).toBeNull(); }
  }
});
test('ouvertures en cartes : chaque chemin mène à la création, avec des images et des voix qui existent', () => {
  for (const c of Object.values(CARTES)) { expect(fonds).toContain(`${c.pays}.webp`); if (c.voix) expect(repliques).toHaveProperty([c.voix]); expect(c.texte().join('')).not.toMatch(/undefined/); for (const b of c.boutons) expect(b.vers === '' || b.vers === 'noir' || b.vers in CARTES).toBe(true); }
  for (const depart of ['bureau', 'monte']) { let k = depart, n = 0; while (k && k !== 'noir') { k = CARTES[k].boutons[0].vers; expect(++n).toBeLessThan(8); } }
});
