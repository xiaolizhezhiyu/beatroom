"""Independent MP4 decode, PCM correlation, frame continuity and subtitle-boundary checks."""
import sys,os,hashlib,json,re,subprocess as sp
from pathlib import Path
import numpy as np, cv2
from PIL import Image,ImageDraw
from scipy.signal import correlate,correlation_lags
from finish import BASE,ROOT,FF,OUT,CLEAN,PROOF,SOURCE,N,DURATION,FPS,check_cues,probe,mark,note,source_frame,composite
def run(*arguments):
    return sp.run([FF,'-nostdin','-hide_banner','-v','error','-xerror',*map(str,arguments)],capture_output=True,check=True).stdout
def sound(path,ref=False,seconds=DURATION,start=0):
    count=round(seconds*48000);head=round((288.85+start)*48000) if ref else 0
    raw=run('-i',path,'-map','0:a:0','-af',f'atrim=start_sample={head}:end_sample={head+count},asetpts=PTS-STARTPTS','-ar','48000','-ac','2','-f','f32le','pipe:1')
    v=np.frombuffer(raw,dtype='<f4').reshape(-1,2)
    assert len(v)==count,(path,len(v),count)
    return v
def audio_report(src,dst):
    stats=[]
    for t in (.18,2,12,13.38,18,22,28,32,37,42,48,55,63,68,72,80,87,91,94,98,104,110,118,125,130,135,141,144,147,149):
        a=round(t*48000);b=a+48000
        if b>len(src):continue
        ra=src[a:b];rb=dst[a:b]
        x=ra.mean(1);y=rb.mean(1)
        x=x-x.mean();y=y-y.mean()
        corr=correlate(y,x,method='fft');lags=correlation_lags(len(y),len(x))
        shift=int(lags[np.argmax(corr)])
        channels=[round(float(np.corrcoef(ra[:,j],rb[:,j])[0,1]),6) for j in range(2)]
        stats.append(dict(time=t,offset_samples=shift,correlation=channels))
    assert max(abs(v['offset_samples']) for v in stats)<=1,stats
    assert min(min(v['correlation']) for v in stats)>.965,stats
    peak=20*np.log10(max(1.e-8,float(np.abs(dst).max())))
    return dict(sample_rate=48000,samples=len(dst),channels=2,peak_dBFS=round(float(peak),3),clipped_samples=int((np.abs(dst)>=1.).sum()),correlation_tests=stats)
def check_pixels(path,ref_count,starts):
    raw=run('-i',path,'-map','0:v','-vf','scale=240:136:flags=area,format=gray','-fps_mode','passthrough','-f','rawvideo','pipe:1')
    pixels=np.frombuffer(raw,np.uint8).reshape(-1,136,240)
    assert len(pixels)==ref_count,(len(pixels),ref_count)
    light=pixels.mean((1,2));std=pixels.std((1,2))
    mad=np.array([0.]+[float(cv2.absdiff(pixels[i],pixels[i-1]).mean()) for i in range(1,len(pixels))])
    black=np.flatnonzero((light[10:-17]<7)|(std[10:-17]<5))+10
    flashes=[];jumps=[];frozen=[];track=[]
    for f in range(1,len(pixels)-1):
        if f not in starts and f+1 not in starts and 8<f<len(pixels)-20:
            d=light[f]-light[f-1];e=light[f+1]-light[f]
            if d*e<0 and min(abs(d),abs(e))>2.0:flashes.append(f)
            if mad[f]>29:jumps.append([f,round(float(mad[f]),3)])
            if min(mad[f],mad[f+1])>3:
                dist=float(cv2.absdiff(pixels[f-1],pixels[f+1]).mean())
                if min(mad[f],mad[f+1])>2.6*dist:track.append(f)
    for i in np.flatnonzero(np.convolve((mad<.10).astype(int),np.ones(10,dtype=int),mode='valid')==10):
        if 10<i<len(mad)-25:frozen.append(int(i))
    result=dict(black=black.tolist(),flash=flashes,frozen=frozen,unexpected_cuts=jumps,frame_reversal=track,mean_brightness=round(float(light.mean()),3),min_inner_brightness=round(float(light[10:-18].min()),3))
    assert not len(black) and not frozen,(path,result)
    return result
