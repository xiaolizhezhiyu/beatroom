from pathlib import Path
import tempfile, subprocess, json, sys, shutil
import imageio_ffmpeg
ff=imageio_ffmpeg.get_ffmpeg_exe()
root=Path(__file__).resolve().parents[2];src=Path(tempfile.gettempdir())/'br-concert-final';dst=root/'实机预览'
info=json.loads((src/'timing.json').read_text('utf8'));starts=info['starts'];takes=info['takes'];fps=info['fps']
def run(args):subprocess.run([ff,'-hide_banner','-loglevel','error','-y']+list(map(str,args)),check=True)
if '--contact' in sys.argv:
    run(['-i',src/'test-%05d.jpg','-vf','scale=384:-2,tile=4x11','-frames:v',1,'-q:v',3,src/'check.jpg']);exit()
if '--screens' in sys.argv:
    for file in src.glob('?? *.jpg'):shutil.copy2(file,dst/file.name)
    exit()
frames=sum(n for _,_,n,_ in takes)
assert all((src/f'{i:05}.jpg').is_file() for i in range(frames))
filters=[];labels=[]
for k,(i,start,n,_) in enumerate(takes):
    duration=n/fps
    fade=.16 if k==len(takes)-1 else .042
    filters.append(f'[1:a]atrim=start={starts[i]+start:.6f}:duration={duration:.7f},asetpts=PTS-STARTPTS,afade=t=in:d=0.035,afade=t=out:st={duration-fade:.6f}:d={fade}[a{k}]')
    labels.append(f'[a{k}]')
filters.append(''.join(labels)+f'concat=n={len(takes)}:v=0:a=1[audio]')
out=dst/'三首歌 · 舞台走位.mp4'
tmp=src/'new-mix.mp4'
run(['-framerate',fps,'-i',src/'%05d.jpg','-i',root/'资源/live.m4a','-filter_complex',';'.join(filters),'-map','0:v','-map','[audio]','-t',f'{frames/fps:.6f}','-vf',f'fade=in:d=0.22,fade=out:st={frames/fps-.35}:d=0.35,scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-pix_fmt','yuv420p','-c:v','libx264','-colorspace','bt709','-crf',16,'-preset','fast','-threads','8','-c:a','aac','-b:a','256k','-movflags','+faststart',tmp])
run(['-i',tmp,'-f','null','-'])
tmp.replace(out)
print(out,frames,frames/fps,out.stat().st_size)
