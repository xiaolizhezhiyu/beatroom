"""Build an editable native Blender performance from the runtime shot and the source sculpts."""
from pathlib import Path
import bpy, numpy as np, base64, json, math, sys, tempfile, os
from mathutils import Matrix, Quaternion, Vector
here=Path(__file__).resolve().parent
root=here.parents[1]
room=int(os.environ.get('BR_ROOM','0'))
export=Path(tempfile.gettempdir())/('beatroom-mask-capture'+('-'+str(room) if room else ''))
out=root/'Blender 角色'
out.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(here/'sculpts.blend'))
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene;scene.name='BEATROOM  •  红面具现场'
shot=json.loads((export/'concert.json').read_text('utf8'))
assert shot.get('room',0)==room
venue=['金边绒幕剧场','雨夜玻璃阁楼','黑胶客厅'][room]
scene.name='BEATROOM  •  '+venue
masters={obj.name:obj for obj in scene.objects}
for obj in masters.values():
    for old in list(obj.users_collection):old.objects.unlink(obj)
for c in list(scene.collection.children):bpy.data.collections.remove(c)
collections=[]
for name in shot['folder']+['09  |  Cinematography','10  |  Studio lighting']:
    c=bpy.data.collections.new(name);scene.collection.children.link(c);collections.append(c)
def read(sub,n):
    return json.loads((export/sub/(str(n)+'.json')).read_text('utf8'))
def unpack(s,dim=3,dtype='<f4'):
    return np.frombuffer(base64.b64decode(s),dtype=dtype).reshape((-1,dim))
def zup(v):
    return np.ascontiguousarray(np.stack([v[:,0],-v[:,2],v[:,1]],axis=1),dtype='f')
def setpose(obj,v):
    obj.rotation_mode='QUATERNION'
    obj.location=v[:3];obj.rotation_quaternion=v[3:7];obj.scale=v[7:10]
def material(m,i):
    c=tuple(m['color'])+(1,)
    mat=bpy.data.materials.new('Finish %03d   •   %s'%(i, 'lamps' if m['flat'] else 'metal' if m['metal']>.41 else 'studio'))
    mat.use_nodes=True;mat.diffuse_color=(*m['color'],m['opacity']);mat.roughness=m['rough'];mat.metallic=m['metal']
    nodes=mat.node_tree.nodes;links=mat.node_tree.links
    bsdf=nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=c
    bsdf.inputs['Metallic'].default_value=m['metal']
    bsdf.inputs['Roughness'].default_value=max(.27,m['rough'])
    bsdf.inputs['Alpha'].default_value=m['opacity']
    if 'Specular IOR Level' in bsdf.inputs:bsdf.inputs['Specular IOR Level'].default_value=.28
    tex=None
    if m['texture']>=0:
        img,rep,offset=texbank[m['texture']]
        tex=nodes.new('ShaderNodeTexImage');tex.location=(-830,188);tex.image=img
        if rep!=[1,1] or offset!=[0,0]:
            coords=nodes.new('ShaderNodeTexCoord');coords.location=(-1430,250)
            tiling=nodes.new('ShaderNodeMapping');tiling.location=(-1160,197)
            tiling.inputs['Scale'].default_value=(rep[0],rep[1],1)
            tiling.inputs['Location'].default_value=(*offset,0)
            links.new(coords.outputs['UV'],tiling.inputs['Vector']);links.new(tiling.outputs['Vector'],tex.inputs['Vector'])
        mix=nodes.new('ShaderNodeMixRGB');mix.location=(-419,227);mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;mix.inputs[1].default_value=c
        links.new(tex.outputs['Color'],mix.inputs[2]);links.new(mix.outputs[0],bsdf.inputs['Base Color'])
        if m['opacity']<1:
            factor=nodes.new('ShaderNodeMath');factor.operation='MULTIPLY';factor.inputs[1].default_value=m['opacity']
            links.new(tex.outputs['Alpha'],factor.inputs[0]);links.new(factor.outputs[0],bsdf.inputs['Alpha'])
    elif m['vc']:
        vc=nodes.new('ShaderNodeVertexColor');vc.layer_name='Color';vc.location=(-710,160)
        mul=nodes.new('ShaderNodeMixRGB');mul.location=(-430,265);mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;mul.inputs[1].default_value=c
        links.new(vc.outputs['Color'],mul.inputs[2]);links.new(mul.outputs[0],bsdf.inputs['Base Color'])
    if m['flat'] or sum(m['emissive'])>.0:
        bsdf.inputs['Emission Color'].default_value=c if m['flat'] else (*m['emissive'],1)
        # Only a real emissive map (e.g. the painted iris) should glow.
        # The cloth diffuse grain is nearly white. Connecting it to emission
        # overrides the tiny constant ambient term and bleaches every outfit.
        emit_map=m.get('emissionMap',m['texture'] if min(m['emissive'])>.95 else -1)
        if m['flat'] and tex:
            links.new(mix.outputs[0],bsdf.inputs['Emission Color'])
        elif emit_map>=0:
            light_tex=tex if tex and emit_map==m['texture'] else nodes.new('ShaderNodeTexImage')
            if light_tex!=tex:
                light_tex.image=texbank[emit_map][0];light_tex.location=(-805,-360)
            tint=nodes.new('ShaderNodeMixRGB');tint.location=(-405,-215);tint.blend_type='MULTIPLY'
            tint.inputs[0].default_value=1;tint.inputs[1].default_value=(*m['emissive'],1)
            links.new(light_tex.outputs['Color'],tint.inputs[2]);links.new(tint.outputs[0],bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value=(.48 if tex else .65 if sum(c[:3])<1 else 1.17) if m['flat'] else .49*m['gain']
    if tex and m.get('bumpMap',-1)==m['texture'] and m.get('bumpScale',0):
        bump=nodes.new('ShaderNodeBump');bump.location=(-290,-450)
        bump.inputs['Distance'].default_value=min(.0008,abs(m['bumpScale'])*.36)
        bump.inputs['Strength'].default_value=.16
        links.new(tex.outputs['Color'],bump.inputs['Height']);links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])
    if m['opacity']<1:
        mat.surface_render_method='DITHERED'
    return mat
