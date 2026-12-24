import { describe, expect, it } from 'vitest';
import { courir, MoteurCourse, reponseParDefaut } from '../src/simulation/course';
import { analyser } from '../src/simulation/bilan';
import { coutCourse, coutMarche } from '../src/simulation/physio';
import { choisirCarte, choisirOrientation, encaisserCourse, estValidee, repartir, rejouerPrepa, suite, vivre } from '../src/simulation/carriere';
import { vivreSemaine } from '../src/simulation/entrainement';
import { CARTES } from '../src/donnees/cartesVie';
import { ORIENTATIONS } from '../src/donnees/orientations';
import { ACTIVITE } from '../src/donnees/entrainement';
import { MELEZES } from '../src/donnees/courses/melezes';
import { EVENEMENTS } from '../src/donnees/evenementsCourse';
import type { Decisions, TemperamentId } from '../src/simulation/types';
import { creer, jouerPrepa, reflechi, efforts, entraine, entree, EQUILIBRE, GRAINES, LONGUE, mediane, moyenne, preparer, RIEN, TYPE, uni } from './outils';

const SAGE = efforts('modere', 'soutenu', 'soutenu', 'soutenu', 'dur', 'bloc');
const temps = (sem: string[], d: Decisions, o = {}) => GRAINES.map(g => courir(entree(preparer(sem, g, o)), d).temps);

describe('physique', () => {
  it('reproduit les coûts mesurés par Minetti (2002)', () => {
    expect(coutCourse(0)).toBeCloseTo(3.6); expect(coutMarche(0)).toBeCloseTo(2.5);
    expect(coutCourse(-0.2)).toBeCloseTo(1.73, 0); // minimum mesuré en course
    expect(coutCourse(-0.4)).toBeGreaterThan(coutCourse(-0.2));
    expect(coutMarche(0.25)).toBeLessThan(coutCourse(0.25));
  });
  it('même graine, mêmes décisions : même course', () => {
    const a = entree(preparer(EQUILIBRE, 5)), b = entree(preparer(EQUILIBRE, 5));
    expect(courir(a, SAGE)).toEqual(courir(b, SAGE));
  });
  it('avancer par petits pas (écran) ou d’un trait (tests) donne le même temps', () => {
    const e = entree(preparer(EQUILIBRE, 9)), m = new MoteurCourse(e);
    while (!m.etat.fini && !m.etat.abandon) { m.avancer(7); if (m.demande) m.repondre(reponseParDefaut(m.demande, SAGE)); }
    expect(m.etat.t).toBe(courir(e, SAGE).temps);
  });
});

describe('la préparation compte', () => {
  it('huit semaines équilibrées valent plusieurs minutes', () => {
    for (const passe of ['foot', 'rando', 'bureau']) expect(moyenne(temps(RIEN, SAGE, { passe })) - moyenne(temps(EQUILIBRE, SAGE, { passe }))).toBeGreaterThan(300);
  });
  it('sans entraînement la course n’est pas validée, avec une bonne préparation elle le devient souvent', () => {
    const part = (l: number[]) => l.filter(t => t <= MELEZES.qualification).length / l.length;
    expect(part(temps(RIEN, SAGE))).toBe(0);
const essais = (f: (l: number[], c: string) => number) => part(Array.from({ length: 150 }, (_, g) => courir(entree(jouerPrepa(creer(g * 77 + 5, { passe: 'rando' }), 'pente', f)), SAGE).temps));
    const bien = essais(reflechi), mal = essais((l, c) => l.filter(x => x !== reflechi(l, c)).at(-1) ?? l[0]);
    expect(bien).toBeGreaterThan(0.5); expect(mal).toBeLessThan(bien - 0.2);
  });
  it('trop charger blesse plus souvent', () => {
    const b = (s: string[]) => Array.from({ length: 120 }, (_, i) => preparer(s, 3000 + i * 13)).filter(k => k.coureur.blessure).length;
    expect(b(Array(8).fill('grosse'))).toBeGreaterThan(b(EQUILIBRE) * 1.5);
  });
  it('la progression ralentit près de 100', () => {
    const gain = (niveau: number) => { const k = preparer([], 1); k.coureur.comp.endurance = niveau; vivreSemaine(k.coureur, { jours: TYPE.equilibree, chaussures: 'placard', aliment: 'compote' }, 1, 'x'); return k.coureur.comp.endurance - niveau; };
    expect(gain(20)).toBeGreaterThan(1.5); expect(gain(90)).toBeLessThan(0.3);
  });
});

