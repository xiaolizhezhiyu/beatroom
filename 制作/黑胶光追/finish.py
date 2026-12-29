"""Finish the trace in display space, validate the full cut, and publish two ordinary MP4 files.
Both versions use the same 3817 sequential PNGs and the same sample-exact local stereo excerpt.
Run with py -3.14 -X utf8 finish.py --wait. No external network or render service is used.
"""
import argparse,os,tempfile,time,sys,json,subprocess as sp,datetime,hashlib,re,math,collections,shutil
from pathlib import Path
import cv2, imageio_ffmpeg, numpy as np
from PIL import Image,ImageDraw,ImageFont
from functools import lru_cache
import plates
ROOT=Path(__file__).resolve().parents[2]
BASE=Path(os.environ.get('BR_VINYL_CACHE',Path(tempfile.gettempdir())/'br-vinyl-rt'))
FF=imageio_ffmpeg.get_ffmpeg_exe()
DURATION=152.65;N=3817;FPS=25;WIDTH=1920;HEIGHT=1080
OUT=ROOT/'数钱的女孩 · 黑胶客厅离线光追版.mp4'
CLEAN=ROOT/'数钱的女孩 · 黑胶客厅无字版.mp4'
PROOF=ROOT/'实机预览'/'数钱的女孩 · 离线光追'
CUES=ROOT/'演出字幕'/'03 数钱的女孩.srt'
SOURCE=ROOT/'资源'/'live.m4a'
cv2.setNumThreads(3)
def note(*a):print(*a,flush=True)
def stamp():return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
def mark(file,data):
    file=Path(file);tmp=file.with_suffix('.writing')
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
    for n in range(60):
        try:
            tmp.replace(file)
            return
        except PermissionError:
            time.sleep(.025+.005*n)
    if not file.name.endswith('progress.json'):tmp.replace(file)
def ease(q):
    q=np.clip(q,0.,1.)
    return q*q*(3.-2.*q)
@lru_cache(2)
def maps(w,h):
    X=(np.arange(w,dtype='f')+.5)/w
    Y=(np.arange(h,dtype='f')[:,None]+.5)/h
    radial=np.square(X-.5)*2.45+np.square(Y-.495)*1.95
    edge=(1.-.134*ease((radial-.112)/1.18)).astype('f')
    titles=(ease((Y-.335)/.49)*ease((.739-X)/.493)).astype('f')
    lyrics=(ease((Y-.583)/.196)*ease((1.06-Y)/.241)*ease((.942-X)/.508)).astype('f')
    credits=(.79+.19*ease((.49-Y)/.42)+.08*ease((Y-.71)/.23)+X*0).astype('f')
    return edge,titles,lyrics,credits
def rgb(image,gain):
    # A single floating point multiply, rounded to nearest 8-bit display code.
    lut=(gain*255.+.5).clip(0,255).astype(np.uint8)
    return Image.fromarray(cv2.multiply(np.asarray(image),cv2.cvtColor(lut,cv2.COLOR_GRAY2RGB),scale=1./255.))
def composite(base,f,with_clean=True):
    edge,titles,lyrics,credits=maps(*base.size)
    t=f/FPS
    g=float(ease(t/.235)*ease((152.64-t)/.76))
    common=edge*g
    clean=rgb(base,common) if with_clean else None
    if t<6.35:
        mask=common*(1.-.44*titles*float(ease((6.35-t)/.55)))
    elif t>=145.95:
        k=float(ease((t-145.95)/.65))
        mask=common*(1.-.675*k*credits)
    elif 13.06<t<131.87:
        # Hold one continuous gradient during vocal phrases. No on/off pulses on individual words.
        show=float(ease((t-13.06)/.26)*ease((131.87-t)/.36))
        if 97.39<t<109.27:show*=max(float(ease((97.78-t)/.39)),float(ease((t-108.83)/.44)))
        mask=common*(1.-.19*show*lyrics)
    else:mask=common
    film=rgb(base,mask) if mask is not common or clean is None else clean.copy()
    return plates.apply(film,f),clean
