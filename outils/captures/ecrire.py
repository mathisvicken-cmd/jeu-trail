"""
Fabrique public/3d/mouvements.bin et src/rendu3d/mouvementsTable.ts : de vrais mouvements humains, ramenés à notre squelette.
Usage : python ecrire.py <dossier des captures> <racine du projet>
Sources (voir CREDITS.md) : CMU Graphics Lab Motion Capture Database (*.glb, un fichier par prise : 35_17.glb…), 100STYLE (*.bvh, CC BY 4.0).
Les prises d'origine ne sont pas dans le dépôt : seulement les passages choisis, convertis et retaillés.
"""
import sys,json,os
from foulees import *
SRC,RAC=sys.argv[1],sys.argv[2]; N=32; HAUT=list(range(14))
CMUS={}
def prise(k):
    if k not in CMUS:
        for f in (f'{SRC}/cmu/{k}.glb',f'{SRC}/style2/{k}.bvh',f'{SRC}/style/{k}.bvh'):
            if os.path.exists(f): CMUS[k]=glb(f) if f.endswith('glb') else bvh(f);break
        else: raise SystemExit('prise absente : '+k)
        m=CMUS[k];G=m['G']=m['G'].copy()
        # 100STYLE plie le coude autour d'un axe tourné de 57° par rapport au CMU : on ramène le bras à la même convention
        if f.endswith('bvh'):
            for b in(7,11): G[:,b]=qm(G[:,b],ax(0,np.radians(57.)))
        # un pied posé est à plat : l'écart mesuré pendant les appuis est retiré partout
        for a,t in((16,17),(20,21)):
            y=m['P'][:,a,1];d=np.r_[0,np.linalg.norm(np.diff(m['P'][:,t],axis=0),axis=1)]*m['fps'];o=(d<.12)&(y<np.percentile(y,5)+.03)
            if o.sum()>8 or (o.sum()>3 and len(y)<200):
                f0=qv(G[o,a],np.array([0,0,1.]));l0=qv(G[o,a],np.array([1.,0,0]));e=np.median(np.arcsin(np.clip(f0[:,1],-1,1)));r=np.median(np.arcsin(np.clip(l0[:,1],-1,1)))
                if abs(e)<.6: G[:,a]=qm(G[:,a],qm(ax(0,e),ax(2,-r)))
    return CMUS[k]
