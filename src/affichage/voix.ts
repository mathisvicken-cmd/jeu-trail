import R from '../donnees/repliques.json';
import { EVENEMENTS } from '../donnees/evenementsCourse';
import type { MoteurCourse } from '../simulation/course';
import type { Direct } from '../rendu3d/direct';
import { jeu } from './jeu';
import { reglages } from './reglages';
import { apprendre, audible, parler, taire } from './sons';
import { TOP } from './voixTable';
/** Les voix : une seule personne parle à la fois, et ce qu'elle dit s'écrit en bas de l'image. */
export interface Replique { qui: string; voix: string; texte: string; /** Secondes entre la réponse du joueur et la réplique. */ apres?: number; enfant?: number }
export const REPLIQUES = R as Record<string, Replique>;
/** Ce qui se dit en ce moment. */
export let parole: { id: string; qui: string; texte: string } | null = null;
let rang = -1, tour = 0;
const n = (prefixe: string): string[] => Object.keys(REPLIQUES).filter(k => k.startsWith(`${prefixe}.`) && /^\d+$/.test(k.slice(prefixe.length + 1)));
const dernier = new Map<string, string>();
/** Une réplique au hasard d'une famille (« public », « ravito »…), jamais deux fois de suite la même. */
export function auHasard(prefixe: string, si: (r: Replique) => boolean = () => true): string { const l = n(prefixe).filter(k => si(REPLIQUES[k])), m = l.length > 1 ? l.filter(x => x !== dernier.get(prefixe)) : l, x = m[Math.floor(Math.random() * m.length)] ?? ''; dernier.set(prefixe, x); return x; }
/** Fait parler quelqu'un. `priorite` : 0 bavardage, 1 rencontre, 2 speaker. On ne coupe la parole que si c'est plus important. */
export function dire(id: string, o: { priorite?: number; volume?: number; place?: number; fin?: () => void } = {}): boolean {
  const r = REPLIQUES[id], p = o.priorite ?? 1; if (!r || !reglages.voix || !audible() || (parole && p <= rang)) return false; const t = ++tour; taire(); parole = null; rang = p;
  parler(id, { volume: o.volume ?? 1, place: o.place ?? 0, micro: r.qui === 'Le speaker', debut: () => { if (t === tour) { parole = { id, qui: r.qui, texte: r.texte }; jeu.dessiner(); } }, fin: () => { if (t === tour) { parole = null; rang = -1; jeu.dessiner(); o.fin?.(); } } }); return true;
}
export function chut(): void { tour++; parole = null; rang = -1; taire(); }
/** Le speaker compte avant le départ. Rend le temps à attendre avant « Partez », en millisecondes. */
export function compter(): number { const id = auHasard('parti'); return TOP[id] && dire(id, { priorite: 3 }) ? TOP[id] * 1000 : 0; }

