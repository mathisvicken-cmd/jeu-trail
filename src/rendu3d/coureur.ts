import { Bone, Color, DoubleSide, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, SRGBColorSpace, Vector2, Vector3, type SkinnedMesh, type Texture } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { avecBrume } from './ciel';
import { Foulee, type Allure } from './foulee';
import type { Textures } from './terrain';
import { TRAME } from './vegetation';

export interface Allures { femme: boolean; peau: string; tenue: string; short: string; gilet: string; accent: string; chaussures: string; cheveux: string; coiffure: 'short02' | 'short04' | 'ponytail01' | 'afro01' | 'braid01' | 'bob01'; casquette: boolean; /** Couleur des chaussettes. */ chaussettes?: string }
const BRUIT = `float hb(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float nb(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hb(i),hb(i+vec3(1,0,0)),f.x),mix(hb(i+vec3(0,1,0)),hb(i+vec3(1,1,0)),f.x),f.y),mix(mix(hb(i+vec3(0,0,1)),hb(i+vec3(1,0,1)),f.x),mix(hb(i+vec3(0,1,1)),hb(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** Un coureur habillé : corps, vêtements recolorés, foulée. `racine` se place au sol, +Z vers l'avant. */
export class Coureur {
  readonly racine = new Group(); readonly foulee: Foulee; private sueur = { value: 0 }; private balance = { value: new Vector2() }; private ancien: { q: Map<Bone, Quaternion>; p: Vector3; reste: number } | null = null; private mode = '';
  /** 0 = invisible, 1 = là. Les coureurs apparaissent et disparaissent en fondu. */ readonly fondu = { value: 1 }; /** En deçà de cette distance, il s'efface devant l'objectif. */ readonly pres = { value: 2.1 }; private ombres: Mesh[] = [];
  constructor(modele: Object3D, t: Textures, look: Allures, public ombre = true) {
    const o = clone(modele), femme = look.femme; this.racine.add(o); const c = (h: string) => new Color(h), accent = c(look.accent);
    // Les modèles allégés sont en coordonnées entières : cette matrice redonne la position au repos, en mètres.
    const repos = (m: Mesh) => { const k = m as SkinnedMesh; return k.isSkinnedMesh ? new Matrix4().copy(o.matrixWorld).invert().multiply(k.skeleton.bones[0].matrixWorld).multiply(k.skeleton.boneInverses[0]) : new Matrix4(); };
    o.updateMatrixWorld(true);
    const tissu = (coul: string, genre: string, maille: Mesh): MeshStandardMaterial => {
      const uRepos = { value: repos(maille) };
      const m = new MeshStandardMaterial({ color: coul, roughness: 0.86, side: DoubleSide, envMapIntensity: 0.9 });
      m.onBeforeCompile = s => {
        avecBrume(s); s.uniforms.uAccent = { value: accent }; s.uniforms.uSueur = this.sueur; s.uniforms.uRepos = uRepos;
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform mat4 uRepos;varying vec3 vR;${genre === 'gilet' ? 'attribute vec4 color;varying vec4 vZ;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvR=(uRepos*vec4(position,1.)).xyz;${genre === 'gilet' ? 'vZ=color;' : ''}`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR;uniform vec3 uAccent;uniform float uSueur;${genre === 'gilet' ? 'varying vec4 vZ;' : ''}${BRUIT}`)
          .replace('#include <map_fragment>', `float gr=nb(vR*vec3(38.,16.,38.)),fi=nb(vR*420.);diffuseColor.rgb*=.86+.16*gr+.10*fi;
            ${genre === 'haut' ? 'float dos=smoothstep(.02,-.06,vR.z)*smoothstep(.05,.0,abs(vR.x)-.05);diffuseColor.rgb*=1.-uSueur*.42*smoothstep(.35,.7,nb(vR*9.)+dos*.45);' : ''}
            ${genre === 'gilet' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*1.5,uAccent,.28),smoothstep(.45,.55,vZ.r));diffuseColor.rgb*=mix(1.,.38,smoothstep(.35,.75,vZ.g));diffuseColor.rgb*=.80+.30*step(.5,fract(vR.y*115.+vR.x*0.))*step(.5,fract(vR.x*115.));' : ''}`)
          .replace('#include <normal_fragment_maps>', `{float e=.006;vec3 k=vR*vec3(17.,8.,17.);vec3 g=vec3(nb(k+vec3(.25,0,0))-nb(k-vec3(.25,0,0)),nb(k+vec3(0,.25,0))-nb(k-vec3(0,.25,0)),nb(k+vec3(0,0,.25))-nb(k-vec3(0,0,.25)));normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*${genre === 'gilet' ? '.12' : '.55'});}`);
      };
      m.customProgramCacheKey = () => 'tissu-' + genre; return m;
    };
    const cheveux = (n: string, maille: Mesh) => {
      // Queue de cheval et tresse se balancent avec la foulée, de plus en plus vers la pointe.
      const m = simple({ map: image(n), color: look.cheveux, roughness: 0.55, alphaTest: 0.35, side: DoubleSide }), k = repos(maille), uRepos = { value: k }, uInverse = { value: k.clone().invert() }, souple = n.includes('tail') || n.includes('braid');
      if (souple) { m.onBeforeCompile = s => { avecBrume(s); Object.assign(s.uniforms, { uRepos, uInverse, uBalance: this.balance }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uRepos,uInverse;uniform vec2 uBalance;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{vec3 a=(uRepos*vec4(position,1.)).xyz;float l=smoothstep(${femme ? '1.44,1.16' : '1.64,1.36'},a.y)*smoothstep(.0,-.05,a.z);a.x+=uBalance.x*l;a.z-=(.05+uBalance.y)*l;a.y+=.02*l;transformed=(uInverse*vec4(a,1.)).xyz;}`); }; m.customProgramCacheKey = () => 'queue' + femme; }
      return m;
    };
    const image = (n: string): Texture => { const x = t[n]; x.colorSpace = SRGBColorSpace; x.flipY = false; return x; };
    const simple = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => { const m = new MeshStandardMaterial(p); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'simple'; return m; };
    o.traverse(x => {
      const m = x as Mesh; if (!m.isMesh) return; const n = m.name; m.frustumCulled = false; m.castShadow = ombre; m.receiveShadow = ombre;
      if (n.startsWith('cheveux_')) { m.visible = n === 'cheveux_' + look.coiffure; if (!m.visible) return; m.material = cheveux(n, m); return; }
      if (n === 'sourcils' || n === 'cils') { m.castShadow = false; m.material = simple({ map: image(n === 'cils' ? n : femme ? 'sourcils_f' : 'sourcils'), color: n === 'cils' ? '#777' : look.cheveux, roughness: 0.8, alphaTest: 0.3, side: DoubleSide }); return; }
      if (n === 'casquette') { m.visible = look.casquette; m.material = tissu(look.accent, 'uni', m); return; }
      if (n === 'peau') m.material = simple({ map: image(femme ? 'peau_f' : 'peau'), color: look.peau, roughness: 0.58, envMapIntensity: 0.85 });
      else if (n === 'gilet' && !look.gilet) m.visible = false;
      else if (n === 'yeux') m.material = simple({ map: image('yeux'), roughness: 0.25 });
      else if (n === 'chaussures') {
        const s = new MeshStandardMaterial({ map: t.chaussure, color: look.chaussures, roughness: 0.7 }); t.chaussure.flipY = false;
        s.onBeforeCompile = q => { avecBrume(q); q.uniforms.uAccent = { value: accent }; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAccent;').replace('#include <map_fragment>', '{vec3 k=texture2D(map,vMapUv).rgb;vec3 base=diffuseColor.rgb*k.r*1.5,blanc=vec3(.82,.80,.76)*(.25+k.r);diffuseColor.rgb=mix(mix(blanc,base,smoothstep(.2,.6,k.g)),uAccent*(.25+k.r*.8),k.b);}'); };
        s.customProgramCacheKey = () => 'chaussure'; m.material = s;
      } else m.material = tissu(n === 'haut' ? look.tenue : n === 'short' ? look.short : n === 'gilet' ? look.gilet : look.chaussettes ?? '#e9e7e1', n, m);
    });
    o.traverse(x => {
      const m = x as Mesh; if (!m.isMesh) return; if (m.visible && m.castShadow) this.ombres.push(m); const a = m.material as MeshStandardMaterial, avant = a.onBeforeCompile;
      a.onBeforeCompile = (s, q) => { avant.call(a, s, q); s.uniforms.uFondu = this.fondu; s.uniforms.uPres = this.pres; s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uFondu,uPres;${TRAME}\nvoid main() {`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(uFondu<.999&&trame()>=uFondu)discard;{float dO=length(vBrume);if(dO<2.1&&trame()>smoothstep(uPres*.48,uPres,dO))discard;}'); };
    });
    unSquelette(o); this.foulee = new Foulee(o);
    // La foulée travaille dans le repère de `racine`.
    o.position.set(0, 0, 0);
  }
  placer(x: number, y: number, z: number, cap: number) { const r = this.foulee.racine; r.position.set(x, y, z); r.rotation.y = cap; }
  /** Ombre portée seulement pour ceux qui sont proches. */
  ombrer(oui: boolean) { if (this.ombres[0]?.castShadow !== oui) for (const m of this.ombres) m.castShadow = oui; }
  /** Change de geste sans à-coup : on part de la pose affichée et on glisse vers la nouvelle. */
  private geste(nom: string, dt: number, poser: () => void) {
    const os: Bone[] = [], b = this.foulee.racine.getObjectByName('pelvis')!; if (this.mode !== nom || this.ancien) this.foulee.racine.traverse(o => { if ((o as Bone).isBone) os.push(o as Bone); });
    if (this.mode && this.mode !== nom) this.ancien = { q: new Map(os.map(o => [o, o.quaternion.clone()])), p: b.position.clone(), reste: 0.45 }; this.mode = nom; poser();
    const a = this.ancien; if (!a) return; a.reste -= dt; const k = Math.max(0, a.reste / 0.45), t = k * k * (3 - 2 * k); if (a.reste <= 0) { this.ancien = null; return; }
    for (const o of os) { const q = a.q.get(o); if (q) o.quaternion.slerp(q, t); } b.position.lerp(a.p, t);
  }
  avancer(dt: number, a: Allure) {
    this.sueur.value = Math.min(1, a.fatigue * 1.2); const f = this.foulee; this.geste('court', dt, () => f.avancer(dt, a));
    const w = f.phase * Math.PI * 2, k = 0.35 + 0.65 * a.course; this.balance.value.set(0.075 * k * Math.sin(w - 0.9), 0.035 * k * Math.sin(2 * w - 1.2));
  }
  debout(dt: number, joie: number, regard: number) { this.geste('debout', dt, () => this.foulee.debout(dt, joie, regard)); this.balance.value.set(0, -0.045); }
  /** Plié en deux, mains sur les cuisses. */
  plie(dt: number) { this.geste('plie', dt, () => this.foulee.pose(0.3, { course: 0, vitesse: 0.4, pente: 0.12, fatigue: 1, mains: 1 }, 0.12)); this.balance.value.set(0, 0); }
}

/**
 * Un seul squelette par personnage. Le modèle en donne un par vêtement, identiques à une matrice près (la mise à l'échelle des points) :
 * cette matrice passe dans `bindMatrix`, et la carte graphique ne reçoit les os qu'une fois par image.
 */
export function unSquelette(o: Object3D): void {
  let chef: SkinnedMesh | null = null; const X = new Matrix4(), Y = new Matrix4();
  o.traverse(x => {
    const m = x as SkinnedMesh; if (!m.isSkinnedMesh) return; if (!chef) { chef = m; return; } const a = chef.skeleton, b = m.skeleton;
    if (a.bones.length !== b.bones.length || a.bones.some((q, i) => q !== b.bones[i])) return;
    X.copy(a.boneInverses[0]).invert().multiply(b.boneInverses[0]);
    if (a.boneInverses.some((q, i) => Y.multiplyMatrices(q, X).elements.some((v, k) => Math.abs(v - b.boneInverses[i].elements[k]) > 2e-4))) return;
    m.skeleton = a; m.bindMatrix.premultiply(X); b.dispose();
  });
}
