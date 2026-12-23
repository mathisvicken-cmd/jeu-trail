import { ALIMENTS, CHAUSSURES, DEJEUNERS, OBJETS } from '../donnees/materiel';
import { AMBIANCES_RAVITO, EFFICACITE, EVENEMENTS, REMEDES, sectionsDe, SIGNES, type Effet } from '../donnees/evenementsCourse';
import { AMBIANCES_PAYS } from '../donnees/rencontresAilleurs';
import { TEMPERAMENTS } from '../donnees/competences';
import { borner, cloche, tirage } from './alea';
import { coutCourse, coutMarche, dureeTenable, partGlucides, partTenable, vitesseCourse, vitesseMarche, vma } from './physio';
import type { Cause, Decisions, Demande, EntreeCourse, Meteo, Message, Course, Trace } from './types';

export const EFFORTS = [
  { id: 'facile', nom: 'Facile', detail: 'Tu peux raconter ta vie', part: 0.64 },
  { id: 'modere', nom: 'Modéré', detail: 'Tu fais des phrases courtes', part: 0.72 },
  { id: 'soutenu', nom: 'Soutenu', detail: 'Trois mots, pas plus', part: 0.79 },
  { id: 'dur', nom: 'Dur', detail: 'Oui. Non. Peut-être', part: 0.86 },
  { id: 'bloc', nom: 'À bloc', detail: 'Aucun commentaire', part: 0.94 },
] as const;
export const STYLES_MONTEE = [
  { id: 'marcher', nom: 'Marcher', detail: 'Mains sur les cuisses' },
  { id: 'mixte', nom: 'Alterner', detail: 'Courir quand ça se calme' },
  { id: 'courir', nom: 'Tout courir', detail: 'Coûte que coûte' },
] as const;
export const STYLES_DESCENTE = [
  { id: 'assurer', nom: 'Assurer', detail: 'Petits pas, zéro chute' },
  { id: 'normal', nom: 'Laisser rouler', detail: 'Souple' },
  { id: 'attaquer', nom: 'Attaquer', detail: 'Rapide, et risqué' },
] as const;

export type Terrain = 'montee' | 'descente' | 'plat';
export const terrain = (s: { denivele: number; longueur: number }): Terrain =>
  s.denivele / s.longueur > 0.06 ? 'montee' : s.denivele / s.longueur < -0.04 ? 'descente' : 'plat';

export const longueurTotale = (c: Course) => c.sections.reduce((a, s) => a + s.longueur, 0);

/** Pente locale : moyenne de la section, avec des bosses qui s'annulent sur sa longueur. */
export function pente(c: Course, i: number, x: number): number {
  const s = c.sections[i], n = Math.max(1, Math.round(s.longueur / 350));
  const bosses = (0.02 + 0.04 * s.technicite) * Math.sin((2 * Math.PI * n * x) / s.longueur) + 0.015 * Math.sin((2 * Math.PI * (n * 2 + 1) * x) / s.longueur);
  return s.denivele / s.longueur + bosses;
}

export function tirerMeteo(c: Course, graine: number): Meteo {
  const pluie = tirage(graine, 'meteo:pluie') < c.climat.pluie;
  const t = c.climat.tMin + (c.climat.tMax - c.climat.tMin) * tirage(graine, 'meteo:t');
  return { temperature: Math.round(pluie ? Math.min(t, 15) - 1 : t), pluie, vent: Math.round(10 + 45 * tirage(graine, 'meteo:vent')) };
}

/** Place dans un peloton dont les temps suivent une loi log-normale. */
export function placePour(c: Course, secondes: number): number {
  const z = Math.log(secondes / c.peloton.median) / c.peloton.dispersion;
  const q = 1 / (1 + Math.exp(-1.702 * z));
  return borner(Math.round(1 + q * (c.peloton.taille - 1)), 1, c.peloton.taille);
}

export interface Echantillon { km: number; t: number; moral: number; reserve: number; sucre: number; creux: boolean; v: number }
export interface EtatCourse {
  t: number; d: number; section: number; x: number; altitude: number;
  /** Réserve d'effort restante, 1 au départ. */
  reserve: number; glycogene: number; glycogeneMax: number; sang: number; estomac: number; eau: number; perteEau: number;
  casse: number; froid: number; ampoule: number; moral: number; vitesse: number; part: number; marche: boolean;
  creux: { cause: Cause; reste: number; index: number; repondu: boolean } | null;
  creuxPasses: { cause: Cause; km: number; remede: string; efficacite: number }[];
  chutes: number; aliments: Record<string, number>;
  fini: boolean; abandon: string | null;
}
export interface ResultatCourse { fini: boolean; abandon: string | null; temps: number; place: number; etat: EtatCourse; messages: Message[]; trace: Echantillon[]; passages: number[]; decisions: Decisions; journal: Trace[] }

