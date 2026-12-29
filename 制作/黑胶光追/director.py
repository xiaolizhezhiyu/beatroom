"""Shot list and stabilised sliders. Angles in degrees and 36 mm horizontal gate.
Each shot has its own camera and physical focus track. Timeline markers own the edits.
"""
from blocking import *
# time, beat, focus, view width at the subject, angle around stage, elevation, lens, f-stop, offset x/y/z
# A pair describes the beginning and end of a smooth camera move, never the cut itself.
SHOTS=[
(0.00,'序曲 · 落针','vinyl',13,0,10,39,3.8,0,0,0),
(4.74,'指尖 · 木吉他','strings',(2.78,2.24),(-20,-8),(9,5),66,1.74,.02,0,.01),
(8.63,'黑胶客厅 · 全景','wide',(13.54,12.97),(-3,1),(11,8),38,3.5,0,0,0),
(12.65,'黑白键','keys',(2.72,2.41),(-39,-30),(29,24),58,1.85,.07,-.02,.0),
(16.96,'坐唱 · 抬头','seat',(6.14,5.79),(16,9),(5,2),56,1.16,.05,0,-.012),
(20.10,'乐队 · 前奏','wide',(12.99,13.38),(4.6,1.2),(9,11),39,3.5,0,0,0),
(23.10,'起身','full',(7.85,7.23),(-5,4),(5,2.5),48,1.70,.06,0,0),
(28.34,'第一段 · 近景','lead',(5.22,4.91),(-14,-6),(3.1,1.8),66,1.1,.18,-.1,.153),
(32.15,'对望 · 贝斯','duet',(8.53,8.0),(-7,-1.3),(3.9,4.9),51,3.3,-.06,0,0),
(36.63,'跟拍 · 向前','full',(7.36,7.06),(-21,-13),(3.4,1.1),43,2.35,-.12,0,0),
(40.50,'面具 · 呼吸','portrait',(4.46,4.11),(16,6.8),(3.5,1.2),74,1.22,.115,0,-.076),
(45.77,'换气 · 全景','wide',(12.12,12.93),(1,-3),(9,12.1),40,3.4,0,0,0),
(48.78,'和弦 · 沙发','acoustic',(5.72,5.91),(3.5,-3.2),(5.6,4.1),24.5,1.26,.10,0,-.138),
(52.13,'独白 · 横移','full',(7.22,7.72),(14,23),(2.6,4.1),46,2.45,.10,.02,.01),
(57.96,'对答 · 双人','duet',(9.30,8.72),(-4.5,3.4),(3.8,5.1),48,3.5,.08,0,0),
(63.47,'节拍 · 镲片','kit',(4.02,4.23),(-99,-94),(44,48),28.5,3.15,-.59,.239,-.176),
(67.71,'琴键 · 滑轨','keys',(2.17,2.66),(15,-1),(24,29),61,1.82,0,.005,.01),
(71.21,'侧身 · 跟拍','full',(7.56,6.83),(-24,-13),(5.2,2.6),47,2.3,-.15,0,.015),
(76.04,'低音弦','bass',(5.65,5.86),(24,33),(4.8,2.5),55,1.55,.21,0,-.108),
(80.16,'双人 · 返身','duet',(8.96,8.55),(-4,3.5),(4.1,3.5),51,3.15,.145,0,.03),
(84.78,'夜色 · 侧脸','lead',(5.17,5.57),(-22,-28),(2.1,3.2),64,1.2,-.15,0,.119),
(86.56,'俯身','full',(6.96,7.56),(-11,-5),(5,9),45,2.2,-.07,0,.02),
(89.42,'重拍 · 全景','wide',(13.55,12.63),(-3.0,1.1),(13,9.15),39,3.6,0,0,.05),
(93.12,'琴声 · 黑白键','keys',(2.63,2.10),(-51,-40),(25,20),57,2.05,-.035,0,.0),
(97.86,'走近 · 间奏','full',(7.63,6.63),(-15,-7),(5,3.6),48,2.0,.035,0,-.01),
(102.88,'停顿 · 呼吸','hush',(4.88,4.60),(18,6),(6.2,3.3),69,1.10,.14,0,.10),
(107.72,'再会 · 双人','duet',(8.78,8.25),(4,-4),(5.8,3),48,3.35,.155,0,0),
(113.16,'转身 · 跟拍','full',(7.45,7.21),(-23,-13),(4.3,1.9),46,2.25,-.06,0,0),
(118.61,'尾句 · 特写','portrait',(4.14,4.66),(-8,3.6),(1.2,3),72,1.25,.105,0,-.065),
(123.15,'鼓点 · 俯拍','drums',(5.94,5.80),(-20,-11),(50,45),35,3.45,-.11,.023,.075),
(127.28,'告别 · 跟拍','full',(7.32,7.84),(-19,-10),(4,5),45,2.4,-.06,0,0),
(132.54,'尾声 · 主唱','hush',(4.87,5.55),(-8,5),(2.3,2),64,1.23,.115,0,.115),
(136.44,'尾声 · 琴声','pianist',(4.85,4.39),(-14,-4),(6.4,4.3),44,1.65,.0,0,.04),
(139.68,'致意 · 键盘与主唱','dialog',(7.54,7.14),(4,-1),(4.3,6.1),42,3.25,.02,0,.04),
(141.63,'归座 · 五人','wide',(12.36,13.37),(1,-1),(7.7,11),39,3.6,.06,0,-.055),
(145.95,'谢幕 · 唱针','vinyl',13,0,10,39,3.8,0,0,0),
]
starts=[int(math.floor(z[0]*25+.5)) for z in SHOTS]+[N]
assert starts[0]==0 and starts[-2]==3649
def shots():
    for n,row in enumerate(SHOTS):
        yield n,starts[n],starts[n+1],row
