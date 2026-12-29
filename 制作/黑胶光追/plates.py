"""Vinyl Lounge transparent plates. Render assets with node plates.cjs.

After Blender's display transform, pass a 16:9 PIL RGB/RGBA frame and a zero-based
index to apply(). The input is modified in place and also returned. Each PNG
is straight-alpha 8-bit sRGB. Fade factors apply only to coverage, never RGB.
"""
from __future__ import annotations
import json, math, os, tempfile, sys
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
BASE = Path(os.environ.get('BR_PLATES', Path(tempfile.gettempdir()) / 'br-vinyl-rt' / 'plates'))
SAFE = (96, 160, 1600, 902)  # 230/1556, 1300/1556, 600/720 scaled into HD
FPS, COUNT = 25, 3817


def ease(t):
    t = min(1., max(0., t))
    return t*t*(3-2*t)


@lru_cache(maxsize=1)
def manifest():
    return json.loads((BASE / 'manifest.json').read_text('utf-8'))


@lru_cache(maxsize=96)
def _asset(file, width):
    # Preserve the direct 1x/2x rasters. For 1440p resize only the cropped
    # stamp from native UHD in associated alpha, once per asset.
    source = file if width==1920 else manifest()['double'][file]
    with Image.open(BASE / source) as im:
        rgba = im.convert('RGBA')
        if width in (1920,3840):
            return rgba
        size=tuple(max(1,round(n*width/3840)) for n in rgba.size)
        return rgba.convert('RGBa').resize(size,Image.Resampling.LANCZOS).convert('RGBA')


def apply(frame_rgb, f):
    """Composite on a display-referred 16:9 PIL frame, from HD through UHD."""
    width,height = frame_rgb.size
    if frame_rgb.mode not in ('RGB', 'RGBA') or width*9 != height*16 or width>3840:
        raise ValueError('Expected 16:9 RGB or RGBA PIL image up to 3840 x 2160')
    scale = width/1920
    if not 0 <= f < COUNT:
        raise IndexError(f)
    for layer in manifest()['frames'][f]:
        stamp = _asset(layer['file'],width)
        gain = layer['alpha']
        if gain < 1:
            stamp = stamp.copy()
            stamp.putalpha(stamp.getchannel('A').point(lambda a: round(a*gain)))
        xy = tuple(round(scale*layer[k]) for k in ('px','py'))
        if frame_rgb.mode == 'RGBA':
            frame_rgb.alpha_composite(stamp, xy)
        else:
            frame_rgb.paste(stamp, xy, stamp.getchannel('A'))
    return frame_rgb


