"""Sample each native mask's support function for a conservative framing pass."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_take import bpy,np,NATIVE,TMP,index_of
def export(s):
    heads={};index=index_of(s)
    j=np.arange(224);a=j*2.3999632297;t=2*(j+.5)/len(j)-1
    U=np.stack((np.sqrt(1-t*t)*np.cos(a),np.sqrt(1-t*t)*np.sin(a),t),axis=0)
    for ix in [168,342,484,527,594]:
        o=index[ix];m=o.matrix_world.inverted()
        shell=[]
        for ob in o.children_recursive:
            if ob.type!='MESH' or '.Mask' not in ob.name:continue
            mat=np.asarray(m@ob.matrix_world)
            pts=np.empty(len(ob.data.vertices)*3,dtype='f');ob.data.vertices.foreach_get('co',pts)
            shell.append(pts.reshape(-1,3)@mat[:3,:3].T+mat[:3,3])
        co=np.vstack(shell)
        out=np.array([co[np.argmax(co@u)] for u in U.T])
        heads[str(ix)]=np.unique(out,axis=0)
    np.savez(TMP/'silhouettes.npz',**heads)
if __name__=='__main__':
    bpy.ops.wm.open_mainfile(filepath=str(NATIVE),load_ui=False)
    export(bpy.context.scene)

