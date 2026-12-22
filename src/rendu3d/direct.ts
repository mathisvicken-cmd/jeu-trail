import { longueurTotale, pente, type MoteurCourse } from '../simulation/course';
import type { Coureur, Course, Meteo } from '../simulation/types';
import { AMBIANCES } from './ciel';
import type { Allures } from './coureur';
import type { Allure } from './foulee';
import type { Milieu, Troncon } from './parcours';
import { Monde, tranche, VOILE, type Fenetre, type Lieu, type Qualite } from './scene';

/**
 * La course en direct, à taille réelle : un mètre affiché est un mètre couru, et le parcours est une vraie boucle dans la montagne.
 * On joue les moments décisifs à vitesse naturelle ; entre deux, la caméra survole le sentier pendant que les kilomètres défilent.
 * La simulation reste seule juge : le vol ne fait que montrer ce qu'elle calcule.
 */
export const ELAN = 26, FIN = 44, /** Rue du village au départ, et à l'arrivée. */ RUE = [900, 480] as const;
export function lieuDe(c: Course): Lieu {
  const virages: Record<Milieu, number> = { village: 0.5, foret: 1.3, pierrier: 1.35, crete: 0.75, alpage: 1.1 }, troncons: Troncon[] = [{ longueur: ELAN, pente: 0.01, milieu: 'village', virages: 0.2 }], ravitos: number[] = [], villages: [number, number][] = []; let s = ELAN;
  c.sections.forEach((x, i) => {
    const l = x.longueur, der = i === c.sections.length - 1, f = (u0: number) => (u: number) => pente(c, i, Math.min(l, u0 + u)), ajoute = (de: number, a: number, milieu: Milieu) => { if (a > de) troncons.push({ longueur: a - de, pente: f(de), milieu, virages: virages[milieu] }); };
    // Un village n'est pas une rue d'un kilomètre et demi : passé les dernières maisons, on longe les prés.
    const rue = x.paysage === 'village' ? Math.min(l, RUE[0]) : 0, bout = der ? l - Math.min(RUE[1], l * 0.4) : l; ajoute(0, rue, 'village'); ajoute(rue, bout, x.paysage === 'village' ? 'alpage' : x.paysage); ajoute(bout, l, 'village');
    if (rue) villages.push([Math.max(3, i ? s : 3), s + rue]); if (der) villages.push([s + bout + 6, s + l + FIN - 6]); s += l; if (x.ravito) ravitos.push(s - 1);
  });
  troncons.push({ longueur: FIN, pente: 0, milieu: 'village', virages: 0.2 }); const tot = longueurTotale(c);
  return { troncons, graine: 11, boucle: true, depart: ELAN + 3.6, arrivee: ELAN + tot, ravitos, villages, bornes: Array.from({ length: Math.floor(tot / 1000) }, (_, i) => [ELAN + (i + 1) * 1000, String(i + 1)] as [number, string]), monde: s => { const u = (s - ELAN) / tot; return u < 0.05 ? 1 : u < 0.2 ? 0.6 : u > 0.94 ? 0.3 : 0.38; } };
}
export const moment = (m: Meteo) => (m.pluie ? 'pluie' : m.temperature < 12 ? 'frais' : 'matin');

/** De la fiche du coureur à sa silhouette en 3D. */
export function habiller(a: Pick<Coureur, 'tenue' | 'peau' | 'coiffure'> & { femme?: boolean }): Allures {
  const femme = !!a.femme, coiffure = femme ? ({ court: 'bob01', long: 'braid01', boucle: 'afro01', casquette: 'ponytail01' } as const)[a.coiffure] ?? 'ponytail01' : ({ court: 'short02', long: 'short04', boucle: 'afro01', casquette: 'short02' } as const)[a.coiffure] ?? 'short02';
  return { femme, peau: a.peau, tenue: a.tenue, short: '#22303a', gilet: '#1f5560', accent: '#f2b632', chaussures: a.tenue === '#f2b632' ? '#e4572e' : '#f2b632', cheveux: '#46301f', casquette: a.coiffure === 'casquette', coiffure };
}

