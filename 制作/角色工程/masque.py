"""Five original stage masks. Local forward +Z. All contours are generated as editable Blender surfaces."""
import math, numpy as np
from math import sin,cos,sqrt,pi,exp,atan2
V=lambda a:np.asarray(a,dtype=float)
def unit(a):return a/max(np.linalg.norm(a),1e-10)
def col(c):return V([(c>>16)&255,(c>>8)&255,c&255]) if isinstance(c,int) else c
def blend(a,b,t):return col(a)*(1-t)+col(b)*t
tau=2*pi
class Part:
    def __init__(self):self.v=[];self.f=[];self.c=[]
    def ring(self,points,colors,last=None):
        k=len(self.v);n=len(points);self.v.extend(points);self.c.extend(colors)
        if last is not None:
            for i in range(n):
                j=(i+1)%n;self.f.append((last+i,last+j,k+j,k+i))
        return k
    def cap(self,k,n):self.f.append(tuple(range(k,k+n)))
    def orb(self,p,r,c,N=20,M=12,axes=None):
        p=V(p);prev=None
        for j in range(M+1):
            a=(j/M-.5)*(pi-.006);pts=[]
            for i in range(N):
                t=tau*i/N;q=V([cos(a)*cos(t),cos(a)*sin(t),sin(a)])*r
                pts.append(p+(q if axes is None else q@axes))
            prev=self.ring(pts,[col(c)]*N,prev)
            if j in (0,M):self.cap(prev,N)
    def cable(self,points,r,c,n=8,closed=False):
        pts=V(points);l=len(pts);prev=None
        for j,p in enumerate(pts):
            d=unit(pts[(j+1)%l if closed else min(j+1,l-1)]-pts[(j-1)%l if closed else max(j-1,0)])
            if not j:u=unit(np.cross(d,[0,1,0] if abs(d[1])<.89 else [0,0,1]))
            u=unit(u-d*np.dot(d,u));v=np.cross(d,u)
            rad=r(j/(l-1)) if callable(r) else r
            prev=self.ring([p+rad*(u*cos(tau*i/n)+v*sin(tau*i/n)) for i in range(n)],[col(c)]*n,prev)
            if j==0:first=prev
        if closed:
            shift=max(range(n),key=lambda a: -np.linalg.norm(self.v[first+a]-self.v[prev]))
            for i in range(n):self.f.append((prev+i,prev+(i+1)%n,first+(i+1+shift)%n,first+(i+shift)%n))
        else:self.cap(first,n);self.cap(prev,n)
    def curve(self,p,r,c,N=16,n=8):
        a,b,d,e=V(p)
        self.cable([(1-u)**3*a+3*(1-u)**2*u*b+3*(1-u)*u*u*d+u**3*e for u in np.linspace(0,1,N)],r,c,n)
