/**
 * Ce qui distingue deux personnes, et ce que la course laisse sur elles. Tout se fait dans le nuanceur de la peau :
 * un seul modèle, mais un nez, une mâchoire, un visage plus long ou plus rond, une barbe, des taches de rousseur ;
 * puis les joues qui rougissent, la peau qui luit, la boue qui monte sur les mollets, un genou écorché.
 */
/** Nez, mâchoire, longueur, joues : de -1 à 1. */
export type Traits = [nez: number, machoire: number, long: number, joues: number];
export interface Figure { traits: Traits; /** Barbe, de 0 à 1. */ barbe?: number; taches?: number }
/** Les visages qu'on peut choisir à la création. */
export const FIGURES: Record<string, Figure> = {
  net: { traits: [0, 0, 0, 0] }, anguleux: { traits: [0.7, 0.9, 0.35, -0.8] }, rond: { traits: [-0.5, 0.25, -0.8, 1] }, long: { traits: [0.9, -0.7, 1, -0.3] }, taches: { traits: [-0.6, -0.5, -0.2, 0.3], taches: 1 },
};
/** Saleté partagée par tous ceux qui courent : quantité, et couleur de ce sol-là. */
export const salete = { value: 0 };
export const TERRE: Record<string, string> = { melezes: '#4b3626', calanques: '#b39a78', volcan: '#2a2424', blanche: '#6f6a66' };
/** À glisser dans le nuanceur de la peau. `uVisage` : lèvres (m) et taille d'une unité ; le repère du visage va des lèvres vers le haut et l'avant. */
export const TRAITS = {
  tete: 'uniform vec4 uVisage,uTraits;varying vec3 vFace,vPos;',
  corps: `{vec3 a=(uRepos*vec4(position,1.)).xyz;vPos=a;vec3 q=(a-uVisage.xyz)/uVisage.w;vFace=q;
    if(q.y>-.4&&q.y<.5&&abs(q.x)<.4){float av=smoothstep(-.34,-.06,q.z),nz=exp(-(q.x*q.x/.0034+(q.y-.115)*(q.y-.115)/.005))*smoothstep(-.03,.03,q.z),bas=smoothstep(.13,-.12,q.y)*smoothstep(-.4,-.2,q.y),jo=exp(-((abs(q.x)-.17)*(abs(q.x)-.17)/.007+(q.y-.05)*(q.y-.05)/.012))*av;
      vec3 d=vec3(0.);d.z+=nz*uTraits.x*.034;d.y-=nz*uTraits.x*.012;d.x+=q.x*bas*uTraits.y*.13;d.z+=bas*av*uTraits.y*.008;d.y-=smoothstep(.16,-.16,q.y)*smoothstep(-.4,-.24,q.y)*av*uTraits.z*.034;d.x+=sign(q.x)*jo*uTraits.w*.024;d.z+=jo*uTraits.w*.012;
      transformed+=(uInverse*vec4(d*uVisage.w,0.)).xyz;}}`,
  pixelTete: 'varying vec3 vFace,vPos;uniform vec3 uPoil,uTerre,uGenouA,uGenouB;uniform vec4 uTraces;uniform vec2 uPeau;uniform float uSale;',
  pixel: `{vec3 q=vFace;float n1=nb(vPos*230.),n2=nb(vPos*38.);if(q.y>-.45&&q.y<.6){float av=smoothstep(-.16,-.02,q.z),x=abs(q.x);
      float jo=exp(-((x-.135)*(x-.135)/.0052+(q.y-.10)*(q.y-.10)/.0062))*av,nz=exp(-(q.x*q.x/.0022+(q.y-.095)*(q.y-.095)/.0016))*av;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,.62,.56),clamp((jo*.95+nz*.6)*uTraces.x,0.,.85));
      float ta=smoothstep(.70,.80,nb(vPos*620.))*exp(-((q.y-.13)*(q.y-.13)/.0042))*smoothstep(.27,.16,x)*av;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.45,.34),ta*.8*uPeau.y);
      float ar=smoothstep(-.13,-.24,q.z),ligne=.0+.10*smoothstep(.1,.24,x)+.20*ar,sous=-.215+.62*max(0.,-q.z-.10),bb=smoothstep(ligne+.075,ligne-.03,q.y)*smoothstep(sous-.05,sous+.05,q.y)*smoothstep(-.42,-.33,q.z);float lev=1.-smoothstep(.8,1.25,length(vec2(q.x/.098,(q.y+.002)/.034)));bb*=1.-lev;
      diffuseColor.rgb=mix(diffuseColor.rgb,uPoil*(.55+.7*n1),clamp(bb*uPeau.x*(.55+.6*n1),0.,.88));}
    float m=vPos.y<.8?clamp((uSale*1.25-vPos.y*1.7+(n2-.5)*.9+(n1-.5)*.35)*2.6,0.,1.)*step(.001,uSale):0.;diffuseColor.rgb=mix(diffuseColor.rgb,uTerre*(.7+.5*n1),m*.88);
    if(uTraces.y>.001){float g=min(distance(vPos,uGenouA),9.);float e=smoothstep(.040,.016,g+(n2-.5)*.022);float c=smoothstep(.007,.003,abs(vPos.x-uGenouA.x-.004*sin(vPos.y*70.)))*step(vPos.y,uGenouA.y)*smoothstep(uGenouA.y-.13*uTraces.y,uGenouA.y-.05,vPos.y)*step(0.,vPos.z-uGenouA.z+.045);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.33,.035,.03),uTerre,.35*n1),clamp(max(e*(.6+.6*n1),c*.9)*uTraces.y,0.,.92));}}`,
  brillance: 'roughnessFactor=mix(roughnessFactor,.30,uTraces.z*(.35+.65*smoothstep(.35,.7,nb(vPos*60.))));',
};
