import sys; sys.path.insert(0,".")
from sitef import *
from skimage import measure
t0=time.time()
bone=np.load("bone0.npy"); E=np.load("teethE.npy"); O=np.load("teethO.npy"); C=np.load("canalR.npy")
# --- tooth crowns bounding the gap, in local (b,u,m)
for f in (45,47):
    l=L(T[f]); cr=l[:,1]>l[:,1].max()-6; print(f,"crown centre b,m",l[cr][:,[0,2]].mean(0).round(2),"crown m-range",l[cr][:,2].min().round(2),l[cr][:,2].max().round(2),"cusp u",l[:,1].max().round(2))
l45,l47=L(T[45]),L(T[47])
gap=lambda u0,u1:(l47[(l47[:,1]>u0)&(l47[:,1]<u1)][:,2].max(), l45[(l45[:,1]>u0)&(l45[:,1]<u1)][:,2].min())
for a,b in ((-1.5,-0.5),(0.5,1.5),(1.5,3),(4,7)): print("gap at u",a,b,"47 mesial, 45 distal m:",np.round(gap(a,b),2),"width",round(gap(a,b)[1]-gap(a,b)[0],2))
# --- radial sections
UC=-9.0; BC=0.8; th=np.radians(np.arange(-125,125.1,1.0)); rho=np.arange(2,20,0.05)
def section(m):
    b=BC+np.outer(np.sin(th),rho); u=UC+np.outer(np.cos(th),rho)
    P=MID0+b[...,None]*B0+u[...,None]*Y+m*M0
    d=samp(bone,P)
    # first exit from the ridge core outwards that stays outside for >1 mm (ignores the empty sockets' inner walls)
    out=d>0; k=20; run=np.array([[o[i:i+k].all() for i in range(0,len(o)-k)] for o in out]); return rho[np.where(run.any(1),run.argmax(1),len(rho)-1)]
ms=np.arange(-9,9.01,0.3); Rm=np.array([section(m) for m in ms])
i1,i2=np.argmin(abs(ms+6.0)),np.argmin(abs(ms-6.3))
rA=np.median(Rm[i1-1:i1+2],0); rB=np.median(Rm[i2-1:i2+2],0)
rA,rB=gaussian_filter1d(rA,2.0),gaussian_filter1d(rB,2.0)
top=lambda r: (UC+r*np.cos(th)).max()
print("end-section crest u: distal(47)",top(rA).round(2),"mesial(45)",top(rB).round(2))
PLAT=-0.45
def target(m):
    s=np.clip((m-ms[i1])/(ms[i2]-ms[i1]),0,1); s=s*s*(3-2*s); r=(1-s)*rA+s*rB
    return r
# --- blend into the volume
idx=np.indices(bone.shape).reshape(3,-1).T if False else None
corners=MID0; bx=[np.arange(max(0,int((MID0[k]-lo[k]-20)/H)),min(bone.shape[k],int((MID0[k]-lo[k]+20)/H))) for k in range(3)]
G=np.stack(np.meshgrid(*bx,indexing="ij"),-1); P=lo+G*H; l=L(P)
b,u,m=l[...,0]-BC,l[...,1]-UC,l[...,2]; ang=np.arctan2(b,u); r=np.hypot(b,u)
tab=np.array([target(x) for x in np.arange(-10,10.01,0.25)])
rt=map_coordinates(tab,[(np.clip(m,-10,10)+10)/0.25,(np.degrees(ang).clip(-125,125)+125)],order=1,mode="nearest")
gr=np.gradient(tab,np.radians(1.0),axis=1); gt=map_coordinates(gr,[(np.clip(m,-10,10)+10)/0.25,(np.degrees(ang).clip(-125,125)+125)],order=1,mode="nearest")
sd=(r-rt)/np.sqrt(1+(gt/np.maximum(rt,1))**2)
smax=lambda a,b,k: np.maximum(a,b)+np.maximum(k-np.abs(a-b),0)**2/(4*k)
plate=PLAT+0.55*np.clip((np.abs(m-0.3)-4.0)/2.6,0,1)**2      # level plateau, rising gently to the septa
sd=smax(sd,l[...,1]-plate,1.6)
ss=lambda x,a,b: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
w=(1-ss(np.abs(m-0.2),5.6,7.4))*(1-ss(np.abs(np.degrees(ang)),92,118))*(1-ss(r,14,18))
sl=np.ix_(*bx); new=bone[sl]*(1-w)+np.clip(sd,-4.8,4.8)*w
roots=np.minimum(E[sl],O[sl])
bone[sl]=new.astype(np.float32)
v,f,_,_=measure.marching_cubes(bone,0,spacing=(H,H,H)); v=v+lo
np.savez("bone1_mesh.npz",v=v,f=f); np.save("bone1.npy",bone)
tops=lambda A,b_,m_: (lambda ys,d: ys[np.nonzero(d<0)[0][-1]] if (d<0).any() else np.nan)(np.arange(-20,8,.05),samp(A,np.stack([MID0+B0*b_+M0*m_+Y*y for y in np.arange(-20,8,.05)])))
print("new crest heights u:"); print("      "+" ".join(f"{x:5.0f}" for x in np.arange(-8,8.1,1)))
for bb in (6,4,3,2,1,0,-1,-2,-3,-4): print(f"b{bb:4d} "+" ".join(f"{tops(bone,bb,x):5.1f}" for x in np.arange(-8,8.1,1)))
print("t",time.time()-t0,"tris",len(f))
