import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { doux } from './bruit';
import { airs, avecBrume } from './ciel';
import type { Decor } from './decors';
import type { Parcours } from './parcours';

export type Textures = Record<string, Texture>;
export function repeter(t: Texture, couleur: boolean, aniso = 8) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = aniso; if (couleur) t.colorSpace = SRGBColorSpace; return t; }

/** Sol : quatre matières photographiées, mélangées selon la distance au sentier, le milieu et la raideur. */
const v3 = (v: readonly number[]) => `vec3(${v.map(x => x.toFixed(4)).join(',')})`;
export function matiereSol(t: Textures, fin: boolean, D: Decor): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.75 });
  m.onBeforeCompile = s => {
    avecBrume(s);
    Object.assign(s.uniforms, { tV: { value: t.route }, tS: { value: t.sol_sentier }, tF: { value: t.sol_foret }, tP: { value: t.sol_pre }, tR: { value: t.sol_roche }, nS: { value: t.sol_sentier_n }, nF: { value: t.sol_foret_n }, nP: { value: t.sol_pre_n }, nR: { value: t.sol_roche_n } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSol;varying vec4 vSol;varying vec3 vMonde;varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol=aSol;vMonde=position;vN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vSol;varying vec3 vMonde;varying vec3 vN;uniform float uPluie;uniform sampler2D tV,tS,tF,tP,tR,nS,nF,nP,nR;vec3 nm;
      float hh(vec2 p){p=mod(p,289.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
      vec3 deux(sampler2D t,vec2 p,float k){vec3 a=texture2D(t,p).rgb,b=texture2D(t,mat2(.8,.6,-.6,.8)*p*.31).rgb;return mix(a,b,k);}`)
      .replace('#include <map_fragment>', `
      vec2 q=vMonde.xz;float loin=length(vMonde-cameraPosition),k=.3+.5*smoothstep(6.,45.,loin);
      float g1=nn(q*.09),g2=nn(q*.55),g3=nn(q*2.6);
      vec3 cS=deux(tS,q*.42,k*.7),cF=deux(tF,q*.36,k),cP=deux(tP,q*.40,k),cR=deux(tR,q*.16,k);
      float lS=dot(cS,vec3(.33)),lP=dot(cP,vec3(.33)),lR=dot(cR,vec3(.33));
      cP=mix(vec3(lP),cP,${D.garde.toFixed(2)})*mix(${v3(D.pre[0])},${v3(D.pre[1])},g1*.7+g2*.3)*1.12;
      cF*=mix(${v3(D.bois[0])},${v3(D.bois[1])},smoothstep(.35,.7,g1*.6+g2*.4))*(.70+.35*g2);
      cS*=${v3(D.sentier)}*(.92+.2*g2);
      float raide=1.-normalize(vN).y;
      float wF=smoothstep(.25,.7,vSol.y+(g2-.5)*.5);
      float wR=smoothstep(.16,.30,raide+(g3-.5)*.10+(lR-.3)*.12+vSol.z*.05)+vSol.z*smoothstep(.55-.25*max(0.,vSol.z-1.),.8-.2*max(0.,vSol.z-1.),g2*.6+g1*.6)*.8;wR=clamp(wR,0.,1.);
      float e=max(0.,vSol.x-2.3*vSol.w)+(g3-.5)*.55*(1.-.7*vSol.w)+(g2-.5)*.35*(1.-.7*vSol.w);float wS=1.-smoothstep(.62,1.12,e+(lP-lS)*.6);
      vec3 c=mix(cP,cF,wF);c=mix(c,cR*${v3(D.roche)},wR);
      c*=mix(1.,.72,smoothstep(1.7,1.0,e)*(1.-wS)*.6);if(vSol.w>.01){vec3 v=deux(tV,q*.3,.5)*vec3(.70,.62,.52)*(.80+.25*g1+.12*g2);cS=mix(cS,v,smoothstep(.35,.75,vSol.w+(g2-.5)*.4));}c=mix(c,cS,wS);
      // Loin du sentier, la couleur rejoint celle des fonds de vallée.
      c=mix(c,mix(${v3(D.loin)}*(.6+lP*1.6),cR*${v3(D.roche)},smoothstep(.22,.42,raide)),smoothstep(130.,330.,vSol.x));
      c*=1.-.42*vSol.y*${D.neige ? '.35*' : ''}smoothstep(1.2,3.4,vSol.x)*smoothstep(18.,42.,loin);
      diffuseColor.rgb*=c*(1.-.38*uPluie);
      ${fin ? `{float pr=1.-smoothstep(18.,55.,loin);nm=vec3(0.,0.,1.);if(pr>0.){vec3 a=texture2D(nP,q*.40).xyz;a=mix(a,texture2D(nF,q*.36).xyz,wF);a=mix(a,texture2D(nR,q*.16).xyz,wR);a=mix(a,texture2D(nS,q*.42).xyz,wS);nm=a*2.-1.;nm.xy*=pr*1.15;}}` : 'nm=vec3(0.,0.,1.);'}`)
      .replace('#include <normal_fragment_maps>', `{vec3 N=normalize(vN);normal=normalize((viewMatrix*vec4(normalize(N+vec3(nm.x,0.,-nm.y)),0.)).xyz);}`);
    // Sous la pluie, le sentier luit.
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.42,uPluie*max(wS,.25)*smoothstep(.35,.6,g2*.6+g3*.4));');
  };
  m.customProgramCacheKey = () => 'sol' + D.graine + fin; return m;
}

/**
 * Relief découpé en carrés : maille de 50 cm près du sentier, plus large au loin.
 * Au bord d'un carré fin, les points s'alignent sur la maille du voisin plus large : les carrés se touchent exactement.
 * La grille est gardée : `p.surface` rend la hauteur du triangle affiché, pour y poser herbe, arbres et pieds.
 */
export interface Carre { x: number; z: number; pas: number; h: Float32Array }
interface Releve { h: Float32Array; q: { s: number; d: number }[] }
/** Les grands carrés ne changent pas d'une fenêtre à l'autre : on ne les calcule qu'une fois. */
export type Memoire = Map<string, Releve>;
/** Le morceau de sentier où l'on court : lui seul a droit à la maille fine. */
export class Zone {
  private pts: number[] = [];
  constructor(private p: Parcours, readonly de: number, readonly a: number) { for (let s = de; s < a + 6; s += 6) { const q = p.point(Math.min(s, a)); this.pts.push(q.x, q.z); } }
  /** Distance au morceau de sentier. */
  dist(x: number, z: number) { let m = 1e18; const l = this.pts; for (let i = 0; i < l.length; i += 2) { const a = x - l[i], b = z - l[i + 1], q = a * a + b * b; if (q < m) m = q; } if (m < 3600) { const v = this.p.proche(x, z); if (v.s >= this.de - 1 && v.s <= this.a + 1) return Math.abs(v.d); } return Math.sqrt(m); }
}
export async function terrain(p: Parcours, mat: MeshStandardMaterial, souffler: () => Promise<void>, zone?: Zone, memoire: Memoire = new Map()): Promise<Group> {
  const g = new Group(), K = 24, FIN = 12, R = zone ? 384 : 96, LIM = zone ? 1e9 : 400, F = R / FIN;
  const cx = Math.ceil(((p.nx - 1) * p.maille) / R), cz = Math.ceil(((p.nz - 1) * p.maille) / R), carte: (Carre | undefined)[] = new Array(cx * cz * F * F), LX = cx * F;
  const ecart = (x: number, z: number) => Math.abs(p.proche(x, z).d), decoupe = new Map<number, boolean>();
  const coupe = (x: number, z: number, T: number) => {
    if (T <= FIN) return false; const mx = x + T / 2, mz = z + T / 2; if (!zone) return ecart(mx, mz) < T * 0.62 + 3;
    const cle = (Math.round((mx - p.x0) / 6) * 4096 + Math.round((mz - p.z0) / 6)) * 8 + Math.round(Math.log2(T / FIN)); let v = decoupe.get(cle);
    if (v === undefined) decoupe.set(cle, v = zone.dist(mx, mz) < T * 0.75 + 3 || (T > 96 && ecart(mx, mz) < T * 0.7 + 12)); return v;
  };
  /** Côté du carré qui contient ce point. */
  const cote = (px: number, pz: number) => { let T = R, x = p.x0 + Math.floor((px - p.x0) / R) * R, z = p.z0 + Math.floor((pz - p.z0) / R) * R; while (coupe(x, z, T)) { T /= 2; if (px >= x + T) x += T; if (pz >= z + T) z += T; } return T; };
  p.surface = (x, z) => {
    const a = Math.floor((x - p.x0) / FIN), b = Math.floor((z - p.z0) / FIN), c = a < 0 || b < 0 || a >= LX || b >= cz * F ? undefined : carte[b * LX + a]; if (!c) return p.sol(x, z);
    const u = Math.min(K - 1e-4, Math.max(0, (x - c.x) / c.pas)), v = Math.min(K - 1e-4, Math.max(0, (z - c.z) / c.pas)), i = Math.floor(u), j = Math.floor(v), f = u - i, w = v - j, o = j * (K + 1) + i, h = c.h;
    return f + w <= 1 ? h[o] + f * (h[o + 1] - h[o]) + w * (h[o + K + 1] - h[o]) : h[o + K + 2] + (1 - f) * (h[o + K + 1] - h[o + K + 2]) + (1 - w) * (h[o + 1] - h[o + K + 2]);
  };
  for (let bz = 0; bz < cz; bz++) {
    for (let bx = 0; bx < cx; bx++) {
      const pos: number[] = [], nor: number[] = [], sol: number[] = [], idx: number[] = [];
      const liste: [number, number, number][] = [], trier = (x: number, z: number, T: number) => { if (coupe(x, z, T)) { const m = T / 2; trier(x, z, m); trier(x + m, z, m); trier(x, z + m, m); trier(x + m, z + m, m); } else if (LIM > 1e8 || ecart(x + T / 2, z + T / 2) <= LIM) liste.push([x, z, T]); };
      const feuille = (x: number, z: number, T: number) => {
        const pas = T / K, w = K + 3, n = K + 1, nom = `${T}:${x.toFixed(1)}:${z.toFixed(1)}`, garde = T > 24 ? memoire.get(nom) : undefined, h = garde?.h ?? new Float32Array(w * w), q = garde?.q ?? [], fini = new Float32Array(n * n), N = new Float32Array(n * n * 3), o = pos.length / 3;
        if (!garde) for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const X = x + (i - 1) * pas, Z = z + (j - 1) * pas, r = p.proche(X, Z); q.push(r); h[j * w + i] = p.sol(X, Z, r); }
        if (!garde && zone && T > 24) memoire.set(nom, { h, q });
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (j + 1) * w + i + 1, k = j * n + i; fini[k] = h[a]; N[k * 3] = (h[a - 1] - h[a + 1]) / (2 * pas); N[k * 3 + 1] = 1; N[k * 3 + 2] = (h[a - w] - h[a + w]) / (2 * pas); }
        // Raccord : le long d'un voisin plus large, on suit ses points à lui (hauteur et lumière).
        const bord = (X: number, Z: number, dx: number, dz: number, hors: [number, number], k: (i: number) => number) => {
          const V = cote(X + (dx * T) / 2 + hors[0], Z + (dz * T) / 2 + hors[1]); if (V <= T) return; const P = V / K, r = P / pas, dec = dx ? (X - p.x0) / pas : (Z - p.z0) / pas;
          const at = (m: number) => { const a = X + dx * m * pas, b = Z + dz * m * pas, s = (u: number, v: number) => p.sol(a + u, b + v); return [s(0, 0), (s(-P, 0) - s(P, 0)) / (2 * P), (s(0, -P) - s(0, P)) / (2 * P)]; };
          for (let m = -(Math.round(dec) % r); m < K; m += r) { const A = at(m), B = at(m + r); for (let i = Math.max(0, m); i <= Math.min(K, m + r); i++) { const f = (i - m) / r, c = k(i); fini[c] = A[0] + (B[0] - A[0]) * f; N[c * 3] = A[1] + (B[1] - A[1]) * f; N[c * 3 + 2] = A[2] + (B[2] - A[2]) * f; } }
        };
        bord(x, z, 1, 0, [0, -0.1], i => i); bord(x, z + T, 1, 0, [0, 0.1], i => K * n + i); bord(x, z, 0, 1, [-0.1, 0], i => i * n); bord(x + T, z, 0, 1, [0.1, 0], i => i * n + K);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const k = j * n + i, r = q[(j + 1) * w + i + 1], v = Math.min(p.n - 1, Math.max(0, Math.round(r.s))), e = Math.abs(r.d), l = Math.hypot(N[k * 3], 1, N[k * 3 + 2]);
          pos.push(x + i * pas, fini[k], z + j * pas); nor.push(N[k * 3] / l, 1 / l, N[k * 3 + 2] / l); sol.push(pas > 1.5 ? Math.max(e, 3.2) : e, p.foret[v] * (e > 60 ? doux(150, 60, e) * 0.3 + 0.7 : 1), Math.max(p.crete[v], p.pierre[v] * 1.6 * doux(90, 35, e)), p.village[v]);
        }
        for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = o + j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
        const c: Carre = { x, z, pas, h: fini }, a0 = Math.round((x - p.x0) / FIN), b0 = Math.round((z - p.z0) / FIN), m = T / FIN; for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) carte[(b0 + b) * LX + a0 + a] = c;
      };
      trier(p.x0 + bx * R, p.z0 + bz * R, R); for (const f of liste) { if (zone) await souffler(); feuille(...f); }
      if (!pos.length) continue;
      const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); b.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); b.setAttribute('aSol', new BufferAttribute(new Float32Array(sol), 4)); b.setIndex(idx);
      const m = new Mesh(b, mat); m.receiveShadow = true; g.add(m);
    }
    await souffler();
  }
  return g;
}

/** Grandes montagnes au loin : une couronne de crêtes, forêt en bas, roche, puis neige. */
export function montagnes(p: Parcours, t: Textures, D: Decor): Group {
  const A = 448, B = 250, cx = p.x0 + (p.nx * p.maille) / 2, cz = p.z0 + (p.nz * p.maille) / 2, bas = p.bas, r0 = p.boucle ? p.rayon + 200 : 60, r1 = p.boucle ? 11500 : 9000;
  airs.uBas.value = D.mer ? p.niveau - 4000 : bas; const M = D.monts, base = D.mer ? p.niveau - 330 : bas;
  const pos = new Float32Array((A + 1) * B * 3), idx: number[] = [];
  for (let j = 0; j < B; j++) for (let i = 0; i <= A; i++) {
    const r = r0 + (r1 - r0) * (j / (B - 1)) ** 1.35, a = ((i % A) / A) * Math.PI * 2, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, k = (j * (A + 1) + i) * 3;
    pos[k] = x; pos[k + 1] = p.montagne(x, z); pos[k + 2] = z;
    if (j < B - 1 && i < A) { const o = j * (A + 1) + i; idx.push(o, o + A + 1, o + 1, o + 1, o + A + 1, o + A + 2); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.getAttribute('normal') as BufferAttribute; for (let j = 0; j < B; j++) { const a = j * (A + 1), b = a + A; const v = [0, 1, 2].map(c => n.array[a * 3 + c] + n.array[b * 3 + c]), l = Math.hypot(v[0], v[1], v[2]); n.setXYZ(a, v[0] / l, v[1] / l, v[2] / l); n.setXYZ(b, v[0] / l, v[1] / l, v[2] / l); }
  const m = new MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.8 });
  m.onBeforeCompile = s => {
    avecBrume(s); s.uniforms.tR = { value: t.sol_roche };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=position;vN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;varying vec3 vN;uniform sampler2D tR;')
      .replace('#include <map_fragment>', `vec3 N=normalize(vN);vec3 po=abs(N);po=po*po*po;po/=po.x+po.y+po.z;
       vec3 tri=vec3(0.),gr=vec3(0.);for(int i=0;i<3;i++){float e=i==0?1./900.:i==1?1./310.:1./95.;vec3 q=vM*e;vec3 v=texture2D(tR,q.zy).rgb*po.x+texture2D(tR,q.xz).rgb*po.y+texture2D(tR,q.xy).rgb*po.z;tri+=v*(i==0?.4:.3);gr+=(v-.3)*(i==0?1.:.8);}
       float l=dot(tri,vec3(.333)),h=vM.y-(${base.toFixed(1)}),d=(l-.28)*3.2;
       vec3 roche=mix(${v3(M.roche[0])},${v3(M.roche[1])},clamp(l*3.4-.55,0.,1.));
       vec3 pre=${v3(M.pre)}*(.6+l*1.6),bois=${v3(M.bois)}*(.5+l*2.);
       vec3 c=mix(bois,pre,smoothstep(430.,640.,h+d*260.));c=mix(c,roche,smoothstep(.22,.42,1.-N.y+d*.14+smoothstep(600.,1000.,h)*.36));
       float neige=smoothstep(${M.neige.toFixed(0)}.,${(M.neige + 300).toFixed(0)}.,h+d*420.+N.y*520.-330.)*smoothstep(.44,.58,N.y+d*.34);c=mix(c,vec3(.88,.92,.98),neige);diffuseColor.rgb*=c;`)
      .replace('#include <normal_fragment_maps>', `normal=normalize((viewMatrix*vec4(normalize(vN+vec3(gr.r-gr.g*.4,0.,gr.b-gr.g*.4)*mix(.7,2.3,smoothstep(380.,680.,h))*(1.-neige*.7)),0.)).xyz);`);
  };
  m.customProgramCacheKey = () => 'monts' + D.graine;
  // En huit quartiers : ceux qu'on ne voit pas ne coûtent rien.
  const gr = new Group(), Q = 8, parQ = A / Q;
  for (let q = 0; q < Q; q++) { const l: number[] = []; for (let j = 0; j < B - 1; j++) for (let i = q * parQ; i < (q + 1) * parQ; i++) { const o = j * (A + 1) + i; l.push(o, o + A + 1, o + 1, o + 1, o + A + 1, o + A + 2); }
    const u = [...new Set(l)], rang = new Map(u.map((v, k) => [v, k])), b = new BufferGeometry(); for (const c of ['position', 'normal']) { const a = g.getAttribute(c).array, f = new Float32Array(u.length * 3); u.forEach((v, k) => f.set([a[v * 3], a[v * 3 + 1], a[v * 3 + 2]], k * 3)); b.setAttribute(c, new BufferAttribute(f, 3)); } b.setIndex(l.map(v => rang.get(v)!)); gr.add(new Mesh(b, m)); }
  return gr;
}

/** Le sentier vu de loin : un ruban clair posé sur le relief, hors de la fenêtre où il est dessiné en détail. */
export async function ruban(p: Parcours, mat: MeshStandardMaterial, zone: Zone, souffler: () => Promise<void>): Promise<Mesh> {
  const P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [];
  for (let s = 0, k = 0; s < p.longueur; s += 3, k++) {
    if (k % 60 === 0) await souffler();
    const l = 0.75 + 1.9 * p.lire(p.village, s), cache = s > zone.de - 14 && s < zone.a + 14; for (const d of [-l, 0, l]) { const q = p.point(s, d); P.push(q.x, p.poser(q.x, q.z) + (cache ? -3 : 0.16), q.z); U.push(d * 0.4, s * 0.4); const v = p.lire(p.village, s), f = 1 - 0.3 * p.lire(p.foret, s); C.push(f * (1 - 0.42 * v), f * (1 - 0.36 * v), f * (1 - 0.22 * v)); }
    if (k) { const o = k * 3; for (const a of [0, 1]) I.push(o - 3 + a, o + a, o - 2 + a, o - 2 + a, o + a, o + 1 + a); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals(); const m = new Mesh(g, mat); m.receiveShadow = true; return m;
}

/** La mer : turquoise près du bord, bleu profond au large, et l'écume qui va et vient sur la grève. */
export function mer(p: Parcours, D: Decor): Mesh {
  const N = 150, R = p.rayon + 1350, P: number[] = [], F: number[] = [], I: number[] = [], y0 = p.niveau;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = -R + (2 * R * i) / N, z = -R + (2 * R * j) / N; P.push(x, y0, z); F.push(Math.min(30, Math.max(-6, y0 - p.sol(x, z)))); if (i < N && j < N) { const o = j * (N + 1) + i; I.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); } }
  // Au large : quatre bandes immenses autour du carré.
  const L = 15000, coin = (x: number, z: number) => { P.push(x, y0, z); F.push(30); return P.length / 3 - 1; }; for (const [x0, z0, x1, z1] of [[-L, -L, L, -R], [-L, R, L, L], [-L, -R, -R, R], [R, -R, L, R]]) { const a = coin(x0, z0), b = coin(x0, z1), c = coin(x1, z0), d = coin(x1, z1); I.push(a, b, c, c, b, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aFond', new BufferAttribute(new Float32Array(F), 1)); g.setAttribute('normal', new BufferAttribute(new Float32Array(P.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3)); g.setIndex(I);
  const c = (h: string) => { const k = new Color(h); return v3([k.r, k.g, k.b]); }, m = new MeshStandardMaterial({ roughness: 0.16, metalness: 0, envMapIntensity: 1.15 });
  m.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFond;varying float vF;varying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=aFond;vE=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vF;varying vec3 vE;uniform float uTemps;
      float hm(vec2 p){p=mod(p,289.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float nm2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hm(i),hm(i+vec2(1,0)),f.x),mix(hm(i+vec2(0,1)),hm(i+vec2(1,1)),f.x),f.y);}
      float houle(vec2 q){float t=uTemps;return nm2(q*.045+t*.12)*1.6+nm2(q*.16+vec2(-t*.3,t*.2))*.55+nm2(q*.55+vec2(t*.5,t*.35))*.17;}`)
      .replace('#include <map_fragment>', `float dl=length(vE-cameraPosition),calme=1.-smoothstep(300.,2600.,dl);vec2 q=vE.xz;float e0=houle(q);
        vec3 cm=mix(${c(D.mer!.peu)},${c(D.mer!.fond)},smoothstep(1.,20.,vF+e0*2.));cm*=.9+.16*nm2(q*.012);
        float ec=smoothstep(1.7,.2,vF+.9*sin(uTemps*.7+nm2(q*.05)*7.)-.5)*smoothstep(.38,.72,nm2(q*.8+uTemps*.15)+.35*nm2(q*3.));float mout=smoothstep(2.02,2.2,e0)*.5*calme;diffuseColor.rgb=mix(cm,vec3(.93,.96,.97),clamp(ec+mout,0.,1.));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.42,.14,calme)+ec*.5;')
      .replace('#include <normal_fragment_maps>', `{float h1=houle(q+vec2(.7,0.)),h2=houle(q+vec2(0.,.7));normal=normalize((viewMatrix*vec4(normalize(vec3((e0-h1)*.42*(.25+.75*calme),1.,(e0-h2)*.42*(.25+.75*calme))),0.)).xyz);}`); }; { const av = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { av.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\n{vec3 vl=normalize(vec3(vBrume.x,0.,vBrume.z));gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(mix(couleurCiel(vl),uZenith,.5),vec3(.045,.17,.30),.38),smoothstep(500.,5200.,dl)*.86);}'); }; } m.customProgramCacheKey = () => 'mer' + D.graine;
  const o = new Mesh(g, m); o.receiveShadow = false; return o;
}
