"""2-D camera tracking, shot-aware subject assignment and constrained pose transfer.
Only limb vectors and confidence enter the game. A foreground insert cannot change performer identity."""
from pathlib import Path
from scipy.signal import find_peaks
from scipy.ndimage import gaussian_filter1d as gauss,median_filter
import numpy as np,json,base64
here=Path(__file__).resolve().parent
d=np.load(here/'pose25.npz');K=d['k'];B=d['boxes'];N=len(K);t=np.arange(N)/25
assert N==11038
C=d['cuts'];edges=find_peaks(C,distance=7,height=np.maximum(13,median_filter(C,19)*2.6))[0]
cuts=np.unique(np.r_[0,edges,3896,7221,N]);omit=np.zeros(N,bool);cues=[];walk=None
for filename in ['song1.json','song23.json']:
    fp=here/filename
    if not fp.exists():continue
    a=json.loads(fp.read_text('utf-8-sig'));cues+=a['cues']
    if a.get('walk'):walk=a['walk']
    for x,y,*_ in a['omit']:omit[round(x*25):round(y*25)]=True
cx=(B[:,:,0]+B[:,:,2])/2;cy=(B[:,:,1]+B[:,:,3])/2
W=B[:,:,2]-B[:,:,0];H=B[:,:,3]-B[:,:,1]
shoulder=(K[:,:,5,:2]+K[:,:,6,:2])/2
wide=np.linalg.norm(K[:,:,5,:2]-K[:,:,6,:2],axis=2)
scale=np.clip(np.maximum(wide,W*.29),18,500)
mouth=np.linalg.norm((K[:,:,10,:2]-K[:,:,0,:2])/scale[:,:,None],axis=2)
mic=np.clip(1.04-mouth,0,1)*np.minimum(K[:,:,10,2],K[:,:,0,2])
# Continuity within a cut. Penalise identity swaps and prefer a large central foreground figure.
score=1.34*B[:,:,4]+.94*H/480+.84*np.clip(W/450,0,1)+.69*B[:,:,3]/480+1.36*mic-1.83*abs(cx-431)/426
score+=np.minimum(K[:,:,5,2],K[:,:,6,2])*.31
score[B[:,:,4]<.3]=-12
def track():
    path=np.full(N,-1,int)
    for start,end in zip(cuts[:-1],cuts[1:]):
        M=end-start;S=np.c_[score[start:end],np.full(M,1.63)]
        v=S[0].copy();back=np.zeros((M,9),np.int16)
        for i in range(start+1,end):
            m=np.ones((9,9),float)*1.22;m[-1,-1]=0
            m[:8,:8]=np.minimum(6,(abs(cx[i-1,:,None]-cx[i])+abs(cy[i-1,:,None]-cy[i])+.69*abs(W[i-1,:,None]-W[i])+.36*abs(H[i-1,:,None]-H[i]))*.015)
            z=v[:,None]-m;back[i-start]=z.argmax(0);v=z.max(0)+S[i-start]
        j=v.argmax()
        for i in range(end-1,start-1,-1):
            if j!=8:path[i]=j
            j=back[i-start,j]
    path[omit]=-1
    return path
omit[round(141*25):round(144.2*25)]=True
path=track();ids=np.arange(N);m=K[ids,path];b=B[ids,path];ok=(path>=0)&(b[:,4]>.37)
def clipped(x,lo=-1,hi=1):return np.clip(x,lo,hi)
def weight(conf):return clipped((conf-.37)/.41,0,1)
def process(x,w,s=1.38,span=3.4):
    x=np.nan_to_num(x);q=np.zeros((N,2))
    for a,b in zip(cuts[:-1],cuts[1:]):
        x1=x[a:b];ww=w[a:b]
        if not np.any(ww):continue
        den=gauss(ww,s);xx=gauss(ww*x1,s)/np.maximum(.00001,den)
        q[a:b,0]=median_filter(xx,3);q[a:b,1]=den
    # Ease in and out over a cut or occlusion, without propagating a hand across a gap.
    f=gauss(q[:,1],span);out=gauss(q[:,0]*q[:,1],2.12)/np.maximum(.00001,gauss(q[:,1],2.12));out=gauss(out,1.12)
    return np.where(f>.025,out,0),clipped(f*1.13,0,1)
def angle(q,alive):
    x,y,m=q[:,:,0],q[:,:,1],q[:,:,2]
    sc=np.maximum(14,np.hypot(x[:,5]-x[:,6],y[:,5]-y[:,6]));s0=median_filter(sc,7)
    sc=np.maximum(sc,.76*s0)
    sc=np.maximum(sc,1.75*np.hypot(x[:,1]-x[:,2],y[:,1]-y[:,2]))
    a=(x[:,5]+x[:,6])/2;b=(y[:,5]+y[:,6])/2
    good=weight(np.minimum(m[:,5],m[:,6]))*alive*(sc>22)*((x[:,5]-x[:,6])>sc*.29)
    nose=weight(m[:,0])*good
    tilt=clipped(np.arctan2(y[:,6]-y[:,5],x[:,5]-x[:,6]),-.59,.59)
    # Positive pitch is a downward nod. Eye line vs nose separates neck motion from camera roll.
    pitch=clipped((.425-(b-y[:,0])/sc)*.94,-.30,.67)
    rot=clipped((x[:,0]-a)/sc*1.41,-.69,.69)
    roll=clipped(np.arctan2(y[:,2]-y[:,1],x[:,1]-x[:,2]),-.59,.59)
    eyes=np.minimum(m[:,1],m[:,2]);roll=np.where(eyes>.55,roll,tilt)
    return sc,good,nose,tilt,pitch,rot,roll
