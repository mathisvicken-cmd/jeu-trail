/**
 * Enregistre les gestes du public (applaudir, tendre la main, agiter une cloche…), joués par le coureur du jeu, en boucles prêtes à être rejouées par des centaines de personnes à la fois.
 * Usage : FOULE=1 npx vitest run outils/foule-gestes.ts --config outils/vitest.foule.config.ts  →  public/3d/foule/gestes.bin
 */
// @ts-ignore : lancé par vitest, sous Node.
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { modele, textures } from '../tests/modeles';
import { Coureur } from '../src/rendu3d/coureur';
import { IMAGES, OS_FOULE, RYTHME, GESTES_FOULE } from '../src/rendu3d/foule-gestes';
const V = (x: number, y: number, z: number) => new Vector3(x, y, z), si = Math.sin, co = Math.cos;
type Jeu = (c: Coureur, t: number, dt: number) => void;
const P = (IMAGES / RYTHME), w = (n: number) => (2 * Math.PI * n) / P; // Tout balance un nombre entier de fois par boucle.
const deux = (c: Coureur, l: Vector3, r: Vector3, o: (x: 1 | -1) => { paume?: Vector3; axe?: Vector3; poing?: number }) => { c.tendre('l', l, o(1)); c.tendre('r', r, o(-1)); };
const JEUX: Record<(typeof GESTES_FOULE)[number], Jeu> = {
  applaudir: (c, _, dt) => { c.foulee.fete = false; c.debout(dt, 1, 0); },
  applaudirHaut: (c, t, dt) => { const e = 0.03 + 0.13 * (0.5 + 0.5 * co(t * w(9))), y = 1.86 + 0.03 * si(t * w(2)); deux(c, V(e, y, 0.24), V(-e, y, 0.24), x => ({ paume: V(-x, 0.05, 0.1).normalize() })); c.debout(dt, 0, 0); },
  sauter: (c, _, dt) => { c.foulee.fete = true; c.debout(dt, 1, 0); },
  saluer: (c, t, dt) => { c.tendre('r', V(-0.36 - 0.14 * si(t * w(5)), 1.9, 0.18), { paume: V(0.15 - 0.25 * si(t * w(5)), 0.05, 1).normalize() }); c.debout(dt, 0, 0); },
  main: (c, t, dt) => { c.tendre('r', V(-0.13 + 0.03 * si(t * w(2)), 1.16 + 0.035 * si(t * w(4)), 0.62 + 0.04 * si(t * w(3))), { paume: V(0.45, 0.35, 0.75).normalize() }); c.debout(dt, 0, 0.1 * si(t * w(1))); },
  pancarte: (c, t, dt) => { const y = 0.055 * si(t * w(3)), x = 0.03 * si(t * w(2)); deux(c, V(0.02 + x, 1.17 + y, 0.33), V(-0.02 + x, 1.42 + y, 0.34), () => ({ axe: V(0, 1, 0), poing: 1.3 })); c.debout(dt, 0, 0); },
  cloche: (c, t, dt) => { const a = si(t * w(10)); c.tendre('r', V(-0.33 + 0.05 * a, 1.62 + 0.05 * si(t * w(2)), 0.34), { axe: V(0.35 * a, 1, 0.1).normalize(), poing: 1.3 }); c.debout(dt, 0, 0.1 * si(t * w(1))); },
  filmer: (c, t, dt) => { const x = 0.05 * si(t * w(1)), y = 1.57 + 0.012 * si(t * w(2)); deux(c, V(0.075 + x, y, 0.4), V(-0.075 + x, y, 0.4), s => ({ paume: V(-s * 0.9, 0.1, -0.4).normalize() })); c.debout(dt, 0, 0.12 * si(t * w(1))); },
  crier: (c, t, dt) => { const y = 1.53 + 0.02 * si(t * w(3)); deux(c, V(0.085, y, 0.2), V(-0.085, y, 0.2), s => ({ paume: V(-s * 0.8, 0, -0.6).normalize() })); c.debout(dt, 0, 0); },
  poings: (c, t, dt) => { const a = Math.max(0, si(t * w(5))); deux(c, V(0.27, 1.72 + 0.2 * a, 0.2), V(-0.27, 1.72 + 0.2 * a, 0.2), () => ({ axe: V(0, 0, 1), poing: 1.4 })); c.debout(dt, 0, 0); },
  regarder: (c, t, dt) => { c.debout(dt, 0, 0.25 * si(t * w(1))); },
};
it('gestes du public', async () => {
  const m = await modele('male'), F = Math.round(0.6 * RYTHME), out = new Int16Array(GESTES_FOULE.length * IMAGES * (OS_FOULE.length * 4 + 3)); let k = 0;
  for (const g of GESTES_FOULE) {
    let s = 7; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const c = new Coureur(m, textures, { femme: false, peau: '#fff', tenue: '#fff', short: '#fff', gilet: '', accent: '#fff', chaussures: '#fff', cheveux: '#fff', casquette: false, coiffure: 'short02' }), R = c.foulee.racine, os = OS_FOULE.map(n => R.getObjectByName(n)!); c.foulee.sol = () => 0; c.pres.value = 0.01; c.placer(0, 0, 0, 0);
    const vues: { q: Quaternion[]; p: Vector3 }[] = [], sous = 4, dt = 1 / RYTHME / sous; let t = -4; while (t < P + F / RYTHME) { for (let i = 0; i < sous; i++) { JEUX[g](c, t, dt); t += dt; } if (t > -1e-6) { R.updateMatrixWorld(true); vues.push({ q: os.map(o => { // La rotation dans le repère du premier parent gardé : les petits os intermédiaires du coureur disparaissent.
      let a = o.parent!; while (a !== R && !OS_FOULE.includes(a.name)) a = a.parent!; return a.getWorldQuaternion(new Quaternion()).invert().multiply(o.getWorldQuaternion(new Quaternion())); }), p: R.worldToLocal(os[1].getWorldPosition(new Vector3())) }); } }
    const f = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767); for (let i = 0; i < IMAGES; i++) { const a = vues[i], b = i < F ? vues[i + IMAGES] : null, u = b ? (i + 0.5) / F : 1, e = u * u * (3 - 2 * u); for (let j = 0; j < os.length; j++) { const q = b ? b.q[j].clone().slerp(a.q[j], e) : a.q[j]; out[k++] = f(q.x); out[k++] = f(q.y); out[k++] = f(q.z); out[k++] = f(q.w); } const p = b ? b.p.clone().lerp(a.p, e) : a.p; out[k++] = f(p.x / 2); out[k++] = f(p.y / 2); out[k++] = f(p.z / 2); }
  }
  writeFileSync(new URL('../public/3d/foule/gestes.bin', import.meta.url), new Uint8Array(out.buffer));
}, 60000);
