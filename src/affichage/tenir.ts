import { html, nothing, svg } from 'lit-html';
/**
 * « Décider et tenir » : aux moments forts, la main suit le corps. On maintient une touche pour poser son souffle, on tape au rythme
 * des pas pour relancer, on alterne deux touches pour sprinter. Tolérant : personne n'échoue, on tient plus ou moins bien.
 */
export type Effort = 'souffle' | 'relance' | 'sprint';
export const DUREES_EFFORT: Record<Effort, number> = { souffle: 9.6, relance: 6.4, sprint: 9 };
const INSPIRE = 1.5, EXPIRE = 1.7, CYCLE = INSPIRE + EXPIRE, BATTEMENT = 0.72;
export interface Etape { /** Avancement, 0 à 1. */ u: number; /** Ce qu'on tient, 0 à 1. */ score: number; fini: boolean }
export class Tenir {
  t = 0; private bon = 0; private vu = 0; private appuye = false; private frappes: number[] = []; private dernierCote = ''; private eclat = 0; private juste = 0;
  /** `duree` : le sprint dure jusqu'à la ligne. */
  constructor(readonly quoi: Effort, readonly duree = DUREES_EFFORT[quoi]) {}
  /** Dans le souffle : 0 = vide, 1 = plein. */
  private get poumon() { const x = (this.t - 0.6) % CYCLE; return this.t < 0.6 ? 0 : x < INSPIRE ? x / INSPIRE : 1 - (x - INSPIRE) / EXPIRE; }
  private get inspire() { return this.t >= 0.6 && (this.t - 0.6) % CYCLE < INSPIRE; }
  /** Moyenne tolérante : la moitié du geste suffit pour bien faire. */
  get score(): number {
    if (this.quoi === 'souffle') return this.vu ? Math.min(1, Math.max(0, (this.bon / this.vu - 0.35) / 0.45)) : 0;
    if (this.quoi === 'relance') return Math.min(1, this.juste / (0.68 * Math.max(1, Math.floor((this.t - 0.4) / BATTEMENT))));
    return Math.min(1, this.frappes.length / Math.max(1, this.t) / 3.6);
  }
  get fini() { return this.t >= this.duree; }
  maj(dt: number): void {
    this.t += dt; this.eclat = Math.max(0, this.eclat - dt * 3); if (this.quoi !== 'souffle' || this.t < 0.6) return;
    // On laisse un quart de seconde de réaction au changement de sens.
    const x = (this.t - 0.6) % CYCLE, marge = 0.32, change = x < marge || (x > INSPIRE - marge * 0.5 && x < INSPIRE + marge); if (change) return; this.vu += dt; if (this.appuye === this.inspire) this.bon += dt;
  }
  /** Une touche s'enfonce. */
  appui(cote: string): void {
    if (this.appuye && this.quoi === 'souffle') return; this.appuye = true; if (this.quoi === 'relance') { const x = ((this.t - 0.4) / BATTEMENT) % 1, e = Math.min(x, 1 - x) * BATTEMENT; if (this.t > 0.2 && this.t - (this.frappes.at(-1) ?? -1) > BATTEMENT * 0.45) { this.frappes.push(this.t); if (e < 0.23) { this.juste++; this.eclat = 1; } } }
    if (this.quoi === 'sprint' && (cote !== this.dernierCote || cote === 'espace') && this.t - (this.frappes.at(-1) ?? -1) > 0.07) { this.frappes.push(this.t); this.dernierCote = cote; this.eclat = 1; }
  }
  relache(): void { this.appuye = false; }
  /** De combien l'effort pousse le coureur à l'écran, là, maintenant. */
  get elan(): number { return this.quoi === 'souffle' ? 0 : this.score * Math.min(1, this.t * 0.7); }
  vue() {
    const s = this.score, C = 2 * Math.PI * 52, anneau = svg`<circle class="fond" cx="70" cy="70" r="52"></circle><circle class="part" cx="70" cy="70" r="52" stroke-dasharray="${C * Math.min(1, this.t / this.duree)} ${C}" transform="rotate(-90 70 70)"></circle>`;
    if (this.quoi === 'souffle') { const r = 16 + 32 * this.poumon; return html`<div class="tenir souffle ${this.inspire ? 'inspire' : ''} ${this.appuye ? 'tient' : ''}"><svg viewBox="0 0 140 140" aria-hidden="true">${anneau}<circle class="air" cx="70" cy="70" r=${r.toFixed(1)}></circle></svg><p><b>${this.t < 0.6 ? 'Pose ton souffle' : this.inspire ? 'Maintiens' : 'Relâche'}</b><kbd>Espace</kbd></p></div>`; }
    if (this.quoi === 'relance') { const x = ((this.t - 0.4) / BATTEMENT + 1) % 1, r = 50 - 24 * x; return html`<div class="tenir relance"><svg viewBox="0 0 140 140" aria-hidden="true">${anneau}<circle class="cible" cx="70" cy="70" r="26"></circle><circle class="onde" cx="70" cy="70" r=${r.toFixed(1)} style="opacity:${(0.25 + 0.75 * x).toFixed(2)}"></circle><circle class="air" cx="70" cy="70" r=${(12 + 12 * this.eclat).toFixed(1)}></circle></svg><p><b>Relance ! Tape au rythme des pas</b><kbd>Espace</kbd></p></div>`; }
    return html`<div class="tenir sprint"><p class="touches"><kbd class=${this.dernierCote === 'gauche' ? 'on' : ''}>←</kbd><b>Sprinte !</b><kbd class=${this.dernierCote === 'droite' ? 'on' : ''}>→</kbd></p><i class="jus"><u style="width:${Math.round(100 * s)}%"></u></i></div>`;
  }
}
/** Note gardée quand on a préféré jouer sans ces efforts : ni punition, ni cadeau. */
export const NEUTRE = 0.55;
export const rien = nothing;
