"""Compare the encoded performance against its caption log, frame sequence and stereo master."""
from pathlib import Path
from subprocess import run,PIPE
import hashlib, imageio_ffmpeg, json, tempfile, numpy as np, re
root=Path(__file__).resolve().parents[2]
work=Path(tempfile.gettempdir())/'br-tansir-redmask-1080'
film=root/'谭 Sir · 红面具现场演出版.mp4'
ff=imageio_ffmpeg.get_ffmpeg_exe()
def read(*args):
    return run([ff,'-nostdin','-hide_banner','-v','error','-xerror',*map(str,args)],stdout=PIPE,check=True).stdout
def audio(f):
    raw=read('-i',f,'-t','155.83','-map','0:a:0','-ar','12000','-ac','2','-f','f32le','-')
    return np.frombuffer(raw,'<f4').reshape(-1,2)
meta=json.loads((work/'captured.json').read_text('utf8'))
probe=run([ff,'-hide_banner','-i',str(film),'-t','0.05','-f','null','-'],stderr=PIPE,check=True).stderr.decode('utf8','replace')
print(probe.split('Output #')[0])
assert all(x in probe for x in ('1920x1080','25 fps','Video: h264','Audio: aac','48000 Hz, stereo','bt709'))
captions=[]
for r in (root/'演出字幕/01 谭 Sir.srt').read_text('utf-8-sig').strip().split('\n\n'):
    num,stamp,text=r.split('\n')
    def ms(x):
        h,m,s,f=map(int,re.split('[:,]',x));return ((h*60+m)*60+s)*1000+f
    a,b=[ms(x) for x in stamp.split(' --> ')]
    if captions and captions[-1][0]==a and captions[-1][1]=='':captions.pop()
    captions.extend([[a,text],[b,'']])
assert captions==[[f*40,txt] for f,txt in meta['changes']]
x=audio(film);y=audio(root/'资源/live.m4a')
assert len(x)==len(y)==round(12000*155.83)
corr=[]
for t in [1,13,49,77,118,150]:
    i=int(t*12000)
    c=[round(float(np.corrcoef(x[i:i+24000,j],y[i:i+24000,j])[0,1]),5) for j in range(2)]
    assert min(c)>.97,(t,c)
    corr.append([t,c])
raw=read('-i',film,'-map','0:v:0','-vf','scale=160:90,format=gray','-f','rawvideo','-')
frames=np.frombuffer(raw,np.uint8).reshape(-1,90,160)
assert len(frames)==meta['frames']
motion=np.mean(np.abs(np.diff(frames.astype('int16'),axis=0)),axis=(1,2))
luma=np.mean(frames,axis=(1,2));delta=np.diff(luma)
black=np.flatnonzero(luma[10:-16]<5)+10
assert not len(black),black
flashes=np.flatnonzero((delta[1:]*delta[:-1]<0)&(np.minimum(np.abs(delta[1:]),np.abs(delta[:-1]))>2.25))+1
frozen=np.flatnonzero(np.convolve((motion<.10).astype(int),np.ones(10),mode='valid')==10)
report={'file':film.name,'bytes':film.stat().st_size,'sha256':hashlib.sha256(film.read_bytes()).hexdigest(),'size':[1920,1080],'fps':25,'frames':len(frames),'seconds':len(frames)/25,'stereo_seconds':len(x)/12000,'source_audio_stereo_correlation':corr,'subtitle_count':sum(bool(txt) for t,txt in captions),'cut_count':meta['cuts'],'interior_black_frames':black.tolist(),'luma_reversals':flashes.tolist(),'static_windows':frozen.tolist()}
print(report)
assert not len(frozen)
(root/'制作/验收/tansir-film.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
read('-y','-i',film,'-vf',"select='eq(n,59)+eq(n,350)+eq(n,585)+eq(n,733)+eq(n,980)+eq(n,1190)+eq(n,1315)+eq(n,1568)+eq(n,1900)+eq(n,2110)+eq(n,2350)+eq(n,2610)+eq(n,2945)+eq(n,3205)+eq(n,3582)+eq(n,3850)',scale=390:220,tile=4x4",'-frames:v','1','-q:v','2',work/'review-final.jpg')