# ---------- Foulées : (prise, nombre de cycles au plus, pente)
STYLES={
 'course':[('35_17',1),('35_18',1),('35_19',1),('35_20',1),('35_21',1),('35_22',1),('35_23',1),('35_25',1)],
 'vite':[('102_10',1),('102_06',1),('104_37',1)],
 'lente':[('16_35',1),('16_36',2),('02_03',1)],
 'fatigue':[('Depressed_FR',5)],
 'marche':[('35_01',1),('35_02',2),('35_06',2),('35_10',2),('35_13',2)],
 'lasse':[('Depressed_FW',5)],
 'cote':[('74_14',2),('74_15',2),('74_16',2),('74_17',2),('74_18',2),('74_19',2)],
 'accroupi':[('136_09',4)],
 'boite':[('105_16',5)],
}
def elev(q): f=qv(q,np.array([0,0,1.]));return np.arcsin(np.clip(f[...,1],-1,1))
def foulee(m,c,style):
    s,s2,(r,re),e=c['s'],c['s2'],c['r'],c['e'];P,G,L,f=m['P'],m['G'],m['L'],m['fps'];pente=style in('cote',)
    # le temps est étiré pour que le pied droit se pose toujours à mi-cycle
    u=np.arange(N)/N;mi=(r-s)/(s2-s);t=s+(s2-s)*np.where(u<.5,u/.5*mi,mi+(u-.5)/.5*(1-mi));T=np.r_[t,s2]
    a=cap(m,.35);A=np.interp(T,np.arange(len(a)),a);dirv=P[s2,0]-P[s,0];
    # repère : l'axe de la course
    ax0=np.arctan2(dirv[0],dirv[2]) if style not in('boite',) else np.mean(A);R=ax(1,-np.full(N+1,ax0));loc=lambda p:qv(R,linT(p,T)-np.array([P[s,0,0],0,P[s,0,2]]))
    B=loc(P[:,0]);H=(loc(P[:,14])+loc(P[:,18]))/2;fo=[loc(P[:,16]),loc(P[:,20])];x=np.linspace(0,1,N+1)
    d=B[-1,2]-B[0,2];tz=B[0,2]+d*x;tx=np.linspace(B[0,0],B[-1,0],N+1)
    # le sol, d'après les appuis ; la cheville posée à plat est à la hauteur h0
    appuis=[]
    for (a0,a1),k in ((( s,e),0),((r,re),1),((s2,s2+(e-s)//2),0)):
        i=np.arange(a0+(a1-a0)//4,max(a0+(a1-a0)//4+1,a0+(a1-a0)*2//3));i=i[i<len(P)]
        if len(i): p=qv(ax(1,-np.full(len(i),ax0)),P[i,16 if k==0 else 20]-np.array([P[s,0,0],0,P[s,0,2]]));appuis.append((p[:,2].mean(),p[:,1].mean()))
    zs,ys=np.array(sorted(appuis)).T;k=np.polyfit(zs,ys,1)[0] if pente else 0;sol=(lambda z:np.polyval(np.polyfit(zs,ys,1),z)) if pente else (lambda z:np.full_like(z,ys.mean()))
    # hanches : combien elles sont plus bas que jambes tendues
    chute=(H[:,1]-sol(tz))/L-1
    Q=slerpT(G,T);Q=np.stack([qm(R,Q[:,b]) for b in HAUT],1)
    o=[]
    for j,(b,(a0,a1)) in enumerate(((16,(s,e)),(20,(r,re)))):
        el=elev(slerpT(G[:,b],T));i=np.arange(a0+(a1-a0)*3//10,a0+(a1-a0)//2+1);plat=np.median(elev(G[np.clip(i,0,len(G)-1),b]))
        z=fo[j][:,2];o+=[(fo[j][:,0]-tx)/L,(fo[j][:,1]-sol(z))/L,(z-tz)/L,el-plat]
    S=np.stack([(B[:,0]-tx)/L,chute,(B[:,2]-tz)/L]+o,1)
    # boucle : l'écart entre la fin et le début est réparti sur tout le cycle
    S=S-(S[-1]-S[0])*(x[:,None]-.5);Q=suite(Q);q0,q1=Q[0],Q[-1]*np.sign((Q[-1]*Q[0]).sum(-1,keepdims=True));D=qm(q0,qc(q1));I=np.array([0,0,0,1.])
    Q=np.stack([qm(nq(I+(D*np.sign(D[:,3:])-I)*(w-.5)),q) for w,q in zip(x,Q)])
    return dict(q=Q[:N],s=S[:N],T=c['T'],v=c['v']/L,ap=(c['ap']+c['apr'])/2 if c['apr']<.8 else c['ap'],pente=float(k),dv=float((o[2][0]+o[6][16])/2))
def cycles_de(style):
    o=[]
    for k,n in STYLES[style]:
        m=prise(k);C=[c for c in cycles(m,pente=style=='cote') if abs(c['tour'])<(14 if style in('boite','accroupi') else 9) and .44<c['mi']<.56 or (style=='boite' and abs(c['tour'])<14 and .36<c['mi']<.5)]
        if style=='cote': C=[c for c in C if c['dy']>.1]
        if style in('fatigue','lasse'): C=[c for c in C if abs(c['dev'])<9 and .3<c['ap']<.75 and .3<c['apr']<.75 and c['v']>(1.2 if style=='fatigue' else .6)]
        if not C: print('  rien dans',k)
        o+=[foulee(m,c,style) for c in C[:n]]
    return o
# ---------- Gestes : nom → liste de (prise, début, fin, vitesse) enchaînés ; boucle : [a, b] secondes rejouées en aller-retour
from gestes_choisis import GESTES
IPS=30
def geste(l,stable,tete=None):
    parts=[]
    for (k,a,b,v,*op) in l:
        m=prise(k);n=max(2,int(round((b-a)/v*IPS))+1);t=np.linspace(a,b,n)*m['fps'];L=m['L'];C=cap(m,.6);c0=C[int(t[0])];mir='miroir' in op
        P=linT(m['P'],t);G=slerpT(m['G'],t);h0=np.percentile(np.minimum(m['P'][:,16,1],m['P'][:,20,1]),8)
        # cap : celui du début, plus la part lente du tour si la personne pivote
        c=np.interp(t,np.arange(len(C)),cap(m,1.2) if 'face' in op else C) if 'suit' in op or 'face' in op else np.full(n,c0);R=ax(1,-c)
        from scipy.ndimage import gaussian_filter1d as lis;o=P[:,0]*[1,0,1] if 'suit' in op else lis(P[:,0],IPS*1.2,axis=0)*[1,0,1] if 'face' in op else P[:1,0]*[1,0,1]
        B=qv(R,P[:,0]-o);H=qv(R,(P[:,14]+P[:,18])/2-o);Q=np.stack([qm(R,G[:,i]) for i in range(22)],1)
        F=[qv(R,P[:,i]-o) for i in(16,20)]
        # pieds : l'orientation à plat du début sert de zéro
        S=np.stack([H[:,0]/L,(H[:,1]-h0)/L-1,H[:,2]/L]+[f[:,0]/L if j==0 else (f[:,1]-h0)/L if j==1 else f[:,2]/L for f in F for j in range(3)],1)
        if mir:
            ordre=[0,1,2,3,4,5]+[10,11,12,13,6,7,8,9]+[18,19,20,21,14,15,16,17];Q=Q[:,ordre]*np.array([1,-1,-1,1.]);S=S[:,[0,1,2,6,7,8,3,4,5]]*np.array([-1,1,1,-1,1,1,-1,1,1.])
        parts.append((Q,S))
    Q,S=parts[0]
    for q,s in parts[1:]:
        # raccord fondu sur 0,2 s
        n=min(6,len(q)-1,len(Q)-1);s=s-np.array([1,0,1]*3)*(np.tile(s[0,:3],3)-np.tile(S[-1,:3],3))*np.array([1,0,1]*3);w=(np.arange(1,n+1)/(n+1))[:,None]
        qa=Q[-n:]*np.sign((Q[-n:]*q[:n]).sum(-1,keepdims=True));Q=np.concatenate([Q[:-n],nq(qa*(1-w[...,None])+q[:n]*w[...,None]),q[n:]]);S=np.concatenate([S[:-n],S[-n:]*(1-w)+s[:n]*w,s[n:]])
    if tete is not None:
        # Le casque de capteurs était posé de travers : la tête regarde droit devant, en moyenne.
        e=elev(Q[:,5]);d=tete-e.mean()
        for b,k in((4,.5),(5,1.)): Q[:,b]=qm(ax(0,np.full(len(Q),-d*k)),Q[:,b])
    if stable: S[:,[0,2,3,5,6,8]]-=np.tile(S[:,[0,2]].mean(0),3)
    return suite(Q),S
def i16(a,k): return np.clip(np.round(a*k),-32767,32767).astype('<i2')
bin_=[];pos=0
def ecris(a):
    global pos; p=pos; bin_.append(a.tobytes()); pos+=a.size; return p
T={'cycles':{},'gestes':{}}
for st in STYLES:
    C=cycles_de(st); print(st,len(C),'v/L',np.round([c['v'] for c in C],2),'T',np.round([c['T'] for c in C],2),'ap',np.round([c['ap'] for c in C],2),'pente',np.round([c['pente'] for c in C],2),'dv',np.round([c['dv'] for c in C],2),'chute',np.round([c['s'][:,1].mean() for c in C],3))
    T['cycles'][st]=dict(o=pos,n=len(C),v=round(float(np.mean([c['v'] for c in C])),3),T=round(float(np.mean([c['T'] for c in C])),3),ap=round(float(np.mean([c['ap'] for c in C])),3),dv=round(float(np.mean([c['dv'] for c in C])),3))
    for c in C:
        q=c['q']*np.where(c['q'][...,3:]<0,-1,1);ecris(np.concatenate([i16(suite(c['q']).reshape(N,-1),32767),i16(c['s'],8192)],1))
for nom,(l,boucle,op) in GESTES.items():
    Q,S=geste(l,'stable' in op,next((np.radians(x) for x in op if not isinstance(x,str)),None));T['gestes'][nom]=dict(o=pos,n=len(Q),**({'b':boucle} if boucle else {}));ecris(np.concatenate([i16(Q.reshape(len(Q),-1),32767),i16(S,8192)],1))
os.makedirs(f'{RAC}/public/3d',exist_ok=True);open(f'{RAC}/public/3d/mouvements.bin','wb').write(b''.join(bin_))
j=json.dumps(T,separators=(',',':'));open(f'{RAC}/src/rendu3d/mouvementsTable.ts','w').write('/** Écrit par outils/captures/ecrire.py : où commence chaque mouvement dans mouvements.bin. */\nexport interface Cycles { o: number; n: number; /** Vitesse, en longueurs de jambe par seconde. */ v: number; /** Durée d’un cycle. */ T: number; /** Part du cycle au sol. */ ap: number; /** Où le pied se pose, devant le bassin. */ dv: number }\nexport interface Prise { o: number; n: number; /** Passage rejoué en aller-retour (secondes). */ b?: [number, number] }\nexport const TABLE: { cycles: Record<string, Cycles>; gestes: Record<string, Prise> } = '+j+';\n')
print(round(pos*2/1024),'Ko',{k:round(v['n']/IPS,1) for k,v in T['gestes'].items()})
