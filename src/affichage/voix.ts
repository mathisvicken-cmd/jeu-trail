import R from '../donnees/repliques.json';
import { EVENEMENTS } from '../donnees/evenementsCourse';
import type { MoteurCourse } from '../simulation/course';
import type { Direct } from '../rendu3d/direct';
import { jeu } from './jeu';
import { reglages } from './reglages';
import type { Coureur } from '../rendu3d/coureur';
import { accorder, apprendre, audible, ouverture, parler, taire } from './sons';
import { DUREE, TOP } from './voixTable';
/** Les voix : une seule personne parle à la fois, et ce qu'elle dit s'écrit en bas de l'image. */
export interface Replique { qui: string; voix: string; texte: string }
export const REPLIQUES = R as Record<string, Replique>;
/** Ce qui se dit en ce moment. */
export let parole: { id: string; qui: string; texte: string } | null = null;
let rang = -1, tour = 0;
const n = (prefixe: string): string[] => Object.keys(REPLIQUES).filter(k => k.startsWith(`${prefixe}.`) && /^\d+$/.test(k.slice(prefixe.length + 1)));
const dernier = new Map<string, string>();
/** Une réplique au hasard d'une famille (« public », « ravito »…), jamais deux fois de suite la même. */
export function auHasard(prefixe: string, si: (r: Replique, id: string) => boolean = () => true): string { const l = n(prefixe).filter(k => si(REPLIQUES[k], k)), m = l.length > 1 ? l.filter(x => x !== dernier.get(prefixe)) : l, x = m[Math.floor(Math.random() * m.length)] ?? ''; dernier.set(prefixe, x); return x; }
/** Fait parler quelqu'un. `priorite` : 0 bavardage, 1 rencontre, 2 speaker. On ne coupe la parole que si c'est plus important. */
/** Accorde ce qui s'écrit : à l'oreille, c'est pareil. */
const accord = (t: string) => (jeu.partie?.carriere.coureur.femme ? t.replace('Je t’ai vu ', 'Je t’ai vue ').replace('le voilà, dossard', 'la voilà, dossard') : t);
export function dire(id: string, o: { priorite?: number; volume?: number; place?: number; voute?: boolean; fin?: () => void } = {}): boolean {
  const r = REPLIQUES[id], p = o.priorite ?? 1; if (!r || !reglages.voix || !audible() || (parole && p <= rang)) return false; const t = ++tour; taire(); parole = null; rang = p;
  parler(id, { volume: o.volume ?? 1, place: o.place ?? 0, micro: r.qui === 'Le speaker', fil: r.voix === 'noé' && !id.startsWith('banc.'), voute: o.voute, debut: () => { if (t === tour) { parole = { id, qui: r.qui, texte: accord(r.texte) }; jeu.dessiner(); } }, fin: () => { if (t === tour) { parole = null; rang = -1; jeu.dessiner(); o.fin?.(); } } }); return true;
}
/** Une réplique qu'on peut lire même sans l'entendre : le texte reste le temps qu'il faudrait pour la dire. */
export function direOuLire(id: string, texte = REPLIQUES[id]?.texte ?? '', o: Parameters<typeof dire>[1] = {}): void {
  if (dire(id, o)) return; const r = REPLIQUES[id]; if (!r || parole) return; const t = ++tour; parole = { id, qui: r.qui, texte: accord(texte) }; jeu.dessiner(); setTimeout(() => { if (t === tour) { parole = null; jeu.dessiner(); } }, 1000 * (DUREE[id] ?? 3));
}
export function chut(): void { tour++; parole = null; rang = -1; taire(); }
/** Le speaker compte avant le départ. Rend le temps à attendre avant « Partez », en millisecondes. */
export function compter(): number { const id = auHasard('parti'); return TOP[id] && dire(id, { priorite: 3 }) ? TOP[id] * 1000 : 0; }

/** L'échange qui suit une réponse : la première phrase, puis `.b`, puis `.c`. Quand c'est le coureur qui parle, l'identifiant finit par `.H` ou `.F`. */
export function echangeDe(base: string, femme: boolean): string[] { const S = femme ? '.F' : '.H', un = (k: string) => (REPLIQUES[k] ? k : REPLIQUES[k + S] ? k + S : ''); return ['', '.b', '.c'].map(x => un(base + x)).filter(Boolean); }
/** Vrai pendant que le coureur parle : on ne halète pas en même temps qu'on parle. */
export const jeParle = (): boolean => !!parole && deSoi(parole.id);
const deSoi = (id: string) => REPLIQUES[id]?.qui === 'Toi';