const PAS = 20;

export class MoteurCourse {
  readonly e: EntreeCourse;
  readonly decisions: Decisions = {};
  readonly etat: EtatCourse;
  readonly messages: Message[] = [];
  readonly trace: Echantillon[] = [];
  readonly passages: number[] = [];
  readonly journal: Trace[] = [];
  private rencontres: { id: string; section: number; position: number }[] = [];
  readonly total: number;
  demande: Demande | null = null;
  private stress: Record<Cause, number> = { depart: 0, energie: 0, froid: 0, chaleur: 0, solitude: 0, montee: 0, ventre: 0 };
  private vus = new Set<string>();
  private danger = 0;
  private cout: number;
  private puissance: number;
  private tenue: number;
  /** Là où le 118 s'est montré : l'écart repart de ce qu'on a vu. */ rivalVu: { d: number; ecart: number } | null = null;
  private aTenir: { cle: string; valeur: string; d: number }[] = [];
  private finCreux = -1e9;
  private dernierMur = -1e9;
  private estime: number;

  constructor(e: EntreeCourse) {
    this.e = e;
    const c = e.coureur, dej = DEJEUNERS.find(d => d.id === e.dejeuner)!;
    this.total = longueurTotale(e.course);
    const max = 300 + 2 * c.comp.endurance;
    this.etat = {
      t: 0, d: 0, section: 0, x: 0, altitude: e.course.altitudeDepart, reserve: 1,
      glycogeneMax: max, glycogene: max * dej.stock * 0.95, sang: 1, estomac: dej.ventre, eau: e.sac.eau, perteEau: 0,
      casse: c.casse / 200, froid: 0, ampoule: 0, moral: borner(c.moral + 6 + (c.proches - 50) * 0.08, 5, 100),
      vitesse: 0, part: 0, marche: false, creux: null, creuxPasses: [], chutes: 0, aliments: { ...e.sac.aliments }, fini: false, abandon: null,
    };
    const ch = this.chaussure();
    const poids = (OBJETS.filter(o => e.sac.objets.includes(o.id)).reduce((a, o) => a + o.poids, 350)
      + ALIMENTS.reduce((a, x) => a + x.poids * (e.sac.aliments[x.id] ?? 0), 0) + e.sac.eau) / 1000 + ((ch.poids - 560) / 1000) * 4;
    this.cout = 1 + poids / c.masse;
    const jour = borner((c.forme - c.fatigue) * 0.0028, -0.09, 0.02) - Math.max(0, 70 - (c.sommeil + dej.sommeil)) * 0.0013 - Math.max(0, c.casse - 10) * 0.0009 - (c.blessure ? 0.09 : 0);
    const chaud = Math.max(0, e.meteo.temperature - 14) * 0.0042 * (1.35 - c.comp.climat / 100) * (e.sac.objets.includes('casquette') ? 0.75 : 1);
    this.puissance = (vma(c.comp) / 3.6) * 3.6 * (1 + jour) * (1 - chaud) * (1 + 0.012 * cloche(e.graine, 'forme-du-jour'));
    this.tenue = 0.92 + Math.min(0.4, c.forme / 110);
    this.estime = e.course.peloton.median;
    this.tirerRencontres();
    this.dire(e.course.sections[0].texte);
  }
  /** Qui croise-t-on, et où ? Tiré une fois pour la course : une rencontre par section, deux si elle est longue. Une course se joue en dix minutes. */
  private tirerRencontres() {
    const pris = new Set<string>(), sections = this.e.course.sections;
    // Un parcours sans rencontres écrites (les tests) n'en a pas.
    if (!this.e.course.rencontres) return;
    // 0 = jamais croisé ; plus le nombre est grand, plus c'est récent.
    const vieux = (id: string) => (this.e.dejaVus ?? []).lastIndexOf(id) + 1;
    sections.forEach((s, i) => {
      const ici = Object.values(EVENEMENTS).filter(ev => sectionsDe(ev, this.e.course.id).includes(i));
      // Ce qui n'existe qu'ici passe plus souvent devant ce qu'on croise partout.
      const rang = (ev: (typeof ici)[number]) => tirage(this.e.graine, `rencontre:${ev.id}`) - (ev.sections.length ? 0 : 0.45);
      const ordre = (l: typeof ici) => [...l].sort((a, b) => vieux(a.id) - vieux(b.id) || rang(a) - rang(b));
      const groupes = new Set<string>();
      for (const ev of ordre(ici.filter(x => x.fixe !== undefined))) {
        if (ev.groupe && groupes.has(ev.groupe)) continue;
        if (ev.groupe) groupes.add(ev.groupe);
        pris.add(ev.id); this.rencontres.push({ id: ev.id, section: i, position: ev.fixe! });
      }
      // Conditions connues dès le départ filtrées ici ; les autres sont revues sur place.
      const depart = { ...this.contexte(), eau: 1000, decisions: { 'ev:rival': 'laisser' }, reserve: 0.4 };
      // Le 118 est toujours au rendez-vous : il prend la place d'une rencontre au hasard, il ne s'ajoute pas.
      const lui = ici.find(ev => ev.id === 'rival' || ev.id === 'ananas')?.fixe;
      const tires = ordre(ici.filter(ev => ev.fixe === undefined && !pris.has(ev.id) && (!ev.condition || ev.condition(depart))))
        .slice(0, lui === undefined && i === sections.length - 1 && ici.some(ev => ev.fixe !== undefined && !ev.groupe) ? 0 : s.longueur >= 2400 && i < sections.length - 1 && lui === undefined ? 2 : 1);
      tires.forEach((ev, n) => { pris.add(ev.id); this.rencontres.push({ id: ev.id, section: i, position: lui !== undefined ? (lui < 0.5 ? 0.7 : 0.25) : tires.length === 2 ? [0.3, 0.65][n] : 0.5 }); });
    });
  }
  private contexte() { return { coureur: this.e.coureur, meteo: this.e.meteo, sac: this.e.sac, decisions: this.decisions, eau: this.etat.eau, reserve: this.etat.reserve }; }