describe('la gestion compte', () => {
  it('un départ trop rapide se paie', () => {
    expect(moyenne(temps(EQUILIBRE, efforts('bloc', 'bloc', 'dur', 'soutenu', 'soutenu', 'soutenu')))).toBeGreaterThan(moyenne(temps(EQUILIBRE, SAGE)) + 90);
  });
  it('trop prudent fait aussi perdre du temps', () => {
    expect(moyenne(temps(EQUILIBRE, uni('facile')))).toBeGreaterThan(moyenne(temps(EQUILIBRE, SAGE)) + 240);
  });
  it('sur 40 km, qui ne mange pas s’effondre, qui mange et reste prudent finit', () => {
    const nourri: Decisions = { ...uni('modere', 10), 'ravito:*': 'pause' }, aJeun: Decisions = { ...uni('modere', 10), 'ravito:*': 'traverser' };
    for (let i = 0; i < 10; i++) nourri[`manger:${i}`] = i % 2 ? 'gel' : 'barre';
    const res = GRAINES.slice(0, 10).map(g => {
      const k = preparer([], g), base = { coureur: entraine(k.coureur), course: LONGUE, meteo: { temperature: 14, pluie: false, vent: 10 }, sac: { chaussures: 'placard', objets: [], eau: 1000, aliments: { gel: 6, barre: 6 } } };
      return [courir(entree(k, base), nourri), courir(entree(k, base), aJeun)];
    });
    expect(res.every(([n]) => n.fini)).toBe(true);
    expect(res.every(([, a]) => Math.min(...a.trace.map(x => x.sucre)) < 0.35)).toBe(true);
    expect(moyenne(res.map(([n, a]) => a.temps - n.temps))).toBeGreaterThan(600);
  });
  it('aucune allure unique n’est la meilleure pour tous les coureurs', () => {
    const profils: [string[], object][] = [[RIEN, { passe: 'bureau' }], [EQUILIBRE, { passe: 'foot' }], [EQUILIBRE, { passe: 'rando' }]];
    const plans = [uni('modere'), uni('soutenu'), SAGE, uni('dur')];
    const meilleurs = profils.map(([s, o]) => { const t = plans.map(p => mediane(temps(s, p, o))); return t.indexOf(Math.min(...t)); });
    expect(new Set(meilleurs).size).toBeGreaterThan(1);
  });
  it('aucune chaussure n’est la meilleure sur tous les terrains et toutes les météos', () => {
    const k = preparer(EQUILIBRE, 3), ids = ['placard', 'chamois', 'marmotte', 'sanglier', 'edredon'];
    k.coureur.chaussures = Object.fromEntries(ids.map(i => [i, 60]));
    const cas = [
      { meteo: { temperature: 14, pluie: false, vent: 10 } },
      { meteo: { temperature: 10, pluie: true, vent: 20 } },
      { meteo: { temperature: 14, pluie: false, vent: 10 }, course: { ...LONGUE, sections: LONGUE.sections.map(s => ({ ...s, technicite: 0.08, denivele: s.denivele * 1.4 })) } },
    ].map(x => { const t = ids.map(i => mediane(GRAINES.map(graine => courir(entree(k, { ...x, graine, sac: { ...k.sac, chaussures: i } }), uni('modere', 10)).temps))); return ids[t.indexOf(Math.min(...t))]; });
    expect(new Set(cas).size).toBeGreaterThan(1);
  });
});

