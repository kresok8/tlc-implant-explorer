import sys,struct; sys.path.insert(0,".")
from sitef import *
u8=lambda a: np.clip(np.round(a*255),0,255).astype(np.uint8)
def glb(path,items,copyright="Derived from ToothFairy3 (Bolelli et al.), CC BY-NC-SA"):
    bufs=[];off=0;acc=[];views=[];meshes=[];nodes=[]
    def push(arr,tgt,ct,ty,norm=False,mm=False,stride=None):
        nonlocal off
        b=arr.tobytes(); pad=(-len(b))%4; v={"buffer":0,"byteOffset":off,"byteLength":len(b),"target":tgt}
        views.append(v); bufs.append(b+b"\0"*pad); off+=len(b)+pad
        a={"bufferView":len(views)-1,"componentType":ct,"count":len(arr) if arr.ndim>1 else arr.size,"type":ty}
        if norm: a["normalized"]=True
        if mm: a["min"]=arr.min(0).tolist(); a["max"]=arr.max(0).tolist()
        acc.append(a); return len(acc)-1
    for n,v,f,nn,d in items:
        used=np.unique(f); mp=-np.ones(len(v),int); mp[used]=np.arange(len(used)); v,nn,f=v[used],nn[used],mp[f]; d=None if d is None else d[used]
        at={"POSITION":push(v.astype(np.float32),34962,5126,"VEC3",mm=True),"NORMAL":push(nn.astype(np.float32),34962,5126,"VEC3")}
        if d is not None: at["_DATA"]=push(u8(d),34962,5121,"VEC4",norm=True)
        i=push(f.astype(np.uint32).ravel(),34963,5125,"SCALAR")
        meshes.append({"name":n,"primitives":[{"attributes":at,"indices":i}]}); nodes.append({"name":n,"mesh":len(meshes)-1})
    g={"asset":{"version":"2.0","generator":"tlc-explorer pipeline v2","copyright":copyright},"scene":0,"scenes":[{"nodes":list(range(len(nodes)))}],"nodes":nodes,"meshes":meshes,"accessors":acc,"bufferViews":views,"buffers":[{"byteLength":off}]}
    j=json.dumps(g).encode(); j+=b" "*((-len(j))%4); b=b"".join(bufs)
    open(path,"wb").write(struct.pack("<4sII",b"glTF",2,28+len(j)+len(b))+struct.pack("<II",len(j),0x4E4F534A)+j+struct.pack("<II",len(b),0x004E4942)+b)
    print(path,round(os.path.getsize(path)/1e6,2),"MB",{n:len(f) for n,_,f,_,_ in items if len(f)>8000})
if __name__=="__main__":
    B=np.load("out_bone.npz"); Gm=np.load("out_ging.npz"); Gs=np.load("out_gsec.npz"); it=[]
    it.append(("mandible",B["v"]-ENTRY,B["f"],B["n"],B["d"]))
    side,per=Gm["side"],(Gm["d"][:,3]>0.5).astype(int); code=((side+1)*2+per)/5.0
    it.append(("gingiva",Gm["v"]-ENTRY,Gm["f"],Gm["n"],np.stack([Gm["d"][:,0],Gm["d"][:,1],Gm["d"][:,2],code],-1)))
    n=np.tile(M0,(len(Gs["v"]),1)); it.append(("gingiva_section",Gs["v"]-ENTRY,Gs["f"],n,np.stack([np.ones(len(n)),np.ones(len(n))*.5,np.zeros(len(n)),(Gs["side"]+1)*2/5.0],-1)))
    for q in LOWER: t=np.load(f"out_t{q}.npz"); it.append((f"tooth_{q}",t["v"]-ENTRY,t["f"],t["n"],t["d"]))
    import trimesh
    for s in ("right","left"):
        v,f=raw(f"canal_{s}"); m=trimesh.Trimesh(v@R.T-ENTRY,f,process=True); trimesh.smoothing.filter_taubin(m,iterations=12); it.append((f"canal_{s}",np.asarray(m.vertices),np.asarray(m.faces),np.asarray(m.vertex_normals),None))
    os.makedirs("glb",exist_ok=True); glb("glb/jaw-lower.glb",it)