def curve(a,t):
    return (a[0]+(a[1]-a[0])*t) if isinstance(a,tuple) else (a+np.zeros_like(t))
def fixed(x,y,z):
    return np.broadcast_to(np.array([x,y,z],dtype='d'),(N,3)).copy()
def shift(a,dx=0,dy=0,dz=0):
    return a+np.array([dx,dy,dz])
def make_targets():
    ts={}
    # Smooth the path rather than chasing the actor's head bob at syllable speed.
    # The front of the lacquer face stays inside the circle of confusion.
    vox=smooth(heads[:,0],15);eye=smooth(eyes[:,0],6.2);bass=smooth(heads[:,1],14)
    hand=[smooth(v.mean(axis=1),10) for v in hands]
    w=fixed(.04,.55,1.975)
    ts['wide']=(w,fixed(0,.13,1.8))
    ts['vinyl']=ts['wide']
    a=vox.copy();a[:,2]=1.4+.12*(a[:,2]-2.)
    ts['seat']=(shift(a,dy=-.17),eye)
    a=vox.copy();a[:,2]=1.603+.26*(a[:,2]-2.35)
    ts['full']=(shift(a,dy=-.12),eye)
    a=vox.copy();a[:,2]=1.965+.64*(a[:,2]-2.465)
    ts['lead']=(shift(a,dy=-.29),eye*.90+hand[0]*.10)
    a=vox.copy();a[:,2]=vox[:,2]-.4
    ts['hush']=(shift(a,dy=-.225),eye)
    a=vox.copy();a[:,2]=vox[:,2]-.028
    ts['portrait']=(shift(a,dy=-.39),eye*.875+hand[0]*.125)
    a=.53*vox+.47*bass;a[:,2]=1.57
    ts['duet']=(shift(a,dy=-.235),.56*eye+.44*smooth(eyes[:,1],10))
    a=.57*vox+.43*smooth(heads[:,3],16);a[:,2]=1.545
    ts['dialog']=(shift(a,dy=-.12),.6*eye+.4*smooth(eyes[:,3],10))
    ts['strings']=(fixed(2.77,3.125,1.125),.16*hand[4]+.84*fixed(2.75,3.04,1.14))
    ts['acoustic']=(fixed(2.71,3.49,1.58),.48*hand[4]+.52*smooth(eyes[:,4],11))
    a=bass.copy();a[:,2]=1.52
    ts['bass']=(shift(a,dx=.08,dy=-.27),.57*smooth(eyes[:,1],8)+.43*hand[1])
    ts['keys']=(.78*fixed(4.349,-.458,1.016)+.22*hand[3],.62*fixed(4.352,-.447,1.014)+.38*hand[3])
    ts['pianist']=(fixed(4.4,-.238,1.525),.7*smooth(eyes[:,3],10)+.30*hand[3])
    ts['kit']=(fixed(-2.02,3.38,2.36),fixed(-2.0,3.48,2.58))
    ts['drums']=(fixed(-2.14,3.4,2.42),fixed(-2.12,3.4,2.54))
    return ts