/** Sous cette distance, on y va en courant plutôt qu'en volant. */
const SAUT = 70;
interface Cible { pos: number; deb: number }

export class Direct {
  /** Marge avant et après un moment, en mètres : quelques secondes d'effort, donc plus court quand on marche. */
  private get marge() { const v = Math.min(5, Math.max(1, this.m.etat.vitesse || 2.5)); return { section: Math.min(15, 5 + v * 3), rencontre: Math.min(24, 12 + v * 3.5), fin: 95, apres: Math.min(30, 6 + v * 7) }; }
  monde: Monde; s = ELAN; /** Mètres courus à l'écran, entre deux pas de la simulation. */ d = 0; t = 0; pret = false; /** Nuage devant l'objectif, 0 à 1. */ voile = 0;
  private a: Allure = { course: 0, vitesse: 0.4, pente: 0, fatigue: 0, mains: 0 }; private temps = 1; private joues = new Set<string>(); private places: number[] = []; private elan = 0; private tic = 0; private finS = 0;
  /** Le moment en cours se termine ici. */ private jusque = 50; private vol: { t: number; duree: number; d0: number; t0: number; d1: number; t1: number; pose: boolean } | null = null;
  private suivante: { s: number; f: Fenetre | null; rendre: ReturnType<typeof tranche>; promesse: Promise<void> } | null = null; private clos = false; private joue = 0;
  constructor(canvas: HTMLCanvasElement, qualite: Qualite, private m: MoteurCourse) { this.monde = new Monde(canvas, qualite, lieuDe(m.e.course)); }
  async charger(avance: (p: number, q: string) => void) {
    const me = this.m.e.meteo, e = this.m.etat; this.monde.ambiance = AMBIANCES[moment(me)]; await this.monde.charger(habiller(this.m.e.coureur), avance, e.d ? ELAN + e.d : undefined);
    this.monde.regler(this.monde.ambiance, me.pluie ? 1 : 0, 0.5 + me.vent / 30); this.placer(); this.pret = true;
  }
  /** Se replace là où en est la simulation (reprise d'une partie). */
  private placer() {
    const e = this.m.etat; this.d = e.d; this.t = e.t; this.s = ELAN + e.d; this.jusque = e.d + this.marge.apres + 20; this.places = []; this.joue = 0; this.monde.couper(e.d ? this.s : undefined); const q = this.m.demande, tout = new Set(q?.genre === 'evenement' ? [q.cle.slice(3)] : []);
    if (!q) for (const r of this.m.prochaines()) if (this.ou(r) - this.s < 4) tout.add(r.id);
    for (const id of tout) if (!this.joues.has(id)) { this.joues.add(id); this.monde.jouer(id, this.s, this.s); }
  }
  private ou(r: { section: number; position: number }) { const c = this.m.e.course; let d = 0; for (let i = 0; i < r.section; i++) d += c.sections[i].longueur; return ELAN + d + r.position * c.sections[r.section].longueur; }
  /** Le coureur a passé la ligne à l'écran. */
  get arrive() { return this.m.etat.fini && !this.vol && this.s >= ELAN + this.m.total - 1.5; }
  /** La question attend que le coureur y soit : pas de panneau pendant un vol, ni vingt mètres trop tôt. */
  get occupe() { const e = this.m.etat; return !!this.vol || (!!this.m.demande && e.d > 0 && this.s < ELAN + e.d - 4); }
  get enVol() { return !!this.vol; }

