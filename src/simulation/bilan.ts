import { CARTE } from '../donnees/cartesVie';
import { ALIMENTS, CHAUSSURES, DEJEUNERS, OBJETS } from '../donnees/materiel';
import { EVENEMENTS, NOM_CAUSE, REMEDES } from '../donnees/evenementsCourse';
import { ORIENTATIONS } from '../donnees/orientations';
import { orientationsProposees, rejouerPrepa, type Prepa } from './carriere';
import { courir, EFFORTS, STYLES_DESCENTE, STYLES_MONTEE, terrain, type ResultatCourse } from './course';
import type { Comp, Coureur, Decisions, EntreeCourse } from './types';

/** `ecart` en secondes : positif = temps perdu, négatif = temps gagné par rapport à l'autre choix. */
export interface Ligne { titre: string; detail: string; ecart: number; quand: 'vie' | 'materiel' | 'pendant' }
export interface Bilan { lignes: Ligne[]; manque: { comp: Comp; niveau: number; vise: number; gain: number }[]; entrainement: number | null }

const nom = (l: readonly { id: string; nom: string }[], id: string) => l.find(x => x.id === id)?.nom ?? id;

/** Rejoue la même course, mêmes aléas, en changeant une seule chose à la fois. */
export function analyser(e: EntreeCourse, r: ResultatCourse, prepa?: { depart: Prepa; orientation: string; journal: Prepa['journal'] }): Bilan {
  const total = e.course.sections.reduce((a, s) => a + s.longueur, 0);
  const temps = (x: EntreeCourse, d: Decisions) => {
    const q = courir(x, d);
    // Hors délai : on prolonge à l'allure tenue jusque-là pour garder une comparaison.
    return q.fini ? q.temps : q.temps * Math.max(1.05, total / Math.max(1, q.etat.d));
  };
  const base = temps(e, r.decisions), lignes: Ligne[] = [];
  const essai = (dec: Decisions) => temps(e, { ...r.decisions, ...dec });

  /** Compare le choix fait à la meilleure alternative : ce qu'elle aurait rapporté, ou ce que ce choix a évité. */
  const comparer = (quand: Ligne['quand'], titre: string, choisi: string, alternatives: { nom: string; t: number }[], constat?: string) => {
    if (!alternatives.length) return;
    const mieux = alternatives.reduce((a, b) => (b.t < a.t ? b : a));
    if (Math.abs(mieux.t - base) < 4) return;
    lignes.push({ titre, quand, ecart: base - mieux.t, detail: mieux.t < base ? constat ?? `Tu as choisi « ${choisi} ». « ${mieux.nom} » aurait été plus rapide.` : `« ${choisi} » était le bon choix, devant « ${mieux.nom} ».` });
  };

  e.course.sections.forEach((s, i) => {
    const ef = r.decisions[`effort:${i}`];
    if (!ef) return;
    comparer('pendant', `Allure · ${s.nom}`, nom(EFFORTS, ef), EFFORTS.filter(x => x.id !== ef).map(x => ({ nom: x.nom, t: essai({ [`effort:${i}`]: x.id }) })));
    const te = terrain(s), st = te === 'montee' ? STYLES_MONTEE : te === 'descente' ? STYLES_DESCENTE : null, sc = r.decisions[`style:${i}`];
    if (st && sc) comparer('pendant', `${te === 'montee' ? 'Montée' : 'Descente'} · ${s.nom}`, nom(st, sc), st.filter(x => x.id !== sc).map(x => ({ nom: x.nom, t: essai({ [`style:${i}`]: x.id }) })));
    const m = r.decisions[`manger:${i}`];
    if (m && m !== 'rien') comparer('pendant', `${nom(ALIMENTS, m)} · ${s.nom}`, 'Manger ici', [{ nom: 'Ne rien prendre', t: essai({ [`manger:${i}`]: 'rien' }) }]);
  });
  for (const d of r.journal) {
    const cr = d.genre === 'creux' ? r.etat.creuxPasses[Number(d.cle.slice(6))] : null;
    const titre = cr ? `Coup de mou au km ${cr.km.toFixed(1).replace('.', ',')} : c’était ${NOM_CAUSE[cr.cause]}` : d.titre;
    const h = EVENEMENTS[d.cle.slice(3)]?.honneur;
    comparer('pendant', titre, nom(cr ? REMEDES : d.options, d.choix), d.options.filter(o => o.id !== d.choix).map(o => ({ nom: o.nom, t: essai({ [d.cle]: o.id }) })), h?.choix === d.choix ? h.texte : undefined);
  }

  const avec = (c: Partial<Coureur>, sac: Partial<EntreeCourse['sac']> = {}, reste: Partial<EntreeCourse> = {}) => temps({ ...e, ...reste, coureur: { ...e.coureur, ...c }, sac: { ...e.sac, ...sac } }, r.decisions);
  const c = e.coureur, km = c.chaussures[e.sac.chaussures] ?? 0;
  if (km < 30) comparer('materiel', 'Chaussures neuves', '', [{ nom: '', t: avec({ chaussures: { ...c.chaussures, [e.sac.chaussures]: 60 } }) }], 'Étrennées le jour J. Achetées plus tôt, elles t’auraient laissé les pieds tranquilles.');
  comparer('materiel', 'Chaussures', nom(CHAUSSURES, e.sac.chaussures), CHAUSSURES.filter(x => x.id !== e.sac.chaussures).map(x => ({ nom: `${x.nom}${x.id in c.chaussures ? '' : ', déjà rodées'}`, t: avec({ chaussures: { ...c.chaussures, [x.id]: Math.max(60, c.chaussures[x.id] ?? 0) } }, { chaussures: x.id }) })));
  comparer('materiel', 'Petit-déjeuner', nom(DEJEUNERS, e.dejeuner), DEJEUNERS.filter(d => d.id !== e.dejeuner).map(d => ({ nom: d.nom, t: avec({}, {}, { dejeuner: d.id }) })));
  for (const o of OBJETS.filter(x => x.id !== 'gilet')) {
    const a = e.sac.objets.includes(o.id), objets = a ? e.sac.objets.filter(x => x !== o.id) : [...e.sac.objets, o.id];
    const dec = o.id === 'veste' && !a ? { ...r.decisions, 'ev:vent': 'veste' } : r.decisions;
    comparer('materiel', o.nom, '', [{ nom: '', t: temps({ ...e, sac: { ...e.sac, objets } }, dec) }], a ? 'Dans ton sac pour rien, cette fois.' : 'Pas avec toi. Cette fois, ça a manqué.');
    const l = lignes.at(-1);
    if (l?.titre === o.nom && l.quand === 'materiel' && l.ecart < 0) { if (a) l.detail = 'Avec toi, et ça a servi.'; else lignes.pop(); }
  }

  let entrainement: number | null = null;
  if (prepa) {
    // Refait vivre toute la préparation avec un seul choix différent, puis court la même course avec ce coureur-là.
    const vivre = (o: string, ch: { semaine: number; choix: number } | null) => {
      const k = rejouerPrepa(prepa.depart, o, prepa.journal, ch);
      return temps({ ...e, coureur: { ...k, objets: c.objets, chaussures: { ...k.chaussures, [e.sac.chaussures]: c.chaussures[e.sac.chaussures] } } }, r.decisions);
    };
    prepa.journal.forEach((j, semaine) => {
      if (j.choix < 0) return; const carte = CARTE[j.carte];
      if (j.carte === 'chaussures') return; // déjà compté dans le matériel
      comparer('vie', carte.qui, carte.choix[j.choix].nom, carte.choix.map((x, n) => ({ nom: x.nom, n })).filter(x => x.n !== j.choix).map(x => ({ nom: x.nom, t: vivre(prepa.orientation, { semaine, choix: x.n }) })));
    });
    comparer('vie', 'Ton orientation', nom(ORIENTATIONS, prepa.orientation), orientationsProposees(prepa.depart).filter(o => o.id !== prepa.orientation).map(o => ({ nom: o.nom, t: vivre(o.id, null) })));
    const d = prepa.depart.coureur;
    entrainement = avec({ comp: d.comp, forme: d.forme, fatigue: Math.min(d.fatigue, d.forme), casse: d.casse }) - base;
  }
  const manque = (Object.entries(e.course.exigences) as [Comp, number][]).filter(([k, v]) => c.comp[k] < v - 1)
    .map(([k, v]) => ({ comp: k, niveau: c.comp[k], vise: v, gain: base - avec({ comp: { ...c.comp, [k]: v } }) })).filter(m => m.gain > 4).sort((a, b) => b.gain - a.gain);
  lignes.sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart));
  return { lignes, manque, entrainement };
}
