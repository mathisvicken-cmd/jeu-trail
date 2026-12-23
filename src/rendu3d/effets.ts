import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, RingGeometry, ConeGeometry, ShaderMaterial, DoubleSide } from 'three';
import { fbm } from './bruit';
import { airs, avecBrume } from './ciel';
import { Parcours, type Cuve } from './parcours';
import type { Textures } from './terrain';
import { lumiere } from './vegetation';

/** Tout ce qui vole : poussière des pas, neige, cendre, gouttes, fumée. Une seule réserve de grains, réemployés sans fin. */
export class Grains {
  readonly points: Points; private n = 1100; private i = 0; private p = new Float32Array(this.n * 3); private v = new Float32Array(this.n * 4); private a = new Float32Array(this.n * 4).fill(9); private c = new Float32Array(this.n * 3); private col = new Color();
  constructor() {
    const g = new BufferGeometry(), at = (x: Float32Array, k: number) => { const b = new BufferAttribute(x, k); b.setUsage(DynamicDrawUsage); return b; }; g.setAttribute('position', at(this.p, 3)); g.setAttribute('aVie', at(this.a, 4)); g.setAttribute('aTeinte', at(this.c, 3));
    this.points = new Points(g, new ShaderMaterial({ uniforms: { ...lumiere, ...airs }, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 aVie;attribute vec3 aTeinte;varying vec4 v;varying vec3 c;void main(){v=aVie;c=aTeinte;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=v.x<1.?min(700.,900.*aVie.y*(1.+aVie.w*v.x)/-p.z):0.;}', fragmentShader: 'varying vec4 v;varying vec3 c;uniform vec3 uLumiere,uHorizon;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,d)*(1.-v.x)*(1.-v.x*.6)*v.z*smoothstep(0.,.08,v.x);vec3 l=mix(uLumiere,vec3(dot(uLumiere,vec3(.33))),.65);gl_FragColor=vec4(c*min(l*.42+uHorizon*.42,vec3(1.15)),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.points.frustumCulled = false; this.points.renderOrder = 5;
  }
  /** `taille` en mètres, `poids` : ce qui le tire vers le bas, `vie` en secondes, `enfle` : combien il grossit. */
  jeter(x: number, y: number, z: number, vx: number, vy: number, vz: number, o: { teinte: string; taille: number; opaque: number; vie: number; poids: number; enfle?: number }) {
    const i = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz, o.poids], i * 4); this.a.set([0, o.taille, o.opaque, o.enfle ?? 1], i * 4); this.vies[i] = o.vie; this.col.set(o.teinte); this.c.set([this.col.r, this.col.g, this.col.b], i * 3);
  }
  private vies = new Float32Array(this.n).fill(1);
  maj(d: number) {
    if (!d) return; for (let i = 0; i < this.n; i++) { if (this.a[i * 4] > 1) continue; this.a[i * 4] += d / this.vies[i]; const fr = 1 - (this.v[i * 4 + 3] > 3 ? 0.5 : 2.2) * d; this.v[i * 4 + 1] -= this.v[i * 4 + 3] * d; for (let c = 0; c < 3; c++) { this.p[i * 3 + c] += this.v[i * 4 + c] * d; this.v[i * 4 + c] *= fr; } }
    const g = this.points.geometry; for (const k of ['position', 'aVie', 'aTeinte']) g.getAttribute(k).needsUpdate = true;
  }
}

/** Marches taillées dans la pente : chacune posée à sa hauteur, un peu usée. */
export function escalier(p: Parcours, s: number, n: number, pas: number, couleur: string): Mesh {
  const l: BufferGeometry[] = []; for (let i = 0; i < n; i++) { const u = s + i * pas, q = p.point(u, 0.12 * Math.sin(i * 2.3)), b = p.point(u + pas), y = Math.max(p.sol(q.x, q.z), p.sol(b.x, b.z)), g = new BoxGeometry(1.75 + 0.3 * Math.sin(i * 5.1), 0.5, pas * 1.12, 6, 1, 1).toNonIndexed(), P = g.getAttribute('position'); for (let k = 0; k < P.count; k++) { const x = P.getX(k), us = P.getY(k) > 0 ? 0.035 * Math.exp(-x * x * 5) + 0.02 * Math.sin(x * 9 + i) : 0; P.setY(k, P.getY(k) - us); } g.rotateY(q.cap); g.translate((q.x + b.x) / 2, y - 0.2, (q.z + b.z) / 2); const c = new Color(couleur).multiplyScalar(0.44 + 0.2 * Math.abs(Math.sin(i * 7.7))), K = new Float32Array(P.count * 3); for (let k = 0; k < P.count; k++) K.set([c.r, c.g, c.b], k * 3); g.setAttribute('color', new BufferAttribute(K, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); l.push(g); }
  const m = new Mesh(mergeGeometries(l), new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); m.material.onBeforeCompile = avecBrume; m.material.customProgramCacheKey = () => 'uni'; m.castShadow = m.receiveShadow = true; return m;
}
/** Nappe posée sur le terrain : ruisseau, flaque, lac gelé, ou trace dans l'herbe. */
function nappe(p: Parcours, n: number, m: number, lieu: (u: number, v: number) => { x: number; z: number }, haut: number, bord: (u: number, v: number) => number): BufferGeometry {
  const P: number[] = [], C: number[] = [], U: number[] = [], I: number[] = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / m, q = lieu(u, v); P.push(q.x, p.poser(q.x, q.z) + haut, q.z); C.push(1, 1, 1, bord(u, v)); U.push(q.x / 2.2, q.z / 2.2); if (i < n && j < m) { const o = j * (n + 1) + i; I.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 4)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setIndex(I); g.computeVertexNormals();
  // Toujours tournée vers le ciel, quel que soit le sens de parcours.
  const N = g.getAttribute('normal'); if (N.getY(0) < 0) { const x = g.getIndex()!; for (let i = 0; i < x.count; i += 3) { const a = x.getX(i); x.setX(i, x.getX(i + 1)); x.setX(i + 1, a); } g.computeVertexNormals(); } return g;
}
const adoucir = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
function onde(couleur: string, glace: boolean, courant: number) {
  const m = new MeshStandardMaterial({ color: couleur, vertexColors: true, transparent: true, depthWrite: false, roughness: glace ? 0.16 : 0.06, metalness: 0, envMapIntensity: glace ? 1.0 : 1.1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  m.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vE;uniform float uTemps;float hw(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nw(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hw(i),hw(i+vec2(1,0)),f.x),mix(hw(i+vec2(0,1)),hw(i+vec2(1,1)),f.x),f.y);}float vag(vec2 q){${glace ? 'return nw(q*.7)*.25+nw(q*3.)*.05;' : `float t=uTemps*${courant.toFixed(2)};return nw(q*2.2+vec2(t,t*.7))*.6+nw(q*5.5-vec2(t*1.3,-t))*.4;`}}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{float e=diffuseColor.a;${glace ? 'float cr=smoothstep(.035,.0,abs(nw(vE.xz*.55)-.5))+.6*smoothstep(.03,.0,abs(nw(vE.xz*1.4+7.)-.5));diffuseColor.rgb=mix(diffuseColor.rgb*(.72+.5*nw(vE.xz*.35)),vec3(.93,.97,1.),clamp(cr,0.,1.)*.75);diffuseColor.a=smoothstep(.1,.45,e+.2*nw(vE.xz*2.))*.97;' : 'float v0=vag(vE.xz*2.6),ec=smoothstep(.66,.86,v0+.34*(1.-smoothstep(.1,.7,e)));diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.6*v0),vec3(.86,.91,.92),ec*.42);diffuseColor.a=smoothstep(.02,.35,e)*mix(.62,.86,smoothstep(.3,1.,e));'}}`)
      .replace('#include <normal_fragment_maps>', `{float h0=vag(vE.xz),hx=vag(vE.xz+vec2(.06,0.)),hz=vag(vE.xz+vec2(0.,.06));normal=normalize(normal+(viewMatrix*vec4((h0-hx)*${glace ? '1.5' : '1.1'},0.,(h0-hz)*${glace ? '1.5' : '1.1'},0.)).xyz);}`); };
  m.customProgramCacheKey = () => 'onde' + glace + courant; return m;
}
/** Ruisseau en travers du chemin. */
export function ruisseau(p: Parcours, s: number, large: number, demi: number): Mesh {
  // L'eau suit la pente, un peu plus bas que les berges, et passe entre les galets du fond.
  const NU = 14, NV = 90, P: number[] = [], F: number[] = [], I: number[] = [], q0 = p.point(s), co = Math.cos(q0.cap), si = Math.sin(q0.cap), en = (u: number, v: number) => ({ x: q0.x + u * si + v * co, z: q0.z + u * co - v * si }), berge = (v: number) => { const c = Parcours.fil(v), h = [-1, 1].map(k => { const w = en(c + k * (large * 0.5 + 0.75), v); return p.poser(w.x, w.z); }); return Math.min((h[0] + h[1]) / 2, Math.min(...h) + 0.06) - 0.13; };
  const H = Array.from({ length: NV + 1 }, (_, j) => berge(((j / NV) * 2 - 1) * demi)), l = H.map((_, j) => { let t = 0, n = 0; for (let k = -3; k <= 3; k++) if (H[j + k] !== undefined) { t += H[j + k]; n++; } return t / n; }); for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const v = ((j / NV) * 2 - 1) * demi, w = en(Parcours.fil(v) + ((i / NU) * 2 - 1) * (large * 0.5 + 0.45), v); P.push(w.x, l[j], w.z); F.push(l[j] - p.poser(w.x, w.z)); if (i < NU && j < NV) { const o = j * (NU + 1) + i; I.push(o, o + 1, o + NU + 1, o + 1, o + NU + 2, o + NU + 1); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aFond', new BufferAttribute(new Float32Array(F), 1)); g.setIndex(I); g.computeVertexNormals(); const N = g.getAttribute('normal'); if (N.getY(0) < 0) for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
  const pente = l[NV] - l[0] > 0 ? -1 : 1, m = new MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.16, envMapIntensity: 0.42, side: DoubleSide });
  m.onBeforeCompile = z => { avecBrume(z); z.vertexShader = z.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFond;varying float vF;varying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=aFond;vE=position;');
    // Le courant étire les rides dans le sens de la pente ; l'écume se forme là où l'eau est mince.
    z.fragmentShader = z.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vF;varying vec3 vE;uniform float uTemps;float hb(vec2 p){p=mod(p,289.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nb(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hb(i),hb(i+vec2(1,0)),f.x),mix(hb(i+vec2(0,1)),hb(i+vec2(1,1)),f.x),f.y);}vec2 fil(vec3 e){vec2 k=e.xz-vec2(${q0.x.toFixed(3)},${q0.z.toFixed(3)});return vec2(k.x*${si.toFixed(5)}+k.y*${co.toFixed(5)},k.x*${co.toFixed(5)}-k.y*${si.toFixed(5)});}float cou(vec2 q){float t=uTemps*1.5*${pente.toFixed(1)};return nb(vec2(q.x*3.4,q.y*1.1-t))*.55+nb(vec2(q.x*8.+q.y,q.y*2.6-t*1.9))*.3+nb(vec2(q.x*17.,q.y*7.-t*3.))*.15;}`)
      .replace('#include <map_fragment>', `vec2 q=fil(vE);float f=vF+.012*(cou(q)-.5);if(f<.0)discard;float c0=cou(q),ec=smoothstep(.7,.9,c0+.22*smoothstep(.1,.02,f));diffuseColor.rgb=mix(mix(vec3(.10,.13,.09),vec3(.025,.06,.055),smoothstep(.05,.3,f)),vec3(.62,.68,.69),ec*.6);diffuseColor.a=clamp(mix(.22,.72,smoothstep(0.,.28,f))+ec*.4,0.,.94);`)
      .replace('#include <normal_fragment_maps>', '{vec2 q2=fil(vE);float h0=cou(q2),hx=cou(q2+vec2(.05,0.)),hy=cou(q2+vec2(0.,.05));normal=normalize(normal+(viewMatrix*vec4((h0-hx)*.55,0.,(h0-hy)*.55,0.)).xyz);}'); }; m.customProgramCacheKey = () => `ruisseau${q0.x}|${q0.z}`;
  const o = new Mesh(g, m); o.receiveShadow = true; o.renderOrder = 2; return o;
}
/** L'eau d'une cuvette : plate, transparente au bord, turquoise au fond, avec le ressac sur la grève. `houle` : force des vagues. */
export function bassin(p: Parcours, o: Cuve, peu: string, fond: string, houle: number): Mesh {
  const N = 44, P: number[] = [], F: number[] = [], I: number[] = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const a = (2 * i) / N - 1, b = (2 * j) / N - 1, r = Math.max(Math.abs(a), Math.abs(b)), h = Math.hypot(a, b) || 1, u = (a * r * o.ru * 1.35) / h, v = (b * r * o.rd * 1.35) / h, x = o.x + u * o.si + v * o.c, z = o.z + u * o.c - v * o.si; P.push(x, o.niveau, z); F.push(r > 0.86 ? -1 : o.niveau - p.poser(x, z)); if (i < N && j < N) { const k = j * (N + 1) + i; I.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aFond', new BufferAttribute(new Float32Array(F), 1)); g.setAttribute('normal', new BufferAttribute(new Float32Array(P.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3)); g.setIndex(I);
  const c = (h: string) => { const k = new Color(h); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; }, m = new MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.07, metalness: 0, envMapIntensity: 1.15, side: DoubleSide });
  m.onBeforeCompile = s => { avecBrume(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFond;varying float vF;varying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=aFond;vE=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vF;varying vec3 vE;uniform float uTemps;float hb(vec2 p){p=mod(p,289.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nb(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hb(i),hb(i+vec2(1,0)),f.x),mix(hb(i+vec2(0,1)),hb(i+vec2(1,1)),f.x),f.y);}float hl(vec2 q){float t=uTemps;return nb(q*.8+vec2(t*.35,t*.2))*.6+nb(q*2.3-vec2(t*.5,-t*.3))*.28+nb(q*6.+vec2(t*.8,t*.6))*.12;}`)
      .replace('#include <map_fragment>', `vec2 q=vE.xz;float flux=${(0.07 * houle).toFixed(3)}*sin(uTemps*.9+nb(q*.3)*3.),f=vF+flux;if(f<.0)discard;vec3 cm=mix(${c(peu)},${c(fond)},smoothstep(.25,1.5,f+.25*nb(q*.5)));
        float a1=nb(q*1.7+uTemps*.25),a2=nb(q*1.7*mat2(.8,.6,-.6,.8)-uTemps*.21+5.),ca=pow(1.-abs(a1-a2),14.);cm+=ca*.16*smoothstep(1.3,.1,f);
        float ec=(smoothstep(.075,.02,f)*.8+smoothstep(.04,.0,abs(f-.13-.05*sin(uTemps*.7+q.x)))*.4*${houle.toFixed(2)})*smoothstep(.3,.62,nb(q*5.+uTemps*.2)+.25*nb(q*14.));
        diffuseColor.rgb=mix(cm,vec3(.93,.96,.97),clamp(ec,0.,1.));diffuseColor.a=clamp(mix(.12,.9,smoothstep(0.,.9,f))+ec*.7,0.,.96);`)
      .replace('#include <normal_fragment_maps>', '{float h0=hl(vE.xz),hx=hl(vE.xz+vec2(.07,0.)),hz=hl(vE.xz+vec2(0.,.07));normal=normalize(normal+(viewMatrix*vec4((h0-hx)*1.3,0.,(h0-hz)*1.3,0.)).xyz);}'); };
  m.customProgramCacheKey = () => `bassin${peu}${houle}`; const e = new Mesh(g, m); e.receiveShadow = true; e.renderOrder = 3; e.frustumCulled = false; return e;
}
/** La grève autour de l'eau : sable et petits galets, mouillés près du bord. */
export function greve(p: Parcours, t: Textures, o: Cuve, teinte: [number, number, number]): Mesh {
  const m = new MeshStandardMaterial({ map: t.sol_sentier, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); m.color.setRGB(...teinte); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'simple';
  const lieu = (u: number, v: number) => { const r = 0.04 + u * 1.38, a = v * Math.PI * 2, x = Math.cos(a) * r * o.ru, y = Math.sin(a) * r * o.rd; return { x: o.x + x * o.si + y * o.c, z: o.z + x * o.c - y * o.si }; }, g = nappe(p, 26, 72, lieu, 0.02, (u, v) => { const w = lieu(u, v); return adoucir((1 - u + 0.12 * fbm(w.x / 1.4, w.z / 1.4, 3, 74)) * 5); }), P = g.getAttribute('position'), C = g.getAttribute('color');
  for (let i = 0; i < P.count; i++) { const h = P.getY(i) - o.niveau, k = h < 0.02 ? 0.58 : 0.58 + 0.42 * adoucir((h - 0.02) / 0.12); C.setXYZW(i, k, k, k, C.getW(i)); }
  const e = new Mesh(g, m); e.receiveShadow = true; e.renderOrder = 1; return e;
}
/** Étendue ronde : crique, flaque de mer, lac gelé. */
export function etendue(p: Parcours, s: number, d: number, ru: number, rd: number, couleur: string, glace: boolean): Mesh {
  const o = new Mesh(nappe(p, 26, 26, (u, v) => p.point(s + (u - 0.5) * 2 * ru, d + (v - 0.5) * 2 * rd), 0.045, (u, v) => { const x = 2 * u - 1, y = 2 * v - 1; return adoucir((1 - Math.hypot(x, y) + 0.22 * fbm(x * 2, y * 2, 3, 77)) * 3.4); }), onde(couleur, glace, 0.6)); o.receiveShadow = true; o.renderOrder = 2; return o;
}
/** Une trace secondaire, foulée par ceux qui ont coupé avant nous. */
export function trace(p: Parcours, t: Textures, s: number, pts: number[][]): Mesh {
  const k = (v: number) => { const x = v * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), f = adoucir(x - i); return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * (x - i), pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; };
  const m = new MeshStandardMaterial({ map: t.sol_sentier, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); m.color.setRGB(1.25, 1.12, 0.95); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'simple';
  const o = new Mesh(nappe(p, 6, 60, (u, v) => { const [a, d] = k(v); return p.point(s + a, d + (u - 0.5) * 1.5); }, 0.03, (u, v) => adoucir((1 - Math.abs(2 * u - 1)) * 1.5) * 0.92 * adoucir((1 - Math.abs(2 * v - 1)) * 9)), m); o.receiveShadow = true; o.renderOrder = 1; return o;
}
/** Repère au-dessus du coureur pendant le survol : on ne le perd jamais de vue. */
export function repere(): Group {
  const g = new Group(), m = new MeshBasicMaterial({ color: '#ffb02e', fog: false, transparent: true, depthTest: false, toneMapped: false }), c = new Mesh(new ConeGeometry(0.5, 1, 4).rotateX(Math.PI).translate(0, 1.35, 0), m), r = new Mesh(new RingGeometry(0.62, 0.86, 40).rotateX(-Math.PI / 2).translate(0, 0.12, 0), m); g.add(c, r); g.traverse(o => { o.renderOrder = 30; o.frustumCulled = false; }); g.visible = false; return g;
}

/** Averse : des traits qui tombent dans une boîte autour de l'objectif, sans fin. */
export function averse(): LineSegments {
  const n = 2600, g = new BufferGeometry(), P = new Float32Array(n * 6), B = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const q = [Math.random(), Math.random(), Math.random()]; P.set([...q, ...q], i * 6); B[i * 2 + 1] = 1; }
  g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('aBout', new BufferAttribute(B, 1));
  const m = new ShaderMaterial({ uniforms: { ...airs }, transparent: true, depthWrite: false, vertexShader: 'attribute float aBout;uniform float uTemps,uVent;varying float vA;void main(){vec3 t=vec3(24.,14.,24.),v=vec3(1.6*uVent,-9.5,.8*uVent);vec3 q=mod(position*t+v*uTemps*(.85+.3*fract(position.x*91.))-cameraPosition,t)-t*.5;vA=smoothstep(12.,5.,length(q.xz))*smoothstep(.6,1.6,length(q.xz))*(1.-aBout*.8);q-=v*.032*aBout;gl_Position=projectionMatrix*viewMatrix*vec4(q+cameraPosition,1.);}', fragmentShader: 'uniform vec3 uHorizon;varying float vA;void main(){gl_FragColor=vec4(uHorizon*1.15,vA*.42);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const l = new LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 20; return l;
}
/** Neige qui tombe : des flocons qui tournoient dans la même boîte. */
export function neige(): Points {
  const n = 3400, g = new BufferGeometry(), P = new Float32Array(n * 3).map(() => Math.random()); g.setAttribute('position', new BufferAttribute(P, 3));
  const m = new ShaderMaterial({ uniforms: { ...airs }, transparent: true, depthWrite: false, vertexShader: 'uniform float uTemps,uVent;varying float vA;void main(){vec3 t=vec3(30.,16.,30.),v=vec3(1.1*uVent,-1.35,.5*uVent);float k=fract(position.x*91.);vec3 q=mod(position*t+v*uTemps*(.7+.6*k)+.35*vec3(sin(uTemps*1.3+k*40.),0.,cos(uTemps*1.1+k*70.))-cameraPosition,t)-t*.5;float d=length(q);vA=smoothstep(15.,8.,length(q.xz))*smoothstep(.5,1.4,d);vec4 p=viewMatrix*vec4(q+cameraPosition,1.);gl_Position=projectionMatrix*p;gl_PointSize=(14.+16.*k)/max(.6,-p.z)*1.6;}', fragmentShader: 'uniform vec3 uHorizon;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uHorizon*1.25,vA*.85*smoothstep(1.,.35,d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const l = new Points(g, m); l.frustumCulled = false; l.renderOrder = 20; return l;
}
