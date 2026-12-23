import { BackSide, Color, Mesh, RepeatWrapping, LinearFilter, OrthographicCamera, PlaneGeometry, Scene, ShaderChunk, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderTarget, type WebGLRenderer } from 'three';

export interface Ambiance { nom: string; hauteur: number; azimut: number; soleil: string; force: number; zenith: string; horizon: string; lueur: string; nuage: string; ombreNuage: string; couvert: number; ciel: number; brume: number; exposition: number; etoiles: number; frontale: boolean }
export const AMBIANCES: Record<string, Ambiance> = {
  aube: { nom: 'Aube', hauteur: 9, azimut: 38, soleil: '#ffb27a', force: 3.4, zenith: '#3f6aa6', horizon: '#efcdb6', lueur: '#ffbe8a', nuage: '#ffe3d0', ombreNuage: '#a79cb8', couvert: 0.50, ciel: 1.15, brume: 1.25, exposition: 1.35, etoiles: 0.08, frontale: false },
  jour: { nom: 'Plein jour', hauteur: 44, azimut: 128, soleil: '#fff1d6', force: 4.6, zenith: '#2f6fc0', horizon: '#bcd9ea', lueur: '#fff3d8', nuage: '#ffffff', ombreNuage: '#9fb2c8', couvert: 0.505, ciel: 0.85, brume: 0.75, exposition: 0.9, etoiles: 0, frontale: false },
  soir: { nom: 'Fin de journée', hauteur: 23, azimut: 78, soleil: '#ffcf95', force: 6, zenith: '#3d7cc4', horizon: '#efdcc0', lueur: '#ffc27a', nuage: '#fff0dc', ombreNuage: '#a39bb0', couvert: 0.485, ciel: 1.15, brume: 1.0, exposition: 1.05, etoiles: 0, frontale: false },
  matin: { nom: 'Matin', hauteur: 27, azimut: 62, soleil: '#ffdcae', force: 5.8, zenith: '#3a7ac6', horizon: '#e6dfd0', lueur: '#ffd79a', nuage: '#fff6e8', ombreNuage: '#a3a5ba', couvert: 0.49, ciel: 1.1, brume: 1.0, exposition: 1.02, etoiles: 0, frontale: false },
  frais: { nom: 'Matin frais', hauteur: 21, azimut: 58, soleil: '#ffd6b0', force: 4.6, zenith: '#4a80b8', horizon: '#dfe0e0', lueur: '#ffe0bd', nuage: '#f6f1ea', ombreNuage: '#98a2b4', couvert: 0.44, ciel: 1.25, brume: 2.1, exposition: 1.08, etoiles: 0, frontale: false },
  pluie: { nom: 'Pluie', hauteur: 48, azimut: 70, soleil: '#dfe6ec', force: 1.5, zenith: '#67798a', horizon: '#a9b4ba', lueur: '#c6ced2', nuage: '#aab4bc', ombreNuage: '#66727e', couvert: 0.22, ciel: 1.7, brume: 4.2, exposition: 1.1, etoiles: 0, frontale: false },
  nuit: { nom: 'Nuit à la frontale', hauteur: 32, azimut: -40, soleil: '#8fb0e6', force: 1.5, zenith: '#122347', horizon: '#3b5a88', lueur: '#6f93c8', nuage: '#5b7299', ombreNuage: '#25365a', couvert: 0.54, ciel: 1.7, brume: 1.2, exposition: 1.5, etoiles: 1, frontale: true },
};
/** Partagé par le ciel, la brume et les montagnes : tout se fond dans la même couleur d'horizon. */
export const airs = { uZenith: { value: new Color() }, uHorizon: { value: new Color() }, uLueur: { value: new Color() }, uSoleil: { value: new Vector3(0, 1, 0) }, uBrume: { value: 1 }, uBas: { value: 0 }, uTemps: { value: 0 }, uVent: { value: 1 }, uPluie: { value: 0 }, /** Du regard au coureur : ce qui se met entre les deux s'efface. */ uCible: { value: new Vector3() } };
const DECL = `uniform vec3 uZenith,uHorizon,uLueur,uSoleil;uniform float uBrume,uBas;`;
export const GLSL_CIEL = `
vec3 couleurCiel(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHorizon,uZenith,1.-exp(-h*3.6));float s=max(dot(d,uSoleil),0.);
 c=mix(c,uLueur,clamp(pow(s,5.)*.42*exp(-h*2.2)+pow(s,48.)*.35,0.,1.));return c;}`;
// La brume du jeu remplace celle de Three.js dans tous les matériaux : distance, altitude, et lueur du côté du soleil.
ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vBrume;\n#endif`;
ShaderChunk.fog_vertex = `#ifdef USE_FOG\nvBrume=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif`;
ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vBrume;${DECL}${GLSL_CIEL}\n#endif`;
ShaderChunk.fog_fragment = `#ifdef USE_FOG\n{float d=length(vBrume);vec3 v=vBrume/max(d,1e-3);float y=cameraPosition.y+vBrume.y;
 float k=1.-exp(-uBrume*(min(d,700.)*.00030+max(0.,d-700.)*.00011));k=max(k,(1.-smoothstep(uBas-90.,uBas+170.,y))*(1.-exp(-d*.0016))*.9);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,couleurCiel(normalize(vec3(v.x,max(v.y,.015),v.z))),clamp(k,0.,1.));}\n#endif`;
/** À appeler dans onBeforeCompile de chaque matériau éclairé. */
export function avecBrume(s: { uniforms: Record<string, unknown> }) { Object.assign(s.uniforms, airs); }

