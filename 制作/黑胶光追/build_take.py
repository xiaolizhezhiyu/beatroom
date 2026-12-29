"""Bake the complete vinyl session into a native Blender 4.5 scene. The short study is read-only."""
from pathlib import Path
import bpy, json, tempfile, time, math, os, sys, numpy as np
from mathutils import Quaternion, Vector
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
TMP = Path(os.environ.get('BR_VINYL_CACHE',Path(tempfile.gettempdir())/'br-vinyl-rt'))
SRC = TMP/'animation'
NATIVE = TMP/'full-take.blend'
FINAL = ROOT/'Blender 角色'/'数钱的女孩 · 黑胶客厅全曲.blend'
def note(*args):
    print(*args,flush=True)
def load_data():
    p=json.loads((SRC/'plan.json').read_text(encoding='utf8'))
    take=json.loads((SRC/'concert.json').read_text(encoding='utf8'))
    motion=np.memmap(SRC/'motion.f32',dtype='<f4',mode='r',shape=(p['count'],p['stride']))
    assert p['count']==3817 and p['fps']==25 and take['song']==p['song'] and len(p['lids'])==10
    return p,take,motion
def clear(block):
    if block.animation_data:
        assert not block.animation_data.drivers,block.name
        block.animation_data_clear()
def channel(block,prop,values,component=0,group='Pose',allow_flat=False):
    data=np.asarray(values,dtype='f')
    if not allow_flat and np.ptp(data)<1e-7:return
    if not block.animation_data:block.animation_data_create()
    if not block.animation_data.action:
        block.animation_data.action=bpy.data.actions.new(block.name+' • Vinyl')
    act=block.animation_data.action
    fc=act.fcurves.new(data_path=prop,index=component,action_group=group)
    if block.animation_data.action_slot is None:block.animation_data.action_slot=act.slots[0]
    # Exact slabs of still animation need no redundant keys. Preserve the first/last
    # sample of every hold so that hand release, blinking and seat changes stay exact.
    use=np.ones(len(data),dtype=bool)
    if len(data)>2:use[1:-1]=((data[1:-1]!=data[:-2]) | (data[1:-1]!=data[2:]))
    n=int(use.sum())
    points=fc.keyframe_points;points.add(n)
    xy=np.empty((n,2),dtype='f');xy[:,0]=np.nonzero(use)[0]+1;xy[:,1]=data[use]
    points.foreach_set('co',xy.ravel())
    code=bpy.types.Keyframe.bl_rna.properties['interpolation'].enum_items['LINEAR'].value
    points.foreach_set('interpolation',np.full(n,code,dtype=np.int32))
    fc.update()
def joint(o,values):
    a=np.array(values,dtype='f',copy=True)
    q=a[:,3:7]
    signs=np.cumprod(np.where((q[1:]*q[:-1]).sum(axis=1)<0,-1,1))
    q[1:]*=signs[:,None]
    o.rotation_mode='QUATERNION'
    for prop,i,dim in [('location',0,3),('rotation_quaternion',3,4),('scale',7,3)]:
        setattr(o,prop,a[0,i:i+dim])
        for j in range(dim):
            channel(o,prop,a[:,i+j],j,('Blocking' if i==0 else 'Pose'))
def zup(vertices):
    x=vertices.reshape((-1,3))
    return np.ascontiguousarray(np.stack((x[:,0],-x[:,2],x[:,1]),axis=1),dtype='f').ravel()
def unreferenced():
    for collection in [bpy.data.actions,bpy.data.sounds]:
        for item in list(collection):
            if item.users==0:collection.remove(item)
