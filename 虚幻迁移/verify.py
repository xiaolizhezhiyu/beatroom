"""Round-trip FBX and Alembic in a fresh Blender instance. Not an Unreal runtime test."""
import bpy, json, sys, wave, numpy as np
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent
meta=json.loads((root/'manifest.json').read_text('utf8'))
out={'reader':bpy.app.version_string,'unreal_tested':False,'fbx':{}}
def bounds(o):
    a=np.array([list(o.matrix_world@Vector(c)) for c in o.bound_box])
    return np.array([a.min(0),a.max(0)])
for name,desc in meta['meshes'].items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(root/'Meshes'/(name+'.fbx')),use_anim=False,colors_type='LINEAR')
    objs=[o for o in bpy.context.scene.objects if o.type=='MESH']
    assert len(objs)==1
    o=objs[0];me=o.data
    me.calc_loop_triangles();n=len(me.loop_triangles)
    c=me.color_attributes.active_color
    assert c and me.uv_layers.active and n==desc['triangles'],(name,c,len(me.uv_layers),n,desc['triangles'])
    rgba=np.empty(len(c.data)*4,dtype='f');c.data.foreach_get('color',rgba);rgb=rgba.reshape(-1,4)[:,:3]
    d=float(np.abs(bounds(o)-desc['bounds_m']).max())
    assert d<.001 and np.isfinite(rgb).all(),(name,d)
    if 'Vocal' in name:assert np.sum((rgb[:,0]>.5)&(rgb[:,1]<.03))>2000
    out['fbx'][name]=dict(triangles=n,max_bounds_error_m=d,uv=len(me.uv_layers),color=c.name,slots=len(me.materials))
    print(name,out['fbx'][name],flush=True)
with wave.open(str(root/'Animation/Live.wav'),'rb') as f:
    out['wav']={'channels':f.getnchannels(),'sample_rate':f.getframerate(),'seconds':f.getnframes()/f.getframerate()}
assert abs(out['wav']['seconds']-(meta['end']-meta['start']+1)/meta['fps'])<.05
if '--static' not in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.render.fps=meta['fps']
    bpy.ops.wm.alembic_import(filepath=str(root/'Animation/GC_BR_Live.abc'),set_frame_range=True,as_background_job=False,validate_meshes=False)
    objs=[o for o in s.objects if o.type=='MESH']
    masks=[o for o in objs if 'MaskShell' in o.name]
    print('cache',len(objs),len(masks),s.frame_start,s.frame_end,'materials',len(bpy.data.materials),flush=True)
    print('Masks',[(o.name,len(o.data.uv_layers),len(o.data.color_attributes)) for o in masks])
    assert len(objs)==meta['cache']['parts'] and len(masks)==5
    assert all(o.data.color_attributes and o.data.uv_layers for o in objs)
    assert [s.frame_start,s.frame_end]==[meta['start'],meta['end']]
    err=[];motion=[]
    for f,expected in meta['locations'].items():
        s.frame_set(int(f));bpy.context.view_layer.update()
        for o in masks:
            actual=list(o.matrix_world.translation)
            if o.name in expected:err.append(float(np.max(np.abs(np.array(actual)-expected[o.name]))))
            if 'Vocal' in o.name:motion.append(actual)
    print('positions',motion,'error',max(err,default=None),flush=True)
    assert len(err)==len(masks)*3 and max(err)<.001
    assert np.ptp(np.array(motion),axis=0).max()>.2
    out['cache']=dict(mesh_parts=len(objs),masks=len(masks),frames=[s.frame_start,s.frame_end],vocal_m=motion,max_error_m=max(err),mesh_with_vertex_color=sum(bool(o.data.color_attributes) for o in objs),mesh_with_uv=sum(bool(o.data.uv_layers) for o in objs))
(root/('checks-static.json' if '--static' in sys.argv else 'checks.json')).write_text(json.dumps(out,indent=2),'utf8')
print('Verified',flush=True)