def pack():
    capture = BASE / '_raster'
    meta = json.loads((capture / 'index.json').read_text('utf-8'))
    assert (meta['fps'], meta['frameCount'], len(meta['timeline'])) == (FPS,COUNT,COUNT)
    dest = BASE / 'assets'
    dest.mkdir(exist_ok=True, parents=True)
    high = BASE / 'assets-2x'
    high.mkdir(exist_ok=True,parents=True)
    sprites, double = {}, {}
    for name, box in meta['assets'].items():
        with Image.open(capture / (name + '.png')) as im:
            assert im.mode == 'RGBA', name
            size = (box['width'],box['height'])
            assert im.size == tuple(2*n for n in size)
            # Filter in associated-alpha mode so transparent black pixels
            # cannot tint the edges of type, petals or the warm meter.
            hd = im.copy()
            im = im.convert('RGBa').resize(size, Image.Resampling.LANCZOS).convert('RGBA')
        bbox = im.getchannel('A').getbbox()
        if not bbox:
            raise ValueError(('Empty artwork', name))
        sprite = im.crop(bbox)
        file = 'assets/' + name + '.png'
        sprite.save(BASE / file, compress_level=6)
        double[file] = 'assets-2x/' + name + '.png'
        hd.crop(tuple(v*2 for v in bbox)).save(BASE / double[file],compress_level=5)
        x,y = box['x']+bbox[0],box['y']+bbox[1]
        strong = sprite.getchannel('A').point(lambda a: 255 if a>=64 else 0).getbbox()
        if not strong:
            raise ValueError(('No visible ink',name))
        sprites[name] = (file,x,y,strong,sprite.size)
    safe_x0,safe_y0,safe_x1,safe_y1 = SAFE
    bounds = [1920,1080,0,0]
    frames, rows, faults = [], meta['cues'], []
    groups = [[] for _ in rows]
    counts = {'opening':0, 'closing':0, 'caption':0, 'clear':0}
    for f, row in enumerate(meta['timeline']):
        frame=[]
        def put(name, gain, dx=0,dy=0):
            gain = min(1,max(0,gain))
            if gain < .002:
                return
            file,x,y,box,(w,h) = sprites[name]
            px,py = round(x+dx,5),round(y+dy,5)
            x += round(dx)
            y += round(dy)
            assert x>=0 and y>=0 and x+w<=1920 and y+h<=1080, (name,x,y,w,h)
            frame.append(dict(file=file,x=x,y=y,px=px,py=py,alpha=round(gain,6)))
            x0,y0,x1,y1 = x+box[0],y+box[1],x+box[2],y+box[3]
            if x0<safe_x0 or x1>safe_x1 or y0<safe_y0 or y1>safe_y1:
                faults.append([f,name,x0,y0,x1,y1])
            bounds[0] = min(bounds[0],x0)
            bounds[1] = min(bounds[1],y0)
            bounds[2] = max(bounds[2],x1)
            bounds[3] = max(bounds[3],y1)
        t,ms = f/FPS,f*40
        if row['cue'] >= 0:
            q = row['cue']
            a,b,w = rows[q]
            assert a<=ms<b and 'flower' not in row
            groups[q].append(f)
            # Keep every attack legible. Never fade through black between
            # consecutive lines. Preserve intentional instrumental gaps.
            fresh = not q or a-rows[q-1][1] > 120
            rest = q+1 == len(rows) or rows[q+1][0]-b > 120
            entry = ease((ms-a)/135)
            fade = (.78+.22*entry if fresh else 1.) * (ease((b-ms)/115) if rest else 1.)
            dy = 4*(1-entry)
            put('meter-'+str(row['amp']),fade,0,dy)
            put(row['key'],fade,0,dy)
            counts['caption'] += 1
        elif 'flower' in row:
            closing = t >= 145.95
            u = t-145.95 if closing else t
            k = ease((u-(0 if closing else .14))/.55)
            hold = ease((152.64-t)/.64) if closing else ease((6.35-t)/.48)
            gain = k*hold
            dx = -26*(1-k) + (0 if closing else 46-26*(1-hold))
            dy = 8*(1-k) + (0 if closing else 8*(1-hold))
            put(row['flower'],gain,dx,dy)
            put('out' if closing else 'in',gain,dx,dy)
            if closing:
                put('credits',ease(u/.65)*hold)
            counts['closing' if closing else 'opening'] += 1
        else:
            counts['clear'] += 1
        frames.append(frame)
    assert len(rows)==36 and len(frames)==COUNT and not frames[0] and not frames[-1]
    for group,(a,b,_) in zip(groups,rows):
        assert group==list(range(math.ceil(a/40),math.ceil(b/40)))
    result={k: meta[k] for k in ['width','height','fps','durationMs','frameCount','song']}
    result.update(alpha='straight', colorSpace='sRGB', origin='top-left', order='bottom-to-top',
                  frames=frames,cues=rows,safeArea=SAFE,double=double)
    report={'frames':len(frames),'counts':counts,'cues':len(groups),'pngs':len(sprites),
            'inkBounds':bounds,'safeArea':SAFE,'violations':len(faults),'examples':faults[:8],
            'firstAndLastCaptionFrames':[[g[0],g[-1]] for g in groups],
            'maxQuantizationDelayMs':max(g[0]*40-r[0] for g,r in zip(groups,rows)),
            'alphaConvention':'unassociated','assets2xBytes':sum((BASE/f).stat().st_size for f in double.values()),'assetsBytes':sum((BASE/s[0]).stat().st_size for s in sprites.values())}
    (BASE/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf-8')
    print({k:v for k,v in report.items() if k!='firstAndLastCaptionFrames'},flush=True)
    if faults:
        raise ValueError(f'{len(faults)} plate layers outside the safe area')
    temp = BASE / 'manifest.tmp'
    temp.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),'utf-8')
    temp.replace(BASE/'manifest.json')
    manifest.cache_clear()
    _asset.cache_clear()


def preview():
    # Proof only. This background is an existing rehearsal still, never a render input.
    proof = BASE / 'proof'
    proof.mkdir(exist_ok=True)
    with Image.open(ROOT / '实机预览' / '04 黑胶客厅.jpg') as image:
        bg=image.convert('RGB').resize((1920,1080),Image.Resampling.LANCZOS)
    black=Image.new('RGB',bg.size,(9,7,14))
    frames=(14,62,333,422,943,1612,2277,2590,2881,3660,3761,3810)
    contact=Image.new('RGB',(1440,2430),(9,6,5))
    for i,f in enumerate(frames):
        base=Image.blend(bg,black,.65 if f>=3649 else .18)
        result=apply(base,f)
        result.save(proof / f'{f:04}.jpg', quality=95,subsampling=0)
        thumb=result.resize((720,405),Image.Resampling.LANCZOS)
        ImageDraw.Draw(thumb).text((20,12),f'F{f:04}    {f/FPS:06.2f} s',fill='white',stroke_width=1,stroke_fill='black')
        contact.paste(thumb,(i%2*720,i//2*405))
    contact.save(proof / 'overview.jpg',quality=95,subsampling=0)
    for f in (4,27,333,402,507,3001,3755,3815):
        rgb = apply(Image.new('RGB',(1920,1080),(77,46,24)),f)
        rgba = apply(Image.new('RGBA',(1920,1080),(77,46,24,255)),f)
        from PIL import ImageChops
        diff = ImageChops.difference(rgb,rgba.convert('RGB'))
        assert all(pair[1]<=1 for pair in diff.getextrema())
    for width in (2560,3840):
        dim=(width,width*9//16)
        for f in (62,422,3761):
            canvas=Image.new('RGBA',dim,(0,0,0,0))
            apply(canvas,f)
            left,top,right,bottom=canvas.getchannel('A').point(lambda a: 255 if a>=64 else 0).getbbox()
            scale=width/1920
            assert left>=SAFE[0]*scale and top>=SAFE[1]*scale and right<=SAFE[2]*scale and bottom<=SAFE[3]*scale
            if f==422:
                canvas.crop((left-25,top-20,right+25,bottom+20)).save(proof / f'letters-{width}.png')
    print('Proof frames saved in',proof)


if __name__=='__main__':
    if '--pack' in sys.argv:
        pack()
    preview()

