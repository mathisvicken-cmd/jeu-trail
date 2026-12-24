import { reglages } from '../affichage/reglages';
import { equipementDe, habiller } from '../affichage/tenue';
import { DUREE } from '../affichage/voixTable';
import { EVENEMENTS } from '../donnees/evenementsCourse';
import { ALIMENTS } from '../donnees/materiel';
import { longueurTotale, pente, type MoteurCourse } from '../simulation/course';
import type { Course, Decisions, Meteo } from '../simulation/types';
import { AMBIANCES, type Ambiance } from './ciel';
import { FAUX, fauxPas, type Allure } from './foulee';
import { coutCourse } from '../simulation/physio';
import type { Milieu, Troncon } from './parcours';
import { paysDe, type Decor } from './decors';
import { DUREES } from './gestes';
import { Monde, tranche, type Etat, type Fenetre, type Lieu, type Qualite } from './scene';
import { NEUTRE, Tenir, type Effort } from '../affichage/tenir';
import { sprintGagne } from '../simulation/rival';
import { Duel } from './duel';
import { salete } from './traits';
import { ACTIONS, apresLigne, auTelephone, avantDepart, gorgee, manger, Plateau, RAVITO, REMEDES_VUS, type Pas } from './scenes';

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
  return { pays: c.id, troncons, graine: paysDe(c.id).graine, boucle: true, depart: ELAN + 4.6, arrivee: ELAN + tot, ravitos, villages, bornes: Array.from({ length: Math.floor(tot / 1000) }, (_, i) => [ELAN + (i + 1) * 1000, String(i + 1)] as [number, string]), monde: s => { const u = (s - ELAN) / tot; return u < 0.05 ? 1 : u < 0.2 ? 0.6 : u > 0.94 ? 0.3 : 0.38; } };
}
/** La lumière du jour : l'heure et la météo, à la façon du pays. */
export function lumiereDe(m: Meteo, D: Decor): Ambiance { const b = m.pluie ? 'mauvais' : m.temperature < 12 && !D.neige ? 'frais' : 'beau'; return { ...AMBIANCES[{ mauvais: 'pluie', frais: 'frais', beau: 'matin' }[b]], ...D.ambiances[b] }; }

/** De la fiche du coureur à sa silhouette en 3D. */
export { habiller };

/** Sous cette distance, on y va en courant plutôt qu'en volant. */
const SAUT = 70;
/** Une réponse en train de se voir : la suite des pas, et l'endroit d'où on compte les distances. */
interface Action { pas: Pas[]; i: number; t: number; ancre: number; neuf: boolean; plateau: Plateau; /** Pas où la réponse se dit, et à quelle seconde. */ quand: [number, number]; dit: boolean; mot: boolean }
/** Il boit ou il mange : le bruit attend que ça touche les lèvres. */
const bouche = (q: Pas) => q.main?.[1] === 'bouche';
/** Gestes pendant lesquels on avance. */
/** À quel moment d'une action on parle : là où c'est écrit, sinon une fois arrêté, sinon avec le geste de la main, sinon tout de suite. */
export function moment(pas: Pas[], immobile: (q: Pas) => boolean): [number, number] { let i = pas.findIndex(q => q.dit !== undefined && !q.mot); if (i >= 0) return [i, pas[i].dit!]; i = pas.findIndex(immobile); if (i < 0) i = pas.findIndex(q => q.main); return [Math.max(0, i), 0.3]; }
/** Une réplique d'approche plus longue demande de partir de plus loin, pour qu'elle soit finie quand la question se pose. */
export const annonce = (id: string): number => (reglages.voix ? DUREE[`ev.${id}.0`] ?? 0 : 0);
/** Plans de film : trois quarts avant, profil au ras de l'herbe, large pour la montagne, serré sur l'épaule. */
const PLANS: Partial<Etat>[] = [{ angle: 2.45, zoom: 0.95 }, { angle: 1.35, zoom: 0.9 }, { angle: -0.6, zoom: 1.9 }, { angle: 0.35, zoom: 0.62 }];
const EN_MARCHE = new Set(['sauter', 'franchir', 'ramper', 'patin', 'accroupi', 'glisser', 'luge', 'boite']);
interface Cible { pos: number; deb: number }