  /** Le prochain moment à jouer : une étape, une rencontre ou l'arrivée. */
  private cible(): Cible {
    const l: Cible[] = [{ pos: this.m.total, deb: this.m.total - this.marge.fin }]; let d = 0;
    for (const x of this.m.e.course.sections) { if (d > this.d + 1) { l.push({ pos: d, deb: d - this.marge.section }); break; } d += x.longueur; }
    for (const r of this.m.prochaines()) { const pos = this.ou(r) - ELAN; if (pos > this.d + 1) l.push({ pos, deb: pos - this.marge.rencontre }); }
    return l.reduce((a, b) => (b.pos < a.pos ? b : a));
  }
  /** Construit d'avance le lieu suivant, quelques millisecondes par image. */
  private preparer(s: number, presse: boolean) {
    const p = this.suivante; if (p && Math.abs(p.s - s) < 12) { if (presse) { p.rendre.o.ms = 24; p.rendre.o.image = false; } return; }
    const o: NonNullable<typeof this.suivante> = { s, f: null, rendre: tranche(presse ? 24 : 3, !presse), promesse: Promise.resolve() }; this.suivante = o;
    const souffler = async () => { if (this.clos || this.suivante !== o) throw new Error('abandonné'); await o.rendre(); };
    o.promesse = this.monde.preparer(s, souffler).then(f => { o.f = f; }).catch(e => { if (!this.clos && this.suivante === o) { console.error(e); this.suivante = null; } });
  }
  /** Quitte ce moment pour le suivant. La simulation court jusque-là d'un trait ; si un imprévu survient en route, on se pose dessus. */
  partir(): boolean {
    const m = this.m, e = m.etat; if (this.vol || m.demande || e.fini || e.abandon) return false; const c = this.cible(); if (c.deb - this.d < SAUT) return false;
    const d0 = this.d, t0 = this.t; while (e.d < c.deb && !m.demande && !e.fini && !e.abandon) m.avancer(0.01);
    const d1 = Math.max(d0 + 1, m.demande ? Math.min(e.d - 12, c.deb) : c.deb), dist = d1 - d0;
    // Une question tout près : on y va en courant.
    if (dist < SAUT * 0.7) { this.jusque = e.d + this.marge.apres; return false; }
    this.vol = { t: 0, duree: 3.6 + Math.min(2.2, dist / 700), d0, t0, d1, t1: Math.max(t0, e.t - Math.max(0, e.d - d1) / Math.max(0.5, e.vitesse || 2)), pose: false };
    this.monde.vol = { u: 0, s1: ELAN + d1, dist }; this.preparer(ELAN + d1, true); return true;
  }
  private voler(dt: number, o: { pause: boolean; rythme: number }) {
    const v = this.vol!, M = this.monde, w = M.vol!, d = o.pause ? 0 : Math.min(dt, 0.1) * (o.rythme > 1 ? 1.35 : 1), avant = w.u; v.t += d; w.u = v.t / v.duree;
    if (!v.pose && w.u >= VOILE) {
      // Le nuage cache le changement de lieu. S'il n'est pas prêt, on attend dedans.
      w.u = VOILE; v.t = VOILE * v.duree; const f = this.suivante?.f; if (f) { M.installer(f); this.suivante = null; v.pose = true; this.s = ELAN + v.d1; M.couper(this.s); }
    }
    const u = w.u, fait = Math.min(1, Math.max(0, (u - 0.12) / 0.8)), lisse = fait * fait * (3 - 2 * fait), e = this.m.etat; this.d = v.d0 + (v.d1 - v.d0) * lisse; this.t = v.t0 + (v.t1 - v.t0) * lisse;
    this.voile = Math.max(0, Math.min(1, (u - 0.2) / 0.11)) * (1 - Math.max(0, Math.min(1, (u - VOILE - 0.015) / 0.16)));
    const vit = Math.min(5.2, Math.max(0.9, e.vitesse || 2.4)); if (v.pose) { this.a.vitesse = vit; this.a.course = e.marche ? 0 : 1; this.s = ELAN + v.d1 - vit * v.duree * (1 - Math.min(1, u)) / (o.rythme > 1 ? 1.35 : 1); } else this.s += this.a.vitesse * d;
    M.image({ s: this.s, allure: this.a, elan: this.elan }, dt, o.pause ? 0 : 1);
    if (u >= 1 && avant < 1) { this.vol = null; M.vol = null; this.voile = 0; this.d = v.d1; this.t = v.t1; this.s = ELAN + v.d1; this.temps = 1; this.joue = 0; const c = this.m.demande ? this.m.etat.d : this.cible().pos; this.jusque = c + this.marge.apres; }
  }

