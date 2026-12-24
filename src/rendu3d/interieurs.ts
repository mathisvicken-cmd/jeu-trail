import { CanvasTexture, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, RepeatWrapping, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, type Object3D, type Texture } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { aliment, baton, casquette, medaille } from './equipement';
import { Atelier } from './objets';

/**
 * Les lieux de la préparation : la chambre, le bureau, le salon de Noé. De vraies pièces, bâties autour du coureur,
 * qui se tient en (0, 0) et regarde l'objectif. Le mur du fond est à deux mètres derrière lui ; le mobilier occupe la droite, sous les choix.
 */
export type Piece = 'chambre' | 'bureau' | 'noe';
/** Ce qui se voit dans la chambre : les dossards épinglés, la médaille, et ce qui attend sur le lit. */
export interface Chambre { dossards: number[]; medaille: boolean; /** Objets posés sur le lit, avec leur prix s'il reste à payer. */ lit: { id: string; prix: number; pris: boolean }[] | null }
export const LUMIERE_PIECE: Record<Piece, { soleil: [number, number, number]; teinte: string; force: number; ciel: string; sol: string; doux: number; exposition: number }> = {
  chambre: { soleil: [2.4, 2.6, 3.2], teinte: '#ffd9a8', force: 2.5, ciel: '#c9cfe0', sol: '#8a6a4a', doux: 1.5, exposition: 0.98 },
  bureau: { soleil: [2.6, 3.2, 2.8], teinte: '#eaf0f6', force: 2.3, ciel: '#d6e0ea', sol: '#7c8086', doux: 1.7, exposition: 0.98 },
  noe: { soleil: [2.2, 2.2, 3.2], teinte: '#ffc88e', force: 2.6, ciel: '#c8bfcc', sol: '#7e5a3e', doux: 1.35, exposition: 1 },
};
const R = (x: number, y: number, z: number, r = 0.02) => new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x * 0.45, y * 0.45, z * 0.45)), C = (a: number, b: number, h: number, n = 20) => new CylinderGeometry(a, b, h, n), S = (r: number) => new SphereGeometry(r, 20, 14);
const dessin = (w: number, h: number, f: (x: CanvasRenderingContext2D) => void): Texture => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
const plan = (w: number, h: number, map: Texture, x: number, y: number, z: number, rx = 0, rz = 0, rude = 0.9) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ fog: false, map, roughness: rude })); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.receiveShadow = true; return m; };
const charge = new TextureLoader(), images = new Map<string, Texture>(); const image = (u: string, rx = 1, ry = 1) => { let t = images.get(u); if (!t) { t = charge.load(u); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; images.set(u, t); } return t; };
const police = (x: CanvasRenderingContext2D, p: number, g = 700) => { x.font = `${g} ${p}px "Barlow Condensed", sans-serif`; x.textAlign = 'center'; };

/** Un dossard de papier, un peu froissé, avec ses quatre trous. */
const papier = (n: number, titre: string, bande: string) => dessin(320, 240, x => { x.fillStyle = '#f7f3e8'; x.fillRect(0, 0, 320, 240); x.fillStyle = bande; x.fillRect(0, 0, 320, 50); x.fillStyle = '#fff'; police(x, 30); x.fillText(titre, 160, 36); x.fillStyle = '#1d2a2c'; police(x, 150, 800); x.fillText(String(n), 160, 190); x.fillStyle = 'rgba(60,50,30,.09)'; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(40 * i + 9, 50); x.lineTo(40 * i + 60, 240); x.lineTo(40 * i + 66, 240); x.fill(); } x.fillStyle = '#5b564c'; for (const [a, b] of [[14, 14], [306, 14], [14, 226], [306, 226]]) { x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); } });
/** L'étiquette de prix pendue à ce qui n'est pas encore à toi. */
const prix = (n: number) => { const m = new Mesh(new PlaneGeometry(0.15, 0.08), new MeshStandardMaterial({ fog: false, map: dessin(192, 104, x => { x.fillStyle = '#f2b632'; x.fillRect(0, 0, 192, 104); x.fillStyle = '#1d2a2c'; police(x, 80, 800); x.fillText(`${n} €`, 100, 80); }), roughness: 0.8 })); return m; };

