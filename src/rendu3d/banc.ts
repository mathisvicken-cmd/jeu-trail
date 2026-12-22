// Banc de prises de vue (hors du jeu publié) : ?s=distance&a=ambiance&q=qualité&v=vitesse…
import { AMBIANCES } from './ciel'; import { Monde, type Qualite } from './scene';
const q = new URLSearchParams(location.search), n = (k: string, d: number) => +(q.get(k) ?? d);
const m = new Monde(document.getElementById('c') as HTMLCanvasElement, (q.get('q') ?? 'normale') as Qualite), t0 = performance.now();
m.ambiance = AMBIANCES[q.get('a') ?? 'soir'];
await m.charger({ femme: q.get('f') === '1', peau: '#e0a884', tenue: '#e4572e', short: '#22303a', gilet: '#1f5560', accent: '#f2b632', chaussures: '#f2b632', cheveux: '#4a3020', coiffure: q.get('f') === '1' ? 'ponytail01' : 'short02', casquette: q.get('cap') === '1' }, () => {});
console.log('charge', Math.round(performance.now() - t0));
const p = m.parcours; let s = n('s', 30);
const w = window as unknown as { photo: (s: number, k?: number) => void; m: Monde }; w.m = m;
w.photo = (d, k = 3) => { s = d; m.couper(); for (let i = 0; i < k; i++) { const pe = (p.lire(p.h, s + 2) - p.lire(p.h, s - 2)) / 4, marche = pe > 0.16, v = n('v', marche ? 1.25 : pe < -0.05 ? 3.9 : 3.1); s += v / 30; m.image({ s, allure: { course: marche ? 0 : 1, vitesse: v, pente: pe, fatigue: n('fat', 0.15), mains: pe > 0.18 ? 1 : 0 } }, 1 / 30); } };
w.photo(s); const tri: Record<string, number> = {}; m.scene.traverse(o => { const x = o as unknown as { isMesh?: boolean; count?: number; material: { type: string }; castShadow: boolean; geometry: { index: { count: number } | null } }; if (x.isMesh && o.visible) { const k = x.material.type + (x.castShadow ? '*' : '') + (x.count === undefined ? '' : 'i'); tri[k] = (tri[k] ?? 0) + (x.geometry.index?.count ?? 0) / 3 * (x.count ?? 1); } }); console.log('appels', m.rendu.info.render.calls, 'triangles', m.rendu.info.render.triangles, JSON.stringify(tri)); document.title = 'pret';
if (q.get('pres')) { const h = m.heros.foulee.racine, a = n('pres', 0), r = n('dist', 2.6); m.camera.fov = 40; m.camera.updateProjectionMatrix(); m.camera.position.set(h.position.x + Math.sin(h.rotation.y + a) * r, h.position.y + 1.35, h.position.z + Math.cos(h.rotation.y + a) * r); m.camera.lookAt(h.position.x, h.position.y + 0.95, h.position.z); }