def index_of(s):return {o['live_node']:o for o in s.objects if 'live_node' in o}
def bake():
    begin=time.monotonic()
    p,take,motion=load_data()
    bpy.ops.wm.open_mainfile(filepath=str(ROOT/'Blender 角色'/'BEATROOM · 黑胶客厅.blend'),load_ui=False)
    bpy.context.preferences.filepaths.save_version=0
    s=bpy.context.scene
    s.frame_set(1)
    s.render.fps=p['fps'];s.render.fps_base=1
    s.frame_start=1;s.frame_end=p['count'];s.frame_step=1
    s.name='数钱的女孩  •  黑胶客厅'
    s.timeline_markers.clear()
    idx=index_of(s)
    assert len(idx)==len(take['nodes'])
    for r in p['curves']:
        o=idx[r['id']];k=r['offset']
        clear(o);joint(o,motion[:,k:k+10])
        if r['shapes']:
            data=o.data.shape_keys
            assert data and data.use_relative and len(data.key_blocks)==r['shapes']+1
            clear(data)
            for j,shape in enumerate(data.key_blocks[1:]):
                vals=motion[:,r['morph']+j]
                shape.value=vals[0]
                channel(data,shape.path_from_id('value'),vals,0,'Articulation')
    note('Joints and face controls',round(time.monotonic()-begin,2))
    for r in p['lids']:
        o=idx[r['id']]
        tree=bpy.data.node_groups['Lids • '+o.name];clear(tree)
        for j,n in enumerate(('Upper eyelid','Lower eyelid','Angle','Arc'),1):
            vals=motion[:,r['offset']+j]
            socket=tree.nodes[n].outputs[0];socket.default_value=vals[0]
            channel(tree,socket.path_from_id('default_value'),vals,0,'Eyelids')
    for r in p['flexes']:
        o=idx[r['id']];mesh=o.data
        assert mesh.users==1 and len(mesh.vertices)*3==r['length'] and o.name==r['name']
        if mesh.shape_keys:
            clear(mesh.shape_keys);o.shape_key_clear()
        k=r['offset']
        pts=motion[:,k:k+r['length']].reshape((p['count'],-1,3))
        co=np.ascontiguousarray(np.stack((pts[:,:,0],-pts[:,:,2],pts[:,:,1]),axis=2),dtype='f').reshape((len(pts),-1))
        mesh.vertices.foreach_set('co',co[0]);mesh.update()
        # Match each individual captured vertex, including the first sample.
        times=np.empty(len(pts),dtype='f')
        for i,v in enumerate(co):
            key=o.shape_key_add(name='Vinyl · %04d'%(i+1),from_mix=False)
            if not i:
                lib=mesh.shape_keys;lib.use_relative=False
                lib.name=o.name+' • 25 fps'
            key.interpolation='KEY_LINEAR';key.data.foreach_set('co',v);times[i]=key.frame
        assert np.all(np.diff(times)>0) and times[-1]<1048574
        channel(lib,'eval_time',times,0,'Performance')
        note('Baked',o.name,len(lib.key_blocks),round(time.monotonic()-begin,2))
    cam=s.camera;clear(cam);clear(cam.data)
    k=p['cam'];live=motion[:,k:k+10].copy();rot=Quaternion((1,0,0),math.pi/2)
    for a in live:a[3:7]=list(Quaternion(a[3:7])@rot)
    joint(cam,live)
    s.sequence_editor_clear();unreferenced()
    seq=s.sequence_editor_create()
    strip=seq.strips.new_sound('数钱的女孩  •  现场原声',str(SRC/'live-take.wav'),1,1)
    strip.volume=1
    s.sync_mode='AUDIO_SYNC';s.render.use_sequencer=False
    s['recording']='资源/live.m4a'
    s['source_audio_seconds']=float(p['start']);s['song_seconds']=0.0
    s['editable_performance']='Full session • 25 fps • 3817 individual poses / hand deformations'
    s['render_profile']='Cycles • 1920 × 1080 • AgX'
    bpy.ops.file.pack_all()
    assert strip.sound.packed_file and strip.sound.packed_file.size>29000000
    s.frame_set(1);bpy.context.view_layer.update()
    for ar in bpy.data.screens:
        for region in ar.areas:
            if region.type=='VIEW_3D':
                sp=region.spaces.active
                sp.region_3d.view_perspective='CAMERA';sp.region_3d.view_camera_zoom=4
                sp.overlay.show_overlays=False;sp.shading.type='MATERIAL'
                sp.shading.use_scene_lights=sp.shading.use_scene_world=True
    bpy.ops.wm.save_as_mainfile(filepath=str(NATIVE),compress=True)
    note('Saved',NATIVE,NATIVE.stat().st_size,round(time.monotonic()-begin,2))
def validate(path):
    p,take,motion=load_data()
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False)
    s=bpy.context.scene;idx=index_of(s)
    assert s.frame_end==len(motion) and s.render.fps==25 and len(idx)==len(take['nodes'])
    assert not [i.name for i in bpy.data.images if i.source=='FILE' and not i.packed_file]
    audio=[v for v in s.sequence_editor.strips if v.type=='SOUND']
    assert len(audio)==1 and audio[0].sound.packed_file and audio[0].frame_final_duration>=s.frame_end
    max_pose=max_mesh=max_lid=0;checked=0
    for i in [0,1,16,52,578,820,1240,1908,2222,3040,3507,3816]:
        s.frame_set(i+1);graph=bpy.context.evaluated_depsgraph_get()
        for r in p['curves']:
            o=idx[r['id']];k=r['offset']
            true=motion[i,k:k+10]
            test=np.array([*o.location,*o.rotation_quaternion,*o.scale])
            if true[3:7]@test[3:7]<0:test[3:7]*=-1
            max_pose=max(max_pose,float(np.abs(true-test).max()));checked+=1
            if r['shapes']:
                m=r['morph'];vals=[v.value for v in o.data.shape_keys.key_blocks[1:]]
                max_pose=max(max_pose,float(np.abs(motion[i,m:m+r['shapes']]-vals).max()))
        for r in p['lids']:
            tree=bpy.data.node_groups['Lids • '+idx[r['id']].name]
            for j,n in enumerate(('Upper eyelid','Lower eyelid','Angle','Arc'),1):
                max_lid=max(max_lid,abs(float(motion[i,r['offset']+j])-tree.nodes[n].outputs[0].default_value))
        for r in p['flexes']:
            o=idx[r['id']];k=r['offset']
            assert len(o.data.shape_keys.key_blocks)==len(motion)
            ev=o.evaluated_get(graph)
            coords=np.empty(r['length'],dtype='f');ev.data.vertices.foreach_get('co',coords)
            diff=float(np.max(np.abs(zup(motion[i,k:k+r['length']])-coords)))
            max_mesh=max(max_mesh,diff)
            if diff>.0002:note('DEFORMATION',o.name,i,diff,o.data.shape_keys.eval_time)
    report=dict(poses=checked,max_pose=max_pose,max_deform=max_mesh,max_eyelid=max_lid,packed_audio=audio[0].sound.packed_file.size,frames=s.frame_end,fps=s.render.fps)
    note(report)
    assert max(max_mesh,max_lid,max_pose)<.0002, report
    (TMP/'native-qa.json').write_text(json.dumps(report,indent=2),encoding='utf8')
if __name__=='__main__':
    if '--check-final' in sys.argv:validate(FINAL)
    elif '--check' in sys.argv:validate(NATIVE)
    else:bake()

