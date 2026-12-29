"""Portable export of the evaluated BEATROOM take. Reads only the source .blend."""
import bpy, numpy as np, json, hashlib, sys, time, re
from pathlib import Path
base=Path(__file__).resolve().parent
src=base.parent/'Blender 角色/BEATROOM · 红面具现场.blend'
ids=['Vocal','Bass','Drums','Keys','Guitar','DrumKit','StagePiano','Club']
fbx=base/'Meshes'; abc=base/'Animation'; tex=base/'Textures'
for d in (fbx,abc,tex): d.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene
s.frame_set(min(148,s.frame_end));bpy.context.view_layer.update()
meta=dict(source=src.name,sha256=hashlib.sha256(src.read_bytes()).hexdigest(),fps=s.render.fps,start=s.frame_start,end=s.frame_end,source_seconds=s.get('source_audio_seconds'),static_frame=s.frame_current,materials={},meshes={},locations={})
tracks=[strip for strip in s.sequence_editor.strips if strip.type=='SOUND']
(abc/'Live.wav').write_bytes(tracks[0].sound.packed_file.data)
mats={}; maps={}; sceneGroups=[]
def getmat(key,r,m):
    group='Metal' if m>.43 else 'Lacquer' if r<.39 else 'Matte'
    name='M_BR_'+group+('_T'+key if key else '')
    if name not in mats:
        rough,metal={'Metal':(.29,.72),'Lacquer':(.31,.09),'Matte':(.68,.02)}[group]
        mat=bpy.data.materials.new(name);mat.use_nodes=True
        nt=mat.node_tree;b=nt.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
        mat.diffuse_color=(1,1,1,1)
        if key:
            n=nt.nodes.new('ShaderNodeTexImage');n.image=maps[key];nt.links.new(n.outputs['Color'],b.inputs['Base Color'])
        else:b.inputs['Base Color'].default_value=(1,1,1,1)
        mats[name]=mat;meta['materials'][name]=dict(texture='T_BR_'+key if key else '',roughness=rough,metallic=metal)
    return mats[name]
def attr(group,name,channels,dtype='f'):
    a=np.empty(len(group)*channels,dtype=dtype);group.foreach_get(name,a);return a.reshape(-1,channels)
def prep(o):
    original=o.active_material;nt=original.node_tree;b=nt.nodes['Principled BSDF'];base=b.inputs['Base Color']
    rgb=np.array(base.default_value[:3],dtype='f')
    if base.links:
        node=base.links[0].from_node
        if node.type=='MIX_RGB':rgb=np.array(node.inputs[2].default_value[:3],dtype='f')
        else:rgb=np.ones(3,dtype='f')
    t=next((n for n in nt.nodes if n.type=='TEX_IMAGE' and n.image),None)
    key=''
    if t:
        key=re.search(r'(\d+)\.png',t.image.name)[1]
        if key not in maps:
            name=tex/('T_BR_'+key+'.png');name.write_bytes(t.image.packed_file.data)
            maps[key]=bpy.data.images.load(str(name))
    mat=getmat(key,b.inputs['Roughness'].default_value,b.inputs['Metallic'].default_value)
    if o.data.users>1:o.data=o.data.copy()
    me=o.data;layer=me.color_attributes.get('Coat') or me.color_attributes.get('Color')
    if layer and layer.domain=='POINT' and any(n.type=='VERTEX_COLOR' for n in nt.nodes):
        c=attr(layer.data,'color',4);c[:,:3]*=rgb
    else:
        c=np.ones((len(me.vertices),4),dtype='f');c[:,:3]=rgb
    while len(me.color_attributes):me.color_attributes.remove(me.color_attributes[0])
    v=me.color_attributes.new('Col','FLOAT_COLOR','POINT');v.data.foreach_set('color',c.ravel())
    me.color_attributes.active_color_index=0;me.color_attributes.render_color_index=0
    if not me.uv_layers:me.uv_layers.new(name='UV0')
    me.uv_layers.active.name='UV0'
    mapping=next((n for n in nt.nodes if n.type=='MAPPING'),None)
    if mapping:
        d=me.uv_layers.active.data;uv=attr(d,'uv',2);uv*=np.array(mapping.inputs['Scale'].default_value[:2]);d.foreach_set('uv',uv.ravel())
    o.material_slots[0].link='DATA';me.materials[0]=mat
    me.update()
