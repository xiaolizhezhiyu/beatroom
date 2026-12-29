"""Finish the full-length 3D session. Supplement the native study, never overwrite it."""
import sys,math,os,json,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_take import bpy,np,Quaternion,Vector,TMP,ROOT,FINAL,NATIVE,index_of,channel,joint,clear,unreferenced,note
from render_frames import profile
from director import shots,starts,rail,N,SHOTS,targets
from mathutils import Matrix
def collection(s,name):
    c=bpy.data.collections.new(name);s.collection.children.link(c);return c
def gaffer(s):
    # Keep the same warm practicals as the interactive set. The large sources now
    # give the lacquer a clean edge while a second pool reads around each performer.
    ambient=s.world.node_tree.nodes['Background']
    ambient.inputs['Strength'].default_value=.32
    lights=collection(s,'11  |  黑胶厅 · 灯光')
    def aim(o,target):
        o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
    def silk(name,pos,target,watts,size,col,rect=0):
        lamp=bpy.data.lights.new(name,'AREA');lamp.energy=watts;lamp.color=col;lamp.shape='DISK';lamp.size=size
        if rect:lamp.shape='RECTANGLE';lamp.size_y=rect
        o=bpy.data.objects.new(name,lamp);lights.objects.link(o);o.location=pos;aim(o,target)
        return lamp
    def bulb(name,pos,watts,size,col):
        lamp=bpy.data.lights.new(name,'POINT');lamp.energy=watts;lamp.color=col;lamp.shadow_soft_size=size
        o=bpy.data.objects.new(name,lamp);lights.objects.link(o);o.location=pos;return lamp
    def modify(name,watts,col):
        l=bpy.data.objects[name].data;l.energy=watts;l.color=col;return l
    main=modify('Key • silk',424,(1.,.735,.525));main.size=4.35
    sky=modify('Fill • pearl',211,(.58,.725,1.));sky.size=3.85
    rim=modify('Cool edge',499,(.51,.63,1.));rim.size=3.0
    bounce=modify('Backdrop • soft bounce',116,(1.,.41,.137))
    modify('Pendant • warm silk',153,(1.,.535,.219))
    modify('Copper edge',372,(1.,.443,.144))
    modify('Lacquer • vertical silk',55,(1.,.8,.6))
    hair=silk('01 · 轮廓 · 琥珀',(-1.9,1.68,4.9),(.22,-1.55,1.96),213,1.88,(1.,.504,.218),.57)
    face=silk('02 · 眼神光',(.86,-5.02,3.11),(0,-1.59,2.0),42,1.3,(1.,.86,.72),.73)
    side=silk('03 · 吧台柔光',(-5.2,.57,4.36),(-3.0,-1.35,1.63),103,1.35,(1.,.55,.27),1.67)
    silk('04 · 键盘轮廓',(5.24,1.73,4.64),(4.21,-.15,1.25),94,1.25,(1.,.55,.263))
    silk('05 · 琴弦反光',(2.06,1.76,3.3),(2.56,3.62,1.43),38,1.7,(1.,.727,.468),.42)
    for side in (-1,1):
        bulb('壁灯 · %d'%side,(5.46*side,5.04,4.11),14,.39,(1.,.417,.127))
        bulb('唱片柜 · %d'%side,(3.49*side,4.65,4.48),22,.49,(1.,.48,.18))
    bulb('落地灯 · 奶油',(5.65,1.68,2.66),34,.39,(1.,.543,.23))
    bulb('边几 · 向日葵',(-6.33,1.43,1.41),20,.24,(1.,.58,.27))
    for m in bpy.data.materials:
        if not m.use_nodes:continue
        bsdf=m.node_tree.nodes.get('Principled BSDF')
        if not bsdf:continue
        for n,v in [(198,1.55),(211,2.29),(174,.59),(179,.59),(191,1.56),(193,.025)]:
            if m.name.startswith('Finish %03d '%n):bsdf.inputs['Emission Strength'].default_value=v
        if 'optical 1' in m.name:bsdf.inputs['Emission Strength'].default_value=.325
        # Turned bronze, nickel hardware and lacquer should not read like the white drumheads.
        if m.name.startswith('Finish '):
            number=int(m.name.split()[1])
            def tint(rgb):
                pin=bsdf.inputs['Base Color']
                if pin.links:
                    mul=pin.links[0].from_node
                    if mul.type=='MIX_RGB':mul.inputs[1].default_value=(*rgb,1.)
                else:pin.default_value=(*rgb,1.)
            if number==8:
                tint((.73,.547,.285))
                bsdf.inputs['Metallic'].default_value=.858;bsdf.inputs['Roughness'].default_value=.34
                if 'Anisotropic IOR Level' in bsdf.inputs:bsdf.inputs['Anisotropic IOR Level'].default_value=.26
            if number in (7,11,83,148):
                bsdf.inputs['Metallic'].default_value=.855;bsdf.inputs['Roughness'].default_value=.27
                if number==7:tint((.46,.49,.53))
            if number in (2,10):tint((.55,.494,.387) if number==2 else (.605,.484,.316))
            if number in (1,79,138,157,165):
                bsdf.inputs['Coat Weight'].default_value=.23;bsdf.inputs['Coat Roughness'].default_value=.25
            if number==193:tint((.8,.747,.686))
            if number==0:tint((.89,.84,.79))
    # One slow lighting cue per phrase. The power never follows sample noise or
    # single hits. Intensity easing is baked to avoid a jump at the chorus.
    fst=np.arange(N)/25.
    def dim(lamp,anchors):
        times=np.array([x[0] for x in anchors]);power=np.array([x[1] for x in anchors])
        j=np.searchsorted(times,fst,side='right').clip(1,len(times)-1)
        u=((fst-times[j-1])/(times[j]-times[j-1])).clip(0,1)
        y=lamp.energy*(power[j-1]+(power[j]-power[j-1])*u*u*(3-2*u))
        channel(lamp,'energy',y,group='Lighting cues')
    dim(main,[(0,.84),(13,.88),(25.4,1.05),(41,1.02),(48,.93),(78,.98),(92,1.03),(99,.86),(106,.84),(110,1.04),(131,1.02),(145,.81),(152,.77)])
    dim(hair,[(0,.69),(14,.78),(25.5,1.21),(40,1.15),(52,.97),(73,1.08),(88,.87),(93,1.15),(101,.72),(108,.8),(111,1.17),(131,1.24),(145,.68),(152,.62)])
    dim(rim,[(0,.83),(18,.95),(26,1.06),(45,1.02),(61,.9),(72,1.06),(96,1.12),(103,1.20),(110,.98),(131,1.08),(145,.79),(152,.75)])
