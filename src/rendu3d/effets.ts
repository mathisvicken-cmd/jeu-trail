import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, RingGeometry, ConeGeometry, ShaderMaterial } from 'three';
import { fbm } from './bruit';
import { airs, avecBrume } from './ciel';
import type { Parcours } from './parcours';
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
  const l = (u: number, v: number) => { const d = (v - 0.5) * 2 * demi, c = Math.sin(d * 0.35) * 0.9 * Math.min(1, Math.abs(d) / 4), w = large * (0.92 + 0.3 * fbm(d / 3, s, 2, 31)); return p.point(s + c + (u - 0.5) * w, d); };
  const o = new Mesh(nappe(p, 8, 40, l, 0.035, (u, v) => adoucir((1 - Math.abs(2 * u - 1)) * 3.2) * adoucir((1 - Math.abs(2 * v - 1)) * 7)), onde('#2c4f4a', false, 1.5)); o.receiveShadow = true; o.renderOrder = 2; return o;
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
