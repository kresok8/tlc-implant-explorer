import sys; sys.path.insert(0,".")
from sitef import *
from scipy.interpolate import splprep,splev
bone=np.load("bone1.npy",mmap_mode="r"); C=np.load("canalR.npy",mmap_mode="r"); solid=np.load("ging_solid.npy",mmap_mode="r"); t=np.minimum(np.load("teethE.npy",mmap_mode="r"),np.load("teethO.npy",mmap_mode="r"))
# exact distance to the canal wall (the stored field is clipped a few millimetres away from it)
import trimesh; from scipy.spatial import cKDTree
_cv,_cf=raw("canal_right"); _cs,_=trimesh.sample.sample_surface(trimesh.Trimesh(_cv@R.T,_cf,process=True),120000,seed=1); _ct=cKDTree(_cs)
def canalDist(p): p=np.asarray(p,float); d=_ct.query(p.reshape(-1,3))[0].reshape(p.shape[:-1]); return np.where(samp(C,p)<0,-d,d)
old=json.load(open("old_site.json")); cl=np.array(old["canalCenterline"])@R.T
def spl(p,n,s=0): 
    tck,_=splprep(np.array(p).T,s=s); return np.array(splev(np.linspace(0,1,n),tck)).T
occY=np.mean([T[f][:,1].max() for f in (44,45,47,48)]); print("occlusal Y",occY,"site-entry Y",ENTRY[1],"occlusal above entry",occY-ENTRY[1])
c=spl(cl,60,s=len(cl)*0.35); print("canal ends",c[0]-ENTRY,c[-1]-ENTRY,"foramen above occlusal plane",c[-1][1]-occY)
def outer(p,dirn,A=bone,mx=30):           # first exit from bone going along dirn
    k=np.arange(0,mx,.1); d=samp(A,p+k[:,None]*dirn); i=np.nonzero(d>0)[0]; return p+k[i[0] if len(i) else -1]*dirn
lat=np.array([-1,0,0.]); med=-lat
# mental foramen: lateral exit near 45, slightly superior/posterior loop
a=c[0]; ex=outer(a+np.array([0,1.2,-0.5]),nrm(np.array([-1,0.35,-0.15]))); print("mental exit",ex-ENTRY,"below crest",ENTRY[1]-ex[1])
ian=np.vstack([ex[None]+[[-0.3,.1,-.05]],(a+(ex-a)*.45)[None],c])
fo=c[-1]; up=[fo+np.array([1.2,4,-0.5]),fo+np.array([3.5,10,-1.5]),fo+np.array([6,17,-3])]   # ascends medially towards the foramen ovale
ian=spl(np.vstack([ian[:2],c[2::4],up]),110,s=2.0)
mental=[]
for d in ([-2.5,4.5,2],[-3,1.0,6.5],[-2.6,-4.5,5]):
    e=ex+np.array(d)*1.0; pts=[ex+np.array([-.3,.1,0]),ex+np.array([-1.4,.6,.8])+np.array(d)*.12,ex+np.array(d)*.55+[-.6,0,0],ex+np.array(d)*1.15]; mental.append(spl(pts,16))
# lingual nerve: 7.3 mm anterior / 3.9 mm medial to IAN at the foramen, then along the lingual plate (11.5 mm below crest at 47, 14.4 mm at 46), into the tongue
def lingualPlate(z,y,off):
    p=np.array([ENTRY[0]+0.0,y,z]); xs=np.arange(-26,30,.1); q=np.stack([ENTRY[0]+xs,np.full_like(xs,y),np.full_like(xs,z)],-1); d=samp(bone,q); i=np.nonzero(d<0)[0]
    return np.array([ENTRY[0]+xs[i[-1]]+off,y,z]) if len(i) else None
z47,z46,z48=T[47].mean(0)[2],ENTRY[2],T[48].mean(0)[2]
ln=[fo+np.array([7,16,2]),fo+np.array([3.9,3.5,7.3]),lingualPlate(z48-3,ENTRY[1]-3.0,2.2),lingualPlate(z47,ENTRY[1]-10.5,2.6),lingualPlate(z46+1,ENTRY[1]-13.0,4.5)]
ln+= [ln[-1]+np.array([6,1.5,8]),ln[-1]+np.array([12,5,14])]
lingual=spl(ln,70); print("lingual ok",[ (p-ENTRY).round(1).tolist() for p in ln])
# long buccal: crosses the anterior ramus border near the occlusal plane, then fans over the buccal mucosa of the molars
def onMucosa(z,y,off=0.5):
    xs=np.arange(-30,10,.1); q=np.stack([ENTRY[0]+xs,np.full_like(xs,y),np.full_like(xs,z)],-1); d=np.minimum(samp(bone,q),samp(solid,q)); i=np.nonzero(d<0)[0]; return np.array([ENTRY[0]+xs[i[0]]-off,y,z]) if len(i) else None