texbank=[]
for i in range(shot['textures']):
    rec=read('textures',i)
    filename=export/('stage-%02d.png'%i)
    filename.write_bytes(base64.b64decode(rec['data']))
    tex=bpy.data.images.load(str(filename));tex.pack();texbank.append((tex,rec['repeat'],rec.get('offset',[0,0])))
mats=[material(m,i) for i,m in enumerate(shot['materials'])]
print('Materials',len(mats),'packed decals',len(texbank),flush=True)
def makegeometry(i):
    g=read('geos',i)
    pos=zup(unpack(g['pos']))
    ids=unpack(g['index'],3,'<u4').astype('<i4') if g['index'] else np.arange(len(pos),dtype='i').reshape((-1,3))
    mesh=bpy.data.meshes.new('Studio mesh · %03d'%i)
    mesh.vertices.add(len(pos));mesh.vertices.foreach_set('co',pos.ravel())
    mesh.loops.add(len(ids)*3);mesh.loops.foreach_set('vertex_index',ids.ravel())
    mesh.polygons.add(len(ids));mesh.polygons.foreach_set('loop_start',np.arange(0,len(ids)*3,3,dtype='i'))
    mesh.update(calc_edges=True)
    mesh.polygons.foreach_set('use_smooth',np.ones(len(ids),dtype=bool))
    if g['normal']:
        normals=zup(unpack(g['normal']))
        if len(normals)==len(pos) and np.isfinite(normals).all():
            mesh.normals_split_custom_set_from_vertices(normals.tolist())
    if g['uv']:
        uv=mesh.uv_layers.new(name='Fabric UV');data=unpack(g['uv'],2)
        uv.data.foreach_set('uv',np.ascontiguousarray(data[ids.ravel()]).ravel())
    if g['col']:
        col=unpack(g['col']);attribute=mesh.color_attributes.new('Color','FLOAT_COLOR','POINT')
        attribute.data.foreach_set('color',np.c_[col,np.ones(len(col))].astype('f').ravel())
    mesh.materials.append(mats[0])
    return mesh