  /** Rencontres encore à venir dans cette section, pour que l'image les prépare. Ne change rien à la course. */
  /** Toutes les rencontres tirées pour cette course : le décor de certaines se creuse d'avance. */
  toutes(): readonly { id: string; section: number; position: number }[] { return this.rencontres; }
  prochaines() { return this.rencontres.filter(r => r.section === this.etat.section && !this.vus.has(r.id) && (!EVENEMENTS[r.id].condition || EVENEMENTS[r.id].condition!(this.contexte()))); }

  chaussure() { return CHAUSSURES.find(c => c.id === this.e.sac.chaussures) ?? CHAUSSURES[0]; }
  private dire(texte: string, ton: Message['ton'] = 'info') { this.messages.push({ km: this.etat.d / 1000, t: this.etat.t, texte, ton }); }
  /** Position estimée : on projette le temps final à partir du chemin déjà fait. */
  place(): number {
    const s = this.etat;
    if (s.fini) return placePour(this.e.course, s.t);
    if (s.d < 300) return Math.round(this.e.course.peloton.taille * 0.6);
    return placePour(this.e.course, (s.t / this.avancement()) );
  }
  /** Avancement pondéré par la pente : un kilomètre de montée « vaut » plus. */
  avancement(): number {
    const poids = (i: number, l: number) => l * (1 + 6.5 * Math.max(0, this.e.course.sections[i].denivele / this.e.course.sections[i].longueur) + 0.9 * Math.max(0, -this.e.course.sections[i].denivele / this.e.course.sections[i].longueur) );
    const tot = this.e.course.sections.reduce((a, s, i) => a + poids(i, s.longueur), 0);
    let f = 0;
    for (let i = 0; i < this.etat.section; i++) f += poids(i, this.e.course.sections[i].longueur);
    return borner((f + poids(this.etat.section, this.etat.x)) / tot, 0.01, 1);
  }

