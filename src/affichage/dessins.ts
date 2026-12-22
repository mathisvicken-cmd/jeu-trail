import { svg, type TemplateResult } from 'lit-html';
import { tirage } from '../simulation/alea';
import { longueurTotale, pente } from '../simulation/course';
import type { Course } from '../simulation/types';

/** Montagnes par découpage successif : une crête crédible, toujours la même pour une graine donnée. */
function crete(graine: number, base: number, haut: number, rugosite: number): string {
  let pts = [0.3, 0.75, 0.45, 0.9, 0.35, 0.6];
  for (let n = 0; n < 5; n++) pts = pts.flatMap((p, i) => i === pts.length - 1 ? [p] : [p, (p + pts[i + 1]) / 2 + (tirage(graine, `${n}:${i}`) - 0.5) * rugosite * 0.6 ** n]);
  return `M0 900 ${pts.map((p, i) => `L${((i / (pts.length - 1)) * 1600).toFixed(0)} ${(base - p * haut).toFixed(0)}`).join(' ')} L1600 900Z`;
}
function sapins(graine: number, n: number, y: number, h: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = (i + tirage(graine, `x${i}`)) * (1600 / n), t = h * (0.55 + 0.6 * tirage(graine, `h${i}`)), b = y + 26 * Math.sin(x / 190 + graine) + 14, w = t * 0.2;
    for (let e = 0; e < 4; e++) { const yy = b - t * (0.12 + e * 0.21), l = w * (1.15 - e * 0.25); d += `M${(x - l).toFixed(1)} ${yy.toFixed(1)}L${x.toFixed(1)} ${(yy - t * 0.36).toFixed(1)}L${(x + l).toFixed(1)} ${yy.toFixed(1)}Z`; }
    d += `M${(x - 1.5).toFixed(1)} ${(b - t * 0.2).toFixed(1)}h3v${(t * 0.2).toFixed(1)}h-3Z`;
  }
  return d;
}
export const decor = (): TemplateResult => svg`<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
  <defs>
    <linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7fae"/><stop offset=".45" stop-color="#8cc3d3"/><stop offset=".72" stop-color="#fbdca6"/></linearGradient>
    <radialGradient id="soleil"><stop offset="0" stop-color="#fffbe9"/><stop offset=".14" stop-color="#fff0c0"/><stop offset=".2" stop-color="#ffe3a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
    <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color="#8fb0bf"/><stop offset=".75" stop-color="#e9d3b0"/></linearGradient>
    <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#4e7f86"/><stop offset=".9" stop-color="#a5b790"/></linearGradient>
    <linearGradient id="pre" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9b856"/><stop offset="1" stop-color="#4c7a3c"/></linearGradient>
    <linearGradient id="chemin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4dfae"/><stop offset="1" stop-color="#cda56c"/></linearGradient>
    <filter id="flou"><feGaussianBlur stdDeviation="9"/></filter>
  </defs>
  <rect width="1600" height="900" fill="url(#ciel)"/>
  <circle cx="1130" cy="330" r="420" fill="url(#soleil)"/>
  <g class="nuages" fill="#fff" filter="url(#flou)">${[0, 1].map(k => svg`<g transform="translate(${k * 1600} 0)">${[[180, 150, 1.3], [620, 95, .8], [980, 190, 1], [1400, 120, 1.25]].map(([x, y, s]) => svg`<g transform="translate(${x} ${y}) scale(${s})" opacity=".85"><ellipse rx="110" ry="18"/><ellipse cx="-35" cy="-18" rx="46" ry="26"/><ellipse cx="28" cy="-24" rx="56" ry="34"/></g>`)}</g>`)}</g>
  <path d=${crete(4, 640, 330, 0.55)} fill="url(#m1)"/>
  <path d=${crete(11, 720, 250, 0.4)} fill="url(#m2)"/>
  <path d=${sapins(3, 85, 690, 74)} fill="#2f5d55"/>
  <path d="M0 700Q300 640 640 690T1220 668T1600 700V900H0Z" fill="url(#pre)"/>
  <path d="M1180 676C1130 700 1290 722 1180 752S820 800 960 900H1420C1180 820 1330 770 1300 735S1200 700 1192 676Z" fill="url(#chemin)"/>
  <path d=${sapins(8, 26, 815, 190)} fill="#1f463f" transform="translate(-900 30)"/>
  <path d=${sapins(5, 26, 815, 210)} fill="#1f463f" transform="translate(1340 34)"/>
</svg>`;

