"""Encode the sequential watch-mode render with the original stereo mix."""
from pathlib import Path
from subprocess import Popen, PIPE, run
import json, tempfile, time, hashlib, imageio_ffmpeg, os
root=Path(__file__).resolve().parents[2]
work=Path(tempfile.gettempdir())/'br-tansir-redmask-1080'
meta=json.loads((work/'film.json').read_text('utf8'))
frames_dir=work/meta['digest']
fps=meta['fps'];count=meta['frames'];dur=meta['seconds']
assert (fps,count,dur)==(25,3896,155.83)
ff=imageio_ffmpeg.get_ffmpeg_exe()
tmp=work/'tansir-in-progress.mp4'
target=root/'谭 Sir · 红面具现场演出版.mp4'
# Keep every frame at its musical position. Add only short fades at the cut to the next set.
vf='scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setsar=1,fade=t=in:st=0:d=0.22,fade=t=out:st=155.24:d=0.56'
af=f'atrim=start=0:end={dur},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.012,afade=t=out:st=155.65:d=0.18'
cmd=[ff,'-hide_banner','-nostdin','-v','error','-y','-xerror','-f','image2pipe','-framerate',str(fps),'-vcodec','mjpeg','-i','pipe:0','-i',str(root/'资源/live.m4a'),'-map','0:v:0','-map','1:a:0','-vf',vf,'-af',af,'-c:v','libx264','-crf','16','-threads','10','-preset','medium','-pix_fmt','yuv420p','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-g','50','-c:a','aac','-ar','48000','-ac','2','-b:a','256k','-metadata','title=谭 Sir · 红面具现场演出版','-metadata','artist=连麻 Swimming','-movflags','+faststart',str(tmp)]
def await_file(file,seconds=100):
    deadline=time.monotonic()+seconds
    while not file.is_file() or not file.stat().st_size:
        if time.monotonic()>deadline:raise TimeoutError(str(file))
        time.sleep(.065)
p=Popen(cmd,stdin=PIPE)
try:
    for i in range(count):
        # The following file proves this synchronous JPEG write has completed.
        await_file(frames_dir/(f'{i+1:05}.jpg' if i<count-1 else 'captured.json'))
        buf=(frames_dir/f'{i:05}.jpg').read_bytes()
        assert buf[:2]==b'\xff\xd8' and buf[-2:]==b'\xff\xd9',i
        p.stdin.write(buf)
        if i%100==0 or i==count-1:(work/'encode-progress.txt').write_text(str(i+1))
    p.stdin.close()
    if p.wait()!=0:raise RuntimeError('ffmpeg encode failed')
except BaseException:
    p.kill();p.wait();raise
data=json.loads((frames_dir/'captured.json').read_text('utf8'))
assert data['digest']==meta['digest'] and sum(bool(t) for f,t in data['changes'])==70
check=run([ff,'-xerror','-v','error','-nostats','-progress','pipe:1','-i',str(tmp),'-map','0:v:0','-map','0:a:0','-f','null','-'],stdout=PIPE,check=True)
assert int(check.stdout.rsplit(b'frame=',1)[-1].splitlines()[0])==count
tmp.replace(target)
print(target,target.stat().st_size,'bytes',count,'frames',dur,'seconds',flush=True)
