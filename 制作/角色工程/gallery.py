"""Blender / look development. A separate, editable product stage for the five sculpts."""
import bpy,math,sys,os,tempfile
from pathlib import Path
from mathutils import Vector
from math import radians,pi,sin,cos
here=Path(__file__).resolve().parent
dest=here.parents[1]/'Blender 角色'
bpy.ops.wm.open_mainfile(filepath=str(here/'sculpts.blend'))
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene;s.name="02  /  Lacquer studies"
s.world.use_nodes=True
w=s.world.node_tree.nodes.get('Background')
w.inputs['Color'].default_value=(.052,.065,.099,1);w.inputs['Strength'].default_value=.32
def mat(name,color,rough=.46,metal=0):
    a=bpy.data.materials.new(name);a.use_nodes=True
    b=a.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    return a
brass=mat('Champagne nickel',(.61,.34,.12),.28,.77)
gun=mat('Graphite · honed',(.021,.026,.032),.29,.48)
paint=mat('Black oxide',(.012,.013,.016),.46,.12)
wall=mat('Cove · warm slate',(.042,.033,.036),.62)
typeMat=mat('Pale gold · print',(.86,.65,.4),.34,.32)
shelf=bpy.data.collections.new('06  /  Plinths and nameplates');s.collection.children.link(shelf)
for ob in list(s.objects):
    if '.Mask' not in ob.name:bpy.data.objects.remove(ob,do_unlink=True)
def put(o,c):
    for old in list(o.users_collection):old.objects.unlink(o)
    c.objects.link(o);return o
def disc(name,x,y,z,r,h,finish,bev):
    bpy.ops.mesh.primitive_cylinder_add(vertices=112,radius=r,depth=h,location=(x,y,z))
    o=put(bpy.context.object,shelf);o.name=name;o.data.materials.append(finish)
    for f in o.data.polygons:f.use_smooth=True
    b=o.modifiers.new('Machined fillet','BEVEL');b.width=bev;b.segments=5
    o.modifiers.new('Face normals','WEIGHTED_NORMAL')
    return o
def label(st,x,y,z,size):
    d=bpy.data.curves.new(st,'FONT');d.body=st;d.align_x='CENTER';d.align_y='CENTER';d.size=size;d.space_character=1.28;d.extrude=.0005
    font=Path('C:/Windows/Fonts/arialbd.ttf')
    if font.exists():
        if not bpy.data.fonts.get('Arial Bold'):bpy.data.fonts.load(str(font),check_existing=True)
        d.font=bpy.data.fonts.load(str(font),check_existing=True)
    o=bpy.data.objects.new(st,d);shelf.objects.link(o);o.location=(x,y,z);o.rotation_euler.x=pi/2;o.data.materials.append(typeMat)
    return o
family=['bear','cat','rabbit','panda','raccoon']
roles=['VOCAL','BASS','DRUMS','KEYS','GUITAR']
stops=[(0,-.48,1.17,-5,1.04),(-1.31,.07,1.025,24,.9),(-2.68,.53,1.11,51,.9),(1.31,.07,1.025,-24,.9),(2.68,.53,1.11,-55,.9)]
for slot,(x,y,z,degrees,u) in enumerate(stops):
    kind=family[slot];p=bpy.data.objects.new('0'+str(slot+1)+'  /  '+roles[slot],None)
    col=bpy.data.objects[kind+'.MaskShell'].users_collection[0];col.objects.link(p)
    for ob in list(col.objects):
        if ob==p:continue
        ob.location-=Vector(((slot-2)*1.88,0,2.02));ob.parent=p
        if ob.name.endswith('Jaw'):ob.rotation_euler.x=.048
    p.location=(x,y,z);p.scale=(u*.862,u*.939,u)
    p.empty_display_size=.119
    for fr,deg in [(1,degrees),(49,degrees+90),(97,degrees+180),(145,degrees+270),(193,degrees+360)]:
        p.rotation_euler.z=radians(deg);p.keyframe_insert('rotation_euler',index=2,frame=fr)
    for fc in p.animation_data.action.fcurves:
        for kp in fc.keyframe_points:kp.interpolation='LINEAR'
    R=.539 if slot==0 else .469
    disc('Base  •  '+roles[slot],x,y,.101,R,.197,gun,.018)
    disc('Lower ring',x,y,.032,R+.001,.009,brass,.002)
    disc('Top ring',x,y,.194,R-.014,.014,brass,.0035)
    disc('Top plate',x,y,.208,R-.026,.021,paint,.005)
    disc('Spindle',x,y,.437,.081,.539,gun,.006)
    disc('Spindle bushing',x,y,.249,.139,.066,brass,.009)
    disc('Spindle foot',x,y,.304,.101,.063,paint,.007)
    disc('Neck',x,y,z-.57*u,.157,.141,paint,.011)
    label('0'+str(slot+1)+'   /   '+roles[slot],x,y-R-.003,.111,.056 if slot else .063)
