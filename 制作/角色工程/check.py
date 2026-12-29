from pathlib import Path
import bpy,sys,os,tempfile,json,math,numpy as np
root=Path(__file__).resolve().parents[2]
room=int(os.environ.get('BR_ROOM','0'))
f=root/'Blender 角色'/['BEATROOM · 红面具现场.blend','BEATROOM · 雨夜玻璃阁楼.blend','BEATROOM · 黑胶客厅.blend'][room]
bpy.ops.wm.open_mainfile(filepath=str(f))
s=bpy.context.scene
assert (s.frame_end-s.frame_start+1)==210
ids=['bear.Face','cat.Face','rabbit.Face','panda.Face','raccoon.Face']
masks=[o for o in s.objects if o.type=='MESH' and '.Mask' in o.name]
for kind in [id.split('.')[0] for id in ids]:
    parts=[o for o in masks if o.name.startswith(kind+'.Mask')]
    for finish in ['Shell','Bill','Jaw','Binding','Hardware','Coiffure']:
        assert any(o.name==kind+'.Mask'+finish for o in parts), 'Missing '+kind+'.Mask'+finish
    print('Mask',kind,len(parts),'pieces',sum(len(o.data.vertices) for o in parts),'vertices')
for o in masks:
    assert o.active_material and o.active_material.name==o['original_mask_finish'],o.name
    assert o.data.color_attributes.get('Coat') is not None,o.name
    assert all(not mod.show_render for mod in o.modifiers if mod.type=='SUBSURF'),o.name
    assert not o.hide_render and o.visible_get(),o.name
jaw_piece=next((o for o in masks if o.name.startswith('bear.MaskJaw')),None)
if jaw_piece:
    angles=[]
    for frame in [1,15,20,39,84,96,126,145,165,189,210]:
        s.frame_set(frame)
        rel=bpy.data.objects['bear-head'].matrix_world.inverted()@jaw_piece.matrix_world
        angles.append(rel.to_quaternion().copy())
    movement=max(a.rotation_difference(angles[0]).angle for a in angles)
    print('Lower bill movement (degrees)',math.degrees(movement))
    assert movement>.001,'Lower bill is static'
print('Actors with shape keys:',[(n,len(bpy.data.objects[n].data.shape_keys.key_blocks)) for n in ids])
assert all(len(bpy.data.objects[n].data.shape_keys.key_blocks)==9 for n in ids)
unpacked=[(i.name,str(i.filepath)) for i in bpy.data.images if i.source=='FILE' and not i.packed_file]
print('Images unlinked',unpacked);assert not unpacked
assert s.sequence_editor, 'Missing performance recording'
tracks=[strip for strip in s.sequence_editor.strips if strip.type=='SOUND']
assert len(tracks)==1 and tracks[0].sound.packed_file, 'Audio missing from project'
assert (tracks[0].frame_final_start==1 and tracks[0].frame_final_end>=s.frame_end)
print('Packed soundtrack',tracks[0].sound.packed_file.size,'bytes / frames',tracks[0].frame_final_duration)
lids=[g for g in bpy.data.node_groups if g.name.startswith('Lids • ')]
assert len(lids)==10 and all(g.animation_data and g.animation_data.action for g in lids)
assert len([o for o in s.objects if '-iris-' in o.name])==10
assert len([o for o in s.objects if '-lashes-' in o.name])==10
for o in s.objects:
    if o.type!='MESH':continue
    assert o.active_material and o.active_material.use_nodes,o.name
    if o.data.shape_keys and not o.data.shape_keys.use_relative:
        assert len(o.data.shape_keys.key_blocks)==s.frame_end, o.name
for m in bpy.data.materials:
    if not m.use_nodes:continue
    bsdf=m.node_tree.nodes.get('Principled BSDF')
    if not bsdf:continue
    # Fabric and plain skin must never be turned into un-tinted light emitters again.
    inputs=bsdf.inputs['Emission Color'].links
    assert all(link.from_node.type!='TEX_IMAGE' for link in inputs),m.name
print('Packed images',sum(bool(i.packed_file) for i in bpy.data.images),
      'animated lid masks',len(lids),'objects',len(s.objects))
s.frame_set(148);a=bpy.data.node_groups['Lids • bear-eye-1'].nodes['Upper eyelid'].outputs[0].default_value
s.frame_set(204);b=bpy.data.node_groups['Lids • bear-eye-1'].nodes['Upper eyelid'].outputs[0].default_value
print('Bear upper eyelid aperture 148/204',a,b)
if not room:assert a>.02 and b<.005
stats=[]
for frame in [1,20,39,84,96,126,145,165,189,210]:
    s.frame_set(frame);bpy.context.view_layer.update()
    bear=bpy.data.objects['artist-bear'];jaw=bpy.data.objects['bear.Face'].data.shape_keys.key_blocks['JawOpen'].value
    stats.append((frame,list(bear.location),jaw,list(s.camera.location)))
