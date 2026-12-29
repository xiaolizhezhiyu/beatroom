"""Cycles offline rendering. Frame numbers are zero-based in the PNG directory, one-based in Blender."""
import sys,os,time,json,argparse,datetime,traceback,contextlib,hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_take import TMP,ROOT,NATIVE,FINAL,bpy,np,note
def profile(s,width,quality,engine='OPENIMAGEDENOISE',adaptive=.009):
    s.render.engine='CYCLES';s.cycles.device='GPU'
    s.render.fps=25;s.render.fps_base=1
    s.render.resolution_x=width;s.render.resolution_y=width*9//16;s.render.resolution_percentage=100
    s.render.pixel_aspect_x=s.render.pixel_aspect_y=1
    s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
    s.render.image_settings.color_depth='8';s.render.image_settings.compression=12
    s.render.use_persistent_data=True;s.render.use_sequencer=False
    s.render.film_transparent=False;s.render.use_file_extension=True
    s.render.use_motion_blur=False
    s.cycles.use_denoising=True;s.cycles.denoiser=engine
    if hasattr(s.cycles,'denoising_use_gpu'):s.cycles.denoising_use_gpu=True
    s.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
    if hasattr(s.cycles,'denoising_prefilter'):s.cycles.denoising_prefilter='ACCURATE'
    if hasattr(s.cycles,'denoising_quality'):s.cycles.denoising_quality='HIGH'
    s.cycles.samples=quality;s.cycles.seed=412;s.cycles.use_animated_seed=False
    s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=adaptive;s.cycles.adaptive_min_samples=min(12,max(3,quality//4))
    s.cycles.max_bounces=5;s.cycles.diffuse_bounces=2;s.cycles.glossy_bounces=3
    s.cycles.transmission_bounces=3;s.cycles.transparent_max_bounces=8
    s.cycles.sample_clamp_indirect=4.0;s.cycles.blur_glossy=1.0
    s.cycles.caustics_reflective=False;s.cycles.caustics_refractive=False
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    s.render.dither_intensity=.5
def gpu():
    pref=bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='OPTIX';pref.get_devices()
    for d in pref.devices:d.use=d.type=='OPTIX'
    devices=[d.name for d in pref.devices if d.use]
    assert len(devices)>0,'No OptiX device available'
    note('OPTIX',devices)
    return devices
def healthy(f):
    if not f.exists() or f.stat().st_size<9000:return False
    with f.open('rb') as inp:
        sig=inp.read(8);inp.seek(-12,2)
        return sig==b'\x89PNG\r\n\x1a\n' and inp.read()==b'\0\0\0\0IEND\xaeB\x60\x82'
def stamp():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
@contextlib.contextmanager
def quieter():
    # Hide the per-sample Blender chatter. Python exceptions/stderr and frame timing remain in the log.
    sys.stdout.flush(); old=os.dup(1)
    try:
        with open(os.devnull,'w') as out:
            os.dup2(out.fileno(),1)
            yield
    finally:os.dup2(old,1);os.close(old)
def atomic(path,record):
    tmp=path.with_suffix('.tmp');tmp.write_text(json.dumps(record,indent=2,ensure_ascii=False),encoding='utf8')
    for n in range(60):
        try:
            tmp.replace(path)
            return
        except PermissionError:
            time.sleep(.025+.005*n)
    if path.name!='progress.json':tmp.replace(path)
def render():
    a=argparse.ArgumentParser()
    a.add_argument('--scene',default='final');a.add_argument('--dest',default='frames')
    a.add_argument('--frames',nargs='+',type=int);a.add_argument('--start',type=int,default=0);a.add_argument('--end',type=int,default=3817)
    a.add_argument('--samples',type=int,default=48);a.add_argument('--width',type=int,default=1920)
    a.add_argument('--threshold',type=float,default=.009);a.add_argument('--denoiser',default='OPENIMAGEDENOISE')
    a.add_argument('--force',action='store_true');a.add_argument('--limit',type=int,default=0)
    a.add_argument('--no-cache',action='store_true');a.add_argument('--verbose',action='store_true');a.add_argument('--motion',type=float,default=0)
    args=a.parse_args()
    file=dict(take=NATIVE,final=FINAL).get(args.scene,TMP/(args.scene+'.blend'))
    assert file.is_file()
    dst=TMP/args.dest;dst.mkdir(parents=True,exist_ok=True)
    wanted=args.frames if args.frames else list(range(args.start,args.end))
    assert 0<=min(wanted)<=max(wanted)<3817
    bpy.ops.wm.open_mainfile(filepath=str(file),load_ui=False)
    s=bpy.context.scene;assert s.frame_end==3817 and s.frame_start==1
    devices=gpu();profile(s,args.width,args.samples,args.denoiser,args.threshold)
    if args.no_cache:s.render.use_persistent_data=False
    if args.motion>0:
        s.render.use_motion_blur=True;s.render.motion_blur_shutter=args.motion
    params=dict(blender=bpy.app.version_string,engine=s.render.engine,device=devices,backend='OPTIX',denoiser=s.cycles.denoiser,source=file.name,source_bytes=file.stat().st_size,stamp=file.stat().st_mtime_ns,width=args.width,height=s.render.resolution_y,samples=args.samples,threshold=args.threshold,bounces=s.cycles.max_bounces,shutter=args.motion)
    meta=dst/'render.json'
    if meta.is_file() and not args.force:
        before=json.loads(meta.read_text(encoding='utf8'))
        if before!=params:raise ValueError('Render specification changed. Choose a new output subfolder, or explicitly re-render all its images.')
    atomic(meta,params);note('Render',params)
    times=[];start=time.monotonic();progress=dst/'progress.json';log=dst/'frames.jsonl'
    with log.open('a',encoding='utf8',buffering=1) as timing:
        for f in wanted:
            target=dst/('%05d.png'%f)
            if not args.force and healthy(target):continue
            t0=time.monotonic()
            partial=dst/('writing-%05d.png'%f);s.render.filepath=str(partial)
            s.frame_set(f+1);t1=time.monotonic()
            if 'cinema_cutlist' in s:
                shot=next(q for q in json.loads(s['cinema_cutlist']) if q['frame']<=f<q['end'])
                assert s.camera.name==shot['camera'],(f,s.camera.name,shot['camera'])
                if shot['subject']=='vinyl' and args.motion>0:s.render.use_persistent_data=False
            with (contextlib.nullcontext() if args.verbose else quieter()):
                res=bpy.ops.render.render(write_still=True)
            if 'FINISHED' not in res or not healthy(partial):raise OSError('Incomplete frame '+str(f))
            partial.replace(target)
            elapsed=time.monotonic()-t0;times.append(elapsed)
            item=dict(utc=stamp(),frame=f,elapsed=round(elapsed,3),pose=round(t1-t0,3),session=len(times),bytes=target.stat().st_size,seconds=round(time.monotonic()-start,1),average=round(float(np.mean(times[-60:])),3))
            timing.write(json.dumps(item)+'\n');atomic(progress,item)
            if len(times)<12 or len(times)%10==0 or args.frames:note('FRAME',item)
            if args.limit and len(times)>=args.limit:break
            if (dst/'stop-after-frame.txt').exists():break
    note('COMPLETE',len(times),'renders in',round(time.monotonic()-start,2),flush_now() if times else '-')
def flush_now():return stamp()
if __name__=='__main__':render()

