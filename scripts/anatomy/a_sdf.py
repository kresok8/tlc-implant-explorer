# Blender python: exact narrow-band SDFs (openvdb) on a dense grid, occlusal plane levelled (Y = occlusal up, X = patient left, Z = anterior)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import openvdb as vdb
t0=time.time(); H=0.3; BAND=16
n=nrm(np.array([0.016,0.952,0.306]))
# rotation taking n -> Y about the X axis (keep left/right untouched)
a=np.arctan2(n[2],n[1]); R=np.array([[1,0,0],[0,np.cos(a),np.sin(a)],[0,-np.sin(a),np.cos(a)]])
assert np.linalg.det(R)>0.999
f=lambda nme: ((raw(nme)[0]@R.T), raw(nme)[1])
mv,mi=f("mandible"); mi=mi[:,::-1]           # published mesh had inverted winding
lo=mv.min(0)-5; hi=mv.max(0)+5; hi[1]=min(hi[1],mv[:,1].max()+3); dims=(np.ceil((hi-lo)/H).astype(int)+1)
print("grid",dims,dims.prod()/1e6,"M")
def sdf(v,i):
    vol=np.einsum('ij,ij->i',v[i[:,0]],np.cross(v[i[:,1]],v[i[:,2]])).sum()/6
    if vol<0: i=i[:,::-1]
    tr=vdb.createLinearTransform(H); tr.postTranslate(tuple(float(x) for x in lo))
    g=vdb.FloatGrid.createLevelSetFromPolygons(v.astype(np.float32),triangles=i.astype(np.uint32),transform=tr,halfWidth=BAND)
    A=np.full(dims,BAND*H,np.float32); g.copyToArray(A,ijk=(0,0,0)); return A
out={"lo":lo,"H":H,"R":R}
np.savez("grid.npz",**out)
np.save("bone0.npy",sdf(mv,mi)); print("bone",time.time()-t0)
E=None;O=None
for k,t in enumerate([38,37,36,35,34,33,32,31,41,42,43,44,45,46,47,48]):
    if t==46: continue
    A=sdf(*f(f"tooth_{t}"))
    if k%2==0: E=A if E is None else np.minimum(E,A)
    else: O=A if O is None else np.minimum(O,A)
np.save("teethE.npy",E); np.save("teethO.npy",O); print("teeth",time.time()-t0)
np.save("canalR.npy",sdf(*f("canal_right"))); print("canal",time.time()-t0)
