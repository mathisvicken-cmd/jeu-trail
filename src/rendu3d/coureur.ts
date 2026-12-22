import { Color, DoubleSide, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, SRGBColorSpace, type SkinnedMesh, type Texture } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { avecBrume } from './ciel';
import { Foulee, type Allure } from './foulee';
import type { Textures } from './terrain';

export interface Allures { femme: boolean; peau: string; tenue: string; short: string; gilet: string; accent: string; chaussures: string; cheveux: string; coiffure: 'short02' | 'short04' | 'ponytail01' | 'afro01'; casquette: boolean }
const BRUIT = `float hb(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float nb(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hb(i),hb(i+vec3(1,0,0)),f.x),mix(hb(i+vec3(0,1,0)),hb(i+vec3(1,1,0)),f.x),f.y),mix(mix(hb(i+vec3(0,0,1)),hb(i+vec3(1,0,1)),f.x),mix(hb(i+vec3(0,1,1)),hb(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** Un coureur habillé : corps, vêtements recolorés, foulée. `racine` se place au sol, +Z vers l'avant. */
export class Coureur {
  readonly racine = new Group(); readonly foulee: Foulee; private sueur = { value: 0 };
  constructor(modele: Object3D, t: Textures, look: Allures, public ombre = true) {
    const o = clone(modele); this.racine.add(o); const c = (h: string) => new Color(h), accent = c(look.accent);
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
    const image = (n: string): Texture => { const x = t[n]; x.colorSpace = SRGBColorSpace; x.flipY = false; return x; };
    const simple = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => { const m = new MeshStandardMaterial(p); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'simple'; return m; };
    o.traverse(x => {
      const m = x as Mesh; if (!m.isMesh) return; const n = m.name; m.frustumCulled = false; m.castShadow = ombre; m.receiveShadow = ombre;
      if (n.startsWith('cheveux_')) { m.visible = n === 'cheveux_' + look.coiffure; if (!m.visible) return; m.material = simple({ map: image(n), color: look.cheveux, roughness: 0.62, alphaTest: 0.35, side: DoubleSide }); return; }
      if (n === 'casquette') { m.visible = look.casquette; m.material = tissu(look.accent, 'uni', m); return; }
      if (n === 'peau') m.material = simple({ map: image('peau'), color: look.peau, roughness: 0.58, envMapIntensity: 0.85 });
      else if (n === 'gilet' && !look.gilet) m.visible = false;
      else if (n === 'yeux') m.material = simple({ map: image('yeux'), roughness: 0.25 });
      else if (n === 'chaussures') {
        const s = new MeshStandardMaterial({ map: t.chaussure, color: look.chaussures, roughness: 0.7 }); t.chaussure.flipY = false;
        s.onBeforeCompile = q => { avecBrume(q); q.uniforms.uAccent = { value: accent }; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAccent;').replace('#include <map_fragment>', '{vec3 k=texture2D(map,vMapUv).rgb;vec3 base=diffuseColor.rgb*k.r*1.5,blanc=vec3(.82,.80,.76)*(.25+k.r);diffuseColor.rgb=mix(mix(blanc,base,smoothstep(.2,.6,k.g)),uAccent*(.25+k.r*.8),k.b);}'); };
        s.customProgramCacheKey = () => 'chaussure'; m.material = s;
      } else m.material = tissu(n === 'haut' ? look.tenue : n === 'short' ? look.short : n === 'gilet' ? look.gilet : '#e9e7e1', n, m);
    });
    this.foulee = new Foulee(o);
    // La foulée travaille dans le repère de `racine`.
    o.position.set(0, 0, 0);
  }
  placer(x: number, y: number, z: number, cap: number) { const r = this.foulee.racine; r.position.set(x, y, z); r.rotation.y = cap; }
  avancer(dt: number, a: Allure) { this.sueur.value = Math.min(1, a.fatigue * 1.2); this.foulee.avancer(dt, a); }
}
