import type { Direct } from '../rendu3d/direct';
import type { MoteurCourse } from '../simulation/course';
import { reglages } from './reglages';
import { ambiance, charger, jouer, silence } from './sons';
import { jeParle } from './voix';
/** Le paysage sonore d'une course : ce qu'on foule, ce qui nous entoure, ce qui passe au loin. */
type P = 'village' | 'foret' | 'alpage' | 'crete' | 'pierrier';
interface Pays { sol: Record<P, string>; fond: Record<P, Record<string, number>>; loin: [string, P[], number, number][] }
const PAYS: Record<string, Pays> = {
  melezes: { sol: { village: 'route', foret: 'feuilles', alpage: 'terre', crete: 'gravier', pierrier: 'pierre' }, fond: { village: { village: 0.6, campagne: 0.3 }, foret: { foret: 1, vent: 0.2 }, alpage: { alpage: 0.6, campagne: 0.7 }, crete: { crete: 0.8, siffle: 0.5 }, pierrier: { vent: 0.8, crete: 0.25 } },
    loin: [['oiseau', ['foret', 'alpage', 'village'], 9, 0.7], ['clarine', ['alpage', 'crete'], 14, 0.5], ['vaches', ['alpage'], 38, 0.4], ['buse', ['crete', 'pierrier'], 30, 0.7], ['corbeau', ['pierrier', 'crete', 'foret'], 26, 0.5], ['envolee', ['foret'], 32, 0.5], ['eglise', ['village', 'alpage'], 60, 0.35], ['rafaleVent', ['crete', 'pierrier'], 21, 0.7], ['hibou', ['foret'], 70, 0.4], ['chien', ['village'], 40, 0.25]] },
  calanques: { sol: { village: 'pave', foret: 'brindilles', alpage: 'terre', crete: 'gravier', pierrier: 'pierre' }, fond: { village: { port: 0.7, mats: 0.6, village: 0.35 }, foret: { cigales: 1, mer: 0.18 }, alpage: { cigales: 0.55, campagne: 0.4 }, crete: { mer: 0.9, vent: 0.35, cigales: 0.2 }, pierrier: { mer: 0.5, cigales: 0.6 } },
    loin: [['goelands', ['village', 'crete', 'pierrier'], 15, 0.6], ['bateau', ['village', 'crete'], 65, 0.4], ['vagues', ['crete'], 18, 0.5], ['oiseau', ['foret', 'alpage'], 13, 0.5], ['chevres', ['pierrier', 'alpage'], 34, 0.35], ['drapeau', ['village'], 24, 0.5], ['carillon', ['village', 'alpage'], 55, 0.4]] },
  volcan: { sol: { village: 'route', foret: 'boue', alpage: 'sable', crete: 'gravier', pierrier: 'sable' }, fond: { village: { marche: 0.6, grillons: 0.4 }, foret: { grenouilles: 1, sousbois: 0.8 }, alpage: { ressac: 0.8, grillons: 0.4 }, crete: { lave: 1, crete: 0.5 }, pierrier: { lave: 0.55, vent: 0.6 } },
    loin: [['tambour', ['village', 'alpage'], 11, 0.4], ['oiseau', ['foret', 'alpage'], 8, 0.6], ['gronde', ['crete', 'pierrier'], 27, 0.45], ['vapeur', ['crete'], 19, 0.45], ['vagues', ['alpage'], 13, 0.6], ['envolee', ['foret'], 24, 0.5], ['pierres', ['pierrier'], 34, 0.35], ['rafaleVent', ['crete'], 24, 0.6], ['corne', ['village', 'alpage'], 50, 0.25]] },
  blanche: { sol: { village: 'route', foret: 'neige', alpage: 'neige', crete: 'gel', pierrier: 'neige' }, fond: { village: { village: 0.45, neigeTombe: 0.6 }, foret: { neigeTombe: 0.7, soir: 0.25 }, alpage: { neigeTombe: 0.8, vent: 0.4 }, crete: { siffle: 0.9, crete: 0.8 }, pierrier: { vent: 0.8 } },
    loin: [['corbeau', ['foret', 'alpage'], 21, 0.5], ['rafaleVent', ['crete', 'alpage'], 17, 0.7], ['neige', ['foret'], 23, 0.6], ['chiens', ['alpage'], 48, 0.25], ['hibou', ['foret'], 40, 0.4], ['eglise', ['village'], 50, 0.4], ['glace', ['alpage'], 28, 0.4], ['fete', ['village'], 26, 0.3]] },
};
const enfonce = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Oreilles {
  private pays: Pays; private tic = 0; private km = 0; private parti = false; private fini = false; private quand: number[]; private creux = false; private kmVu = false;
  constructor(private direct: Direct, private m: MoteurCourse) {
    const M = direct.monde, c = m.e.course; this.pays = PAYS[c.id] ?? PAYS.melezes; this.km = Math.floor(direct.d / 1000); this.parti = m.etat.d > 0; this.quand = this.pays.loin.map(([, , t]) => t * (0.3 + Math.random()));
    M.entendre = (n, v, p) => jouer(n === 'souffle' && m.e.coureur.femme ? 'souffleF' : n, v, p); M.pas = cote => jouer(`pas-${this.sol()}`, 0.32 + 0.12 * Math.min(2, direct.allure ? 300 / direct.allure : 1), cote * 0.12, { tard: 80 });
    charger(...new Set(c.sections.map((_, i) => `pas-${this.sol(i)}`)), 'envol', 'atterrir', 'depart', 'foule', 'montre', 'saut', 'chute', 'souffle', 'fanfare', 'bravo', ...Object.keys(this.pays.fond.village).map(x => `fond-${x}`), 'fond-public');
  }
  private ou() { let d = this.direct.d, i = 0; const l = this.m.e.course.sections; while (i < l.length - 1 && d >= l[i].longueur) d -= l[i++].longueur; return { i, d }; }
  private sol(i = this.ou().i) { const s = this.m.e.course.sections[i], w = this.m.e.meteo; if (/lac/i.test(s.nom)) return 'gel'; const x = this.pays.sol[s.paysage]; return w.pluie && w.temperature > 2 && (x === 'terre' || x === 'feuilles') ? 'boue' : x; }
  maj(dt: number, pause: boolean, question: boolean): void {
    const { direct: D, m } = this, e = m.etat, c = m.e.course, w = m.e.meteo, total = m.total, v = D.monde.vol, haut = v ? Math.sin(Math.PI * v.u) : 0;
    if (!this.parti && e.d > 0) { this.parti = true; jouer('depart', 1); jouer('foule', 0.9); }
    if (!this.fini && D.arrive) { this.fini = true; jouer('fanfare', 0.8, 0, { tard: 3000 }); jouer('bravo', 1); if (e.t < c.qualification) jouer('feuArtifice', 0.7, 0.4, { tard: 3000 }); }
    const k = Math.floor(D.d / 1000); if (k > this.km) { this.km = k; if (!v || !this.kmVu) jouer('montre', 0.8, -0.2); this.kmVu = !!v; }
    if (!!e.creux !== this.creux) { this.creux = !!e.creux; jouer(this.creux ? 'gong' : 'bol', 0.6); }
    if (!pause) this.pays.loin.forEach(([n, l, t, vol], i) => { if ((this.quand[i] -= dt) > 0) return; this.quand[i] = t * (0.55 + 0.9 * Math.random()); if (l.includes(c.sections[this.ou().i].paysage)) jouer(n, vol * (0.45 + 0.55 * Math.random()), Math.random() * 1.6 - 0.8, { tard: 2500 }); });
    if ((this.tic += dt) < 0.3) return; this.tic = 0;
    // Le paysage suivant s'annonce avant qu'on y soit : les deux ambiances se mélangent autour de la limite.
    const { i, d } = this.ou(), l = c.sections, F: Record<string, number> = {}, mettre = (p: P, k: number) => { if (k > 0) for (const [n, x] of Object.entries(this.pays.fond[p])) F[n] = (F[n] ?? 0) + x * k; }, r = l[i].longueur - d, a = r < 70 && i < l.length - 1 ? 0.5 - 0.5 * enfonce(0, 70, r) : 0, b = d < 70 && i ? 0.5 - 0.5 * enfonce(0, 70, d) : 0;
    mettre(l[i].paysage, 1 - a - b); if (a) mettre(l[i + 1].paysage, a); if (b) mettre(l[i - 1].paysage, b);
    F.vent = (F.vent ?? 0) * (0.5 + w.vent / 40) + haut * 0.7 + (l[i].exposition * Math.max(0, w.vent - 20)) / 60; if (F.crete) F.crete *= 0.5 + w.vent / 40;
    if (w.pluie) F[w.temperature < 2 ? 'neigeTombe' : 'pluie'] = 0.9; F.public = 0.9 * Math.max(1 - enfonce(30, 170, D.d), enfonce(220, 20, total - D.d)) * (1 - haut * 0.6);
    const essouffle = !v && !question && !D.arrive && this.parti ? enfonce(0.76, 0.95, e.part) * 0.75 + (e.creux ? 0.3 : 0) : 0; F[m.e.coureur.femme ? 'essouffleF' : 'essouffle'] = jeParle() ? 0 : essouffle; if (e.creux) { for (const n of Object.keys(F)) if (n !== 'public' && !n.startsWith('ess')) F[n] *= 0.45; F.coeur = 0.9; }
    if (question && !this.fini) for (const n of Object.keys(F)) F[n] *= 0.75; if (pause) for (const n of Object.keys(F)) F[n] *= 0.25;
    for (const n of Object.keys(F)) F[n] *= 0.8; ambiance(F, pause ? 0.4 : 0.9);
  }
  fermer() { silence(); }
}
/** En dehors des courses : le calme avant, le dehors qui attend. */
export function ambianceEcran(ecran: string, phase?: string): void { if (reglages.son <= 0) return silence(); ambiance(ecran === 'jeu' && phase === 'materiel' ? { soir: 0.35, grillons: 0.2 } : ecran === 'jeu' ? { campagne: 0.22 } : { campagne: 0.3, vent: 0.18, alpage: 0.2 }, 1.5); }