geos=[makegeometry(i) for i in range(shot['geos'])]
print('Mesh library',len(geos),flush=True)
index=[];total=0
def make_object(item,parent,col,transform,no,instance=False):
    global total
    name=item['name'] or ('Section' if item['kind']=='GROUP' else 'Part')+' · %03d'%no
    if item.get('sculpt'):
        obj=masters[item['sculpt']]
        for modifier in obj.modifiers:
            if modifier.type=='SUBSURF':
                modifier.render_levels=1
                if item['sculpt'].endswith('.Face') or '.Mask' in item['sculpt']:modifier.show_viewport=False;modifier.show_render=False
    else:
        mesh=geos[item['geo']] if item['kind']=='MESH' and (instance or not item.get('instances')) else None
        obj=bpy.data.objects.new(name,mesh)
        if mesh is None:
            obj.empty_display_type='PLAIN_AXES';obj.empty_display_size=.043
    col.objects.link(obj)
    if not instance:obj['live_node']=no
    if obj.type=='MESH' and 'mat' in item and '.Mask' not in item.get('sculpt',''):
        obj.material_slots[0].link='OBJECT'
        obj.material_slots[0].material=mats[item['mat']]
    if '.Mask' in item.get('sculpt',''):
        assert obj.data.color_attributes.get('Coat') is not None, 'Missing Coat on '+obj.name
        obj['original_mask_finish']=obj.active_material.name
    if parent is not None:obj.parent=parent
    setpose(obj,transform)
    total+=1
    return obj
for i,item in enumerate(shot['nodes']):
    parent=index[item['parent']] if item['parent']>=0 else None
    col=collections[item['collection']]
    obj=make_object(item,parent,col,item['transform'],i)
    if item.get('instances'):
        for n,xform in enumerate(item['instances']):make_object(item,obj,col,xform,i,True)
    index.append(obj)
print('Native editable objects',total,flush=True)
scene.render.fps=shot['fps'];scene.frame_start=1;scene.frame_end=shot['count']
def channel(block,prop,values,component=0,group='Stage'):
    arr=np.asarray(values,dtype='f')
    if np.ptp(arr)<1e-6:return
    if not block.animation_data:block.animation_data_create()
    if not block.animation_data.action:
        block.animation_data.action=bpy.data.actions.new(block.name+' • Take 01')
    f=block.animation_data.action.fcurves.new(data_path=prop,index=component,action_group=group)
    if block.animation_data.action_slot is None:block.animation_data.action_slot=block.animation_data.action.slots[0]
    f.keyframe_points.add(len(arr))
    f.keyframe_points.foreach_set('co',np.c_[np.arange(1,len(arr)+1),arr].astype('f').ravel())
    for pt in f.keyframe_points:pt.interpolation='LINEAR'
    f.update()
# Replay the same optical mask as the game. Squashing the entire eyeball also
# distorts the iris and folds the moving lash into the centre of the face.
# A per-eye shader in head-local space clips only cornea, pupil and catchlights.
def eyelid(record):
    root=index[record['id']]
    eye=bpy.data.node_groups.new("Lids • "+root.name,'ShaderNodeTree')
    eye.interface.new_socket(name="Visible",in_out='OUTPUT',socket_type="NodeSocketFloat")
    keys=np.array(record['keys'])
    def node(kind,x,y):
        out=eye.nodes.new(kind);out.location=(x,y);return out
    def mathop(operation,a,b,x,y):
        n=node('ShaderNodeMath',x,y);n.operation=operation
        for socket,value in zip(n.inputs,(a,b)):
            if isinstance(value,(float,int)):socket.default_value=value
            elif value is not None:eye.links.new(value,socket)
        return n.outputs[0]
    def variable(label,i,y):
        n=node('ShaderNodeValue',-880,y);n.label=n.name=label
        out=n.outputs[0];out.default_value=keys[0,i]
        channel(eye,out.path_from_id("default_value"),keys[:,i],0,"Lid curves")
        return out
    origin=node('ShaderNodeTexCoord',-1390,595);origin.object=root
    sep=node('ShaderNodeSeparateXYZ',-1140,597);eye.links.new(origin.outputs['Object'],sep.inputs[0])
    u=mathop('MULTIPLY',sep.outputs['X'],float(keys[0,0]),-890,440)
    u2=mathop('MULTIPLY',u,u,-643,524)
    h=mathop('SUBTRACT',1,u2,-411,529)
    radius=mathop('SQRT',h,None,-198,570)
    tilt=mathop('MULTIPLY',u,variable('Angle',3,78),-588,24)
    bend=mathop('MULTIPLY',h,variable('Arc',4,-155),-185,-13)
    center=mathop('ADD',tilt,bend,56,-50)
    dy=mathop('SUBTRACT',sep.outputs['Z'],center,304,-6)
    top=mathop('MULTIPLY',radius,variable('Upper eyelid',1,-356),113,470)
    bottom=mathop('MULTIPLY',radius,variable('Lower eyelid',2,-539),113,301)
    inside_top=mathop('LESS_THAN',dy,top,521,464)
    inside_bottom=mathop('GREATER_THAN',dy,bottom,521,204)
    mask=mathop('MULTIPLY',inside_top,inside_bottom,745,378)
    group_out=node('NodeGroupOutput',949,398);eye.links.new(mask,group_out.inputs['Visible'])
    affected=0
    for part in root.children_recursive:
        if part.type!='MESH' or '-lashes-' in part.name:continue
        # Ensure the effect stays local even if a future game version shares
        # one catchlight material across multiple artists.
        slot=part.material_slots[0];m=slot.material
        if m.users>1:
            slot.link='OBJECT';slot.material=m.copy();m=slot.material
        m.name=root.name+' • optical '+str(affected+1)
        tree=m.node_tree
        clip=tree.nodes.new('ShaderNodeGroup');clip.node_tree=eye;clip.location=(-305,-612)
        tree.links.new(clip.outputs[0],tree.nodes.get('Principled BSDF').inputs['Alpha'])
        part.visible_shadow=False
        affected+=1
    assert affected>=5,(root.name,affected)
