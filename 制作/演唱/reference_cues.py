"""Find changes in fixed-position lyric lettering in the project reference at 25 fps."""
from pathlib import Path
import cv2, subprocess, numpy as np, tempfile, imageio_ffmpeg, json
root=Path(__file__).resolve().parents[2]
tmp=Path(tempfile.gettempdir())/'br-caption-verify'
tmp.mkdir(exist_ok=True)
cache=tmp/'stripe.npy'
if not cache.exists():
    raw=subprocess.check_output([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-i',str(root/'制作/reference.mp4'),'-vf','crop=620:40:36:416,format=gray','-f','rawvideo','-'])
    np.save(cache,np.frombuffer(raw,np.uint8).reshape((-1,40,620)))
ims=np.load(cache,mmap_mode='r')
if __name__=='__main__':
    # Text stays in screen space through hard camera cuts. Use the white stroke
    # interiors, not the raw brightness of the background under the lyrics.
    t=ims[:,7:30,7:430]
    feat=[]
    for block in np.array_split(t,60):
        bl=cv2.GaussianBlur(block.reshape((-1,423)),(9,5),1.6).reshape(block.shape)
        p=np.clip(block.astype('f')-bl-8,0,65)*np.clip((block.astype('f')-105)/83,0,1)
        feat.append(p.astype(np.uint8))
    x=np.concatenate(feat)
    np.save(tmp/'strokes.npy',x)
    print('rows',np.mean(x,axis=(0,2)))
    X=x[:,:,:215].reshape((len(x),-1)).astype('f')
    signal=np.linalg.norm(X,axis=1)
    X/=np.maximum(signal,10)[:,None]
    def sim(d):
        return np.r_[np.zeros(d),np.einsum('ij,ij->i',X[:-d],X[d:])]
    s1=sim(1);s5=sim(5)
    for a in [0,3,8,12,13,17,19,22,26,46,74,151,155,162,175,195,208,288,304,408,430,439]:
        print(a,[tuple(round(float(v),2) for v in l) for l in zip(signal[25*a:25*a+24:6],s1[25*a:25*a+24:6],s5[25*a:25*a+24:6])])
    np.savez(tmp/'scores.npz',signal=signal,s1=s1,s5=s5)
    # Inspect the exact single-frame edges again, including low-contrast
    # white-on-white lines. Do not count a fade or a rest as a direct cut.
    report={'fps':25,'frames':len(ims),'songs':[]}
    for file in sorted(Path(__file__).parent.glob('现场字幕*.tsv')):
        rows=[line.split('\t') for line in file.read_text('utf-8-sig').splitlines() if line.strip()]
        offsets=[]
        def power(n):
            return float(np.linalg.norm(x[n,3:18].astype('f')-x[n-1,3:18]))
        for (_,b,_),(c,_,_) in zip(rows,rows[1:]):
            if float(b)!=float(c):continue
            expected=round(25*float(b))
            found=max(range(expected-4,expected+5),key=power)
            offsets.append([expected,found-expected])
        report['songs'].append(dict(source=file.name,lines=len(rows),cuts=len(offsets),frame_and_error=offsets))
        print(file.name,len(rows),len(offsets),max(abs(delta) for _,delta in offsets))
        assert all(delta==0 for _,delta in offsets)
    (root/'制作/验收/caption-timing.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