function murs(g: Group, mur: string, bas: string, sol: string, plinthe: string, lambris = 0.9) {
  const teinte = (c: string, r = 0.95, map: Texture | null = null) => new MeshStandardMaterial({ fog: false, color: c, roughness: r, map });
  const fond = new Mesh(new PlaneGeometry(16, 4.2), teinte(mur, 0.96)); fond.position.set(2, 2.1, -2); const bois = new Mesh(new PlaneGeometry(16, lambris), teinte(bas, 0.85, dessin(1024, 64, x => { for (let i = 0; i < 32; i++) { const v = 226 + ((i * 47) % 26); x.fillStyle = `rgb(${v},${v - 4},${v - 9})`; x.fillRect(i * 32, 0, 32, 64); x.fillStyle = 'rgba(40,20,5,.35)'; x.fillRect(i * 32, 0, 1.6, 64); } }))); (bois.material as MeshStandardMaterial).map!.wrapS = RepeatWrapping; (bois.material as MeshStandardMaterial).map!.repeat.set(4, 1); bois.position.set(2, lambris / 2, -1.985);
  const plancher = new Mesh(new PlaneGeometry(16, 9).rotateX(-Math.PI / 2), teinte(sol, 0.72, image('./3d/planches.webp', 9, 5))); plancher.position.set(2, 0.001, 2.4); for (const m of [fond, bois, plancher]) { m.receiveShadow = true; g.add(m); }
  const a = new Atelier(); a.a(R(16, 0.05, 0.045, 0.01), plinthe, 'bois', 2, lambris, -1.97).a(R(16, 0.1, 0.03, 0.008), plinthe, 'bois', 2, 0.05, -1.97); return a;
}
/** La fenêtre : une image du pays derrière les carreaux, et son jour qui tombe dans la pièce. */
function fenetre(g: Group, a: Atelier, u: string, x: number, y: number, l: number, h: number, cadre: string, clair: number) {
  const v = new Mesh(new PlaneGeometry(l, h), new MeshBasicMaterial({ fog: false, map: image(u), color: new Color(clair, clair, clair) })); v.position.set(x, y, -1.965); g.add(v); const z = -1.95, e = 0.055;
  for (const s of [-1, 1]) a.a(R(e, h + 0.12, 0.07, 0.01), cadre, 'peint', x + (s * (l + e)) / 2, y, z).a(R(l + 0.16, e, 0.07, 0.01), cadre, 'peint', x, y + (s * (h + e)) / 2, z); a.a(R(0.035, h, 0.05, 0.008), cadre, 'peint', x, y, z).a(R(l, 0.03, 0.05, 0.008), cadre, 'peint', x, y + h * 0.12, z).a(R(l + 0.3, 0.035, 0.17, 0.01), cadre, 'peint', x, y - h / 2 - 0.07, z + 0.05);
}
const lampe = (g: Group, a: Atelier, x: number, y: number, z: number, pied: number, force: number) => { a.a(C(0.075, 0.085, 0.025), '#5a4632', 'bois', x, y + 0.012, z).a(C(0.012, 0.012, pied, 10), '#b98d4a', 'laiton', x, y + pied / 2, z); const m = new Mesh(new CylinderGeometry(0.085, 0.14, 0.18, 28, 1, true), new MeshStandardMaterial({ fog: false, color: '#ffe3b0', emissive: '#ffb765', emissiveIntensity: 1.5, side: 2, roughness: 0.9 })); m.position.set(x, y + pied + 0.06, z); const l = new PointLight('#ffb469', force, 6, 1.7); l.position.set(x, y + pied + 0.1, z + 0.12); g.add(m, l); };
const plante = (a: Atelier, x: number, z: number, h: number, y = 0) => { a.l_([[0, 0], [0.11, 0], [0.14, 0.2], [0.15, 0.22], [0.13, 0.22], [0, 0.2]], '#b8623f', 'pierre', x, y, z); for (let i = 0; i < 13; i++) { const t = i * 2.4, r = 0.1 + 0.2 * ((i * 0.37) % 1), H = h * (0.55 + 0.45 * ((i * 0.61) % 1)); a.f([[x, y + 0.2, z], [x + Math.cos(t) * r * 0.4, y + 0.2 + H * 0.6, z + Math.sin(t) * r * 0.4], [x + Math.cos(t) * r, y + 0.2 + H, z + Math.sin(t) * r]], 0.006, '#4d7a45', 'peint', 10, 5); const f = S(0.07); f.scale(1, 0.16, 0.55); a.a(f, i % 2 ? '#5f9150' : '#4a7c46', 'peint', x + Math.cos(t) * r, y + 0.2 + H, z + Math.sin(t) * r, 0, -t, 0.5); } };
const livres = (a: Atelier, x: number, y: number, z: number, n: number, k = 0) => { const co = ['#b5493a', '#33607a', '#e0b14a', '#4f7a56', '#efe6d2', '#6a4a78', '#c97a3d']; let p = x; for (let i = 0; i < n; i++) { const e = 0.022 + 0.016 * (((i + k) * 0.37) % 1), h = 0.17 + 0.07 * (((i + k) * 0.59) % 1); a.a(R(e, h, 0.14, 0.004), co[(i * 3 + k) % co.length], 'peint', p + e / 2, y + h / 2, z, 0, 0, i === n - 1 ? -0.16 : 0); p += e + 0.002; } };

