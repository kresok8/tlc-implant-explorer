import sys; sys.path.insert(0,".")
from sitef import *
from scipy import ndimage as ndi
from skimage import measure
import trimesh
t0=time.time(); lg=lambda *a: print(f"[{time.time()-t0:5.1f}]",*a,flush=True)
which=sys.argv[1]
bone=np.load("bone1.npy",mmap_mode="r"); t=np.minimum(np.load("teethE.npy",mmap_mode="r"),np.load("teethO.npy",mmap_mode="r"))
def normals(A,v,sig=1.0):
    e=0.35; g=np.stack([samp(A,v+e*d)-samp(A,v-e*d) for d in np.eye(3)],-1); return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-6)
rng=np.random.default_rng(3); k=np.arange(48)+.5; ph=np.pi*(1+5**.5)*k; cz=1-2*k/48; D=np.stack([np.cos(ph)*np.sqrt(1-cz*cz),np.sin(ph)*np.sqrt(1-cz*cz),cz],-1)
def ao(scene,v,n,reach=(0.7,1.5,2.8,4.6,7,10)):
    occ=np.zeros(len(v)); ws=np.zeros(len(v)); p=v+n*0.35
    for d in D:
        c=n@d; m=c>0.05
        if not m.any(): continue
        hit=np.zeros(m.sum())
        for i,r in enumerate(reach): hit=np.maximum(hit,(samp(scene,p[m]+d*r)<0)*(1-i/len(reach)*0.75))
        occ[m]+=c[m]*hit; ws[m]+=c[m]
    return 1-occ/np.maximum(ws,1e-6)
def split(v,f,extra,sd,mask):
    """cut faces in mask along sd=0; returns new v,f,extra and per-vertex side for the duplicated seam"""
    v=list(map(tuple,v)); V=np.array(v); out=[]; nv=[V]; ne=[extra]; side_new=[]; cnt=len(V); cache={}
    def cutv(a,b,sg):
        nonlocal cnt
        key=(min(a,b),max(a,b),sg)
        if key not in cache:
            w=sd[a]/(sd[a]-sd[b]); nv.append((V[a]*(1-w)+V[b]*w)[None]); ne.append((extra[a]*(1-w)+extra[b]*w)[None]); side_new.append(sg); cache[key]=cnt; cnt+=1
        return cache[key]
    for fi in np.nonzero(mask)[0]:
        tri=f[fi]; s=sd[tri]>0
        if s.all() or (~s).all(): out.append(tri); continue
        for sg in (True,False):
            poly=[]
            for i in range(3):
                a,b=tri[i],tri[(i+1)%3]
                if (sd[a]>0)==sg: poly.append(a)
                if (sd[a]>0)!=(sd[b]>0): poly.append(cutv(a,b,sg))
            for i in range(1,len(poly)-1): out.append(np.array([poly[0],poly[i],poly[i+1]]))
    F=np.vstack([f[~mask],np.array(out)]) if len(out) else f
    return np.vstack(nv),F,np.vstack(ne),np.array(side_new,bool)
def msquares(sd,xs,ys):
    """triangulate {sd<0} on a grid; returns 2D verts, faces"""
    P=[];F=[];ix={}
    X,Yg=np.meshgrid(xs,ys,indexing="ij")
    def add(p):
        key=(round(p[0],4),round(p[1],4))
        if key not in ix: ix[key]=len(P); P.append(p)
        return ix[key]
    for i in range(len(xs)-1):
        for j in range(len(ys)-1):
            q=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]; s4=[sd[a] for a in q]
            if min(s4)>=0: continue
            for tri in ((0,1,2),(0,2,3)):
                pts=[]
                for a in range(3):
                    A,B=q[tri[a]],q[tri[(a+1)%3]]; sa,sb=sd[A],sd[B]; pa=np.array([X[A],Yg[A]]); pb=np.array([X[B],Yg[B]])
                    if sa<0: pts.append(pa)
                    if (sa<0)!=(sb<0): pts.append(pa+(pb-pa)*sa/(sa-sb))
                for a in range(1,len(pts)-1): F.append([add(tuple(pts[0])),add(tuple(pts[a])),add(tuple(pts[a+1]))])
    return np.array(P),np.array(F)