sc,good,nose,tilt,pitch,rot,roll=angle(m,ok)
x,y,r=m[:,:,0],m[:,:,1],m[:,:,2];A=(x[:,5]+x[:,6])/2;Y=(y[:,5]+y[:,6])/2
hips=(x[:,11]+x[:,12])/2;legs=(y[:,11]+y[:,12])/2
weightH=good*weight(np.minimum(r[:,11],r[:,12]))
sway=clipped((hips-A)/np.maximum(.89*sc,legs-Y),-.42,.42)
vals=[];fields=[]
def put(name,data,w,s=1.38,fade=3.4):
    q,c=process(data,w,s,fade);vals.extend([q,c]);fields.extend([name,name+'Weight'])
put('roll',roll-tilt*.48,nose);put('pitch',pitch,nose);put('yaw',rot,nose);put('shoulder',tilt,good);put('spine',sway,weightH)
# Camera-plane wrist vectors relative to the correct shoulder, not screen pixels.
arm=good*weight(r[:,9])*(x[:,9]>6)*(x[:,9]<846)*(y[:,9]<474)
elbow=good*weight(r[:,7])*(y[:,7]<474)
put('wristOut',clipped((x[:,9]-x[:,5])/sc,-.9,1.5),arm,1.25,2.76)
put('wristUp',clipped((y[:,5]-y[:,9])/sc,-1.65,1.42),arm,1.25,2.76)
put('elbowOut',clipped((x[:,7]-x[:,5])/sc,-.68,1.06),elbow)
put('elbowUp',clipped((y[:,5]-y[:,7])/sc,-.95,.89),elbow)
put('micElbow',clipped((y[:,6]-y[:,8])/sc,-1.16,.8),good*weight(r[:,8]))
put('micSide',clipped((x[:,6]-x[:,8])/sc,-.35,1.04),good*weight(r[:,8]))
put('depth',clipped(.8-np.hypot(x[:,9]-x[:,7],y[:,9]-y[:,7])/sc,0,.76),arm*weight(r[:,7]))
put('knee',clipped(1.58-(legs-Y)/sc,0,.75),weightH)
feet=weightH*weight(np.minimum(r[:,15],r[:,16]))*(np.maximum(y[:,15],y[:,16])<477)
put('lift',clipped((y[:,16]-y[:,15])/sc,-.49,.49),feet)
put('stride',clipped((x[:,15]-x[:,16])/sc,.11,1.52),feet)
# Where multiple players are in frame, associate band members by their stage slots.
for role,target,side in [('bass',.267,-1),('drums',.449,0),('keys',.775,1),('guitar',.942,1)]:
    valid=(B[:,:,4]>.5)&(np.arange(8)[None,:]!=path[:,None])&(H>85)&(W>32)&(H<466)&ok[:,None]
    if side:valid&=((cx-cx[ids,path,None])*side>57)
    if role=='bass':valid&=(cx>93)&(H>145)
    if role=='drums':valid&=(H<244)&(abs(cx-363)<158)&(B[:,:,3]<372)
    if role=='keys':valid&=(B[:,:,3]<414)
    if role=='guitar':valid&=(cx>618)&(H>248)
    dist=abs(cx/852-target);valid&=(dist<.145)
    ix=np.argmax(np.where(valid,B[:,:,4]-dist*2.75,-10),axis=1)
    v=valid[ids,ix]&((B[:,:,4]>.46).sum(1)>=3)
    _,g,ng,tt,pp,rr,zz=angle(K[ids,ix],v)
    put(role+'Pitch',pp,ng,1.7,4.4);put(role+'Turn',rr,ng,1.7,4.4);put(role+'Tilt',zz,g,1.7,4.4)
arr=np.stack(vals,axis=1)
buffer=base64.b64encode(np.round(arr*12000).astype('<i2').tobytes()).decode()
meta={'fps':25,'n':N,'fields':fields,'walk':walk,'cues':sorted(cues)}
(here.parents[1]/'资源/pose-track.js').write_text('const LIVE_POSE='+json.dumps(meta,separators=(',',':'))+';\nLIVE_POSE.data=new Int16Array(Uint8Array.from(atob("'+buffer+'"),c=>c.charCodeAt(0)).buffer);\n',encoding='utf8')
report={'fps':25,'frames':N,'shot_boundaries':len(cuts)-2,'tracked':int(ok.sum()),'source_exclusions':int(omit.sum()),'data':{name:int((arr[:,j+1]>.5).sum())for j,name in enumerate(fields)if j%2==0},'cues':len(cues)}
np.savez_compressed(here/'motion.npz',data=arr,fields=fields,role=path,shots=cuts,visible=ok)
(here/'跟踪统计.json').write_text(json.dumps(report,indent=2),'utf8')
print(report)

