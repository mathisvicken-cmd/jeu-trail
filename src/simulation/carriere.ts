import { COURSES } from '../donnees/courses';
import { CARTE, CARTES, type CarteVie, type ChoixVie, type EffetVie } from '../donnees/cartesVie';
import { CHAUSSURES } from '../donnees/materiel';
import { ORIENTATIONS, SEMAINE_LEGERE } from '../donnees/orientations';
import { PASSES } from '../donnees/competences';
import { borner, tirage } from './alea';
import { tirerMeteo, type ResultatCourse } from './course';
import { vivreSemaine } from './entrainement';
import type { Comp, Coureur, Sac, TemperamentId } from './types';

export const SEMAINES_INITIALES = 8, SEMAINES_RATTRAPAGE = 4, SALAIRE = 11;
export const PLACES_DE_BASE = 3;
/** Ce que la semaine a changé, pour l'afficher sans phrase inventée. */
export interface CompteRendu { qui: string; choix: string; texte: string; avant: Record<Jauge, number>; apres: Record<Jauge, number>; gains: Partial<Record<Comp, number>>; notes: string[]; intensite: number }
export const JAUGES = ['sante', 'moral', 'sommeil', 'proches', 'travail', 'argent', 'conges'] as const;
export type Jauge = (typeof JAUGES)[number];

/** Tout ce qui fait avancer la préparation : sert à jouer, et à rejouer « et si j'avais choisi l'autre ? ». */
export interface Prepa {
  graine: number; tentative: number; /** Sa vie d'avant : certaines scènes n'arrivent qu'à lui. */ passe?: string; coureur: Coureur; semaine: number; semaines: number; orientation: string | null; conges: number;
  carte: string | null; vus: string[]; suites: { id: string; semaine: number }[];
  journal: { carte: string; choix: number }[];
}
export interface Carriere extends Prepa {
  version: 2; courseId: string; phase: 'orientation' | 'semaine' | 'compte-rendu' | 'materiel' | 'course' | 'bilan' | 'reussite';
  depart: Prepa; rendu: CompteRendu | null; sac: Sac; dejeuner: string; objectif: string;
  /** Course libre : pas de préparation, rien à débloquer. */
  libre?: boolean;
  /** Absent des sauvegardes d'avant cette fonction. */
  rencontresVues?: string[];
  historique: { tentative: number; temps: number | null; place: number | null; valide: boolean }[];
}
export function nouvelleCarriere(p: { prenom: string; tenue: string; peau: string; coiffure: string; femme?: boolean; cheveux?: string; visage?: string; barbe?: boolean; temperament: TemperamentId; passe: string; graine: number }): Carriere {
  const passe = PASSES.find(x => x.id === p.passe) ?? PASSES[0];
  const coureur: Coureur = {
    prenom: p.prenom, tenue: p.tenue, peau: p.peau, coiffure: p.coiffure, femme: !!p.femme, cheveux: p.cheveux, visage: p.visage, barbe: p.barbe, temperament: p.temperament, comp: { ...passe.comp },
    forme: passe.forme, fatigue: passe.forme, casse: 8, ...passe.vie, blessure: null,
    chaussures: { placard: 380 }, objets: [], testes: ['compote'], reperages: 0, masse: 68,
  };
  const prepa: Prepa = { graine: p.graine, tentative: 1, passe: passe.id, coureur, semaine: 0, semaines: SEMAINES_INITIALES, orientation: null, conges: 2, carte: null, vus: [], suites: [], journal: [] };
  return { ...prepa, version: 2, courseId: 'melezes', phase: 'orientation', depart: structuredClone(prepa), rendu: null, sac: { chaussures: 'placard', objets: [], eau: 500, aliments: { gel: 0, compote: 0, barre: 0 } }, dejeuner: '', objectif: 'valider', historique: [] };
}
/** Une course isolée : quelqu'un de bien préparé pour ce parcours-là, avec de quoi remplir son sac. */
export function partieLibre(courseId: string, p: Omit<Parameters<typeof nouvelleCarriere>[0], 'passe'>): Carriere {
  const k = nouvelleCarriere({ ...p, passe: 'rando' }), c = k.coureur; k.courseId = courseId; k.libre = true; k.phase = 'materiel'; k.semaine = k.semaines; k.orientation = 'fond';
  for (const [q, v] of Object.entries(courseDe(k).exigences) as [Comp, number][]) c.comp[q] = Math.max(c.comp[q], v + 3);
  Object.assign(c, { forme: 36, fatigue: 27, casse: 6, moral: 68, sommeil: 70, proches: 60, travail: 60, argent: 260, testes: ['compote', 'gel', 'barre'], reperages: 1 }); c.chaussures = { placard: 380, marmotte: 90 }; k.sac.chaussures = 'marmotte'; k.depart = structuredClone({ ...k.depart, coureur: c }); return k;
}
/** La même course libre, un autre jour. On garde le matériel, on retrouve des jambes fraîches. */
export function rejouerLibre(k: Carriere): void { const d = structuredClone(k.depart.coureur); d.chaussures = { ...k.coureur.chaussures }; d.objets = [...k.coureur.objets]; k.coureur = d; k.tentative++; k.dejeuner = ''; k.sac.aliments = { gel: 0, compote: 0, barre: 0 }; k.phase = 'materiel'; }
/** En course libre on part déjà prêt : le chrono à battre est donc plus serré, sinon il n'y aurait rien à jouer. */
const SERREES = Object.fromEntries(Object.values(COURSES).map(c => [c.id, { ...c, qualification: Math.round((c.qualification * 0.93) / 30) * 30 }]));
export const courseDe = (k: Carriere) => (k.libre ? SERREES : COURSES)[k.courseId];
export const graineCourse = (k: Carriere) => (k.graine + k.tentative * 7919) >>> 0;
export const meteoDe = (k: Carriere) => tirerMeteo(courseDe(k), graineCourse(k));