if which=="ging":
    solid=np.load("ging_solid.npy",mmap_mode="r"); outer=np.load("ging_outer.npy",mmap_mode="r"); crest=np.load("crest.npy")
    m=np.load("ging_dec.npz"); v,f=m["v"],m["f"]; l=SL(v)
    n=normals(solid,v); 
    # winding check
    tri=v[f]; fn=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]); 
    if (np.einsum('ij,ij->i',fn,n[f].mean(1))).mean()<0: f=f[:,::-1]
    # drop the hidden inner (periosteal) surface away from the flap: never visible, saves triangles
    inner=(samp(bone,v)<0.28)&((n*normals(bone,v)).sum(1)<-0.3); siteV=(l[:,2]>-16.5)&(l[:,2]<17)&(np.abs(l[:,0])<16)
    drop=(inner&~siteV)[f].all(1); f=f[~drop]; used=np.unique(f); mp=-np.ones(len(v),int); mp[used]=np.arange(len(used)); v,n,l,f=v[used],n[used],l[used],mp[f]
    scene=np.minimum(np.minimum(bone,t),solid); a=ao(np.asarray(scene),v,n); lg("ao",a.mean())
    db=samp(bone,v); dt=samp(t,v)
    # keratinised band: height above the local crest, scalloped mucogingival junction
    ci=np.clip(((v[:,[0,2]]-lo[[0,2]])/H),0,None); cy=ndi.map_coordinates(crest,ci.T,order=1,mode="nearest"); hrel=v[:,1]-cy
    wob=0.7*np.sin(v[:,0]*0.55+v[:,2]*0.8)+0.45*np.sin(v[:,0]*1.3-v[:,2]*1.1)
    site=np.exp(-((l[:,2]-0.5)/6.5)**4)*(l[:,0]>0)                 # buccal keratinised width at the edentulous site is about 3.3 mm
    ker=ss(hrel+0.35*wob,-6.6+2.4*site,-3.2+2.4*site)
    free=np.clip(1-np.abs(dt-0.55)/1.1,0,1)*(hrel>-1.0)       # free gingival margin next to enamel
    per=inner[used].astype(float)
    gt=np.stack([samp(t,v+.3*d_)-samp(t,v-.3*d_) for d_ in np.eye(3)],-1); gt/=np.maximum(np.linalg.norm(gt,axis=1,keepdims=True),1e-6)
    sulc=(dt<0.55)&((n*gt).sum(1)<-0.35)&siteV[used]                   # sulcular lining: only seen when the flap is open
    go=np.abs(samp(outer,v)); sulc=sulc|((go>0.13)&siteV[used]&(hrel<3.2))      # everything that is not the outer mucosal surface
    per=np.maximum(per,sulc.astype(float)); a=np.where(per>0.5,np.maximum(a,0.78),a)
    ex=np.stack([a,ker,free,per,n[:,0],n[:,1],n[:,2]],-1)
    # incision seam: plane b=0 between the crowns of 45 and 47 (local m)
    seamlo,seamhi=-9.5,10.5
    fm=l[f][:,:,2]; fb=l[f][:,:,0]; fu=l[f][:,:,1]
    mask=(fm.min(1)>seamlo)&(fm.max(1)<seamhi)&(np.abs(fb).max(1)<4)
    nv0=len(v); v2,f2,ex2,sn=split(v,f,ex,l[:,0].copy(),mask)
    l2=SL(v2); side=np.sign(l2[:,0]); side[nv0:]=np.where(sn,1,-1); side[~((l2[:,2]>-17)&(l2[:,2]<17.5)&(np.abs(l2[:,0])<17))]=0
    # incision wall (tissue cross-section), one copy per side
    xs=np.arange(-9.5,10.6,0.3); ys=np.arange(-2.0,7.0,0.3); XX,YY=np.meshgrid(xs,ys,indexing="ij"); sd=samp(solid,SW(np.zeros_like(XX),YY,XX))
    P2,F2=msquares(sd,xs,ys); W0=ENTRY+P2[:,[0]]*M0+P2[:,[1]]*U
    vs,fs,es,ds=[v2],[f2],[ex2],[side]; off=len(v2)
    for sg in (1,-1):
        nn=-sg*Bx; F_=F2.copy(); tr=W0[F_]; c=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0])@nn; F_[c<0]=F_[c<0][:,::-1]
        e=np.zeros((len(W0),7)); e[:,0]=.9; e[:,1]=.5; e[:,3]=0.6; e[:,4:]=nn; vs.append(W0); fs.append(F_+off); es.append(e); ds.append(np.full(len(W0),sg)); off+=len(W0)
    v3,f3,e3,s3=np.vstack(vs),np.vstack(fs),np.vstack(es),np.concatenate(ds)
    cc=trimesh.graph.connected_component_labels(trimesh.Trimesh(v3,f3,process=False).face_adjacency,node_count=len(f3)); n_=np.bincount(cc); f3=f3[n_[cc]>60]      # drop crumbs
    np.savez("out_ging.npz",v=v3,f=f3,n=e3[:,4:7],d=np.stack([e3[:,0],e3[:,1],e3[:,2],e3[:,3]],-1),side=s3); lg("ging",len(v3),len(f3))
    # section through the implant axis (m=0): gingiva polygon, split by the incision
    xs=np.arange(-17,17.01,0.35); ys=np.arange(-17,7,0.35); XX,YY=np.meshgrid(xs,ys,indexing="ij"); sd=samp(solid,SW(XX,YY,np.zeros_like(XX)))
    V=[];Fc=[];Sd=[];o=0
    for sg in (1,-1):
        P2,F2=msquares(np.maximum(sd,-sg*XX),xs,ys); V.append(P2);Fc.append(F2+o);Sd.append(np.full(len(P2),sg)); o+=len(P2)
    P2=np.vstack(V); np.savez("out_gsec.npz",v=ENTRY+P2[:,[0]]*Bx+P2[:,[1]]*U,f=np.vstack(Fc),side=np.concatenate(Sd),l=P2); lg("section",len(P2))
    # height maps of tissue and bone in the site frame
    bb=np.arange(-8,8.01,0.5); mm=np.arange(-8,8.01,0.5); uu=np.arange(8,-9,-0.05)
    def hm(A):
        o=np.zeros((len(bb),len(mm)))
        for i,b in enumerate(bb):
            d=samp(A,SW(np.full((len(mm),len(uu)),b),np.broadcast_to(uu,(len(mm),len(uu))),np.broadcast_to(mm[:,None],(len(mm),len(uu)))))
            k=(d<0); o[i]=np.where(k.any(1),uu[k.argmax(1)],-9)
        return o
    json.dump({"b0":-8,"m0":-8,"step":0.5,"n":len(bb),"ging":hm(np.minimum(solid,bone)).round(2).tolist(),"bone":hm(bone).round(2).tolist()},open("height.json","w")); lg("heights")