export class Direct {
  /** Marge avant et après un moment, en mètres : quelques secondes d'effort, donc plus court quand on marche. */
  private get marge() { const v = Math.min(5, Math.max(1, this.m.etat.vitesse || 2.5)); return { section: Math.min(15, 5 + v * 3), rencontre: Math.min(24, 12 + v * 3.5), fin: 95, apres: Math.min(30, 6 + v * 7) }; }
  monde: Monde; s = ELAN; /** Mètres courus à l'écran, entre deux pas de la simulation. */ d = 0; t = 0; private apres = 0; pret = false; action: Action | null = null; private cote: number | undefined; private porte = '';
  private a: Allure = { course: 0, vitesse: 0.4, pente: 0, fatigue: 0, mains: 0 }; private temps = 1; private joues = new Set<string>(); private places: number[] = []; private elan = 0; private tic = 0; private finS = 0;
  /** Le moment en cours se termine ici. */ jusque = 50; private vol: { t: number; duree: number; d0: number; t0: number; d1: number; t1: number } | null = null;
  private suivante: { s: number; f: Fenetre | null; rendre: ReturnType<typeof tranche>; promesse: Promise<void> } | null = null; private clos = false; private joue = 0; /** Secondes de course avant la prochaine gorgée. */ private soif = 9;
  /** Le 118. */ readonly duel: Duel; /** Ce qu'on tient à la main en ce moment. */ tenir: Tenir | null = null; private aTenir: { quoi: Effort; cle: string; dans: number } | null = null; /** Note du dernier effort, le temps de l'afficher. */ note: { score: number; t: number } | null = null; private plan = { t: 6, i: 0, dur: 0 };
  constructor(canvas: HTMLCanvasElement, qualite: Qualite, private m: MoteurCourse) { this.duel = new Duel(this, m); this.monde = new Monde(canvas, qualite, lieuDe(m.e.course)); }
  async charger(avance: (p: number, q: string) => void) {
    const me = this.m.e.meteo, e = this.m.etat; this.monde.ambiance = lumiereDe(me, this.monde.decor); for (const r of this.m.toutes()) this.monde.creuser(r.id, this.ou(r)); await this.monde.charger(habiller(this.m.e.coureur, this.m.e.sac), avance, e.d ? ELAN + e.d : undefined);
    this.monde.regler(this.monde.ambiance, me.pluie ? 1 : 0, 0.5 + me.vent / 30); this.charger_(); this.placer(); if (this.histoire && !e.d) { const P = new Plateau(this.monde, 'arrivee', this.s, this.s); this.monde.plateaux.arrivee = P; this.scene = { ...avantDepart(P, !!this.m.e.coureur.femme), t: 0 }; } this.pret = true;
  }
  /** Première course de la carrière : les scènes écrites (docs/histoire.md) se jouent. */ histoire = false; /** Elle se joue aussi à l'arrivée tant que la course n'est pas réussie. */ adieu = false;
  /** Ce qui se passe sur la ligne avant qu'on choisisse son départ. */ scene: (ReturnType<typeof avantDepart> & { t: number }) | null = null; finScene() { this.scene?.fini(); this.scene = null; }
  /** Ce qu'il porte se voit : une flasque se vide, un gel disparaît de sa poche. */
  private charger_() {
    const s = this.m.e.sac, e = this.m.etat, k = `${Math.round(e.eau / 60)}|${ALIMENTS.map(a => e.aliments[a.id] ?? 0)}`; if (k === this.porte) return; this.porte = k;
    this.monde.equiperHeros(equipementDe(this.m.e.coureur.objets, s, { eau: e.eau, aliments: e.aliments, sansVeste: this.m.decisions['ev:veste2'] === 'preter' }));
  }
  /** Se replace là où en est la simulation (reprise d'une partie). */
  private placer() {
    const e = this.m.etat; this.d = e.d; this.t = e.t; this.s = ELAN + e.d; this.jusque = e.d + this.marge.apres + 20; this.places = []; this.apres = 0; this.finS = 0; this.action = null; this.cote = undefined; this.joue = 0; this.monde.couper(e.d ? this.s : undefined); const q = this.m.demande, tout = new Set(q?.genre === 'evenement' ? [q.cle.slice(3)] : []);
    if (!q) for (const r of this.m.prochaines()) if (this.ou(r) - this.s < 4) tout.add(r.id);
    for (const id of tout) if (!this.joues.has(id)) { this.joues.add(id); this.monde.jouer(id, this.s, this.s); }
  }
  private ou(r: { section: number; position: number }) { const c = this.m.e.course; let d = 0; for (let i = 0; i < r.section; i++) d += c.sections[i].longueur; return ELAN + d + Math.ceil((r.position * c.sections[r.section].longueur) / 20 - 1e-9) * 20; }
  /** Le coureur a passé la ligne à l'écran. */
  get arrive() { return this.m.etat.fini && !this.vol && (!!this.finS || (!this.action && this.s >= ELAN + this.m.total - 1.5)); }
  /** La médaille, le verre, Inès et le téléphone : tout est joué. */ get accueilli() { return !!this.finS && !this.action && this.apres > 0; }
  /** Répliques de cette scène, à dire tout de suite. */ readonly paroles: string[] = [];
  /** On rentre se poser sans attendre la fin. */ passer() { if (this.arrive) { this.action = null; this.apres = Math.max(this.apres, 0.01); } }
  /** La question attend que l'action précédente soit finie et que l'obstacle soit en vue : jamais pendant un vol, jamais après l'avoir passé. */
  get occupe() { const e = this.m.etat; return !!this.vol || !!this.action || !!this.scene || (!!this.m.demande && e.d > 0 && this.s < ELAN + e.d - 3); }
  get enVol() { return !!this.vol; } /** Vitesse du coureur à l'écran (m/s). */ get vitesse() { return this.a.vitesse; } /** Mètres jusqu'à cette rencontre. */ vers(r: { section: number; position: number }) { return this.ou(r) - this.s; }
  /** Un moment fort : la main suit le corps. Sans cette option, l'effort se fait tout seul, ni bien ni mal. */
  private promettre(quoi: Effort, cle: string, dans = 0.5) { if (reglages.tenir) this.aTenir = { quoi, cle, dans }; else if (quoi !== 'sprint') this.m.tenir(cle, NEUTRE); }
  private effort(dt: number) {
    const m = this.m, e = m.etat, reste = m.total - this.d; if (this.note && (this.note.t -= dt) < 0) this.note = null;
    if (this.tenir) {
      const T = this.tenir, stop = e.abandon || (!!m.demande && !this.occupe); T.maj(dt); if (!T.fini && !stop && !(T.quoi === 'sprint' && reste < 1.5)) return;
      const score = T.score; this.tenir = null; if (T.quoi === 'sprint') { m.departager(sprintGagne(m, score)); return; } if (T.t > 2) { m.tenir(this.cleTenue, score); this.note = { score, t: 2.2 }; } return;
    }
    // Le dernier effort : lui, toi, et l'arche.
    if (this.duel.coude && reste < 78 && !m.decisions['tenir:rival'] && !this.action && !m.demande) { if (reglages.tenir) { this.aTenir = null; this.duel.faits.push('sprint'); this.tenir = new Tenir('sprint', 60); } else m.departager(sprintGagne(m, NEUTRE)); return; }
    const A = this.aTenir; if (!A || this.action || this.vol || m.demande || this.echange?.()) return; if ((A.dans -= dt) > 0) return; this.aTenir = null; if (reste < 200 || e.fini) return; this.cleTenue = A.cle; this.tenir = new Tenir(A.quoi);
  }
  private appele = false; private cleTenue = ''; private vAvant = 0; /** Le prochain faux pas. */ private faux = { t: 0, dans: 12, cote: 1 };
  /**
   * La caméra de film : derrière lui presque tout le temps, et de loin en loin un plan choisi, quand rien d'autre ne se passe.
   * Elle ne coupe jamais : elle glisse, et rend la main dès qu'on la prend.
   */
  private filmer(w: number): Partial<Etat> {
    const T = this.tenir, L = this.duel.autre, reste = this.m.total - this.d; if (T?.quoi === 'souffle') return { angle: 2.5, zoom: 0.72, bas: 0 }; if (T?.quoi === 'relance') return { angle: 0.45, zoom: 0.8, leve: 0 }; if (T?.quoi === 'sprint') return { angle: reste < 22 ? 2.9 : 0.5, zoom: reste < 22 ? 1.25 : 0.95 };
    if (this.duel.coude) return { angle: 0.6, zoom: 1.05 }; const ap = this.approche; if (reste < 230 || (ap && ap.dans < annonce(ap.id) + 3)) { this.plan.dur = 0; return {}; }
    const P = this.plan; if (P.dur > 0) { P.dur -= w; return P.i === 4 ? { angle: 2.7, zoom: 1.35 } : PLANS[P.i]; } if ((P.t -= w) > 0) return {};
    P.t = 13 + 7 * Math.random(); P.dur = 5.2; P.i = L && L.s < this.s - 2 && L.s > this.s - 16 ? 4 : Math.floor(Math.random() * PLANS.length); return {};
  }
  get enAction() { return !!this.action; }
  /** Secondes au kilomètre, là, maintenant ; en survol, la moyenne du tronçon parcouru. 0 : à l'arrêt. */
  get allure() { const v = this.vol; if (v) return (v.t1 - v.t0) / Math.max(0.02, (v.d1 - v.d0) / 1000); const x = this.action || this.arrive ? this.a.vitesse : this.m.etat.vitesse; return x > 0.35 ? 1000 / x : 0; }

