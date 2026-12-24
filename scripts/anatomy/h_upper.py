import sys; sys.path.insert(0,".")
from sitef import *
from scipy import ndimage as ndi
from g_glb import glb
import trimesh
# the upper jaw is context only: old meshes in the new frame, with occlusion and colour data
UP_=["maxilla","gingiva_upper"]+[f"tooth_{f}" for f in UPPER]; V={n:(raw(n)[0]@R.T-ENTRY,raw(n)[1]) for n in UP_}
allv=np.vstack([v for v,_ in V.values()]); h=.7; lo2=allv.min(0)-6; dm=(np.ceil((allv.max(0)+6-lo2)/h).astype(int)+1); occ=np.zeros(dm,bool)
for n,(v,f) in V.items():
    p,_=trimesh.sample.sample_surface(trimesh.Trimesh(v,f,process=False),int(6e4 if "tooth" not in n else 9e3),seed=1); i=np.floor((p-lo2)/h).astype(int); occ[i[:,0],i[:,1],i[:,2]]=True
occ=ndi.binary_fill_holes(ndi.binary_dilation(occ)); occ=ndi.binary_erosion(occ); D_=(ndi.distance_transform_edt(~occ)-ndi.distance_transform_edt(occ))*h
sm=lambda p: ndi.map_coordinates(D_,((p-lo2)/h).T,order=1,mode="nearest")
k=np.arange(32)+.5; ph=np.pi*(1+5**.5)*k; cz=1-2*k/32; Dr=np.stack([np.cos(ph)*np.sqrt(1-cz*cz),np.sin(ph)*np.sqrt(1-cz*cz),cz],-1); it=[]
for n,(v,f) in V.items():
    m=trimesh.Trimesh(v,f,process=True); v,f=np.asarray(m.vertices),np.asarray(m.faces); nn=np.asarray(m.vertex_normals).copy()
    if m.volume<0: f=f[:,::-1]; nn=-nn
    o=np.zeros(len(v)); w=np.zeros(len(v))
    for d in Dr:
        c=nn@d; q=c>.05; hit=np.zeros(q.sum())
        for i,r in enumerate((1.2,2.4,4.5,8)): hit=np.maximum(hit,(sm(v[q]+nn[q]*.8+d*r)<-.2)*(1-i*.2))
        o[q]+=c[q]*hit; w[q]+=c[q]
    a=1-o/np.maximum(w,1e-6); one=np.ones(len(v))
    if "tooth" in n: ax=1-(v[:,1]-v[:,1].min())/np.ptp(v[:,1]); d=np.stack([a,np.clip(ax*1.05,0,1),one*.5,one*0],-1)
    elif "ging" in n: yy_=v[:,1]; lowt=np.percentile(yy_,3); d=np.stack([a,1-np.clip((yy_-lowt-6)/5,0,1),one*0,one*.4],-1)
    else: d=np.stack([a,one*.5,one*0,one*0],-1)
    it.append((n,v,f,nn,d))
glb("glb/jaw-upper.glb",it)