describe('pas de recette gagnante sur la Ronde des Mélèzes', () => {
  const t = (niveau: number, style: string) => moyenne(GRAINES.map(g => { const k = preparer(EQUILIBRE, g); k.coureur.comp.technique = k.coureur.comp.descente = niveau; return courir(entree(k), { ...SAGE, 'style:4': style }).temps; }));
  it('attaquer la descente coûte à un débutant et paie pour un bon descendeur', () => {
    expect(t(18, 'attaquer')).toBeGreaterThan(t(18, 'normal'));
    expect(t(75, 'attaquer')).toBeLessThan(t(75, 'normal'));
  });
  it('la meilleure chaussure change avec la pluie', () => {
    const top = (pluie: boolean) => { const l = ['chamois', 'marmotte', 'sanglier', 'edredon'].map(id => [id, moyenne(GRAINES.map(g => { const k = preparer(EQUILIBRE, g); k.coureur.chaussures[id] = 80; return courir(entree(k, { meteo: { temperature: 12, pluie, vent: 20 }, sac: { ...k.sac, chaussures: id } }), SAGE).temps; }))] as const); return l.reduce((x, y) => (y[1] < x[1] ? y : x))[0]; };
    expect(top(true)).toBe('sanglier'); expect(top(false)).not.toBe('sanglier');
  });
});

describe('le corps fixe le plafond, la tête décide de ce qu’on en tire', () => {
  const avecMental = (sem: string[], mental: number, temperament: TemperamentId = 'solaire', remede = 'decouper') => moyenne(GRAINES.map(g => {
    const k = preparer(sem, g, { temperament }); k.coureur.comp.mental = mental;
    return courir(entree(k), { ...SAGE, 'creux:*': remede }).temps;
  }));
  it('à corps égal, bonne ou mauvaise gestion mentale : 2 à 5 % sur 10 km', () => {
    const ecart = avecMental(EQUILIBRE, 15, 'solaire', 'aucun') / avecMental(EQUILIBRE, 85, 'solaire', 'parler') - 1;
    expect(ecart).toBeGreaterThan(0.02); expect(ecart).toBeLessThan(0.05);
  });
  it('un mental de 100 ne remplace pas l’entraînement', () => {
    expect(avecMental(RIEN, 100)).toBeGreaterThan(avecMental(EQUILIBRE, 25) + 120);
  });
  it('les tempéraments n’ont pas les mêmes creux', () => {
    const cause = (t: TemperamentId) => { const n: Record<string, number> = {}; for (const g of GRAINES) for (const c of courir(entree(preparer(EQUILIBRE, g, { temperament: t })), SAGE).etat.creuxPasses) n[c.cause] = (n[c.cause] ?? 0) + 1; return n; };
    expect(cause('solaire').solitude ?? 0).toBeGreaterThan(5);
    expect(cause('solitaire').solitude ?? 0).toBe(0);
    expect(cause('fonceur').montee ?? 0).toBeLessThan(cause('solitaire').montee ?? 0);
  });
});

describe('préparation par choix', () => {
  const premier = (l: number[]) => l[0], dernier = (l: number[]) => l.at(-1)!;
  it('les choix de vie changent le temps de course, à orientation égale', () => {
    const ecarts = GRAINES.map(g => Math.abs(courir(entree(jouerPrepa(creer(g), 'pente', premier)), SAGE).temps - courir(entree(jouerPrepa(creer(g), 'pente', dernier)), SAGE).temps));
    expect(mediane(ecarts)).toBeGreaterThan(40);
  });
  it('aucune orientation ne domine pour tous les passés', () => {
    const meilleure = (passe: string) => { const t = ORIENTATIONS.map(o => moyenne(GRAINES.map(g => courir(entree(jouerPrepa(creer(g, { passe }), o.id, l => l[g % l.length])), SAGE).temps))); return ORIENTATIONS[t.indexOf(Math.min(...t))].id; };
    expect(new Set(['foot', 'rando'].map(meilleure)).size).toBe(2);
  });
  it('toujours au moins un choix payable, même sans argent ni congé', () => {
    for (const c of CARTES) expect(c.choix.some(x => !x.cout), c.id).toBe(true);
  });
  it('toutes les suites et activités citées existent', () => {
    for (const c of CARTES) for (const x of c.choix) for (const e of [x.effet, x.rate?.effet]) if (e?.suite) expect(CARTES.some(y => y.id === e.suite!.id)).toBe(true);
    for (const o of ORIENTATIONS) for (const j of [...o.normale, ...o.forte]) expect(ACTIVITE[j]).toBeDefined();
  });
  it('rejouer la préparation à l’identique redonne exactement le même coureur', () => {
    const k = jouerPrepa(creer(77), 'tout', l => l[1] ?? l[0]);
    expect(rejouerPrepa(k.depart, 'tout', k.journal, null)).toEqual(k.coureur);
  });
});