for eye in shot.get('eyes',[]):eyelid(eye)
print('Optical masks',len(shot.get('eyes',[])),flush=True)
def joint(obj,vals):
    a=np.array(vals)
    for j in range(1,len(a)):
        if a[j,3:7]@a[j-1,3:7]<0:a[j,3:7]*=-1
    for key,start,n in [('location',0,3),('rotation_quaternion',3,4),('scale',7,3)]:
        for i in range(n):channel(obj,key,a[:,start+i],i,'Blocking' if key=='location' else 'Pose')
for act in shot['animations']:
    obj=index[act['id']]
    if act['values']:joint(obj,act['values'])
    if act['shapes']:
        block=obj.data.shape_keys
        values=np.array(act['shapes'])
        for k,shape in enumerate(block.key_blocks[1:]):
            shape.value=values[0,k]
            channel(block,shape.path_from_id('value'),values[:,k],0,'Articulation')
print('Character movement, brows and lips',len(shot['animations']),flush=True)
# The wrist and arm are editable linked objects. Dynamic fingertips/string flex and
# the eyelid curve are absolute shape sequences sampled from the live rig at 24 fps.
for i in range(shot['flex']):
    rec=read('flex',i);obj=index[rec['id']]
    if obj.data.users>1:obj.data=obj.data.copy()
    obj.shape_key_add(name='Take · 001',from_mix=False)
    library=obj.data.shape_keys;library.use_relative=False
    library.key_blocks[0].interpolation='KEY_LINEAR'
    for f,pos in enumerate(rec['frames'][1:],2):
        key=obj.shape_key_add(name='Take · %03d'%f,from_mix=False);key.interpolation='KEY_LINEAR'
        key.data.foreach_set('co',zup(unpack(pos)).ravel())
    library.name=rec['name']+'  •  baked deformation'
    channel(library,'eval_time',[key.frame for key in library.key_blocks],0,'24 fps')
print('Animated hand, eyelid and string meshes',shot['flex'],flush=True)
def camera(name):
    c=bpy.data.cameras.new(name);ob=bpy.data.objects.new(name,c);collections[8].objects.link(ob)
    c.lens=36/(2*math.tan(math.radians(43/2))*16/9);c.sensor_width=36;c.clip_start=.1;c.clip_end=100
    ob.rotation_mode='QUATERNION';return ob