/** Les répliques des scènes écrites d'avance. */
const ECRIT = /^(fin|adieu|ligne|air)\./;
/** Qui parle, et quand, pendant une course. */
export class Dialogues {
  private cle = ''; private lus: number; private files: { id: string; dans: number; priorite: number }[] = []; private repit = 13; private chutes: number; private creux = false; private dits = new Set<string>(); private depart = 0; private lieu = '';
  /** Phrases de l'échange en cours, dans l'ordre. */ private suite: string[] = []; private lance = false; private silence = 0; private attente = 0; private enCours = false;
  /** Personne ne bavarde entre deux rencontres : les scènes écrites d'avance. */ seul = false;
  constructor(private D: Direct, private m: MoteurCourse) { this.lus = m.journal.length; this.chutes = m.etat.chutes; if (m.etat.d > 0) this.dits.add('depart'); D.echange = () => this.suite.length > 0 || this.enCours; }
  private get genre() { return this.m.e.coureur.femme ? 'F' : 'H'; }
  /** Dans quel état il parle : frais, à la peine, ou à bout. L'effort du moment, la pente et ce qu'il lui reste décident. */
  private etatVoix(): 'f' | 'p' | 'b' { const e = this.m.etat, s = this.m.e.course.sections[e.section], pe = s ? s.denivele / s.longueur : 0, fatigue = 1 - e.reserve, dur = e.part + Math.max(0, pe) * 0.7 + fatigue * 0.16; return e.creux || e.reserve < 0.2 ? 'b' : dur > 0.93 || e.reserve < 0.38 ? 'p' : 'f'; }
  /** Une chose qu'il se dit, avec la voix de son état ; s'il n'a rien à dire dans cet état, la voix la plus proche. */
  private moi(k: string) { const g = `.${this.genre}`, l = Object.keys(REPLIQUES).filter(x => x.startsWith(`moi.${k}.`) && x.endsWith(g)), e = this.etatVoix(), de = (c: string) => l.filter(x => x.split('.')[2][0] === c); for (const c of { f: 'fpb', p: 'pfb', b: 'bpf' }[e]) { const q = de(c), n = q.filter(x => !this.dits.has(x)), m = n.length ? n : q; if (m.length) return m[Math.floor(Math.random() * m.length)]; } return ''; }
  private file(id: string, dans: number, priorite = 1) { if (REPLIQUES[id]) this.files.push({ id, dans, priorite }); }
  private unefois(k: string, f: () => void) { if (!this.dits.has(k)) { this.dits.add(k); f(); } }
  /** Volume et côté de la voix, d'après la place de la personne dans l'image. */
  private oreille(id: string): { volume: number; place: number } { const q = deSoi(id) || REPLIQUES[id]?.qui === 'Le speaker' ? null : this.D.monde.plateaux[this.lieu]?.orateur(id), e = q && this.D.monde.voixDe(q.x, q.z); return e ? { volume: e.v, place: e.place } : { volume: deSoi(id) ? 0.88 : 0.95, place: 0 }; }
  /** Celui dont les lèvres bougent, et de combien. */ private levres: { id: string; c: Coureur | null; v: number } = { id: '', c: null, v: 0 }; private bavard: { id: string; c: Coureur } | null = null;
  private remuer(dt: number) {
    const L = this.levres, id = parole?.id ?? ''; if (id !== L.id) { L.c?.parler(0); L.id = id; L.v = 0; L.c = !id ? null : deSoi(id) ? this.D.monde.heros : id === this.bavard?.id ? this.bavard.c : id.startsWith('ev.') || ECRIT.test(id) ? this.D.monde.plateaux[this.lieu]?.bouche(id) ?? null : null; }
    if (!L.c) return; const b = ouverture() * 0.72; L.v += (b - L.v) * (1 - Math.exp(-(b > L.v ? 34 : 20) * dt)); L.c.parler(L.v);
  }
  /** Un échange à dire maintenant, par les gens de cette rencontre. */
  repliquer(l: string[], prefixe: string) { this.suite = reglages.voix && audible() ? l : []; this.lance = false; this.silence = 0; this.attente = 0; this.lieu = prefixe; apprendre(...this.suite); }
  /** Chacun son tour, avec le petit silence de quelqu'un qui réfléchit. */
  private converser(dt: number) {
    if (!this.suite.length || this.enCours) return; if (!this.lance) { this.attente += dt; if (!this.D.dit && this.D.enAction && this.attente < 25) return; this.lance = true; }
    if ((this.silence -= dt) > 0) return; const id = this.suite[0]; if (dire(id, { priorite: 1, ...this.oreille(id), voute: id.startsWith('ev.tunnel.crier'), fin: () => { this.enCours = false; this.silence = 0.22 + 0.25 * Math.random(); } })) { this.enCours = true; this.suite.shift(); this.attente = 0; } else if ((this.attente += dt) > 9) this.suite = [];
  }
  maj(dt: number, pause: boolean, q: MoteurCourse['demande']): void {
    this.remuer(dt); if (pause) return; const { D, m } = this, e = m.etat, total = m.total;
    // Dans une scène écrite, chacun parle au moment écrit dans la scène, et passe devant le bavardage.
    for (const id of D.paroles.splice(0)) { this.lieu = 'arrivee'; this.suite = []; this.files = []; direOuLire(id, undefined, { priorite: 3, ...this.oreille(id) }); } if (parole && ECRIT.test(parole.id)) { const o = this.oreille(parole.id); accorder(o.volume, o.place); }
    if (D.scene) return;
    // Le son n'est permis qu'après un premier clic : l'accueil du speaker attend, sans insister.
    if (e.d === 0 && !this.dits.has('depart')) { if ((this.depart += dt) > 1.6 && dire(auHasard('depart'), { priorite: 2, volume: 0.85 })) this.dits.add('depart'); return; }
    if (parole?.id.startsWith('ev.')) { const o = this.oreille(parole.id); accorder(o.volume, o.place); }
    // On vous parle pendant que vous approchez : la phrase se termine quand la question se pose.
    const a = q ? null : D.approche; if (a) { const id = `ev.${a.id}.0`, l = DUREE[id]; if (l) { if (a.dans < l + 5) apprendre(id); if (a.dans < l - 0.15 && !this.dits.has(id) && !D.echange?.()) { this.lieu = a.id; if (dire(id, { priorite: 1, ...this.oreille(id) })) this.dits.add(id); } } }
    if (q && q.cle !== this.cle) {
      this.cle = q.cle; const id = q.cle.slice(3), dit = `ev.${id}.0`;
      if (q.genre === 'evenement') { this.lieu = id; if (!this.dits.has(dit)) { this.dits.add(dit); this.file(dit, 0.1); } apprendre(...q.options.flatMap(o => echangeDe(`ev.${id}.${o.id}`, !!m.e.coureur.femme))); }
      else if (q.genre === 'creux') this.file(this.moi(this.creux ? 'creux2' : 'creux'), 0.3);
      else if (q.genre === 'ravito') this.file(auHasard('ravito'), 0.2);
    }
    if (m.journal.length > this.lus) for (const j of m.journal.slice(this.lus)) {
      this.lus++; const id = j.cle.slice(3), c = j.choix ?? ''; this.files = [];
      if (j.genre === 'evenement') { const base = `ev.${id}.${c}`, loupe = EVENEMENTS[id]?.choix.find(x => x.id === c)?.rate, rate = !!loupe && m.messages.some(x => x.texte === loupe.effet.texte); this.repliquer(echangeDe(rate ? `${base}.rate` : base, !!m.e.coureur.femme), id); }
      else if (j.genre === 'ravito') this.repliquer(c === 'traverser' ? [] : [c === 'banc' ? 'ravito.banc' : 'ravito.boire'], '');
      else if (j.genre === 'creux') this.creux = true;
    }
    this.converser(dt); for (const x of D.mots.splice(0)) this.file(this.moi(x), 0);
    if (e.chutes > this.chutes) { this.chutes = e.chutes; this.file(this.moi('chute'), 0.9); }
    for (const f of [...this.files]) if ((f.dans -= dt) <= 0) { if ((!this.enCours && dire(f.id, { priorite: f.priorite, ...this.oreille(f.id) })) || f.dans < -3) this.files.splice(this.files.indexOf(f), 1); }
    if (D.arrive) { D.duel.faits.length = 0; this.unefois('arrivee', () => this.file(e.t >= m.e.course.qualification ? 'arrivee.rate' : e.t < m.e.course.qualification * 0.93 ? 'arrivee.record' : auHasard('arrivee'), 1.3, 2)); return; }
    // Le 118 ne passe jamais sans un mot ; dans le sprint, il parle avant de partir.
    for (const f of D.duel.faits.splice(0)) { const x = auHasard(`rival.${f}`, (_, k) => !this.dits.has(k)); if (x && !this.enCours && !q && !D.enAction) { const l = D.duel.autre, o = l ? D.monde.voixDe(l.c.foulee.racine.position.x, l.c.foulee.racine.position.z) : { v: 0.8, place: 0 }; direOuLire(x, undefined, { priorite: 2, volume: Math.max(0.6, o.v), place: o.place }); this.dits.add(x); this.bavard = l && { id: x, c: l.c }; this.files = []; } }
    if (this.seul || q || m.demande || D.enVol || D.enAction || this.files.length || D.echange?.()) return; const reste = total - D.d;
    if (reste < 260) this.unefois('apprendre', () => apprendre('dernier', 'annonce.1', 'annonce.2', 'arrivee.1', 'arrivee.2', 'fin.medaille', 'fin.boire', 'fin.ines', 'fin.tel', 'fin.noe', `fin.moi.${this.genre}`, ...(D.adieu ? ['adieu.1', 'adieu.2', `adieu.moi.${this.genre}`, 'adieu.3'] : []))); if (reste < 205) this.unefois('fin', () => this.file(this.moi('fin'), 0.2)); if (reste < 152) this.unefois('dernier', () => this.file('dernier', 0.1, 2)); if (reste < 72) this.unefois('annonce', () => this.file(auHasard('annonce'), 0.1, 2)); if (reste < 260) return;
    if (this.creux && !e.creux) this.unefois('remonte', () => this.file(this.moi('remonte'), 1.5));
    // Entre deux rencontres : le public près des villages, les autres coureurs ailleurs, et soi-même. Personne ne bavarde juste avant qu'on vous interpelle.
    if ((this.repit -= dt) > 0 || (a && a.dans < (DUREE[`ev.${a.id}.0`] ?? 0) + 7)) return; this.repit = 9 + 10 * Math.random(); const pres = D.d < 260 && D.d > 25, voisin = D.monde.voisin();
    if (pres) { const b = D.monde.badaud(); if (!b) { this.repit = 2; return; } const x = auHasard('public', (r, k) => r.voix === b.qui && !this.dits.has(k)), o = D.monde.voixDe(b.x, b.z); if (dire(x, { priorite: 0, volume: Math.max(0.55, o.v), place: o.place })) { this.bavard = b.c && { id: x, c: b.c }; this.dits.add(x); } else this.repit = 2; return; }
    if (voisin && Math.random() < 0.55) { const x = auHasard('peloton', (r, k) => r.qui.startsWith('Une') === voisin.femme && !this.dits.has(k)); if (dire(x, { priorite: 0, volume: voisin.v, place: voisin.place })) { this.bavard = { id: x, c: voisin.c }; this.dits.add(x); } return; }
    const s = m.e.course.sections[e.section], pe = s.denivele / s.longueur, ef = m.decisions[`effort:${e.section}`];
    const mot = this.moi(e.perteEau > 1.9 && Math.random() < 0.5 ? 'soif' : e.reserve < 0.34 ? 'mal' : Math.random() < 0.3 && e.reserve > 0.6 ? 'bien' : pe > 0.07 ? 'montee' : pe < -0.06 ? 'descente' : ef === 'facile' ? 'doux' : ef === 'dur' || ef === 'bloc' ? 'fort' : 'moyen'); if (this.dits.has(mot)) { this.repit = 5; return; } if (dire(mot, { priorite: 0, volume: 0.75 })) this.dits.add(mot);
  }
  /** Ce qu'on se dit en repartant d'une étape. */
  etape(effort: string, mange: boolean): void { const mot = this.moi(({ facile: 'doux', dur: 'fort', bloc: 'fort' } as Record<string, string>)[effort] ?? 'moyen'); if (this.m.etat.d > 0 && !mange && !this.dits.has(mot) && Math.random() < 0.6) { this.dits.add(mot); this.file(mot, 0.9, 1); } }
  fermer() { this.levres.c?.parler(0); chut(); this.files = []; this.suite = []; }
}