  /** Cherche s'il faut demander quelque chose au joueur ici. */
  private chercherDemande(): Demande | null {
    const s = this.etat, i = s.section, sec = this.e.course.sections[i];
    if (!(`effort:${i}` in this.decisions)) return { cle: `effort:${i}`, genre: 'section', titre: sec.nom, texte: sec.texte, options: [], index: i };
    if (s.creux && !s.creux.repondu) {
      const cause = s.creux.cause, t = TEMPERAMENTS[this.e.coureur.temperament];
      const clair = tirage(this.e.graine, `signe:${s.creux.index}`) < t.lucidite * 0.6 + this.e.coureur.comp.mental * 0.004;
      return {
        cle: `creux:${s.creux.index}`, genre: 'creux', titre: 'Coup de mou', texte: SIGNES[cause][clair ? 0 : 1], index: i,
        options: REMEDES.filter(r => r.id !== 'manger' || this.alimentDispo()),
      };
    }
    for (const { id, section, position } of this.rencontres) {
      const ev = EVENEMENTS[id];
      if (this.vus.has(id) || section !== i || s.x < position * sec.longueur) continue;
      this.vus.add(id);
      if (ev.condition && !ev.condition(this.contexte())) continue;
      return { cle: `ev:${id}`, genre: 'evenement', titre: ev.titre, texte: ev.texte, index: i, options: ev.choix.filter(c => !c.besoin || this.e.sac.objets.includes(c.besoin)) };
    }
    if (sec.ravito && s.x >= sec.longueur - PAS * 1.5 && !this.vus.has(`ravito:${i}`)) {
      this.vus.add(`ravito:${i}`);
      return {
        cle: `ravito:${i}`, genre: 'ravito', titre: sec.ravito.nom, texte: (l => l[Math.floor(tirage(this.e.graine, `ambiance:${i}`) * l.length)])(AMBIANCES_PAYS[this.e.course.id] ?? AMBIANCES_RAVITO), index: i,
        options: [
          { id: 'traverser', nom: 'Traverser en disant merci', detail: '4 s' },
          { id: 'boire', nom: 'Boire et remplir', detail: '25 s' },
          { id: 'pause', nom: 'Manger, boire, souffler', detail: '1 min 20' },
          { id: 'banc', nom: 'S’asseoir sur le banc', detail: '4 min. Repose, mais on refroidit' },
        ],
      };
    }
    return null;
  }
  private alimentDispo() { return ALIMENTS.find(a => (this.etat.aliments[a.id] ?? 0) > 0); }

  /** Avance d'au plus `secondes` de course. S'arrête dès qu'une décision est attendue. */
  avancer(secondes: number): void {
    const fin = this.etat.t + secondes;
    while (!this.etat.fini && !this.etat.abandon && this.etat.t < fin) {
      while (this.aTenir.length && this.aTenir[0].d <= this.etat.d) { const x = this.aTenir.shift()!; this.accomplir(x.cle, x.valeur); }
      this.demande ??= this.chercherDemande();
      if (this.demande) return;
      this.pas();
    }
  }