targets=make_targets()
def rail(n):
    a,b=starts[n:n+2];_,title,kind,width,azimuth,elevation,lens,fstop,dx,dy,dz=SHOTS[n]
    span=b-a
    u=np.linspace(0.,1.,span);t=.48*u+.52*envelope(u)
    center,target=targets[kind]
    center=shift(center[a:b],dx,dy,dz)
    target=target[a:b].copy()
    az=np.deg2rad(curve(azimuth,t));el=np.deg2rad(curve(elevation,t))
    W=curve(width,t);L=curve(lens,t);A=curve(fstop,t)
    r=W*L/36.
    back=np.stack([np.sin(az)*np.cos(el),-np.cos(az)*np.cos(el),np.sin(el)],axis=1)
    pos=center+back*r[:,None]
    right=unit(np.cross(np.array([0.,0.,1.]),back))
    up=unit(np.cross(back,right))
    focus=((pos-target)*back).sum(1)
    assert focus.min()>.05
    return dict(pos=pos,center=center,right=right,up=up,back=back,focus=focus,lens=L,stop=A,width=W)
def project(r,cloud):
    pv=cloud-r['pos'][:,None,:]
    def dot(k):return (pv*r[k][:,None,:]).sum(2)
    d=-(dot('back'));scale=(1920./36.)*r['lens'][:,None]/np.maximum(.001,d)
    return np.stack((960.+scale*dot('right'),540.-scale*dot('up')),axis=-1)
def metrics(hulls):
    features=[168,342,484,527,594]
    h=[]
    for j,idx in enumerate(features):
        pts=hulls[str(idx)]
        m=world(idx);h.append(pts[None,:,:]@m[:,:3,:3].transpose(0,2,1)+m[:,None,:3,3])
    rows=[]
    for n,a,b,(_,title,kind,*rest) in shots():
        if kind=='vinyl':continue
        cam=rail(n)
        who={'duet':[0,1],'dialog':[0,3],'wide':[0,1,2,3,4],'strings':[4],'acoustic':[4],'keys':[3],'kit':[2],'drums':[2],'pianist':[3],'bass':[1]}.get(kind,[0])
        def bbox(v):
            q=project(cam,v)
            return [round(z) for z in [*q.min((0,1)),*q.max((0,1))]]
        head=bbox(np.concatenate([h[j][a:b] for j in who],axis=1))
        finger=bbox(np.concatenate([hands[j][a:b] for j in who],axis=1))
        feet=bbox(shoes[a:b]) if 0 in who else []
        print('%02d %5d %9s'%(n+1,a,kind),'mask',head,'hands',finger,'shoes',feet,flush=True)
        rows.append(dict(n=n+1,f=a,end=b-1,title=title,kind=kind,mask=head,hands=finger,ankles=feet))
    (D/'framing.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
if __name__=='__main__':
    if (D/'silhouettes.npz').exists():metrics(np.load(D/'silhouettes.npz'))

