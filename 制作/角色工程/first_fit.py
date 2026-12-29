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
    lead=slot==0; ex=[.235,.231,.201,.229,.229][slot];ey=.121 if lead else .093
    shell,bill,jaw,metal,trim,coif=[Part() for i in range(6)]
    lacquer=[0xdc1825,0xffedcc,0xe9e1cf,0xf6eada,0xefe3cb][slot]
    edge=0x730c21 if lead else 0x9b7a58
    tip=0xff3623 if lead else 0xe1b276
    dark=0x201925;gold=0xe1a65b; ink=0x151320; lining=0x3b2228
    accent=[0xffc25f,0x2c9986,0xec6544,0x708ec4,0xcf8334][slot]
    hair=[0x211d2a,0x30202b,0x251e2a,0x191925,0x422328][slot]
    w=[.579,.548,.541,.574,.561][slot]; h=[.565,.546,.558,.538,.542][slot];cy=.081
    def face(x,y):
        R=(x/w)**2+((y-cy)/h)**2
        return .082+.495*sqrt(max(.002,1-.965*R))+.035*exp(-(x/.095)**2-((y-.04)/.27)**2)+.037*exp(-((abs(x)-.245)/.19)**2-((y-.246-.22*(abs(x)-.19))/.070)**2)+.018*exp(-((abs(x)-.32)/.116)**2-((y+.09)/.13)**2)
    def surface(x,y,depth=.0):return V([x,y,face(x,y)+depth])
    def axes(x,y):
        u=unit(surface(x+.001,y)-surface(x-.001,y));v=unit(surface(x,y+.001)-surface(x,y-.001));n=unit(np.cross(u,v));return V([u,np.cross(n,u),n])
    # Build a full thickness returned edge around both eye apertures.
    for side in [-1,1]:
        S=side
        outer=[(w*cos(a),cy+h*sin(a)) for a in np.linspace(-pi/2,pi/2,73)]
        outer.extend([(0,y) for y in np.linspace(cy+h,cy-h,39)[1:-1]])
        data=[]
        for X,Y in outer:
            a=atan2((Y-ey-.20*(X-ex))/.099,(X-ex)/.153)
            ix=ex+.152*cos(a);iy=ey+(.111 if lead else .114)*sin(a)*(.84+.16*abs(sin(a)))+.23*(ix-ex)
            data.append((S*ix,iy,S*X,Y))
        n=len(data);prev=None
        profile=[(0,-.057,ink),(0,-.023,dark),(.006,-.009,edge),(.015,.000,edge),(.03,.005,blend(lacquer,tip,.22))]
        profile += [(q,0, lacquer) for q in np.linspace(.055,.94,23)]
        profile += [(.969,0,lacquer),(.99,-.002,lacquer),(1,-.011,edge),(1,-.032,edge),(.993,-.047,dark),(.967,-.053,dark)]
        profile += [(q,-.055,dark) for q in np.linspace(.92,.04,9)]
        for j,(q,d,c) in enumerate(profile):
            pts=[];colors=[]
            for ix,iy,X,Y in data:
                x=ix+(X-ix)*q;y=iy+(Y-iy)*q
                if abs(X)<1e-6 and q>.94:d2=0 if j<=29 else -.055
                else:d2=d
                pts.append(surface(x,y,d2))
                colors.append(col(c)*(.955+.082*y+.043*exp(-((abs(x)-.33)/.074)**2-((y+.06)/.19)**2)))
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
            for radius,depth,dz,c,part in [(1.23,.37,0,edge,trim),(1,.33,.27,gold if metallic else dark,metal),(.68,.14,.58,0xffdfa0 if metallic else 0x0c0b13,trim)]:
                part.orb(p+A[2]*dz*r,(radius*r,radius*r,depth*r),c,16,6,A)
        for x,y,r in [(.075,.451,.022),(.142,.402,.018),(.074,.353,.015),(.382,-.057,.021),(.426,-.113,.017),(.354,-.149,.017),(.39,-.202,.014)]:
            mark(x,y,r)
        mark(.486,.189,.028,True);mark(.462,-.009,.020,True)
        # Pinstriped cheek panels, with alternating motif on each of the five roles.
        def paintline(points,r,c):
            p=V(points);trail=[]
            for u in np.linspace(0,1,23):
                x,y=(1-u)**3*p[0]+3*u*(1-u)**2*p[1]+3*u*u*(1-u)*p[2]+u**3*p[3]
                trail.append(surface(S*x,y,.004))
            trim.cable(trail,lambda t:r*(.1+.9*sin(t*pi)**.60),c)
        paintline([(.337,.276),(.365,.291),(.402,.302),(.451,.316)],.005,edge)
        paintline([(.281,-.30),(.346,-.289),(.456,-.201),(.48,-.082)],.008,accent)
        paintline([(.157,.51),(.203,.438),(.268,.378),(.359,.334)],.006,edge)
        # A leather Y harness follows the temples, with snaps and a cable running to the nape.
        for yy in [.181,-.021]:
            trim.curve([(S*.482,yy,.265),(S*.67,yy+.046,.116),(S*.611,.16,-.224),(S*.439,.149,-.38)],.044,0x201826,22,10)
            trim.curve([(S*.50,yy+.013,.266),(S*.69,yy+.059,.116),(S*.63,.173,-.224),(S*.454,.162,-.38)],.005,0xaa7144)
        # Folded lip of the hard shell.
        trim.cable([surface(S*w*.999*cos(a),cy+h*.999*sin(a),-.023) for a in np.linspace(-pi/2,pi/2,70)],.016,ink,10)
        if slot in (1,2):
            for xx,r,d,c in [(.555,.225,.09,ink),(.619,.198,.061,0x493c40),(.657,.181,.039,accent),(.682,.16,.029,0x23212e),(.709,.098,.012,0x433842)]:
                trim.orb((S*xx,.091,-.036),(d,r,r*.932),c,28,14)
            metal.cable([(S*.704,.091+.128*cos(t),-.036+.119*sin(t)) for t in np.arange(36)*tau/36],.007,gold,8,True)
            for n in range(-2,3):
                height=.078-abs(n)*.019
                metal.cable([(S*.724,.091+i*height,-.036+n*.03) for i in (-1,1)],.007,accent)
        else:
            trim.orb((S*.57,.018,-.016),(.054,.105,.108),dark)
            metal.orb((S*.604,.016,.002),(.042,.077,.073),gold)
            trim.orb((S*.621,.017,.006),(.032,.058,.055),ink)
            trim.curve([(S*.621,.01,-.052),(S*.659,-.187,-.06),(S*.45,-.34,-.32),(S*.25,-.443,-.28)],.013,ink)
            metal.cable([(S*(.59+.045*cos(t)),-.117+.072*sin(t),.024) for t in np.arange(24)*tau/24],.011,gold,9,True)
    # A narrow brass inlay down the central forehead.
    for j in range(3):
        x=(j-1)*.030;yy=.295+.018*(j%2)
        metal.cable([surface(x,y,.006) for y in np.linspace(yy-.025,yy+.024,7)],.007,gold if lead else accent)
    # Variable-section spoon bill. Its lower half is authored in hinge space.
    pivot=V([0,-.202,.493])
    def spoon(part,lower):
        prev=None;N=64
        for i in range(39):
            t=i/38;f=sin(t*pi/2);z=.419+.435*f
            width=(.294-.085*sin(pi*f)+.019*f)*sqrt(max(.000001,1-f**9))
            if lower:width*=.936
            ring=[];colors=[]
            for l in range(N):
                a=tau*l/N;u=cos(a);v=sin(a)
                x=width*u
                seam=-.194+.028*u*u*(1-f**3)-.012*sin(pi*f)+.008*f*f
                roof=(.218*(1-f)**2+.048+.017*f**3)*sqrt(max(.00001,1-f**9))
                if lower:
                    y=seam-.016+(.012 if v>0 else .067)*v*sqrt(max(.00001,1-f**8))
                    p=V([x,y,z-.017*f])-pivot
                    color=lining if v>0 else blend(lacquer,tip,.32+f*.45)
                else:
                    y=seam+(roof if v>0 else .018*sqrt(max(.00001,1-f**8)))*v
                    p=V([x,y,z])
                    color=lining if v<0 else blend(lacquer,tip,.17+.56*f*f)
                if abs(v)<.075:color=edge
                ring.append(p);colors.append(col(color))
            prev=part.ring(ring,colors,prev)
            if not i or i==38:part.cap(prev,N)
    spoon(bill,False);spoon(jaw,True)
    for side in [-1,1]:
        x=side*.089
        A=V([[1,0,0],[0,.39,-.921],[0,.921,.39]])
        bill.orb((x,-.082,.615),(.022,.038,.011),edge,20,9,A)
        bill.orb((x,-.076,.619),(.014,.030,.009),dark,20,9,A)
        metal.orb((side*.265,-.164,.481),(.022,.022,.026),gold)
    jaw.orb((0,.009,.167),(.164,.027,.139),0x6b2029,28,13)
    jaw.orb((0,.022,.206),(.116,.019,.08),0xc35050,24,10)
    trim.orb((0,-.219,.431),(.25,.131,.104),lining)
    # Drawn-back hair silhouette, undercut, side locks and distinct headwear.
    coif.orb((0,.09,-.086),(.586,.56,.518),hair,52,30)
    for i in range(23):
        a=(i/22-.5)*3.75
        x=sin(a);z=-cos(a);w0=.55+.023*sin(3.2*i)
        end=[-.285,-.553,-.33,-.303,-.498][slot]+.063*sin(7*i)
        coif.curve([(.34*x,.398,.32*z-.092),(.625*x,.327,.56*z-.086),(.563*x,-.152,.524*z-.08),(.506*x+.028*sin(i),end,.452*z-.071)],lambda t:.076*(.24+.88*sin(pi*t)**.63),blend(hair,0x68423b,.095+.055*cos(i*5.3)),16,9)
    if slot in (0,1,2):
        if slot>0:
            trim.cable([(.618*cos(t),.088+.605*sin(t),-.052) for t in np.linspace(0,pi,49)],.037,ink,12)
            metal.cable([(.628*cos(t),.088+.628*sin(t),-.045) for t in np.linspace(0,pi,49)],.009,accent,9)
        if lead:
            coif.orb((-.012,.486,-.086),(.49,.237,.376),hair,42,22)
        count=[8,5,6][slot]
        for j in range(count):
            f=j/(count-1);x=(f-.5)*.755;top=.735-.148*(2*f-1)**2+(.048*sin(5*f+.15) if lead else .006)
            s=1 if slot!=2 else -1
            coif.curve([(s*x,.475,.164),(s*(x-.116),top+.126,.133),(s*(x+.07),top+.045,-.153),(s*(x+.102),top-.29,-.337)],lambda t:.112*(.02+sin(pi*t)**.62),blend(hair,0x5a4145,.06+.106*(j%3)),26,16)
    else:
        hat=0x253249 if slot==3 else 0x803226
        coif.orb((.063 if slot==3 else -.028,.474,-.135),(.57,.283,.51),hat,48,24)
        coif.cable([(.539*cos(a),.447+(.076 if slot==3 else -.032)*cos(a),-.1+.495*sin(a)) for a in np.arange(64)*tau/64],.055,blend(hat,ink,.3),12,True)
        for j in range(18):
            a=j*tau/18
            coif.curve([(.533*cos(a),.483,-.139+.48*sin(a)),(.541*cos(a),.62,-.145+.48*sin(a)),(.253*cos(a),.738,-.135+.281*sin(a)),(.005,.76,-.133)],.006,blend(hat,0xf3c180,.16),13,6)
    for obj,name,rough,metallic in [(shell,'Shell',.29,.12),(bill,'Bill',.31,.09),(jaw,'Jaw',.36,.05),(trim,'Binding',.63,.06),(metal,'Hardware',.28,.68),(coif,'Coiffure',.67,0.)]:
        mat=m.material(kind+' · '+name,rough);bsdf=mat.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Metallic'].default_value=metallic
        if name in ('Bill','Shell','Jaw'):bsdf.inputs['Coat Weight'].default_value=.29
        loc=V([(slot-2)*1.88,0,2.02])
        if name=='Jaw':loc+=V([0,-pivot[2],pivot[1]])
        assert len(obj.v)<65535
        ob=m.store_mesh(kind+'.Mask'+name,collection,obj.v,obj.f,obj.c,None,mat,tuple(loc),0)
        ob['role']=['Vocal','Bass','Drums','Keys','Guitar'][slot]
        ob['finish']=name