/** Ce qui attend sur le lit. Chaque objet porte son nom pour qu'on puisse le cliquer. */
function pose(id: string): Object3D {
  const a = new Atelier(), g = new Group();
  switch (id) {
    case 'casquette': { const c = casquette({ haut: 0.12, large: 0.075, long: 0.095, z: 0 }, '#f2b632'); c.position.y = -0.03; g.add(c); g.rotation.y = 0.5; return g; }
    case 'veste': a.a(R(0.42, 0.055, 0.34, 0.025), '#2f63b8', 'tissu', 0, 0.03, 0).a(R(0.30, 0.03, 0.24, 0.014), '#2a59a6', 'tissu', 0.02, 0.07, 0.03).a(R(0.17, 0.05, 0.09, 0.024), '#274f94', 'tissu', 0, 0.085, -0.12).a(R(0.012, 0.012, 0.3, 0.004), '#f0c93a', 'peint', 0.0, 0.088, 0.03); break;
    case 'gilet': for (const s of [-1, 1]) a.a(R(0.13, 0.05, 0.36, 0.024), '#1f5560', 'tissu', s * 0.1, 0.03, 0.02, 0, 0, s * 0.08).a(R(0.09, 0.03, 0.15, 0.014), '#2c6e78', 'tissu', s * 0.1, 0.062, 0.07).a(R(0.02, 0.012, 0.3, 0.004), '#f2b632', 'corde', s * 0.045, 0.062, 0.02); a.a(R(0.32, 0.06, 0.2, 0.028), '#1b4a54', 'tissu', 0, 0.035, -0.2).a(R(0.12, 0.014, 0.018, 0.005), '#22303a', 'corde', 0, 0.062, 0.08); break;
    case 'batons': for (const s of [0, 1]) { const b = baton(); b.rotation.z = Math.PI / 2; b.position.set(0.45, 0.02, s * 0.06); b.rotation.y = s * 0.05; g.add(b); } return g;
    case 'montre': a.a(new TorusGeometry(0.034, 0.009, 10, 28), '#20262c', 'caoutchouc', 0, 0.045, 0, 0.25).a(C(0.024, 0.024, 0.012, 28), '#3a4148', 'metal', 0, 0.08, 0.012, 0.45).a(C(0.019, 0.019, 0.013, 28), '#9fd6c8', 'verre', 0, 0.082, 0.014, 0.45); g.add(a.fini()); g.scale.setScalar(1.5); return g;
  }
  g.add(a.fini()); return g;
}
const PLACES: Record<string, [number, number]> = { gilet: [1.95, -0.62], veste: [2.5, -0.62], casquette: [1.45, -0.42], batons: [2.0, -0.26], montre: [2.92, -0.42] };

