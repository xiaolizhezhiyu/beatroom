"""Local Mandarin timing inference. Persist only syllable codes/times, not lyric text."""
from pathlib import Path
import os, re, json
import sherpa_onnx, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from pypinyin import lazy_pinyin,Style
from collections import Counter
root=Path(__file__).resolve().parent
m=next((Path(os.environ['LOCALAPPDATA'])/'BEATROOM-tools/asr').glob('sherpa-onnx-sense-voice*2025*'))
rec=sherpa_onnx.OfflineRecognizer.from_sense_voice(str(m/'model.int8.onnx'),str(m/'tokens.txt'),num_threads=6,language='zh',use_itn=False)
src,sr=sf.read(root.parent/'分轨/vocals.wav',dtype='float32')
x=resample_poly(src.mean(1),160,441).astype('float32')
rate=16000
result=[]
for start in range(0,int(len(x)/rate)+1,12):
    a=max(0,start-1.2);b=min(start+13.2,len(x)/rate)
    part=x[round(a*rate):round(b*rate)]
    stream=rec.create_stream()
    stream.accept_waveform(rate,part)
    rec.decode_stream(stream)
    res=stream.result
    t=list(res.timestamps);words=list(res.tokens)
    if not start: print('first portion',len(t),len(words),t[:15],flush=True)
    if not t:continue
    for tok,time in zip(words,t):
        tt=round(time+a,3)
        if tt<start or tt>=start+12:continue
        if not re.fullmatch(r"[\u3400-\u9fff]",tok):continue
        startPh=lazy_pinyin(tok,style=Style.INITIALS,strict=False)[0]
        vowel=lazy_pinyin(tok,style=Style.FINALS,strict=False)[0]
        result.append([tt,startPh,vowel])
    print(start,len(t),len(result),flush=True)
(root/'syllables.json').write_text(json.dumps(result,separators=(',',':')),encoding='utf8')
print('vowel classes',Counter(k[2] for k in result).most_common(12));print('codes:',len(result))