# Continuous cyclorama, quiet reflected colour on the lacquer and a strip of light on both edges.
path=[(-9,0),(1.9,0)]+[(1.9+1.75*sin(a*pi/64),1.75-1.75*cos(a*pi/64)) for a in range(1,33)]+[(3.65,9)]
mesh=bpy.data.meshes.new('Sweep');mesh.from_pydata([(x,y,z) for y,z in path for x in (-14,14)],[],[(i,i+1,i+3,i+2) for i in range(0,len(path)*2-2,2)])
ob=bpy.data.objects.new('Seamless paper',mesh);shelf.objects.link(ob);mesh.materials.append(wall)
for poly in mesh.polygons:poly.use_smooth=True
def area(name,origin,target,power,width,height,color):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='RECTANGLE';d.size=width;d.size_y=height;d.color=color
    o=bpy.data.objects.new(name,d);shelf.objects.link(o);o.location=origin;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
area('Soft key',(-3.8,-3.3,4.53),(0,0,.82),415,3.6,2.15,(1,.81,.67))
area('Front card',(.68,-4.9,2.62),(0,0,.87),116,2.82,2.13,(1,.89,.82))
area('Blue rim',(3.66,-.25,3.55),(.8,0,1),298,.42,3.68,(.59,.71,1))
area('Amber rim',(-2.9,1.99,2.88),(-1,0,1),259,.42,3.53,(1,.51,.25))
area('Overhead',(0,1.9,4.8),(0,0,.68),328,4.41,1.06,(1,.84,.74))
area('Red bounce',(0,1,1.18),(0,3.65,1.26),85,1.67,.71,(1,.13,.049))
def cam(name,pos,aim,lens):
    d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);shelf.objects.link(o);o.location=pos;o.rotation_euler=(Vector(aim)-o.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;return o
s.camera=cam('A  /  Lineup',(0,-10.78,2.44),(0,0,1.005),58.0)
cam('B  /  Lacquer',(-1.68,-4.21,1.48),(0,-.62,1.17),59)
cam('C  /  Side',(3.56,-2.93,1.95),(0,-.48,1.17),64)
s.frame_start=1;s.frame_end=192;s.render.fps=24;s.frame_set(1)
s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.max_bounces=5;s.cycles.use_denoising=True
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.render.resolution_x=2880;s.render.resolution_y=1216;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB';s.render.film_transparent=False
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            v=a.spaces.active;v.region_3d.view_perspective='CAMERA';v.overlay.show_overlays=False;v.shading.type='MATERIAL';v.shading.use_scene_lights=True;v.shading.use_scene_world=True
for ob in s.objects:ob.select_set(False)
bpy.context.view_layer.objects.active=bpy.data.objects['bear.MaskShell'];bpy.context.view_layer.objects.active.select_set(True)
bpy.ops.file.pack_all()
s.render.filepath='//面罩陈列.png'
if '--proof' not in sys.argv:bpy.ops.wm.save_as_mainfile(filepath=str(dest/'BEATROOM · 五人面具转台.blend'),compress=True)
pref=bpy.context.preferences.addons['cycles'].preferences;pref.compute_device_type='OPTIX';pref.get_devices()
for d in pref.devices:d.use=d.type=='OPTIX'
if any(d.use for d in pref.devices):s.cycles.device='GPU'
if '--proof' in sys.argv:s.cycles.samples=5;s.render.resolution_percentage=43
s.render.filepath=str(Path(tempfile.gettempdir())/'br-mask-line.png' if '--proof' in sys.argv else dest/'红面具现场 · 面具陈列.png')
bpy.ops.render.render(write_still=True)