  private elan_(id: string) { const v = Math.min(5, Math.max(1.6, this.m.etat.vitesse || 2.5)); return Math.max(this.marge.rencontre, Math.min(48, v * (annonce(id) + 1.8) + 8)); }
  /** La rencontre qui vient, et dans combien de secondes la question se posera. */
  get approche(): { id: string; dans: number } | null { if (this.vol || this.m.demande) return null; let m: { id: string; dans: number } | null = null; for (const r of this.m.prochaines()) { const x = this.ou(r) - this.s; if (x > 0 && this.joues.has(r.id) && (!m || x < m.dans)) m = { id: r.id, dans: x }; } return m && { id: m.id, dans: this.duree_(m.dans) }; }
  /** Le temps pour courir ces mètres-là : on ralentit quand ça monte, on accélère quand ça descend. */
  private duree_(x: number): number { const p = this.monde.parcours, pe = (s: number) => Math.max(-0.12, Math.min(0.4, (p.lire(p.h, s + 3) - p.lire(p.h, s - 3)) / 6)), k0 = coutCourse(pe(this.s)), v = Math.max(0.6, this.a.vitesse); if (x > 140) return x / v; let t = 0; for (let u = 2; u < x + 2; u += 4) t += Math.min(4, x - u + 2) / Math.min(5.2, Math.max(0.6, v * Math.min(1.35, k0 / coutCourse(pe(this.s + u))))); return t; }
  /** L'action en est au moment de parler. */ get dit() { return !!this.action?.dit; }
  /** Quelqu'un est en train de répondre : on attend qu'il ait fini. */ echange: (() => boolean) | null = null;
  /** Petits mots du coureur, à dire tout de suite. */ readonly mots: string[] = [];

