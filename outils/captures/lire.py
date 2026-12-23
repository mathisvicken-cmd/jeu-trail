"""Lit une capture (GLB du CMU, BVH) et la ramène à une forme commune : positions et rotations globales, pose T au repos, devant = +Z, gauche = +X."""
import numpy as np, json, struct, re, os
OS='pelvis sp1 sp2 sp3 neck head clavL uaL laL haL clavR uaR laR haR thL caL foL toL thR caR foR toR'.split()
CMU='root lowerback upperback thorax upperneck head lclavicle lhumerus lradius lwrist rclavicle rhumerus rradius rwrist lfemur ltibia lfoot ltoes rfemur rtibia rfoot rtoes'.split()
STY='Hips Chest Chest3 Chest4 Neck Head LeftCollar LeftShoulder LeftElbow LeftWrist RightCollar RightShoulder RightElbow RightWrist LeftHip LeftKnee LeftAnkle LeftToe RightHip RightKnee RightAnkle RightToe'.split()
def qm(a,b):
    ax,ay,az,aw=np.moveaxis(a,-1,0);bx,by,bz,bw=np.moveaxis(b,-1,0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
def qc(a): return a*np.array([-1,-1,-1,1.])
def qv(q,v): u=q[...,:3];t=2*np.cross(u,v);return v+q[...,3:]*t+np.cross(u,t)
def ax(axis,a): a=np.asarray(a)/2;s=np.sin(a);v=np.zeros(a.shape+(4,));v[...,axis]=s;v[...,3]=np.cos(a);return v
def nq(q): return q/np.linalg.norm(q,axis=-1,keepdims=True)
def suite(q):
    q=q.copy()
    for i in range(1,len(q)): q[i]*=np.where((q[i]*q[i-1]).sum(-1,keepdims=True)<0,-1,1)
    return q
def slerpT(q,t):
    """échantillonne q[T,...,4] aux instants t (en images)"""
    q=suite(q);t=np.clip(t,0,len(q)-1);i=np.minimum(t.astype(int),len(q)-2);f=(t-i).reshape((-1,)+(1,)*(q.ndim-1));return nq(q[i]*(1-f)+q[i+1]*f)
def linT(p,t): t=np.clip(t,0,len(p)-1);i=np.minimum(t.astype(int),len(p)-2);f=(t-i).reshape((-1,)+(1,)*(p.ndim-1));return p[i]*(1-f)+p[i+1]*f
def glb(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bn=b[28+n:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];k={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];return np.frombuffer(bn,np.float32,a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k).astype(float)
    N=j['nodes'];an=j['animations'][0];par={c:i for i,x in enumerate(N) for c in x.get('children',[])};nm=[x.get('name') for x in N]
    T=acc(an['samplers'][0]['input'])[:,0];F=np.arange(0,T[-1]+1e-6,1/60);R={};tr=None
    for c in an['channels']:
        s=an['samplers'][c['sampler']];t=acc(s['input'])[:,0];v=acc(s['output']);x=np.interp(F,t,np.arange(len(t))) if len(t)>1 else np.zeros(len(F))
        if len(v)<2: v=np.repeat(v,2,0)
        if c['target']['path']=='rotation': R[c['target']['node']]=slerpT(v,x)
        else: tr=linT(v,x)
    G={};P={}
    for i in range(len(N)):
        o=np.array(N[i].get('translation',[0,0,0]),float);r=R.get(i,np.tile([0,0,0,1.],(len(F),1)))
        if i not in par: G[i]=r;P[i]=tr if tr is not None else np.tile(o,(len(F),1))
        else: G[i]=qm(G[par[i]],r);P[i]=P[par[i]]+qv(G[par[i]],np.tile(o,(len(F),1)))
    ix=[nm.index(x) for x in CMU]; bout=nm.index('ltoes_end'),nm.index('rtoes_end'),nm.index('head_end')
    return fini(np.stack([G[i] for i in ix],1),np.stack([P[i] for i in ix],1),np.stack([P[i] for i in bout],1),{x:np.array(N[nm.index(c)].get('translation',[0,0,0])) for x,c in zip(OS,CMU)})
def bvh(f,noms=STY,ech=0.01):
    L=open(f).read().split('\n');st=[];J=[];i=0
    while not L[i].startswith('MOTION'):
        w=L[i].split()
        if w and w[0] in('ROOT','JOINT'): J.append([w[1],st[-1] if st else -1,None,None]);k=len(J)-1
        elif w and w[0]=='End': J.append(['fin_'+J[st[-1]][0],st[-1],None,[]]);k=len(J)-1
        elif w and w[0]=='{': st.append(k)
        elif w and w[0]=='}': st.pop()
        elif w and w[0]=='OFFSET': J[k][2]=np.array(list(map(float,w[1:4])))*ech
        elif w and w[0]=='CHANNELS': J[k][3]=w[2:]
        i+=1
    n=int(L[i+1].split()[1]);dt=float(L[i+2].split()[-1]);D=np.array([l.split() for l in L[i+3:i+3+n]],float);c=0;G=[];P=[]
    for nom,p,o,ch in J:
        r=np.tile([0,0,0,1.],(len(D),1));t=np.tile(o,(len(D),1))
        for h in ch or []:
            v=D[:,c];c+=1
            if h.endswith('position'): t[:,'XYZ'.index(h[0])]=v*ech
            else: r=qm(r,ax('XYZ'.index(h[0]),np.radians(v)))
        if p<0: G.append(r);P.append(t)
        else: G.append(qm(G[p],r));P.append(P[p]+qv(G[p],t))
    nm=[x[0] for x in J];ix=[nm.index(x) for x in noms];b=[nm.index('fin_'+noms[17]),nm.index('fin_'+noms[21]),nm.index('fin_'+noms[5])]
    return fini(np.stack([G[i] for i in ix],1),np.stack([P[i] for i in ix],1),np.stack([P[i] for i in b],1),{a:J[k][2] for a,k in zip(OS,ix)},1/dt)
def fini(G,P,B,R,fps=60):
    """G : rotations [t,os,4], P : positions [t,os,3], B : bouts des orteils et du crâne, R : décalages au repos."""
    sol=np.percentile(np.minimum(P[:,17,1],P[:,21,1]),3);P=P-np.array([0,sol,0]);B=B-np.array([0,sol,0])
    return dict(G=G,P=P,B=B,R=R,fps=fps,L=float(np.linalg.norm(R['caL'])+np.linalg.norm(R['foL'])))
def cap(m,liss=0.5):
    """cap du corps, lissé (radians) : la moyenne du bassin et des épaules"""
    f=qv(m['G'][:,0],np.array([0,0,1.]))+qv(m['G'][:,3],np.array([0,0,1.]));a=np.unwrap(np.arctan2(f[:,0],f[:,2]))
    if liss: from scipy.ndimage import gaussian_filter1d as g; a=g(a,liss*m['fps'])
    return a
SEG=[(0,1),(1,2),(2,3),(3,4),(4,5),(3,6),(6,7),(7,8),(8,9),(3,10),(10,11),(11,12),(12,13),(0,14),(14,15),(15,16),(16,17),(0,18),(18,19),(19,20),(20,21)]
def planche(L,out,n=14,h=170,vue=1.2):
    """L : [(titre, mocap, t0, t1)] → une ligne de silhouettes par passage"""
    from PIL import Image,ImageDraw;w=int(h*.72);im=Image.new('RGB',(w*n,(h+12)*len(L)),'white');d=ImageDraw.Draw(im)
    for r,(ti,m,a,b) in enumerate(L):
        b=min(b,len(m['P'])/m['fps']-.02);c=cap(m,0)[int(a*m['fps'])]
        for k in range(n):
            t=a+(b-a)*k/(n-1);i=int(t*m['fps']);p=m['P'][i]-np.array([m['P'][i][0][0],0,m['P'][i][0][2]]);q=qv(ax(1,-c+vue),np.concatenate([p,m['B'][i]-np.array([m['P'][i][0][0],0,m['P'][i][0][2]])]));s=h/2.05;xy=[(w*k+w/2+v[0]*s,(h+12)*(r+1)-6-v[1]*s) for v in q]
            col=lambda j:(200,60,40) if j in(6,7,8,9,14,15,16,17) else (40,90,190) if j>9 else (30,30,30)
            for x,y in SEG+[(17,22),(21,23),(5,24)]: d.line([xy[x],xy[y]],fill=col(y if y<22 else (17 if y==22 else 21 if y==23 else 0)),width=3)
            e=xy[24];d.ellipse([e[0]-7,e[1]-6,e[0]+7,e[1]+8],outline=(30,30,30));d.text((w*k+2,(h+12)*r+1),f'{t:.1f}' if k else f'{ti} {t:.1f}',fill=(0,120,0))
    im.save(out)
