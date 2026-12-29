from pathlib import Path
import numpy as np, base64
from scipy.signal import find_peaks
from scipy.ndimage import gaussian_filter1d,median_filter
root=Path(__file__).resolve().parent
sp=np.load(root/'spec.npy', mmap_mode='r')
hz=22050/220
def norm(x,a=14,b=96):
 lo,hi=np.percentile(x,[a,b])
 return np.clip((x-lo)/(hi-lo+1e-8),0,1)
def energy(lo,hi):
 return np.sqrt(np.mean(sp[:,lo:hi]**2,axis=1))
def attacks(lo,hi,gap):
 x=np.log(1+sp[:,lo:hi]*2)
 y=gaussian_filter1d(np.maximum(0,x[2:]-x[:-2]).mean(1),1.0)
 y=norm(y/(.6*np.median(y)+median_filter(y,151)+1e-7),38,99.5)
 pts=find_peaks(y,height=.33,distance=gap,prominence=.16)[0]+1
 return pts,y[pts-1]
def strike(pts,power,lead,tail):
 out=np.zeros(len(sp))
 for center,v in zip(pts,power):
  p=np.arange(max(0,center-16),min(len(out),center+25))
  out[p]=np.maximum(out[p],(.4+.6*v)*np.exp(-((p-center)/np.where(p<center,lead,tail))**2))
 return out
a,b=attacks(2,17,17)
c,d=attacks(155,740,12)
k,l=attacks(32,151,22)
bass=strike(a,b,3.8,7)
drumL=strike(c[::2],d[::2],5,8)
drumR=strike(c[1::2],d[1::2],5,8)
kick=strike(a,b,2,5)
hat=strike(c,d,2,8)
keys=strike(k,l,4,10)
# Mid-band envelope normalized against bass and sibilants, not a phoneme transcription.
voice=gaussian_filter1d(np.log1p(energy(31,155))-.22*np.log1p(energy(2,15))-.18*np.log1p(energy(210,615)),2.6)
voice=norm(voice-.34*median_filter(voice,205),24,97)
fret=norm(gaussian_filter1d((sp[:,4:15].argmax(axis=1)).astype(float),9))
pitch=norm(gaussian_filter1d((sp[:,20:91].argmax(axis=1)).astype(float),9))
arr=np.stack([bass,drumL,drumR,voice,keys,kick,hat,fret,pitch],1)
a=np.arange(0,len(sp)-1,hz/50)
seq=np.array([np.interp(a,np.arange(len(sp)),v) for v in arr.T]).T
data=base64.b64encode(np.round(seq*255).astype(np.uint8).tobytes()).decode()
(root.parent/'资源'/'motion.js').write_text('const MOTION=Uint8Array.from(atob("'+data+'"),v=>v.charCodeAt(0));',encoding='utf8')
print('50Hz frames',len(seq),'range',arr.min(0),arr.max(0),'events',len(c),len(k))
