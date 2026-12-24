from common import *
from scipy.ndimage import map_coordinates, gaussian_filter, gaussian_filter1d
g=np.load("grid.npz"); lo,H,R=g["lo"],float(g["H"]),g["R"]
def samp(A,p,order=1): p=np.asarray(p); sh=p.shape[:-1]; return map_coordinates(A,((p.reshape(-1,3)-lo)/H).T,order=order,mode="nearest").reshape(sh)
T={f:raw(f"tooth_{f}")[0]@R.T for f in LOWER}
c45,c47=T[45].mean(0),T[47].mean(0); MID0=(c45+c47)/2
M0=c45-c47; M0[1]=0; M0=nrm(M0); B0=np.cross([0,1,0],M0); B0=B0 if B0[0]<0 else -B0; Y=np.array([0,1.,0])
W=lambda b,u,m,o=MID0: o+np.multiply.outer(b,B0)+np.multiply.outer(u,Y)+np.multiply.outer(m,M0)
L=lambda p,o=MID0: np.stack([(p-o)@B0,(p-o)@Y,(p-o)@M0],-1)
DEG=8.0; _a=np.radians(DEG); U=Y*np.cos(_a)-B0*np.sin(_a); Bx=B0*np.cos(_a)+Y*np.sin(_a)
ENTRY_L=np.array([-0.21,-0.67,1.6]); ENTRY=MID0+B0*ENTRY_L[0]+Y*ENTRY_L[1]+M0*ENTRY_L[2]
SL=lambda p: np.stack([(p-ENTRY)@Bx,(p-ENTRY)@U,(p-ENTRY)@M0],-1)   # site-local (buccal, up, mesial)
SW=lambda b,u,m: ENTRY+np.multiply.outer(b,Bx)+np.multiply.outer(u,U)+np.multiply.outer(m,M0)
smin=lambda a,b,k: np.minimum(a,b)-np.maximum(k-np.abs(a-b),0)**2/(4*k)
smax=lambda a,b,k: np.maximum(a,b)+np.maximum(k-np.abs(a-b),0)**2/(4*k)
ss=lambda x,a,b: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