const BRUIT = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 m=vec2(w,1e4);return mix(mix(h(mod(i,m)),h(mod(i+vec2(1,0),m)),f.x),mix(h(mod(i+vec2(0,1),m)),h(mod(i+vec2(1,1),m)),f.x),f.y);}
float f(vec2 p,float w){float s=0.,a=.5;for(int i=0;i<7;i++){s+=a*n(p,w);p=p*2.+vec2(0.,11.3);w*=2.;a*=.5;}return s;}`;
export class Ciel {
  readonly reflet = { value: new Color(0.3, 0.33, 0.22) }; readonly dome: Mesh; readonly nuages: WebGLRenderTarget; private mat: ShaderMaterial; private peintre: ShaderMaterial;
  constructor() {
    this.nuages = new WebGLRenderTarget(2048, 512, { minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, depthBuffer: false });
    // Les nuages sont peints une seule fois dans une texture, puis dérivent lentement : presque gratuit à afficher.
    this.peintre = new ShaderMaterial({
      uniforms: { uCouvert: { value: 0.5 }, uS: { value: new Vector3() } }, depthTest: false,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 v;uniform float uCouvert;uniform vec3 uS;${BRUIT}
      // Nuages posés sur un plafond : gros au-dessus de nous, tassés vers l'horizon.
      vec3 dirDe(vec2 q){float a=(q.x-.5)*6.28318,e=q.y*1.5708;return vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e));}
      float dens(vec3 d){vec2 p=d.xz/(d.y+.16)*1.55+vec2(3.7,8.1);float w=f(p*.55,1e4);p+=w*.55;float b=f(p*1.15,1e4),c=f(p*3.4+7.,1e4);float forme=b*.80+c*.24+w*.10;
        return smoothstep(uCouvert+.055,uCouvert+.20,forme);}
      void main(){vec3 d=dirDe(v);float a=dens(d);vec3 l=normalize(uS+vec3(0.,.25,0.));float o=0.;for(int i=1;i<6;i++)o+=dens(normalize(d+(l-d*dot(l,d))*float(i)*.022));
        float lum=exp(-o*.42)*(.72+.28*(1.-a))+.10*(1.-a);gl_FragColor=vec4(clamp(lum,0.,1.),a,0.,1.);}`,
    });
    this.mat = new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false,
      uniforms: { ...airs, uN: { value: this.nuages.texture }, uClair: { value: new Color() }, uSombre: { value: new Color() }, uDisque: { value: new Color() }, /** Ce que le sol renvoie de lumière vers le haut : herbe, calcaire, neige. */ uReflet: this.reflet, uEtoiles: { value: 0 } },
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;${DECL}uniform float uTemps,uEtoiles;uniform sampler2D uN;uniform vec3 uClair,uSombre,uDisque,uReflet;${GLSL_CIEL}
      float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      void main(){vec3 v=normalize(d);vec3 c=couleurCiel(v);
       if(uEtoiles>0.){vec3 g=v*190.;vec3 i=floor(g);float e=h3(i);float p=smoothstep(.45,.0,length(fract(g)-.5))*step(.9965,e);c+=p*uEtoiles*(.4+.9*fract(e*977.))*smoothstep(.02,.25,v.y);}
       float s=max(dot(v,uSoleil),0.);c+=uDisque*(smoothstep(.99988,.99995,s)*8.+pow(s,2500.)*.9+pow(s,220.)*.12);
       vec2 q=vec2(atan(v.x,v.z)/6.28318+.5+uTemps*.00035,asin(clamp(v.y,0.,1.))/1.5708);
       vec4 n=textureLod(uN,q,0.);vec3 nu=mix(uSombre,uClair,n.r)+uDisque*pow(s,14.)*.22*(1.-n.g*.6);nu=mix(nu,uHorizon,(1.-smoothstep(0.,.20,v.y))*.7);
       c=mix(c,nu,n.g*.92*smoothstep(0.004,.06,v.y));if(v.y<-.02)c=mix(uHorizon*uReflet,c,exp(v.y*9.));gl_FragColor=vec4(c,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }`,
    });
    this.dome = new Mesh(new SphereGeometry(1, 48, 24), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = 10;
  }
  regler(a: Ambiance, r: WebGLRenderer): Vector3 {
    const e = (a.hauteur * Math.PI) / 180, z = (a.azimut * Math.PI) / 180, s = airs.uSoleil.value.set(Math.sin(z) * Math.cos(e), Math.sin(e), Math.cos(z) * Math.cos(e));
    airs.uZenith.value.set(a.zenith); airs.uHorizon.value.set(a.horizon); airs.uLueur.value.set(a.lueur); airs.uBrume.value = a.brume;
    this.mat.uniforms.uClair.value.set(a.nuage); this.mat.uniforms.uSombre.value.set(a.ombreNuage); this.mat.uniforms.uDisque.value.set(a.soleil).multiplyScalar(a.frontale ? 0.5 : 1); this.mat.uniforms.uEtoiles.value = a.etoiles;
    this.peintre.uniforms.uCouvert.value = a.couvert; this.peintre.uniforms.uS.value.copy(s);
    const sc = new Scene(); sc.add(new Mesh(new PlaneGeometry(2, 2), this.peintre)); const av = r.getRenderTarget(); r.setRenderTarget(this.nuages); r.render(sc, new OrthographicCamera(-1, 1, 1, -1, 0, 1)); r.setRenderTarget(av);
    return s;
  }
}

// Les ombres s'estompent au bord de la zone calculée au lieu de s'arrêter net.
ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replace('return mix( 1.0, shadow, shadowIntensity );', 'vec2 bo=abs(shadowCoord.xy*2.-1.);return mix(1.0,shadow,shadowIntensity*(1.-smoothstep(.72,.98,max(bo.x,bo.y))));');
