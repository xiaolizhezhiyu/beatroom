"""Verify the shipped previews, including Blender soundtrack alignment and document links."""
from pathlib import Path
from subprocess import run, PIPE
from hashlib import sha256
from urllib.parse import unquote
from imageio_ffmpeg import get_ffmpeg_exe
import json, re, tempfile
import numpy as np

here = Path(__file__).resolve().parent
root = here.parents[1]
exe = get_ffmpeg_exe()
game = root / 'BEATROOM · 热单间.html'
manifest = {'game_sha256': sha256(game.read_bytes()).hexdigest(), 'clips': []}
clips = [
    ('实机预览/演出模式 · 片头字幕与谢幕.mp4', 1280, 720, 25, 774),
    ('实机预览/三种乐器 · 手部近景.mp4', 1280, 720, 60, 990),
    ('实机预览/三首歌 · 舞台走位.mp4', 1600, 900, 30, 1428),
    ('Blender 角色/现场乐队 · Blender 动画.mp4', 1600, 900, 24, 210),
]
def pcm(file):
    data = run([exe,'-v','error','-i',str(file),'-map','0:a:0','-ac','1','-ar','24000',
                '-f','f32le','-'], stdout=PIPE, check=True).stdout
    return np.frombuffer(data, dtype='<f4')

for filename, w, h, fps, count in clips:
    file = root / filename
    info = run([exe,'-hide_banner','-xerror','-nostats','-progress','pipe:1','-i',str(file),
                '-map','0:v:0','-map','0:a:0','-f','null','-'], stdout=PIPE, stderr=PIPE, check=True)
    out = info.stdout.decode('utf8','replace')
    log = info.stderr.decode('utf8','replace')
    frames = int(re.findall(r'(?m)^frame=\s*(\d+)', out)[-1])
    assert frames == count and 'progress=end' in out, (file,frames)
    assert f'{w}x{h}' in log and f'{fps} fps' in log and 'Audio: aac' in log, log
    samples = pcm(file)
    assert abs(len(samples)/24000 - count/fps) < .05 and np.isfinite(samples).all()
    assert np.mean(samples**2) > 1e-6
    entry = {'file':filename, 'frames':frames, 'width':w, 'height':h, 'fps':fps,
             'video_seconds':count/fps, 'audio_seconds':round(len(samples)/24000,5),
             'sha256':sha256(file.read_bytes()).hexdigest()}
    source = Path(tempfile.gettempdir()) / 'br-studio-preview/live-take.wav'
    if filename.startswith('Blender') and source.exists():
        ref = pcm(source)
        n = min(len(samples),len(ref))
        entry['audio_correlation_at_zero_lag'] = round(float(np.corrcoef(samples[:n],ref[:n])[0,1]),6)
        assert entry['audio_correlation_at_zero_lag'] > .97
    manifest['clips'].append(entry)
    print(entry,flush=True)

links = re.findall(r'\]\(<([^>]+)>\)',(root/'玩法说明.md').read_text('utf-8-sig'))
assert len(links) >= 5
for link in links:
    assert (root / unquote(link)).is_file(), link
manifest['guide_links'] = len(links)
(here/'release-report.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