  /** Répond à la demande en cours. Une section prend plusieurs clés à la fois. */
  repondre(rep: Decisions): void {
    const d = this.demande;
    if (!d) return;
    Object.assign(this.decisions, rep);
    if (d.genre !== 'section') this.journal.push({ cle: d.cle, genre: d.genre, titre: d.titre, options: d.options.map(o => ({ id: o.id, nom: o.nom })), choix: rep[d.cle] });
    this.demande = null;
    const s = this.etat;
    if (d.genre === 'section') {
      const al = rep[`manger:${d.index}`];
      if (al && al !== 'rien') this.manger(al);
    } else if (d.genre === 'creux') this.soigner(rep[d.cle]);
    else if (d.genre === 'ravito') {
      const r = rep[d.cle];
      const bonus = this.gens();
      if (r === 'traverser') { s.t += 4; s.moral += 2 * bonus; this.dire('Tu traverses sans t’arrêter. Les oranges te regardent partir.'); }
      if (r === 'boire') { s.t += 25; s.eau = Math.max(s.eau, this.e.sac.eau); s.perteEau = Math.max(0, s.perteEau - 0.3); s.moral += 4 * bonus; this.dire('Deux gobelets, une blague de la bénévole, c’est reparti.', 'bien'); }
      if (r === 'pause') { s.t += 80; s.eau = Math.max(s.eau, this.e.sac.eau); s.perteEau = Math.max(0, s.perteEau - 0.45); s.estomac += 20; s.reserve = Math.min(1, s.reserve + 0.03); s.moral += 7 * bonus; this.dire('Orange, fromage, orange. Dans cet ordre, sans explication.', 'bien'); }
      if (r === 'banc') { s.t += 240; s.eau = Math.max(s.eau, this.e.sac.eau); s.perteEau = 0; s.estomac += 25; s.reserve = Math.min(1, s.reserve + 0.07); s.froid += 8; s.moral += 6 * bonus; this.dire('Le banc a gagné quatre minutes. Il gagne toujours.'); }
      s.moral = borner(s.moral, 0, 100);
    } else {
      const id = d.cle.slice(3), ev = EVENEMENTS[id], ch = ev.choix.find(c => c.id === rep[d.cle]) ?? ev.choix[0];
      let ef = ch.effet;
      if (ch.rate) {
        const niv = ch.rate.competence ? this.e.coureur.comp[ch.rate.competence] : 0;
        const vide = ev.groupe === 'final' ? Math.max(0, 0.35 - s.reserve) : 0;
        if (tirage(this.e.graine, `ev:${id}:rate`) < ch.rate.chance * (1.15 - niv / 100) + vide) ef = ch.rate.effet;
      }
      this.appliquer(ef);
      const vu: Record<string, number> = { 'rival:suivre': -1.5, 'rival:laisser': -6, 'ananas:doubler': 5, 'ananas:encourager': 2 }, e = vu[`${id}:${rep[d.cle]}`]; if (e !== undefined) this.rivalVu = { d: s.d, ecart: e };
    }
  }
  /**
   * Un effort tenu à la main (souffle, relance, sprint) : de 0 à 1, ce qu'on a réussi à tenir. Il aide la tête, jamais plus que le corps ne permet.
   * Gardé dans le journal avec l'endroit où il a eu lieu, pour qu'une partie rechargée retrouve la même course.
   */
  tenir(cle: string, score: number): void { const v = `${borner(score, 0, 1).toFixed(2)}@${Math.round(this.etat.d)}`; this.decisions[`tenir:${cle}`] = v; this.accomplir(cle, v); }
  /** Le sprint contre le 118 est joué : qui a passé l'arche en premier. */
  departager(gagne: boolean): void { this.decisions['tenir:rival'] = gagne ? 'gagne' : 'perdu'; }
  /** Remet en place les efforts d'une partie rechargée ; chacun attend son endroit. */
  rejouer(d: Decisions): void { this.aTenir = Object.entries(d).filter(([c, v]) => c.startsWith('tenir:') && v.includes('@')).map(([c, v]) => ({ cle: c.slice(6), valeur: v, d: +v.split('@')[1] })).sort((a, b) => a.d - b.d); if (d['tenir:rival']) this.decisions['tenir:rival'] = d['tenir:rival']; }
  private accomplir(cle: string, v: string) {
    const s = this.etat, q = +v.split('@')[0]; this.decisions[`tenir:${cle}`] = v;
    if (cle.startsWith('creux:')) { s.moral = borner(s.moral + 9 * q - 3, 0, 100); if (s.creux) s.creux.reste *= 1 - 0.4 * q; }
    else { s.moral = borner(s.moral + 5 * q - 1, 0, 100); for (const c of Object.keys(this.stress) as Cause[]) this.stress[c] *= 1 - 0.3 * q; s.reserve = Math.min(1, s.reserve + 0.014 * q); }
  }
  private gens() { return TEMPERAMENTS[this.e.coureur.temperament].gens; }
  private appliquer(ef: Effet) {
    const s = this.etat;
    s.t += ef.secondes ?? 0;
    s.moral = borner(s.moral + (ef.moral ?? 0) * (ef.gens ? this.gens() : 1), 0, 100);
    s.reserve = borner(s.reserve + (ef.fraicheur ?? 0), 0, 1);
    s.ampoule = borner(s.ampoule + (ef.ampoule ?? 0), 0, 100);
    s.froid = borner(s.froid + (ef.froid ?? 0), 0, 100);
    s.casse = borner(s.casse + (ef.casse ?? 0), 0, 1);
    s.eau *= ef.eau ?? 1; s.estomac += ef.glucides ?? 0;
    if (ef.gens) this.stress.solitude *= 0.3;
    this.dire(ef.texte, ef.ton ?? 'info');
  }
  private manger(id: string) {
    const s = this.etat, a = ALIMENTS.find(x => x.id === id);
    if (!a || !(s.aliments[id] > 0)) return;
    s.aliments[id]--;
    const inconnu = this.e.coureur.testes.includes(id) ? 1 : 1.7;
    s.estomac = borner(s.estomac + a.glucides * a.risque * inconnu, 0, 120);
    s.t += id === 'barre' ? 7 : 3;
    this.dire(`${a.nom} avalé${id === 'gel' ? '' : 'e'}. ${inconnu > 1 ? 'Première fois en courant. L’estomac demande des explications.' : 'Ça passe.'}`);
  }
  private soigner(rep: string) {
    const s = this.etat, cr = s.creux!;
    cr.repondu = true;
    let eff = EFFICACITE[cr.cause][rep] ?? 0;
    if (rep === 'parler') eff = borner(eff * (0.6 + 0.4 * this.gens()), 0, 1);
    if (rep === 'ralentir') { s.t += 9; s.reserve = Math.min(1, s.reserve + 0.01); }
    if (rep === 'manger') { const a = this.alimentDispo(); if (a) this.manger(a.id); }
    if (rep === 'parler') s.reserve = Math.max(0, s.reserve - 0.012);
    if (rep === 'soin') { s.t += 15; s.froid = Math.max(0, s.froid - 45); s.perteEau = Math.max(0, s.perteEau - 0.4); }
    cr.reste *= borner(1 - 0.88 * eff, 0.1, 1.4);
    s.moral = borner(s.moral + 13 * eff, 0, 100);
    s.creuxPasses.push({ cause: cr.cause, km: s.d / 1000, remede: rep, efficacite: eff });
    this.dire(eff > 0.8 ? 'C’était ça. Dans deux virages, ça ira mieux.' : eff >= 0.35 ? 'Ça aide un peu. Le reste devra passer tout seul.' : 'Rien ne change. Ce n’était pas le problème.', eff > 0.8 ? 'bien' : eff >= 0.35 ? 'voix' : 'mal');
  }

