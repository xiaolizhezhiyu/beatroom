"""Encode the frame samples and corresponding separated instrument recording."""
from pathlib import Path
import json,tempfile,subprocess,imageio_ffmpeg
out=Path(__file__).resolve().parent
root=out.parents[1]
tmp=Path(tempfile.gettempdir())/'br-joints'/'out'/'check'
meta=json.loads((tmp/'cuts.json').read_text('utf8'))
fps=meta['fps']
cmd=[imageio_ffmpeg.get_ffmpeg_exe(),'-hide_banner','-loglevel','warning','-y','-framerate',str(fps),'-i',str(tmp/'%04d.jpg')]
graph=[];outputs=[]
start=[0,155.83,288.85]
for k,(song,absolute,count,lane,*_) in enumerate(meta['clips']):
    duration=count/fps
    cmd+=['-i',str(root/'资源/spot'/f'{song}-{lane}.ogg')]
    graph.append(f'[{k+1}:a]atrim=start={absolute-start[song]:.6f}:duration={duration:.6f},asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:d=0.035,afade=t=out:st={duration-.063:.6f}:d=.063[a{k}]'.replace('d=.063','d=0.063'))
    outputs.append(f'[a{k}]')
graph.append(''.join(outputs)+f'concat=n={len(outputs)}:v=0:a=1[audio]')
cmd+=['-filter_complex',';'.join(graph),'-map','0:v','-map','[audio]','-c:v','libx264','-threads','5','-preset','fast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart','-t',str(sum(c[2] for c in meta['clips'])/fps),str(out/'三种乐器 · 手部近景.mp4')]
subprocess.run(cmd,check=True)
print('Saved',cmd[-1])

