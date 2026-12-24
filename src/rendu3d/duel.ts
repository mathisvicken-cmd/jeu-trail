import type { MoteurCourse } from '../simulation/course';
import { ecartRival } from '../simulation/rival';
import { quidam, type Autre } from './scene';
import type { Direct } from './direct';
import type { Allures } from './coureur';

/**
 * Le 118, le reste du temps. Quand l'écart est petit, il est là pour de vrai : devant, on voit ses chaussettes ; derrière, on l'entend siffler.
 * Il ne ment jamais sur l'écart : sa place sur le sentier suit celle que calcule la simulation.
 */
export const LUI: Partial<Allures> = { femme: false, coiffure: 'afro01', peau: '#a86f48', cheveux: '#1d1713', tenue: '#7a9a4c', gilet: '#22333b', short: '#20262c', accent: '#f0c93a', chaussures: '#e8543a', chaussettes: '#f7c81e', casquette: false, dossard: 118, figure: { traits: [0.35, 0.6, 0.2, -0.5], barbe: 0.55 } };
/** À moins de tant de secondes, on se voit. */
const VUE = 24;
export class Duel {
  autre: Autre | null = null; /** Écart affiché (s), qui glisse sans à-coup. */ ecart = 0; /** Il vient de se passer quelque chose entre vous. */ readonly faits: ('passe' | 'double' | 'sprint')[] = [];
  private k = 0; private devant = 0; private repos = 0; private neuf = true; private vole = false; private calme = 0;
  constructor(private D: Direct, private m: MoteurCourse) {}
  /** On le connaît : il s'est montré, ou la course est assez avancée pour qu'on l'ait repéré. */
  get connu(): boolean { return !!this.m.rivalVu || this.D.d > this.m.total * 0.3; }
  /** Au coude à coude, dans la dernière ligne droite. */ coude = false;
  /** Une rencontre écrite avec lui est en cours ou va l'être : c'est elle qui le montre. */
  private get ecrit(): boolean {
    if (this.scene_()) return true; if (['ev:rival', 'ev:ananas'].includes(this.m.demande?.cle ?? '')) return true;
    return this.m.prochaines().some(r => (r.id === 'rival' || r.id === 'ananas') && this.D.vers(r) < 130);
  }
  /** Celui que la rencontre a posé sur le sentier, tant qu'il y est. */
  private scene_(): Autre | null { const P = this.D.monde.plateaux; for (const id of ['rival', 'ananas']) { const a = P[id]?.court.ananas; if (a?.la && a !== this.autre && Math.abs(a.s - this.D.s) < 130) return a; } return null; }
  private partir() { const a = this.autre; if (!a) return; a.role = { sR: 0, k0: 0, k1: 0, s0: 0, apres: a.s > this.D.s ? 1.35 : 0.5, marche: false, d: a.d, fin: 1e9 }; this.autre = null; }
  maj(w: number): void {
    const { D, m } = this, e = m.etat, v = Math.max(1.2, D.vitesse || e.vitesse || 2.5), reste = m.total - D.d; let but = ecartRival(m, Math.min(D.d, e.d), Math.min(D.t || e.t, e.t));
    if (D.arrive) return; if (this.neuf) { this.neuf = false; this.ecart = but; this.devant = Math.sign(but); }
    // Dans la dernière ligne droite, un écart rattrapable se resserre : ils finissent épaule contre épaule.
    this.coude = this.connu && !D.enVol && reste < 190 && Math.abs(but) < 45 && !m.decisions['tenir:rival']; if (this.coude) but = Math.sign(but || 1) * Math.max(0.12, Math.abs(but) * Math.max(0, (reste - 95) / 95) ** 1.5);
    this.calme = Math.max(0, this.calme - w); this.ecart += (but - this.ecart) * (1 - Math.exp(-(D.enVol ? 3 : this.calme ? 0.09 : Math.abs(but - this.ecart) > 25 ? 3 : 0.7) * w)); if (D.enVol) { this.autre = null; this.vole = true; return; }
    // Il t'a passé (ou l'inverse) pendant le survol : on se pose juste avant, pour le voir arriver.
    if (this.vole) { this.vole = false; const q = Math.sign(but); if (this.connu && q && q !== this.devant && reste > 230) { this.ecart = -q * 1.6; this.calme = 9; this.repos = 0; } else this.devant = q; }
    const s = Math.sign(this.ecart); if (this.repos > 0) this.repos -= w; if (s && s !== this.devant && Math.abs(this.ecart) > 0.1 && !this.coude) { this.devant = s; if (this.connu && this.repos <= 0) { this.faits.push(s > 0 ? 'double' : 'passe'); this.repos = 9; } }
    // La scène est finie : c'est le même coureur qui continue avec nous, il ne disparaît pas.
    if (!this.autre && !D.enAction && !m.demande) { const x = this.scene_(), id = x && (D.monde.plateaux.ananas?.court.ananas === x ? 'ev:ananas' : 'ev:rival'); if (x && id && m.decisions[id]) { this.autre = x; this.k = x.s - D.s; x.role = { sR: 0, k0: this.k, k1: this.k, s0: 0, apres: 1, marche: false, d: x.d, fin: 1e9, colle: this.k }; } }
    const loin = Math.abs(this.ecart) > VUE || !this.connu, a = this.autre; if (a && (!a.la || loin || this.ecrit)) { if (a.la && !this.ecrit) this.partir(); else { a.la = false; a.c.racine.visible = false; this.autre = null; } return; }
    const vise = this.coude ? Math.max(-1.1, Math.min(1.5, -this.ecart * v - 0.1)) : this.ecart > 0 ? -Math.max(2.6, Math.min(34, this.ecart * v)) : Math.max(2.4, Math.min(75, -this.ecart * v));
    if (!a) { if (loin || this.ecrit || D.enAction || m.demande || reste < 30) return; const k = vise > 0 ? Math.max(vise, 34) : Math.min(vise, this.calme ? -9 : -16), n = D.monde.coureurAuHasard({ ...quidam(41, true), ...LUI }); Object.assign(n, { la: true, jetable: true, s: D.s + k, d: 0.7, dVise: 0.7, v: 1, role: { sR: 0, k0: k, k1: k, s0: 0, apres: 1, marche: false, d: 0.7, fin: 1e9, colle: k } }); n.c.fondu.value = 0; D.monde.autres.push(n); this.autre = n; this.k = k; return; }
    // Il remonte ou il lâche à une vitesse d'homme, jamais d'un bond.
    const pas = (this.coude ? 2.6 : 1.7) * w; this.k += Math.max(-pas, Math.min(pas, vise - this.k)); if (a.role) { a.role.colle = this.k; a.role.marche = e.marche && !this.coude && Math.abs(this.k) > 2; a.role.d = this.coude ? (D.monde.dHeros > 0 ? -0.55 : 0.75) : Math.abs(this.k) < 5 ? (D.monde.dHeros > 0 ? -0.65 : 0.75) : 0.45; }
  }
  /** L'histoire le montre ailleurs : celui-ci s'efface. */ cacher() { for (const a of this.D.monde.autres) if (a.c.look.dossard === 118) { a.la = false; a.attente = 1e9; a.role = undefined; a.c.racine.visible = false; a.c.fondu.value = 0; } this.autre = null; }
  fermer() { this.autre = null; }
}
