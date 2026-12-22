import { ALIMENTS, CHAUSSURES, DEJEUNERS } from '../donnees/materiel';
import { EVENEMENTS, NOM_CAUSE, REMEDES } from '../donnees/evenementsCourse';
import { courir, EFFORTS, STYLES_DESCENTE, STYLES_MONTEE, terrain, type ResultatCourse } from './course';
import type { Comp, Competences, Coureur, Decisions, EntreeCourse } from './types';

/** `ecart` en secondes : positif = temps perdu, négatif = temps gagné par rapport à l'autre choix. */
export interface Ligne { titre: string; detail: string; ecart: number; quand: 'avant' | 'pendant' }
export interface Bilan { lignes: Ligne[]; manque: { comp: Comp; niveau: number; vise: number; gain: number }[]; entrainement: number | null }

const nom = (l: readonly { id: string; nom: string }[], id: string) => l.find(x => x.id === id)?.nom ?? id;

/** Rejoue la même course, mêmes aléas, en changeant une seule chose à la fois. */
export function analyser(e: EntreeCourse, r: ResultatCourse, debut?: { comp: Competences; forme: number }): Bilan {
  const temps = (x: EntreeCourse, d: Decisions) => {
    const q = courir(x, d);
    if (q.fini) return q.temps;
    // Hors délai : on prolonge à l'allure tenue jusque-là pour garder une comparaison.
    return q.temps * Math.max(1.05, e.course.sections.reduce((a, s) => a + s.longueur, 0) / Math.max(1, q.etat.d));
  };
  const base = temps(e, r.decisions), lignes: Ligne[] = [];
  const essai = (dec: Decisions) => temps(e, { ...r.decisions, ...dec });

  /** Compare le choix fait à toutes les alternatives : ce que la meilleure aurait rapporté, ou ce que ce choix a évité. */
  const comparer = (titre: string, choisi: string, alternatives: { nom: string; t: number }[], quand: Ligne['quand'], constat?: string) => {
    if (!alternatives.length) return;
    const mieux = alternatives.reduce((a, b) => (b.t < a.t ? b : a));
    if (mieux.t < base - 4) return void lignes.push({ titre, detail: constat ?? `Tu as choisi « ${choisi} ». « ${mieux.nom} » aurait été plus rapide.`, ecart: base - mieux.t, quand });
    if (mieux.t > base + 4) lignes.push({ titre, detail: `« ${choisi} » était le bon choix, devant « ${mieux.nom} ».`, ecart: base - mieux.t, quand });
  };

  e.course.sections.forEach((s, i) => {
    const ef = r.decisions[`effort:${i}`];
    if (!ef) return;
    comparer(`Effort · ${s.nom}`, nom(EFFORTS, ef), EFFORTS.filter(x => x.id !== ef).map(x => ({ nom: x.nom, t: essai({ [`effort:${i}`]: x.id }) })), 'pendant');
    const te = terrain(s), st = te === 'montee' ? STYLES_MONTEE : te === 'descente' ? STYLES_DESCENTE : null, sc = r.decisions[`style:${i}`];
    if (st && sc) comparer(`${te === 'montee' ? 'Montée' : 'Descente'} · ${s.nom}`, nom(st, sc), st.filter(x => x.id !== sc).map(x => ({ nom: x.nom, t: essai({ [`style:${i}`]: x.id }) })), 'pendant');
    const m = r.decisions[`manger:${i}`];
    if (m && m !== 'rien') comparer(`${nom(ALIMENTS, m)} · ${s.nom}`, 'Manger ici', [{ nom: 'Ne rien prendre', t: essai({ [`manger:${i}`]: 'rien' }) }], 'pendant');
  });
  for (const [cle, v] of Object.entries(r.decisions)) {
    if (cle.startsWith('ev:')) {
      const ev = EVENEMENTS[cle.slice(3)];
      comparer(ev.titre, nom(ev.choix, v), ev.choix.filter(c => c.id !== v && (!c.besoin || e.sac.objets.includes(c.besoin))).map(c => ({ nom: c.nom, t: essai({ [cle]: c.id }) })), 'pendant');
    } else if (cle.startsWith('ravito:')) {
      const o = [{ id: 'traverser', nom: 'Traverser' }, { id: 'boire', nom: 'Boire et remplir' }, { id: 'pause', nom: 'Pause courte' }, { id: 'banc', nom: 'Le banc' }];
      comparer('Ravitaillement', nom(o, v), o.filter(x => x.id !== v).map(x => ({ nom: x.nom, t: essai({ [cle]: x.id }) })), 'pendant');
    } else if (cle.startsWith('creux:')) {
      const c = r.etat.creuxPasses[Number(cle.slice(6))];
      if (c) comparer(`Coup de mou au km ${c.km.toFixed(1).replace('.', ',')} : c’était ${NOM_CAUSE[c.cause]}`, nom(REMEDES, v), REMEDES.filter(x => x.id !== v).map(x => ({ nom: x.nom, t: essai({ [cle]: x.id }) })), 'pendant');
    }
  }

  const avec = (c: Partial<Coureur>, sac: Partial<EntreeCourse['sac']> = {}, reste: Partial<EntreeCourse> = {}) => temps({ ...e, ...reste, coureur: { ...e.coureur, ...c }, sac: { ...e.sac, ...sac } }, r.decisions);
  const c = e.coureur;
  comparer('Chaussures', nom(CHAUSSURES, e.sac.chaussures), CHAUSSURES.filter(x => x.id !== e.sac.chaussures).map(x => ({ nom: `${x.nom}${x.id in c.chaussures ? '' : ' (rodées)'}`, t: avec({ chaussures: { ...c.chaussures, [x.id]: Math.max(60, c.chaussures[x.id] ?? 0) } }, { chaussures: x.id }) })), 'avant');
  if ((c.chaussures[e.sac.chaussures] ?? 0) < 35) comparer('Chaussures neuves', 'Les étrenner en course', [{ nom: 'Les roder 40 km avant', t: avec({ chaussures: { ...c.chaussures, [e.sac.chaussures]: 60 } }) }], 'avant', 'Étrennées le jour J. Avec 40 km de rodage, tes pieds t’auraient laissé tranquille.');
  comparer('Petit-déjeuner', nom(DEJEUNERS, e.dejeuner), DEJEUNERS.filter(d => d.id !== e.dejeuner).map(d => ({ nom: d.nom, t: avec({}, {}, { dejeuner: d.id }) })), 'avant');
  for (const o of ['batons', 'veste', 'montre', 'casquette'] as const) {
    const a = e.sac.objets.includes(o), n = { batons: 'Bâtons', veste: 'Veste', montre: 'Montre', casquette: 'Casquette' }[o];
    const dec = o === 'veste' && !a ? { ...r.decisions, 'ev:vent': 'veste' } : r.decisions;
    const objets = a ? e.sac.objets.filter(x => x !== o) : [...e.sac.objets, o];
    comparer(n, a ? 'Dans le sac' : 'À la maison', [{ nom: a ? 'À la maison' : 'Dans le sac', t: temps({ ...e, sac: { ...e.sac, objets } }, dec) }], 'avant');
  }
  if (c.fatigue > c.forme - 6) comparer('Fatigue du jour J', 'Arriver chargé', [{ nom: 'Une vraie semaine d’affûtage', t: avec({ fatigue: Math.max(0, c.forme - 8), casse: Math.min(c.casse, 8) }) }], 'avant', 'Tu es au départ avec la fatigue des derniers jours. Une semaine plus légère avant la course te la rendait.');
  if (c.sommeil < 62) comparer('Sommeil', 'Dormir peu avant la course', [{ nom: 'Des nuits correctes', t: avec({ sommeil: 72 }) }], 'avant', 'Des nuits trop courtes avant la course.');
  if (c.reperages === 0) comparer('Reconnaissance', 'Découvrir le parcours', [{ nom: 'Une reconnaissance', t: avec({ reperages: 1 }) }], 'avant', 'Tu découvrais le parcours. Une reconnaissance t’aurait évité cette hésitation.');

  const manque = (Object.entries(e.course.exigences) as [Comp, number][]).filter(([k, v]) => c.comp[k] < v - 1)
    .map(([k, v]) => ({ comp: k, niveau: c.comp[k], vise: v, gain: base - avec({ comp: { ...c.comp, [k]: v } }) })).filter(m => m.gain > 2).sort((a, b) => b.gain - a.gain);
  const entrainement = debut ? avec({ comp: debut.comp, forme: debut.forme, fatigue: debut.forme }) - base : null;
  lignes.sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart));
  return { lignes, manque, entrainement };
}
