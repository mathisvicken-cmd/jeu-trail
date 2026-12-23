import type { Dessin } from './style';
import { DepthTexture, HalfFloatType, LinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, RGFormat, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector4, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer } from 'three';

/**
 * Le développement de l'image. La scène est dessinée en pleine dynamique, puis on assombrit les creux où la lumière du ciel
 * n'entre pas (sous une semelle, au pied d'une pierre, entre deux branches), et on étalonne comme un film.
 */
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const PROFONDEUR = `uniform sampler2D uZ;uniform vec4 uCam;float loin(vec2 u){float d=texture2D(uZ,u).r;return uCam.x*uCam.y/(uCam.y-(uCam.y-uCam.x)*d);}vec3 lieu(vec2 u,float z){return vec3((u*2.-1.)*uCam.zw*z,-z);}`;
const PORTEE = 75;
export class Finition {
  /** Faux : on garde l'étalonnage, sans chercher les creux (carte graphique trop lente). */ creux = true;
  private image: WebGLRenderTarget; private ao: WebGLRenderTarget; private flou: WebGLRenderTarget; private quad = new Mesh(new PlaneGeometry(2, 2)); private scene = new Scene(); private oeil = new OrthographicCamera(-1, 1, 1, -1, 0, 1); private cam = { value: new Vector4() }; private pas = { value: new Vector2() }; private chercher: ShaderMaterial; private lisser: ShaderMaterial; private tirer: ShaderMaterial; private t = new Vector2(); /** Pixels de l'écran par pixel de dessin : le trait garde la même épaisseur partout. */ private dense = { value: 1 };
  private peinte: WebGLRenderTarget | null = null; private peindre: ShaderMaterial | null = null;
  constructor(private r: WebGLRenderer, dessin: Dessin | null = null) {
    const demi = () => new WebGLRenderTarget(2, 2, { type: HalfFloatType, format: RGFormat, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter }); this.ao = demi(); this.flou = demi();
    this.image = new WebGLRenderTarget(2, 2, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter, depthTexture: new DepthTexture(2, 2, UnsignedIntType) }); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const plat = { depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VS }, uZ = { value: this.image.depthTexture };
    const D = dessin, uI = { value: this.image.texture };
    // Matières peintes : chaque pixel prend la couleur du coin le plus uni autour de lui. Les bords restent nets, le grain disparaît. Le pinceau grossit avec la distance.
    if (D) { this.peinte = new WebGLRenderTarget(2, 2, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }); uI.value = this.peinte.texture; this.peindre = new ShaderMaterial({ ...plat, uniforms: { uZ, uCam: this.cam, uPas: this.pas, uI: { value: this.image.texture }, uDense: this.dense }, fragmentShader: `varying vec2 v;uniform sampler2D uI;uniform vec2 uPas;uniform float uDense;${PROFONDEUR}
      void main(){float z=loin(v);vec2 e=uPas*.5*uDense*mix(${D.pinceau[0].toFixed(2)},${D.pinceau[1].toFixed(2)},smoothstep(4.,45.,z))/3.;vec3 s=vec3(0.);float w=0.;
       for(int k=0;k<6;k++){float a=float(k)*1.0472+.3;vec2 d=vec2(cos(a),sin(a)),n=vec2(-d.y,d.x);vec3 m=vec3(0.),q=vec3(0.);float t=0.;
        for(int i=0;i<4;i++)for(int j=-1;j<2;j++){float r=float(i);vec3 c=texture2D(uI,v+(d*r+n*float(j)*r*.55)*e).rgb;c=c/(1.+max(c.r,max(c.g,c.b)));m+=c;q+=c*c;t+=1.;}
        m/=t;q=abs(q/t-m*m);float p=1./(1e-5+pow(q.r+q.g+q.b,1.6)*4e3);s+=m*p;w+=p;}
       s/=w;gl_FragColor=vec4(s/max(1e-3,1.-max(s.r,max(s.g,s.b))),1.);}` }); }
    // Deux échelles à la fois : le contact (40 cm) et le volume (2 m).
    this.chercher = new ShaderMaterial({ ...plat, uniforms: { uZ, uCam: this.cam, uPas: this.pas }, fragmentShader: `varying vec2 v;uniform vec2 uPas;${PROFONDEUR}
      // On lit toujours au centre d'un pixel : sinon un sol rasant se croit bosselé.
      vec2 cale(vec2 u){return (floor(u/(uPas*.5))+.5)*uPas*.5;}
      void main(){vec2 v0=cale(v);float z=loin(v0);if(z>${PORTEE}.){gl_FragColor=vec4(1.,z,0.,1.);return;}vec3 p=lieu(v0,z);
       vec2 e=uPas*.5;float zg=loin(v0-vec2(e.x,0.)),zd=loin(v0+vec2(e.x,0.)),zb=loin(v0-vec2(0.,e.y)),zh=loin(v0+vec2(0.,e.y));
       vec3 dx=abs(zd-z)<abs(z-zg)?lieu(v0+vec2(e.x,0.),zd)-p:p-lieu(v0-vec2(e.x,0.),zg),dy=abs(zh-z)<abs(z-zb)?lieu(v0+vec2(0.,e.y),zh)-p:p-lieu(v0-vec2(0.,e.y),zb);vec3 n=normalize(cross(dx,dy));
       vec2 g=mod(floor(gl_FragCoord.xy),4.);float a0=(g.x*4.+mod(g.y*5.+g.x*2.,4.))/16.*6.28318;vec2 s=vec2(0.);
       for(int i=0;i<16;i++){bool k=i>=8;float R=k?2.:.4,q=(mod(float(i),8.)+.5)/8.,a=a0+float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*q*min(R/(uCam.zw*2.*z),vec2(.16)*vec2(uCam.w/uCam.z,1.));vec2 u=cale(v0+o);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;
        vec3 d=lieu(u,loin(u))-p;float dd=dot(d,d),f=max(0.,1.-dd/(R*R));float c=f*f*max(0.,dot(d,n)-.004-.0012*z)/(sqrt(dd)+.02);if(k)s.y+=c;else s.x+=c;}
       float o=clamp(1.-s.x*.55,.1,1.)*clamp(1.-s.y*.42,.15,1.);gl_FragColor=vec4(mix(o,1.,smoothstep(${(PORTEE * 0.45).toFixed(1)},${PORTEE}.,z)),z,0.,1.);}` });
    this.lisser = new ShaderMaterial({ ...plat, uniforms: { uA: { value: this.ao.texture }, uPas: this.pas }, fragmentShader: `varying vec2 v;uniform sampler2D uA;uniform vec2 uPas;
      void main(){vec2 c=texture2D(uA,v).rg;float s=0.,w=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 q=texture2D(uA,v+(vec2(float(i),float(j))+.5)*uPas+uPas*.01).rg;float k=1./(1e-3+abs(q.g-c.g)/(.012*c.g+.03));k=min(k,1.);s+=q.r*k;w+=k;}gl_FragColor=vec4(w>0.?s/w:c.r,c.g,0.,1.);}` });
    this.tirer = new ShaderMaterial({ ...plat, toneMapped: true, uniforms: { uZ, uCam: this.cam, uPas: this.pas, uI, uA: { value: this.flou.texture }, uK: { value: 1 }, uDense: this.dense }, fragmentShader: `varying vec2 v;uniform sampler2D uI,uA;uniform vec2 uPas;uniform float uK,uDense;${PROFONDEUR}
      void main(){vec4 c=texture2D(uI,v);
       if(uK>0.){float z=loin(v);vec2 q=v/uPas-.5,b=floor(q),f=q-b;float s=0.,w=0.;for(int i=0;i<4;i++){vec2 o=vec2(mod(float(i),2.),floor(float(i)*.5)),l=mix(1.-f,f,o);vec2 a=texture2D(uA,(b+o+.5)*uPas).rg;float k=(l.x*l.y+.02)/(.02+abs(a.g-z)/(.02*z+.02));s+=a.r*k;w+=k;}
        float o=mix(1.,s/w,uK),m=max(c.r,max(c.g,c.b));
        // Dans un creux, la lumière qui reste a rebondi sur la matière : sa couleur se renforce au lieu de virer au gris.
        vec3 t=c.rgb/max(m,1e-4);c.rgb*=pow(vec3(o),1.+.45*(1.-t));}
${D ? `
       // Le contour : là où une forme passe devant une autre. Il prend la couleur de l'objet, en plus sombre, et s'efface au loin.
       {float zc=loin(v),i0=1./zc;vec2 e=uPas*.5*uDense*${D.large.toFixed(2)};float a=1./loin(v+vec2(e.x,0.)),b=1./loin(v-vec2(e.x,0.)),g=1./loin(v+vec2(0.,e.y)),h=1./loin(v-vec2(0.,e.y));float l=max(2.*i0-a-b,2.*i0-g-h)/i0;
        float t=smoothstep(.045,.16,l)*(1.-smoothstep(14.,70.,zc))*${D.trait.toFixed(2)};c.rgb*=mix(vec3(1.),vec3(.16,.15,.2),t);}
       // Une ombre de film dessiné reste lisible : on y remonte la lumière sans toucher aux clairs.
       {float l0=dot(c.rgb,vec3(.2126,.7152,.0722));c.rgb*=1.+.75*exp(-l0*9.);}` : ''}
       gl_FragColor=vec4(c.rgb,1.);
       #include <tonemapping_fragment>
       // Étalonnage : noirs plus denses, ombres à peine froides, hautes lumières chaudes, bords de l'image un rien plus sombres.
       vec3 g=gl_FragColor.rgb;float l=dot(g,vec3(.2126,.7152,.0722));g=mix(g,g*g*(3.-2.*g),.16*smoothstep(0.,.3,l)+.0);g*=mix(${D ? D.ombre : 'vec3(.965,.99,1.045)'},${D ? D.clair : 'vec3(1.02,1.,.975)'},smoothstep(.02,.45,l));g=max(vec3(0.),mix(vec3(l),g,${D ? D.couleur.toFixed(2) : '1.07'}));${D ? `g+=${D.leve}*vec3(.55,.75,1.15)*(1.-smoothstep(0.,.3,l));` : ''}vec2 k=(v-.5)*vec2(1.,.9);g*=1.-${D ? D.vignette.toFixed(2) : '.34'}*dot(k,k);gl_FragColor.rgb=g;
       #include <colorspace_fragment>
       gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}` });
  }
  rendre(scene: Scene, camera: PerspectiveCamera): void {
    const { r, t } = this; r.getDrawingBufferSize(t); if (this.image.width !== t.x || this.image.height !== t.y) { this.image.setSize(t.x, t.y); const w = Math.ceil(t.x / 2), h = Math.ceil(t.y / 2); this.ao.setSize(w, h); this.flou.setSize(w, h); this.pas.value.set(1 / w, 1 / h); this.peinte?.setSize(t.x, t.y); }
    this.dense.value = t.y / 900;
    const y = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom; this.cam.value.set(camera.near, camera.far, y * camera.aspect, y); r.setRenderTarget(this.image); r.render(scene, camera); const o = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    const passe = (m: ShaderMaterial, ou: WebGLRenderTarget | null) => { this.quad.material = m; r.setRenderTarget(ou); r.render(this.scene, this.oeil); }; if (this.creux) { passe(this.chercher, this.ao); passe(this.lisser, this.flou); } this.tirer.uniforms.uK.value = this.creux ? 1 : 0; if (this.peindre) passe(this.peindre, this.peinte); passe(this.tirer, null); r.shadowMap.autoUpdate = o;
  }
  liberer(): void { for (const x of [this.image, this.ao, this.flou, this.chercher, this.lisser, this.tirer, this.quad.geometry, this.peinte, this.peindre]) x?.dispose(); this.image.depthTexture?.dispose(); }
}