  /** Une image. Fait avancer la simulation au rythme des mètres courus à l'écran. */
  image(dt: number, o: { pause: boolean; rythme: number }) {
    if (this.vol) return this.voler(dt, o);
    const m = this.m, e = m.etat, p = this.monde.parcours, a = this.a, ligne = e.d === 0 && !!m.demande, arrive = this.arrive, d = Math.min(dt, 0.1), question = !!m.demande && !ligne && !this.occupe;
    // Pendant une décision, le monde ralentit jusqu'à presque s'arrêter, sans se figer tout à fait.
    const vise = o.pause ? 0 : question ? 0.05 : 1; this.temps += (vise - this.temps) * (1 - Math.exp(-(vise < this.temps ? 3.2 : 2) * d)); if (o.pause && this.temps < 0.02) this.temps = 0;
    const w = d * this.temps, vers = (x: number, but: number, r: number) => x + (but - x) * (1 - Math.exp(-r * w)), pe = (p.lire(p.h, this.s + 2.2) - p.lire(p.h, this.s - 1.4)) / 3.6;
    if (!ligne && !e.abandon) {
      if (arrive && !this.finS) this.finS = this.s;
      const v = arrive ? Math.max(0, 1.9 - 0.17 * (this.s - this.finS)) : Math.min(5.2, Math.max(0.55, e.vitesse || 2.4)), marche = arrive ? v < 1.7 : e.vitesse ? e.marche : false;
      a.pente = vers(a.pente, pe, 3); a.course = vers(a.course, marche ? 0 : 1, 2.4); a.vitesse = vers(a.vitesse, v, arrive ? 2.5 : 1.7); a.mains = vers(a.mains, marche && pe > 0.13 && !arrive ? 1 : 0, 2.2);
      a.fatigue = vers(a.fatigue, Math.min(1, 0.05 + 0.72 * (1 - e.reserve) ** 1.4 + (e.creux ? 0.38 : 0) + e.casse * 0.25), 0.8);
      this.s += a.vitesse * w * o.rythme; if (m.demande) this.s = Math.min(this.s, ELAN + e.d + 5);
      if (!arrive) { this.d = Math.min(m.total, Math.max(this.d, this.s - ELAN)); while (e.d < this.d && !m.demande && !e.fini && !e.abandon) m.avancer(0.01); }
      const retard = Math.max(0, e.d - this.d); this.t = Math.max(this.t, e.t - retard / Math.max(0.5, e.vitesse || 2)); if (arrive) this.t = e.t;
      if (!e.fini && !m.demande) {
        const c = this.cible(), bord = this.monde.fenetre?.zone ? this.monde.fenetre.s - ELAN + 105 : 1e9; if (c.deb - this.jusque < SAUT && c.pos + this.marge.apres < bord) this.jusque = Math.max(this.jusque, c.pos + this.marge.apres);
        this.joue += dt; if (this.joue > 0.6) this.preparer(ELAN + c.deb, false);
        if (this.d >= this.jusque || this.d >= bord) { if (!this.partir() && this.d >= bord) this.jusque = this.d + this.marge.apres; }
      }
    }
    if (!ligne && !arrive) for (const r of m.prochaines()) { const sR = this.ou(r), k = sR - this.s; if (this.joues.has(r.id) || k > (COURENT.has(r.id) ? 26 : 95)) continue; this.joues.add(r.id); if (k > 3) this.monde.jouer(r.id, sR, this.s); }
    this.tic += dt; if (this.tic > 1) { this.tic = 0; this.places.push(m.place()); if (this.places.length > 12) this.places.shift(); this.elan = Math.max(-1, Math.min(1, (this.places[0] - this.places.at(-1)!) / 8)); }
    const debout = ligne || !!e.abandon || (arrive && a.vitesse < 0.35);
    this.monde.image({ s: Math.min(this.s, p.longueur - 6), allure: a, statique: debout, joie: arrive ? 1 : 0, elan: this.elan }, dt, this.temps * o.rythme);
  }
  fermer() { this.clos = true; this.monde.fermer(); }
}
const COURENT = new Set(['rival', 'ananas', 'compagnon', 'soif', 'debutant', 'batonscoup', 'train']);