describe('carrière et bilan', () => {
  it('une sauvegarde d’avant les blocs de deux semaines va au bout, où qu’elle ait été laissée', () => {
    for (const deja of [0, 1, 2, 3, 5, 7]) {
      const k = creer(200 + deja); choisirOrientation(k, 'fond');
      for (let i = 0; i < deja; i++) { if (i === 1) k.carte = 'chaussures'; const x = CARTES.find(c => c.id === k.carte)!; k.rendu = choisirCarte(k, x.choix.findIndex(c => !c.cout)); k.phase = 'compte-rendu'; suite(k); }
      for (let n = 0; k.phase === 'semaine' && n < 9; n++) { const x = CARTES.find(c => c.id === k.carte)!; vivre(k, x.choix.findIndex(c => !c.cout)); suite(k); }
      expect(k.phase, `${deja} semaines déjà vécues`).toBe('materiel'); expect(k.semaine).toBe(k.semaines); expect(k.journal.filter(j => j.carte === 'chaussures').length, `${deja}`).toBeLessThan(2);
      expect(rejouerPrepa(k.depart, 'fond', k.journal, null)).toEqual(k.coureur);
      const e = entree(k), r = courir(e, uni('soutenu')); expect(() => analyser(e, r, { depart: k.depart, orientation: 'fond', journal: k.journal })).not.toThrow();
    }
  });
  it('un échec bloque la suite, garde l’acquis et relance une préparation', () => {
    const k = preparer(RIEN, 4), r = courir(entree(k), SAGE);
    expect(estValidee(k, r)).toBe(false);
    encaisserCourse(k, r); expect(k.phase).toBe('bilan');
    const e = k.coureur.comp.endurance; repartir(k);
    expect(k).toMatchObject({ phase: 'orientation', tentative: 2, semaine: 0, courseId: 'melezes' });
    expect(k.coureur.comp.endurance).toBe(e);
  });
  it('le bilan accuse un départ à bloc et mesure l’entraînement', () => {
    const k = jouerPrepa(creer(12), 'fond', l => l[0]), e = entree(k), r = courir(e, efforts('bloc', 'bloc', 'dur', 'soutenu', 'soutenu', 'soutenu'));
    const b = analyser(e, r, { depart: k.depart, orientation: 'fond', journal: k.journal });
    expect(b.entrainement!).toBeGreaterThan(60);
    expect(b.lignes.some(l => l.quand === 'vie')).toBe(true);
    expect(b.lignes.some(l => l.titre.startsWith('Allure') && l.ecart > 10)).toBe(true);
  });
});

describe('données', () => {
  it('sections, événements et défauts sont cohérents', () => {
    expect(MELEZES.sections.reduce((a, s) => a + s.longueur, 0)).toBe(10400);
    expect(MELEZES.sections.reduce((a, s) => a + s.denivele, 0)).toBe(0);
    for (const ev of Object.values(EVENEMENTS)) {
      expect(ev.sections.every(x => x < MELEZES.sections.length)).toBe(true);
      expect(ev.choix.some(c => c.id === ev.defaut && !c.besoin)).toBe(true);
    }
  });
  it('d’une course à la suivante, presque tout change', () => {
    const vus = (g: number, dejaVus: string[]) => courir({ ...entree(preparer(EQUILIBRE, g)), dejaVus }, SAGE).journal.filter(j => j.genre === 'evenement').map(j => j.cle.slice(3)).filter(x => x !== 'rival' && x !== 'ananas'); // le 118 revient à chaque course, exprès
    const repris = GRAINES.map(g => { const a = vus(g, []), b = vus(g + 1, a); return b.filter(x => a.includes(x)).length; });
    expect(moyenne(repris)).toBeLessThan(1.5);
  });
  it('deux courses ne font pas les mêmes rencontres', () => {
    const vues = GRAINES.map(g => courir(entree(preparer(EQUILIBRE, g)), SAGE).journal.filter(j => j.genre === 'evenement').map(j => j.cle).join());
    expect(new Set(vues).size).toBeGreaterThan(12);
  });
});