/** Qui parle, et quand, pendant une course. */
export class Dialogues {
  private cle = ''; private lus: number; private files: { id: string; dans: number; priorite: number; place?: number }[] = []; private repit = 13; private chutes: number; private creux = false; private dits = new Set<string>(); private depart = 0;
  constructor(private D: Direct, private m: MoteurCourse) { this.lus = m.journal.length; this.chutes = m.etat.chutes; if (m.etat.d > 0) this.dits.add('depart'); }
  private moi(k: string) { return `moi${this.m.e.coureur.femme ? 'F' : 'H'}.${k}`; }
  private file(id: string, dans: number, priorite = 1, place?: number) { if (REPLIQUES[id]) this.files.push({ id, dans, priorite, place }); }
  private unefois(k: string, f: () => void) { if (!this.dits.has(k)) { this.dits.add(k); f(); } }
  maj(dt: number, pause: boolean, q: MoteurCourse['demande']): void {
    if (pause) return; const { D, m } = this, e = m.etat, total = m.total;
    // Le son n'est permis qu'après un premier clic : l'accueil du speaker attend, sans insister.
    if (e.d === 0 && !this.dits.has('depart')) { if ((this.depart += dt) > 1.6 && dire(auHasard('depart'), { priorite: 2, volume: 0.85 })) this.dits.add('depart'); return; }
    if (q && q.cle !== this.cle) {
      this.cle = q.cle; const id = q.cle.slice(3);
      if (q.genre === 'evenement') { this.file(`ev.${id}.0`, 0.35); apprendre(...q.options.map(o => `ev.${id}.${o.id}`).filter(k => REPLIQUES[k])); }
      else if (q.genre === 'creux') this.file(this.moi(this.creux ? 'creux2' : 'creux'), 0.5);
      else if (q.genre === 'ravito') this.file(auHasard('ravito'), 0.4);
    }
    if (m.journal.length > this.lus) for (const j of m.journal.slice(this.lus)) {
      this.lus++; const id = j.cle.slice(3), c = j.choix ?? '';
      if (j.genre === 'evenement') { const base = `ev.${id}.${c}`, loupe = EVENEMENTS[id]?.choix.find(x => x.id === c)?.rate, k = loupe && m.messages.some(x => x.texte === loupe.effet.texte) ? `${base}.rate` : id === 'tunnel' && m.e.coureur.femme ? 'ev.tunnel.crierF' : base; this.files = []; if (REPLIQUES[k]) this.file(k, REPLIQUES[k].apres ?? 1.5); else if (Math.random() < 0.3) this.file(this.moi('ouf'), 5); }
      else if (j.genre === 'ravito') { if (c === 'traverser') this.file(this.moi('merci'), 0.5); else { this.file(c === 'banc' ? 'ravito.banc' : 'ravito.boire', c === 'banc' ? 1.6 : 0.8); this.file(this.moi('merci'), 6.5); } }
      else if (j.genre === 'creux') this.creux = true;
    }
    if (e.chutes > this.chutes) { this.chutes = e.chutes; this.file(this.moi('chute'), 1.7); }
    for (const f of [...this.files]) if ((f.dans -= dt) <= 0) { if (dire(f.id, { priorite: f.priorite, place: f.place, volume: f.id.startsWith('moi') ? 0.85 : 1 }) || f.dans < -3) this.files.splice(this.files.indexOf(f), 1); }
    if (D.arrive) { this.unefois('arrivee', () => this.file(e.t >= m.e.course.qualification ? 'arrivee.rate' : e.t < m.e.course.qualification * 0.93 ? 'arrivee.record' : auHasard('arrivee'), 1.3, 2)); return; }
    if (q || D.enVol || D.enAction || this.files.length) return; const reste = total - D.d;
    if (reste < 190) this.unefois('fin', () => this.file(this.moi('fin'), 0.2)); if (reste < 105) this.unefois('dernier', () => this.file('dernier', 0.2, 2)); if (reste < 260) return;
    if (this.creux && !e.creux) this.unefois('remonte', () => this.file(this.moi('remonte'), 1.5));
    // Entre deux rencontres : le public près des villages, les autres coureurs ailleurs, et soi-même.
    if ((this.repit -= dt) > 0) return; this.repit = 9 + 10 * Math.random(); const pres = D.d < 260 && D.d > 25, voisin = D.monde.voisin();
    if (pres) { dire(auHasard('public'), { priorite: 0, volume: 0.8, place: Math.random() < 0.5 ? -0.6 : 0.6 }); return; }
    if (voisin && Math.random() < 0.55) { dire(auHasard('peloton', r => r.qui.startsWith('Une') === voisin.femme), { priorite: 0, volume: voisin.v, place: voisin.place }); return; }
    const s = m.e.course.sections[e.section], pe = s.denivele / s.longueur, ef = m.decisions[`effort:${e.section}`];
    dire(this.moi(e.perteEau > 1.9 && Math.random() < 0.5 ? 'soif' : e.reserve < 0.3 ? 'mal' : Math.random() < 0.3 && e.reserve > 0.6 ? 'bien' : pe > 0.07 ? 'montee' : pe < -0.06 ? 'descente' : ef === 'facile' ? 'doux' : 'moyen'), { priorite: 0, volume: 0.75 });
  }
  /** Ce qu'on se dit en repartant d'une étape. */
  etape(effort: string, mange: boolean): void { if (mange && this.m.etat.d > 0) this.file(this.moi('manger'), 0.5); else if (this.m.etat.d > 0 && Math.random() < 0.6) this.file(this.moi(({ facile: 'doux', dur: 'fort', bloc: 'fort' } as Record<string, string>)[effort] ?? 'moyen'), 0.9, 1); }
  fermer() { chut(); this.files = []; }
}