def check_cues():
    def ms(x):
        h,m,s,n=map(int,re.split('[:,]',x))
        return ((h*60+m)*60+s)*1000+n
    ref=[]
    for i,entry in enumerate(re.split(r'\n\s*\n',CUES.read_text('utf-8-sig').strip())):
        k,t,lyric=entry.splitlines();assert int(k)==i+1
        ref.append([*map(ms,t.split(' --> ')),lyric])
    atlas=plates.manifest()
    assert ref==atlas['cues'] and len(ref)==36 and len(atlas['frames'])==N
    for f,stack in enumerate(atlas['frames']):
        k=next((i for i,(a,b,w) in enumerate(ref) if a<=f*40<b),None)
        labels=[item['file'] for item in stack if item['file'].startswith('assets/cue-')]
        if k is None:assert not labels,(f,labels)
        else:
            assert len(labels)==1,f
            index=int(Path(labels[0]).stem.split('-')[-1])-1
            assert ref[index][2]==ref[k][2] and any('meter-' in x['file'] for x in stack),f
    return ref
def encoder(path,w,h,n,crf=15,first=0):
    exact=min(n/FPS,DURATION-first/FPS)
    astart=round(48000*(288.85+first/FPS));samples=round(48000*exact)
    # Decode AAC before the sample trim. Avoid seek preroll or an AAC packet-sized timing error.
    af=(f'atrim=start_sample={astart}:end_sample={astart+samples},asetpts=PTS-STARTPTS,volume=-1.8dB,'
        f'afade=t=in:st=0:d=0.010,afade=t=out:st={exact-.12:.6f}:d=.12'.replace('d=.12','d=0.12'))
    vf='scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setsar=1'
    args=[FF,'-hide_banner','-nostdin','-loglevel','error','-y','-xerror','-f','rawvideo','-pix_fmt','rgb24','-video_size',f'{w}x{h}','-framerate',str(FPS),'-i','pipe:0','-i',str(SOURCE),'-map','0:v:0','-map','1:a:0','-vf',vf,'-af',af,'-c:v','libx264','-preset','slow','-crf',str(crf),'-g','50','-threads:v','8','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-c:a','aac','-ac','2','-ar','48000','-b:a','320k','-movflags','+faststart','-metadata','title=数钱的女孩 · 黑胶客厅','-metadata','artist=连麻 Swimming','-metadata','comment=BEATROOM / Vinyl Lounge / Cycles',str(path)]
    return sp.Popen(args,stdin=sp.PIPE,bufsize=2**20,creationflags=getattr(sp,'CREATE_NO_WINDOW',0))
def quick_decode(path,count):
    p=sp.run([FF,'-hide_banner','-xerror','-loglevel','error','-nostats','-progress','pipe:1','-i',str(path),'-map','0:v:0','-map','0:a:0','-f','null','-'],capture_output=True,check=True)
    nf=int(p.stdout.rsplit(b'frame=',1)[-1].splitlines()[0])
    assert nf==count,(path,nf,count)
    return nf
def probe(path):
    cap=cv2.VideoCapture(str(path));assert cap.isOpened(),path
    w,h,fps,n=[cap.get(k) for k in (cv2.CAP_PROP_FRAME_WIDTH,cv2.CAP_PROP_FRAME_HEIGHT,cv2.CAP_PROP_FPS,cv2.CAP_PROP_FRAME_COUNT)]
    cap.release()
    return [int(w),int(h),fps,int(n)]
def waitfor(src,permit):
    deadline=time.monotonic()+1800.
    while not src.is_file():
        if not permit:raise FileNotFoundError(src)
        if time.monotonic()>deadline:raise TimeoutError(src)
        time.sleep(.42)
def source_frame(folder,f,wait=False):
    path=folder/f'{f:05d}.png'
    waitfor(path,wait)
    # The renderer atomically publishes each complete PNG after FINISHED.
    buf=path.read_bytes()
    assert buf[:8]==b'\x89PNG\r\n\x1a\n' and buf[-8:]==b'IEND\xaeB\x60\x82',path
    value=cv2.imdecode(np.frombuffer(buf,dtype='uint8'),cv2.IMREAD_COLOR)
    if value is None:raise ValueError(path)
    return Image.fromarray(cv2.cvtColor(value,cv2.COLOR_BGR2RGB))
def small_gray(im):
    return cv2.cvtColor(cv2.resize(np.asarray(im),(320,180),interpolation=cv2.INTER_AREA),cv2.COLOR_RGB2GRAY)
