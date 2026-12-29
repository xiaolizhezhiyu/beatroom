"""Mandarin viseme anchors. Windowed ASR consensus on the isolated performance.
Only phone codes and absolute times leave this step. Words are never persisted.
"""
from pathlib import Path
import os, re, json
import sherpa_onnx, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from pypinyin import lazy_pinyin, Style
from collections import Counter
root=Path(__file__).resolve().parent
m=next((Path(os.environ['LOCALAPPDATA'])/'BEATROOM-tools/asr').glob('sherpa-onnx-sense-voice*2025*'))
rec=sherpa_onnx.OfflineRecognizer.from_sense_voice(str(m/'model.int8.onnx'),str(m/'tokens.txt'),num_threads=6,language='zh',use_itn=False)
src,sr=sf.read(root.parent/'分轨/vocals.wav',dtype='float32')
rate=16000
x=resample_poly(src.mean(1),160,441).astype('float32');del src
duration=len(x)/rate
def run(a,b):
    streams=rec.create_stream()
    streams.accept_waveform(rate,x[round(a*rate):round(b*rate)])
    rec.decode_stream(streams)
    res=streams.result
    for tok,time in zip(res.tokens,res.timestamps):
        if not re.fullmatch(r"[\u3400-\u9fff]",tok): continue
        initial=lazy_pinyin(tok,style=Style.INITIALS,strict=False)[0]
        vowel=lazy_pinyin(tok,style=Style.FINALS,strict=False)[0]
        t=time+a
        if t>duration or not vowel:continue
        yield [round(t,3),initial,vowel,min(1,(t-a)/.96,(b-t)/1.23)]
events=[]
# Overlap both the contexts and the ASR output grids to recover short consonants on phrase boundaries.
for k,(length,hop,offset) in enumerate([(10.4,7.23,.12),(18.72,12.56,2.6),(24.64,18.8,5.2),(8.39,6.09,3.14),(14.11,10.53,7.21)]):
    seq=[]
    for t in np.arange(-offset,duration,hop):
        a=max(t,0);b=min(t+length,duration)
        if b-a<1.6: continue
        seq.extend(run(a,b))
    print('context',k,len(seq),flush=True)
    events.extend(seq)
events.sort()
clusters=[]
for t,c,v,w in events:
    # Cluster only phonetic matches. A displaced ASR guess is suppressed later by local consensus.
    if w<.12:continue
    match=None
    for group in reversed(clusters[-12:]):
        tc,cc,vv,_=group[0]
        if cc==c and vv==v and abs(t-tc)<.113: match=group;break
    if match is None:clusters.append([]);match=clusters[-1]
    match.append((t,c,v,w))
candidates=[]
for group in clusters:
    tt,c,v,_=group[0]
    t=np.median([k[0] for k in group]);support=sum(k[-1] for k in group)
    candidates.append((round(float(t),3),c,v,support))
chosen=[]
for t,c,v,w in sorted(candidates,key=lambda q:-q[-1]):
    if any(abs(t-tt)<(.074 if w>=1.4 else .111) for tt,*_ in chosen): continue
    chosen.append([t,c,v,round(min(1,w/3.85),2)])
chosen.sort();(root/'syllables-aligned.json').write_text(json.dumps(chosen,separators=(',',':')),encoding='utf8')
print('phone codes',len(chosen),'start',chosen[:18],'reliable',sum(x[3]>.36 for x in chosen))