print('frames',stats,flush=True)
if not room:assert np.ptp([q[2] for q in stats])>.15 and np.ptp([q[1][0] for q in stats])>.7
else:assert np.ptp([q[2] for q in stats])>.03
# Compare the re-opened native transforms against the exact runtime capture.
# Quaternions q and -q represent the same pose. A camera conversion lives in
# its own chain and is deliberately excluded from this object-space check.
source=Path(tempfile.gettempdir())/('beatroom-mask-capture'+('-'+str(room) if room else ''))/'concert.json'
if source.exists():
    take=json.loads(source.read_text('utf8'))
    objects={o.get('live_node'):o for o in s.objects if o.get('live_node') is not None}
    assert len(objects)==len(take['nodes']),(len(objects),len(take['nodes']))
    errors=[];num=0
    for sample_frame in [1,5,47,72,91,111,137,148,177,204,210]:
        s.frame_set(sample_frame)
        for channel in take['animations']:
            o=objects[channel['id']]
            if channel['values']:
                x=np.array(channel['values'][sample_frame-1])
                d=np.array(list(o.location)+list(o.rotation_quaternion)+list(o.scale))
                if x[3:7]@d[3:7]<0:x[3:7]*=-1
                errors.append(float(np.max(np.abs(x-d))));num+=1
            if channel['shapes']:
                x=np.array(channel['shapes'][sample_frame-1])
                y=np.array([k.value for k in o.data.shape_keys.key_blocks[1:]])
                errors.append(float(np.max(np.abs(x-y))));num+=1
    print('Runtime/Blender pose checks',num,'max local difference',max(errors))
    assert max(errors)<.0001
if '--render' in sys.argv or '--clip' in sys.argv or '--portraits' in sys.argv:
    portraits='--portraits' in sys.argv
    movie='--clip' in sys.argv
    runs=range(s.frame_start,s.frame_end+1) if movie else [] if portraits else sys.argv[sys.argv.index('--render')+1:]
    s.render.resolution_x=1064;s.render.resolution_y=600;s.render.resolution_percentage=100
    s.cycles.samples=5;s.cycles.use_denoising=True;s.render.image_settings.file_format='PNG'
    s.render.use_persistent_data=True
    try:
        pref=bpy.context.preferences.addons['cycles'].preferences
        pref.compute_device_type='OPTIX';pref.get_devices()
        for d in pref.devices:d.use=d.type=='OPTIX'
        print('Cycles devices',[(d.name,d.type,d.use) for d in pref.devices])
        if any(d.use for d in pref.devices):s.cycles.device='GPU'
    except Exception as e:print('Render device',e)
    if portraits:
        if movie:raise ValueError('Run --portraits and --clip separately')
        proof='--proof' in sys.argv
        s.render.resolution_x=1152 if proof else 2560
        s.render.resolution_y=648 if proof else 1440
        s.cycles.samples=6 if proof else 48
        s.cycles.use_adaptive_sampling=True
        s.cycles.adaptive_threshold=.019 if proof else .006
        s.render.image_settings.color_mode='RGB'
        s.render.image_settings.color_depth='8'
        s.render.image_settings.compression=32
        for prefix,label in [('C  |','全队'),('D  |','主唱')]:
            if room and prefix.startswith('D'):continue
            cam=next(o for o in s.objects if o.type=='CAMERA' and o.name.startswith(prefix))
            s.camera=cam;s.frame_set(int(cam['reference_frame']))
            target=Path(tempfile.gettempdir())/('br-mask-studio-'+prefix[0]+'.png') if proof else f.parent/(['红面具现场','雨夜玻璃阁楼','黑胶客厅'][room]+' · '+label+'.png')
            s.render.filepath=str(target)
            bpy.ops.render.render(write_still=True)
            print('Saved',target,target.stat().st_size,flush=True)
    if movie:
        # Produce a complete native-render preview without invoking any extra
        # scripts, writing the compressed clip only after every frame exists.
        from subprocess import run,check_output
        from shutil import which
        staging=Path(tempfile.gettempdir())/'br-mask-studio-preview'
        staging.mkdir(exist_ok=True)
        s.render.resolution_x=1600;s.render.resolution_y=900;s.cycles.samples=16
        s.render.image_settings.file_format='PNG';s.render.image_settings.compression=12
        s.render.image_settings.color_mode='RGB'
        wav=staging/'live-take.wav';wav.write_bytes(tracks[0].sound.packed_file.data)
        exe=os.getenv('FFMPEG_BINARY') or which('ffmpeg') or check_output([which('python'),'-X','utf8','-c','import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'],encoding='utf8').strip()
    for frame in runs:
        s.frame_set(int(frame))
        s.render.filepath=str(staging/(str(frame).zfill(4)+'.png') if movie else Path(tempfile.gettempdir())/('br-mask-studio-'+str(frame)+'.png'))
        bpy.ops.render.render(write_still=True)
    if movie:
        target=f.parent/'红面具现场 · Blender 动画.mp4'
        tmp=target.with_suffix('.temp.mp4')
        run([exe,'-hide_banner','-loglevel','error','-y','-framerate',str(s.render.fps),'-start_number','1',
            '-i',str(staging/'%04d.png'),'-i',str(wav),'-t',str((s.frame_end-s.frame_start+1)/s.render.fps),'-map','0:v:0','-map','1:a:0',
            '-c:v','libx264','-pix_fmt','yuv420p','-preset','medium','-crf','16','-c:a','aac','-b:a','224k',
            '-movflags','+faststart',str(tmp)],check=True)
        tmp.replace(target);print('Saved native preview',target,target.stat().st_size,flush=True)