for role,c in zip(ids,list(s.collection.children)[:8]):
    objects=[o for o in c.objects if o.type=='MESH' and not o.hide_render and len(o.data.polygons)>0]
    assert objects
    sceneGroups.append(objects)
    for j,o in enumerate(objects):
        old=o.name;prep(o)
        tag=old.split('.')[-1] if '.Mask' in old else 'Part'
        o.name='BR_'+role+'_'+tag+'_%03d'%j;o.data.name=o.name+'_Geo'
    print('Prepared',role,len(objects),flush=True)
bpy.context.view_layer.update()
# Export static objects in the same stage-space, deliberately use the stage origin for every file.
def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
def bounds(objects):
    coords=np.array([tuple(o.matrix_world@__import__('mathutils').Vector(c)) for o in objects for c in o.bound_box])
    return [coords.min(0).tolist(),coords.max(0).tolist()]
for role,objs in zip(ids,sceneGroups):
    copy=[];dep=bpy.context.evaluated_depsgraph_get()
    for o in objs:
        e=o.evaluated_get(dep)
        mesh=bpy.data.meshes.new_from_object(e,preserve_all_data_layers=True,depsgraph=dep)
        q=bpy.data.objects.new('Static_'+o.name,mesh);s.collection.objects.link(q)
        mesh.transform(e.matrix_world)
        if e.matrix_world.to_3x3().determinant()<0:mesh.flip_normals()
        mesh.update();copy.append(q)
    select(copy)
    if len(copy)>1:bpy.ops.object.join()
    a=bpy.context.view_layer.objects.active;a.name='SM_BR_'+role;a.data.name=a.name
    bpy.context.view_layer.update()
    target=fbx/(a.name+'.fbx')
    me=a.data;me.calc_loop_triangles()
    meta['meshes'][target.stem]=dict(parts=len(objs),triangles=len(me.loop_triangles),bounds_m=bounds([a]),materials=[m.name for m in me.materials])
    assert me.color_attributes.get('Col') and me.uv_layers.active
    result=bpy.ops.export_scene.fbx(filepath=str(target),check_existing=False,use_selection=True,object_types={'MESH'},use_mesh_modifiers=False,bake_anim=False,add_leaf_bones=False,mesh_smooth_type='FACE',use_triangles=True,colors_type='LINEAR',prioritize_active_color=True,apply_unit_scale=True,apply_scale_options='FBX_SCALE_NONE',axis_forward='-Y',axis_up='Z',path_mode='RELATIVE')
    assert 'FINISHED' in result
    print('FBX',role,target.stat().st_size,len(me.loop_triangles),flush=True)
    bpy.data.objects.remove(a,do_unlink=True)
(base/'manifest.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),'utf8')
if '--static' not in sys.argv:
    selected=sum(sceneGroups[:7],[]);select(selected)
    # Blender's Alembic writer picks up legacy face-varying byte colour layers.
    for o in selected:
        me=o.data;old=me.color_attributes.get('Col')
        corners=attr(me.loops,'vertex_index',1,'i').ravel()
        rgba=attr(old.data,'color',4)[corners]
        me.color_attributes.remove(old)
        v=me.color_attributes.new('Col','BYTE_COLOR','CORNER')
        v.data.foreach_set('color',rgba.ravel())
        me.color_attributes.active_color_index=0;me.color_attributes.render_color_index=0;me.update()
    bpy.context.view_layer.update()
    # Keep the original Blender distances in meters in the cache.
    for fr in [1,min(148,s.frame_end),s.frame_end]:
        s.frame_set(fr);bpy.context.view_layer.update()
        meta['locations'][str(fr)]={o.name:list(o.matrix_world.translation) for o in selected if 'MaskShell' in o.name}
    s.frame_set(1);bpy.context.view_layer.update()
    target=abc/'GC_BR_Live.abc'
    print('Exporting animation',len(selected),s.frame_end,flush=True)
    result=bpy.ops.wm.alembic_export(filepath=str(target),start=s.frame_start,end=s.frame_end,check_existing=False,selected=True,flatten=True,uvs=True,packuv=False,normals=True,vcolors=True,face_sets=True,subdiv_schema=False,apply_subdiv=False,curves_as_mesh=True,use_instancing=False,global_scale=1,triangulate=True,export_hair=False,export_particles=False,export_custom_properties=False,as_background_job=False,evaluation_mode='RENDER')
    assert 'FINISHED' in result
    meta['cache']=dict(name=target.name,bytes=target.stat().st_size,parts=len(selected))
    print('Cache',meta['cache'],flush=True)
(base/'manifest.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),'utf8')

