from pathlib import Path
import tempfile, json, subprocess, imageio_ffmpeg
root=Path(__file__).resolve().parents[2]
work=Path(tempfile.gettempdir())/'br-show-reel'
info=json.loads((work/'timing.json').read_text('utf8'))
fps=info['fps'];mix=[];count=0
for i,(song,t,n) in enumerate(info['takes']):
    start=t+info['starts'][song];d=n/fps;count+=n
    mix.append(f'[1:a]atrim=start={start:.6f}:duration={d:.6f},asetpts=PTS-STARTPTS,afade=t=in:d=0.032,afade=t=out:st={d-.052:.6f}:d=0.052[a{i}]')
mix.append(''.join('[a%d]'%i for i in range(len(info['takes'])))+'concat=n=%d:v=0:a=1[aout]'%len(info['takes']))
assert all((work/f'{i:05}.jpg').exists() for i in range(count))
target=root/'实机预览/演出模式 · 片头字幕与谢幕.mp4'
def ff(*args):subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-v','error','-xerror',*map(str,args)],check=True)
ff('-framerate',fps,'-i',work/'%05d.jpg','-i',root/'资源/live.m4a','-filter_complex',';'.join(mix),'-map','0:v:0','-map','[aout]','-t',count/fps,'-vf',f'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,fade=out:st={count/fps-.36}:d=0.36','-c:v','libx264','-preset','fast','-crf',16,'-colorspace','bt709','-c:a','aac','-b:a','224k','-movflags','+faststart',work/'film.mp4')
ff('-i',work/'film.mp4','-f','null','-')
ff('-i',work/'film.mp4','-vf','fps=1,scale=368:-2,tile=4x8','-frames:v','1','-q:v',2,work/'check.jpg')
(work/'film.mp4').replace(target)
print(target,count,count/fps,target.stat().st_size)
