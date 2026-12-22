import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { cretes, doux, fbm } from './bruit';
import { airs, avecBrume } from './ciel';
import type { Parcours } from './parcours';

export type Textures = Record<string, Texture>;
export function repeter(t: Texture, couleur: boolean, aniso = 8) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = aniso; if (couleur) t.colorSpace = SRGBColorSpace; return t; }

/** Sol : quatre matières photographiées, mélangées selon la distance au sentier, le milieu et la raideur. */
function matiereSol(t: Textures, fin: boolean): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.75 });
  m.onBeforeCompile = s => {
    avecBrume(s);
    Object.assign(s.uniforms, { tS: { value: t.sol_sentier }, tF: { value: t.sol_foret }, tP: { value: t.sol_pre }, tR: { value: t.sol_roche }, nS: { value: t.sol_sentier_n }, nF: { value: t.sol_foret_n }, nP: { value: t.sol_pre_n }, nR: { value: t.sol_roche_n } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSol;varying vec3 vSol;varying vec3 vMonde;varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol=aSol;vMonde=position;vN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSol;varying vec3 vMonde;varying vec3 vN;uniform sampler2D tS,tF,tP,tR,nS,nF,nP,nR;vec3 nm;
      float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
      vec3 deux(sampler2D t,vec2 p,float k){vec3 a=texture2D(t,p).rgb,b=texture2D(t,mat2(.8,.6,-.6,.8)*p*.31).rgb;return mix(a,b,k);}`)
      .replace('#include <map_fragment>', `
      vec2 q=vMonde.xz;float loin=length(vMonde-cameraPosition),k=.3+.5*smoothstep(6.,45.,loin);
      float g1=nn(q*.09),g2=nn(q*.55),g3=nn(q*2.6);
      vec3 cS=deux(tS,q*.42,k*.7),cF=deux(tF,q*.36,k),cP=deux(tP,q*.40,k),cR=deux(tR,q*.16,k);
      float lS=dot(cS,vec3(.33)),lP=dot(cP,vec3(.33)),lR=dot(cR,vec3(.33));
      cP=mix(vec3(lP),cP,.9)*mix(vec3(.46,.70,.22),vec3(.88,.86,.34),g1*.7+g2*.3)*1.12;
      cF*=mix(vec3(.66,.50,.33),vec3(.52,.60,.28),smoothstep(.35,.7,g1*.6+g2*.4))*(.70+.35*g2);
      cS*=vec3(1.18,1.05,.88)*(.92+.2*g2);
      float raide=1.-normalize(vN).y;
      float wF=smoothstep(.25,.7,vSol.y+(g2-.5)*.5);
      float wR=smoothstep(.16,.30,raide+(g3-.5)*.10+(lR-.3)*.12+vSol.z*.05)+vSol.z*smoothstep(.55,.8,g2*.6+g1*.6)*.8;wR=clamp(wR,0.,1.);
      float e=vSol.x+(g3-.5)*.55+(g2-.5)*.35;float wS=1.-smoothstep(.62,1.12,e+(lP-lS)*.6);
      vec3 c=mix(cP,cF,wF);c=mix(c,cR*vec3(1.08,1.04,.98),wR);
      c*=mix(1.,.72,smoothstep(1.7,1.0,e)*(1.-wS)*.6);c=mix(c,cS,wS);
      c*=1.-.42*vSol.y*smoothstep(1.2,3.4,vSol.x)*smoothstep(18.,42.,loin);
      diffuseColor.rgb*=c;
      ${fin ? `{float pr=1.-smoothstep(18.,55.,loin);nm=vec3(0.,0.,1.);if(pr>0.){vec3 a=texture2D(nP,q*.40).xyz;a=mix(a,texture2D(nF,q*.36).xyz,wF);a=mix(a,texture2D(nR,q*.16).xyz,wR);a=mix(a,texture2D(nS,q*.42).xyz,wS);nm=a*2.-1.;nm.xy*=pr*1.15;}}` : 'nm=vec3(0.,0.,1.);'}`)
      .replace('#include <normal_fragment_maps>', `{vec3 N=normalize(vN);normal=normalize((viewMatrix*vec4(normalize(N+vec3(nm.x,0.,-nm.y)),0.)).xyz);}`);
  };
  return m;
}

/** Relief découpé en carrés : maille de 50 cm près du sentier, plus large au loin. Une jupe cache les raccords. */
export async function terrain(p: Parcours, t: Textures, fin: boolean, souffler: () => Promise<void>): Promise<Group> {
  const g = new Group(), mat = matiereSol(t, fin), R = 96, K = 24;
  for (let bz = 0; bz * R < (p.nz - 1) * 3; bz++) {
    for (let bx = 0; bx * R < (p.nx - 1) * 3; bx++) {
      const pos: number[] = [], nor: number[] = [], sol: number[] = [], idx: number[] = [];
      const feuille = (x: number, z: number, taille: number) => {
        const d = Math.abs(p.proche(x + taille / 2, z + taille / 2).d);
        if (taille > 12 && d < taille * 0.62 + 3) { const m = taille / 2; feuille(x, z, m); feuille(x + m, z, m); feuille(x, z + m, m); feuille(x + m, z + m, m); return; }
        if (d > 345) return;
        const pas = taille / K, w = K + 3, h = new Float32Array(w * w), q: { s: number; d: number }[] = [];
        for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const X = x + (i - 1) * pas, Z = z + (j - 1) * pas, r = p.proche(X, Z); q.push(r); h[j * w + i] = p.sol(X, Z, r); }
        const o = pos.length / 3, n = K + 1;
        // Un rang de plus tout autour, descendu : c'est la jupe.
        const at = (i: number, j: number, bas: boolean) => {
          const a = (j + 1) * w + i + 1, nx = (h[a - 1] - h[a + 1]) / (2 * pas), nz = (h[a - w] - h[a + w]) / (2 * pas), l = Math.hypot(nx, 1, nz), r = q[a], v = Math.min(p.n - 1, Math.max(0, Math.round(r.s)));
          pos.push(x + i * pas, h[a] - (bas ? pas * 0.9 : 0), z + j * pas); nor.push(nx / l, 1 / l, nz / l); sol.push(Math.min(30, Math.abs(r.d)), p.foret[v] * (Math.abs(r.d) > 60 ? doux(150, 60, Math.abs(r.d)) * 0.3 + 0.7 : 1), p.crete[v]);
        };
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) at(i, j, false);
        for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = o + j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
        const jupe = (f: (k: number) => [number, number], inverse: boolean) => { const b = pos.length / 3; for (let k = 0; k < n; k++) at(...f(k), true); for (let k = 0; k < K; k++) { const [i, j] = f(k), [i2, j2] = f(k + 1), a = o + j * n + i, c = o + j2 * n + i2; if (inverse) idx.push(a, b + k, c, c, b + k, b + k + 1); else idx.push(a, c, b + k, c, b + k + 1, b + k); } };
        jupe(k => [k, 0], true); jupe(k => [k, K], false); jupe(k => [0, k], false); jupe(k => [K, k], true);
      };
      feuille(p.x0 + bx * R, p.z0 + bz * R, R);
      if (!pos.length) continue;
      const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); b.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); b.setAttribute('aSol', new BufferAttribute(new Float32Array(sol), 3)); b.setIndex(idx);
      const m = new Mesh(b, mat); m.receiveShadow = true; g.add(m);
    }
    await souffler();
  }
  return g;
}

/** Grandes montagnes au loin : une couronne de crêtes, forêt en bas, roche, puis neige. */
export function montagnes(p: Parcours, t: Textures): Group {
  const A = 448, B = 250, cx = p.x0 + (p.nx * 3) / 2, cz = p.z0 + (p.nz * 3) / 2, bas = p.h.reduce((a, b) => Math.min(a, b)) - 190, r0 = 180, r1 = 9000;
  airs.uBas.value = bas;
  const pos = new Float32Array((A + 1) * B * 3), idx: number[] = [];
  for (let j = 0; j < B; j++) for (let i = 0; i <= A; i++) {
    const r = r0 + (r1 - r0) * (j / (B - 1)) ** 1.35, a = ((i % A) / A) * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r, k = (j * (A + 1) + i) * 3;
    const wx = 260 * fbm(x / 900, z / 900, 3, 77), wz = 260 * fbm(x / 900 + 9, z / 900, 3, 78), loin = doux(1300, 4000, r), masse = 0.62 + 0.75 * fbm(x / 3600 + 4, z / 3600, 2, 80);
    const h = bas - 25 + 30 * fbm(x / 400, z / 400, 3, 81) * doux(500, 1500, r) + 2500 * loin * Math.max(0.25, masse) * cretes((x + wx) / 2900 + 8.2, (z + wz) / 2900 + 1.4, 9, 82) ** 1.25 + 150 * loin * cretes((x + wx) / 420, (z + wz) / 420, 4, 95) + 380 * doux(800, 2200, r) * cretes((x + wx) / 800, (z + wz) / 800, 6, 90) * (1 - loin * 0.5);
    pos[k] = cx + x; pos[k + 1] = h; pos[k + 2] = cz + z;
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
       float l=dot(tri,vec3(.333)),h=vM.y-(${bas.toFixed(1)}),d=(l-.28)*3.2;
       vec3 roche=mix(vec3(.15,.15,.17),vec3(.46,.43,.40),clamp(l*3.4-.55,0.,1.));
       vec3 pre=vec3(.17,.21,.07)*(.6+l*1.6),bois=vec3(.040,.070,.035)*(.5+l*2.);
       vec3 c=mix(bois,pre,smoothstep(430.,640.,h+d*260.));c=mix(c,roche,smoothstep(.22,.42,1.-N.y+d*.14+smoothstep(600.,1000.,h)*.36));
       float neige=smoothstep(720.,1020.,h+d*420.+N.y*520.-330.)*smoothstep(.44,.58,N.y+d*.34);c=mix(c,vec3(.88,.92,.98),neige);diffuseColor.rgb*=c;`)
      .replace('#include <normal_fragment_maps>', `normal=normalize((viewMatrix*vec4(normalize(vN+vec3(gr.r-gr.g*.4,0.,gr.b-gr.g*.4)*2.3*(1.-neige*.7)),0.)).xyz);`);
  };
  // En huit quartiers : ceux qu'on ne voit pas ne coûtent rien.
  const gr = new Group(), Q = 8, parQ = A / Q;
  for (let q = 0; q < Q; q++) { const l: number[] = []; for (let j = 0; j < B - 1; j++) for (let i = q * parQ; i < (q + 1) * parQ; i++) { const o = j * (A + 1) + i; l.push(o, o + A + 1, o + 1, o + 1, o + A + 1, o + A + 2); }
    const u = [...new Set(l)], rang = new Map(u.map((v, k) => [v, k])), b = new BufferGeometry(); for (const c of ['position', 'normal']) { const a = g.getAttribute(c).array, f = new Float32Array(u.length * 3); u.forEach((v, k) => f.set([a[v * 3], a[v * 3 + 1], a[v * 3 + 2]], k * 3)); b.setAttribute(c, new BufferAttribute(f, 3)); } b.setIndex(l.map(v => rang.get(v)!)); gr.add(new Mesh(b, m)); }
  return gr;
}
