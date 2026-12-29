"""Generate a compact inspection sheet and per-cue viewport statistics, using browser projections."""
import os, json
from PIL import Image,ImageDraw
from pathlib import Path
tmp=Path(os.environ['TEMP'])/'br-vinyl-rehearsal'
info=json.loads((tmp/'info.json').read_text('utf-8'))
frames=json.loads((tmp/'frames.json').read_text('utf-8'))
def spans(seq):
 out=[]
 for f in seq:
    if not out or f['f']>out[-1][1]+1:out.append([f['f'],f['f']])
    else:out[-1][-1]=f['f']
 return ','.join(f'{a/25:.2f}~{b/25:.2f}' for a,b in out if b-a>=2)
def cap(h):return max(y for x,y,z in h if 0<z<1) if any(0<z<1 for x,y,z in h) else 0
out=[]
for i,c in enumerate(info['cuts']):
 lo=c['t'];hi=info['cuts'][i+1]['t'] if i+1<len(info['cuts']) else info['len']
 q=[f for f in frames if lo<=f['t']<hi and f['w']>=.85 and f['lane']==c['lane'] and (c['lane']==-1 or c['mode']==f['kind'])]
 if not q:continue
 hands=[tuple(round(fn(x[j] for f in q for x in f['hands'])) for fn in (min,max)) for j in [0,1]]
 out.append((lo,hi,str(c['lane'])+c['mode'][:3],min(f['head'][1] for f in q),max(f['head'][3] for f in q),hands,min(f['facing'] for f in q),min([f['duet'][0] for f in q if f['duet']]or[0])))
for s in out:print(s)
print('KEY EVENTS')
for title,fn in [
 ('top risk',lambda f:f['head'][1]<90),
 ('duet crop',lambda f:f['duet'] and (f['duet'][0]<80 or f['head'][2]>1840)),
 ('hands under caption',lambda f:cap(f['hands'])>887),('hand offscreen',lambda f:cap(f['hands'])>1080),
 ('hidden',lambda f:f['face'] or any(f['key'])),('face side',lambda f:f['facing']<.54),
 ('bow',lambda f:f['gesture']=='bow' and f['power']>.1),
 ('arm lifted',lambda f:f['hands'][2][1]<f['eyes'][0][1])]:
 print(title,spans(f for f in frames if f['lane'] in [-1,2] and f['w']>.75 and fn(f)))
for k in [0,1,3,4]:
 print('intrusion',k,spans(f for f in frames if f['lane']==k and f['w']>.33 and (f['face'] or any(f['key']))))
print('transit over face',spans(f for f in frames if f['leadDepth']>.8 and f['w']<.85 and f['lead'][0]<960<f['lead'][2] and f['lead'][1]<540<f['lead'][3] and f['lead'][2]-f['lead'][0]>900))
print('all bows',spans(f for f in frames if f['gesture']=='bow' and f['power']>.1))
for k in [0,1,3,4]:
 print('hands off',k,spans(f for f in frames if f['lane']==k and f['w']>.85 and any((x<85 or x>1835 or y<90 or y>890) for x,y,z in f['hands'])))
print('brow crop',spans(f for f in frames if f['lane'] in [0,3] and f['kind']=='portrait' and f['w']>.85 and f['head'][1]<90))
# Only include visible points. Projections behind the near plane are not valid masks.
rows=['start_s,end_s,shot,x_min,y_min,x_max,y_max,relative_scale,translate_x,translate_y']
for a,b in [(5.64,8.48),(17.94,19.78),(23.22,28.25),(28.46,31.89),(33.39,36.37),(41.56,45.43),(52.68,53.6),(58.72,63.2),(71.76,72.36),(81.37,84.48),(85.51,86.6),(86.65,89.1),(98.4,99.0),(103.81,107.45),(108.91,112.83),(119.64,122.79),(124.36,126.96),(127.81,132.08),(132.86,136.1)]:
 segment=[f for f in frames if a<=f['t']<=b]
 shot=segment[len(segment)//2]['kind']
 boxes=[]
 for f in segment:
  if f['lane']==1:
   boxes.extend((x-20,y-20,x+20,y+20) for x,y,z in f['hands'] if 0<z<1)
   continue
  for p in f['pair'][0 if shot=='duet' else 1:]:
   boxes.append(p['head'])
   boxes.extend((x-39,y-39,x+39,y+39) for x,y,z in p['hands'] if 0<z<1)
 left,top,right,bottom=[fn(q[j] for q in boxes) for j,fn in enumerate([min,min,max,max])]
 scale=min(1728/(right-left),820/(bottom-top),1)
 dx,dy=(960-(left+right)/2)*scale,(540-(top+bottom)/2)*scale-50
 rows.append(','.join(map(str,[a,b,shot,*map(round,(left,top,right,bottom)),round(scale,3),round(dx),round(dy)])))
(tmp/'framing-1080p.csv').write_text('\n'.join(rows),encoding='utf-8-sig')
imgs=sorted(tmp.glob('f*.jpg'),key=lambda x:int(x.stem[1:]))
for n in range(0,len(imgs),24):
 I=Image.new('RGB',(4*350,6*219));d=ImageDraw.Draw(I)
 for i,f in enumerate(imgs[n:n+24]):
  im=Image.open(f);im.thumbnail((348,196));x=i%4*350;y=i//4*219;I.paste(im,(x,y));d.text((x+5,y+196),f'{int(f.stem[1:])/25:.2f} s',fill='white')
 I.save(tmp/f'sheet{n//24}.jpg',quality=92)