def room(s):
    shell=collection(s,'12  |  黑胶厅 · 侧墙及吸音板')
    # The miniature's gaming badge gets cropped below the frame line on a low dolly.
    index_of(s)[1123].hide_render=True
    def finish(name,color,roughness=.55,metal=0.,glow=0):
        m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF')
        m.diffuse_color=(*color,1.);b.inputs['Base Color'].default_value=(*color,1.)
        b.inputs['Roughness'].default_value=roughness;b.inputs['Metallic'].default_value=metal
        if glow:b.inputs['Emission Color'].default_value=(*color,1.);b.inputs['Emission Strength'].default_value=glow
        return m
    dark=finish('Wall · deep oxblood',(.046,.014,.009),.75)
    felt=finish('Wall · acoustic felt',(.019,.008,.006),.96)
    wood=finish('Wall · walnut ribs',(.142,.045,.014),.56)
    copper=finish('Trim · brushed brass',(.4,.17,.036),.35,.66)
    gold=finish('Trim · dim amber',(1.,.432,.144),.44,.18,.73)
    cube=bpy.data.meshes.new('Cabinet · core')
    cube.from_pydata([(-.5,-.5,-.5),(.5,-.5,-.5),(.5,.5,-.5),(-.5,.5,-.5),(-.5,-.5,.5),(.5,-.5,.5),(.5,.5,.5),(-.5,.5,.5)],[],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    cube.update();cube.materials.append(felt)
    def box(name,P,size,mat):
        o=bpy.data.objects.new(name,cube);shell.objects.link(o);o.location=P;o.scale=size
        o.material_slots[0].link='OBJECT';o.material_slots[0].material=mat;return o
    box('Rear acoustic wall',(0,6.69,3.46),(18.95,.12,8.16),dark)
    box('Studio ceiling',(0,.82,7.35),(18.7,12.63,.12),felt)
    box('Dark apron',(0,-.16,-.68),(19.0,15.75,.1),felt)
    for direction in (-1,1):
        x=direction
        box('Side baffle',(x*8.57,.78,3.37),(.17,11.78,8.14),felt)
        for j in range(37):
            y=6.48-.291*j
            box('Walnut slat',(x*8.43,y,3.49),(.1,.141,7.22),wood if j%4 else dark)
        for j in range(7):
            y=6.15-1.66*j
            box('Brass edge',(x*8.36,y,3.55),(.04,.033,7.01),copper)
            if j in [1,4]:box('Amber reveal',(x*8.337,y-.07,3.55),(.02,.034,6.96),gold)
        for z in (.13,6.95):box('Wall rail',(x*8.315,1.44,z),(.072,10.13,.103),wood)
def stage_camera(col,num,a,b,row):
    name='%02d  |  %s'%(num+1,row[1]);d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);col.objects.link(o)
    d.sensor_fit='HORIZONTAL';d.sensor_width=36.;d.clip_start=.075;d.clip_end=125;d.display_size=.37
    d.dof.use_dof=True;d.dof.aperture_blades=9;d.dof.aperture_rotation=.14;d.dof.aperture_ratio=1.
    o.rotation_mode='QUATERNION'
    R=rail(num);values=np.ones((b-a,10),'f');values[:,:3]=R['pos']
    for k in range(b-a):
        mat=Matrix((R['right'][k],R['up'][k],R['back'][k])).transposed();values[k,3:7]=list(mat.to_quaternion())
    def keys(block,path,vals,i,group):
        if np.ptp(vals)<1e-7:return
        if not block.animation_data:block.animation_data_create()
        if not block.animation_data.action:block.animation_data.action=bpy.data.actions.new(block.name+' • Rail')
        act=block.animation_data.action
        fc=act.fcurves.new(data_path=path,index=i,action_group=group)
        if block.animation_data.action_slot is None:block.animation_data.action_slot=act.slots[0]
        m=fc.keyframe_points;m.add(b-a)
        m.foreach_set('co',np.c_[np.arange(a+1,b+1),vals].astype('f').ravel())
        line=bpy.types.Keyframe.bl_rna.properties['interpolation'].enum_items['LINEAR'].value
        m.foreach_set('interpolation',np.full(b-a,line,dtype='i'));fc.update()
    q=values[:,3:7]
    q[1:]*=np.cumprod(np.where((q[1:]*q[:-1]).sum(axis=1)<0,-1,1))[:,None]
    o.location=values[0,:3];o.rotation_quaternion=values[0,3:7]
    for j in range(3):keys(o,'location',values[:,j],j,'Rail')
    for j in range(4):keys(o,'rotation_quaternion',values[:,3+j],j,'Rail')
    d.lens=R['lens'][0];d.dof.focus_distance=R['focus'][0];d.dof.aperture_fstop=R['stop'][0]
    for prop,k in [('lens','lens'),('dof.focus_distance','focus'),('dof.aperture_fstop','stop')]:
        keys(d,prop,R[k],0,'Focus')
    o['film_range']=[a+1,b];o['subject']=row[2];return o