  /** Le prochain moment à jouer : une étape, une rencontre ou l'arrivée. */
  private cible(): Cible {
    const l: Cible[] = [{ pos: this.m.total, deb: this.m.total - this.marge.fin }]; let d = 0;
    for (const x of this.m.e.course.sections) { if (d > this.d + 1) { l.push({ pos: d, deb: d - this.marge.section }); break; } d += x.longueur; }
    for (const r of this.m.prochaines()) { const pos = this.ou(r) - ELAN; if (pos > this.d + 1) l.push({ pos, deb: pos - this.elan_(r.id) }); }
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
    const m = this.m, e = m.etat; if (this.vol || this.action || this.tenir || this.aTenir || m.demande || e.fini || e.abandon || this.echange?.()) return false; const c = this.cible(); if (c.deb - this.d < SAUT) return false;
    const d0 = this.d, t0 = this.t; while (e.d < c.deb && !m.demande && !e.fini && !e.abandon) m.avancer(0.01);
    const d1 = Math.max(d0 + 1, m.demande ? Math.min(e.d - 12, c.deb) : c.deb), dist = d1 - d0;
    // Une question tout près : on y va en courant.
    if (dist < SAUT * 0.7) { this.jusque = e.d + this.marge.apres; return false; }
    this.vol = { t: 0, duree: 4.4 + Math.min(3, dist / 900), d0, t0, d1, t1: Math.max(t0, e.t - Math.max(0, e.d - d1) / Math.max(0.5, e.vitesse || 2)) };
    this.monde.vol = { u: 0, s0: this.s, s1: ELAN + d1, dist, pose: false }; this.monde.son('envol'); this.preparer(ELAN + d1, true); return true;
  }
  private voler(dt: number, o: { pause: boolean; rythme: number }) {
    const v = this.vol!, M = this.monde, w = M.vol!, f = this.suivante?.f, r = o.rythme > 1 ? 1.35 : 1; let d = o.pause ? 0 : Math.min(dt, 0.1) * r;
    // Le lieu d'arrivée se construit pendant le survol. S'il tarde, on flâne un peu en l'air plutôt que de couper.
    if (!w.pose && f && w.u > 0.3) { M.installer(f); this.suivante = null; w.pose = true; } if (!w.pose && w.u > 0.55) d *= Math.max(0.06, 1 - (w.u - 0.55) / 0.12);
    const avant = w.u; v.t += d; const u = (w.u = Math.min(1, v.t / v.duree)), q = Math.min(1, Math.max(0, (u - 0.1) / 0.78)), l = q * q * q * (q * (6 * q - 15) + 10), e = this.m.etat;
    // Il court pour de vrai d'un bout à l'autre : sa foulée d'abord, puis le sentier défile, puis sa foulée à nouveau.
    const vit = Math.min(5.2, Math.max(0.9, e.vitesse || 2.4)) / 1, av = this.a.vitesse; if (u > 0.5) { this.a.vitesse = vit; this.a.course = e.marche ? 0 : 1; }
    const naturel = u < 0.5 ? av * v.t : 0, reste = u >= 0.5 ? -vit * (v.duree - v.t) : 0, A = w.s0 + naturel, B = w.s1 + reste, k = l; this.s = u < 0.1 ? A : u > 0.88 ? B : (w.s0 + av * Math.min(v.t, v.duree * 0.5)) * (1 - k) + (w.s1 - vit * (v.duree - Math.max(v.t, v.duree * 0.5))) * k;
    this.d = v.d0 + (v.d1 - v.d0) * l; this.t = v.t0 + (v.t1 - v.t0) * l;
    if (avant < 0.86 && u >= 0.86) { M.repartir(this.s); this.annoncer(ELAN + v.d1); }
    M.image({ s: this.s, allure: this.a, elan: this.elan }, dt, o.pause ? 0 : 1);
    if (u >= 1) { this.vol = null; M.vol = null; this.d = v.d1; this.t = v.t1; this.temps = 1; this.joue = 0; const c = this.m.demande ? this.m.etat.d : this.cible().pos; this.jusque = c + this.marge.apres; }
  }
  /** Plante le décor des rencontres proches, assez tôt pour qu'on les voie venir. */
  private annoncer(s = this.s) {
    const q = this.m.demande; if (q?.genre === 'evenement') { const id = q.cle.slice(3); if (!this.joues.has(id)) { this.joues.add(id); this.monde.jouer(id, ELAN + this.m.etat.d, s); } }
    for (const r of this.m.prochaines()) { const sR = this.ou(r); if (this.joues.has(r.id) || sR - s > 95 || sR - s < 3) continue; this.joues.add(r.id); this.monde.jouer(r.id, sR, s); }
  }

