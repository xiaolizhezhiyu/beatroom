from pathlib import Path
import base64, json, subprocess
src=Path(__file__).resolve().parent
root=src.parent
assets=root/'资源'
from 表演整合 import integrate
from 演唱.package_cues import package
integrate()
cues,font=package()
show=src/'演唱'
subprocess.run(['node','--check',str(show/'show.js')],check=True)
for js in src.glob('*.js'):
    subprocess.run(['node','--check',str(js)],check=True)
scripts=[(assets/'three.min.js').read_text(encoding='utf8'),(assets/'charts.js').read_text(encoding='utf8')]
for asset in ('motion.js','pose-track.js','notes-live.js','solo-charts.js','visemes.js','sculpt.js'):
    if asset=='sculpt.js' and not (assets/asset).exists():continue
    scripts.append((assets/asset).read_text(encoding='utf-8-sig'))
spots=[[base64.b64encode((assets/'spot'/f'{song}-{lane}.ogg').read_bytes()).decode() for lane in range(5)] for song in range(3)]
scripts.append('const SPOT_MIC='+json.dumps(spots,separators=(',',':'))+';')
scripts.append("const AUDIO_BASE64='"+base64.b64encode((assets/'live.m4a').read_bytes()).decode()+"';")
scripts.append("const ROOMS="+json.dumps(['data:image/jpeg;base64,'+base64.b64encode((assets/f'room{i}.jpg').read_bytes()).decode() for i in range(3)])+";")
scripts.extend((src/name).read_text(encoding='utf-8-sig') for name in ['blocking.js','vocal.js','acting.js','stage.js','play.js','solo.js','relay.js','scratch.js','sound.js','main.js'])
scripts[-1:-1]=[cues,(show/'show.js').read_text('utf-8-sig')]
bundle='\n'.join('<script>'+code.replace('</script','<\\/script')+'\n</script>' for code in scripts)
page=(src/'game.html').read_text(encoding='utf8').replace('<!--SCRIPTS-->',bundle)
page=page.replace('/* SHOW_STYLE */',(show/'show.css').read_text('utf-8-sig').replace('__SHOW_FONT__',font))
notices='\n'.join((assets/n).read_text(encoding='utf8') for n in ('THREE-LICENSE.txt','Noto-OFL.txt'))
page=page.replace('</body>','<!--\n'+notices+'\n-->\n</body>')
target=root/'BEATROOM · 热单间.html'
tmp=target.with_suffix('.tmp')
tmp.write_text(page,encoding='utf8')
tmp.replace(target)
print('Built',target, target.stat().st_size, 'bytes')