def camera_track(s,deck):
    col=collection(s,'13  |  电影机位 · 分镜')
    s.timeline_markers.clear();cuts=[]
    for n,a,b,row in shots():
        if row[2]=='vinyl' and deck is not None:cam=deck
        else:cam=stage_camera(col,n,a,b,row)
        mark=s.timeline_markers.new('%02d   %s'%(n+1,row[1]),frame=a+1);mark.camera=cam
        cuts.append(dict(frame=a,end=b,label=row[1],camera=cam.name,subject=row[2]))
    s.camera=bpy.data.objects[cuts[0]['camera']]
    s['cinema_cutlist']=json.dumps(cuts,ensure_ascii=False)
    (TMP/'cuts.json').write_text(json.dumps(cuts,ensure_ascii=False,indent=2),encoding='utf8')
    for cut in cuts:
        for f in [cut['frame'],(cut['frame']+cut['end']-1)//2,cut['end']-1]:
            s.frame_set(f+1)
            assert s.camera.name==cut['camera'],(f,s.camera.name,cut['camera'])
    s.frame_set(1)
def build():
    t=time.monotonic()
    bpy.ops.wm.open_mainfile(filepath=str(NATIVE),load_ui=False)
    bpy.context.preferences.filepaths.save_version=0
    s=bpy.context.scene;gaffer(s);room(s)
    preview='--study' in sys.argv
    path=TMP/'study.blend' if preview else FINAL
    if preview:deck=None
    else:
        from turntable import build as deck_model
        deck=deck_model(s)
        assert deck.type=='CAMERA' and not deck.parent and not deck.constraints
    camera_track(s,deck)
    s.frame_set(1);s.render.filepath='//frames/vinyl-'
    profile(s,3840,32,adaptive=.016)
    s.render.use_motion_blur=True;s.render.motion_blur_shutter=.32
    s['render_profile']='Cycles • OptiX • 3840 × 2160 • 25 fps • AgX'
    s['edit_notes']='Full 3D shot sequence. Timeline markers switch cameras. First and last frame use the turntable.'
    for tex in list(bpy.data.texts):
        if '使用说明' in tex.name:bpy.data.texts.remove(tex)
    info=bpy.data.texts.new('00  |  使用说明')
    info.write('数钱的女孩    /    黑胶客厅\n\n全曲 3817 帧，25 fps，含现场音轨。时间线第 1 帧对应现场录音 288.85 秒。按空格预览，按小键盘 0 查看摄影机。\n\n13 电影机位中的镜头通过时间线标记切换，带独立的焦距和对焦距离。旧 A 机保留游戏的原始跟拍轨迹。B、C、D 是参考机位。首尾为同一台三维唱机。\n\n五位演奏者的肢体和下喙为可编辑动画，脸部保留八组相对形态键。十只眼睛的眼睑分别使用 Lids 节点组。睫毛、指尖和琴弦采用逐帧绝对形态键。材质和原声已打包。\n\n工程渲染输出为无字画面，片名、歌词和谢幕名单在后期合成。音频播放由时间线同步，影片编码另取同一录音的对应时段。\n')
    s.frame_set(1);bpy.context.view_layer.update();unreferenced()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                sp=area.spaces.active
                if sp.region_3d:
                    sp.camera=s.camera;sp.region_3d.view_perspective='CAMERA';sp.region_3d.view_camera_zoom=5
                sp.overlay.show_overlays=False;sp.shading.type='MATERIAL'
                sp.shading.use_scene_lights=sp.shading.use_scene_world=True
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)
    note('Film',path,path.stat().st_size,'bytes',len(s.timeline_markers),'shots',round(time.monotonic()-t,1),'s')
if __name__=='__main__':build()