  /** Le joueur a répondu : la simulation tranche, puis on voit le choix s'accomplir. */
  repondre(r: Decisions) {
    const m = this.m, d = m.demande; if (!d) return; const e = m.etat, al = ALIMENTS.find(a => e.aliments[a.id] > 0)?.id ?? null, sR = d.genre === 'evenement' || d.genre === 'ravito' ? ELAN + e.d : this.s, choix = r[d.cle]; m.repondre(r); let pas: Pas[] = [], P = new Plateau(this.monde, d.cle, sR, this.s);
    if (d.genre === 'section') { const x = r[`manger:${d.index}`]; if (x && x !== 'rien' && e.d > 0) pas = manger(x); }
    else if (d.genre === 'creux') pas = REMEDES_VUS[choix]?.(P, al) ?? [];
    else if (d.genre === 'ravito') { pas = RAVITO[choix] ?? []; if (this.histoire && !this.appele) { this.appele = true; pas = [...pas, ...auTelephone(P, !!m.e.coureur.femme)]; } }
    else { const id = d.cle.slice(3), c = EVENEMENTS[id].choix.find(x => x.id === choix), rate = !!c?.rate && m.messages.at(-1)?.texte === c.rate.effet.texte; P = this.monde.plateaux[id] ?? P; pas = ACTIONS[id]?.[choix]?.(P, rate) ?? []; }
    this.agir(pas, sR, P);
    if (d.genre === 'creux') this.promettre('souffle', d.cle, 0.9); else if (d.genre === 'section' && e.d > 0 && ['soutenu', 'dur', 'bloc'].includes(r[`effort:${d.index}`])) this.promettre('relance', `section:${d.index}`, 1.4); else if (d.genre === 'section' && e.d > 0) m.tenir(`section:${d.index}`, NEUTRE);
  }
  /** Joue une suite de gestes, sans question. */
  agir(pas: Pas[], ancre: number, plateau: Plateau) { this.cote = undefined; this.action = pas.length ? { pas, i: 0, t: 0, ancre, neuf: true, plateau, quand: moment(pas, q => this.immobile(q)), dit: false, mot: false } : null; }
  private immobile(q: Pas | undefined) { return !!q && q.a === undefined && (q.allure === 0 || (!!q.geste && !EN_MARCHE.has(q.geste) && q.allure === undefined)); }
  /** Déroule l'action en cours : vitesse, écart et geste du moment. */
  private derouler(w: number, base: number): { v: number; marche?: boolean; etat: Partial<Etat> } | null {
    const A = this.action; if (!A) return null; let q = A.pas[A.i];
    if (A.neuf) { A.neuf = false; A.mot = false; A.t = 0; q.fait?.(); if (q.son && !bouche(q) && !(q.son === 'bavarde' && this.echange?.())) this.monde.son(q.son); if (q.geste) this.monde.heros.refaire(); if (q.parle) this.paroles.push(q.parle); } A.t += w;
    if (A.i > A.quand[0] || (A.i === A.quand[0] && A.t >= A.quand[1])) A.dit = true; if (q.mot && !A.mot && A.t >= (q.dit ?? 0.25)) { A.mot = true; this.mots.push(q.mot); }
    // On ne repart pas au milieu d'une phrase.
    if (A.i === A.quand[0] && q.a === undefined && A.t >= (q.dur ?? 0) && A.t < (q.dur ?? 0) + 14 && this.echange?.()) A.dit = true;
    else if (q.a !== undefined ? this.s >= A.ancre + q.a - 0.02 || A.t > 22 : A.t >= (q.dur ?? 0)) { A.i++; A.neuf = true; if (A.i >= A.pas.length) { this.action = null; this.cote = undefined; this.charger_(); this.jusque = Math.max(this.jusque, this.s - ELAN + this.marge.apres); return null; } if (q.d !== undefined) this.cote = q.d; q = A.pas[A.i]; if (A.pas[A.i - 1].geste !== q.geste) { /* le geste suivant s'enchaîne */ } return this.derouler(0, base); }
    if (q.d !== undefined) this.cote = q.d; const stop = this.immobile(q), suivant = A.pas[A.i + 1]; let v = stop ? 0 : (q.allure ?? base * (q.v ?? 1)); if (q.a !== undefined && this.immobile(suivant)) v = Math.min(v, Math.sqrt(4.4 * Math.max(0, A.ancre + q.a - this.s)) + 0.25);
    const avant = q.a !== undefined ? A.ancre + q.a - this.s + this.a.vitesse * A.t : 0, duree = q.geste ? (q.a !== undefined ? (['sauter', 'franchir'].includes(q.geste) ? Math.max(0.35, avant / Math.max(0.8, q.allure ?? base)) : undefined) : DUREES[q.geste] ? Math.min(DUREES[q.geste]!, q.dur ?? 9) : undefined) : undefined;
    return { v, marche: q.marche, etat: { d: this.cote, geste: q.geste && (!stop || this.a.vitesse < 0.45) ? q.geste : undefined, duree, vers: q.vers ? [A.ancre + q.vers[0], q.vers[1]] : q.avec && A.plateau.court[q.avec] ? [A.plateau.court[q.avec].s, A.plateau.court[q.avec].d] : undefined, cadre: q.cadre, main: q.main, tMain: A.t, dMain: q.dur, bruit: q.son, tape: q.tape, regard: q.regard, tete: q.tete, leve: q.leve, angle: q.angle, zoom: q.zoom, bas: q.bas, siege: q.siege && [A.ancre + q.siege[0], q.siege[1]] } };
  }