def design(m,kind,collection,slot):
    lead=slot==0; ex=.213;ey=.063
    shell,bill,jaw,metal,trim,coif=[Part() for i in range(6)]
    lacquer=[0xf30d1b,0xf4e9d4,0xeae4d5,0xf8eddd,0xf4e6cf][slot]
    edge=0x730c21 if lead else 0x9b7a58
    tip=0xff3623 if lead else 0xe1b276
    dark=0x201925;gold=0xe1a65b; ink=0x151320; lining=0x3b2228
    accent=[0xffc25f,0x2c9986,0xec6544,0x708ec4,0xcf8334][slot]
    hair=[0x211d2a,0x30202b,0x251e2a,0x191925,0x422328][slot]
    def smooth(q):
        q=min(1,max(0,q));return q*q*(3-2*q)
    def face(x,y):
        # The crown, brow, malar plane and flaring bill form one continuous moulding.
        X=abs(x);v=(y-.194)/.522
        z=.077+.48*sqrt(max(.010,1-.886*(x/.533)**2-.90*max(v,0)**2))
        z-=.035*smooth((.04-y)/.27)
        z+=.064*exp(-((y-.163-.39*(X-.195))/.088)**2-((X-.221)/.233)**4)
        z+=.043*exp(-(x/.095)**2-((y-.048)/.233)**2)
        z-=.018*exp(-((X-.202)/.175)**2-((y-.061)/.074)**2)
        z+=.032*exp(-((X-.335)/.101)**2-((y+.056)/.133)**2)
        # Swept central keel and concave, rolled corners. Ramp steepens down the bridge.
        t=max(0,(.106-y)/.414)
        lift=1-smooth((X-.219-.115*t)/(.152+.006*t))
        z+=.302*t**1.88*lift
        return z
    def surface(x,y,depth=.0):return V([x,y,face(x,y)+depth])
    def axes(x,y):
        u=unit(surface(x+.001,y)-surface(x-.001,y));v=unit(surface(x,y+.001)-surface(x,y-.001));n=unit(np.cross(u,v));return V([u,np.cross(n,u),n])
    # Build a full thickness returned edge around both eye apertures.
    for side in [-1,1]:
        S=side
        outer=[]
        def arc(a,b,c,d,num):
            for u in np.linspace(0,1,num,endpoint=False):
                outer.append((1-u)**3*V(a)+3*u*(1-u)**2*V(b)+3*u**2*(1-u)*V(c)+u**3*V(d))
        arc((0,-.301),(.129,-.294),(.248,-.367),(.331,-.397),21)
        arc((.331,-.397),(.406,-.417),(.379,-.304),(.398,-.247),9)
        arc((.398,-.247),(.431,-.174),(.499,-.165),(.493,-.041),12)
        arc((.493,-.041),(.484,.048),(.555,.14),(.519,.321),16)
        arc((.519,.321),(.497,.586),(.317,.711),(0,.711),31)
        edgepath=outer[:]+[(0,.711)]
        outer.extend([(0,y) for y in np.linspace(.711,-.301,42)[:-1]])
        data=[]
        for X,Y in outer:
            a=atan2((Y-ey-.37*(X-ex))/.075,(X-ex)/.157)
            ix=ex+.159*cos(a)
            iy=ey+.078*sin(a)*(.73+.27*abs(sin(a)))+.368*(ix-ex)
            data.append((S*ix,iy,S*X,Y))
        n=len(data);prev=None
        profile=[(0,-.057,ink),(0,-.023,dark),(.006,-.009,edge),(.015,.000,edge),(.03,.002,blend(lacquer,tip,.07))]
        profile += [(q,0, lacquer) for q in np.linspace(.046,.94,35)]
        profile += [(.969,0,lacquer),(.99,-.002,lacquer),(1,-.011,edge),(1,-.032,edge),(.993,-.047,dark),(.967,-.053,dark)]
        profile += [(q,-.055,dark) for q in np.linspace(.92,.04,9)]
        for j,(q,d,c) in enumerate(profile):
            pts=[];colors=[]
            for ix,iy,X,Y in data:
                x=ix+(X-ix)*q;y=iy+(Y-iy)*q
                if abs(X)<1e-6 and q>.94:d2=0 if j<=42 else -.055
                else:d2=d
                pts.append(surface(x,y,d2))
                colors.append(col(lacquer if abs(X)<1.e-6 and 40<=j<=42 else c)*(.955+.082*y+.043*exp(-((abs(x)-.33)/.074)**2-((y+.06)/.19)**2)))
            prev=shell.ring(pts,colors,prev)
            if j==0:first=prev
        for i in range(n):shell.f.append((prev+i,prev+(i+1)%n,first+(i+1)%n,first+i))
        # Recessed, dark eye wells behind the facial shell.
        prev=None
        for q,d in [(.002,-.086),(.80,-.078),(1.09,-.060),(1.08,-.050),(.90,-.050),(.65,-.055),(.32,-.06),(.002,-.062)]:
            points=[surface(S*ex+(ix-S*ex)*q,ey+(iy-ey)*q,d) for ix,iy,_,_ in data]
            prev=trim.ring(points,[col(ink)]*n,prev)
            if q==.002:trim.cap(prev,n)
        def mark(x,y,r,metallic=False):
            x*=S;A=axes(x,y);p=surface(x,y,.001)
            if not metallic:
                prev=None
                for rr,z,c in [(1.24,-.10,lacquer),(1.14,.087,lacquer),(.99,.132,edge),(.87,.084,0x321e1c),(.75,.03,0x100e12),(.08,.02,0x090811)]:
                    pts=[p+r*(rr*(cos(a)*A[0]+sin(a)*A[1])+z*A[2]) for a in np.arange(20)*tau/20]
                    prev=trim.ring(pts,[col(c)]*20,prev)
                    if rr==1.24 or rr==.08:trim.cap(prev,20)
                return
            for radius,depth,dz,c,part in [(1.23,.37,0,edge,trim),(1,.33,.27,gold,metal),(.68,.14,.58,0xffdfa0,trim)]:
                part.orb(p+A[2]*dz*r,(radius*r,radius*r,depth*r),c,16,6,A)
        for x,y,r in [(.069,.568,.015),(.102,.419,.018),(.073,.264,.021),(.061,-.088,.016),(.144,-.165,.016),(.063,-.226,.019),(.277,-.275,.014)]:
            mark(x,y,r)
        mark(.464,.174,.015,True);mark(.443,-.022,.013,True)
        # Pinstriped cheek panels, with alternating motif on each of the five roles.
        def paintline(points,r,c):
            p=V(points);trail=[]
            for u in np.linspace(0,1,23):
                x,y=(1-u)**3*p[0]+3*u*(1-u)**2*p[1]+3*u*u*(1-u)*p[2]+u**3*p[3]
                trail.append(surface(S*x,y,.004))
            trim.cable(trail,lambda t:r*(.1+.9*sin(t*pi)**.60),c)
        paintline([(.312,.592),(.209,.441),(.201,.292),(.175,.139)],.0075,0x400e16 if lead else 0x41322b)
        paintline([(.248,.001),(.249,-.11),(.257,-.162),(.365,-.252)],.007,0x620e17 if lead else 0x4b382e)
        paintline([(.226,-.108),(.241,-.183),(.266,-.195),(.316,-.24)],.0026,edge)
        for yy in [.179,-.024]:
            a=surface(S*.466,yy,-.017)
            trim.curve([a,(S*.562,yy+.027,.131),(S*.539,.14,-.241),(S*.35,.138,-.351)],.033,0x19161c,22,10)
        trim.cable([surface(S*x,y,-.023) for x,y in edgepath],.012,0x52111b if lead else 0x4b3a32,10)
        if slot in (1,2):
            for xx,r,d,c in [(.493,.184,.074,ink),(.543,.171,.043,0x493c40),(.574,.151,.028,accent),(.599,.139,.028,0x23212e),(.622,.092,.011,0x433842)]:
                trim.orb((S*xx,.091,-.036),(d,r,r*.932),c,28,14)
            metal.cable([(S*.616,.091+.128*cos(t),-.036+.119*sin(t)) for t in np.arange(36)*tau/36],.007,gold,8,True)
            for n in range(-2,3):
                height=.078-abs(n)*.019
                metal.cable([(S*.637,.091+i*height,-.036+n*.03) for i in (-1,1)],.007,accent)
        else:
            trim.orb((S*.5,.018,-.017),(.052,.103,.102),dark)
            metal.orb((S*.522,.016,.002),(.037,.066,.063),gold)
            trim.orb((S*.54,.017,.006),(.028,.056,.053),ink)
            trim.curve([(S*.532,.01,-.052),(S*.58,-.187,-.06),(S*.422,-.34,-.32),(S*.25,-.443,-.28)],.011,ink)
            metal.cable([(S*(.52+.04*cos(t)),-.112+.062*sin(t),.024) for t in np.arange(24)*tau/24],.009,gold,9,True)
    # Join the twin face loops along the sagittal plane, removing the internal wall.
    index={}; remap={};verts=[];colors=[]
    for i,(v,c) in enumerate(zip(shell.v,shell.c)):
        key=tuple(round(float(y),7) for y in v)
        if abs(v[0])<1e-7 and key in index:remap[i]=index[key];continue
        index[key]=remap[i]=len(verts);verts.append(v);colors.append(c)
    shell.f=[tuple(remap[k] for k in f) for f in shell.f if not all(abs(shell.v[k][0])<1e-7 for k in f)]
    shell.v=verts;shell.c=colors
    # Lower rim and dark felt lining under the overhanging duck bill.
    points=[surface(x,.0-.301-.098*(abs(x)/.337)**1.84,-.022) for x in np.linspace(-.335,.335,65)]
    bill.cable(points,.012,0x97101b if lead else 0xb49c80,10)
    pivot=V([0,-.306,.401])
    jaw.orb((0,-.031,.152),(.226,.054,.187),0x31151c,44,16)
    jaw.orb((0,-.021,.181),(.177,.031,.16),0x652329,36,14)
    jaw.orb((0,-.045,.16),(.23,.051,.16),0x351a1a if lead else 0x38252a,40,15)
    trim.orb((0,-.282,.383),(.272,.125,.215),0x1c1116,36,16)
    trim.orb((0,-.393,-.036),(.231,.237,.22),0x392428 if lead else 0x412d2d,36,20)
    coif.orb((0,.418,-.013),(.442,.273,.376),hair,46,20)
    # Drawn-back hair silhouette, undercut, side locks and distinct headwear.
    coif.orb((0,.109,-.062),(.498,.545,.495),hair,56,32)
    for i in range(27):
        a=(i/26-.5)*3.84;x=sin(a);z=-cos(a)
        end=[-.194,-.636,-.286,-.282,-.496][slot]+.061*sin(7*i)
        depth=.41+.021*sin(i*3.7)
        rad=[.045,.060,.047,.044,.060][slot]
        pts=[]
        for j,t in enumerate(np.linspace(0,1,23)):
            phase=1.34+6.7*i+13.3*t
            y=.429+(.165*sin(t*pi) if slot==0 else .058*sin(t*pi))+(end-.429)*t
            width=.386+.131*sin(pi*t)**.68
            dx=.017*sin(phase) if slot in (1,4) else .004*cos(phase)
            pts.append((width*x+dx,y,(depth+.094*sin(t*pi))*z-.071+.014*cos(phase)))
        coif.cable(pts,lambda t:rad*(.49+.53*sin(pi*t)**.45),blend(hair,0x5d453d,.047+.044*cos(i*5.3)),10)
        if slot in (1,4) and i in [0,3,11,18,25]:
            a,b=V(pts[-6]),V(pts[-5]);metal.cable([a,b],rad*.995,gold,12)
    if slot in (1,2):
        trim.cable([(.529*cos(t),.088+.548*sin(t),-.169) for t in np.linspace(0,pi,49)],.035,ink,12)
        metal.cable([(.539*cos(t),.088+.563*sin(t),-.169) for t in np.linspace(0,pi,49)],.007,accent,9)
    if slot==3:
        coif.orb((0,.416,-.214),(.47,.254,.387),0x1a1e29,44,24)
        coif.cable([(.472*cos(a),.421+.06*cos(a),-.197+.389*sin(a)) for a in np.arange(64)*tau/64],.038,0x151822,12,True)
    if slot==4:
        for i in range(4):
            coif.orb((.033*sin(i),.546+.024*cos(i),-.391),(.21,.204,.216),hair,24,15)
    for obj,name,rough,metallic in [(shell,'Shell',.29,.12),(bill,'Bill',.31,.09),(jaw,'Jaw',.36,.05),(trim,'Binding',.63,.06),(metal,'Hardware',.28,.68),(coif,'Coiffure',.67,0.)]:
        mat=m.material(kind+' · '+name,rough);bsdf=mat.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Metallic'].default_value=metallic
        if name in ('Bill','Shell','Jaw'):bsdf.inputs['Coat Weight'].default_value=.29
        loc=V([(slot-2)*1.88,0,2.02])
        if name=='Jaw':loc+=V([0,-pivot[2],pivot[1]])
        assert len(obj.v)<65535
        ob=m.store_mesh(kind+'.Mask'+name,collection,obj.v,obj.f,obj.c,None,mat,tuple(loc),0)
        ob['role']=['Vocal','Bass','Drums','Keys','Guitar'][slot]
        ob['finish']=name


