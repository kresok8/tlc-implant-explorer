import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import openvdb as vdb
src,dst,band=sys.argv[-3],sys.argv[-2],int(sys.argv[-1])
g=np.load("grid.npz"); lo,H=g["lo"],float(g["H"]); shp=np.load("bone0.npy",mmap_mode="r").shape
m=np.load(src); v,i=m["v"],m["f"]
vol=np.einsum('ij,ij->i',v[i[:,0]],np.cross(v[i[:,1]],v[i[:,2]])).sum()
if vol<0: i=i[:,::-1]
tr=vdb.createLinearTransform(H); tr.postTranslate(tuple(float(x) for x in lo))
G=vdb.FloatGrid.createLevelSetFromPolygons(v.astype(np.float32),triangles=i.astype(np.uint32),transform=tr,halfWidth=band)
A=np.full(shp,band*H,np.float32); G.copyToArray(A,ijk=(0,0,0)); np.save(dst,A); print(dst,A.min(),A.max())
