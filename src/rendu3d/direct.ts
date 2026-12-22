import { longueurTotale, pente, type MoteurCourse } from '../simulation/course';
import type { Coureur, Course, Meteo } from '../simulation/types';
import { AMBIANCES } from './ciel';
import type { Allures } from './coureur';
import type { Allure } from './foulee';
import type { Milieu, Troncon } from './parcours';
import { Monde, type Lieu, type Qualite } from './scene';

/**
 * La course en direct. On ne montre qu'un mètre sur dix : 10,4 km tiennent en 1 040 m de sentier, courus à vitesse naturelle.
 * Chaque mètre affiché a la pente, le milieu et l'allure du vrai kilométrage ; la simulation reste seule juge.
 */
export const ECHELLE = 10, ELAN = 26, FIN = 44;
export function lieuDe(c: Course): Lieu {
  const virages: Record<Milieu, number> = { village: 0.55, foret: 1.3, pierrier: 1.35, crete: 0.75, alpage: 1.1 }, troncons: Troncon[] = [{ longueur: ELAN, pente: 0.01, milieu: 'village', virages: 0.3 }], ravitos: number[] = [], villages: [number, number][] = []; let s = ELAN;
  c.sections.forEach((x, i) => {
    const l = x.longueur / ECHELLE, der = i === c.sections.length - 1, k = der ? Math.min(60, l * 0.4) : 0, f = (u0: number) => (u: number) => pente(c, i, Math.min(x.longueur, (u0 + u) * ECHELLE));
    troncons.push({ longueur: l - k, pente: f(0), milieu: x.paysage, virages: virages[x.paysage] }); if (der) troncons.push({ longueur: k, pente: f(l - k), milieu: 'village', virages: 0.4 });
    if (x.paysage === 'village') villages.push([Math.max(3, i ? s : 3), s + l]); if (der) villages.push([s + l - k + 6, s + l + FIN - 6]); s += l; if (x.ravito) ravitos.push(s - 1);
  });
  troncons.push({ longueur: FIN, pente: 0, milieu: 'village', virages: 0.3 }); const tot = longueurTotale(c) / ECHELLE;
  return { troncons, graine: 11, depart: ELAN + 3.6, arrivee: ELAN + tot, ravitos, villages, bornes: Array.from({ length: Math.floor(longueurTotale(c) / 1000) }, (_, i) => [ELAN + ((i + 1) * 1000) / ECHELLE, String(i + 1)] as [number, string]), monde: s => { const u = (s - ELAN) / tot; return u < 0.12 ? 1 : u < 0.22 ? 0.6 : u > 0.88 ? 0.3 : 0.38; } };
}
export const moment = (m: Meteo) => (m.pluie ? 'pluie' : m.temperature < 12 ? 'frais' : 'matin');

/** De la fiche du coureur à sa silhouette en 3D. */
export function habiller(a: Pick<Coureur, 'tenue' | 'peau' | 'coiffure'> & { femme?: boolean }): Allures {
  const femme = !!a.femme, coiffure = femme ? ({ court: 'bob01', long: 'braid01', boucle: 'afro01', casquette: 'ponytail01' } as const)[a.coiffure] ?? 'ponytail01' : ({ court: 'short02', long: 'short04', boucle: 'afro01', casquette: 'short02' } as const)[a.coiffure] ?? 'short02';
  return { femme, peau: a.peau, tenue: a.tenue, short: '#22303a', gilet: '#1f5560', accent: '#f2b632', chaussures: a.tenue === '#f2b632' ? '#e4572e' : '#f2b632', cheveux: '#46301f', casquette: a.coiffure === 'casquette', coiffure };
}