if which=="bone":
    import fast_simplification as fs
    m=np.load("bone1_mesh.npz"); c=trimesh.Trimesh(m["v"],m["f"],process=False); 
    v,f=fs.simplify(m["v"].astype(np.float32),m["f"].astype(np.int64),target_count=64000,agg=4); mm=trimesh.Trimesh(v,f,process=True); v,f=np.asarray(mm.vertices),np.asarray(mm.faces)
    A=ndi.gaussian_filter(np.asarray(bone),0.8); n=normals(A,v); tri=v[f]; fn=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    if (np.einsum('ij,ij->i',fn,n[f].mean(1))).mean()<0: f=f[:,::-1]
    a=ao(np.minimum(bone,t),v,n); 
    B1=ndi.gaussian_filter(np.asarray(bone),1.6/H); cav=np.clip(0.5+(samp(B1,v)-samp(A,v))*1.3,0,1)     # convex>0.5>concave
    np.savez("out_bone.npz",v=v,f=f,n=n,d=np.stack([a,cav,np.zeros(len(v)),np.zeros(len(v))],-1)); lg("bone",len(v),len(f))
    # section texture through the implant axis: R bone sdf, G canal sdf, B teeth sdf   (+-4 mm -> 0..255)
    C=np.load("canalR.npy",mmap_mode="r"); N=384; b=np.linspace(-20,20,N); u=np.linspace(6,-34,N); UU,BB=np.meshgrid(u,b,indexing="ij")
    P=SW(BB,UU,np.zeros_like(BB)); enc=lambda x: np.clip(np.round(127.5+x/4*127.5),0,255).astype(np.uint8)
    from PIL import Image; Image.fromarray(np.stack([enc(samp(A,P)),enc(samp(C,P)),enc(samp(t,P))],-1)).save("section.png"); lg("section")
if which=="teeth":
    solid=np.load("ging_solid.npy",mmap_mode="r"); scene=np.minimum(np.minimum(bone,t),solid); crest=np.load("crest.npy")
    for q in LOWER:
        A=np.load("teethE.npy" if [38,37,36,35,34,33,32,31,41,42,43,44,45,46,47,48].index(q)%2==0 else "teethO.npy",mmap_mode="r")
        v,f=T[q],raw(f"tooth_{q}")[1]; mm=trimesh.Trimesh(v,f,process=True); v,f=np.asarray(mm.vertices),np.asarray(mm.faces); vn=np.asarray(mm.vertex_normals)
        n=normals(A,v)
        if (n*vn).sum(1).mean()<0: f=f[:,::-1]; vn=-vn
        n=nrm2(n*0.75+vn*0.25) if 'nrm2' in globals() else (n*0.75+vn*0.25); n=n/np.linalg.norm(n,axis=1,keepdims=True)
        a=ao(scene,v,n,(0.5,1.1,2,3.4,5.2,8)); ax=np.linalg.svd(v-v.mean(0),full_matrices=False)[2][0]; ax=ax if ax[1]>0 else -ax; h=(v-v.mean(0))@ax; h=(h-h.min())/(h.max()-h.min())
        ci=np.clip(((v[:,[0,2]]-lo[[0,2]])/H),0,None); cy=ndi.map_coordinates(crest,ci.T,order=1,mode="nearest"); crown=np.clip((v[:,1]-(cy+1.6))/ (v[:,1].max()-(cy+1.6)),-1,1)
        # cavity on the occlusal table: vertex normal divergence
        L_=trimesh.smoothing.laplacian_calculation(mm); lap=((L_@v)-v); cav=np.clip(0.5-(lap*vn).sum(1)*5,0,1)
        np.savez(f"out_t{q}.npz",v=v,f=f,n=n,d=np.stack([a,np.clip(crown*.5+.5,0,1),cav,np.zeros(len(v))],-1))
    lg("teeth done")