def finish():
    a=argparse.ArgumentParser()
    a.add_argument('--dest',default='filmHD');a.add_argument('--wait',action='store_true');a.add_argument('--preview',type=int,default=0);a.add_argument('--first',type=int,default=0);a.add_argument('--only-film',action='store_true');a.add_argument('--no-publish',action='store_true')
    args=a.parse_args();src=BASE/args.dest;aw=BASE/(args.dest+'-encoded')
    aw.mkdir(exist_ok=True,parents=True);PROOF.mkdir(exist_ok=True,parents=True)
    cfg=json.loads((src/'render.json').read_text('utf8'))
    assert cfg['engine']=='CYCLES' and cfg['backend']=='OPTIX'
    w,h=cfg['width'],cfg['height'];bounds=json.loads((BASE/'cuts.json').read_text('utf8'))
    starts=set(q['frame'] for q in bounds)
    assert len(starts)==36 and bounds[0]['frame']==0 and bounds[-1]['end']==N
    assert all(bounds[i]['end']==bounds[i+1]['frame'] for i in range(len(bounds)-1))
    cues=check_cues();note('Reference captions',len(cues),'shots',len(starts))
    n=args.preview or N;first=args.first;assert 0<=first<N and first+n<=N
    tag=f'preview-{first}-{n}' if args.preview else 'full'
    files=[aw/(tag+'-show.mp4'),aw/(tag+'-clean.mp4')]
    if args.only_film:files=files[:1]
    out=[encoder(v,w,h,n,15 if j==0 else 14,first) for j,v in enumerate(files)]
    previous=None;earlier=None;metrics=[];alerts=[];start=time.monotonic()
    try:
        for f in range(first,first+n):
            im=source_frame(src,f,args.wait);assert im.size==(w,h),(f,im.size)
            gray=small_gray(im)
            mean=float(gray.mean());std=float(gray.std())
            if mean<12 or mean>236 or std<7:raise ValueError(('unusable render',f,mean,std))
            mad=float(cv2.absdiff(gray,previous).mean()) if previous is not None else 0.
            bridge=float(cv2.absdiff(gray,earlier).mean()) if earlier is not None else 0.
            if previous is not None and f not in starts and (mad>28 or mad<.01):alerts.append([f,'difference',round(mad,3)])
            if earlier is not None and f not in starts and f-1 not in starts and min(mad,metrics[-1][3])>max(3.,2.5*bridge):alerts.append([f-1,'reversal',round(mad,3)])
            earlier,previous=previous,gray
            ft,clean=composite(im,f,len(files)>1)
            metrics.append([f,round(mean,3),round(std,3),round(mad,4),round(bridge,4),round(float(small_gray(ft).mean()),3)])
            out[0].stdin.write(ft.tobytes())
            if len(files)>1:out[1].stdin.write(clean.tobytes())
            if f in (58,165,269,368,466,629,756,862,976,1078,1277,1537,1640,1747,1950,2143,2205,2387,2629,3022,3130,3258,3456,3599,3702,3788):
                ft.save(aw/f'still-{f:05d}.jpg',quality=96,subsampling=0)
            if (f-first)%10==0 or f==first+n-1:
                mark(aw/(tag+'-progress.json'),dict(utc=stamp(),frame=f,frames=f-first+1,elapsed=round(time.monotonic()-start,2),alerts=alerts[-15:]))
            if (f-first)%100==0 or f==first+n-1:note(stamp(),'ENCODED',f,metrics[-1][1:],alerts[-1:])
        for enc in out:enc.stdin.close()
        for enc in out:
            if enc.wait()!=0:raise RuntimeError('ffmpeg failed')
    except BaseException:
        for enc in out:
            if enc.poll() is None:enc.kill();enc.wait()
        raise
    mark(aw/(tag+'-metrics.json'),dict(alerts=alerts,frames=metrics))
    for path in files:
        note('Validating',path,path.stat().st_size)
        assert probe(path)==[w,h,float(FPS),n],probe(path)
        quick_decode(path,n)
    destinations=[OUT,CLEAN] if w==1920 else [f.with_stem(f.stem+' · 4K') for f in [OUT,CLEAN]]
    if not args.preview and not args.no_publish:
        assert first==0 and n==N
        for path,final in zip(files,destinations):
            # The project and cache are on the same volume in this workspace.
            path.replace(final);note('Published',final,final.stat().st_size)
    else:destinations=files
    mark(aw/(tag+'-finished.json'),dict(utc=stamp(),seconds=round(time.monotonic()-start,2),frames=n,alerts=alerts,files=[str(v) for v in destinations[:len(files)]]))
if __name__=='__main__':finish()

