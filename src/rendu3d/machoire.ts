import { BufferAttribute, type BufferGeometry, type Matrix4, Vector3 } from 'three';
/** La mâchoire : le modèle a un intérieur de bouche mais pas d'os pour l'ouvrir. On calcule une fois, pour chaque point du visage, de combien il suit le menton. */
const SEXES = { // en unités du modèle : hauteur totale, sommet du crâne, jointure des lèvres, avant de la bouche, coin des lèvres, charnière (hauteur, profondeur)
  h: { haut: 5.84, tete: 1.8216, levres: 1.1865, avant: 0.46, coin: 0.088, charniere: [1.33, 0.1] },
  f: { haut: 5.1756, tete: 1.8048, levres: 1.2335, avant: 0.39, coin: 0.072, charniere: [1.36, 0.06] },
} as const;
const doux = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Pose l'attribut `aBouche` (part du mouvement, dedans de la bouche) et rend la charnière et le fond, dans le repère debout. */
export function machoire(g: BufferGeometry, repos: Matrix4, femme: boolean): { charniere: Vector3; /** Derrière les lèvres, pour boucher le fond de la gorge. */ fond: Vector3; /** Jointure des lèvres, et taille d'une unité du modèle en mètres : le repère du visage. */ levres: Vector3; unite: number } {
  const M = SEXES[femme ? 'f' : 'h'], P = g.getAttribute('position'), n = P.count, v = new Vector3(), X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n); let bas = 1e9, haut = -1e9;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(repos); X[i] = v.x; Y[i] = v.y; Z[i] = v.z; bas = Math.min(bas, v.y); haut = Math.max(haut, v.y); }
  const e = (haut - bas) / M.haut; let nez = 0; for (let i = 0; i < n; i++) { Y[i] = (Y[i] - haut) / e + M.tete; X[i] /= e; Z[i] /= e; }
  for (let i = 0; i < n; i++) { const d = Math.abs(X[i]) + Math.abs(Y[i] - M.levres); if (d < 0.03 && Z[i] > nez) nez = Z[i]; } for (let i = 0; i < n; i++) Z[i] += M.avant + 0.012 - nez;
  const place = (y: number, z: number) => new Vector3(0, haut + (y - M.tete) * e, (z - M.avant - 0.012 + nez) * e), rend = { charniere: place(M.charniere[0], M.charniere[1]), fond: place(M.levres - 0.03, M.avant - 0.085), levres: place(M.levres, M.avant), unite: e }; if (g.getAttribute('aBouche')) return rend;
  // Lèvre du haut ou du bas ? Celle dont le chemin sur la peau est le plus court : vers le nez ou vers le menton.
  const I = g.index!, id = new Map<string, number>(), S = new Int32Array(n), zone = (i: number) => Math.abs(X[i]) < 0.22 && Z[i] > 0.1 && Y[i] > 0.98 && Y[i] < 1.45; for (let i = 0; i < n; i++) { const k = `${X[i].toFixed(3)},${Y[i].toFixed(3)},${Z[i].toFixed(3)}`; S[i] = id.get(k) ?? i; if (S[i] === i) id.set(k, i); }
  const V = new Map<number, Map<number, number>>(), lier = (a: number, b: number) => { if (a === b) return; const l = Math.hypot(X[a] - X[b], Y[a] - Y[b], Z[a] - Z[b]); (V.get(a) ?? V.set(a, new Map()).get(a)!).set(b, l); }; for (let t = 0; t < I.count; t += 3) { const q = [0, 1, 2].map(j => I.getX(t + j)); if (!q.every(zone)) continue; const [a, b, c] = q.map(j => S[j]); lier(a, b); lier(b, a); lier(b, c); lier(c, b); lier(a, c); lier(c, a); }
  const chemin = (y: number) => { let s = 0, m = 1e9; for (const i of V.keys()) { const d = Math.abs(X[i]) + Math.abs(Y[i] - y) + 0.6 * Math.max(0, M.avant - Z[i]); if (d < m) { m = d; s = i; } } const D = new Map<number, number>([[s, 0]]); let file = [s]; while (file.length) { const suite: number[] = []; for (const i of file) for (const [j, l] of V.get(i)!) { const d = D.get(i)! + l; if (d < (D.get(j) ?? 1e9) - 1e-6) { D.set(j, d); suite.push(j); } } file = suite; } return D; };
  const versNez = chemin(M.levres + 0.05), versMenton = chemin(M.levres - 0.085), A = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    if (!zone(i) || !V.has(S[i])) continue; const x = Math.abs(X[i]), sous = M.levres - Y[i], joue = doux(-0.05, 0.11, sous), cote = doux(M.coin * 0.55, M.coin * 1.12, x), enBas = (versMenton.get(S[i]) ?? 9) < (versNez.get(S[i]) ?? 9) ? 1 : 0;
    A[i * 2] = (enBas * (1 - cote) + joue * cote) * doux(0.1, 0.27, Z[i]) * doux(0.98, 1.08, Y[i] + 0.35 * Math.max(0, Z[i] - 0.25)) * doux(0.22, 0.13, x * (Z[i] > 0.3 ? 0.6 : 1));
  }
  // Le dedans : derrière les lèvres. Il reste dans l'ombre.
  for (let i = 0; i < n; i++) if (zone(i) && Math.abs(X[i]) < M.coin && Y[i] < M.levres + 0.14 && Y[i] > M.levres - 0.046 && Z[i] < M.avant - 0.017 - 0.45 * Math.abs(X[i])) A[i * 2 + 1] = 1;
  g.setAttribute('aBouche', new BufferAttribute(A, 2)); return rend;
}
/** À glisser dans le nuanceur de la peau : `uBouche` = ouverture (0 à 1), `uCharniere` = axe. */
export const MACHOIRE = { tete: 'attribute vec2 aBouche;uniform float uBouche;uniform vec3 uCharniere;varying float vDedans;', corps: 'vDedans=aBouche.y;if(aBouche.x*uBouche>.001){vec3 a=(uRepos*vec4(position,1.)).xyz;float t=.15*uBouche*aBouche.x,c=cos(t),s=sin(t);vec2 q=a.yz-uCharniere.yz;vec2 r=vec2(q.x*c-q.y*s,q.x*s+q.y*c);transformed+=(uInverse*vec4(0.,r-q,0.)).xyz;}' };