zR=T[48][:,2].min()
trunk=[onMucosa(zR-7,occY+7,.8),onMucosa(zR-3,occY+2,.8),onMucosa(zR+3,occY-3.5,.7),onMucosa(z48+4,ENTRY[1]-0.5,.6)]
br=[[trunk[-1],onMucosa(z47,ENTRY[1]-1.0,.6),onMucosa(z47+5,ENTRY[1]-0.6,.5)],[trunk[-1],onMucosa(z47-1,ENTRY[1]-4.0,.6),onMucosa(z46-2,ENTRY[1]-4.6,.6),onMucosa(z46+5,ENTRY[1]-4.2,.5)]]
buccal=[spl(trunk,30)]+[spl(b,24,s=0) if len(b)>3 else np.array([ (1-s)**2*b[0]+2*s*(1-s)*b[1]+s*s*b[2] for s in np.linspace(0,1,16)]) for b in br]
# --- IAN block geometry: needle parallel to the occlusal plane, 8 mm above it, barrel over 34/35
yn=occY+8.0; barrel=(T[34].mean(0)+T[35].mean(0))/2; barrel[1]=yn
# medial ramus surface at that height: scan along z behind the foramen, take the point facing the barrel nearest (x,z) of the canal entrance
best=None
for ang in np.radians(np.arange(38,60,.5)):       # angle to the midsagittal plane, patient's right
    d=np.array([-np.sin(ang),0,-np.cos(ang)]); k=np.arange(5,95,.1); s=samp(bone,barrel+k[:,None]*d); i=np.nonzero(s<0)[0]
    if len(i):
        hit=barrel+k[i[0]]*d; e=np.hypot(hit[0]-fo[0],hit[2]-(fo[2]-0.5)); 
        if best is None or e<best[0]: best=(e,np.degrees(ang),hit,d)
e,ang,hit,d=best; print(f"IANB: angle {ang:.1f} deg, contact {hit-ENTRY}, horizontal offset to canal entrance {e:.1f} mm, canal entrance {fo-ENTRY}, contact above foramen {hit[1]-fo[1]:.1f}")
k=np.arange(-26,0.1,.5); path=hit+k[:,None]*d; print("needle-bone clearance along last 26 mm (min excl. tip)",samp(bone,path[:-3]).min().round(2),"needle-tooth",samp(t,hit+np.arange(-80,0,1.)[:,None]*d).min().round(1))
dl=np.min(np.linalg.norm(path[:,None]-lingual[None],axis=2)); print("needle to lingual nerve",dl.round(2))
# long buccal needle: distobuccal of 48 at occlusal level
c48=T[48]; cr48=c48[c48[:,1]>c48[:,1].max()-5]; db=np.array([cr48[:,0].min()-2.2,0,cr48[:,2].min()-0.8]); ys_=np.arange(occY+16,occY-14,-.05)
for zoff in np.arange(-1.5,8,.25):                 # walk forward from behind 48 until the mucosa lies at occlusal level
    x0,z0=cr48[:,0].min()-2.4,cr48[:,2].min()+zoff; q_=np.stack([np.full_like(ys_,x0),ys_,np.full_like(ys_,z0)],-1); lb=q_[np.nonzero(np.minimum(samp(bone,q_),samp(solid,q_))<0)[0][0]]
    if lb[1]<=occY+2.5: break