/** Santé affichée : jambes, fatigue, sommeil et blessure en un seul chiffre. */
export function sante(c: Coureur): number {
  const surcharge = Math.max(0, c.fatigue - Math.max(c.forme, 22));
  return Math.round(borner(100 - c.casse - surcharge * 1.3 - Math.max(0, 72 - c.sommeil) * 0.8 - (c.blessure ? 30 : 0), 0, 100));
}
const jauges = (k: Prepa): Record<Jauge, number> => ({ sante: sante(k.coureur), moral: Math.round(k.coureur.moral), sommeil: Math.round(k.coureur.sommeil), proches: Math.round(k.coureur.proches), travail: Math.round(k.coureur.travail), argent: k.coureur.argent, conges: k.conges });

const jouable = (id: string, k: Prepa) => { const c = CARTE[id]; return (!c.condition || c.condition(k as Carriere)) && (!c.pour || c.pour.some(p => p === k.orientation || p === k.passe)); };
/** Choisit la carte de la semaine : conséquence attendue, puis urgence, puis tirage parmi les cartes neuves. */
export function tirerCarte(k: Prepa): string {
  const cle = `carte:${k.tentative}:${k.semaine}`, neuves = (l: typeof CARTES) => l.filter(c => !k.vus.includes(c.id) && jouable(c.id, k));
  // Deux rendez-vous fixes la première fois : les chaussures, qu'il faut le temps de faire à son pied, et la visite chez Noé.
  if (k.tentative === 1 && k.semaine === 2 && !k.vus.includes('chaussures')) return 'chaussures';
  if (k.tentative === 1 && k.semaine >= 4 && !k.vus.includes('noe')) return 'noe';
  const du = k.suites.findIndex(s => s.semaine <= k.semaine);
  if (du >= 0) return k.suites.splice(du, 1)[0].id;
  const urg = neuves(CARTES.filter(c => c.urgence && !c.seulementSuite));
  if (urg.length && k.semaine > 1) return urg[0].id;
  if (k.semaine >= 2 && k.semaine <= k.semaines - 3 && !k.coureur.reperages && !k.vus.includes('reperage') && tirage(k.graine, cle + ':rep') < 0.18) return 'reperage';
  let l = neuves(CARTES.filter(c => !c.urgence && !c.seulementSuite && c.id !== 'chaussures' && c.id !== 'noe'));
  if (!l.length) l = CARTES.filter(c => !c.urgence && !c.seulementSuite && jouable(c.id, k) && c.id !== k.vus.at(-1));
  // Ce qui touche à ta façon de te préparer, ou à ta vie d'avant, a trois fois plus de chances d'arriver.
  l = l.flatMap(c => (c.pour ? [c, c, c] : [c]));
  return l[Math.floor(tirage(k.graine, cle) * l.length)].id;
}
/** Cinq façons de se préparer, tirées parmi onze : jamais les mêmes d'une carrière ou d'une tentative à l'autre. Il y en a toujours une douce et une qui prépare aux pentes. */
export function orientationsProposees(k: Pick<Prepa, 'graine' | 'tentative'>): typeof ORIENTATIONS {
  const h = (id: string) => tirage(k.graine, `orientation:${k.tentative}:${id}`), l = [...ORIENTATIONS].sort((a, b) => h(a.id) - h(b.id)), prendre = (ids: string[]) => l.find(o => ids.includes(o.id))!, base = [prendre(['vie', 'trajet', 'nocturne']), prendre(['pente', 'atelier', 'cabane'])];
  return [...base, ...l.filter(o => !base.includes(o)).slice(0, 3)].sort((a, b) => a.seances - b.seances || a.id.localeCompare(b.id));
}
export function choisirOrientation(k: Carriere, id: string): void { k.orientation = id; k.carte = tirerCarte(k); k.phase = 'semaine'; }
export const payable = (k: Prepa, n: number): boolean => { const c = CARTE[k.carte!].choix[n].cout; return (c?.argent ?? 0) <= Math.max(0, k.coureur.argent) && (c?.conges ?? 0) <= k.conges; };