  /** La course se lit sur lui : la terre monte sur les mollets, plus vite sous la pluie ; un genou garde la trace d'une chute. */
  private salir() {
    const m = this.m, me = m.e.meteo, neige = !!this.monde.decor.neige; salete.value = Math.min(0.62, (this.d / 10000) * (neige ? 0.12 : me.pluie ? 0.62 : 0.34));
    this.monde.heros.traces.value.y = m.etat.chutes > 0 ? 1 : 0; this.monde.froid = neige || me.temperature <= 7;
  }
  /** Une image. Fait avancer la simulation au rythme des mètres courus à l'écran. */
  image(dt: number, o: { pause: boolean; rythme: number }) {
    this.duel.maj(o.pause ? 0 : Math.min(dt, 0.1)); if (!o.pause) this.effort(Math.min(dt, 0.1)); if (this.vol) return this.voler(dt, o);
    this.salir();
    const m = this.m, e = m.etat, p = this.monde.parcours, a = this.a, ligne = e.d === 0 && !!m.demande, arrive = this.arrive, d = Math.min(dt, 0.1), question = !!m.demande && !ligne && !this.occupe;
    // Pendant une décision, le monde ralentit jusqu'à presque s'arrêter, sans se figer tout à fait.
    const vise = o.pause ? 0 : question ? 0.05 : 1; this.temps += (vise - this.temps) * (1 - Math.exp(-(vise < this.temps ? 3.2 : 2) * d)); if (o.pause && this.temps < 0.02) this.temps = 0;
    const w = d * this.temps, vers = (x: number, but: number, r: number) => x + (but - x) * (1 - Math.exp(-r * w)), pe = (p.lire(p.h, this.s + 2.2) - p.lire(p.h, this.s - 1.4)) / 3.6;
    let etat: Partial<Etat> = {};
    if (!ligne && !e.abandon) {
      if (arrive && !this.finS) { this.finS = this.s; const lim = m.e.course.qualification, l = ELAN + m.total, P = new Plateau(this.monde, 'arrivee', l, this.s); this.monde.plateaux.arrivee = P; this.agir(apresLigne(P, { ok: e.t < lim, fier: e.t < lim * 0.93, vide: e.reserve < 0.22, femme: !!m.e.coureur.femme, histoire: this.adieu }), l, P); if (this.adieu) this.duel.cacher(); }
      const base = Math.min(5.2, Math.max(0.55, e.vitesse || 2.4)), act = this.derouler(w, Math.max(2.15, base)), tenu = this.monde.heros.occupe, v = tenu ? 0 : act ? act.v : arrive ? 0 : base, marche = act?.marche ?? (act && act.v > 1.9 ? false : act && act.v < 1.5 ? true : arrive ? v < 1.7 : e.vitesse ? e.marche : false); if (act) etat = { ...act.etat, base }; else if (!arrive && !m.demande) etat = this.filmer(w);
      a.pente = vers(a.pente, pe, 3); a.course = vers(a.course, marche ? 0 : 1, 2.4); a.vitesse = vers(a.vitesse, Math.min(v * (1 + (this.tenir && !act ? (this.tenir.quoi === 'souffle' ? -0.1 : (this.tenir.quoi === 'sprint' ? 0.42 : 0.2) * this.tenir.elan) : 0)), this.monde.vmax), act ? (v < a.vitesse ? 6 : 3) : arrive ? 2.5 : 1.7); if ((act || tenu) && v === 0 && a.vitesse < 0.06) a.vitesse = 0; a.mains = vers(a.mains, marche && pe > 0.13 && !arrive && !act ? 1 : 0, 2.2);
      a.fatigue = vers(a.fatigue, Math.min(1, 0.05 + 0.72 * (1 - e.reserve) ** 1.4 + (e.creux ? 0.38 : 0) + e.casse * 0.25), 0.8);
      // L'élan se voit : penché quand il relance, en arrière quand il freine. Et dans les pierres, fatigué, il accroche parfois et se rattrape.
      if (w > 0) { a.elan = vers(a.elan ?? 0, (a.vitesse - this.vAvant) / w, 5); this.vAvant = a.vitesse; } const F = this.faux;
      if (F.t > 0) { F.t -= w; a.trebuche = F.cote * fauxPas(1 - F.t / FAUX); a.vitesse *= 1 - 0.5 * w; } else { a.trebuche = 0; const sec = m.e.course.sections[e.section]; if (!act && !tenu && !this.tenir && !arrive && a.vitesse > 1.8 && m.total - this.d > 260 && (F.dans -= w * (sec.technicite + 0.8 * Math.max(0, -pe) + 0.5 * a.fatigue)) < 0) { F.dans = 14 + 16 * Math.random(); F.t = FAUX; F.cote = Math.random() < 0.5 ? 1 : -1; this.monde.son('pierres'); } }
      const avant = this.s; this.s += a.vitesse * w * o.rythme; if (m.demande && !this.action) this.s = Math.min(this.s, Math.max(avant, ELAN + e.d + 3));
      if (!arrive) { this.d = Math.min(m.total, Math.max(this.d, this.s - ELAN)); const ch = e.chutes; while (e.d < this.d && !m.demande && !e.fini && !e.abandon) m.avancer(0.01); if (e.chutes > ch && !this.action && !m.demande) this.agir([{ dur: 3.4, geste: 'chuter', allure: 0, son: 'chute', angle: 0.7 }, { dur: 0.6 }], this.s, new Plateau(this.monde, 'chute', this.s, this.s)); }
      // L'horloge rattrape en douceur le temps que coûte un arrêt.
      const retard = Math.max(0, e.d - this.d), but = arrive ? e.t : e.t - retard / Math.max(0.5, e.vitesse || 2); if (but > this.t) this.t = Math.min(but, this.t + w * o.rythme + (but - this.t) * (1 - Math.exp(-1.1 * w)));
      if (!e.fini && !m.demande && !this.action) {
        const c = this.cible(), bord = this.monde.fenetre?.zone ? this.monde.fenetre.s - ELAN + 105 : 1e9; if (c.deb - this.jusque < SAUT && c.pos + this.marge.apres < bord) this.jusque = Math.max(this.jusque, c.pos + this.marge.apres);
        this.soif -= w; const ap = this.approche; if (this.soif < 0 && !(ap && ap.dans < annonce(ap.id) + 9) && !this.echange?.() && e.eau > 120 && e.d > 60 && a.mains < 0.05 && pe < 0.12 && c.pos - this.d > 8 * a.vitesse + 8) { this.soif = 28 + 25 * Math.random(); this.agir(gorgee, this.s, new Plateau(this.monde, 'gorgee', this.s, this.s)); }
        this.joue += dt; if (this.joue > 0.6) this.preparer(ELAN + c.deb, false);
        if (this.d >= this.jusque || this.d >= bord) { if (!this.partir() && this.d >= bord) this.jusque = this.d + this.marge.apres; }
      }
    }
    if (ligne && this.scene) { const S = this.scene, t0 = S.t; if (!o.pause) S.t += d; for (const [q, id] of S.parles) if (t0 < q && S.t >= q) this.paroles.push(id); etat = S.vue(S.t); if (S.t > S.dur) this.finScene(); }
    if (!ligne && !arrive) this.annoncer();
    this.tic += dt; if (this.tic > 1) { this.tic = 0; this.charger_(); this.places.push(m.place()); if (this.places.length > 12) this.places.shift(); this.elan = Math.max(-1, Math.min(1, (this.places[0] - this.places.at(-1)!) / 8)); }
    const debout = ligne || !!e.abandon || (this.arrive && !this.action && a.vitesse < 0.35);
    // Tout le monde est passé le voir : il reste là, les mains sur les hanches, à regarder la foule.
    if (this.arrive && debout && !e.abandon) { this.apres += w; etat = { geste: 'hanches', angle: 2.75, zoom: 1.25 }; }
    this.monde.image({ s: Math.min(this.s, p.longueur - 6), allure: a, statique: debout, joie: 0, elan: this.elan, ...etat }, dt, this.temps * o.rythme);
  }
  fermer() { this.clos = true; this.duel.fermer(); this.monde.fermer(); }
}
