import sys; sys.path.insert(0,".")
from sitef import *
from scipy import ndimage as ndi
from skimage import measure
t0=time.time(); lg=lambda *a: print(f"[{time.time()-t0:5.1f}]",*a,flush=True)
bone=np.load("bone1.npy"); E=np.load("teethE.npy"); O=np.load("teethO.npy"); t=np.minimum(E,O)
sh=bone.shape; yy=(lo[1]+np.arange(sh[1])*H)[None,:,None].astype(np.float32)
# crest height field (top of bone near teeth/ridge), smoothed along the arch
ins=bone<0; top=np.where(ins.any(1), sh[1]-1-np.argmax(ins[:,::-1,:],1), -1).astype(np.float32)
near=(t.min(1)<5.0)|(np.hypot(*(np.stack(np.meshgrid(lo[0]+np.arange(sh[0])*H,lo[2]+np.arange(sh[2])*H,indexing="ij"))-ENTRY[[0,2]][:,None,None]))<6.5)
teethtop=(t<0).any(1)
ok=near&(top>0)
ys=lo[1]+top*H
# use the bone next to teeth: local 80th percentile over a 7 mm disc
val=np.where(ok,ys,np.nan); 
idx=ndi.distance_transform_edt(~ok,return_distances=False,return_indices=True); fill=ys[idx[0],idx[1]]
wgt=ndi.gaussian_filter(ok.astype(np.float32),3.2/H)+1e-6
crest=ndi.gaussian_filter(np.where(ok,ys,0).astype(np.float32),3.2/H)/wgt
far=wgt<0.02; crest[far]=ndi.gaussian_filter(fill,4/H)[far]
crest=ndi.maximum_filter(crest,size=int(3/H)); crest=ndi.gaussian_filter(crest,1.5/H)
Y3=crest[:,None,:]
lg("crest field")
dT2=ndi.distance_transform_edt(~((t<0).any(1)|((np.hypot(*(np.stack(np.meshgrid(lo[0]+np.arange(sh[0])*H,lo[2]+np.arange(sh[2])*H,indexing="ij"))-ENTRY[[0,2]][:,None,None])))<4)))*H   # plan distance to the dentition
dT3=dT2[:,None,:].astype(np.float32)
# thickness of mucosa over bone
G=np.stack(np.meshgrid(*[lo[k]+np.arange(sh[k])*H for k in (0,2)],indexing="ij"),-1)
sm=(G-ENTRY[[0,2]])@M0[[0,2]]; sb=(G-ENTRY[[0,2]])@B0[[0,2]]
inSite=(1-ss(np.abs(sm-0.2),5.0,8.0))*(1-ss(np.abs(sb),7,11))
depth=Y3-yy                                                   # below crest = positive
tb=1.55+0.0*depth
tCrest=1.5+(2.1-1.5)*inSite[:,None,:]*(1-ss(depth,0.5,5.5)) # healed ridge mucosa is thicker on the crest
ylow=np.where(True,10.5,0)
zz=(lo[2]+np.arange(sh[2])*H)[None,None,:].astype(np.float32); xx=(lo[0]+np.arange(sh[0])*H)[:,None,None]
zR,zL=T[48][:,2].min(),T[38][:,2].min(); xm=(T[31][:,0].mean()+T[41][:,0].mean())/2
post=np.where(xx<xm,zR,zL)-zz                                  # mm behind the last molar on each side
depthS=ndi.gaussian_filter1d(crest,3/H,axis=0); depthS=ndi.gaussian_filter1d(depthS,3/H,axis=1)[:,None,:]-yy
lim=smin(11.2-depthS, 7.5-post, 4.0)
bs=ndi.gaussian_filter(bone,1.15/H)                            # soft tissue bridges small bony contours
f1=bs-tCrest
# free gingival collar: follows the bone crest at a constant height, thins to the margin
dA,dB=E,O
two=dA+dB
Hs=2.7+1.7*(1-ss(two,1.6,4.2))                                 # higher papillae between teeth
gapw=np.exp(-((sm-0.6)/8.2)**6)*np.exp(-(sb/7.5)**4)          # no neighbour across the gap: low, rounded tissue at 47 mesial and 45 distal
Hs=Hs-1.55*gapw[:,None,:]*ss(two,2.4,4.6)
tau=1.35-0.45*np.clip(bone/Hs,0,1)
f2=smax(bone-Hs,t-tau,0.55)
f3=smax(bone-(Hs-0.1),two-2.7,0.5)                           # embrasure fill
g=smin(smin(f1,f2,1.0),f3,0.7)
g=smax(g,-lim,1.6)                                              # clean rounded border of the mucosal window
g=np.maximum(g,np.where((yy>Y3+7),1,-9))
g=ndi.gaussian_filter(g.astype(np.float32),0.9)
lg("gingiva field")
np.save("ging_outer.npy",g.astype(np.float32))
solid=np.maximum(smax(g,-(t+0.05),0.35),-(bone+0.05)).astype(np.float32)   # sulcus: tissue hugs the enamel, rounded free margin
gapz=np.maximum(np.maximum(bone-0.85,t-0.85),0.1-depth)            # periodontal space and furcations hold no gingiva
solid=np.maximum(solid,-ndi.gaussian_filter(gapz.astype(np.float32),0.7)).astype(np.float32)
np.save("ging_solid.npy",solid); np.save("crest.npy",crest.astype(np.float32))
v,f,n,_=measure.marching_cubes(solid,0,spacing=(H,H,H)); v=v+lo
# drop specks
import trimesh
m=trimesh.Trimesh(v,f,process=True); c=m.split(only_watertight=False); c=sorted(c,key=lambda x:-len(x.faces)); lg("bodies",[len(x.faces) for x in c[:6]])
m=c[0]; np.savez("ging_mesh.npz",v=m.vertices,f=m.faces); lg("tris",len(m.faces))