function appliquer(k: Prepa, ef: EffetVie): void {
  const c = k.coureur;
  for (const q of ['moral', 'proches', 'travail', 'sommeil', 'casse'] as const) c[q] = borner(c[q] + (ef[q] ?? 0), 0, 100);
  c.fatigue = Math.max(0, c.fatigue + (ef.fatigue ?? 0)); c.argent += ef.argent ?? 0; k.conges += ef.conges ?? 0;
  for (const [q, v] of Object.entries(ef.comp ?? {}) as [Comp, number][]) c.comp[q] = borner(c.comp[q] + v * Math.pow(1 - c.comp[q] / 100, 0.8), 0, 100);
  if (ef.reperage) c.reperages++;
  if (ef.teste && !c.testes.includes(ef.teste)) c.testes.push(ef.teste);
  if (ef.chaussure) c.chaussures[ef.chaussure] ??= 0;
  if (ef.suite) k.suites.push({ id: ef.suite.id, semaine: k.semaine + ef.suite.dans });
}
/** Chaussures d'entraînement : les moins usées parmi celles qu'on possède. */
const pourCourir = (c: Coureur) => Object.keys(c.chaussures).reduce((a, b) => (c.chaussures[b] / CHAUSSURES.find(x => x.id === b)!.vie < c.chaussures[a] / CHAUSSURES.find(x => x.id === a)!.vie ? b : a));

/** La semaine sans histoire : on court un peu moins, et on progresse moins qu'après une vraie décision. */
const SEMAINE_CALME: CarteVie = { id: 'calme', qui: '', texte: '', choix: [] }, EFFET_CALME: EffetVie = { texte: '', charge: 0.85, progres: 0.6 };
/** Joue un choix, puis la semaine d'entraînement qui va avec. `-1` : une semaine sans événement. */
export function choisirCarte(k: Prepa, n: number): CompteRendu {
  const carte = n < 0 ? SEMAINE_CALME : CARTE[k.carte!], ch: ChoixVie = carte.choix[n] ?? { nom: '', effet: EFFET_CALME }, c = k.coureur, avant = jauges(k), o = ORIENTATIONS.find(x => x.id === k.orientation) ?? ORIENTATIONS[3];
  const cle = `t${k.tentative}s${k.semaine}`;
  c.argent -= ch.cout?.argent ?? 0; k.conges -= ch.cout?.conges ?? 0;
  const ef = ch.rate && tirage(k.graine, `${cle}:${carte.id}:rate`) < ch.rate.chance ? ch.rate.effet : ch.effet;
  appliquer(k, ef);
  if (n >= 0) k.vus.push(carte.id); k.journal.push({ carte: carte.id, choix: n });

  const derniere = k.semaine === k.semaines - 1, phase = k.semaine % 4;
  // Trame : montée en charge sur trois semaines, puis une semaine plus légère ; la dernière est toujours un affûtage.
  const jours = derniere ? SEMAINE_LEGERE : phase === 2 ? o.forte : o.normale;
  const charge = (ef.charge ?? 1) * (derniere ? 0.8 : k.tentative === 1 && k.semaine === 0 ? 0.75 : phase === 3 ? 0.75 : 1);
  const b = vivreSemaine(c, { jours, chaussures: pourCourir(c), aliment: 'compote', charge, progres: (ef.progres ?? 1) * (0.55 + 0.45 * borner(c.moral / 65, 0, 1.3)) * (1 - Math.max(0, 62 - c.sommeil) * 0.008) }, k.graine, cle);
  for (const q of ['proches', 'travail', 'sommeil', 'moral'] as const) c[q] = borner(c[q] + (derniere ? Math.max(0, o.vie[q]) : o.vie[q]), 0, 100);
  c.travail += (55 - c.travail) * 0.08;
  if (c.travail >= 28) c.argent += SALAIRE; else b.notes.push('Au travail, ça coince : pas de prime cette semaine.');
  k.semaine++; k.carte = null;
  return { qui: carte.qui, choix: ch.nom, texte: ef.texte, avant, apres: jauges(k), gains: b.gains, notes: b.notes, intensite: charge };
}
/** Une décision vaut deux semaines : celle où elle se joue, puis une semaine d'entraînement sans histoire. */
export function vivre(k: Carriere, n: number): void {
  const r = choisirCarte(k, n);
  if (k.semaine % 2 && k.semaine < k.semaines) { const s = choisirCarte(k, -1); r.apres = s.apres; for (const [q, v] of Object.entries(s.gains) as [Comp, number][]) r.gains[q] = (r.gains[q] ?? 0) + v; r.notes = [...new Set([...r.notes, ...s.notes])]; }
  k.rendu = r; k.phase = 'compte-rendu';
}
export function suite(k: Carriere): void {
  k.rendu = null;
  if (k.semaine >= k.semaines) { k.phase = 'materiel'; k.sac.chaussures = pourCourir(k.coureur); return; }
  k.carte = tirerCarte(k); k.phase = 'semaine';
}