export class Direct {
  monde: Monde; s = ELAN; /** Mètres de course affichés, entre deux pas de la simulation. */ d = 0; t = 0; pret = false;
  private a: Allure = { course: 0, vitesse: 0.4, pente: 0, fatigue: 0, mains: 0 }; private temps = 1; private joues = new Set<string>(); private places: number[] = []; private elan = 0; private tic = 0; private finS = 0;
  constructor(canvas: HTMLCanvasElement, qualite: Qualite, private m: MoteurCourse) { this.monde = new Monde(canvas, qualite, lieuDe(m.e.course)); }
  async charger(avance: (p: number, q: string) => void) {
    const me = this.m.e.meteo; this.monde.ambiance = AMBIANCES[moment(me)]; await this.monde.charger(habiller(this.m.e.coureur), avance);
    this.monde.regler(this.monde.ambiance, me.pluie ? 1 : 0, 0.5 + me.vent / 30); this.caler(); this.pret = true;
  }
  /** Se replace là où en est la simulation (reprise d'une partie, ou saut au moment suivant). */
  caler() { const e = this.m.etat; this.d = e.d; this.t = e.t; this.s = ELAN + e.d / ECHELLE; this.places = []; this.monde.couper(this.s); const q = this.m.demande, tout = new Set(q?.genre === 'evenement' ? [q.cle.slice(3)] : []);
    if (!q) for (const r of this.m.prochaines()) if (this.ou(r) - this.s < 4) tout.add(r.id);
    for (const id of tout) if (!this.joues.has(id)) { this.joues.add(id); this.monde.jouer(id, this.s, this.s); } }
  private ou(r: { section: number; position: number }) { const c = this.m.e.course; let d = 0; for (let i = 0; i < r.section; i++) d += c.sections[i].longueur; return ELAN + (d + r.position * c.sections[r.section].longueur) / ECHELLE; }

  /** Une image. Fait avancer la simulation au rythme des mètres courus à l'écran. */
  image(dt: number, o: { pause: boolean; rythme: number }) {
    const m = this.m, e = m.etat, p = this.monde.parcours, a = this.a, ligne = e.d === 0 && !!m.demande, arrive = e.fini, d = Math.min(dt, 0.1);
    // Pendant une décision, le monde ralentit jusqu'à presque s'arrêter, sans se figer tout à fait.
    const vise = o.pause ? 0 : m.demande && !ligne ? 0.05 : 1; this.temps += (vise - this.temps) * (1 - Math.exp(-(vise < this.temps ? 3.2 : 2) * d)); if (o.pause && this.temps < 0.02) this.temps = 0;
    const w = d * this.temps, vers = (x: number, but: number, r: number) => x + (but - x) * (1 - Math.exp(-r * w)), pe = (p.lire(p.h, this.s + 2.2) - p.lire(p.h, this.s - 1.4)) / 3.6;
    if (!ligne && !e.abandon) {
      const v = arrive ? Math.max(0, 1.9 - 0.17 * (this.s - this.finS)) : Math.min(5.2, Math.max(0.55, e.vitesse || 2.4)), marche = arrive ? v < 1.7 : e.vitesse ? e.marche : false;
      a.pente = vers(a.pente, pe, 3); a.course = vers(a.course, marche ? 0 : 1, 2.4); a.vitesse = vers(a.vitesse, v, arrive ? 2.5 : 1.7); a.mains = vers(a.mains, marche && pe > 0.13 && !arrive ? 1 : 0, 2.2);
      a.fatigue = vers(a.fatigue, Math.min(1, 0.05 + 0.72 * (1 - e.reserve) ** 1.4 + (e.creux ? 0.38 : 0) + e.casse * 0.25), 0.8);
      const avant = this.s; this.s += a.vitesse * w * o.rythme; if (m.demande) this.s = Math.min(this.s, ELAN + e.d / ECHELLE + 5);
      if (!arrive && !m.demande) { this.d += (this.s - avant) * ECHELLE; const but = Math.max(this.d, (this.s - ELAN) * ECHELLE); this.d = but; while (e.d < but && !m.demande && !e.fini && !e.abandon) m.avancer(0.01); if (e.fini) this.finS = this.s; }
      const retard = Math.max(0, e.d - this.d); this.t = Math.max(this.t, e.t - retard / Math.max(0.5, e.vitesse || 2)); if (e.fini) this.t = e.t;
    }
    if (!ligne && !arrive) for (const r of m.prochaines()) { const sR = this.ou(r), k = sR - this.s; if (this.joues.has(r.id) || k > (COURENT.has(r.id) ? 26 : 95)) continue; this.joues.add(r.id); if (k > 3) this.monde.jouer(r.id, sR, this.s); }
    this.tic += dt; if (this.tic > 1) { this.tic = 0; this.places.push(m.place()); if (this.places.length > 12) this.places.shift(); this.elan = Math.max(-1, Math.min(1, (this.places[0] - this.places.at(-1)!) / 8)); }
    const debout = ligne || !!e.abandon || (arrive && a.vitesse < 0.35);
    this.monde.image({ s: Math.min(this.s, p.longueur - 6), allure: a, statique: debout, joie: arrive ? 1 : 0, elan: this.elan }, dt, this.temps * o.rythme);
  }
  fermer() { this.monde.fermer(); }
}
const COURENT = new Set(['rival', 'ananas', 'compagnon', 'soif', 'debutant', 'batonscoup', 'train']);
