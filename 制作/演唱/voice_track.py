"""Bake a 100 Hz, audio-clocked face performance. No runtime audio/ASR dependency.
The close mic is separated offline. Spectrum supplies the untranscribed parts and the
timing of attacks. Mandarin phone anchors disambiguate the place of articulation.
"""
from pathlib import Path
import base64, json
import numpy as np
import soundfile as sf
from scipy import signal,ndimage as ndi
root=Path(__file__).resolve().parent
def clip(x):return np.clip(x,0,1)
def ease(x):
    x=clip(x);return x*x*(3-2*x)
def blur(x,r):return ndi.gaussian_filter1d(x,r,mode='nearest')
def db(x):return 10*np.log10(np.maximum(1e-12,x))
def ramp(x,a,b):return ease((x-a)/(b-a))
env=root/'spectrum.npz'
if not env.exists():
    x,sr=sf.read(root.parent/'分轨/vocals.wav',dtype='float32')
    x=signal.resample_poly(x.mean(1),160,441).astype('float32')
    # 40 ms windows centered on original audio samples, with 10 ms hop
    n=640;w=np.hanning(n).astype('f')
    frames=np.lib.stride_tricks.sliding_window_view(np.pad(x,(n//2,n//2)),n)[::160]
    hz=np.fft.rfftfreq(1024,1/16000)
    bands=[]
    for i in range(0,len(frames),768):
        batch=frames[i:i+768];mag=abs(np.fft.rfft(batch*w,n=1024,axis=1))**2
        def band(lo,hi):return mag[:,(hz>=lo)&(hz<hi)].sum(axis=1)/122880
        sharp=mag[:,6:120].max(axis=1)/(mag[:,6:120].sum(axis=1)+1e-8)
        bands.append(np.stack([db(np.mean(batch**2,axis=1)),sharp]+[db(band(*b)) for b in [(76,300),(300,475),(475,960),(960,1450),(1450,2400),(2400,4000),(4000,7800),(100,1200),(1500,7800)]]))
    np.savez_compressed(env,x=np.hstack(bands))
rms,tonal,lo,fmid,fopen,fback,front,bright,hiss,body,air=np.load(env)['x']
size=len(rms);ts=np.arange(size)*.01
anchors=json.loads((root/'syllables-aligned.json').read_text('utf8'))
# A phrase can survive weak consonants and short gaps. Isolated leakage may not start one.
speech=blur((rms>-26).astype(float),9)
strong=((speech>.17)&(ndi.maximum_filter1d(rms,15)>-23.2))
near=ndi.maximum_filter1d(strong.astype(float),29)
near[ts<11.65]=0
# Door/room noise and decay at the end of the performance.
near[ts>431.69]=0
for start,end in [(151.8,155.84),(155.84,163.5),(283,288.85)]:
    near[(ts>start)&(ts<end)]=0
voiced=ramp(blur(body,1.12),-37,-17)*near
vol=ramp(blur(rms,1.06),-37,-14)*near
fricative=ramp(blur(air-body,1),-10,8)*ramp(blur(air,1),-38,-24)*near
narrow=ramp(blur((front+bright)/2-fback,2),-7,7)
vocalic=blur(clip(.50+.025*(fopen-fmid)+.017*(fopen-lo)),2.07)
acRound=clip(.18+.54*ramp(blur(fback-front,1.7),-2,12)-.2*narrow)
# Local crests from the singer's dynamics. They move brows and hands on a slower timescale.
drive=blur(ramp(blur(rms,4.5),-27,-10)*near,6.3)
impulse=blur(clip((blur(rms,1.55)-blur(rms,9.8)-.25)*.124)*vol,2.97)
openCV=clip(.16+.49*vocalic+.15*(1-narrow)+.15*impulse)
spreadCV=.16+.53*narrow
coverage,rounding,widen,aperture,seal,dental,tongue,cons=np.zeros((8,size))
def vowel_shape(v):
    if v in ['i','in','ing','ie','ian','ei','ui']:return (.43,.04,.88)
    if v in ['v','ve','vn','van','ue']:return (.35,.85,.18)
    if v in ['u','un','ong','iong','ou','iu','uo','o','uang','ua','uan']:return (.56,.80,.05)
    if v in ['e','er','en','eng','ei']:return (.50,.21,.48)
    if 'a' in v:return (.94,.09,.28)
    return (.57,.22,.33)
def vowel_tail(v):
    if v in ['iao','ao','ou','iu']:return (.40,.83,.04)
    if v in ['ai','ei','uai','ui']:return (.37,.09,.85)
    if v in ['ia','ian','ua','uan','uang','iang']:return (.88,.14,.25)
    if v in ['ie','ve','ue']:return (.57,.21,.58)
    return vowel_shape(v)
# ASR uses a 60 ms analysis grid. Seek the closest voiced attack / local dip, never
# move a syllable across its neighbours, and retain its confidence for the vowel solve.
adjusted=[]
for ix,(time,init,vow,conf) in enumerate(anchors):
    n=int(round(time*100))
    if n<1 or n>=size-1 or near[n]<.12:continue
    ii=np.arange(max(1,n-8),min(size-4,n+6))
    metric=.43*(rms[ii+3]-rms[ii-1])+.28*(rms[ii+3]-rms[ii])-.089*(ii-n+1)**2
    if init in ['b','m','p']:metric+=.28*(body[ii+3]-body[ii])
    onset=ii[np.argmax(metric)]
    center=n+int(np.clip(onset-n,-6,4))
    if adjusted and center-adjusted[-1][0]<7: center=adjusted[-1][0]+7
    adjusted.append([center,init,vow,conf])
for ix,(n,c,v,conf) in enumerate(adjusted):
    e=min(size-2,n+44,adjusted[ix+1][0] if ix+1<len(adjusted) else n+22)
    if e<=n:continue
    start=max(0,n-8);end=min(size,e+9);ixs=slice(start,end)
    dt=np.arange(start,end)-n;span=e-n
    weight=ramp(dt,-5.6,4)*ramp(dt,span+7.5,span-2)*(.45+.51*conf)
    tail=ramp(dt,span*.28,span*.84)
    first=vowel_shape(v);last=vowel_tail(v)
    coverage[ixs]+=weight
    for a,b,o in zip(first,last,(aperture,rounding,widen)):
        o[ixs]+=weight*(a+(b-a)*tail)
    # A soft preparatory closure crosses the attack, opening into a vowel.
    squeeze=np.exp(-.5*((dt+1.98)/2.5)**2)*(.61+.39*conf)
    if c in ['m','b','p']:seal[ixs]=np.maximum(seal[ixs],ramp(dt,-7,-3.2)*ramp(dt,3.4,-.1)*min(1,.81+.45*conf))
    if c=='f':dental[ixs]=np.maximum(dental[ixs],squeeze)
    if c in ['l','n','d','t','zh','ch']:tongue[ixs]=np.maximum(tongue[ixs],squeeze)
    if c in ['zh','ch','sh','z','c','s','j','x','q','t','d','l','n','r','f']:cons[ixs]=np.maximum(cons[ixs],squeeze)
for a in (aperture,rounding,widen):a/=np.maximum(coverage,1e-5)
blend=clip(coverage)
rounding=blur(acRound*(1-blend)+rounding*blend,1.44)
widen=blur(spreadCV*(1-blend)+widen*blend,1.44)
openCV=openCV*(1-blend)+aperture*blend
# Anticipate the acoustic attack by 20 ms. Carry shapes across a fricative,
# with true closure retained for bilabials even on a sustained 'm'.
activity=blur(near*ramp(blur(rms,1.25),-37.5,-22),1.36)
aa=clip(blur((.19*vol+.81*voiced)*(.94*openCV+.09)+.075*fricative,1.32))
aa=ndi.shift(aa,-1.8,order=1,mode='nearest')
aa=clip(aa*(1-.57*cons)*(1-.31*fricative)*(1-.76*dental)*(1-seal))
envelope=blur(ndi.maximum_filter1d(activity,11),1.8)
rounding*=envelope*(1-.7*seal)
widen*=envelope*(1-.4*seal)
# Carry the mic through breaths. Release on real instrumental passages, bring
# the capsule up 420 ms before speech; no accumulation of frame-to-frame drift.
active=ndi.binary_closing(near>.5,structure=np.ones(55,dtype=bool))
active=ndi.binary_opening(active,structure=np.ones(14,dtype=bool))
regions=ndi.find_objects(ndi.label(active)[0])
mic=np.zeros(size);inhale=np.zeros(size);last=-1
for reg in regions:
    p,q=reg[0].start,reg[0].stop
    a,b=max(0,p-61),min(size,q+75);i=np.arange(a,b)
    mic[a:b]=np.maximum(mic[a:b],ramp(i,p-54,p+6)*ramp(i,q+68,q+3))
    inhale[a:b]=np.maximum(inhale[a:b],np.exp(-.5*((i-p+13)/9.3)**2))
    last=q
# A restrained breath lift for internal phrase breaks, only when followed by audible voice.
between=ndi.find_objects(ndi.label(activity<.13)[0])
for reg in between:
    p,q=reg[0].start,reg[0].stop
    if q-p<14 or q>=size-5 or mic[q]<.47 or np.max(vol[q:q+16])<.48:continue
    a=max(q-30,p);b=min(size,q+8);i=np.arange(a,b)
    inhale[a:b]=np.maximum(inhale[a:b],.69*np.exp(-.5*((i-q+6)/6.6)**2))
output=np.stack([aa,rounding,widen,seal,dental,tongue,drive,impulse,mic,inhale,fricative,activity],axis=-1)
assert np.isfinite(output).all()
packed=np.rint(clip(output)*255).astype('uint8')
raw=base64.b64encode(packed.tobytes()).decode()
asset=root.parent.parent/'资源/visemes.js'
asset.write_text("// jaw, round, spread, lip seal, teeth, tongue, intensity, accent, mic, inhale, air, phonation · 100 Hz\nconst PHONES=Uint8Array.from(atob('"+raw+"'),c=>c.charCodeAt(0));\n",encoding='utf8')
print('frames and channels',packed.shape,'segments',len(regions),'syllables',len(adjusted),'complete closures',len(ndi.find_objects(ndi.label(seal>.88)[0])))
for a,b in [(0,11.7),(11.8,151.5),(151.8,163),(163,282),(283,290),(291,431.5),(431.8,441)]:
    r=output[int(a*100):int(b*100)]
    print(a,'to',b,'jaw, round, spread, mic means',np.round(np.mean(r[:,[0,1,2,8]],axis=0),3),'jaw range',np.round(np.percentile(r[:,0],[5,95]),3))
print('mic up',[(round(k[0].start*.01,2),round(k[0].stop*.01,2)) for k in regions])