/**
 * Rejoue la préparation avec une seule différence : mêmes semaines, mêmes événements, sinon l'écart mesuré
 * mélangerait le choix et le hasard des cartes suivantes. Seule exception : une conséquence que l'autre choix évite disparaît.
 */
export function rejouerPrepa(depart: Prepa, orientation: string, journal: Prepa['journal'], change: { semaine: number; choix: number } | null): Coureur {
  const k = structuredClone(depart);
  k.orientation = orientation;
  const evitee = change && journal[change.semaine].choix >= 0 ? [CARTE[journal[change.semaine].carte].choix[journal[change.semaine].choix]].flatMap(x => [x.effet.suite?.id, x.rate?.effet.suite?.id]) : [];
  journal.forEach((j, semaine) => {
    if (change && semaine > change.semaine && evitee.includes(j.carte) && !k.suites.some(s => s.id === j.carte)) { choisirCarte(k, -1); return; }
    if (j.choix < 0) { choisirCarte(k, -1); return; }
    k.carte = j.carte;
    const n = change?.semaine === semaine ? change.choix : j.choix;
    choisirCarte(k, payable(k, n) ? n : CARTE[j.carte].choix.findIndex((_, i) => payable(k, i)));
  });
  return k.coureur;
}

export const placesDuSac = (c: Coureur) => PLACES_DE_BASE + (c.objets.includes('gilet') ? 3 : 0);
export const estValidee = (k: Carriere, r: ResultatCourse) => r.fini && r.temps <= courseDe(k).qualification;

/** Ce que la course laisse derrière elle. Un échec se rejoue, après une nouvelle préparation. */
export function encaisserCourse(k: Carriere, r: ResultatCourse): void {
  const c = k.coureur, ok = estValidee(k, r);
  c.fatigue += (110 * r.temps) / 4500 / 7 + 8;
  c.casse = borner(c.casse + r.etat.casse * 45, 0, 100);
  c.chaussures[k.sac.chaussures] = (c.chaussures[k.sac.chaussures] ?? 0) + r.etat.d / 1000;
  c.moral = borner(c.moral + (ok ? 14 : -9), 0, 100);
  // La grotte s'agrandit : chaque creux traversé laisse de la place pour le suivant.
  for (const x of r.etat.creuxPasses) c.comp.mental = borner(c.comp.mental + (r.fini ? 1.6 : 0.6) + x.efficacite, 0, 100);
  c.comp.allure = borner(c.comp.allure + 1.5, 0, 100);
  k.rencontresVues = [...(k.rencontresVues ?? []), ...r.journal.filter(j => j.genre === 'evenement').map(j => j.cle.slice(3))].slice(-60);
  k.historique.push({ tentative: k.tentative, temps: r.fini ? r.temps : null, place: r.fini ? r.place : null, valide: ok });
  k.phase = ok ? 'reussite' : 'bilan';
}
export function repartir(k: Carriere): void {
  k.coureur.argent -= courseDe(k).inscription;
  k.tentative++; k.semaine = 0; k.semaines = SEMAINES_RATTRAPAGE; k.conges = Math.min(3, k.conges + 1);
  k.orientation = null; k.carte = null; k.journal = []; k.suites = []; k.rendu = null; k.dejeuner = ''; k.phase = 'orientation';
  // La nourriture se rachète à chaque course ; le matériel reste.
  k.sac.aliments = { gel: 0, compote: 0, barre: 0 };
  const { graine, tentative, passe, coureur, semaine, semaines, orientation, conges, carte, vus, suites, journal } = k;
  k.depart = structuredClone({ graine, tentative, passe, coureur, semaine, semaines, orientation, conges, carte, vus, suites, journal });
}
