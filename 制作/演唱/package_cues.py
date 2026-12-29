"""Package the reference captions with integer millisecond timing and a local font subset."""
from pathlib import Path
import json, base64, hashlib, io
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from decimal import Decimal
here=Path(__file__).resolve().parent
root=here.parents[1]
assets=root/'资源'
def frames(s):
    ms=Decimal(s)*1000
    assert int(ms)==ms, s
    return int(ms)
def timestamp(n):
    return f'{n//3600000:02}:{n//60000%60:02}:{n//1000%60:02},{n%1000:03}'
def font_data(chars):
    name=assets/'stage-type.woff2'
    stamp=here/'stage-type.sha256'
    digest=hashlib.sha256(('820'+''.join(sorted(set(chars)))).encode()).hexdigest()
    if not name.exists() or not stamp.exists() or stamp.read_text().strip()!=digest:
        font=TTFont('C:/Windows/Fonts/NotoSansSC-VF.ttf')
        missing={c for c in chars if not c.isspace() and ord(c) not in font.getBestCmap()}
        if missing: print('Fallback font needed for',missing)
        opts=subset.Options()
        opts.name_IDs=[0,1,2,3,4,5,6,13,14]
        opts.layout_features=['kern','locl']
        job=subset.Subsetter(options=opts)
        job.populate(text=chars)
        job.subset(font)
        instantiateVariableFont(font,{'wght':820},inplace=True)
        font.flavor='woff2'
        font.save(name)
        stamp.write_text(digest,encoding='ascii')
    return base64.b64encode(name.read_bytes()).decode('ascii')
def package():
    charts=(assets/'charts.js').read_text('utf-8-sig')
    tracks=json.JSONDecoder().raw_decode(charts.split('=',1)[1].lstrip())[0]
    songs=[];full=[]
    directory=root/'演出字幕'
    directory.mkdir(exist_ok=True)
    def srt(rows):
        return '\n'.join(f'{i}\n{timestamp(a)} --> {timestamp(b)}\n{text}\n' for i,(a,b,text) in enumerate(rows,1))
    for k,track in enumerate(tracks,1):
        start,end=frames(str(track['start'])),frames(str(track['end']))
        rows=[];previous=start
        for line in (here/f'现场字幕{k}.tsv').read_text('utf-8-sig').splitlines():
            if not line.strip() or line.startswith('#'):continue
            a,b,text=line.split('\t');a,b=frames(a),frames(b)
            text=text.strip()
            assert text and previous<=a<b<=end,(k,previous,line)
            previous=b
            rows.append([a-start,b-start,text]);full.append([a,b,text])
        assert rows
        print(track['name'],len(rows),rows[0][0],rows[-1][1])
        (directory/f"{k:02} {track['name']}.srt").write_text(srt(rows),encoding='utf-8-sig')
        songs.append(rows)
    (directory/'完整现场.srt').write_text(srt(full),encoding='utf-8-sig')
    chars=''.join(row[2] for row in full)+''.join(t['name'] for t in tracks)
    chars+=''.join(chr(i) for i in range(32,127))+'连麻热单间现场乐队原声演唱主唱贝斯手鼓手键盘手吉他手录音下一首返回选曲再看一次·谢幕演出'
    return 'const SHOW_CUES='+json.dumps(songs,ensure_ascii=False,separators=(',',':'))+';',font_data(chars)
if __name__=='__main__':package()