  private pas(): void {
    const s = this.etat, { coureur: c, course, meteo, graine } = this.e, k = c.comp;
    const sec = course.sections[s.section], i = pente(course, s.section, s.x), temp = TEMPERAMENTS[c.temperament];
    const ch = this.chaussure(), usure = borner(((c.chaussures[ch.id] ?? 0)) / ch.vie, 0, 1.3);
    const avancee = s.d / this.total;

    // 1. Effort voulu, déformé par l'excitation du départ quand on se gère mal.
    let part: number = (EFFORTS.find(f => f.id === this.decisions[`effort:${s.section}`]) ?? EFFORTS[2]).part;
    if (avancee < 0.16) part += (0.06 * borner(1 - k.allure / 75, 0, 1) + temp.emballement) * (this.e.sac.objets.includes('montre') ? 0.5 : 1);

    // 2. Plafond du corps, et part que la tête accepte d'aller chercher.
    const retenue = borner(0.48 - 0.0044 * k.mental - 0.002 * (s.moral - 50), 0.02, 0.5);
    const accessible = borner((s.reserve - retenue) / (1 - retenue), 0, 1);
    let plafond = 0.56 + 0.44 * Math.pow(accessible, 0.28);
    if (s.sang < 0.6) plafond *= 0.42 + 0.58 * (s.sang / 0.6);
    if (s.perteEau > 1.2) plafond *= 1 - 0.028 * (s.perteEau - 1.2);
    if (s.estomac > 60) plafond *= 1 - (s.estomac - 60) * 0.0022;
    if (s.creux) part *= 1 - 0.2 * (1 - 0.7 * k.mental / 100);
    if (part > plafond && s.t - this.dernierMur > 900 && avancee > 0.15) {
      this.dernierMur = s.t;
      this.dire('Tu demandes plus. Les jambes regardent ailleurs.', 'mal');
    }
    part = Math.min(part, plafond);

    // 3. Vitesse : puissance disponible divisée par le coût du terrain.
    const P = this.puissance * (1 - 0.0016 * s.froid * (1.2 - k.climat / 100));
    let cout = this.cout * (1 + 0.18 * sec.technicite * (1 - 0.75 * k.technique / 100)) * (1 + 0.07 * s.casse) * (1 + s.ampoule * 0.0006);
    const batons = this.e.sac.objets.includes('batons');
    if (i > 0.05) cout *= 1.05 - 0.2 * k.montee / 100 - (batons && i > 0.13 ? 0.045 : 0);
    const adherence = borner((ch.accroche / 100) * (1 - 0.4 * usure) - (meteo.pluie ? 0.22 : 0), 0, 1);
    if (Math.abs(i) > 0.06) cout *= 1 + 0.09 * sec.technicite * (1 - adherence) * (meteo.pluie ? 3 : 1);
    if (sec.technicite < 0.15) cout *= 1 + (Math.max(0, ch.accroche - 64) * 0.0032);
    const p = P * part, vc = vitesseCourse(p, i, cout), vm = vitesseMarche(p, i, cout);
    const style = this.decisions[`style:${s.section}`];
    let v = vc, marche = false;
    if (i > 0.02) {
      const veut = style === 'marcher' ? i > 0.06 : style === 'courir' ? false : vm > vc || vc < 1.7;
      if (veut) { v = vm; marche = true; }
      else if (vc < 1.35) v = vc * 0.94; // courir sous cette vitesse, c'est piétiner
    }
    const risqueStyle = style === 'attaquer' ? 1.07 + 0.0009 * k.descente : style === 'assurer' ? 0.86 : 1;
    let vMax = 9;
    if (i < -0.03) {
      vMax = (3.6 + 3.1 * k.descente / 100) * (1 - sec.technicite * (0.56 - 0.42 * k.technique / 100)) * risqueStyle * (1 - 0.24 * s.casse) * (1 - 0.2 * (1 - adherence) * sec.technicite * (meteo.pluie ? 1.6 : 1));
      vMax *= 1 + Math.max(0, part - 0.7) * 0.35;
    } else if (sec.technicite > 0.2) vMax = 6.5 * (1 - sec.technicite * (0.5 - 0.35 * k.technique / 100));
    v = borner(Math.min(v, vMax), 0.35, 7);

    const dt = PAS / v;
    const reel = marche ? part : borner((v * Math.max(1.5, coutCourse(i)) * cout) / P, 0.35, 1);
    s.vitesse = v; s.part = reel; s.marche = marche;

    // 4. Réserves.
    s.reserve = Math.max(0, s.reserve - dt / (dureeTenable(reel, k) * this.tenue));
    const joules = v * (marche ? Math.max(0.8, coutMarche(i)) : Math.max(1.5, coutCourse(i))) * cout * c.masse * dt;
    s.glycogene = Math.max(0, s.glycogene - (joules / 4184 / 4) * partGlucides(reel));
    const digere = Math.min(s.estomac, (dt / 3600) * (38 + 0.55 * k.digestion) * borner(1.5 - reel, 0.55, 1));
    s.estomac -= digere; s.glycogene = Math.min(s.glycogeneMax, s.glycogene + digere);
    s.sang += (borner(s.glycogene / (s.glycogeneMax * 0.28), 0, 1) + (digere > 0 ? 0.05 : 0) - s.sang) * Math.min(1, dt / 240);
    s.sang = borner(s.sang, 0, 1);
    const sueur = (dt / 3600) * (350 + 38 * Math.max(0, meteo.temperature - 5)) * (0.4 + reel); // mL
    const bu = Math.min(s.eau, sueur * 0.65); s.eau -= bu;
    s.perteEau += ((sueur - bu) / 1000 / c.masse) * 100;

    // 5. Ce que le terrain prend au corps.
    if (i < -0.03) {
      const amorti = ch.amorti * (1 - 0.5 * usure);
      s.casse = borner(s.casse + ((-i * PAS) / 1000) * 0.9 * Math.pow(v / 3, 1.4) * (1.45 - k.renfo / 100 - 0.2 * k.descente / 100) * (1.35 - 0.7 * amorti / 100), 0, 1);
      const rodage = c.chaussures[ch.id] ?? 0;
      if (rodage < 35) s.ampoule = borner(s.ampoule + (PAS / 1000) * (1.5 - ch.confort / 100) * 9 * (1 - rodage / 35), 0, 100);
    }
    const glace = sec.exposition * (Math.max(0, 11 - meteo.temperature) * 0.35 + (meteo.pluie ? 2.2 : 0) + meteo.vent * 0.025 * (meteo.temperature < 14 ? 1 : 0));
    s.froid = borner(s.froid + (dt / 60) * (glace - 2), 0, 100);

    // 6. Chute : le danger s'accumule, le seuil est tiré une fois par section.
    this.danger += (PAS / 1000) * Math.pow(sec.technicite, 1.4) * 0.15 * (i < -0.03 ? (style === 'attaquer' ? 6 : style === 'assurer' ? 0.3 : 1) : 0.35) * 2.4 * Math.pow(1.1 - (0.6 * k.technique + 0.4 * k.descente) / 100, 3) * (1.5 - adherence) * (1 + (1 - s.reserve) * 0.8 + s.casse * 0.5);
    if (this.danger > -Math.log(1 - tirage(graine, `chute:${s.section}`)) && !this.vus.has(`chute:${s.section}`)) {
      this.vus.add(`chute:${s.section}`);
      s.chutes++; s.casse = borner(s.casse + 0.12, 0, 1); s.moral = borner(s.moral - 11, 0, 100);
      s.t += (20 + 55 * tirage(graine, `chute:${s.section}:perte`)) * (style === 'attaquer' ? 2.2 : 1);
      this.dire('Une racine, un vol plané, un genou qui râpe. Tu te relèves et tu vérifies que personne n’a filmé.', 'mal');
    }

    // 7. La tête. Chaque cause use à son rythme, selon le tempérament.
    const mn = dt / 60, usureTete = (cause: Cause, q: number) => { this.stress[cause] += Math.max(0, q) * mn * (temp.stress[cause] ?? 1); };
    const durable = partTenable(this.estime, k);
    if (avancee < 0.4) usureTete('depart', (reel - durable) * 105);
    usureTete('energie', (0.72 - s.sang) * 55);
    usureTete('froid', s.froid * 0.11);
    usureTete('chaleur', Math.max(0, meteo.temperature - 19) * 0.75 + Math.max(0, s.perteEau - 1.2) * 4);
    usureTete('solitude', sec.solitude * 3.4);
    usureTete('montee', i > 0.08 ? i * 24 * (1.35 - k.montee / 100) : -1);
    usureTete('ventre', Math.max(0, s.estomac - 52) * 0.35);
    if (sec.solitude < 0.2) this.stress.solitude *= 1 - 0.05 * mn;
    s.moral = borner(s.moral + (52 + k.mental * 0.2 - s.moral) * 0.012 * mn - s.ampoule * 0.004 * mn, 0, 100);
    if (s.creux) {
      s.creux.reste -= dt;
      if (s.creux.reste <= 0) {
        s.creux = null; this.finCreux = s.t;
        s.moral = borner(s.moral + 9, 0, 100);
        this.dire('Ça passe. Sans prévenir, comme c’était venu. La foulée se redresse.', 'bien');
      }
    } else if (s.t - this.finCreux > 780 && avancee > 0.08 && avancee < 0.94) {
      const [cause, val] = (Object.entries(this.stress) as [Cause, number][]).reduce((a, b) => (b[1] > a[1] ? b : a));
      if (val > 78 + 0.9 * k.mental + 0.35 * (s.moral - 50)) {
        s.creux = { cause, reste: 540 * (1.25 - k.mental / 110), index: s.creuxPasses.length, repondu: false };
        s.moral = borner(s.moral - 17, 0, 100);
        for (const q of Object.keys(this.stress) as Cause[]) this.stress[q] *= q === cause ? 0.05 : 0.4;
      }
    }

    // 8. Avancer.
    s.t += dt; s.d += PAS; s.x += PAS; s.altitude += i * PAS;
    if (Math.round(s.d / PAS) % 5 === 0) this.trace.push({ km: s.d / 1000, t: s.t, moral: s.moral, reserve: s.reserve, sucre: s.sang, creux: !!s.creux, v });
    if (s.x >= sec.longueur - 0.01) {
      this.passages.push(s.t); this.danger = 0;
      if (s.section === course.sections.length - 1) { s.fini = true; if (s.t > course.barriere) { s.fini = false; s.abandon = 'barriere'; } return; }
      s.section++; s.x = 0;
      this.dire(course.sections[s.section].texte);
    }
    if (s.t > course.barriere) { s.abandon = 'barriere'; this.dire('Un bénévole t’attend, désolé pour de vrai. La barrière horaire est passée.', 'mal'); }
  }

