import bpy,sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
m=np.load("ging_mesh.npz"); F=np.load("frame.npz"); v,f=m["v"],m["f"]; bpy.ops.wm.read_factory_settings(use_empty=True)
me=bpy.data.meshes.new("g"); me.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new("g",me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o
l=np.stack([(v-F["ENTRY"])@F[k] for k in ("Bx","U","M0")],-1); d=np.maximum(np.maximum(np.abs(l[:,0])-9,np.abs(l[:,2]-0.5)-10),0)
w=np.clip(d/6,0.02,1); g=o.vertex_groups.new(name="w"); q=np.round(w,2)
for val in np.unique(q): g.add(np.nonzero(q==val)[0].tolist(),float(val),"REPLACE")
md=o.modifiers.new("d","DECIMATE"); md.ratio=float(sys.argv[-1]); md.vertex_group="w"; md.vertex_group_factor=8
dg=bpy.context.evaluated_depsgraph_get(); r=o.evaluated_get(dg).to_mesh(); r.calc_loop_triangles()
V=np.empty(len(r.vertices)*3,np.float32); r.vertices.foreach_get("co",V); I=np.empty(len(r.loop_triangles)*3,np.int32); r.loop_triangles.foreach_get("vertices",I)
np.savez("ging_dec.npz",v=V.reshape(-1,3).astype(np.float64),f=I.reshape(-1,3)); print("DEC",len(f),"->",len(I)//3)
