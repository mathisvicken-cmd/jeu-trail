// Avant betes.mjs. Usage : node outils/betes-lisser.mjs <source.fbx> <sortie.glb> <niveau> '<palette json>' <animations>
// FBX (Quaternius, CC0) -> glb : sommets soudés, surface lissée une fois ou deux, couleurs par sommet, deux ou trois animations.
import fs from 'fs'; globalThis.window=globalThis; globalThis.self=globalThis; globalThis.document={createElementNS:()=>({})};
globalThis.FileReader=class{readAsArrayBuffer(b){b.arrayBuffer().then(r=>{this.result=r;this.onloadend?.()})}readAsDataURL(b){b.arrayBuffer().then(r=>{this.result='data:;base64,'+Buffer.from(r).toString('base64');this.onloadend?.()})}};
const T=await import('three'); const {FBXLoader}=await import('three/examples/jsm/loaders/FBXLoader.js'); const {GLTFExporter}=await import('three/examples/jsm/exporters/GLTFExporter.js');
const [,,src,dst,niv,pal,garde]=process.argv; const b=fs.readFileSync(src), o=new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),''); const P=JSON.parse(pal||'{}');
let m; o.traverse(x=>{if(x.isSkinnedMesh)m=x}); const g=m.geometry, mats=[].concat(m.material), pos=g.getAttribute('position'), si=g.getAttribute('skinIndex'), sw=g.getAttribute('skinWeight');
// soudure
const cle=new Map(), V=[], tri=[], mt=[]; const id=i=>{const k=[pos.getX(i),pos.getY(i),pos.getZ(i)].map(v=>v.toFixed(3)).join(); let j=cle.get(k); if(j===undefined){j=V.length;cle.set(k,j);const w=new Map();for(let c=0;c<4;c++){const q=sw.getComponent(i,c);if(q>0)w.set(si.getComponent(i,c),(w.get(si.getComponent(i,c))||0)+q)}V.push({p:[pos.getX(i),pos.getY(i),pos.getZ(i)],w})}return j};
const gr=g.groups.length?g.groups:[{start:0,count:pos.count,materialIndex:0}];
for(const q of gr)for(let i=q.start;i<q.start+q.count;i+=3){const t=[id(i),id(i+1),id(i+2)];if(new Set(t).size===3){tri.push(t);mt.push(q.materialIndex)}}
let F=tri,M=mt,S=V; const mix=l=>{const w=new Map();for(const [v,k] of l)for(const [i,q] of v.w)w.set(i,(w.get(i)||0)+q*k);return w};
for(let n=0;n<+niv;n++){ // Loop
  const E=new Map(), ek=(a,b)=>a<b?a+'_'+b:b+'_'+a, vo=S.map(()=>new Set()), bd=S.map(()=>[]); F.forEach(t=>{for(let k=0;k<3;k++){const a=t[k],c=t[(k+1)%3],d=t[(k+2)%3],q=ek(a,c);if(!E.has(q))E.set(q,{a,c,o:[]});E.get(q).o.push(d);vo[a].add(c);vo[c].add(a)}});
  for(const e of E.values())if(e.o.length===1){bd[e.a].push(e.c);bd[e.c].push(e.a)}
  const W=S.map((v,i)=>{const nb=[...vo[i]],p=[0,0,0];if(bd[i].length===2){for(let c=0;c<3;c++)p[c]=.75*v.p[c]+.125*(S[bd[i][0]].p[c]+S[bd[i][1]].p[c]);return{p,w:v.w}}const k=nb.length,be=k===3?3/16:3/(8*k);for(let c=0;c<3;c++)p[c]=(1-k*be)*v.p[c]+be*nb.reduce((s,j)=>s+S[j].p[c],0);return{p,w:mix([[v,1-k*be],...nb.map(j=>[S[j],be])])}});
  for(const e of E.values()){const A=S[e.a],C=S[e.c];let p;if(e.o.length===2)p=[0,1,2].map(c=>.375*(A.p[c]+C.p[c])+.125*(S[e.o[0]].p[c]+S[e.o[1]].p[c]));else p=[0,1,2].map(c=>.5*(A.p[c]+C.p[c]));e.i=W.length;W.push({p,w:mix([[A,.5],[C,.5]])})}
  const F2=[],M2=[];F.forEach((t,q)=>{const [a,b,c]=t,x=E.get(ek(a,b)).i,y=E.get(ek(b,c)).i,z=E.get(ek(c,a)).i;F2.push([a,x,z],[x,b,y],[z,y,c],[x,y,z]);for(let k=0;k<4;k++)M2.push(M[q])});S=W;F=F2;M=M2}
const G=new T.BufferGeometry(),n=S.length,A=new Float32Array(n*3),I=new Uint16Array(n*4),Q=new Float32Array(n*4),K=new Float32Array(n*3),nk=new Float32Array(n);
S.forEach((v,i)=>{A.set(v.p,i*3);const l=[...v.w].sort((a,b)=>b[1]-a[1]).slice(0,4),s=l.reduce((a,b)=>a+b[1],0);l.forEach(([j,q],c)=>{I[i*4+c]=j;Q[i*4+c]=q/s})});
F.forEach((t,q)=>{const c=new T.Color(P[mats[M[q]]?.name]??mats[M[q]]?.color?.getStyle()??'#888');for(const i of t){K[i*3]+=c.r;K[i*3+1]+=c.g;K[i*3+2]+=c.b;nk[i]++}});for(let i=0;i<n;i++)for(let c=0;c<3;c++)K[i*3+c]/=nk[i]||1;
G.setAttribute('position',new T.BufferAttribute(A,3));G.setAttribute('skinIndex',new T.BufferAttribute(I,4));G.setAttribute('skinWeight',new T.BufferAttribute(Q,4));G.setAttribute('color',new T.BufferAttribute(K,3));G.setIndex(F.flat());G.computeVertexNormals();
m.geometry=G;m.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});m.name='corps';
const G1=(garde||'Idle,Walk').split(',');const an=[];for(const k of G1){const a=o.animations.find(a=>a.name.split('|').pop()===k)||o.animations.find(a=>a.name.includes(k)&&!/Slow/.test(a.name));if(a){a.name=k;an.push(a)}else console.log('manque',k)}
const r=await new GLTFExporter().parseAsync(o,{binary:true,animations:an,onlyVisible:false});fs.writeFileSync(dst,Buffer.from(r));console.log(dst.split('/').pop(),n,'sommets',F.length,'tri',(r.byteLength/1024|0)+' Ko');
