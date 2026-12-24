import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight } from 'three';
/** Ce que le début du jeu a de plus que les courses : une lampe sous l'arche, un banc. Tout est chargé d'un bloc, à la demande. */
export { Monde, tranche } from './scene'; export { lieuDe, ELAN } from './direct'; export { Plateau } from './scenes'; export { AMBIANCES } from './ciel'; export { salete } from './traits';
export const lampe = (): PointLight => new PointLight('#ffd9a0', 90, 46, 1.6);
export function banc(): Group {
  const g = new Group(), bois = new MeshStandardMaterial({ color: '#8a6a45', roughness: 0.85 }), fonce = new MeshStandardMaterial({ color: '#5d4a35', roughness: 0.9 }), a = (geo: BoxGeometry | CylinderGeometry | PlaneGeometry, mat: MeshStandardMaterial, x: number, y: number, z: number, rx = 0, rz = 0) => { const o = new Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  for (const z of [-0.17, -0.02, 0.13]) a(new BoxGeometry(1.9, 0.035, 0.135), bois, 0, 0.425, z); for (const y of [0.62, 0.79]) a(new BoxGeometry(1.9, 0.13, 0.03), bois, 0, y, -0.29 - (y - 0.62) * 0.2, -0.18); for (const x of [-0.78, 0.78]) { a(new BoxGeometry(0.09, 0.41, 0.36), fonce, x, 0.2, -0.02); a(new BoxGeometry(0.07, 0.5, 0.05), fonce, x, 0.66, -0.31, -0.18); }
  // Sa canne contre le banc, et le dossard à côté de lui.
  a(new CylinderGeometry(0.011, 0.009, 0.86, 10), fonce, 0.86, 0.46, 0.2, -0.2, 0.05); a(new CylinderGeometry(0.014, 0.014, 0.13, 10), fonce, 0.84, 0.885, 0.13, Math.PI / 2 - 0.2);
  const c = document.createElement('canvas'); c.width = 256; c.height = 192; const x = c.getContext('2d')!; x.fillStyle = '#f6f3ea'; x.fillRect(0, 0, 256, 192); x.fillStyle = '#2b4a5e'; x.fillRect(0, 0, 256, 44); x.fillStyle = '#f6f3ea'; x.font = '700 22px Barlow, sans-serif'; x.textAlign = 'center'; x.fillText('LA GRANDE ÉCHINE', 128, 30); x.fillStyle = '#1c2a24'; x.font = '800 104px Barlow, sans-serif'; x.fillText('104', 128, 150); const tx = new CanvasTexture(c); tx.colorSpace = 'srgb';
  a(new PlaneGeometry(0.24, 0.18), new MeshStandardMaterial({ map: tx, roughness: 0.8 }), 0, 0.446, 0.02, -Math.PI / 2, 0.1); return g;
}