print("48 crown lateral/posterior",cr48[:,0].min()-ENTRY[0],cr48[:,2].min()-ENTRY[2]); print("long buccal entry",lb-ENTRY)
rel=lambda a: (np.asarray(a)-ENTRY).round(2).tolist()
G=lambda q,u: q
cr=lambda f:(lambda v:v[v[:,1]>v[:,1].max()-5].mean(0))(T[f])
metrics=json.load(open("metrics.json")) if os.path.exists("metrics.json") else {}
# --- clearances of the final implant (Ø4.5 x 10, apical taper) measured in the SDFs
kk=np.arange(0,10.01,.2); taper=5.5; rad=np.where(kk<10-taper,2.25,2.25-(kk-(10-taper))/taper*(2.25-1.55)); ph=np.radians(np.arange(0,360,8))
P=ENTRY-kk[:,None,None]*U+rad[:,None,None]*(np.cos(ph)[None,:,None]*Bx+np.sin(ph)[None,:,None]*M0)
def wall(sg,k_,r): s_=np.arange(0,16,.05); dd=samp(bone,ENTRY-k_*U+sg*Bx*(r+s_)[:,None]); z=np.nonzero(dd>0)[0]; return s_[z[0]]
# thinnest wall over the whole implant: perpendicular to the axis from 1 mm down, and the shortest path in any direction from 3 mm down (above that the crest itself is nearest)
def plate(sg): return float(min(min(wall(sg,k_,np.interp(k_,kk,rad)) for k_ in np.arange(1,10.01,.25)),(-samp(bone,P))[kk>=3][:,sg*np.cos(ph)>.3].min()))
Q=ENTRY+1.8*U+2.4*(np.cos(ph)[:,None]*Bx+np.sin(ph)[:,None]*M0); dt=samp(t,Q)
m=dict(apexToCanal=float(canalDist(P).min()),drillTipToCanal=float(canalDist((ENTRY-10.5*U)[None])[0]),buccalPlate=plate(1),lingualPlate=plate(-1),to45=float(dt[np.sin(ph)>.6].min()),to47=float(dt[np.sin(ph)<-.6].min()))
kz=np.arange(0,30,.05); dd=samp(C,ENTRY-kz[:,None]*U+Bx*0); m["crestToCanalAxis"]=float(np.interp(0,[0,1],[0,1])); 
col=[ (lambda z: z[0] if len(z) else np.inf)(kz[samp(C,ENTRY+Bx*b-kz[:,None]*U)<0]) for b in np.arange(-8,8,.25)]; m["crestToCanalRoof"]=float(min(col)); m.pop("crestToCanalAxis")
m={k:round(v,1) for k,v in m.items()}; print("METRICS",m)
# canal distance as a function of drill depth on the axis (0..10.5), for the live readout
dep=np.arange(0,10.51,.5); prof=canalDist(ENTRY-dep[:,None]*U); iprof=np.array([canalDist(P+(10-x)*U).min() for x in np.arange(0,10.01,.5)])
Lf=json.load(open("height.json"))
i=np.unravel_index(np.argmin(canalDist(P)),P.shape[:2]); pa=P[i]; pc=_cs[_ct.query(pa)[1]]
# direction of the nearest bone (for the needle bevel)
def bdir(p): g=np.array([samp(bone,(p+.4*x)[None])[0]-samp(bone,(p-.4*x)[None])[0] for x in np.eye(3)]); return (-g/np.linalg.norm(g)).round(3).tolist()
# scalpel tip: sulcus of 47, along the crest, sulcus of 45; kept outside the teeth. (b, u, m) in the site frame
inc=[]; uu=np.arange(6,-6,-.05); us=np.arange(-1.5,3.1,.5)
for m_ in np.arange(-8.4,8.81,.4):
    bs=np.arange(0,6,.05); dT=np.array([samp(t,SW(np.full_like(us,b),us,np.full_like(us,m_))).min() for b in bs]); ok=np.nonzero(dT>.35)[0]; b_=bs[ok[0]] if len(ok) else 6.
    sg=samp(solid,SW(np.full_like(uu,b_+.25*(b_>0)),uu,np.full_like(uu,m_))); z_=np.nonzero(sg<0)[0]; inc.append([b_,uu[z_[0]] if len(z_) else np.nan,m_])
inc=np.array(inc); g_=np.isfinite(inc[:,1]); inc[:,1]=np.interp(inc[:,2],inc[g_,2],inc[g_,1]); flat=inc[:,0]==0; sm=lambda a: np.convolve(np.pad(a,1,mode="edge"),[.25,.5,.25],"valid")
inc[:,0]=np.maximum(inc[:,0],sm(sm(inc[:,0]))); inc[:,1]=sm(sm(inc[:,1]))-np.where(inc[:,0]<.05,1.75,np.where(inc[:,0]<1,1.5,1.2)); inc[:,1]=sm(inc[:,1])
print("scalpel tip to tooth, min",samp(t,SW(*inc.T) if False else ENTRY+inc[:,[0]]*Bx+inc[:,[1]]*U+inc[:,[2]]*M0).min().round(2)); print(inc[::4].round(2).tolist()); inc=inc.round(2).tolist()
site=dict(units="mm",axis=U.round(5).tolist(),buccal=Bx.round(5).tolist(),mesial=M0.round(5).tolist(),occlusalY=round(float(occY-ENTRY[1]),2),metrics=m,clearance=dict(apex=rel(pa),canal=rel(pc)),canalByDepth=prof.round(2).tolist(),implantCanalByDepth=iprof.round(2).tolist(),incisionPath=inc,needleBone=dict(ianb=bdir(hit),buccal=bdir(lb)),
  ian=rel(ian),mental=[rel(x) for x in mental],lingual=rel(lingual),longBuccal=[rel(x) for x in buccal],mentalForamen=rel(ex),mandibularForamen=rel(fo),
  ianBlock=dict(contact=rel(hit),dir=d.round(4).tolist(),angleDeg=round(float(ang),1)),longBuccalEntry=rel(lb),
  crowns={str(f):rel(cr(f)) for f in LOWER},height=Lf)
json.dump(site,open("site.json","w")); print("site.json",os.path.getsize("site.json"))