def samples(film,dir_,count,cues,review,clean):
    # Decode selected frames to display-referred RGB with an explicit BT.709 matrix.
    # OpenCV builds using the default BT.601 matrix move saturated reds by several code values.
    key={0,1,7,19,59,88,117,118,119,120,138,188,215,216,290,360,469,676,756,862,1078,1250,1302,1587,1640,1747,1952,2142,2200,2398,2632,2858,3022,3078,3079,3080,3130,3456,3492,3521,3595,3648,3649,3650,3696,3702,3737,3785,3799,3814,3816}
    if not clean:
        for a,b,_ in cues:
            for t in (a,b):
                k=(t+39)//40;key.update((k-1,k,k+1))
    key.update((n['frame'] for n in json.loads((BASE/'cuts.json').read_text('utf8'))))
    to_read={f for f in key if f<count}
    output=[];frames={}
    w,h=probe(film)[:2]
    which='+'.join('eq(n\\,%d)'%v for v in sorted(to_read))
    vf='select='+which+',scale=in_color_matrix=bt709:in_range=tv:out_range=full:flags=bicubic+accurate_rnd,format=bgr24'
    pipe=sp.Popen([FF,'-nostdin','-hide_banner','-v','error','-xerror','-i',str(film),'-map','0:v:0','-vf',vf,'-fps_mode','passthrough','-f','rawvideo','pipe:1'],stdout=sp.PIPE)
    for i in sorted(to_read):
        buf=pipe.stdout.read(w*h*3)
        assert len(buf)==w*h*3,(i,len(buf))
        bgr=np.frombuffer(buf,dtype='uint8').reshape(h,w,3)
        tex=source_frame(dir_,i)
        plus,empty=composite(tex,i,clean)
        expected=np.asarray(empty if clean else plus)
        expected=cv2.cvtColor(expected,cv2.COLOR_RGB2GRAY)
        got=cv2.cvtColor(bgr,cv2.COLOR_BGR2GRAY)
        # Decode grayscale using the actual matrix of the returned full-range RGB frame.
        yy=cv2.absdiff(expected,got)
        err=float(yy.mean());err99=float(np.percentile(yy[::4,::4],99))
        output.append([i,round(err,3),err99])
        if not clean and i in review:
            frames[i]=cv2.resize(bgr,(480,270),interpolation=cv2.INTER_AREA)
    assert pipe.stdout.read()==b'' and pipe.wait()==0
    pipe.stdout.close()
    assert len(output)==len(to_read)
    worst=max(output,key=lambda q:q[1])
    assert worst[1]<4.3,worst
    return {'frames_compared':len(output),'worst_luma_MAE':worst,'mean_luma_MAE':float(np.mean([v[1] for v in output]))},frames
def check(film,clean,ref,starts,cues,dir_,count):
    data=probe(film);w,h,fps,n=data
    assert fps==25 and n==count
    probe_raw=sp.run([FF,'-hide_banner','-i',str(film),'-t','0.01','-f','null','-'],stderr=sp.PIPE,check=True).stderr.decode('utf8','replace').split('Output #')[0]
    for tag in [str(w)+'x'+str(h),'25 fps','Video: h264','Audio: aac','48000 Hz, stereo','bt709']:assert tag in probe_raw,tag
    with film.open('rb') as f:digest=hashlib.file_digest(f,'sha256').hexdigest()
    note('Decode',film.name,data)
    audio=sound(film,seconds=min(count/FPS,DURATION))
    sound_check=audio_report(ref,audio)
    visual=check_pixels(film,count,starts)
    note('Video',visual,'audio',sound_check['peak_dBFS'],'dBFS')
    ordered=[59,138,290,360,469,756,862,1078,1250,1640,1747,1952,2200,3130,3521,3702]
    score,frames=samples(film,dir_,count,cues,ordered,clean)
    if not clean and len(frames)==len(ordered):
        img=np.vstack([np.hstack([frames[j] for j in ordered[k:k+4]]) for k in range(0,len(ordered),4)])
        PROOF.mkdir(exist_ok=True,parents=True)
        cv2.imencode('.jpg',img,[cv2.IMWRITE_JPEG_QUALITY,95])[1].tofile(str(PROOF/'全曲分镜.jpg'))
    result=dict(file=film.name,sha256=digest,bytes=film.stat().st_size,dimensions=[w,h],fps=fps,frames=n,video_seconds=n/fps,subtitle_cues=0 if clean else sum(1 for a,b,_ in cues if a<(count*40)),audio=sound_check,continuity=visual,against_render=score)
    note('Against original render',score)
    return result
def main():
    import argparse
    a=argparse.ArgumentParser();a.add_argument('--preview',type=int,default=0);a.add_argument('--dest',default='filmHD');a.add_argument('--only-film',action='store_true');a.add_argument('--wait',action='store_true')
    args=a.parse_args()
    count=args.preview or N
    directory=BASE/args.dest;encoded=BASE/(args.dest+'-encoded')
    tag='preview-0-'+str(count) if args.preview else 'full'
    if args.wait:
        import time
        while not (encoded/(tag+'-finished.json')).exists():time.sleep(4)
    files=json.loads((encoded/(tag+'-finished.json')).read_text('utf8'))['files']
    paths=[Path(f) for f in files]
    cuts=json.loads((BASE/'cuts.json').read_text('utf8'))
    starts={v['frame'] for v in cuts}
    cues=check_cues()
    ref=sound(SOURCE,True,min(count/25,DURATION))
    audit=[]
    for j,file in enumerate(paths):
        if j and args.only_film:break
        audit.append(check(file,bool(j),ref,starts,cues,directory,count))
    profile=json.loads((directory/'render.json').read_text('utf8'))
    rendered=[json.loads(v) for v in (directory/'frames.jsonl').read_text('utf8').splitlines()]
    by_id={v['frame']:v for v in rendered}
    assert set(range(count)).issubset(by_id)
    report={'source_start_seconds':288.85,'source_end_seconds':441.50,'render':profile,'verified_traced_frames':count,'total_render_seconds':round(sum(by_id[i]['elapsed'] for i in range(count)),3),'camera_setups':len(starts),'outputs':audit,'shot_list':cuts}
    mark(encoded/(tag+'-checks.json'),report)
    if not args.preview:
        mark(ROOT/'制作'/'验收'/'vinyl-cycles-film.json',report)
        for file in ('render.json','frames.jsonl'):
            import shutil;shutil.copy2(directory/file,ROOT/'制作'/'黑胶光追'/('trace-'+file))
    note('CHECKED',count,'frames',len(audit),'deliverables',flush_detail(audit))
def flush_detail(audit):return [a['file'] for a in audit]
if __name__=='__main__':main()

