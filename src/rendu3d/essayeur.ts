import { Vector3, type Object3D } from 'three';
import { Coureur, type Allures } from './coureur';
import { DUREES, type Geste } from './gestes';
import { FAUX, fauxPas } from './foulee';
import type { Textures } from './terrain';

/**
 * Le banc d'essai des gestes : un coureur joue un geste, exactement comme dans la course, avec un peu d'élan avant et après.
 * Il sert à l'atelier (où Mathis juge) et aux tests (qui mesurent) : tout le monde regarde la même chose.
 * Même graine, même résultat : on peut revenir à une image précise.
 */
export interface Reglages { femme: boolean; gilet: boolean; veste: boolean; batons: boolean; casquette: boolean; /** Pente en part : 0,2 = 20 %. */ pente: number; /** m/s ; sans valeur, celle du geste. */ vitesse: number | null; fatigue: number; main: 'l' | 'r'; graine: number; /** Pour essayer un visage ou une tenue. */ look?: Partial<Allures> }
export const NORMAL: Reglages = { femme: false, gilet: true, veste: false, batons: false, casquette: false, pente: 0, vitesse: null, fatigue: 0.2, main: 'r', graine: 1 };
export type Famille = 'Avancer' | 'Boire' | 'Manger' | 'Avec les mains' | 'S’arrêter' | 'Franchir et tomber' | 'Avec les bâtons';
export interface Fiche { id: string; famille: Famille; nom: string; /** Durée du geste, sans l'élan. */ dur: number; /** Vitesse d'avant et d'après. */ v: number; /** Pendant le geste. */ v1?: number; /** Allure à atteindre pendant le geste, en courant. */ v2?: number; trebuche?: number; course?: boolean; geste?: Geste; objet?: string; bras?: 'salut' | 'pouce' | 'tape' | 'tendre'; mains?: number; virage?: number; batons?: boolean; pente?: number; /** À relever quand le geste est refait : les anciens avis deviennent « à revoir ». */ n?: number }
const M = (id: string, nom: string, o: string, v: number, dur = 4.8): Fiche => ({ id, famille: 'Manger', nom, objet: o, v, dur, course: v > 1.9, n: 2 }), B = (id: string, nom: string, o: string, v: number, x: Partial<Fiche> = {}): Fiche => ({ id, famille: 'Boire', nom, objet: o, v, dur: 4.4, course: v > 1.9, n: 2, ...x });
export const FICHES: Fiche[] = [
  { id: 'arret', famille: 'Avancer', nom: 'Debout, il attend', dur: 5, v: 0 }, { id: 'marche', famille: 'Avancer', nom: 'Marcher', dur: 4, v: 1.35 }, { id: 'trot', famille: 'Avancer', nom: 'Trottiner', dur: 4, v: 2.3, course: true }, { id: 'course', famille: 'Avancer', nom: 'Courir', dur: 4, v: 3.2, course: true }, { id: 'sprint', famille: 'Avancer', nom: 'Sprinter', dur: 4, v: 5.6, course: true },
  { id: 'relance', famille: 'Avancer', nom: 'Relancer', dur: 2.4, v: 2.2, v2: 5, course: true }, { id: 'freiner', famille: 'Avancer', nom: 'Freiner', dur: 2.4, v: 4.8, v2: 2.1, course: true, pente: -0.12 }, { id: 'fauxpas', famille: 'Franchir et tomber', nom: 'Accrocher une pierre et se rattraper', dur: FAUX, v: 3, course: true, pente: -0.08, trebuche: 1 },
  { id: 'cote', famille: 'Avancer', nom: 'Marcher en côte', dur: 4, v: 1.1, pente: 0.22 }, { id: 'cuisses', famille: 'Avancer', nom: 'En côte, mains sur les cuisses', dur: 5, v: 0.95, pente: 0.3, mains: 1 }, { id: 'descente', famille: 'Avancer', nom: 'Courir en descente', dur: 4, v: 3.4, course: true, pente: -0.18 }, { id: 'virage', famille: 'Avancer', nom: 'Courir en virage', dur: 5, v: 3.2, course: true, virage: 1 }, { id: 'accroupi', famille: 'Avancer', nom: 'Passer courbé sous un obstacle', dur: 3.4, v: 1.2, geste: 'accroupi', v1: 0.9 }, { id: 'boite', famille: 'Avancer', nom: 'Boiter', dur: 4, v: 1.1, geste: 'boite', v1: 0.9 },
  B('gourde-arret', 'À la gourde, à l’arrêt', 'gourde', 0), B('gourde-marche', 'À la gourde, en marchant', 'gourde', 1.35), B('gourde-cote', 'À la gourde, en côte', 'gourde', 1.05, { pente: 0.22 }), B('gourde-course', 'À la gourde, en courant', 'gourde', 2.9), B('gobelet', 'Au gobelet, au ravito', 'gobelet', 0),
  M('gel-course', 'Un gel, en courant', 'gel', 2.9), M('gel-marche', 'Un gel, en marchant', 'gel', 1.35), M('compote', 'Une compote, en marchant', 'compote', 1.35), M('barre-course', 'Une barre, en courant', 'barre', 2.9), M('barre-marche', 'Une barre, en marchant', 'barre', 1.35), M('tarte', 'Une part de tarte', 'tarte', 0), M('orange', 'Un quartier d’orange', 'orange', 0, 3.8), M('raisin', 'Une grappe de raisin', 'raisin', 0), M('mangue', 'Une mangue', 'mangue', 0),
  { id: 'salut', famille: 'Avec les mains', nom: 'Saluer', dur: 2.4, v: 2.6, course: true, bras: 'salut' }, { id: 'pouce', famille: 'Avec les mains', nom: 'Lever le pouce', dur: 2, v: 2.6, course: true, bras: 'pouce' }, { id: 'tape', famille: 'Avec les mains', nom: 'Taper dans une main', dur: 1.6, v: 2.6, course: true, bras: 'tape' }, { id: 'tendre', famille: 'Avec les mains', nom: 'Tendre un gobelet', dur: 2.6, v: 0, bras: 'tendre', objet: 'gobelet' }, { id: 'joie', famille: 'Avec les mains', nom: 'Fêter l’arrivée', dur: 3.6, v: 0, geste: 'joie', n: 2 }, { id: 'applaudir', famille: 'Avec les mains', nom: 'Applaudir', dur: 3.6, v: 0, geste: 'joie' }, { id: 'danse', famille: 'Avec les mains', nom: 'Danser', dur: 4, v: 0, geste: 'danse' },
  ...([['souffler', 'Souffler, mains sur les genoux', 4], ['hanches', 'Mains sur les hanches', 4], ['scruter', 'Chercher du regard', 4], ['lacet', 'Refaire un lacet', 5], ['aider', 'Aider quelqu’un à terre', 4], ['assis', 'S’asseoir', 4], ['terre', 'S’asseoir par terre', 5], ['caillou', 'Enlever un caillou', 6.4], ['etirer', 'S’étirer le mollet', 4.5], ['veste', 'Enfiler la veste', 4.4], ['caresser', 'Caresser un chien', 4], ['arroser', 'S’asperger', 4], ['tremper', 'Se tremper les mains', 4], ['grelotte', 'Grelotter, assis', 4], ['frisson', 'Frissonner', 3], ['bras', 'Garder l’équilibre', 4]] as [Geste, string, number][]).map(([g, nom, dur]) => ({ id: g, famille: 'S’arrêter' as const, nom, dur, v: 1.35, geste: g })),
  ...([['sauter', 'Sauter', 0.62, 3], ['franchir', 'Enjamber un tronc', 1.15, 1.2], ['bond', 'Bondir par-dessus l’eau', 1.25, 3], ['ramper', 'Ramper sous un filet', 4, 0.55], ['glisser', 'Glisser sur les fesses', 2.6, 2], ['chuter', 'Tomber', 3.4, 2.6], ['plaquer', 'Se protéger la tête', 3, 0], ['patin', 'Patiner sur la glace', 4, 2.2], ['luge', 'Descendre en luge', 3, 4], ['boule', 'Lancer une boule de neige', 2.8, 0]] as [Geste, string, number, number][]).map(([g, nom, dur, v1]) => ({ id: g, famille: 'Franchir et tomber' as const, nom, dur: DUREES[g] ?? dur, v: 1.6, v1, geste: g })),
  { id: 'batons', famille: 'Avec les bâtons', nom: 'Monter avec les bâtons', dur: 5, v: 1.1, pente: 0.24, batons: true }, { id: 'batons-boire', famille: 'Avec les bâtons', nom: 'Boire, bâtons en main', dur: 5.6, v: 1.05, pente: 0.2, batons: true, objet: 'gourde', n: 2 }, { id: 'batons-gel', famille: 'Avec les bâtons', nom: 'Prendre un gel, bâtons en main', dur: 6, v: 1.05, pente: 0.2, batons: true, objet: 'gel', n: 2 }, { id: 'batons-arret', famille: 'Avec les bâtons', nom: 'Se reposer sur les bâtons', dur: 4, v: 0, batons: true },
];
/** Secondes jouées avant et après le geste. */ export const AVANT = 1.2, APRES = 1.4;
const APPRET = 2.5;