cine=camera('A  |  Live · camera move');scene.camera=cine
q=Quaternion((1,0,0),math.pi*.5)
for pose in shot['camera']:pose[3:7]=list(Quaternion(pose[3:7])@q)
setpose(cine,shot['camera'][0]);joint(cine,shot['camera'])
wide=camera('B  |  Whole stage');wide.location=(.1,-13.58,4.19);wide.rotation_quaternion=(Vector((0,.78,2.31))-wide.location).to_track_quat('-Z','Y');wide.data.lens=29.15
# C/D are physically framed still cameras. Both live in the native project;
# no geometry is moved for the promo views. Fit in camera space to account for
# the different distances of the rhythm section, keys and front row.
still_frame=min(scene.frame_end,160)
scene.frame_set(still_frame)
bpy.context.view_layer.update()
roster=['bear','cat','rabbit','panda','raccoon']
def head_matrix(k):return bpy.data.objects[k+'-head'].matrix_world.copy()
def still_camera(name,eye,aim,points,padding):
    cam=camera(name);cam.location=eye
    cam.rotation_quaternion=(aim-eye).to_track_quat('-Z','Y')
    cam['reference_frame']=still_frame
    local=cam.rotation_quaternion.inverted()
    uvs=[]
    for p in points:
        v=local@(p-eye)
        assert v.z<-.1
        uvs.append((v.x/-v.z,v.y/-v.z))
    u,v=np.array(uvs).T
    aspect=16/9
    width=max(np.ptp(u),np.ptp(v)*aspect)/padding
    cam.data.sensor_fit='HORIZONTAL'
    cam.data.lens=36/width
    cam.data.shift_x=(min(u)+max(u))/(2*width)
    cam.data.shift_y=(min(v)+max(v))/(2*width)
    return cam
def corners(hm,left,right,low,high,back,front):
    return [hm@Vector((x,-y,z)) for x in (left,right) for y in (back,front) for z in (low,high)]
# Read the silhouette from the actual master, including the hair tips and
# moving bill. Avoid cropping a tall quiff when its sculpt changes.
def crown_height(k,hm):
    inv=hm.inverted()
    top=.65
    for ob in scene.objects:
        if ob.type!='MESH' or not ob.name.startswith(k+'.Mask'):continue
        local=inv@ob.matrix_world
        zrow=np.asarray(local,dtype=np.float64)[2]
        xyz=np.empty(len(ob.data.vertices)*3,dtype=np.float32)
        ob.data.vertices.foreach_get('co',xyz)
        top=max(top,float((xyz.reshape(-1,3)@zrow[:3]).max()+zrow[3]))
    return top
heads=[head_matrix(k) for k in roster]
crowns=[crown_height(k,hm) for k,hm in zip(roster,heads)]
focus=sum((m.translation for m in heads),Vector((0,0,0)))/5
focus.z=1.73
bounds=[]
for k,hm,top in zip(roster,heads,crowns):
    bounds.extend(corners(hm,-.79,.79,-.51,top,-.35,.47))
    base=bpy.data.objects['artist-'+k].matrix_world
    bounds.extend(corners(base,-.63,.63,-.1,.82,-.32,.56))
ensemble=still_camera('C  |  全队 · Ensemble',focus+Vector((.42,-13.35,2.46)),focus,bounds,.884)
# Modest lens compression for the vocalist, at eye height. Focus sits between
# the eye plane and the projecting upper bill to keep the mask crisp.
hm=heads[0];size=hm.to_scale().x
front=(hm.to_3x3()@Vector((0,-1,0))).normalized()
right=(hm.to_3x3()@Vector((1,0,0))).normalized()
up=Vector((0,0,1))
look=hm.translation+size*(.21*front-.22*up)
eye=look+size*(5.45*front-1.88*right+.29*up)
bounds=corners(hm,-.71,.71,-1.03,crowns[0],-.32,.69)
hero_cam=still_camera('D  |  主唱 · Portrait',eye,look,bounds,.91)
hero_cam.data.dof.use_dof=True
focal_point=hm@Vector((0,-.555,.09))
hero_cam.data.dof.focus_distance=(eye-focal_point).dot(hero_cam.rotation_quaternion@Vector((0,0,1)))
hero_cam.data.dof.aperture_fstop=1.35
hero_cam.data.dof.aperture_blades=8
print('Portrait lenses',ensemble.data.lens,hero_cam.data.lens,'focus m',hero_cam.data.dof.focus_distance,flush=True)

def soft(name,pos,target,watts,size,col,shape='DISK'):
    lamp=bpy.data.lights.new(name,'AREA');lamp.energy=watts;lamp.color=col;lamp.shape=shape;lamp.size=size
    light=bpy.data.objects.new(name,lamp);collections[9].objects.link(light)
    light.location=pos;light.rotation_euler=(Vector(target)-light.location).to_track_quat('-Z','Y').to_euler()
    return light