  abandonner() { if (!this.etat.fini) { this.demande = null; this.etat.abandon = 'choix'; this.dire('Tu décroches le dossard. Il faut aussi savoir faire ça.', 'voix'); } }

  resultat(): ResultatCourse {
    const s = this.etat;
    return { fini: s.fini, abandon: s.abandon, temps: s.t, place: s.fini ? placePour(this.e.course, s.t) : this.e.course.peloton.taille, etat: s, messages: this.messages, trace: this.trace, passages: this.passages, journal: this.journal, decisions: { ...this.decisions } };
  }
}

/** Réponse automatique quand le joueur n'a rien décidé (utile aux tests et aux courses rejouées). */
export function reponseParDefaut(d: Demande, dec: Decisions): Decisions {
  if (d.genre === 'section') {
    const i = d.index, r: Decisions = { [`effort:${i}`]: dec[`effort:${i}`] ?? 'soutenu' };
    for (const c of ['style', 'manger']) if (dec[`${c}:${i}`]) r[`${c}:${i}`] = dec[`${c}:${i}`];
    return r;
  }
  const v = dec[d.cle];
  if (v && d.options.some(o => o.id === v)) return { [d.cle]: v };
  if (d.genre === 'creux') return { [d.cle]: dec['creux:*'] ?? 'decouper' };
  if (d.genre === 'ravito') return { [d.cle]: dec['ravito:*'] ?? 'boire' };
  return { [d.cle]: EVENEMENTS[d.cle.slice(3)].defaut };
}

/** Court toute la course d'un trait, avec un journal de décisions. */
export function courir(e: EntreeCourse, dec: Decisions = {}): ResultatCourse {
  const m = new MoteurCourse(e);
  while (!m.etat.fini && !m.etat.abandon) {
    m.avancer(1e9);
    if (m.demande) m.repondre(reponseParDefaut(m.demande, dec));
  }
  return m.resultat();
}