/** Le hasard des gestes (allures mélangées, attitudes) rejoué à l'identique. */
function avecGraine<T>(r: { g: number }, f: () => T): T { const vrai = Math.random; Math.random = () => { r.g = (r.g * 1664525 + 1013904223) >>> 0; return r.g / 4294967296; }; try { return f(); } finally { Math.random = vrai; } }

export class Essayeur {
  readonly c: Coureur; /** Secondes depuis le début, élan compris. */ t = -APPRET; z = 0; x = 0; cap = 0; private v: number; private alea: { g: number };
  constructor(modele: Object3D, tx: Textures, readonly F: Fiche, readonly r: Reglages) {
    this.alea = { g: r.graine * 7919 + 13 }; const f = r.femme;
    const look: Allures = { femme: f, peau: f ? '#e0ac86' : '#dca37a', tenue: '#e4572e', short: '#22303a', gilet: r.gilet ? '#1f5560' : '', accent: '#f2b632', chaussures: '#f2b632', cheveux: '#46301f', casquette: r.casquette, coiffure: f ? 'braid01' : 'short02' };
    this.c = avecGraine(this.alea, () => new Coureur(modele, tx, { ...look, ...r.look })); this.c.pres.value = 0.01; this.c.foulee.fete = F.id === 'joie'; const o = F.objet;
    this.c.equiper({ eau: 500, plein: 500, aliments: r.gilet ? { gel: 2, barre: 1, compote: o === 'compote' ? 1 : 0 } : { gel: 1, [o === 'compote' ? 'compote' : 'barre']: 1 }, batons: r.batons && !F.batons, veste: !r.veste && r.gilet, montre: true, gilet: r.gilet, dossard: 119 });
    this.c.veste.value = r.veste ? 1 : 0; if (F.batons || r.batons) this.c.sortirBatons(true); this.c.foulee.sol = (_, z) => z * this.pente; this.v = this.vitesse; while (this.t < -1e-6) this.pas(1 / 60);
  }
  get pente() { return this.r.pente || this.F.pente || 0; } get vitesse() { return this.r.vitesse ?? this.F.v; }
  /** Durée totale, élan compris. */ get duree() { return AVANT + this.F.dur + APRES; }
  /** Avance d'un petit pas de temps. */
  pas(dt: number): void { avecGraine(this.alea, () => this.jouer(dt)); }
  private jouer(dt: number): void {
    const { F, c, r } = this, t = (this.t += dt), u = t - AVANT, dedans = u >= 0 && u < F.dur, V = this.vitesse, avance = F.geste && F.v1 !== undefined ? F.v1 : F.geste ? 0 : V, but = F.v2 && u > 0 ? F.v2 : dedans || (F.geste && u < 0 && u > -0.5) ? avance : u >= F.dur || u < 0 ? V : V, g = dedans ? F.geste : undefined;
    const avant = this.v; this.v += Math.max(-4.5 * dt, Math.min(4 * dt, (c.occupe ? 0 : but) - this.v)); if (g && avance === 0 && this.v < 0.4) this.v = 0;
    const vir = F.virage && u > 0 ? F.virage * Math.sin(Math.min(1, u / F.dur) * Math.PI * 2) * 0.9 : 0; this.cap += vir * dt; this.x += Math.sin(this.cap) * this.v * dt; this.z += Math.cos(this.cap) * this.v * dt; c.placer(this.x, this.z * this.pente, this.z, this.cap);
    const al = { course: this.v > 1.9 ? 1 : 0, vitesse: this.v, pente: this.pente * Math.cos(this.cap), fatigue: r.fatigue, mains: (F.mains ?? 0) * (F.batons || r.batons ? 0 : 1), virage: vir, elan: F.v2 ? (this.lisse += ((this.v - avant) / Math.max(1e-4, dt) - this.lisse) * (1 - Math.exp(-5 * dt))) : 0, trebuche: F.trebuche ? F.trebuche * fauxPas(u / F.dur) : 0 }, m = r.main;
    if (F.objet && !F.bras && dedans) c.consommer(m, F.objet, u, F.dur, () => {}); else if (F.objet && !F.bras) c.finirRepas();
    if (F.bras) this.main(dedans ? F.bras : null, u, m);
    if (g && (F.v1 !== undefined || this.v < 0.4)) { if (g === 'joie') c.debout(dt, 1, 0); else { if (g === 'veste') c.veste.value = Math.min(1, Math.max(0, (u / F.dur - 0.25) * 2)); c.gester(g, dt, undefined, al); } }
    else if (this.v > 0.06) c.avancer(dt, al); else c.debout(dt, 0, 0);
  }
  private main(b: Fiche['bras'] | null, u: number, m: 'l' | 'r') {
    const c = this.c, x = m === 'l' ? 1 : -1; if (this.F.bras === 'tendre') { if (b && !this.tient) { this.tient = true; c.tenir(m, 'gobelet'); } if (!b && this.tient) { this.tient = false; c.tenir(m, null); } } if (!b) { c.tendre(m, null); return; }
    if (b === 'salut') c.tendre(m, new Vector3((0.36 + 0.13 * Math.sin(u * 7)) * x, 1.86, 0.2), { paume: new Vector3(-0.15 * x + 0.25 * Math.sin(u * 7) * x, 0.05, 1).normalize() }); else if (b === 'pouce') c.tendre(m, new Vector3(0.2 * x, 1.32, 0.46), { axe: new Vector3(0, 1, 0), poing: 1.25 });
    else if (b === 'tape') c.tendre(m, new Vector3(0.42 * x, 1.42, 0.42 - 0.25 * Math.max(0, u - 0.8)), { paume: new Vector3(0.35 * -x, 0.1, 1).normalize() }); else c.tendre(m, new Vector3(0.12 * x, 1.2, 0.52));
  }
  private tient = false; private lisse = 0;
}
