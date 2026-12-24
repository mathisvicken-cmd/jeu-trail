import { machoire, MACHOIRE } from './machoire';
import { visage, Visage, VISAGE } from './visage';
import { salete, TERRE, TRAITS, type Figure } from './traits';
import { Bone, Color, DoubleSide, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, SphereGeometry, SRGBColorSpace, Vector2, Vector3, Vector4, type SkinnedMesh, type Texture } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { avecBrume } from './ciel';
import { aliment, casquette, Corps, equiper, type Equipement } from './equipement';
import { Foulee, type Allure } from './foulee';
import { ALLURES, DUREES, JOUES, POSES, type Geste } from './gestes';
import { instant, lirePrise } from './mouvements';
import { Repas, TENUES_MAIN, type Bruit, type Place } from './prises';
import type { Textures } from './terrain';
import { TRAME } from './vegetation';
import { Volume } from './volume';
import { Batons } from './batons';
import { renforcer } from './renforts';

const QA = new Quaternion(), QC = new Quaternion();
/** Le tissu qui bat : le bas du short autour de chaque cuisse, le bas du maillot sauf sous le dossard. Toujours vers l'extérieur, jamais dans la peau. */
const OURLET: Record<string, string> = {
  short: '{float l=smoothstep(.80,.60,vR.y),c=vR.x<0.?-1.:1.;vec2 n=normalize(vec2(vR.x-c*.10,vR.z)+1e-4);float e=l*(.13*abs(uBalance.x)*(.55+.45*sin(atan(n.y,n.x)*3.+uBalance.x*30.))+.09*max(0.,c*uBalance.x)+.16*max(0.,uBalance.y));transformed=(uInverse*vec4(vR+vec3(n.x*e,.25*e,n.y*e),1.)).xyz;}',
  haut: '{float l=smoothstep(1.05,.90,vR.y)*(1.-smoothstep(.0,.05,vR.z)*(1.-smoothstep(.11,.16,abs(vR.x))));vec2 n=normalize(vR.xz+1e-4);float e=l*(.12*abs(uBalance.x)*(.5+.5*sin(vR.x*22.+uBalance.x*34.))+.2*max(0.,uBalance.y));transformed=(uInverse*vec4(vR+vec3(n.x*e,.3*e,n.y*e),1.)).xyz;}',
};
export interface Allures { femme: boolean; peau: string; tenue: string; short: string; gilet: string; accent: string; chaussures: string; cheveux: string; coiffure: 'short02' | 'short04' | 'ponytail01' | 'afro01' | 'braid01' | 'bob01'; casquette: boolean; /** Couleur des chaussettes. */ chaussettes?: string; /** Dossard, pour les coureurs du peloton. */ dossard?: number; /** Tenue de ville : pantalon et manches longues. */ pantalon?: string; manches?: string; /** Son visage à lui. */ figure?: Figure }
/** Couleur de la terre du pays, pour tous les mollets. */
export const TERRE_ICI = { value: new Color(TERRE.melezes) };
const BRUIT = `float hb(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float nb(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hb(i),hb(i+vec3(1,0,0)),f.x),mix(hb(i+vec3(0,1,0)),hb(i+vec3(1,1,0)),f.x),f.y),mix(mix(hb(i+vec3(0,0,1)),hb(i+vec3(1,0,1)),f.x),mix(hb(i+vec3(0,1,1)),hb(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** Dans la neige, tout le monde porte une sous-couche longue, un collant et des gants. 0 ou 1, pour toute la scène. */
export const hiver = { value: 0 };
/** Le fond de la gorge, vu quand la bouche s'ouvre. */
const GORGE = new SphereGeometry(1, 12, 8).scale(0.021, 0.019, 0.007);
/** Un coureur habillé : corps, vêtements recolorés, foulée. `racine` se place au sol, +Z vers l'avant. */
export class Coureur {
  readonly racine = new Group(); readonly foulee: Foulee; private sueur = { value: 0 }; /** Ce que la course laisse sur la peau : joues rouges, genou écorché, sueur. */ readonly traces = { value: new Vector4(0, 0, 0, 0) }; private terre = TERRE_ICI; private balance = { value: new Vector2() }; /** Il se relève : quel geste, et ce qu'il reste à rejouer à l'envers. */ private releve: { prise: string; t: number; nom: Geste } | null = null; private mode = '';
  /** 0 = invisible, 1 = là. Les coureurs apparaissent et disparaissent en fondu. */ readonly fondu = { value: 1 }; /** En deçà de cette distance, il s'efface devant l'objectif. */ readonly pres = { value: 2.1 }; private ombres: Mesh[] = [];
  private modele: Object3D; private corps: () => Corps; private porte: Object3D[] = []; private taille = 0.93; private fini: (m: Mesh) => void = () => {}; private objets: Partial<Record<'l' | 'r', Object3D>> = {}; private tMode = 0;
  /** Veste enfilée : 0 non, 1 oui. */ readonly veste = { value: 0 }; /** Bouche ouverte, de 0 à 1 : suit la voix. */ readonly bouche = { value: 0 }; /** Ce que dit son visage. */ readonly visage = new Visage(); private effort = [0.2, 0.2]; private gorge: Mesh | null = null;
  /** Ouvre la bouche, de 0 à 1. */ parler(v: number) { this.voix = v; this.ouvrir(); } private voix = 0; private mordu = 0; private ouvrir() { const v = (this.bouche.value = Math.max(this.voix, this.mordu)); if (this.gorge) this.gorge.visible = v > 0.03; }
  private batons: Batons | null = null;
  constructor(modele: Object3D, t: Textures, readonly look: Allures, public ombre = true) {
    renforcer(modele); const o = this.modele = clone(modele), femme = look.femme; this.racine.add(o); const c = (h: string) => new Color(h), accent = c(look.accent);
    // Les modèles allégés sont en coordonnées entières : cette matrice redonne la position au repos, en mètres.
    const repos = (m: Mesh) => { const k = m as SkinnedMesh; return k.isSkinnedMesh ? new Matrix4().copy(o.matrixWorld).invert().multiply(k.skeleton.bones[0].matrixWorld).multiply(k.skeleton.boneInverses[0]) : new Matrix4(); };
    o.updateMatrixWorld(true);
    const tissu = (coul: string, genre: string, maille: Mesh): MeshStandardMaterial => {
      const uRepos = { value: repos(maille) };
      const m = new MeshStandardMaterial({ color: coul, roughness: 0.86, side: DoubleSide, envMapIntensity: 0.9 });
      m.onBeforeCompile = s => {
        avecBrume(s); s.uniforms.uAccent = { value: accent }; s.uniforms.uSueur = this.sueur; s.uniforms.uTerre = this.terre; s.uniforms.uSale = look.pantalon ? { value: 0 } : salete; s.uniforms.uRepos = uRepos; s.uniforms.uVeste = this.veste; if (OURLET[genre]) { s.uniforms.uInverse = { value: uRepos.value.clone().invert() }; s.uniforms.uBalance = this.balance; }
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform mat4 uRepos${OURLET[genre] ? ',uInverse;uniform vec2 uBalance' : ''};varying vec3 vR;${genre === 'gilet' ? 'attribute vec4 color;varying vec4 vZ;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvR=(uRepos*vec4(position,1.)).xyz;${genre === 'gilet' ? 'vZ=color;' : ''}${OURLET[genre] ?? ''}`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR;uniform vec3 uAccent,uTerre;uniform float uSueur,uVeste,uSale;${genre === 'gilet' ? 'varying vec4 vZ;' : ''}${BRUIT}`)
          .replace('#include <map_fragment>', `float gr=nb(vR*vec3(38.,16.,38.)),fi=nb(vR*420.);diffuseColor.rgb*=.86+.16*gr+.10*fi;
            ${genre === 'haut' ? 'float dos=smoothstep(.02,-.06,vR.z)*smoothstep(.05,.0,abs(vR.x)-.05);diffuseColor.rgb*=1.-uSueur*.42*smoothstep(.35,.7,nb(vR*9.)+dos*.45);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.21,.56)*(.8+.3*gr)*mix(1.,.45,step(abs(vR.x),.006)*step(0.,vR.z)),uVeste);' : ''}
            ${genre === 'chaussettes' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,uTerre*(.75+.4*gr),clamp((uSale*1.35-vR.y*1.7+(nb(vR*38.)-.5)*.9)*2.6,0.,1.)*step(.001,uSale)*.98);' : ''}
            ${genre === 'gilet' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*1.5,uAccent,.28),smoothstep(.45,.55,vZ.r));diffuseColor.rgb*=mix(1.,.38,smoothstep(.35,.75,vZ.g));diffuseColor.rgb*=.80+.30*step(.5,fract(vR.y*115.+vR.x*0.))*step(.5,fract(vR.x*115.));' : ''}`)
          .replace('#include <normal_fragment_maps>', `{float e=.006;vec3 k=vR*vec3(17.,8.,17.);vec3 g=vec3(nb(k+vec3(.25,0,0))-nb(k-vec3(.25,0,0)),nb(k+vec3(0,.25,0))-nb(k-vec3(0,.25,0)),nb(k+vec3(0,0,.25))-nb(k-vec3(0,0,.25)));normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*${genre === 'gilet' ? '.12' : '.55'});}`);
      };
      m.customProgramCacheKey = () => 'tissu-' + genre; return m;
    };
    // Haut du crâne : les cheveux s'arrêtent au bord de la casquette au lieu de la traverser.
    const bord = { value: new Vector3(femme ? 1.62 : 1.78, 0, 0) };
    const cheveux = (n: string, maille: Mesh) => {
      // Queue de cheval et tresse se balancent avec la foulée, de plus en plus vers la pointe.
      const m = simple({ map: image(n), color: look.cheveux, roughness: 0.55, alphaTest: 0.35, side: DoubleSide }), sous = look.casquette, k = repos(maille), uRepos = { value: k }, uInverse = { value: k.clone().invert() }, souple = n.includes('tail') || n.includes('braid');
      if (souple || sous) { m.onBeforeCompile = s => { avecBrume(s); Object.assign(s.uniforms, { uRepos, uInverse, uBalance: this.balance, uBord: bord }); if (sous) { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vTete;${souple ? '' : 'uniform mat4 uRepos;'}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvTete=(uRepos*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTete;uniform vec3 uBord;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{float zc=(vTete.z-uBord.y)*10.;if(vTete.y>uBord.x-.077+.004*smoothstep(-.5,1.2,zc))discard;}'); } if (souple) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uRepos,uInverse;uniform vec2 uBalance;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{vec3 a=(uRepos*vec4(position,1.)).xyz;float l=smoothstep(${femme ? '1.44,1.16' : '1.64,1.36'},a.y)*smoothstep(.0,-.05,a.z);a.x+=uBalance.x*l;a.z-=(.05+uBalance.y)*l;a.y+=.02*l;transformed=(uInverse*vec4(a,1.)).xyz;}`); }; m.customProgramCacheKey = () => 'queue' + femme + souple + sous; }
      return m;
    };
    const image = (n: string): Texture => { const x = t[n]; x.colorSpace = SRGBColorSpace; x.flipY = false; return x; };
    const simple = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => { const m = new MeshStandardMaterial(p); m.onBeforeCompile = avecBrume; m.customProgramCacheKey = () => 'simple'; return m; };
    const joint = (n: string) => o.worldToLocal(o.getObjectByName(n)!.getWorldPosition(new Vector3()));
    // Veste : les bras gonflent d'un centimètre et prennent la couleur du tissu, du poignet à l'épaule.
    const manches = (m: MeshStandardMaterial, maille: Mesh) => { const k = repos(maille), B = machoire(maille.geometry, k, femme), F = look.figure, G = joint('calf_r'), vif = visage(maille.geometry, k, femme), u = { uVisage: { value: new Vector4(B.levres.x, B.levres.y, B.levres.z, B.unite) }, uTraits: { value: new Vector4(...(F?.traits ?? [0, 0, 0, 0])) }, uPoil: { value: new Color(look.cheveux).multiplyScalar(0.7) }, uPeau: { value: new Vector2(F?.barbe ?? 0, F?.taches ?? 0) }, uTraces: this.traces, uTerre: this.terre, uSale: look.pantalon ? { value: 0 } : salete, uGenouA: { value: new Vector3(G.x, G.y - 0.005, G.z + 0.055) }, uGenouB: { value: G }, uMine: this.visage.poids, uBouche: this.bouche, uCharniere: { value: B.charniere }, uVeste: this.veste, uHiver: hiver, uPantalon: { value: new Color(look.pantalon ?? '#000') }, uManches: { value: new Color(look.manches ?? '#000') }, uVille: { value: new Vector2(look.pantalon ? 1 : 0, look.manches ? 1 : 0) }, uRepos: { value: k }, uInverse: { value: k.clone().invert() }, uEpaule: { value: joint('upperarm_l') }, uCoude: { value: joint('lowerarm_l') }, uMain: { value: joint('hand_l') } };
      { const h = o.getObjectByName('head'); if (h) { const f = (this.gorge = new Mesh(GORGE, simple({ color: '#1c0a0a', roughness: 1, envMapIntensity: 0.1 }))); f.visible = false; f.position.copy(h.worldToLocal(o.localToWorld(B.fond.clone()))); f.scale.setScalar(1 / h.getWorldScale(new Vector3()).x); f.quaternion.copy(h.getWorldQuaternion(new Quaternion()).invert().multiply(o.getWorldQuaternion(new Quaternion()))); ajouts.push([h, f]); } }
      m.onBeforeCompile = s => { avecBrume(s); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + TRAITS.tete + MACHOIRE.tete + (vif ? VISAGE.tete : '') + 'uniform float uVeste,uHiver;uniform vec2 uVille;uniform mat4 uRepos,uInverse;uniform vec3 uEpaule,uCoude,uMain;varying float vManche,vChaud,vJambe;float seg(vec3 p,vec3 a,vec3 b,float d){vec3 v=b-a;float t=dot(p-a,v)/dot(v,v);return t>-.35-d&&t<1.02&&length(p-a-v*t)<.12?1.:0.;}').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + TRAITS.corps + MACHOIRE.corps + (vif ? VISAGE.corps : '') + '{vec3 a=(uRepos*vec4(position,1.)).xyz;a.x=abs(a.x);vManche=max(seg(a,uEpaule,uCoude,0.),seg(a,uCoude,uMain,0.)*step(dot(a-uMain,uMain-uCoude),-.0045));float bras=max(vManche,step(-.0045,dot(a-uMain,uMain-uCoude))*step(distance(a,uMain),.24)*step(uMain.x-.06,a.x));float jambe=step(a.y,1.02)*step(a.x,.3)*(1.-step(uMain.x-.06,a.x));vChaud=max(bras,jambe);vJambe=jambe*step(.075,a.y);vec3 n=normalize((uRepos*vec4(normal,0.)).xyz);transformed+=(uInverse*vec4(n*max(max(.011*uVeste,.009*uVille.y)*vManche,max(uVille.x*jambe*step(.075,a.y)*(.012+.016*smoothstep(.5,.1,a.y)),uHiver*(.005*bras+.003*jambe*step(a.y,.55)*step(.16,a.y)))),0.)).xyz;}'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + BRUIT + TRAITS.pixelTete + 'varying float vDedans;uniform float uVeste,uHiver;uniform vec2 uVille;uniform vec3 uPantalon,uManches;varying float vManche,vChaud,vJambe;').replace('#include <map_fragment>', '#include <map_fragment>\n' + TRAITS.pixel + 'diffuseColor.rgb*=mix(vec3(1.),vec3(.16,.05,.05),step(.5,vDedans));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.027,.035),step(.5,vChaud)*uHiver);diffuseColor.rgb=mix(diffuseColor.rgb,uPantalon,step(.5,vJambe)*uVille.x);diffuseColor.rgb=mix(diffuseColor.rgb,uManches,step(.5,vManche)*(1.-step(.02,vJambe))*uVille.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.21,.56)*.9,step(.5,vManche)*uVeste);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + TRAITS.brillance); };
      m.customProgramCacheKey = () => 'peau' + vif; return m; };
    const ajouts: [Object3D, Mesh][] = [];
    o.traverse(x => {
      const m = x as Mesh; if (!m.isMesh) return; const n = m.name; m.frustumCulled = false; m.castShadow = ombre; m.receiveShadow = ombre;
      if (n.startsWith('cheveux_')) { m.visible = n === 'cheveux_' + look.coiffure; if (!m.visible) return; m.material = cheveux(n, m); return; }
      if (n === 'sourcils' || n === 'cils') { m.castShadow = false; m.material = simple({ map: image(n === 'cils' ? n : femme ? 'sourcils_f' : 'sourcils'), color: n === 'cils' ? '#777' : look.cheveux, roughness: 0.8, alphaTest: 0.3, side: DoubleSide }); const k = repos(m), vif = visage(m.geometry, k, femme), s = m.material as MeshStandardMaterial; if (vif) { s.onBeforeCompile = q => { avecBrume(q); Object.assign(q.uniforms, { uMine: this.visage.poids, uInverse: { value: k.clone().invert() } }); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uInverse;' + VISAGE.tete).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VISAGE.corps); }; s.customProgramCacheKey = () => 'mine'; } return; }
      if (n === 'casquette') { m.visible = false; m.material = simple({ color: look.accent }); return; }
      if (n === 'peau') m.material = manches(simple({ map: image(femme ? 'peau_f' : 'peau'), color: look.peau, roughness: 0.58, envMapIntensity: 0.85 }), m);
      else if (n === 'gilet' && !look.gilet) m.visible = false;
      else if (n === 'yeux') m.material = simple({ map: image('yeux'), roughness: 0.25 });
      else if (n === 'chaussures') {
        const s = new MeshStandardMaterial({ map: t.chaussure, color: look.chaussures, roughness: 0.7 }); t.chaussure.flipY = false;
        const uRepos = { value: repos(m) }; s.onBeforeCompile = q => { avecBrume(q); Object.assign(q.uniforms, { uAccent: { value: accent }, uRepos, uTerre: this.terre, uSale: look.pantalon ? { value: 0 } : salete }); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uRepos;varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=(uRepos*vec4(position,1.)).xyz;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAccent,uTerre;uniform float uSale;varying vec3 vR;' + BRUIT).replace('#include <map_fragment>', '{vec3 k=texture2D(map,vMapUv).rgb;vec3 base=diffuseColor.rgb*k.r*1.5,blanc=vec3(.82,.80,.76)*(.25+k.r);diffuseColor.rgb=mix(mix(blanc,base,smoothstep(.2,.6,k.g)),uAccent*(.25+k.r*.8),k.b);float g=nb(vR*46.);diffuseColor.rgb=mix(diffuseColor.rgb,uTerre*(.7+.5*nb(vR*190.)),clamp((uSale*1.5-vR.y*4.2+(g-.5)*1.1)*2.4,0.,1.)*step(.001,uSale)*.98);}'); };
        s.customProgramCacheKey = () => 'chaussure'; m.material = s;
      } else m.material = tissu(n === 'haut' ? look.tenue : n === 'short' ? look.short : n === 'gilet' ? look.gilet : look.chaussettes ?? '#e9e7e1', n, m);
    });
    for (const [h, f] of ajouts) h.add(f);
    this.fini = m => {
      const a = m.material as MeshStandardMaterial, avant = a.onBeforeCompile;
      a.onBeforeCompile = (s, q) => { avant.call(a, s, q); s.uniforms.uFondu = this.fondu; s.uniforms.uPres = this.pres; s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uFondu,uPres;${TRAME}\nvoid main() {`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(uFondu<.999&&trame()>=uFondu)discard;{float dO=length(vBrume);if(dO<2.1&&trame()>smoothstep(uPres*.48,uPres,dO))discard;}'); };
    };
    const mailles: { maille: Mesh; repos: Matrix4 }[] = [], tronc: typeof mailles = []; o.traverse(x => { const m = x as Mesh; if (!m.isMesh) return; if (['haut', 'short', 'peau'].includes(m.name) || (m.name === 'gilet' && m.visible)) tronc.push({ maille: m, repos: repos(m) }); if (['haut', 'short'].includes(m.name) || (m.name === 'gilet' && m.visible)) mailles.push({ maille: m, repos: repos(m) }); if (m.visible && m.castShadow) this.ombres.push(m); this.fini(m); });
    this.taille = joint('thigh_l').y; let co: Corps | null = null; const cle = (femme ? 'f' : 'm') + modele.id + (look.gilet ? 'g' : ''); this.corps = () => (co ??= CORPS.get(cle) ?? (() => { const c = Corps.lire(mailles); CORPS.set(cle, c); return c; })());
    if (look.casquette) { const T = TETES.get(cle) ?? sommet(o, repos); TETES.set(cle, T); bord.value.set(T.haut, T.z, 0); const q = casquette(T, look.accent); o.add(q); q.updateMatrixWorld(true); o.getObjectByName('head')!.attach(q); this.habiller(q); q.traverse(x => { if ((x as Mesh).isMesh && ombre) this.ombres.push(x as Mesh); }); }
    unSquelette(o); this.foulee = new Foulee(o); { let v = VOLUMES.get(cle); if (!v) VOLUMES.set(cle, (v = new Volume(tronc, joint))); this.foulee.volume = v; } if (femme) this.foulee.bec.set(0, -0.025, 0.099);
    if (look.dossard) this.equiper({ eau: 0, plein: 0, aliments: {}, batons: false, veste: false, montre: false, gilet: true, dossard: look.dossard }, true);
    // La foulée travaille dans le repère de `racine`.
    o.position.set(0, 0, 0);
  }
  placer(x: number, y: number, z: number, cap: number) { const r = this.foulee.racine; r.position.set(x, y, z); r.rotation.y = cap; }
  /** Ombre portée seulement pour ceux qui sont proches. */
  ombrer(oui: boolean) { if (this.ombres[0]?.castShadow !== oui) for (const m of this.ombres) m.castShadow = oui; }
  /** Pose sur lui ce qu'il emporte. À rappeler quand une flasque se vide ou qu'un gel disparaît. */
  equiper(e: Equipement, seulDossard = false) {
    const q = new Map<Object3D, Quaternion>(), b = this.modele.getObjectByName('pelvis')!, bp = b.position.clone(); this.modele.traverse(x => { if ((x as Bone).isBone) q.set(x, x.quaternion.clone()); });
    for (const x of this.porte) { x.removeFromParent(); x.traverse(y => (y as Mesh).geometry?.dispose()); } const r = this.racine.parent; r?.remove(this.racine); const R = this.foulee.racine, rp = R.position.clone(), rr = R.rotation.y; R.position.set(0, 0, 0); R.rotation.y = 0; this.foulee.repos();
    this.porte = seulDossard ? [] : equiper(R, this.corps(), { ...e, dossard: undefined }, this.taille); if (e.dossard) this.porte.push(...equiper(R, this.corps(), { ...e, eau: 0, plein: 0, aliments: {}, batons: false, veste: false, montre: false, gilet: true }, this.taille).filter(x => { const oui = !(x as Group).isGroup; if (!oui) x.removeFromParent(); return oui; }));
    this.accrocher(R); for (const x of this.porte) this.habiller(x); for (const [o, k] of q) o.quaternion.copy(k); b.position.copy(bp); R.position.copy(rp); R.rotation.y = rr; r?.add(this.racine); this.racine.updateMatrixWorld(true);
  }
  /** Un objet porté apparaît et disparaît avec le coureur. */
  /** Ce qui ballotte : la flasque et les gels dans leur poche, le bas du dossard. Chacun tourne un peu autour de son attache. */
  private ballants: { o: Object3D; p: Vector3; q: Quaternion; pivot: Vector3; axe: Vector3; cote: Vector3; fort: number }[] = [];
  private accrocher(R: Object3D) {
    R.updateMatrixWorld(true); this.ballants = []; const QP = new Quaternion(), QR = R.getWorldQuaternion(new Quaternion());
    for (const o of this.porte) {
      const id = o.userData.id as string | undefined, bib = !!o.userData.dossard; if (!o.parent || !(bib || id)) continue; const P = o.parent, inv = P.getWorldQuaternion(QP).clone().invert().multiply(QR), haut = bib ? P.worldToLocal(R.localToWorld(new Vector3(0, o.userData.dossard, o.userData.avant))) : o.position.clone();
      this.ballants.push({ o, p: o.position.clone(), q: o.quaternion.clone(), pivot: haut, axe: new Vector3(1, 0, 0).applyQuaternion(inv), cote: new Vector3(0, 0, 1).applyQuaternion(inv), fort: bib ? -1.1 : 1.5 });
    }
  }
  /** Pendant qu'il boit ou mange, tout se tient tranquille : la main vise une poche qui ne bouge pas. */ private libre = 1;
  private ballotter(libre = this.libre) {
    const b = { x: this.balance.value.x * libre, y: this.balance.value.y * libre }; for (const x of this.ballants) { const q = QA.setFromAxisAngle(x.axe, x.fort * Math.max(0, b.y + 0.35 * Math.abs(b.x))).multiply(QC.setFromAxisAngle(x.cote, x.fort > 0 ? 0.7 * b.x : 0)); x.o.quaternion.copy(q).multiply(x.q); x.o.position.copy(x.p).sub(x.pivot).applyQuaternion(q).add(x.pivot); }
  }
  private habiller(x: Object3D) { x.traverse(y => { const m = y as Mesh; if (!m.isMesh) return; m.frustumCulled = false; const s = m.material as MeshStandardMaterial, k = s.customProgramCacheKey(), a = s.onBeforeCompile; m.material = s.clone(); (m.material as MeshStandardMaterial).onBeforeCompile = a; this.fini(m); (m.material as MeshStandardMaterial).customProgramCacheKey = () => k + '-porte'; }); }
  /** Met un objet dans une main, ou l'enlève. Il est tenu pour de vrai : il suit la paume, les doigts se referment autour. */
  tenir(c: 'l' | 'r', quoi: string | null, niveau?: number) {
    this.objets[c]?.removeFromParent(); delete this.objets[c]; this.foulee.bras[c].poing = null; if (!quoi) return; const o = aliment(quoi, niveau), t = TENUES_MAIN[quoi]; this.habiller(o); if (t?.sorte === 'mordre' && t.fois) this.croquer(o); const h = this.foulee.racine.getObjectByName('hand_' + c)!, g = new Group(), r = (t?.r ?? 0.02) * this.foulee.echelle, k = this.foulee.creux(c, r); g.add(o); o.position.y = -(t?.y ?? 0.05); h.add(g);
    // L'axe de l'objet suit le pouce, sa face regarde vers l'extérieur de la main.
    g.position.copy(k.p); g.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(k.t, k.n).negate(), k.t, k.n.clone().negate())); g.scale.setScalar(this.foulee.echelle); this.objets[c] = g; this.foulee.bras[c].rayon = r; this.foulee.bras[c].poing = t?.poing ?? 0.9;
  }
  /** Tend une main vers un point (repère du coureur, en mètres). `null` : le bras reprend son balancement. `paume` : ce qu'elle regarde. */
  tendre(c: 'l' | 'r', but: Vector3 | null, o: { paume?: Vector3; axe?: Vector3; poing?: number } = {}) {
    const b = this.foulee.bras[c]; if (this.repas?.c === c) return; this.vers[c] = !!but; if (!but) return; const tient = !!this.objets[c]; if (b.poids < 0.02) b.but = but.clone(); else b.but.copy(but);
    b.axe = o.axe ?? (tient ? new Vector3(0, 1, 0) : null); b.paume = b.axe ? null : o.paume ?? null; b.coude = null; b.bout = 0; if (!tient) { b.rayon = 0; b.poing = o.poing ?? (o.paume ? 0.12 : null); }
  }
  private vers = { l: false, r: false }; /** Ce qu'il est en train de boire ou de manger. */ private repas: Repas | null = null; private tRepas = 0;
  get occupeBouche() { return !!this.repas; }
  /** Va chercher l'objet, le porte à la bouche, le range. `T` : secondes depuis le début, sur `D`. */
  consommer(c: 'l' | 'r', quoi: string, T: number, D: number, surLevres: (quoi: Bruit) => void) {
    if (!this.repas || this.repas.quoi !== quoi || this.repas.c !== c || T < this.tRepas - 0.2) {
      this.finirRepas(); this.ballotter(0); const x = c === 'l' ? 1 : -1, l = this.porte.filter(o => o.userData.id === quoi), R = this.foulee.racine, p = (o: Object3D) => R.worldToLocal(o.getWorldPosition(new Vector3())), range = l.sort((a, b) => p(b).x * x - p(a).x * x)[0], poche = !range && ['gourde', 'gel', 'compote', 'barre'].includes(quoi), t = TENUES_MAIN[quoi], e = this.foulee.echelle;
      let bas: boolean | null = null, dos: boolean | null = null; const place = (): Place | null => {
        if (range) { const u = new Vector3(0, 1, 0).applyQuaternion(range.getWorldQuaternion(new Quaternion())).applyQuaternion(R.getWorldQuaternion(new Quaternion()).invert()), q = p(range).addScaledVector(u, t.y * e); dos ??= q.z < 0; bas ??= q.y < this.foulee.epaule(c).y - 0.38 * e; return { c: q, u: bas ? new Vector3(-0.15 * x, dos ? 0.45 : 0.7, 0.75).normalize() : u, dos }; }
        return poche ? { c: this.foulee.poitrine(new Vector3(0.12 * x, -0.13, 0.13)), u: new Vector3(0, 1, 0), dos: false } : null;
      };
      this.repas = new Repas(c, quoi, D, place, surLevres, this.batons); this.range = range ?? null; this.foulee.avantBras = () => { if (this.repas) this.repas.poser(this.foulee, this.tRepas); };
    }
    this.tRepas = T; const r = this.repas, dedans = r.enMain; if (dedans !== !!this.objets[c]) { this.tenir(c, dedans ? quoi : null, this.range?.userData.niveau); if (this.range) this.range.visible = !dedans; } const g = this.objets[c]; if (g && this.range && dedans) { // Il quitte sa poche et y revient en glissant dans la main, sans changer d'angle d'un coup.
      const h = g.parent!; h.updateWorldMatrix(true, false); this.range.updateWorldMatrix(true, false); const k = r.loge(T), y = TENUES_MAIN[quoi].y, m = h.matrixWorld.clone().invert().multiply(this.range.matrixWorld).multiply(new Matrix4().makeTranslation(0, y, 0)), p = new Vector3(), q = new Quaternion(), s = new Vector3(), d = (g.userData.repos ??= { p: g.position.clone(), q: g.quaternion.clone() }) as { p: Vector3; q: Quaternion }; m.decompose(p, q, s); g.position.copy(d.p).lerp(p, k); g.quaternion.copy(d.q).slerp(q, k); }
    this.morsure.value = r.reste > 0.99 ? 9 : r.bout(); if (this.mordu || r.bouche) { this.mordu = r.bouche; this.ouvrir(); }
  }
  /** Écart, en mètres, entre le bout de l'objet et les lèvres tant qu'il devrait les toucher ; sinon `null`. */
  boutAuxLevres(): number | null {
    const r = this.repas, g = r && this.objets[r.c]; if (!r || !g || r.aux < 0.995 || r.loge(this.tRepas) > 0) return null; const q = TENUES_MAIN[r.quoi], R = this.foulee.racine, L = this.foulee.levres(); R.updateMatrixWorld(true);
    const haut = r.bout(q), P = (y: number, x = 0) => R.worldToLocal(g.localToWorld(new Vector3(x, y - q.y, 0))), a = P(haut), u = a.clone().sub(P(haut - 0.05)).normalize(), v = L.p.clone().sub(a), l = v.dot(u); return Math.max(0, Math.hypot(v.addScaledVector(u, -l).length() - q.bec[1], Math.max(0, l, -l - 0.02)));
  }
  private range: Object3D | null = null; private morsure = { value: 9 };
  /** Ce qu'on a mangé n'est plus là : le bord est entamé, avec la trace des dents. */
  private croquer(o: Object3D) {
    const M = this.morsure; o.updateMatrixWorld(true); const inv = o.matrixWorld.clone().invert();
    o.traverse(y => { const m = y as Mesh; if (!m.isMesh) return; const s = m.material as MeshStandardMaterial, a = s.onBeforeCompile, k = s.customProgramCacheKey(), O = { value: inv.clone().multiply(m.matrixWorld) }; s.side = DoubleSide;
      s.onBeforeCompile = (q, r) => { a.call(s, q, r); q.uniforms.uMorsure = M; q.uniforms.uObjet = O; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uObjet;varying vec3 vObjet;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjet=(uObjet*vec4(position,1.)).xyz;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uMorsure;varying vec3 vObjet;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vObjet.y>uMorsure-.008*abs(sin(vObjet.x*210.+1.))-.9*vObjet.x*vObjet.x)discard;'); };
      s.customProgramCacheKey = () => k + '-croque'; });
  }
  finirRepas() { const r = this.repas; if (!r) return; this.repas = null; this.foulee.avantBras = null; this.foulee.leve = 0; this.mordu = 0; this.ouvrir(); if (this.objets[r.c]) this.tenir(r.c, null); if (this.range) this.range.visible = true; this.range = null; this.vers.l = this.vers.r = false; }
  private brasse(dt: number) { for (const c of ['l', 'r'] as const) { const b = this.foulee.bras[c]; if (this.repas?.c === c) continue; b.poids = Math.min(1, Math.max(0, b.poids + (this.vers[c] ? 2.6 : -2.4) * dt)); } }
  /** Bâtons en main dans la montée. */
  sortirBatons(oui: boolean) { if (oui === !!this.batons) return; if (this.batons) { this.batons.ranger(); this.batons = null; return; } this.batons = new Batons(this.foulee, x => this.habiller(x), () => { const r = this.repas; if (r) return { c: r.c, part: r.passage, lache: r.lache }; const c = this.vers.l || this.objets.l ? 'l' : this.vers.r || this.objets.r ? 'r' : null; return c && { c, part: 0, lache: true }; }); }
  /** Reprend le geste du début, même si c'est encore le même. */
  refaire() { this.tMode = 0; }
  /** Joue un geste. Rend vrai quand il est fini. `a` : l'allure, pour ceux qui se font en avançant. */
  gester(nom: Geste, dt: number, duree = DUREES[nom] ?? 1e9, a?: Allure): boolean {
    const allure = ALLURES[nom]; if (allure) { if (this.mode !== nom) this.tMode = 0; this.tMode += dt; this.batons?.cacher(true); this.geste(nom, dt, () => this.foulee.avancer(dt, { course: 0, vitesse: 1, pente: 0, fatigue: 0.4, mains: 0, ...a, style: allure })); this.balance.value.set(0, -0.03); return false; }
    this.batons?.cacher(true); if (this.mode !== nom) this.tMode = 0; this.tMode += dt; const t = this.tMode, u = Math.min(1, t / duree); this.brasse(dt); this.geste(nom, dt, () => this.jouer(nom, t, u, dt)); this.balance.value.set(0, -0.03); return u >= 1;
  }
  private jouer(nom: Geste, t: number, u: number, dt: number) { const j = JOUES[nom], f = this.foulee; if (j) f.jouer(j.prise, j.t ? j.t(t, u) : instant(j.prise, t), dt, j.jeu?.(t, u)); else f.posture(POSES[nom]!(t, u), dt, nom === 'patin' ? lirePrise('equilibre', instant('equilibre', t)) : undefined); }
  /** Encore à terre ou en train de se relever : il ne peut pas partir. */
  get occupe() { return !!this.releve; }
  /** Change de geste sans à-coup. S'il était à genoux ou assis, il se relève d'abord. */
  private geste(nom: string, dt: number, poser: () => void) {
    const h = nom === 'court' ? null : MINES_GESTE[nom]; this.visage.maj(dt, h ? h[0] : nom === 'court' ? this.effort[0] : 0.25 * this.effort[0], h ? h[1] : this.effort[1], h?.[2] ?? 0);
    if (this.mode && this.mode !== nom) {
      const j = JOUES[this.mode as Geste], bas = nom in JOUES && JOUES[nom as Geste]!.entree; if (j?.entree && !bas) { const t = Math.min(j.entree, this.tAvant); if (t > 0.35) this.releve = { prise: j.prise, t, nom: this.mode as Geste }; } this.foulee.transition(this.releve ? 0.25 : nom === 'sauter' || nom === 'chuter' || nom === 'bond' ? 0.2 : LENT.has(nom) || LENT.has(this.mode) ? 0.85 : 0.42);
    }
    this.mode = nom; this.tAvant = this.tMode; const r = this.releve; if (!r) { poser(); return; }
    r.t -= dt * 1.45; if (r.t > 0.25) { this.tMode = 0; this.foulee.jouer(r.prise, r.t, dt); return; } this.releve = null; this.tMode = dt; this.foulee.transition(0.38); poser();
  }
  private tAvant = 0;
  avancer(dt: number, a: Allure) {
    this.effort[0] = Math.max(0, Math.min(1, 0.55 * a.fatigue + 2.2 * Math.max(0, a.pente) + 0.16 * (a.vitesse - 2.6))); this.effort[1] = a.fatigue; this.sueur.value = Math.min(1, a.fatigue * 1.2); { const T = this.traces.value, q = 1 - Math.exp(-0.25 * dt); T.x += (Math.min(1, 0.15 + 0.6 * this.effort[0] + 0.5 * a.fatigue) - T.x) * q; T.z += (this.sueur.value - T.z) * q; } const f = this.foulee; this.brasse(dt); this.batons?.preparer(dt, a); this.geste('court', dt, () => f.avancer(dt, a)); this.batons?.suivre();
    const w = f.phase * Math.PI * 2, k = 0.35 + 0.65 * a.course; this.balance.value.set(0.075 * k * Math.sin(w - 0.9), 0.035 * k * Math.sin(2 * w - 1.2)); this.libre += ((this.repas ? 0 : 1) - this.libre) * (1 - Math.exp(-(this.repas ? 30 : 5) * dt)); this.ballotter();
  }
  debout(dt: number, joie: number, regard: number) { this.brasse(dt); this.batons?.preparer(dt, null); this.geste(joie > 0.7 && this.foulee.fete ? 'joie' : joie > 0.3 ? 'bravo' : 'debout', dt, () => this.foulee.debout(dt, joie, regard)); this.balance.value.set(0, -0.045); this.batons?.suivre(); }
  /** Plié en deux, mains sur les cuisses. */
  plie(dt: number) { this.tMode += dt; this.geste('plie', dt, () => this.jouer('souffler', this.tMode, 0, dt)); this.balance.value.set(0, 0); }
}

/** Le visage de certains gestes : effort, fatigue, sourire. */
const MINES_GESTE: Record<string, [number, number, number?]> = { joie: [0.1, 0.2, 1], bravo: [0, 0, 0.8], sauter: [0.5, 0.2, 0.4], chuter: [1, 0.4], souffler: [0.8, 0.8], plie: [0.8, 0.8], etirer: [0.7, 0.5], danser: [0, 0, 1], danse: [0, 0, 1], assis: [0.1, 0.6] };
/** S'asseoir et se relever prend du temps. */
const LENT = new Set(['assis', 'caillou', 'grelotte', 'luge']);
const CORPS = new Map<string, Corps>(), VOLUMES = new Map<string, Volume>();
type Tete = { haut: number; large: number; long: number; z: number }; const TETES = new Map<string, Tete>();
/** Mesure le crâne sous la casquette : hauteur, demi-largeur, demi-longueur, milieu. */
function sommet(o: Object3D, repos: (m: Mesh) => Matrix4): Tete {
  let haut = 0; const v = new Vector3(), lire = (nom: string, f: () => void) => o.traverse(x => { const m = x as Mesh; if (m.name !== nom) return; const k = repos(m), a = m.geometry.getAttribute('position'); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(k); f(); } });
  // Les corps légers n'ont pas la casquette d'origine : on mesure le crâne lui-même, cheveux compris.
  lire('casquette', () => { haut = Math.max(haut, v.y - 0.013); }); if (!haut) { lire('peau', () => { haut = Math.max(haut, v.y + 0.008); }); let large = 0.05, z0 = 1, z1 = -1; lire('peau', () => { if (v.y < haut - 0.075 || v.y > haut - 0.02) return; large = Math.max(large, Math.abs(v.x)); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }); return { haut, large: large + 0.012, long: (z1 - z0) / 2 + 0.014, z: (z0 + z1) / 2 }; }
  let large = 0.05, z0 = 1, z1 = -1; lire('casquette', () => { if (v.y < haut - 0.045 || v.y > haut - 0.01) return; large = Math.max(large, Math.abs(v.x)); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); });
  return { haut, large: large - 0.002, long: (z1 - z0) / 2 + 0.004, z: (z0 + z1) / 2 + 0.002 };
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