soft('Key • silk',(-3.55,-4.8,6.65),(0,0,1.42),520,5.1,(1,.84,.73))
soft('Fill • pearl',(4.31,-3.8,4.43),(0,.02,1.32),345,4.1,(.66,.76,1))
soft('Cool edge',(-.25,3.05,6.27),(-.6,-.2,1.84),710,3.1,(.57,.63,1))
soft('Backdrop • soft bounce',(-4.2,2.1,2.65),(0,5.45,2.8),[260,118,162][room],3.3,[(1,.11,.035),(.21,.56,1),(1,.47,.21)][room])
if room==1:soft('Rain • window light',(-2.4,5.88,4.99),(1,-.25,1.09),520,5.8,(.24,.64,1))
if room==2:soft('Pendant • warm silk',(3.25,3.94,4.69),(1.88,2.27,.42),193,2.7,(1,.60,.29))
soft('Copper edge',(5.1,3.6,4.85),(1.55,-.4,1.99),440,2.6,(1,.54,.25))
# A tall, narrow softbox paints a controlled highlight on the lacquer.
strip=soft('Lacquer • vertical silk',(-4.35,-3.84,3.93),(-.73,-1.2,2.22),68,.61,(1,.86,.71),'RECTANGLE')
strip.data.size_y=3.3
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.123,.131,.192,1);bg.inputs['Strength'].default_value=.36
scene.render.resolution_x=1600;scene.render.resolution_y=900;scene.render.resolution_percentage=100
scene.render.engine='CYCLES';scene.cycles.samples=20;scene.cycles.use_denoising=True
scene.render.use_persistent_data=True
scene.cycles.max_bounces=4;scene.cycles.diffuse_bounces=2;scene.cycles.transparent_max_bounces=6
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
for f,label in ([(1,'01   Call'),(39,'02   Eye contact'),(91,'03   Turn to lens'),(131,'04   Point'),(187,'05   Lift')] if not room else [(1,'01   '+venue),(73,'02   '+shot['song']),(160,'03   Ensemble')]):
    if f<=scene.frame_end:scene.timeline_markers.new(label,frame=f)
sample=export/'live-take.wav'
if sample.exists():
    seq=scene.sequence_editor_create()
    sound=seq.strips.new_sound('Live · Follow the microphone',str(sample),1,1)
    sound.volume=.75
    scene.sync_mode='AUDIO_SYNC';scene.render.use_sequencer=False
    bpy.ops.file.pack_all()
scene['source_audio_seconds']=shot.get('audioStart',shot['start'])
scene['song_seconds']=shot['start']
scene['venue']=venue
scene['recording']='资源/live.m4a'
scene['editable_performance']='The performance clip starts at '+str(shot['start'])+' s. The full three sets are in the offline game.'
readme=bpy.data.texts.new('00  •  使用说明')
readme.write('BEATROOM   /   红面具现场\n\n这份工程保留了五位卡通乐手、服装、乐器、形变键、本曲布景、摄影机和灯光。\n按空格预览《'+shot['song']+'》曲内 '+str(shot['start'])+' 秒起的 '+str(round(shot['count']/shot['fps'],2))+' 秒片段。\n选择 .Mask 系列网格可单独编辑面具部件，Coat 存储顶点色。主唱下喙随发音开合，.Face 网格另保留八组面部形态键。眼睑遮罩组保留了每只眼睛的开合、弧度与倾斜动画。\nA 机为实机镜头，B 机为舞台全景。C 机为全队定妆，D 机为主唱半身特写，均以第 160 帧构图。时间轴顶部标记了演出参考帧。\n手指、睫毛、琴弦按帧烘焙，肢体动作保留局部变换。游戏内的三首完整演出以实时音频时钟驱动。\n')
scene.frame_set(1)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            region=area.spaces.active.region_3d
            if region:
                region.view_perspective='CAMERA';region.view_camera_zoom=8
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
            area.spaces.active.shading.type='MATERIAL'
            area.spaces.active.shading.use_scene_lights=True
            area.spaces.active.shading.use_scene_world=True
hero=masters.get('bear.MaskShell') or next(ob for ob in scene.objects if ob.name.startswith('bear.Mask'))
bpy.context.view_layer.objects.active=hero
hero.select_set(True)
path=out/['BEATROOM · 红面具现场.blend','BEATROOM · 雨夜玻璃阁楼.blend','BEATROOM · 黑胶客厅.blend'][room]
bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)
print('Saved',path,round(path.stat().st_size/1e6,1),'MB',flush=True)

