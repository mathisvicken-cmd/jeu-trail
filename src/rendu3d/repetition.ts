// Répétition d'une rencontre (hors du jeu publié) : on place le coureur juste avant, on répond, on regarde. ?c=parcours&q=qualité
import { COURSES } from '../donnees/courses/index'; import { EVENEMENTS } from '../donnees/evenementsCourse'; import { longueurTotale, MoteurCourse } from '../simulation/course'; import type { EntreeCourse } from '../simulation/types'; import { nouvelleCarriere } from '../simulation/carriere';
import { Direct } from './direct'; import type { Qualite } from './scene';
const q = new URLSearchParams(location.search), course = COURSES[q.get('c') ?? 'melezes'], k = nouvelleCarriere({ prenom: 'Test', tenue: q.get('t') ?? '#e4572e', peau: '#e2ab86', coiffure: q.get('h') ?? 'court', temperament: 'cogiteur', passe: 'foot', graine: 5 }); k.coureur.femme = q.get('f') === '1';
const meteo = { temperature: +(q.get('temp') ?? (course.climat.tMin + course.climat.tMax) / 2), pluie: q.get('pluie') === '1', vent: 20 }, entree: EntreeCourse = { coureur: k.coureur, course, meteo, sac: { chaussures: 'placard', objets: ['veste', 'montre', ...(q.get('cap') === '0' ? [] : ['casquette']), ...(q.get('bat') ? ['batons'] : [])], eau: 750, aliments: { gel: 2, compote: 1, barre: 1 } }, dejeuner: 'habituel', graine: 5 };
type Interne = { rencontres: { id: string; section: number; position: number }[]; vus: Set<string> };
const neuf = (section: number, position: number, id: string | null) => {
  const m = new MoteurCourse(entree), i = m as unknown as Interne; i.rencontres = id ? [{ id, section, position }] : []; course.sections.forEach((s, n) => { m.decisions[`effort:${n}`] = 'soutenu'; m.decisions[`style:${n}`] = s.denivele > 0 ? 'mixte' : 'normal'; if (n !== section || id) i.vus.add(`ravito:${n}`); });
  let d = position * course.sections[section].longueur; for (let n = 0; n < section; n++) d += course.sections[n].longueur; if (id) { const c = EVENEMENTS[id].condition; EVENEMENTS[id].condition = undefined; void c; } while (m.etat.d < d - 58) { m.avancer(0.01); if (m.demande) m.repondre({ [m.demande.cle]: m.demande.options[0]?.id }); if (m.etat.creux) m.etat.creux = null; } return m;
};
let direct: Direct;
const w = window as unknown as Record<string, unknown>, muet = { oui: false };
w.scene = async (id: string | null, section: number, position = 0.5) => {
  const m = neuf(section, position, id); if (!direct) { direct = new Direct(document.getElementById('c') as HTMLCanvasElement, (q.get('q') ?? 'legere') as Qualite, m); const M = direct.monde, r = M.rendu.render.bind(M.rendu); M.rendu.render = (a, b) => { if (!muet.oui) r(a, b); }; w.dessine = r; await direct.charger(() => {}); muet.oui = true; }
  else { const d = direct as unknown as { m: MoteurCourse; joues: Set<string>; action: unknown; vol: unknown }; d.m = m; d.joues.clear(); d.action = null; }
  const s = 26 + m.etat.d; direct.monde.parcours.cuves.length = 0; direct.monde.parcours.lits.length = 0; for (const r of m.toutes()) direct.monde.creuser(r.id, (direct as unknown as { ou(r: unknown): number }).ou(r)); direct.monde.installer(await direct.monde.preparer(s, async () => {})); (direct as unknown as { placer(): void }).placer(); w.direct = direct; return [m.total, longueurTotale(course)];
};
/** Avance de `t` secondes de jeu, sans dessiner, puis dessine une image. */
w.avance = (t: number) => { for (let i = 0; i < Math.round(t * 36); i++) direct.image(1 / 36, { pause: false, rythme: 1 }); };
w.question = () => { let i = 0; while (i++ < 1500 && !(direct as unknown as { m: MoteurCourse }).m.demande) direct.image(1 / 36, { pause: false, rythme: 1 }); while (i++ < 1700 && direct.occupe) direct.image(1 / 36, { pause: false, rythme: 1 }); for (let j = 0; j < 40; j++) direct.image(1 / 36, { pause: false, rythme: 1 }); return (direct as unknown as { m: MoteurCourse }).m.demande?.cle; };
w.reponds = (choix: string, rate: boolean) => { const d = (direct as unknown as { m: MoteurCourse }).m.demande!; const c = EVENEMENTS[d.cle.slice(3)]?.choix.find(x => x.id === choix); if (c?.rate) c.rate.chance = rate ? 99 : -99; direct.repondre({ [d.cle]: choix }); return direct.enAction; };
w.photo = () => { muet.oui = false; direct.image(1 / 36, { pause: false, rythme: 1 }); muet.oui = true; };
document.title = 'pret';
