"""Découpe une course ou une marche en foulées : de la pose du pied gauche à la suivante."""
from lire import *
from scipy.ndimage import gaussian_filter1d as gf
def poses(m,pente=False):
    """instants de pose et de levée de chaque pied (images)"""
    f=m['fps'];P=m['P'];o=[]
    for an,to,b in((16,17,0),(20,21,1)):
        T=P[:,to];A=P[:,an];E=m['B'][:,b]
        v=np.linalg.norm(np.gradient(gf(T,1.2,axis=0),axis=0)*f,axis=1);v2=np.linalg.norm(np.gradient(gf(A,1.2,axis=0),axis=0)*f,axis=1)
        h=np.minimum(T[:,1]-np.percentile(T[:,1],4),(A[:,1]-np.percentile(A[:,1],4)))
        vit=np.median(np.linalg.norm(np.gradient(gf(P[:,0,[0,2]],3,axis=0),axis=0)*f,axis=1))
        c=(np.minimum(v,v2)<max(.45,.42*vit))&((h<.06)|pente)
        # bouche les trous de moins de 3 images, oublie les contacts de moins de 4
        def runs(c): d=np.diff(np.r_[0,c.astype(int),0]);return list(zip(np.where(d==1)[0],np.where(d==-1)[0]))
        for a,z in runs(~c):
            if z-a<4 and a>0 and z<len(c): c[a:z]=True
        for a,z in runs(c):
            if z-a<4: c[a:z]=False
        o.append(runs(c))
    return o
def cycles(m,a=0,b=1e9,pente=False):
    f=m['fps'];L,R=poses(m,pente);c=cap(m,.35);v=np.gradient(gf(m['P'][:,0],6,axis=0),axis=0)*f;out=[]
    for (s,e),(s2,_) in zip(L,L[1:]):
        r=[x for x in R if s<x[0]<s2]
        if len(r)!=1 or s<a*f or s2>b*f: continue
        n=s2-s;d=np.linalg.norm(m['P'][s2,0,[0,2]]-m['P'][s,0,[0,2]]);t=np.degrees(c[s2]-c[s]);mv=np.mean(v[s:s2],0);dev=np.degrees((np.arctan2(mv[0],mv[2])-np.mean(c[s:s2])+np.pi)%(2*np.pi)-np.pi)
        out.append(dict(s=s,e=e,r=r[0],s2=s2,T=n/f,v=d/n*f,tour=t,dev=dev,mi=(r[0][0]-s)/n,ap=(e-s)/n,apr=(r[0][1]-r[0][0])/n,dy=(m['P'][s2,0,1]-m['P'][s,0,1])))
    return out