export interface Apparence { tenue: string; peau: string; coiffure: string }
/** Le coureur, de profil. Sert de portrait en attendant la version 3D. */
export const portrait = (a: Apparence): TemplateResult => svg`<svg viewBox="0 0 200 250" class="portrait" role="img" aria-label="Ton coureur">
  <ellipse cx="98" cy="238" rx="62" ry="7" fill="#0003"/>
  <g stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M92 142L66 176L30 184" stroke=${a.peau} stroke-width="15" style="filter:brightness(.82)"/><path d="M30 184l-8 14" stroke="#2c3e46" stroke-width="13"/>
    <path d="M92 142L80 159" stroke="#1d2a31" stroke-width="22"/>
    <path d="M100 82L76 102L56 88" stroke=${a.peau} stroke-width="11" style="filter:brightness(.82)"/>
    <path d="M106 80L94 136" stroke=${a.tenue} stroke-width="35"/>
    <path d="M92 78L82 118" stroke="#24343c" stroke-width="19"/><path d="M96 72Q112 88 100 116" stroke="#24343c" stroke-width="4"/>
    <path d="M96 142L132 162L128 204" stroke=${a.peau} stroke-width="16"/><path d="M96 142L117 154" stroke="#263842" stroke-width="24"/>
    <path d="M129 214l18 3" stroke="#f2b632" stroke-width="13"/><path d="M128 198l0 6" stroke="#fdf3dc" stroke-width="16"/>
    <path d="M108 82L122 110L148 98" stroke=${a.peau} stroke-width="12"/><path d="M107 80L114 95" stroke=${a.tenue} stroke-width="17"/>
    <path d="M112 66L114 50" stroke=${a.peau} stroke-width="13"/>
  </g>
  <ellipse cx="119" cy="42" rx="17" ry="20" fill=${a.peau}/><path d="M134 42l6 6-6 2z" fill=${a.peau}/>
  ${a.coiffure === 'long' ? svg`<path d="M133 28Q118 12 102 28Q96 42 104 54Q88 56 74 46Q84 66 108 60L108 40Z" fill="#4a3022"/>` : a.coiffure === 'casquette' ? svg`<path d="M101 38Q102 18 121 19Q134 21 135 34L152 38L150 42L101 41Z" fill=${a.tenue}/>` : a.coiffure === 'boucle' ? svg`<g fill="#2b1c16"><circle cx="104" cy="38" r="9"/><circle cx="106" cy="26" r="10"/><circle cx="118" cy="20" r="10"/><circle cx="129" cy="25" r="8"/></g>` : svg`<path d="M102 44Q98 18 120 20Q136 21 135 33Q120 32 110 34L108 44Z" fill="#3a271d"/>`}
  <circle cx="129" cy="41" r="1.8" fill="#222"/>
</svg>`;

export const COULEUR_PAYSAGE = { village: '#c98f62', foret: '#3f7a5c', pierrier: '#9b8f86', crete: '#7f9bb0', alpage: '#9caf4c' } as const;
export const NOM_PAYSAGE = { village: 'Village', foret: 'Forêt', pierrier: 'Pierrier', crete: 'Crête', alpage: 'Alpage' } as const;

const cache = new Map<string, { km: number; alt: number }[]>();
export function altitudes(c: Course) {
  let l = cache.get(c.id);
  if (!l) {
    l = []; let a = c.altitudeDepart, d = 0;
    c.sections.forEach((s, i) => { for (let x = 0; x < s.longueur; x += 20) { if (d % 100 === 0) l!.push({ km: d / 1000, alt: a }); a += pente(c, i, x) * 20; d += 20; } });
    l.push({ km: d / 1000, alt: a }); cache.set(c.id, l);
  }
  return l;
}
export function profil(c: Course, o: { d?: number; actif?: number; hauteur?: number; tenue?: string } = {}): TemplateResult {
  const L = 1000, H = o.hauteur ?? 210, pts = altitudes(c), tot = longueurTotale(c) / 1000;
  const min = Math.min(...pts.map(p => p.alt)) - 40, max = Math.max(...pts.map(p => p.alt)) + 60;
  const X = (km: number) => (km / tot) * L, Y = (a: number) => H - 22 - ((a - min) / (max - min)) * (H - 40);
  let deb = 0;
  const ici = o.d === undefined ? null : (() => { const km = Math.max(0, o.d) / 1000, i = Math.min(pts.length - 2, Math.floor(km * 10)), q = pts[i], r = pts[i + 1]; return { x: X(km), y: Y(q.alt + (r.alt - q.alt) * Math.min(1, (km - q.km) / Math.max(0.001, r.km - q.km))) }; })();
  return svg`<svg viewBox="0 0 ${L} ${H}" class="profil" role="img" aria-label="Profil du parcours">
    ${c.sections.map((s, i) => {
      const a = deb, b = (deb += s.longueur / 1000), z = pts.filter(p => p.km >= a - 0.001 && p.km <= b + 0.001);
      return svg`<g opacity=${o.actif === undefined || o.actif === i ? 1 : 0.62}><path d=${`M${X(a)} ${H - 22} ${z.map(p => `L${X(p.km).toFixed(1)} ${Y(p.alt).toFixed(1)}`).join(' ')} L${X(b)} ${H - 22}Z`} fill=${COULEUR_PAYSAGE[s.paysage]}/>
      ${s.ravito ? svg`<g transform="translate(${X(b)} ${Y(z.at(-1)!.alt)})"><path d="M0 0V-26" stroke="#fdf3dc" stroke-width="2"/><path d="M0 -26h20l-5 6 5 6h-20z" fill="#f2b632"/></g>` : ''}</g>`;
    })}
    <path d=${'M' + pts.map(p => `${X(p.km).toFixed(1)} ${Y(p.alt).toFixed(1)}`).join('L')} fill="none" stroke="#fdf3dc" stroke-width="2.5" stroke-linejoin="round"/>
    ${[0, 2, 4, 6, 8, 10].filter(k => k <= tot).map(k => svg`<text x=${Math.max(4, X(k))} y=${H - 5} class="graduation" text-anchor=${k ? 'middle' : 'start'}>${k} km</text>`)}
    ${ici ? svg`<path d="M${ici.x} ${ici.y}V${H - 22}" stroke="#fdf3dc" stroke-dasharray="3 4" opacity=".7"/><circle cx=${ici.x} cy=${ici.y - 9} r="10" fill=${o.tenue ?? '#e4572e'} stroke="#fdf3dc" stroke-width="3"/>` : ''}
  </svg>`;
}