export interface Lieu3d { groupe: Group; /** Objets qu'on peut cliquer. */ cliquables: Object3D[]; garnir?: (c: Chambre) => void }
export function interieur(p: Piece): Lieu3d {
  const g = new Group(), cliquables: Object3D[] = [];
  if (p === 'chambre') {
    const a = murs(g, '#cfd6cf', '#c49a6c', '#e0b98c', '#a87c50'); fenetre(g, a, './fonds/soiree.webp', 2.35, 1.72, 1.15, 0.95, '#efe7d6', 1.05);
    // Le lit, en long contre le mur : c'est là qu'on prépare ses affaires.
    a.a(R(2.25, 0.2, 1.12, 0.03), '#a5754a', 'bois', 2.2, 0.26, -0.62).a(R(0.07, 0.85, 1.14, 0.03), '#a5754a', 'bois', 3.34, 0.43, -0.62).a(R(0.07, 0.52, 1.14, 0.03), '#a5754a', 'bois', 1.07, 0.27, -0.62).a(R(2.16, 0.17, 1.05, 0.07), '#f3ead9', 'tissu', 2.2, 0.42, -0.62).a(R(1.98, 0.075, 1.12, 0.036), '#33607a', 'tissu', 2.1, 0.5, -0.61).a(R(1.98, 0.02, 0.1, 0.009), '#e9dfc9', 'tissu', 2.1, 0.531, -0.98).a(R(0.4, 0.13, 0.62, 0.06), '#fbf6ea', 'tissu', 3.08, 0.575, -0.78, 0, 0, 0.12);
    for (let i = 0; i < 5; i++) a.a(R(0.02, 0.006, 1.1, 0.003), '#4a7a94', 'tissu', 1.32 + i * 0.37, 0.538, -0.61);
    a.a(R(0.42, 0.45, 0.36, 0.015), '#b98656', 'bois', 0.74, 0.225, -1.72).a(R(0.34, 0.15, 0.02, 0.006), '#c99868', 'bois', 0.74, 0.3, -1.535).a(S(0.014), '#6a4a2c', 'bois', 0.74, 0.3, -1.52); lampe(g, a, 0.72, 0.45, -1.74, 0.24, 5.5); livres(a, 0.84, 0.45, -1.72, 3, 2);
    a.a(R(1.0, 0.03, 0.2, 0.008), '#a5754a', 'bois', 3.75, 1.55, -1.86); livres(a, 3.35, 1.565, -1.86, 11); a.a(R(1.9, 0.014, 1.2, 0.006), '#b5533f', 'tissu', 1.9, 0.008, 0.62).a(R(1.7, 0.016, 1.0, 0.006), '#d9c6a0', 'tissu', 1.9, 0.009, 0.62).a(R(1.6, 0.018, 0.9, 0.006), '#b5533f', 'tissu', 1.9, 0.01, 0.62);
    // Une corde tendue au mur : les dossards y sont pincés.
    a.f([[-1.6, 2.02, -1.94], [-0.5, 1.94, -1.93], [0.75, 2.03, -1.94]], 0.004, '#e8dcc0', 'corde', 20, 6); g.add(a.fini());
    const mur = new Group(), lit = new Group(); g.add(mur, lit); let cle = '';
    const garnir = (c: Chambre) => {
      const k = JSON.stringify(c); if (k === cle) return; cle = k; mur.clear(); lit.clear(); cliquables.length = 0;
      const D: [number, string, string][] = [[2714, 'LES 10 KM DU PONT', '#3a6a8a'], [88, 'CROSS DE L’ÉCOLE', '#a3553d'], ...c.dossards.map(n => [n, 'RONDE DES MÉLÈZES', '#c98a1f'] as [number, string, string])]; const X = [-0.62, 0.5, -0.95, 0.86, -0.3];
      D.slice(-5).forEach(([n, t, b], i) => { const y = 1.80 - 0.02 * (i % 2); const d = plan(0.29, 0.218, papier(n, t, b), X[i], y, -1.925 + 0.004 * i, 0, (i % 2 ? -1 : 1) * 0.05); d.castShadow = true; mur.add(d); const q = new Atelier(); for (const s of [-1, 1]) q.a(R(0.012, 0.05, 0.016, 0.003), '#d9a86a', 'bois', X[i] + s * 0.1, y + 0.115, -1.915); mur.add(q.fini()); });
      if (c.medaille) { const m = medaille(); m.position.set(0.16, 1.62, -1.9); m.scale.setScalar(1.5); mur.add(m); }
      for (const o of c.lit ?? []) { if (o.pris) continue; const q = pose(o.id), [x, z] = PLACES[o.id] ?? [2.2, -0.5], e = new Group(); e.add(q); e.position.set(x, 0.54, z); e.userData.id = o.id; e.traverse(m => { if ((m as Mesh).isMesh) m.castShadow = true; }); if (o.prix) { const t = prix(o.prix); t.position.set(o.id === 'batons' ? 0.1 : 0.14, 0.09, 0.2); t.rotation.set(-0.7, 0, 0.12); e.add(t); } lit.add(e); cliquables.push(e); }
      if (c.lit) { ['gel', 'compote', 'barre'].forEach((id, i) => { for (let j = 0; j < 2; j++) { const q = aliment(id); q.rotation.set(-Math.PI / 2, 0, 0.5 * j - 0.2 + i); q.position.set(1.2 + 0.09 * j + 0.03 * i, 0.555, -0.86 + 0.15 * i); q.scale.setScalar(1.15); lit.add(q); } }); const f = aliment('gourde'); f.position.set(1.62, 0.54, -0.9); lit.add(f); }
    };
    return { groupe: g, cliquables, garnir };
  }
  if (p === 'bureau') {
    const a = murs(g, '#dfe3e2', '#c9cdcf', '#b9b2a6', '#9aa1a6', 0.75); fenetre(g, a, './fonds/bureau.webp', 1.9, 1.8, 2.3, 1.1, '#f1f3f4', 1.1);
    a.a(R(1.9, 0.045, 0.8, 0.012), '#d9b88c', 'bois', 2.3, 0.75, -0.85); for (const x of [1.42, 3.18]) a.a(R(0.05, 0.73, 0.7, 0.012), '#50585e', 'metal', x, 0.365, -0.85);
    for (const x of [2.0, 2.68]) a.a(R(0.62, 0.38, 0.03, 0.012), '#23292e', 'peint', x, 1.12, -1.02, 0, x < 2.3 ? 0.14 : -0.14).a(C(0.02, 0.02, 0.2, 10), '#3a4147', 'metal', x, 0.86, -1.05).a(R(0.24, 0.012, 0.16, 0.005), '#3a4147', 'metal', x, 0.78, -1.05);
    a.a(R(0.44, 0.02, 0.15, 0.008), '#e8e6df', 'peint', 2.2, 0.783, -0.68).a(R(0.06, 0.025, 0.1, 0.012), '#e8e6df', 'peint', 2.55, 0.785, -0.68).a(C(0.04, 0.034, 0.095, 24), '#e4572e', 'peint', 1.65, 0.82, -0.72).a(new TorusGeometry(0.026, 0.006, 8, 18), '#e4572e', 'peint', 1.607, 0.82, -0.72);
    for (let i = 0; i < 6; i++) a.a(R(0.22, 0.012, 0.3, 0.003), i % 2 ? '#f4efe2' : '#e6e0cf', 'peint', 3.0, 0.78 + i * 0.012, -0.72, 0, 0.07 * (i % 3));
    a.a(R(0.5, 0.09, 0.48, 0.04), '#33607a', 'tissu', 2.35, 0.48, -0.1).a(R(0.46, 0.55, 0.07, 0.034), '#33607a', 'tissu', 2.35, 0.86, 0.14, 0.1).a(C(0.025, 0.025, 0.36, 12), '#3a4147', 'metal', 2.35, 0.27, -0.1); for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2; a.t([2.35, 0.09, -0.1], [2.35 + 0.27 * Math.cos(t), 0.05, -0.1 + 0.27 * Math.sin(t)], 0.02, 0.014, '#3a4147', 'metal').a(S(0.028), '#20262c', 'caoutchouc', 2.35 + 0.27 * Math.cos(t), 0.028, -0.1 + 0.27 * Math.sin(t)); }
    plante(a, 0.62, -1.62, 0.75); a.a(C(0.16, 0.16, 0.03, 36), '#f4f1e8', 'peint', -0.55, 2.02, -1.96, Math.PI / 2).a(new TorusGeometry(0.16, 0.012, 10, 40), '#3a4147', 'metal', -0.55, 2.02, -1.945).a(R(0.012, 0.1, 0.008, 0.003), '#20262c', 'peint', -0.55, 2.06, -1.935).a(R(0.009, 0.12, 0.008, 0.003), '#20262c', 'peint', -0.51, 2.0, -1.932, 0, 0, 1.1);
    g.add(a.fini()); g.add(plan(0.5, 0.36, dessin(500, 360, x => { x.fillStyle = '#f7f5ee'; x.fillRect(0, 0, 500, 360); x.fillStyle = '#33607a'; police(x, 46); x.fillText('OBJECTIFS DU TRIMESTRE', 250, 62); x.strokeStyle = '#e4572e'; x.lineWidth = 9; x.beginPath(); x.moveTo(50, 300); x.lineTo(160, 250); x.lineTo(270, 265); x.lineTo(440, 120); x.stroke(); x.strokeStyle = '#aab2b6'; x.lineWidth = 3; x.strokeRect(6, 6, 488, 348); }), 0.35, 1.72, -1.94)); return { groupe: g, cliquables };
  }
  // Chez Noé : un fauteuil, sa canne, et les montagnes au mur.
  const a = murs(g, '#d8c3a0', '#8a6444', '#c79a70', '#6e4d33', 1); fenetre(g, a, './fonds/melezes.webp', 2.7, 1.75, 1.1, 0.95, '#7a583c', 0.95);
  a.a(R(0.78, 0.2, 0.72, 0.07), '#7a8a5a', 'tissu', 1.2, 0.3, -0.72).a(R(0.8, 0.8, 0.2, 0.09), '#7a8a5a', 'tissu', 1.2, 0.72, -1.1, -0.12); for (const s of [-1, 1]) a.a(R(0.17, 0.5, 0.74, 0.075), '#6f7f50', 'tissu', 1.2 + s * 0.45, 0.4, -0.74); for (const [x, z] of [[0.78, -0.4], [1.62, -0.4]]) a.a(C(0.022, 0.016, 0.12, 10), '#5a3f28', 'bois', x, 0.06, z);
  a.t([1.8, 0, -0.3], [1.73, 0.84, -0.55], 0.012, 0.014, '#5d4a35', 'bois').f([[1.73, 0.84, -0.55], [1.725, 0.9, -0.56], [1.68, 0.92, -0.54], [1.64, 0.89, -0.52]], 0.014, '#5d4a35', 'bois', 12, 8);
  a.a(R(2.0, 0.014, 1.5, 0.006), '#8a3f35', 'tissu', 1.3, 0.008, 0.1).a(R(1.8, 0.016, 1.3, 0.006), '#e0cfa6', 'tissu', 1.3, 0.009, 0.1).a(R(1.68, 0.018, 1.18, 0.006), '#4a5f6e', 'tissu', 1.3, 0.01, 0.1);
  a.a(C(0.36, 0.36, 0.035, 36), '#a5754a', 'bois', 2.25, 0.5, -0.35); for (let i = 0; i < 3; i++) { const t = i * 2.1 + 0.4; a.t([2.25 + 0.12 * Math.cos(t), 0.49, -0.35 + 0.12 * Math.sin(t)], [2.25 + 0.27 * Math.cos(t), 0, -0.35 + 0.27 * Math.sin(t)], 0.02, 0.015, '#8a5f3a'); }
  for (const [x, z, c] of [[2.12, -0.28, '#e9dfc9'], [2.38, -0.42, '#33607a']] as const) a.a(C(0.04, 0.034, 0.09, 24), c, 'pierre', x, 0.563, z).a(new TorusGeometry(0.024, 0.006, 8, 18), c, 'pierre', x + 0.042, 0.563, z);
  a.a(R(1.7, 0.035, 0.24, 0.01), '#7a583c', 'bois', 3.3, 1.12, -1.85); livres(a, 2.6, 1.14, -1.86, 9, 3); plante(a, 3.75, -1.5, 0.8); lampe(g, a, 0.26, 0, -1.6, 1.38, 7); g.add(a.fini());
  // Les cadres : les sommets qu'il a courus.
  for (const [u, x, y, l, h, r] of [['melezes', -0.62, 1.82, 0.52, 0.36, 0.02], ['blanche', -0.72, 1.36, 0.34, 0.25, -0.02], ['calanques', 0.72, 1.98, 0.4, 0.28, -0.015]] as [string, number, number, number, number, number][]) { const b = new Atelier(); b.a(R(l + 0.05, h + 0.05, 0.025, 0.008), '#5d4a35', 'bois', x, y, -1.965, 0, 0, r); g.add(b.fini(), plan(l, h, image(`./fonds/${u}.webp`), x, y, -1.948, 0, r)); }
  for (let i = 0; i < 3; i++) { const m = medaille(); m.position.set(-0.28 + i * 0.09, 1.52 - 0.03 * (i % 2), -1.94); m.scale.setScalar(1.2); g.add(m); } return { groupe: g, cliquables };
}
/** Vide la mémoire graphique d'un lieu qu'on quitte ; les textures partagées restent. */
export function demolir(l: Lieu3d): void { l.groupe.removeFromParent(); l.groupe.traverse(o => { const m = o as Mesh; if (m.isMesh) m.geometry.dispose(); }); }
