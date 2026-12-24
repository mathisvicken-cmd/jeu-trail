import { describe, expect, it } from 'vitest';
import { BOUTONS } from '../src/affichage/boutonsTable';
import { SONS as BRUITS } from '../src/affichage/sonsTable';
import { DUREE, TOP } from '../src/affichage/voixTable';
import R from '../src/donnees/repliques.json';
import { COURSES } from '../src/donnees/courses';
import { EVENEMENTS, sectionsDe } from '../src/donnees/evenementsCourse';
import { ORIENTATIONS } from '../src/donnees/orientations';
import { ACTIONS, DECORS } from '../src/rendu3d/scenes';
import { orientationsProposees, partieLibre } from '../src/simulation/carriere';
import { courir } from '../src/simulation/course';
import type { Decisions } from '../src/simulation/types';
import { creer, efforts, entree, GRAINES, jouerPrepa, mediane } from './outils';

const SAGE = efforts('modere', 'soutenu', 'soutenu', 'soutenu', 'dur', 'dur', 'dur');
const fichiers = new Set([...Object.keys(import.meta.glob('../public/sons/*.mp3')), ...Object.keys(import.meta.glob('../public/voix/*.mp3')), ...Object.keys(import.meta.glob('../public/fonds/*.webp'))].map(f => f.slice(10))), sources = Object.values(import.meta.glob('../src/rendu3d/*.ts', { query: '?raw', import: 'default', eager: true })) as string[];
describe('quatre pays', () => {
  it.each(Object.values(COURSES).map(c => [c.nom, c] as const))('%s : boucle fermée, rencontres bien placées', (_, c) => {
    expect(c.sections.reduce((a, s) => a + s.denivele, 0)).toBe(0);
    for (const ev of Object.values(EVENEMENTS)) for (const i of sectionsDe(ev, c.id)) expect(i, ev.id).toBeLessThan(c.sections.length);
  });
  it('chaque pays a ses propres rencontres', () => {
    const vues = (id: string) => new Set(GRAINES.flatMap(g => { const k = partieLibre(id, { prenom: 'T', tenue: '#fff', peau: '#fff', coiffure: 'court', temperament: 'cogiteur', graine: g }); return courir(entree(k), SAGE).journal.filter(j => j.genre === 'evenement').map(j => j.cle); }));
    const l = Object.keys(COURSES).map(vues); l.forEach((a, i) => { const autres = new Set(l.filter((_, j) => j !== i).flatMap(x => [...x])); expect([...a].filter(x => !autres.has(x)).length).toBeGreaterThanOrEqual(6); });
  });
  it('en course libre, un coureur prêt passe souvent le temps demandé, mais pas toujours', () => {
    const passes = (id: string, d: Decisions) => GRAINES.filter(g => { const e = entree(partieLibre(id, { prenom: 'T', tenue: '#fff', peau: '#fff', coiffure: 'court', temperament: 'cogiteur', graine: g })); return courir(e, d).temps <= e.course.qualification; }).length;
    for (const id of Object.keys(COURSES)) { expect(passes(id, SAGE), id).toBeGreaterThan(7); expect(passes(id, SAGE), id).toBeLessThan(23); expect(passes(id, efforts(...Array(8).fill('facile'))), id).toBe(0); }
  });
  it('chaque rencontre a son décor, et chaque choix son action à l’écran', () => {
    for (const e of Object.values(EVENEMENTS)) { expect(DECORS[e.id], e.id).toBeDefined(); expect(Object.keys(ACTIONS[e.id] ?? {}).sort(), e.id).toEqual(e.choix.map(c => c.id).sort()); }
  });
});
describe('préparations variées', () => {
  it('cinq propositions différentes, qui changent d’une partie à l’autre', () => {
    const l = GRAINES.map(g => orientationsProposees({ graine: g, tentative: 1 }).map(o => o.id));
    for (const x of l) { expect(new Set(x).size).toBe(5); expect(x.some(i => ['vie', 'trajet', 'nocturne'].includes(i))).toBe(true); }
    expect(new Set(l.map(x => x.join())).size).toBeGreaterThan(15); expect(new Set(l.flat()).size).toBe(ORIENTATIONS.length);
  });
  it('les semaines racontent autre chose d’une carrière à l’autre', () => {
    const vies = GRAINES.map(g => jouerPrepa(creer(g), 'fond', l => l[g % l.length]).journal.filter(j => j.choix >= 0).map(j => j.carte)), communs = vies.slice(1).map((v, i) => v.filter(c => c !== 'chaussures' && c !== 'noe' && vies[i].includes(c)).length);
    expect(mediane(communs)).toBeLessThanOrEqual(2); expect(new Set(vies.flat()).size).toBeGreaterThan(24); // quatre décisions par préparation, dont deux rendez-vous fixes
  });
});
const SONS: Record<string, [number, number]> = { ...BRUITS, ...BOUTONS };
describe('sons et images', () => {
  it('chaque réplique a sa voix, et aucune voix ne traîne', () => {
    const l = Object.keys(R); for (const k of l) expect(fichiers.has(`voix/${k}.mp3`), k).toBe(true); expect([...fichiers].filter(f => f.startsWith('voix/')).length).toBe(l.length); for (const k of l.filter(x => x.startsWith('parti.'))) expect(TOP[k]).toBeGreaterThan(1); for (const k of l) expect(DUREE[k], k).toBeGreaterThan(0.3);
  });
  it('le coureur a une phrase pour chaque chose qu’il se dit, homme et femme, et plus d’un état', () => {
    const l = Object.keys(R), code = sources.join('\n'), mots = [...new Set([...['doux', 'moyen', 'fort', 'montee', 'descente', 'creux', 'creux2', 'remonte', 'fin', 'bien', 'mal', 'chute', 'soif'], ...[...code.matchAll(/\bmot: '([^']+)'/g)].map(m => m[1])])];
    for (const m of mots) for (const g of ['H', 'F']) expect(l.filter(k => k.startsWith(`moi.${m}.`) && k.endsWith(`.${g}`)).length, `${m} ${g}`).toBeGreaterThan(0);
    for (const m of ['doux', 'moyen', 'fort', 'montee', 'descente', 'fin']) for (const e of 'fpb') expect(l.some(k => k.startsWith(`moi.${m}.${e}`)), `${m} ${e}`).toBe(true);
    for (const k of l.filter(k => k.startsWith('moi.'))) expect(k).toMatch(/^moi\.[a-z0-9]+\.[fpb]\d?\.[HF]$/);
  });
  it('tous les sons cités existent, tous les fichiers sont là', () => {
    for (const n of Object.keys(SONS)) expect(fichiers.has(`sons/${n}.mp3`), n).toBe(true);
    const code = sources.join('\n'), alias = ['cloche', 'goeland', 'eau', 'pas', 'ruisseau'];
    for (const [, n] of code.matchAll(/\bson: '([^']+)'/g)) expect(SONS[n] !== undefined || alias.includes(n), n).toBe(true);
    for (const f of fichiers) if (f.startsWith('sons/')) expect(SONS[f.slice(5, -4)], f).toBeDefined();
    for (const id of Object.keys(COURSES)) expect(fichiers.has(`fonds/${id}.webp`)).toBe(true);
  });
});
