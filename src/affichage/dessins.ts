import { svg, type TemplateResult } from 'lit-html';
import { longueurTotale, pente } from '../simulation/course';
import type { Course } from '../simulation/types';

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
